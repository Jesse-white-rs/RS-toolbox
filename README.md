# RS-Toolbox

基于 **Electron + Vue 3 + Python(Flask)** 构建的跨平台桌面运维 / 办公 / 开发工具箱。将大量零散的小工具集中到一个应用内，覆盖系统运维、网络诊断、文件处理、开发辅助、办公效率等场景，所有数据本地处理，不上传隐私内容。

> 项目由三层组成：
> - **frontend**：Vue 3 + TypeScript + Vite 实现的用户界面。
> - **electron**：Electron 28 桌面壳，负责窗口管理、桌面悬浮球、截图、系统托盘与进程间通信（IPC），并在生产环境托管 Python 后端。
> - **backend**：Python Flask 后端，提供本地 HTTP/SSE 接口与 SSH WebSocket 服务。

---

## 功能特性

### 系统与运维
- 电脑优化（Windows 一键优化）
- 进程管理器、解除文件占用、软件卸载（含残留扫描）
- 磁盘空间分析
- 局域网扫描、IP 查询、Ping 诊断、路由追踪、网络测速
- SSH 终端（基于 WebSocket 的 xterm 终端）
- CMD 命令执行

### 邮件与网络
- 邮箱 MX 查询、邮箱有效性查询
- EML 邮件查看器（本地解析，不上传）
- Nginx 配置助手、Dockerfile 配置助手
- 多国语言互译（接入 Gemini）

### 文件与图片
- 图片格式转换、图片批量压缩、图片编辑器
- 图片批量转 PDF、PDF 压缩、PDF 转图片、PDF 转扫描件
- Excel 压缩、批量下载链接图片、文件批量重命名

### 开发辅助
- JSON 格式化、SQL 格式化、API 请求工具
- 数据库管理（多数据源连接、表结构 / 数据浏览、SQL 执行）
- Base64 编解码、UUID 生成器、哈希计算器、Unicode 转换器、URL 编解码、随机数生成器
- Markdown 编辑器

### 办公与效率
- 备忘录、剪切板管理、天气、全球时间
- 计算器、汇率计算器、文字转语音（TTS）
- 番茄钟、秒表、倒计时器、随机决策助手、颜色渐变器、今天吃什么、快捷复制器
- 塔罗牌占卜

### 桌宠（Codex Pet）
- 桌面悬浮的 **Codex 桌宠**，内置 / 用户自定义 `.codex-pet` 皮肤包（spritesheet 动画）。
- 皮肤管理：浏览 / 预览皮肤动画（待机、奔跑、招手、跳跃、巡视、张望等动作）、切换默认造型、上传 / 删除 ZIP 格式皮肤包。
- 行为设置：闲时漫步、自动闲聊、活跃频率调节。
- 宠物性格：自定义名字、物种、性格类型、口癖、主人称呼与进阶描述，并实时预览注入 AI 对话的系统提示词。
- 桌宠大小调节（小 / 中 / 大 / 超大）。
- 久坐提醒：自定义提醒间隔，定时弹出桌面提示。
- AI 对话：配置 DeepSeek（及兼容）API Key / Base URL / 模型，让桌宠具备对话能力。

### 其它
- 截屏工具（桌面级截图，含独立窗口）

> 说明：部分功能（进程管理、解除文件占用、软件卸载、磁盘分析、截图等）依赖 Windows 系统能力，在其它平台上可能不可用或受限。

---

## 技术架构

```
┌─────────────────────────────────────────────┐
│                 Electron 28                  │
│  ├─ 主窗口 (加载前端) / 桌面悬浮球 / 托盘菜单   │
│  ├─ 截图服务 / IPC 通信                        │
│  └─ 生产环境：托管 backend/seller_pc_helper_   │
│         backend.exe（cx_Freeze 打包产物）      │
└───────────────┬─────────────────┬────────────┘
                │ HTTP/SSE :1494   │ WebSocket(SSH) :1495
                ▼                  ▼
        ┌──────────────┐   ┌──────────────────┐
        │ Python Flask │   │  SSH WS Server    │
        │  backend/src │   │  (sshService)     │
        └──────────────┘   └──────────────────┘

前端开发服务器（Vite）端口：1495
```

### 端口约定
| 端口 | 用途 | 说明 |
|------|------|------|
| 1495 | 前端 Vite 开发服务器 | 开发模式下由 `npm run dev` 启动 |
| 1494 | 后端 HTTP / SSE 接口 | Flask 服务，提供业务 API 与异步任务推送 |
| 1495 | 后端 SSH WebSocket | `sshService` 提供的终端双向通道（与前端 1495 端口在不同进程） |

### 技术栈
- **前端**：Vue 3、TypeScript、Vite 4、Vue Router（hash 模式）、Pinia、Element Plus、Axios、Dexie（IndexedDB 本地存储）、xterm（终端）、`@google/generative-ai`（Gemini）。
- **桌面壳**：Electron 28、electron-builder（NSIS 安装包）、electron-updater（GitHub Releases 自动更新）、electron-log。
- **后端**：Python、Flask、Flask-CORS、websockets、xlwings、Pillow、pandas、openpyxl、psutil 等。

---

## 项目结构

```
RS-toolbox/
├── backend/                       # Python 后端
│   ├── src/
│   │   ├── seller_pc_helper_backend.py   # 后端入口（Flask App）
│   │   ├── services/              # 业务服务：db / ssh / sse / tts / 卸载 / 局域网扫描 等
│   │   ├── tools/                 # 工具脚本（打包时随应用分发）
│   │   ├── data/                  # 本地数据
│   │   └── ssh_data/              # SSH 会话数据
│   └── venv/                      # Python 虚拟环境（已被 .gitignore 忽略）
│
├── electron/                      # Electron 主进程
│   ├── main.js / preload.js       # 入口与预加载
│   ├── services/                  # 窗口 / 后端 / IPC / 截图 服务
│   ├── assets/                    # 图标与资源（GIF、桌宠皮肤包等）
│   │   └── pets/                  # 内置 .codex-pet 桌宠皮肤包（含 spritesheet.webp）
│   ├── floating.js / floating.html # 桌面悬浮球（含桌宠渲染与行为逻辑）
│   ├── *.html / *.js              # 截屏、托盘等页面
│   ├── package.json               # build 配置（electron-builder / NSIS）
│   └── dist/                      # 打包产物（已被 .gitignore 忽略）
│
├── frontend/                      # Vue 3 前端
│   ├── src/
│   │   ├── views/                 # 页面（含 tools/rtool 各工具组件、pet 桌宠设置页）
│   │   ├── stores/                # Pinia 状态（含 update-store 版本 / 更新）
│   │   ├── components/            # 公共组件（含 loading 加载动画）
│   │   ├── router/                # 路由
│   │   └── types/                 # 类型声明（electron.d.ts 等）
│   ├── public/
│   ├── vite.config.ts
│   └── dist/                      # 构建产物（已被 .gitignore 忽略）
│
└── .gitignore                     # 忽略依赖库与构建产物（node_modules / venv / dist 等）
```

---

## 环境要求

| 依赖 | 版本建议 | 说明 |
|------|----------|------|
| Node.js | ≥ 18 | Electron 28 要求，推荐 18 LTS |
| npm | 随 Node 安装 | 用于安装前端 / Electron 依赖 |
| Python | ≥ 3.8（建议 3.10） | 后端运行环境 |
| 操作系统 | Windows（推荐） | 部分功能依赖 Windows API |

---

## 快速开始（开发模式）

> 开发模式下 Electron **不会**自动拉起 Python 后端，需要手动启动后端进程；Electron 仅负责等待前端开发服务器（1495）就绪后加载页面。

### 1. 克隆仓库
```powershell
git clone <你的仓库地址>
cd RS-toolbox
```

### 2. 安装前端依赖
```powershell
cd frontend
npm install
```

### 3. 安装 Electron 依赖
```powershell
cd ../electron
npm install
```

### 4. 准备 Python 后端
```powershell
cd ../backend
# 创建并激活虚拟环境（可选但推荐）
python -m venv venv
.\venv\Scripts\activate
# 安装依赖（建议从已有的 venv 导出一份 requirements.txt）
# 若尚未导出，可参考以下核心依赖手动安装：
pip install flask flask-cors requests xlwings Pillow pandas openpyxl psutil websockets
# 数据库功能还需对应驱动，例如：pymysql / psycopg2 / pyodbc（按需安装）
```

### 5. 启动后端（终端 A）
```powershell
cd backend
.\venv\Scripts\activate
python src/seller_pc_helper_backend.py
# 默认监听 http://127.0.0.1:1494
```

### 6. 启动前端开发服务器（终端 B）
```powershell
cd frontend
npm run dev
# Vite 默认监听 http://localhost:1495
```

### 7. 启动 Electron（终端 C）
```powershell
cd electron
npm run dev
```
或者一步同时启动前端与 Electron：
```powershell
cd electron
npm run dev:all
```

### 可选配置
前端部分接口通过环境变量 `VITE_API_BASE_URL` 指向后端（主要用于头像 / 上传等），可在 `frontend/.env` 中配置：
```ini
VITE_API_BASE_URL=http://127.0.0.1:1494
```
大多数业务接口已在代码内默认指向 `http://127.0.0.1:1494`，未配置时也可正常工作。

---

## 生产构建与打包

### 1. 构建前端
```powershell
cd frontend
npm run build
# 产物输出到 frontend/dist
```

### 2. 打包桌面应用（Windows NSIS 安装包）
```powershell
cd electron
npm run build
# 产物输出到 electron/dist，包含 .exe 安装包
```

打包说明（`electron/package.json` 的 `build` 配置）：
- 将 `../frontend/dist` 复制到应用内的 `frontend/dist`；
- 将 `../backend/src/tools` 与 `../backend/src/dist`（cx_Freeze 打包后的后端）作为 `extraResources` 放入 `resources/backend`；
- 生产环境下 Electron 会自动启动 `resources/backend/seller_pc_helper_backend.exe`，无需手动运行 Python。

> 提示：若需重新生成后端可执行文件，请先使用 cx_Freeze 对 `backend/src/seller_pc_helper_backend.py` 进行打包，并将产物放置到 `backend/src/dist`。

---

## 发布新版本（GitHub 自动更新）

应用使用 **electron-updater**，从 GitHub Releases 检查 / 下载 / 安装更新。发布仓库：[`Jesse-white-rs/RS-Toolbox`](https://github.com/Jesse-white-rs/RS-Toolbox)。

### 发布前准备

1. 在 GitHub 创建 Personal Access Token，勾选 **`repo`** 权限。
2. 确认本地已完成前端构建、后端 cx_Freeze 产物就绪（与「生产构建与打包」相同）。
3. 修改 `electron/package.json` 中的 **`version`**（必须比当前线上最新版更高，例如 `2.0.2`）。

### 一键发布到 GitHub Releases

```powershell
# 设置 Token（当前 PowerShell 会话有效）
$env:GH_TOKEN="你的_GitHub_Token"

cd frontend
npm run build

cd ../electron
# 打包并上传到 GitHub Releases（生成安装包 + latest.yml）
npm run publish
```

成功后会在仓库的 [Releases](https://github.com/Jesse-white-rs/RS-Toolbox/releases) 生成正式版，资源大致包括：

| 文件 | 作用 |
|------|------|
| `RS-Toolbox-Setup-<version>.exe` | NSIS 安装包（文件名由 `artifactName` 固定） |
| `latest.yml` | electron-updater 读取的版本清单（路径/校验和必须与 exe 一致） |

用户端已安装的旧版本会自动检测到新版本；也可在「关于」页或点击侧边栏 Logo 手动「检查更新」。

### 发布规范（务必遵守）

- **Tag 使用英文语义化版本**：由 electron-builder 自动创建（如 `v2.0.2`）。**不要用中文 tag**（如「第一版」），否则下载 URL 编码易出错。
- **不要手动改安装包文件名**：`latest.yml` 里的 `path` 必须与 Release 中的 exe 文件名完全一致，否则会 404。
- **不要只上传 exe、漏传 `latest.yml`**：缺少清单则无法自动更新。
- 本地仅打包不上传时用 `npm run build`；需要发布更新时用 `npm run publish`。

### 版本号约定

- 客户端版本以 `electron/package.json` 的 `version` 为准（界面通过 `app.getVersion()` 显示）。
- 每次发版前务必升高该字段；已发布过的版本号不要复用。

---

## 常见问题

- **开发时页面空白 / 接口 404**：确认后端已启动在 `1494`，且前端 dev server 在 `1495` 正常运行。
- **端口冲突**：后端 HTTP 默认 `1494`、SSH WebSocket 默认 `1495`，若被占用可调整 `sshService.py` 中的 `SSH_WS_PORT` / 后端监听地址，并同步前端对应常量。
- **后端环境变量**：生产启动时 Electron 会注入 `TOOLS_DIR` 指向 `resources/backend/tools`，供后端加载工具脚本。
- **依赖缺失**：如从零重建 Python 环境，推荐从现有 `venv` 导出 `requirements.txt`（`pip freeze > requirements.txt`）后再安装，避免遗漏隐式依赖。
- **自动更新下载 404**：多为 Release 中 exe 文件名与 `latest.yml` 的 `path` 不一致，或使用了中文 tag。删除错误 Release 后按上文「发布新版本」重新 `npm run publish`。
- **开发环境提示无法更新**：`electron-updater` 仅在打包安装后的正式包中生效，`npm run dev` 下无法真实下载安装。

---

## 许可证

本项目前端 / Electron 部分许可证为 **ISC**（见 `electron/package.json`）。后端 Python 依赖各自遵循其开源协议。
