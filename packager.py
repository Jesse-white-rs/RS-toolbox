# -*- coding: utf-8 -*-
"""
RS-Toolbox 打包助手（GUI 版）

功能：
  1. 修改 electron/package.json 中的 version 版本号
  2. 在 backend/src 执行 pyinstaller 打包后端
  3. 在 frontend 执行 npm run build 打包前端
  4. 在 electron 执行 npm run build 打包安装包

依赖：仅使用 Python 标准库（tkinter），无需 pip 安装。
运行：python packager.py
"""

import json
import os
import re
import subprocess
import sys
import threading
import tkinter as tk
from tkinter import messagebox, scrolledtext, ttk

# ===================== 路径配置 =====================
# 本脚本放在项目根目录（与 backend / frontend / electron 同级）
ROOT = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(ROOT, "backend", "src")
FRONTEND_DIR = os.path.join(ROOT, "frontend")
ELECTRON_DIR = os.path.join(ROOT, "electron")
ELECTRON_PKG = os.path.join(ELECTRON_DIR, "package.json")


def log(msg: str) -> None:
    """线程安全地往日志框追加文本"""
    def _append():
        text_log.configure(state=tk.NORMAL)
        text_log.insert(tk.END, msg + "\n")
        text_log.see(tk.END)
        text_log.configure(state=tk.DISABLED)
    app.after(0, _append)


def set_status(text: str, color: str = "black") -> None:
    def _set():
        label_status.configure(text=text, foreground=color)
    app.after(0, _set)


def set_running(running: bool) -> None:
    """运行时禁用按钮，避免重复执行"""
    def _set():
        state = tk.DISABLED if running else tk.NORMAL
        btn_set_version.configure(state=state)
        btn_backend.configure(state=state)
        btn_frontend.configure(state=state)
        btn_electron.configure(state=state)
        btn_all.configure(state=state)
    app.after(0, _set)


def set_progress(pct: int, text: str = "") -> None:
    """设置进度条百分比（0-100）。pct<0 表示不确定模式（持续滚动动画）。"""
    def _set():
        pct_clamped = max(0, min(100, pct))
        if pct < 0:
            progress_bar.configure(mode="indeterminate")
            progress_bar.start(15)
        else:
            progress_bar.stop()
            progress_bar.configure(mode="determinate", value=pct_clamped)
        if text:
            label_progress.configure(text=text)
        else:
            label_progress.configure(text=f"{pct_clamped}%")
    app.after(0, _set)


# ===================== 各步骤实现 =====================
def read_electron_version() -> str:
    try:
        with open(ELECTRON_PKG, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data.get("version", "")
    except Exception as e:
        log(f"[错误] 读取 electron/package.json 失败: {e}")
        return ""


def write_electron_version(new_version: str) -> bool:
    """使用正则替换，尽量保留原文件格式/注释"""
    if not re.match(r"^\d+\.\d+\.\d+$", new_version.strip()):
        messagebox.showerror("版本号格式错误", "版本号需为 x.y.z 形式，例如 2.0.4")
        return False
    try:
        with open(ELECTRON_PKG, "r", encoding="utf-8") as f:
            content = f.read()
        # 匹配 "version": "x.y.z"
        pattern = r'("version"\s*:\s*")[^"]+(")'
        new_content, count = re.subn(pattern, r"\g<1>" + new_version.strip() + r"\g<2>", content)
        if count == 0:
            messagebox.showerror("失败", "未在 electron/package.json 中找到 version 字段")
            return False
        with open(ELECTRON_PKG, "w", encoding="utf-8") as f:
            f.write(new_content)
        log(f"[完成] 已将 electron 版本号修改为 {new_version.strip()}")
        return True
    except Exception as e:
        log(f"[错误] 写入版本号失败: {e}")
        return False


def run_cmd(step_name: str, cmd: list, cwd: str) -> int:
    """在 cwd 目录执行命令，实时把输出写入日志。返回 returncode。

    使用 shell=True（Windows 上 npm 通常是以 npm.cmd 形式存在，
    直接 Popen 传列表会因找不到可执行文件而报 WinError 2）。
    命令均为本程序内固定的字符串，无外部输入注入风险。
    """
    log(f"\n========== 步骤：{step_name} ==========")
    log(f"目录: {cwd}")
    log(f"命令: {' '.join(cmd)}\n")
    try:
        proc = subprocess.Popen(
            " ".join(cmd),
            cwd=cwd,
            shell=True,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
            bufsize=1,
        )
    except Exception as e:
        log(f"[错误] 启动命令失败: {e}")
        return -1

    # 实时读取输出
    while True:
        line = proc.stdout.readline()
        if not line and proc.poll() is not None:
            break
        if line:
            log(line.rstrip("\n"))

    rc = proc.wait()
    if rc == 0:
        log(f"[完成] {step_name} 成功 (返回码 0)")
    else:
        log(f"[失败] {step_name} 返回码 {rc}")
    return rc


def step_set_version():
    set_running(True)
    set_progress(0, "正在修改版本号...")
    v = entry_version.get().strip()
    if write_electron_version(v):
        set_status(f"版本号已更新为 {v}", "green")
        set_progress(100, f"版本号: {v}")
    else:
        set_status("版本号修改失败", "red")
        set_progress(0, "版本号修改失败")
    set_running(False)


def step_backend():
    set_running(True)
    set_status("正在打包后端 (pyinstaller)...", "blue")
    set_progress(-1, "后端打包中...")
    try:
        rc = run_cmd(
            "后端打包",
            ["pyinstaller", "--onefile", "--noconsole", "seller_pc_helper_backend.py"],
            BACKEND_DIR,
        )
        if rc == 0:
            dist_exe = os.path.join(BACKEND_DIR, "dist", "seller_pc_helper_backend.exe")
            if os.path.isfile(dist_exe):
                log(f"[信息] 后端 exe 已生成: {dist_exe}")
            set_status("后端打包完成", "green")
            set_progress(100, "后端打包完成")
        else:
            set_status("后端打包失败", "red")
            set_progress(0, "后端打包失败")
    finally:
        set_running(False)


def step_frontend():
    set_running(True)
    set_status("正在打包前端 (npm run build)...", "blue")
    set_progress(-1, "前端打包中...")
    try:
        rc = run_cmd("前端打包", ["npm", "run", "build"], FRONTEND_DIR)
        if rc == 0:
            set_status("前端打包完成", "green")
            set_progress(100, "前端打包完成")
        else:
            set_status("前端打包失败", "red")
            set_progress(0, "前端打包失败")
    finally:
        set_running(False)


def step_electron():
    set_running(True)
    set_status("正在打包安装包 (electron build)...", "blue")
    set_progress(-1, "安装包打包中...")
    try:
        rc = run_cmd("安装包打包", ["npm", "run", "build"], ELECTRON_DIR)
        if rc == 0:
            out_dir = os.path.join(ELECTRON_DIR, "dist")
            log(f"[信息] 安装包输出目录: {out_dir}")
            set_status("全部打包完成 🎉", "green")
            set_progress(100, "安装包打包完成")
        else:
            set_status("安装包打包失败", "red")
            set_progress(0, "安装包打包失败")
    finally:
        set_running(False)


def threaded(target):
    """把函数放到子线程执行，避免 GUI 卡死"""
    t = threading.Thread(target=target, daemon=True)
    t.start()


# ===================== 内部执行函数（返回 returncode，供一键打包复用） =====================
def _run_backend() -> int:
    return run_cmd("后端打包", ["pyinstaller", "--onefile", "--noconsole", "seller_pc_helper_backend.py"], BACKEND_DIR)


def _run_frontend() -> int:
    return run_cmd("前端打包", ["npm", "run", "build"], FRONTEND_DIR)


def _run_electron() -> int:
    return run_cmd("安装包打包", ["npm", "run", "build"], ELECTRON_DIR)


def step_all():
    set_running(True)
    set_status("正在执行完整打包流程...", "blue")
    try:
        # 阶段1：版本号 0% → 10%
        set_progress(0, "步骤 1/4：修改版本号...")
        v = entry_version.get().strip()
        if not write_electron_version(v):
            set_status("流程中止：版本号设置失败", "red")
            set_progress(0, "流程中止")
            return
        set_progress(10, f"步骤 1/4 完成（版本 {v}）")

        # 阶段2：后端 10% → 40%
        set_progress(-1, "步骤 2/4：打包后端...")
        if _run_backend() != 0:
            set_status("流程中止：后端打包失败", "red")
            set_progress(10, "流程中止：后端打包失败")
            return
        set_progress(40, "步骤 2/4 完成（后端）")

        # 阶段3：前端 40% → 70%
        set_progress(-1, "步骤 3/4：打包前端...")
        if _run_frontend() != 0:
            set_status("流程中止：前端打包失败", "red")
            set_progress(40, "流程中止：前端打包失败")
            return
        set_progress(70, "步骤 3/4 完成（前端）")

        # 阶段4：安装包 70% → 100%
        set_progress(-1, "步骤 4/4：打包安装包...")
        if _run_electron() != 0:
            set_status("流程中止：安装包打包失败", "red")
            set_progress(70, "流程中止：安装包打包失败")
            return
        set_progress(100, "全部完成 🎉")

        set_status("全部打包完成 🎉", "green")
    finally:
        set_running(False)


# ===================== 构建 GUI =====================
app = tk.Tk()
app.title("RS-Toolbox 打包助手")
app.geometry("760x560")
app.resizable(True, True)

# 顶部：版本号
frame_top = ttk.LabelFrame(app, text="版本号 (electron/package.json)", padding=8)
frame_top.pack(fill=tk.X, padx=10, pady=(10, 4))

current_ver = read_electron_version()
ttk.Label(frame_top, text="当前版本:").grid(row=0, column=0, sticky=tk.W, padx=(0, 6))
label_current = ttk.Label(frame_top, text=current_ver or "(未读取到)", foreground="blue")
label_current.grid(row=0, column=1, sticky=tk.W, padx=(0, 16))

ttk.Label(frame_top, text="新版本:").grid(row=0, column=2, sticky=tk.W, padx=(0, 6))
entry_version = ttk.Entry(frame_top, width=14)
entry_version.insert(0, current_ver)
entry_version.grid(row=0, column=3, sticky=tk.W)
btn_set_version = ttk.Button(frame_top, text="修改版本号", command=lambda: threaded(step_set_version))
btn_set_version.grid(row=0, column=4, padx=(10, 0))

# 中部：步骤按钮
frame_steps = ttk.LabelFrame(app, text="打包步骤", padding=8)
frame_steps.pack(fill=tk.X, padx=10, pady=4)

btn_backend = ttk.Button(frame_steps, text="1. 打包后端\n(pyinstaller)", width=22, command=lambda: threaded(step_backend))
btn_backend.grid(row=0, column=0, padx=4, pady=4)
btn_frontend = ttk.Button(frame_steps, text="2. 打包前端\n(npm run build)", width=22, command=lambda: threaded(step_frontend))
btn_frontend.grid(row=0, column=1, padx=4, pady=4)
btn_electron = ttk.Button(frame_steps, text="3. 打包安装包\n(electron build)", width=22, command=lambda: threaded(step_electron))
btn_electron.grid(row=0, column=2, padx=4, pady=4)

frame_all = ttk.Frame(app)
frame_all.pack(fill=tk.X, padx=10, pady=4)
btn_all = ttk.Button(frame_all, text="▶ 一键完整打包 (版本号 → 后端 → 前端 → 安装包)", width=60, command=lambda: threaded(step_all))
btn_all.pack(pady=2)

# 进度条
frame_progress = ttk.Frame(app)
frame_progress.pack(fill=tk.X, padx=10, pady=(2, 0))
progress_bar = ttk.Progressbar(frame_progress, mode="determinate", maximum=100, value=0, length=100)
progress_bar.pack(side=tk.LEFT, fill=tk.X, expand=True, padx=(0, 8))
label_progress = ttk.Label(frame_progress, text="0%", width=10, anchor=tk.E)
label_progress.pack(side=tk.RIGHT)

# 状态栏
label_status = ttk.Label(app, text="就绪", foreground="black", anchor=tk.W)
label_status.pack(fill=tk.X, padx=10, pady=(2, 0))

# 日志框
frame_log = ttk.LabelFrame(app, text="执行日志", padding=6)
frame_log.pack(fill=tk.BOTH, expand=True, padx=10, pady=4)
text_log = scrolledtext.ScrolledText(frame_log, state=tk.DISABLED, font=("Consolas", "9"))
text_log.pack(fill=tk.BOTH, expand=True)

log("RS-Toolbox 打包助手已启动")
log(f"项目根目录: {ROOT}")
if not current_ver:
    log("[警告] 未能读取当前版本号，请检查 electron/package.json")
else:
    log(f"当前版本: {current_ver}")
log("提示：建议按顺序执行，或使用『一键完整打包』")


def on_closing():
    app.destroy()


app.protocol("WM_DELETE_WINDOW", on_closing)
app.mainloop()
