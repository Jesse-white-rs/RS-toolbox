/**
 * Electron Preload 脚本
 * 安全地暴露主进程 API 给渲染进程使用
 * 遵循上下文隔离原则，保护应用安全
 */

const { contextBridge, ipcRenderer } = require('electron');

// 封装常用 IPC 调用，避免重复代码
const invoke = (channel, args) => ipcRenderer.invoke(channel, args);
const send = (channel, args) => ipcRenderer.send(channel, args);

// 暴露给渲染进程的 API
contextBridge.exposeInMainWorld('electronAPI', {
  // 窗口控制
  windowControl: {
    minimize: () => send('window-minimize'),
    maximize: () => send('window-maximize'),
    unmaximize: () => send('window-unmaximize'),
    close: () => send('window-close'),
  },

  // 企业微信登录
  qywxLogin: () =>
    new Promise((resolve) => {
      ipcRenderer.once('wechat-login-token', (event, token) => {
        // 将 token 写入 localStorage
        localStorage.setItem('token', token);
        resolve(token);
      });
      // 触发扫码窗口等逻辑
      send('open-wechat-login');
    }),

  // 文件/目录操作
  saveFile: (filePath, newPath) => invoke('save-file', { filePath, newPath }),
  writeFile: (fullPath, b64) => invoke('write-file', { fullPath, b64 }),
  openFile: (filePath) => invoke('open-file', filePath),
  readFileAsBlob: (filePath) => invoke('read-file-as-blob', filePath),
  selectFolder: () => invoke('select-folder'),
  openFolder: (folderPath) => invoke('open-folder', folderPath),
  selectFile: () => invoke('select-file'),
  selectFiles: (filters) => invoke('select-files', filters),
  getFileSize: (filePath) => invoke('get-file-size', filePath),


  // 外部链接（企业微信跳转）
  openExternal: (url) => send('open-external', url),


  // 浏览器 / Web 打开
  openInChrome: (url) => invoke('open-in-chrome', url),
  openInElectronWindow: (url, title) =>
    send('open-in-electron-window', { url, title }),




  // 托盘菜单
  menuAction: (action) => send('tray-menu-action', action),
  onOpenAbout: (callback) => ipcRenderer.on('open-about', () => callback()),

  // 悬浮窗通信
  floating: {
    drag: (dx, dy) => send('floating-drag', { dx, dy }),
    resize: (w, h, mode, ballSize) => send('floating-resize', { w, h, mode, ballSize }),
    hide: () => send('floating-hide'),
    navigate: (route) => send('floating-navigate', route),
    // 窗口移动（漫步用）
    moveTo: (x, y, duration, ballSize) => send('floating-move-to', { x, y, duration, ballSize }),
    stopMove: () => send('floating-stop-move'),
    getWorkArea: () => invoke('floating-get-work-area'),
    // 皮肤（已改用 .codex-pet 包，不再用单 GIF）
    skin: {
      getCurrent: () => invoke('floating-skin-get-current'),
    },
    // 球大小
    ballSize: {
      get: () => invoke('floating-ball-size-get'),
      set: (size) => invoke('floating-ball-size-set', size),
    },
    // 定时提醒
    reminder: {
      get: () => invoke('floating-reminder-get'),
      set: (cfg) => invoke('floating-reminder-set', cfg),
    },
    // AI 对话（支持上下文）
    chat: {
      send: (message, context, history) => invoke('floating-chat-send', { message, context, history }),
    },
    // API 配置
    apiConfig: {
      get: () => invoke('floating-api-config-get'),
      set: (cfg) => invoke('floating-api-config-set', cfg),
      test: (cfg) => invoke('floating-api-config-test', cfg),
    },
    // 宠物数据持久化
    petData: {
      get: () => invoke('floating-petdata-get'),
      save: (data) => invoke('floating-petdata-save', data),
    },
    // 互动指令（设置页触发，让浮动窗播放对应动作/气泡/粒子）
    interact: (type) => invoke('floating-interact', type),
  },
  // 桌宠包（.codex-pet 格式）管理
  petPack: {
    list: (page, pageSize) => invoke('pet-list', page, pageSize),
    getCurrent: () => invoke('pet-get-current'),
    select: (id) => invoke('pet-select', id),
    upload: () => invoke('pet-upload'),
    delete: (id) => invoke('pet-delete', id),
  },
  onFloatingGoto: (callback) =>
    ipcRenderer.on('floating-goto', (event, route) => callback(route)),
  onFloatingShowBubble: (callback) =>
    ipcRenderer.on('floating-show-bubble', (event, text) => callback(text)),
  // 宠物数据变更通知（从设置页触发，主进程广播到浮动窗口）
  onBallSizeChanged: (callback) =>
    ipcRenderer.on('floating-ball-size-changed', (event, size) => callback(size)),
  onPetDataChanged: (callback) =>
    ipcRenderer.on('floating-petdata-changed', (event, data) => callback(data)),
  // 设置页互动指令（转发后由主进程推回浮动窗执行）
  onFloatingInteractDo: (callback) =>
    ipcRenderer.on('floating-interact-do', (event, type) => callback(type)),
  // 桌宠包变更通知（从设置页触发，主进程广播到浮动窗口）
  onPetPackChanged: (callback) =>
    ipcRenderer.on('pet-pack-changed', (event, pack) => callback(pack)),

  // 截屏工具
  screenshot: {
    start: () => invoke('screenshot:start'),
    getConfig: () => invoke('screenshot:get-config'),
    setConfig: (partial) => invoke('screenshot:set-config', partial),
    listHistory: () => invoke('screenshot:list'),
    copyImage: (p) => invoke('screenshot:copy-image', p),
    deleteImage: (p) => invoke('screenshot:delete-image', p),
  },
  onScreenshotSaved: (callback) =>
    ipcRenderer.on('screenshot:saved', (event, record) => callback(record)),
  onScreenshotError: (callback) =>
    ipcRenderer.on('screenshot:error', (event, msg) => callback(msg)),

  // 自动更新（electron-updater / GitHub Releases）
  updater: {
    getVersion: () => invoke('updater:get-version'),
    check: () => invoke('updater:check'),
    download: () => invoke('updater:download'),
    install: () => invoke('updater:install'),
    onChecking: (callback) =>
      ipcRenderer.on('updater:checking', () => callback()),
    onAvailable: (callback) =>
      ipcRenderer.on('updater:available', (_e, info) => callback(info)),
    onNotAvailable: (callback) =>
      ipcRenderer.on('updater:not-available', (_e, info) => callback(info)),
    onProgress: (callback) =>
      ipcRenderer.on('updater:progress', (_e, progress) => callback(progress)),
    onDownloaded: (callback) =>
      ipcRenderer.on('updater:downloaded', (_e, info) => callback(info)),
    onError: (callback) =>
      ipcRenderer.on('updater:error', (_e, err) => callback(err)),
  },
});

// 监听窗口状态变化，将主进程事件转发为浏览器自定义事件
ipcRenderer.on('window-state-changed', (event, state) => {
  console.log('Window state changed event received in preload:', state);
  window.dispatchEvent(
    new CustomEvent('window-state-changed', { detail: state })
  );
});