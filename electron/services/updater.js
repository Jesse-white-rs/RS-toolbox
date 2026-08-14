/**
 * 基于 electron-updater 的 GitHub Releases 自动更新服务
 */
const { app, ipcMain } = require("electron");
const { autoUpdater } = require("electron-updater");
const { exec } = require("child_process");
const log = require("electron-log");

class UpdaterService {
  constructor(windowService, backendService) {
    this.windowService = windowService;
    this.backendService = backendService;
    this.initialized = false;
    this.installing = false;
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;

    autoUpdater.logger = log;
    autoUpdater.autoDownload = false;
    autoUpdater.autoInstallOnAppQuit = true;

    this.registerEvents();
    this.registerIpc();

    log.info("UpdaterService 初始化完成, 当前版本:", app.getVersion());
  }

  send(channel, data) {
    const win = this.windowService?.mainWindow;
    if (win && !win.isDestroyed()) {
      win.webContents.send(channel, data);
    }
  }

  registerEvents() {
    autoUpdater.on("checking-for-update", () => {
      log.info("正在检查更新...");
      this.send("updater:checking");
    });

    autoUpdater.on("update-available", (info) => {
      log.info("发现新版本:", info.version);
      this.send("updater:available", {
        version: info.version,
        releaseDate: info.releaseDate,
        releaseNotes: info.releaseNotes || "",
      });
    });

    autoUpdater.on("update-not-available", (info) => {
      log.info("已是最新版本:", info.version);
      this.send("updater:not-available", {
        version: info.version,
      });
    });

    autoUpdater.on("error", (err) => {
      const message = err?.message || String(err);
      log.error("更新出错:", message);
      this.send("updater:error", { message });
    });

    autoUpdater.on("download-progress", (progress) => {
      this.send("updater:progress", {
        percent: progress.percent,
        transferred: progress.transferred,
        total: progress.total,
        bytesPerSecond: progress.bytesPerSecond,
      });
    });

    autoUpdater.on("update-downloaded", (info) => {
      log.info("更新下载完成:", info.version);
      this.send("updater:downloaded", {
        version: info.version,
        releaseNotes: info.releaseNotes || "",
      });
    });
  }

  /**
   * 安装前彻底退出：托盘 / 悬浮窗 / 主窗口 / 后端，避免进程挂起导致无法覆盖安装
   */
  prepareInstall() {
    app.isQuiting = true;
    app.isUpdating = true;

    try {
      this.windowService?.prepareForFullQuit?.();
    } catch (e) {
      log.error("prepareForFullQuit 失败:", e);
    }

    try {
      this.backendService?.stopBackend?.();
    } catch (e) {
      log.error("stopBackend 失败:", e);
    }

    // 兜底清理可能残留的后端进程
    if (process.platform === "win32") {
      try {
        exec("taskkill /F /T /IM seller_pc_helper_backend.exe", { windowsHide: true });
      } catch {
        /* ignore */
      }
    }
  }

  registerIpc() {
    ipcMain.handle("updater:get-version", () => app.getVersion());

    ipcMain.handle("updater:check", async () => {
      if (!app.isPackaged) {
        this.send("updater:error", {
          message: "开发环境不支持自动更新，请使用打包后的安装包测试",
        });
        return { ok: false, reason: "dev" };
      }
      try {
        const result = await autoUpdater.checkForUpdates();
        return { ok: true, version: result?.updateInfo?.version };
      } catch (err) {
        const message = err?.message || String(err);
        log.error("检查更新失败:", message);
        this.send("updater:error", { message });
        return { ok: false, reason: message };
      }
    });

    ipcMain.handle("updater:download", async () => {
      if (!app.isPackaged) {
        return { ok: false, reason: "dev" };
      }
      try {
        await autoUpdater.downloadUpdate();
        return { ok: true };
      } catch (err) {
        const message = err?.message || String(err);
        log.error("下载更新失败:", message);
        this.send("updater:error", { message });
        return { ok: false, reason: message };
      }
    });

    ipcMain.handle("updater:install", () => {
      if (this.installing) return { ok: true, reason: "already-installing" };
      this.installing = true;
      log.info("准备退出并安装更新...");

      this.prepareInstall();

      // 稍等清理完成后再交给 electron-updater 拉起安装包
      setTimeout(() => {
        try {
          // isSilent=false, isForceRunAfter=true（装完自动重启）
          autoUpdater.quitAndInstall(false, true);
        } catch (e) {
          log.error("quitAndInstall 失败，回退 app.quit():", e);
          app.quit();
        }
      }, 600);

      return { ok: true };
    });
  }

  /** 启动后静默检查（不弹窗由前端决定） */
  checkOnStartup() {
    if (!app.isPackaged) return;
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch((err) => {
        log.warn("启动时检查更新失败:", err?.message || err);
      });
    }, 5000);
  }
}

module.exports = { UpdaterService };
