import subprocess
import platform
import threading
from typing import List
import json

# Windows 特有参数，避免弹出窗口
CREATE_NO_WINDOW = 0x08000000 if platform.system().lower() == "windows" else 0

def ping_ip(ip: str, results: List[str]):
    """
    Ping 单个 IP，如果可达就加入结果列表，不弹出 CMD 窗口。
    """
    param = "-n" if platform.system().lower() == "windows" else "-c"
    try:
        result = subprocess.run(
            ["ping", param, "1", "-w", "500", ip],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            creationflags=CREATE_NO_WINDOW  # 关键参数，避免弹窗
        )
        if result.returncode == 0:
            results.append(ip)
    except Exception:
        pass


def scan_lan(subnet: str) -> str:
    """
    扫描某个网段下 1~254 所有 IP，返回可达 IP 列表的 JSON 字符串。
    """
    threads = []
    results: List[str] = []

    for i in range(1, 255):  # 跳过 .0 和 .255
        ip = f"{subnet}{i}"
        t = threading.Thread(target=ping_ip, args=(ip, results))
        threads.append(t)
        t.start()

    for t in threads:
        t.join()

    return json.dumps({"available_ips": sorted(results)}, ensure_ascii=False, indent=2)
