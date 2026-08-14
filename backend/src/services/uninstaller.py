"""软件卸载工具（类 Geek Uninstaller）。

仅支持 Windows。通过读取注册表 Uninstall 项列出已安装程序，
支持启动卸载程序、扫描并强制删除残留文件与注册表项。
"""

import os
import re
import shutil
import subprocess

try:
    import winreg
    _HAS_WINREG = True
except Exception:  # 非 Windows 环境（如 Linux 打包机）下该模块不可用
    winreg = None
    _HAS_WINREG = False


# ---------------------------------------------------------------------------
# 注册表辅助
# ---------------------------------------------------------------------------

def _reg_key_to_str(hkey, subkey):
    name = {
        winreg.HKEY_LOCAL_MACHINE: "HKLM",
        winreg.HKEY_CURRENT_USER: "HKCU",
        winreg.HKEY_CLASSES_ROOT: "HKCR",
    }.get(hkey, str(hkey))
    return "{}|{}".format(name, subkey)


def _str_to_reg_key(s):
    if not s or "|" not in s:
        return None
    hpart, subkey = s.split("|", 1)
    hkey = {
        "HKLM": winreg.HKEY_LOCAL_MACHINE,
        "HKCU": winreg.HKEY_CURRENT_USER,
    }.get(hpart)
    if hkey is None:
        return None
    return hkey, subkey


def _try_query(key, value_name):
    try:
        val, _type = winreg.QueryValueEx(key, value_name)
        return str(val)
    except OSError:
        return ""


def _uninstall_roots():
    """返回需要枚举的注册表卸载根键列表（仅 Windows）。"""
    return [
        (winreg.HKEY_LOCAL_MACHINE,
         r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
        (winreg.HKEY_LOCAL_MACHINE,
         r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall"),
        (winreg.HKEY_CURRENT_USER,
         r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall"),
    ]


def _read_subkey(apps, hkey, subkey):
    try:
        with winreg.OpenKey(hkey, subkey, 0, winreg.KEY_READ) as k:
            name = _try_query(k, "DisplayName")
            if not name:
                return

            # 过滤系统组件 / 更新补丁
            if _try_query(k, "SystemComponent") == "1":
                return
            release_type = _try_query(k, "ReleaseType")
            if release_type in ("Security Update", "Update", "Hotfix"):
                return
            if _try_query(k, "ParentKeyName"):
                return

            uninstall_string = _try_query(k, "UninstallString")
            windows_installer = _try_query(k, "WindowsInstaller") == "1"
            if not uninstall_string and not windows_installer:
                return

            # 清理 install_location 尾部反斜杠
            loc = _try_query(k, "InstallLocation").strip()
            if len(loc) > 1 and loc.endswith("\\"):
                loc = loc[:-1]

            apps.append({
                "registry_key": _reg_key_to_str(hkey, subkey),
                "name": name,
                "version": _try_query(k, "DisplayVersion") or "",
                "publisher": _try_query(k, "Publisher") or "",
                "install_date": _try_query(k, "InstallDate") or "",
                "install_location": loc,
                "uninstall_string": uninstall_string,
                "quiet_uninstall_string": _try_query(k, "QuietUninstallString") or "",
                "size_kb": _parse_size(_try_query(k, "EstimatedSize")),
            })
    except OSError:
        return


def _parse_size(v):
    try:
        return int(v)
    except (ValueError, TypeError):
        return 0


# ---------------------------------------------------------------------------
# 列出已安装程序
# ---------------------------------------------------------------------------

def list_installed_apps():
    if not _HAS_WINREG:
        return {"success": False, "message": "卸载工具仅支持 Windows 系统",
                "data": {"total": 0, "apps": []}}

    apps = []
    for hkey, sub in _uninstall_roots():
        try:
            with winreg.OpenKey(hkey, sub, 0, winreg.KEY_READ) as key:
                count = winreg.QueryInfoKey(key)[0]
                for i in range(count):
                    try:
                        sk = winreg.EnumKey(key, i)
                    except OSError:
                        continue
                    _read_subkey(apps, hkey, "{}\\{}".format(sub, sk))
        except OSError:
            continue

    # 去重（名称 + 版本 + 发布者）
    seen = set()
    uniq = []
    for a in apps:
        key = (a["name"].lower(), a["version"].lower(), a["publisher"].lower())
        if key in seen:
            continue
        seen.add(key)
        uniq.append(a)

    uniq.sort(key=lambda x: x["name"].lower())
    return {"success": True, "data": {"total": len(uniq), "apps": uniq}}


# ---------------------------------------------------------------------------
# 启动卸载
# ---------------------------------------------------------------------------

def run_uninstall(uninstall_string, quiet_uninstall_string="", name="", silent=False):
    if silent and quiet_uninstall_string:
        cmd = quiet_uninstall_string.strip()
    else:
        cmd = (uninstall_string or quiet_uninstall_string).strip()

    if not cmd:
        return {"success": False, "message": "该程序没有可用的卸载命令"}

    # 静默降级：没有 QuietUninstallString 时尝试追加常见静默参数
    if silent and not quiet_uninstall_string:
        low = cmd.lower()
        if low.startswith("msiexec"):
            if "/qn" not in low and "/quiet" not in low:
                cmd = cmd.rstrip() + " /qn"
        elif not re.search(r"\s/(s|silent|verysilent|q)\b", low):
            cmd = cmd.rstrip() + " /S"

    try:
        subprocess.Popen(
            cmd,
            shell=True,
            creationflags=subprocess.CREATE_NEW_CONSOLE,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        return {"success": True, "message": "已启动「{}」的卸载程序".format(name or "程序")}
    except Exception as e:  # noqa: BLE001
        return {"success": False, "message": "启动卸载失败: {}".format(e)}


# ---------------------------------------------------------------------------
# 残留扫描 / 删除（Geek 特色）
# ---------------------------------------------------------------------------

def _get_common_dirs():
    dirs = []
    for env in ("ProgramFiles", "ProgramFiles(x86)", "ProgramData",
                "LOCALAPPDATA", "APPDATA"):
        p = os.environ.get(env)
        if p and os.path.isdir(p):
            dirs.append(p)
    start = os.environ.get("APPDATA")
    if start:
        sp = os.path.join(start, "Microsoft", "Windows", "Start Menu", "Programs")
        if os.path.isdir(sp):
            dirs.append(sp)
    return dirs


# 禁止作为删除目标的系统根目录
_PROTECTED_DIRS = [
    os.environ.get("SystemRoot", r"C:\Windows"),
    os.environ.get("windir", r"C:\Windows"),
    os.environ.get("ProgramFiles", r"C:\Program Files"),
    os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)"),
    os.environ.get("ProgramData", r"C:\ProgramData"),
    os.environ.get("USERPROFILE", ""),
]


def _safe_to_delete(path):
    ap = os.path.normcase(os.path.abspath(path))
    # 必须是某个受保护目录的子目录，而不是受保护目录本身
    for prot in _PROTECTED_DIRS:
        if not prot:
            continue
        pp = os.path.normcase(os.path.abspath(prot))
        if ap == pp:
            return False
        if ap.startswith(pp + os.sep):
            return True
    return False


_STOPWORDS = {
    "ltd", "inc", "corp", "co", "llc", "software", "edition", "version",
    "for", "windows", "microsoft", "and", "the", "app", "client", "setup",
    "driver", "runtime", "redistributable", "x64", "x86", "bit", "de",
    "von", "gmbh", "ag", "sarl", "pty", "bv", "nv", "oy", "ab", "plc",
}


def _keywords(name):
    s = re.sub(r"\(.*?\)", " ", name or "")
    s = re.sub(r"\b\d+(\.\d+)*\b", " ", s)  # 去掉版本号
    words = re.findall(r"[A-Za-z][A-Za-z0-9+]+", s)
    kws = [w for w in words if w.lower() not in _STOPWORDS and len(w) >= 3]
    # 保留原始名称去掉空格后的整体作为补充候选
    compact = re.sub(r"[^A-Za-z0-9\u4e00-\u9fff]", "", name or "")
    if compact:
        kws.append(compact)
    return list(dict.fromkeys(kws))


def scan_leftovers(name, install_location="", registry_key=""):
    folders = []
    seen = set()

    def add(path):
        if not path:
            return
        nk = os.path.normcase(os.path.abspath(path))
        if nk in seen:
            return
        if not _safe_to_delete(path):
            return
        if os.path.exists(path):
            seen.add(nk)
            folders.append(path)

    add(install_location)

    kws = _keywords(name)
    for d in _get_common_dirs():
        try:
            for entry in os.listdir(d):
                full = os.path.join(d, entry)
                if not os.path.isdir(full):
                    continue
                low = entry.lower()
                if any(kw.lower() in low for kw in kws):
                    add(full)
        except (PermissionError, OSError):
            continue

    registry_keys = []
    rk = _str_to_reg_key(registry_key) if registry_key else None
    if rk:
        registry_keys.append(registry_key)
        # 发布者软件根键（如 HKLM\SOFTWARE\<Publisher>）
        pub = (name and "" )  # placeholder，下面用 app 的注册表路径推断
        # 通过 Uninstall 注册表项的父级（对应软件自身注册键）追加
        # 这里仅删除 Uninstall 子键本身，避免误删过大范围

    return {
        "success": True,
        "data": {
            "folders": folders[:300],
            "registry_keys": registry_keys,
            "keywords": kws,
        },
    }


def _delete_reg_tree(hkey, subkey):
    try:
        with winreg.OpenKey(hkey, subkey, 0, winreg.KEY_READ) as k:
            count = winreg.QueryInfoKey(k)[0]
            for _ in range(count):
                try:
                    child = winreg.EnumKey(k, 0)
                except OSError:
                    break
                _delete_reg_tree(hkey, "{}\\{}".format(subkey, child))
    except OSError:
        pass
    try:
        winreg.DeleteKey(hkey, subkey)
    except OSError:
        raise


def remove_leftovers(folders=None, registry_keys=None):
    folders = folders or []
    registry_keys = registry_keys or []
    deleted = []
    failed = []

    for f in folders:
        try:
            if not _safe_to_delete(f):
                failed.append({"path": f, "message": "受保护的系统目录，已跳过"})
                continue
            if os.path.isdir(f):
                shutil.rmtree(f)
            elif os.path.exists(f):
                os.remove(f)
            deleted.append(f)
        except Exception as e:  # noqa: BLE001
            failed.append({"path": f, "message": str(e)})

    for rk in registry_keys:
        try:
            parsed = _str_to_reg_key(rk)
            if not parsed:
                failed.append({"path": rk, "message": "无效的注册表路径"})
                continue
            hkey, subkey = parsed
            _delete_reg_tree(hkey, subkey)
            deleted.append(rk)
        except Exception as e:  # noqa: BLE001
            failed.append({"path": rk, "message": str(e)})

    return {
        "success": True,
        "data": {"deleted": deleted, "failed": failed},
    }
