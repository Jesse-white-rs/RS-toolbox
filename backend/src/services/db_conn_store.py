"""
数据库连接配置存储：
- 连接信息（主机/端口/用户名/密码等）持久化到本地 JSON 文件
- 密码使用 cryptography.Fernet 本地密钥加密，密钥存放于同目录隐藏文件
  说明：这是本机工具方案，密钥随配置落盘，仅避免明文存储，非高安全场景。
"""
import os
import json
import time
import uuid
import threading
from cryptography.fernet import Fernet

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # backend/src
DATA_DIR = os.path.join(BASE_DIR, "data")
KEY_FILE = os.path.join(DATA_DIR, ".db_fernet_key")
CONN_FILE = os.path.join(DATA_DIR, "db_connections.json")

# 各类型数据库默认端口（sqlite 不需要端口）
DEFAULT_PORTS = {
    "sqlite": 0,
    "mysql": 3306,
    "postgresql": 5432,
    "sqlserver": 1433,
    "oracle": 1521,
}

_lock = threading.Lock()
_fernet = None


def _ensure():
    os.makedirs(DATA_DIR, exist_ok=True)


def _get_key():
    _ensure()
    if os.path.isfile(KEY_FILE):
        try:
            with open(KEY_FILE, "rb") as f:
                return f.read().strip()
        except Exception:
            pass
    key = Fernet.generate_key()
    with open(KEY_FILE, "wb") as f:
        f.write(key)
    try:
        os.chmod(KEY_FILE, 0o600)
    except Exception:
        pass
    return key


def _cipher():
    global _fernet
    if _fernet is None:
        _fernet = Fernet(_get_key())
    return _fernet


def _enc(plain: str) -> str:
    if not plain:
        return ""
    try:
        return _cipher().encrypt(str(plain).encode("utf-8")).decode("ascii")
    except Exception:
        return ""


def _dec(b64: str) -> str:
    if not b64:
        return ""
    try:
        return _cipher().decrypt(str(b64).encode("ascii")).decode("utf-8")
    except Exception:
        return ""


def _raw_load() -> list:
    if not os.path.isfile(CONN_FILE):
        return []
    try:
        with open(CONN_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data if isinstance(data, list) else []
    except Exception:
        return []


def _raw_write(allc: list):
    _ensure()
    with open(CONN_FILE, "w", encoding="utf-8") as f:
        json.dump(allc, f, ensure_ascii=False, indent=2)


def load_all() -> list:
    """返回所有连接记录（密码已解密为明文，仅本机使用）。"""
    out = []
    for c in _raw_load():
        c = dict(c)
        c["password"] = _dec(c.get("password", ""))
        out.append(c)
    return out


def get_by_id(cid: str):
    for c in load_all():
        if c.get("id") == cid:
            return c
    return None


def save(rec: dict) -> dict:
    """新增或更新一条连接（按 id 或 name+type 去重）。返回保存后的记录（含明文密码）。"""
    _ensure()
    rec = dict(rec)
    cid = rec.get("id")
    if not cid:
        cid = str(uuid.uuid4())
    rec["id"] = cid
    if not rec.get("port") and rec.get("type") in DEFAULT_PORTS:
        rec["port"] = DEFAULT_PORTS[rec["type"]]
    rec["password"] = _enc(rec.get("password", ""))
    rec["updatedAt"] = int(time.time() * 1000)
    with _lock:
        allc = _raw_load()
        for i, s in enumerate(allc):
            if s.get("id") == cid or (
                s.get("name") == rec.get("name") and s.get("type") == rec.get("type")
            ):
                rec["id"] = s.get("id", cid)
                allc[i] = rec
                break
        else:
            allc.append(rec)
        _raw_write(allc)
    return get_by_id(cid)


def delete(cid: str) -> bool:
    with _lock:
        allc = _raw_load()
        allc = [c for c in allc if c.get("id") != cid]
        _raw_write(allc)
    return True
