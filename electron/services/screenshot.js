const {
  BrowserWindow,
  desktopCapturer,
  screen,
  nativeImage,
  globalShortcut,
  clipboard,
  ipcMain,
  app,
} = require("electron");
const path = require("path");
const fs = require("fs");
const log = require("electron-log");

const DEFAULT_CONFIG = {
  enabled: true, // 是否启用全局快捷键
  hotkey: "CommandOrControl+Shift+S", // 截屏快捷键
  autoCopy: true, // 截屏后自动复制到剪贴板
  saveToHistory: true, // 截屏后自动保存到历史
};

/**
 * 截屏服务：负责屏幕捕获、区域选择叠加窗、标注、快捷键、历史与剪贴板
 */
class ScreenshotService {
  constructor(windowService) {
    this.windowService = windowService;
    this.captureWin = null;
    this.capturing = false;
    this.config = null;
    this._regKey = null;
    try {
      this.configPath = path.join(app.getPath("userData"), "screenshot-config.json");
      this.historyDir = path.join(app.getPath("userData"), "screenshots");
    } catch {
      this.configPath = null;
      this.historyDir = null;
    }
  }

  init() {
    this._loadConfig();
    this._ensureHistoryDir();
    this._registerShortcut();
    this._registerIpc();
  }

  dispose() {
    try {
      globalShortcut.unregisterAll();
    } catch {
      /* ignore */
    }
    if (this.captureWin && !this.captureWin.isDestroyed()) {
      this.captureWin.close();
    }
  }

  // ============ 配置 ============
  _loadConfig() {
    try {
      if (this.configPath && fs.existsSync(this.configPath)) {
        const raw = JSON.parse(fs.readFileSync(this.configPath, "utf8"));
        this.config = { ...DEFAULT_CONFIG, ...raw };
      } else {
        this.config = { ...DEFAULT_CONFIG };
      }
    } catch {
      this.config = { ...DEFAULT_CONFIG };
    }
    this._saveConfig();
  }

  _saveConfig() {
    try {
      if (this.configPath) {
        fs.writeFileSync(this.configPath, JSON.stringify(this.config, null, 2));
      }
    } catch (e) {
      log.error("保存截屏配置失败", e);
    }
  }

  _ensureHistoryDir() {
    try {
      if (this.historyDir && !fs.existsSync(this.historyDir)) {
        fs.mkdirSync(this.historyDir, { recursive: true });
      }
    } catch (e) {
      log.error("创建截屏历史目录失败", e);
    }
  }

  getConfig() {
    return this.config;
  }

  setConfig(partial) {
    this.config = { ...this.config, ...partial };
    this._saveConfig();
    const ok = this._registerShortcut();
    // 若启用了快捷键但注册失败（通常是被其他程序占用），通知前端
    if (this.config.enabled && this.config.hotkey && !ok) {
      this._notifyError(`快捷键「${this.config.hotkey}」注册失败，可能已被其他程序占用`);
    }
    return { ...this.config, shortcutRegistered: ok };
  }

  _registerShortcut() {
    if (this._regKey) {
      try {
        globalShortcut.unregister(this._regKey);
      } catch {
        /* ignore */
      }
      this._regKey = null;
    }
    if (!this.config.enabled || !this.config.hotkey) return true;
    try {
      // 若该快捷键已被本进程或其他来源注册，先释放，避免注册失败
      if (globalShortcut.isRegistered(this.config.hotkey)) {
        globalShortcut.unregister(this.config.hotkey);
      }
      const ok = globalShortcut.register(this.config.hotkey, () => {
        this.startCapture();
      });
      if (ok) {
        this._regKey = this.config.hotkey;
      } else {
        log.warn("截屏快捷键注册失败:", this.config.hotkey);
      }
      return ok;
    } catch (e) {
      log.error("注册截屏快捷键异常", e);
      return false;
    }
  }

  // ============ 捕获 ============
  async startCapture() {
    if (this.capturing) return;
    this.capturing = true;
    // 捕获前隐藏悬浮窗，避免它出现在截图中
    try {
      const fw = this.windowService && this.windowService.floatingWindow;
      this._floatingWasVisible = !!(fw && fw.isVisible() && !fw.isDestroyed());
      this.windowService.hideFloatingWindow();
    } catch {
      this._floatingWasVisible = false;
    }
    try {
      const cursor = screen.getCursorScreenPoint();
      const display = screen.getDisplayNearestPoint(cursor);
      const { x, y, width, height } = display.bounds;
      const scaleFactor = display.scaleFactor || 1;

      const sources = await desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: {
          width: Math.round(width * scaleFactor),
          height: Math.round(height * scaleFactor),
        },
      });

      let source = null;
      if (display.id != null) {
        source = sources.find(
          (s) => s.display_id && String(s.display_id) === String(display.id)
        );
      }
      if (!source && sources.length) source = sources[0];
      if (!source) throw new Error("未找到可用的屏幕源");

      const dataUrl = source.thumbnail.toDataURL();
      this._openCaptureWindow({
        x,
        y,
        width,
        height,
        scaleFactor,
        dataUrl,
        autoCopy: this.config.autoCopy,
        saveToHistory: this.config.saveToHistory,
      });
    } catch (e) {
      log.error("截屏启动失败", e);
      this.capturing = false;
      this._notifyError(e && e.message ? e.message : String(e));
    }
  }

  _openCaptureWindow(info) {
    if (this.captureWin && !this.captureWin.isDestroyed()) {
      this.captureWin.close();
    }
    const preload = path.join(__dirname, "../screenshot-capture-preload.js");
    this.captureWin = new BrowserWindow({
      x: info.x,
      y: info.y,
      width: info.width,
      height: info.height,
      frame: false,
      transparent: true,
      backgroundColor: "#00000000",
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      hasShadow: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload,
      },
    });
    this.captureWin.setAlwaysOnTop(true, "screen-saver");
    this.captureWin.loadFile(path.join(__dirname, "../screenshot-capture.html"));
    this.captureWin.once("ready-to-show", () => this.captureWin.show());
    this.captureWin.webContents.once("did-finish-load", () => {
      this.captureWin.webContents.send("screenshot:init", {
        dataUrl: info.dataUrl,
        width: info.width,
        height: info.height,
        scaleFactor: info.scaleFactor,
        autoCopy: info.autoCopy,
        saveToHistory: info.saveToHistory,
      });
    });
    this.captureWin.on("closed", () => {
      this.capturing = false;
      this.captureWin = null;
    });
  }

  // ============ IPC ============
  _registerIpc() {
    const restoreFloating = () => {
      if (this._floatingWasVisible) {
        try {
          const fw = this.windowService && this.windowService.floatingWindow;
          if (fw && !fw.isDestroyed()) fw.show();
        } catch {
          /* ignore */
        }
      }
      this._floatingWasVisible = false;
    };

    ipcMain.on("screenshot:result", (event, payload) => {
      this._handleResult(payload).finally(() => {
        if (this.captureWin && !this.captureWin.isDestroyed()) {
          this.captureWin.close();
        }
        this.capturing = false;
        restoreFloating();
      });
    });

    ipcMain.on("screenshot:cancel", () => {
      if (this.captureWin && !this.captureWin.isDestroyed()) {
        this.captureWin.close();
      }
      this.capturing = false;
      restoreFloating();
    });

    ipcMain.handle("screenshot:start", () => this.startCapture());

    ipcMain.handle("screenshot:get-config", () => this.getConfig());
    ipcMain.handle("screenshot:set-config", (e, partial) => this.setConfig(partial));

    ipcMain.handle("screenshot:list", () => this.listHistory());
    ipcMain.handle("screenshot:copy-image", (e, p) => this.copyImageFile(p));
    ipcMain.handle("screenshot:delete-image", (e, p) => this.deleteImage(p));
  }

  async _handleResult(payload) {
    let buffer = null;
    try {
      if (payload && payload.buffer) buffer = Buffer.from(payload.buffer);
    } catch (e) {
      log.error("截屏数据解析失败", e);
      return;
    }
    if (!buffer) return;

    if (payload.copy) {
      try {
        clipboard.writeImage(nativeImage.createFromBuffer(buffer));
      } catch (e) {
        log.error("复制到剪贴板失败", e);
      }
    }

    if (payload.save) {
      try {
        this._ensureHistoryDir();
        const name = `shot-${Date.now()}.png`;
        const full = path.join(this.historyDir, name);
        fs.writeFileSync(full, buffer);
        this._notifySaved({
          name,
          path: full,
          createdAt: Date.now(),
          size: buffer.length,
        });
      } catch (e) {
        log.error("保存截屏历史失败", e);
      }
    }
  }

  // ============ 历史 ============
  listHistory() {
    try {
      if (!this.historyDir || !fs.existsSync(this.historyDir)) return [];
      const files = fs
        .readdirSync(this.historyDir)
        .filter((f) => f.toLowerCase().endsWith(".png"))
        .sort()
        .reverse();
      return files.map((f) => {
        const fp = path.join(this.historyDir, f);
        let stat = null;
        try {
          stat = fs.statSync(fp);
        } catch {
          /* ignore */
        }
        return {
          name: f,
          path: fp,
          createdAt: stat ? stat.mtimeMs : Date.now(),
          size: stat ? stat.size : 0,
        };
      });
    } catch (e) {
      log.error("读取截屏历史失败", e);
      return [];
    }
  }

  copyImageFile(p) {
    try {
      if (!p) return false;
      clipboard.writeImage(nativeImage.createFromPath(p));
      return true;
    } catch (e) {
      log.error("复制历史图片失败", e);
      return false;
    }
  }

  deleteImage(p) {
    try {
      if (!p || !this.historyDir || !p.startsWith(this.historyDir)) return false;
      if (fs.existsSync(p)) fs.unlinkSync(p);
      return true;
    } catch (e) {
      log.error("删除历史图片失败", e);
      return false;
    }
  }

  _notifySaved(record) {
    try {
      const mw = this.windowService && this.windowService.mainWindow;
      if (mw && !mw.isDestroyed()) mw.webContents.send("screenshot:saved", record);
    } catch {
      /* ignore */
    }
  }

  _notifyError(msg) {
    try {
      const mw = this.windowService && this.windowService.mainWindow;
      if (mw && !mw.isDestroyed()) mw.webContents.send("screenshot:error", msg);
    } catch {
      /* ignore */
    }
  }
}

module.exports = { ScreenshotService };
