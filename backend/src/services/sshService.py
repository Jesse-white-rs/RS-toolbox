"""
SSH 会话服务：
- 通过 paramiko 建立真实 SSH 连接（含 PTY 交互式 shell）
- 通过 websockets 在独立端口(默认 1495)上与前端 xterm 双向传输
- 连接记录（主机/端口/用户名/密码）持久化到本地 JSON，便于再次连接
注意：密码仅在本地做简单混淆存储（非加密），仅适合本机使用。
"""
import os
import json
import time
import uuid
import shlex
import stat
import socket


def _sudo_exec(client, sudo_pwd: str, cmd: str, timeout: int = 20):
    """通过 sudo -S 在远程执行命令，返回 (stdout, stderr, exit_code)。

    使用 PTY 执行，以兼容开启了 ``Defaults requiretty`` 的服务器
    （exec_command 无 TTY，sudo 会报 “you must have a tty to run sudo”）。
    注意：PTY 下 stdout/stderr 会合并到同一个流。
    """
    transport = client.get_transport()
    ch = transport.open_session()
    try:
        ch.get_pty(term="dumb", width=200, height=24)
    except Exception:
        pass
    ch.exec_command(f"sudo -S {cmd}")
    try:
        ch.send(sudo_pwd + "\n")
    except Exception:
        pass
    buf = b""
    ch.settimeout(timeout)
    try:
        while True:
            data = ch.recv(4096)
            if not data:
                break
            buf += data
    except socket.timeout:
        pass
    except Exception:
        pass
    try:
        code = ch.recv_exit_status()
    except Exception:
        code = -1
    try:
        ch.close()
    except Exception:
        pass
    out = buf.decode("utf-8", errors="replace")
    return out, "", code


# ===================== SFTP 文件传输（sudo 变体） =====================
def sftp_list_sudo_op(client, path: str, sudo_pwd: str):
    """用 find + stat 以 root 权限列出目录。"""
    target = path or "."
    # find + printf 输出: 类型|名称|大小|mtime（epoch）
    cmd = f"find {shlex.quote(target)} -maxdepth 1 -mindepth 1 -printf '%y|%f|%s|%T@\\n' 2>/dev/null"
    out, err, code = _sudo_exec(client, sudo_pwd, cmd)
    items = []
    for raw_line in out.replace("\r", "").split("\n"):
        line = raw_line.strip()
        if not line:
            continue
        parts = line.split("|", 3)
        if len(parts) < 4:
            continue
        ftype, name, size_str, mtime_str = parts
        # 忽略 . 和 ..
        if name in (".", ".."):
            continue
        is_dir = ftype == "d"
        try:
            size = int(size_str)
        except ValueError:
            size = 0
        try:
            mtime = int(float(mtime_str))
        except ValueError:
            mtime = 0
        items.append({"name": name, "size": size, "mtime": mtime, "isDir": is_dir})
    items.sort(key=lambda x: (not x["isDir"], x["name"].lower()))
    return {"items": items, "path": target}


def sftp_mkdir_sudo_op(client, path: str, sudo_pwd: str):
    cmd = f"mkdir -p {shlex.quote(path)}"
    _sudo_exec(client, sudo_pwd, cmd)
    return {"ok": True}


def sftp_delete_sudo_op(client, path: str, is_dir: bool, sudo_pwd: str):
    if is_dir:
        cmd = f"rm -rf {shlex.quote(path)}"
    else:
        cmd = f"rm -f {shlex.quote(path)}"
    _sudo_exec(client, sudo_pwd, cmd)
    return {"ok": True}


def sftp_rename_sudo_op(client, old: str, new: str, sudo_pwd: str):
    cmd = f"mv {shlex.quote(old)} {shlex.quote(new)}"
    _sudo_exec(client, sudo_pwd, cmd)
    return {"ok": True}


def sftp_upload_sudo_op(client, dest_path: str, name: str, data_b64: str, sudo_pwd: str):
    """先用 SFTP 写到 /tmp，再 sudo mv 到目标路径。"""
    raw = base64.b64decode(data_b64)
    tmp = f"/tmp/_ssh_helper_upload_{uuid.uuid4().hex[:8]}_{name}"
    sftp = client.open_sftp()
    try:
        with sftp.open(tmp, "wb") as f:
            f.write(raw)
    finally:
        sftp.close()
    try:
        dest = (dest_path.rstrip("/") + "/" + name) if dest_path else name
        mv_cmd = f"mv -f {shlex.quote(tmp)} {shlex.quote(dest)}"
        _sudo_exec(client, sudo_pwd, mv_cmd)
    except Exception:
        # 清理临时文件
        sftp2 = client.open_sftp()
        try:
            sftp2.remove(tmp)
        except Exception:
            pass
        finally:
            sftp2.close()
        raise
    return {"ok": True}


def sftp_download_sudo_op(client, path: str, sudo_pwd: str):
    """通过 sudo base64 读取文件。"""
    cmd = f"base64 -w 0 {shlex.quote(path)} 2>/dev/null"
    out, err, code = _sudo_exec(client, sudo_pwd, cmd, timeout=30)
    if code != 0 and not out:
        raise Exception(err or f"读取失败 (exit {code})")
    # 去除换行
    b64 = out.strip().replace("\n", "").replace("\r", "")
    return {
        "ok": True,
        "name": os.path.basename(path),
        "data": b64,
    }


def sftp_download_to_sudo_op(client, path: str, sudo_pwd: str, local_dir: str):
    """以 root 读取远程文件并保存到本地目录。

    先 ``sudo cp`` 到 /tmp，再 ``chmod`` 让普通用户可读，最后用 sftp.get 落盘，
    避免大文件把整段 base64 塞进单条 WebSocket 消息导致 ``CLOSE 1009``。
    """
    name = os.path.basename(path)
    local_path = os.path.join(local_dir, name)
    tmp = f"/tmp/__sellerpc_dl_{uuid.uuid4().hex}_{name}"
    _sudo_exec(client, sudo_pwd, f"cp -f {shlex.quote(path)} {shlex.quote(tmp)}", timeout=60)
    _sudo_exec(client, sudo_pwd, f"chmod 644 {shlex.quote(tmp)}", timeout=30)
    sftp = client.open_sftp()
    try:
        sftp.get(tmp, local_path)
    finally:
        sftp.close()
    _sudo_exec(client, sudo_pwd, f"rm -f {shlex.quote(tmp)}", timeout=30)
    return {"ok": True, "path": local_path, "dir": local_dir, "name": name}


import threading
import asyncio
import base64

import paramiko

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # backend/src
DATA_DIR = os.path.join(BASE_DIR, "ssh_data")
SESSIONS_FILE = os.path.join(DATA_DIR, "ssh_sessions.json")

WS_HOST = os.environ.get("SSH_WS_HOST", "127.0.0.1")
WS_PORT = int(os.environ.get("SSH_WS_PORT", "1495"))

# 简单混淆密钥（非加密，仅避免明文落盘）
_OBF_KEY = b"SellerPCHelper-ssh-local-2024"


def _xor_obfuscate(plain: str) -> str:
    if not plain:
        return ""
    data = plain.encode("utf-8")
    out = bytes(b ^ _OBF_KEY[i % len(_OBF_KEY)] for i, b in enumerate(data))
    return base64.b64encode(out).decode("ascii")


def _xor_deobfuscate(b64: str) -> str:
    if not b64:
        return ""
    try:
        data = base64.b64decode(b64)
    except Exception:
        return b64
    out = bytes(b ^ _OBF_KEY[i % len(_OBF_KEY)] for i, b in enumerate(data))
    return out.decode("utf-8", errors="replace")


# ===================== 连接记录持久化 =====================
def _ensure_data_dir():
    os.makedirs(DATA_DIR, exist_ok=True)


def load_sessions() -> list:
    _ensure_data_dir()
    if not os.path.isfile(SESSIONS_FILE):
        return []
    try:
        with open(SESSIONS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, list):
                return data
    except Exception:
        pass
    return []


def _write_sessions(sessions: list):
    _ensure_data_dir()
    with open(SESSIONS_FILE, "w", encoding="utf-8") as f:
        json.dump(sessions, f, ensure_ascii=False, indent=2)


def save_session_record(rec: dict) -> dict:
    """新增或更新一条连接记录（按 id 或 host+port+username 去重）。"""
    sessions = load_sessions()
    sid = rec.get("id")
    host = rec.get("host")
    port = str(rec.get("port", 22))
    username = rec.get("username")

    rec = dict(rec)
    if not sid:
        sid = str(uuid.uuid4())
    rec["id"] = sid
    rec["password"] = _xor_obfuscate(rec.get("password", ""))
    rec["privateKey"] = _xor_obfuscate(rec.get("privateKey", ""))
    rec["lastConnected"] = int(time.time() * 1000)

    for i, s in enumerate(sessions):
        if s.get("id") == sid or (
            s.get("host") == host
            and str(s.get("port", 22)) == port
            and s.get("username") == username
        ):
            # 保留原 id，更新其余字段
            rec["id"] = s.get("id", sid)
            sessions[i] = rec
            break
    else:
        sessions.append(rec)

    _write_sessions(sessions)
    return rec


def delete_session(sid: str) -> bool:
    sessions = load_sessions()
    sessions = [s for s in sessions if s.get("id") != sid]
    _write_sessions(sessions)
    return True


def list_sessions_for_api() -> list:
    """返回带明文密码的列表（仅本机 localhost 使用，便于一键连接）。"""
    out = []
    for s in load_sessions():
        item = dict(s)
        item["password"] = _xor_deobfuscate(s.get("password", ""))
        item["privateKey"] = _xor_deobfuscate(s.get("privateKey", ""))
        out.append(item)
    # 最近连接过的排在前面
    out.sort(key=lambda x: x.get("lastConnected", 0), reverse=True)
    return out


# ===================== SSH 连接 =====================
def _connect_ssh(init: dict):
    """在后台线程中建立 SSH 连接，返回 (client, channel)。"""
    client = paramiko.SSHClient()
    client.set_missing_host_key_policy(paramiko.AutoAddPolicy())

    host = init.get("host", "")
    port = int(init.get("port", 22))
    username = init.get("username", "")
    password = init.get("password", "")
    private_key = init.get("privateKey", "")
    passphrase = init.get("passphrase", "")
    timeout = float(init.get("timeout", 15))

    pkey_obj = None
    if private_key:
        for key_cls in (paramiko.RSAKey, paramiko.Ed25519Key, paramiko.ECDSAKey):
            try:
                pkey_obj = key_cls.from_private_key_string(private_key, password=passphrase or None)
                break
            except Exception:
                continue

    connect_kwargs = dict(
        hostname=host,
        port=port,
        username=username,
        timeout=timeout,
        allow_agent=False,
        look_for_keys=False,
    )
    if pkey_obj is not None:
        connect_kwargs["pkey"] = pkey_obj
    else:
        connect_kwargs["password"] = password

    client.connect(**connect_kwargs)

    transport = client.get_transport()
    channel = transport.open_session()
    cols = int(init.get("cols", 80))
    rows = int(init.get("rows", 24))
    channel.get_pty(term=init.get("term", "xterm-256color"), width=cols, height=rows)
    channel.invoke_shell()
    return client, channel


# ===================== WebSocket 服务 =====================
async def _ws_handler(websocket):
    loop = asyncio.get_running_loop()
    buf = asyncio.Queue()
    client = None
    channel = None
    stop_event = threading.Event()

    def reader():
        try:
            while not stop_event.is_set():
                try:
                    data = channel.recv(4096)
                except Exception:
                    break
                if not data:
                    break
                text = data.decode("utf-8", errors="replace")
                loop.call_soon_threadsafe(buf.put_nowait, text)
        finally:
            loop.call_soon_threadsafe(buf.put_nowait, None)

    try:
        raw = await websocket.recv()
        init = json.loads(raw)

        try:
            client, channel = await loop.run_in_executor(None, _connect_ssh, init)
        except Exception as e:
            await websocket.send(json.dumps({"type": "error", "data": str(e)}, ensure_ascii=False))
            return

        # 连接成功 -> 记录/更新连接信息
        try:
            save_session_record(
                {
                    "name": init.get("name") or f"{username_label(init)}",
                    "host": init.get("host"),
                    "port": init.get("port", 22),
                    "username": init.get("username"),
                    "password": init.get("password", ""),
                    "privateKey": init.get("privateKey", ""),
                    "group": init.get("group", ""),
                    "protocol": "ssh",
                }
            )
        except Exception:
            pass

        await websocket.send(json.dumps({"type": "connected", "data": "connected"}, ensure_ascii=False))

        reader_thread = threading.Thread(target=reader, daemon=True)
        reader_thread.start()

        async def pump():
            while True:
                text = await buf.get()
                if text is None:
                    return
                try:
                    await websocket.send(json.dumps({"type": "data", "data": text}, ensure_ascii=False))
                except Exception:
                    return

        async def recv_loop():
            async for message in websocket:
                try:
                    msg = json.loads(message)
                except Exception:
                    if isinstance(message, str):
                        channel.send(message.encode("utf-8"))
                    continue
                t = msg.get("type")
                if t == "input":
                    channel.send(str(msg.get("data", "")).encode("utf-8"))
                elif t == "resize":
                    try:
                        channel.resize_pty(
                            width=int(msg.get("cols", 80)),
                            height=int(msg.get("rows", 24)),
                        )
                    except Exception:
                        pass
                elif t and t.startswith("sftp_"):
                    try:
                        result = await loop.run_in_executor(None, _handle_sftp, client, msg)
                        await websocket.send(json.dumps(result, ensure_ascii=False))
                    except Exception as e:
                        suffix = "_result" if (t and not t.endswith("_result")) else ""
                        await websocket.send(
                            json.dumps(
                                {"type": (t or "sftp_error") + suffix, "ok": False, "error": str(e)},
                                ensure_ascii=False,
                            )
                        )
                elif t in ("disconnect", "eof"):
                    break

        pump_task = asyncio.create_task(pump())
        await recv_loop()
        stop_event.set()
        pump_task.cancel()
    except Exception as e:
        try:
            await websocket.send(json.dumps({"type": "error", "data": str(e)}, ensure_ascii=False))
        except Exception:
            pass
    finally:
        stop_event.set()
        try:
            if channel:
                channel.close()
        except Exception:
            pass
        try:
            if client:
                client.close()
        except Exception:
            pass


def username_label(init):
    return f"{init.get('username', '')}@{init.get('host', '')}"


# ===================== SFTP 文件传输 =====================
def _sftp_rmtree(sftp, path):
    for entry in sftp.listdir_attr(path):
        child = path.rstrip("/") + "/" + entry.filename
        if stat.S_ISDIR(entry.st_mode):
            _sftp_rmtree(sftp, child)
            try:
                sftp.rmdir(child)
            except Exception:
                pass
        else:
            try:
                sftp.remove(child)
            except Exception:
                pass
    try:
        sftp.rmdir(path)
    except Exception:
        pass


def sftp_list_op(client, path):
    sftp = client.open_sftp()
    try:
        target = path or "."
        items = []
        for attr in sftp.listdir_attr(target):
            is_dir = False
            try:
                is_dir = stat.S_ISDIR(attr.st_mode)
            except Exception:
                pass
            items.append(
                {
                    "name": attr.filename,
                    "size": attr.st_size,
                    "mtime": int(attr.st_mtime),
                    "isDir": is_dir,
                }
            )
        items.sort(key=lambda x: (not x["isDir"], x["name"].lower()))
        abs_path = "."
        try:
            abs_path = sftp.normalize(target)
        except Exception:
            pass
        return {"items": items, "path": abs_path}
    finally:
        sftp.close()


def sftp_mkdir_op(client, path):
    sftp = client.open_sftp()
    try:
        sftp.mkdir(path)
        return {"ok": True}
    finally:
        sftp.close()


def sftp_delete_op(client, path, is_dir):
    sftp = client.open_sftp()
    try:
        if is_dir:
            _sftp_rmtree(sftp, path)
        else:
            sftp.remove(path)
        return {"ok": True}
    finally:
        sftp.close()


def sftp_rename_op(client, old, new):
    sftp = client.open_sftp()
    try:
        sftp.rename(old, new)
        return {"ok": True}
    finally:
        sftp.close()


def sftp_upload_op(client, path, name, data_b64):
    sftp = client.open_sftp()
    try:
        remote = (path.rstrip("/") + "/" + name) if path else name
        raw = base64.b64decode(data_b64)
        with sftp.open(remote, "wb") as f:
            f.write(raw)
        return {"ok": True}
    finally:
        sftp.close()


def sftp_download_op(client, path):
    sftp = client.open_sftp()
    try:
        with sftp.open(path, "rb") as f:
            data = f.read()
        return {
            "ok": True,
            "name": os.path.basename(path),
            "data": base64.b64encode(data).decode("ascii"),
        }
    finally:
        sftp.close()


def sftp_download_to_op(client, path, local_dir):
    """把远程文件直接保存到本地目录（避免大文件经 base64 走 WebSocket 失败）。"""
    name = os.path.basename(path)
    local_path = os.path.join(local_dir, name)
    sftp = client.open_sftp()
    try:
        sftp.get(path, local_path)
    finally:
        sftp.close()
    return {"ok": True, "path": local_path, "dir": local_dir, "name": name}


def _handle_sftp(client, msg):
    """在 executor 中执行 SFTP/SFTP-sudo 操作，返回带 type 的结果 dict。"""
    t = msg.get("type")
    sudo_pwd = msg.get("sudo_password", "")
    try:
        if sudo_pwd:
            # —— sudo 路由 ——
            if t == "sftp_list":
                res = sftp_list_sudo_op(client, msg.get("path", "."), sudo_pwd)
                res["type"] = "sftp_list_result"
                return res
            elif t == "sftp_mkdir":
                sftp_mkdir_sudo_op(client, msg.get("path"), sudo_pwd)
                return {"type": "sftp_mkdir_result", "ok": True}
            elif t == "sftp_delete":
                sftp_delete_sudo_op(client, msg.get("path"), msg.get("isDir", False), sudo_pwd)
                return {"type": "sftp_delete_result", "ok": True}
            elif t == "sftp_rename":
                sftp_rename_sudo_op(client, msg.get("old"), msg.get("new"), sudo_pwd)
                return {"type": "sftp_rename_result", "ok": True}
            elif t == "sftp_upload":
                sftp_upload_sudo_op(client, msg.get("path"), msg.get("name"), msg.get("data"), sudo_pwd)
                return {"type": "sftp_upload_result", "ok": True}
            elif t == "sftp_download":
                res = sftp_download_sudo_op(client, msg.get("path"), sudo_pwd)
                res["type"] = "sftp_download_result"
                return res
            elif t == "sftp_download_to":
                res = sftp_download_to_sudo_op(client, msg.get("path"), sudo_pwd, msg.get("local_dir", "."))
                res["type"] = "sftp_download_to_result"
                return res
            return {"type": "sftp_error", "ok": False, "error": "未知 sudo 操作"}
        # —— 原始用户 SFTP 路由 ——
        if t == "sftp_list":
            res = sftp_list_op(client, msg.get("path", "."))
            res["type"] = "sftp_list_result"
            return res
        elif t == "sftp_mkdir":
            sftp_mkdir_op(client, msg.get("path"))
            return {"type": "sftp_mkdir_result", "ok": True}
        elif t == "sftp_delete":
            sftp_delete_op(client, msg.get("path"), msg.get("isDir", False))
            return {"type": "sftp_delete_result", "ok": True}
        elif t == "sftp_rename":
            sftp_rename_op(client, msg.get("old"), msg.get("new"))
            return {"type": "sftp_rename_result", "ok": True}
        elif t == "sftp_upload":
            sftp_upload_op(client, msg.get("path"), msg.get("name"), msg.get("data"))
            return {"type": "sftp_upload_result", "ok": True}
        elif t == "sftp_download":
            res = sftp_download_op(client, msg.get("path"))
            res["type"] = "sftp_download_result"
            return res
        elif t == "sftp_download_to":
            res = sftp_download_to_op(client, msg.get("path"), msg.get("local_dir", "."))
            res["type"] = "sftp_download_to_result"
            return res
        return {"type": "sftp_error", "ok": False, "error": "未知操作"}
    except Exception as e:
        suffix = "_result" if (t and not t.endswith("_result")) else ""
        return {"type": (t or "sftp_error") + suffix, "ok": False, "error": str(e)}


# WebSocket 单条消息最大体积（默认 100MB）。
# 默认 1MB 会导致上传稍大文件时服务端直接 CLOSE 1009 断开连接。
WS_MAX_SIZE = int(os.environ.get("SSH_WS_MAX_SIZE", str(1000 * 1024 * 1024)))


async def _ws_main():
    async with websockets_serve(
        _ws_handler,
        WS_HOST,
        WS_PORT,
        ping_interval=30,
        ping_timeout=60,
        max_size=WS_MAX_SIZE,
    ):
        await asyncio.Future()  # 永久运行


def start_ssh_ws_server():
    """在后台线程启动 WebSocket 服务。"""
    def run():
        try:
            asyncio.run(_ws_main())
        except Exception as e:
            print(f"[SSH WS] 启动失败: {e}")

    t = threading.Thread(target=run, daemon=True)
    t.start()
    return t


# 延迟导入 websockets 以避免在未安装时影响主程序导入
def websockets_serve(*args, **kwargs):
    import websockets
    return websockets.serve(*args, **kwargs)
