/**
 * Electron 主进程入口文件
 * 负责应用生命周期管理、窗口创建、服务初始化和事件处理
 */

const { app, BrowserWindow, ipcMain, protocol } = require("electron");
const path = require("path");
const fs = require("fs");
const log = require("electron-log");

// 环境变量
const isDev = !app.isPackaged;
const gotTheLock = app.requestSingleInstanceLock();

// 全局服务实例
let windowService;

/**
 * 单实例检查：防止应用多开
 */
if (!gotTheLock) {
  log.warn("应用已在运行，退出当前实例");
  app.quit();
} else {
  /**
   * 处理第二个实例启动事件
   * 当用户尝试打开第二个实例时，激活现有窗口
   */
  app.on("second-instance", () => {
    if (windowService?.mainWindow && !windowService.mainWindow.isDestroyed()) {
      if (windowService.mainWindow.isMinimized()) {
        windowService.mainWindow.restore();
      }
      if (!windowService.mainWindow.isVisible()) {
        windowService.mainWindow.show();
      }
      windowService.mainWindow.focus();
      log.info("激活现有窗口");
    }
  });

  // 服务模块导入
  const servicesPath = path.join(__dirname, "services");
  const { WindowService } = require(path.join(servicesPath, "window"));
  const { BackendService } = require(path.join(servicesPath, "backend"));
  const { IpcService } = require(path.join(servicesPath, "ipc"));
  const { ScreenshotService } = require(path.join(servicesPath, "screenshot"));
  const { UpdaterService } = require(path.join(servicesPath, "updater"));

  // 日志配置
  log.transports.file.level = isDev ? "debug" : "info";
  log.info("应用启动 - 环境: ", isDev ? "开发" : "生产");

  /**
   * 服务初始化
   */
  try {
    windowService = new WindowService();
    const backendService = new BackendService();
    const screenshotService = new ScreenshotService(windowService);
    screenshotService.init();
    const updaterService = new UpdaterService(windowService, backendService);

    // IPC 服务初始化
    const ipcService = new IpcService(
      app,
      windowService,
    );

    log.info("所有服务初始化完成");

    /**
     * 应用准备就绪事件处理
     */
    app.whenReady().then(() => {
      log.info("Electron 应用准备就绪");

      // 启动后端服务
      backendService.startBackend(isDev);

      // 创建主窗口
      const isFirstCreate = !windowService.mainWindow || windowService.mainWindow.isDestroyed();
      windowService.createWindow();
      
      // 首次创建时加载页面和注册事件
      if (isFirstCreate) {
        windowService.loadPage(isDev);
        windowService.registerWindowEvents();
        log.info("主窗口创建完成");
      }

      // 创建桌面悬浮窗（夸克风格）
      windowService.createFloatingWindow();
      log.info("悬浮窗已创建");

      // 注册 IPC 通信处理程序
      ipcService.register();

      // 初始化自动更新（GitHub Releases）
      // 检查更新由前端触发（启动静默检查 / 用户手动检查）
      updaterService.init();

      /**
       * macOS 激活事件处理
       * 当应用被激活时（如点击 Dock 图标）
       */
      app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) {
          // 重新创建窗口
          const isFirstCreate = !windowService.mainWindow || windowService.mainWindow.isDestroyed();
          windowService.createWindow();
          if (isFirstCreate) {
            windowService.loadPage(isDev);
            windowService.registerWindowEvents();
          }
        } else if (windowService.mainWindow) {
          // 激活现有窗口
          if (!windowService.mainWindow.isVisible()) {
            windowService.mainWindow.show();
          }
          windowService.mainWindow.focus();
        }
      });
    }).catch(error => {
      log.error("应用启动失败:", error);
      app.quit();
    });

    /**
     * 所有窗口关闭事件处理
     * 在非 macOS 平台上退出应用
     */
    app.on("window-all-closed", () => {
      if (process.platform !== "darwin") {
        backendService.stopBackend();
        app.quit();
      }
    });

    /**
     * 应用退出前清理
     */
    app.on("before-quit", () => {
      log.info("应用即将退出，执行清理操作");
      app.isQuiting = true;
      try {
        screenshotService.dispose();
      } catch {
        /* ignore */
      }
      try {
        backendService.stopBackend();
      } catch {
        /* ignore */
      }
      // 更新安装流程已在 updater 中做过 prepare；此处再兜底一次
      try {
        windowService.prepareForFullQuit();
      } catch {
        try {
          windowService.cleanupAndClose();
        } catch {
          /* ignore */
        }
      }
    });

    /**
     * IPC 通信：打开新窗口
     * 用于在独立窗口中打开外部链接
     */
    ipcMain.on("open-in-electron-window", (event, { url, title }) => {
      try {
        const win = new BrowserWindow({
          width: 900,
          height: 700,
          titleBarOverlay: {
            color: "#2f3241",
            symbolColor: "#74b1be",
            height: 30,
          },
          title: title || "新窗口",
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
          },
        });
        win.loadURL(url);
        log.info(`打开新窗口: ${title} - ${url}`);
      } catch (error) {
        log.error("打开新窗口失败:", error);
      }
    });

    /**
     * 证书错误处理
     * 忽略 SSL 证书错误（用于开发环境或内部网络）
     */
    app.on("certificate-error", (event, webContents, url, error, certificate, callback) => {
      event.preventDefault();
      callback(true);
      if (isDev) {
        log.warn(`忽略证书错误: ${url} - ${error}`);
      }
    });

  } catch (error) {
    log.error("服务初始化失败:", error);
    app.quit();
  }
}
