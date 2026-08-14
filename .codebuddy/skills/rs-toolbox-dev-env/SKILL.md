---
name: rs-toolbox-dev-env
description: 启动或配置 RS-Toolbox 开发环境。当用户要求"把项目跑起来、启动开发环境、dev 模式、本地调试、怎么运行"时使用。
---

# 启动 RS-Toolbox 开发环境

RS-Toolbox 是多端架构：**Python 后端(Flask) + Vue 前端(Vite) + Electron 壳**。开发态 Electron **不会自动拉起后端**（见 `electron/services/backend.js`：开发环境 `startBackend` 直接 return），因此必须手动按序启动后端与前端。

## 端口拓扑
- 前端 Vite 开发服务器：**1495**（`frontend/vite.config.ts` → `port: 1495`；`electron` 加载 `http://localhost:1495`）
- 后端 Flask HTTP/SSE：**1494**（`backend/src/seller_pc_helper_backend.py` → `app.run(port=1494)`）
- SSH WebSocket：经前端同源转发（1495）

## 启动顺序（关键）
1. 后端（1494）先行，确保接口可用。
2. 前端 Vite（1495）。
3. Electron 加载 1495。

## 手动启动（各开一个终端）
```powershell
# 终端1 - 后端
cd backend/src
..\venv\Scripts\python.exe seller_pc_helper_backend.py

# 终端2 - 前端
cd frontend
npm run dev

# 终端3 - Electron（wait-on tcp:1495 后自动拉起）
cd electron
npm run dev
```

## 一键启动
直接运行：
```powershell
. .codebuddy/skills/rs-toolbox-dev-env/scripts/start-dev.ps1
```
脚本会为后端、前端、Electron 各开一个独立窗口，并等待 1495 就绪后再启动 Electron。

## 常见坑
- **改了源码但界面没变**：若以打包 exe 运行，加载的是 `frontend/dist` 旧产物，需 `npm run build` 重新构建；开发态用 `npm run dev` 才有 HMR。
- **接口 404 / 连不上后端**：确认后端已在 1494 启动，且未因 Python 依赖缺失报错退出。
- **Electron 白屏**：等待 Vite 完全就绪（终端2 显示 `Local: http://localhost:1495`）后再让其启动。

## 资源
- `scripts/start-dev.ps1`：一键三窗口启动脚本。
- `references/ports.md`：端口、脚本命令、构建链路详细对照。
