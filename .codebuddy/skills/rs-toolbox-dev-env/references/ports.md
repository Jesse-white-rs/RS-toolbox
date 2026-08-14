# RS-Toolbox 端口与构建链路

## 端口
| 服务 | 端口 | 来源 |
|---|---|---|
| 前端 Vite dev | 1495 | frontend/vite.config.ts |
| Electron 加载地址 | http://localhost:1495 | electron/services/window.js, main.js |
| 后端 Flask HTTP/SSE | 1494 | backend/src/seller_pc_helper_backend.py |
| SSH WebSocket | 1495（同源） | frontend，经 Electron 转发 |

## 关键脚本
- frontend/package.json：
  - `dev`：vite 开发服务器（1495）
  - `build`：生成 frontend/dist
- electron/package.json：
  - `dev`：wait-on tcp:1495 && electron .（开发态，不启后端）
  - `dev:all`：concurrently 跑 dev:fe(vite) + dev(electron)
  - `build`：electron-builder（NSIS），捆绑 frontend/dist 与 backend/tools

## 构建/打包链路
1. `cd frontend && npm run build` → 产出 frontend/dist
2. `cd electron && npm run build` → electron-builder 打包
   - extraResources：backend 目录（含 seller_pc_helper_backend.exe 与 tools）
   - 生产态 `backend.js` 才 spawn 后端 exe（开发态跳过）

## 后端启动依赖
- 虚拟环境：`backend/venv/`
- 入口：`backend/src/seller_pc_helper_backend.py`
- 生产环境变量：`TOOLS_DIR=<backend>/tools`
