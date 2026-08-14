const { BrowserWindow, ipcMain, dialog, Tray, Menu, app, screen, powerMonitor } = require("electron");
const path = require("path");
const fs = require("fs");
const https = require("https");
const http = require("http");
const { exec } = require("child_process");

// 关闭 Windows 上的窗口动画，避免 hide()/show() 引起的闪烁
if (process.platform === "win32") {
  app.commandLine.appendSwitch("wm-window-animations-disabled");
}
let tray = null;
let mainWindow;

class WindowService {
  constructor() {
    this.mainWindow = null;
    this.normalBounds = null;
    this.trayMenuWindow = null;
    this.floatingWindow = null;
    this.floatingCollapsed = { w: 64, h: 64 };
    this.floatingExpanded = { w: 260, h: 430 };
    this.BUBBLE_ROOM = 70; // 收起态上方预留给气泡的透明空间
    this.COLLAPSED_W = 200; // 收起态窗口宽度（球靠右，左侧留给气泡）
    this.floatingRightMargin = 12; // 悬浮球距屏幕右边缘的距离
    this.floatingHomePos = { x: 0, y: 0 }; // 收起态"家"位置，点击按钮后还原到此
    this.floatingIsExpanded = false; // 当前是否展开态
    this._animTimer = null; // 动画定时器
    this._idleMinutes = 0;           // 连续活跃分钟数
    this._idleCheckTimer = null;     // 空闲检测定时器
  }

  // 获取主屏工作区尺寸
  getWorkArea() {
    const { width, height } = screen.getPrimaryDisplay().workAreaSize;
    return { sw: width, sh: height };
  }

  // 始终贴右边缘的 X 坐标（按当前窗口宽度计算）
  dockRightX(w) {
    const { sw } = this.getWorkArea();
    return Math.max(0, sw - w - this.floatingRightMargin);
  }

  // 将 X 钳制在工作区内
  clampX(x, w) {
    const { sw } = this.getWorkArea();
    return Math.min(Math.max(0, x), Math.max(0, sw - w));
  }

  // 将 Y 钳制在工作区内
  clampY(y, h) {
    const { sh } = this.getWorkArea();
    return Math.min(Math.max(0, y), Math.max(0, sh - h));
  }

  // 清掉之前的动画（如果有），避免重叠
  _clearAnim() {
    if (this._animTimer) {
      clearInterval(this._animTimer);
      this._animTimer = null;
    }
  }

  // 手动插帧动画：从当前 bounds 平滑过渡到目标 bounds
  // Windows 透明窗口 setBounds(..., true) 动画不可靠，故自己实现
  _animateBounds(from, to, duration = 200) {
    this._clearAnim();
    const win = this.floatingWindow;
    if (!win || win.isDestroyed()) return;

    const startTime = Date.now();
    const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

    this._animTimer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const t = easeOutCubic(progress);

      const cx = Math.round(from.x + (to.x - from.x) * t);
      const cy = Math.round(from.y + (to.y - from.y) * t);
      const cw = Math.round(from.width + (to.width - from.width) * t);
      const ch = Math.round(from.height + (to.height - from.height) * t);

      win.setBounds({ x: cx, y: cy, width: cw, height: ch }, false);

      if (progress >= 1) {
        this._clearAnim();
        // 最终精确设置一帧，确保无浮点误差
        win.setBounds(to, false);
        // Windows 透明窗口刷新命中测试区域
        if (process.platform === "win32") {
          win.setIgnoreMouseEvents(false);
        }
      }
    }, 16); // ~60fps
  }

  // 手动插帧移动动画：从当前位置平滑移动到目标位置（漫步用）
  _animateMoveTo(targetX, targetY, duration, winW, winH) {
    this._clearAnim();
    const win = this.floatingWindow;
    if (!win || win.isDestroyed()) return;

    // 钳制目标位置在屏幕工作区内
    const { sw, sh } = this.getWorkArea();
    const clampedX = Math.min(Math.max(0, targetX), Math.max(0, sw - (winW || this.COLLAPSED_W)));
    const clampedY = Math.min(Math.max(0, targetY), Math.max(0, sh - (winH || 134)));

    const [fromX, fromY] = win.getPosition();
    const startTime = Date.now();
    const easeInOutQuad = (t) => t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;

    this._animTimer = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const t = easeInOutQuad(progress);

      const cx = Math.round(fromX + (clampedX - fromX) * t);
      const cy = Math.round(fromY + (clampedY - fromY) * t);

      win.setPosition(cx, cy, false);

      if (progress >= 1) {
        this._clearAnim();
        // 漫步结束后更新 home 位置
        this.floatingHomePos = { x: cx, y: cy };
      }
    }, 20);
  }

  // 宠物数据路径
  getPetDataPath() {
    try { return path.join(app.getPath("userData"), "floating-petdata.json"); }
    catch { return null; }
  }

  loadPetData() {
    const p = this.getPetDataPath();
    const defaults = {
      mood: 70, xp: 0,
      petName: '小任', petSpecies: '猫', petPersonality: '俏皮可爱',
      petSpeechTag: '喵~', petOwnerTitle: '主人', customPersonality: '',
    };
    if (!p) return { ...defaults };
    try {
      if (fs.existsSync(p)) {
        const d = JSON.parse(fs.readFileSync(p, "utf8"));
        if (d && typeof d.mood === "number") {
          // 「状态动画映射」功能已废弃，清理旧字段，避免覆盖桌宠包动作 GIF
          if (d.stateGifs !== undefined) delete d.stateGifs;
          return { ...defaults, ...d };
        }
      }
    } catch { /* ignore */ }
    return { ...defaults };
  }

  savePetData(data) {
    const p = this.getPetDataPath();
    if (!p) return;
    try { fs.writeFileSync(p, JSON.stringify(data)); }
    catch { /* ignore */ }
  }

  // ============ Codex 桌宠包（.codex-pet 格式）管理 ============
  // 一个 .codex-pet 包 = 一个文件夹 + pet.json + spritesheet.webp
  // spritesheet: 1536×2288, 11行×8列, 每帧192×208
  // 行号→动作映射:
  //   0=idle, 1=running-right, 2=running-left, 3=waving,
  //   4=jumping, 5=failed, 6=waiting, 7=running,
  //   8=review, 9=look-right-side, 10=look-left-side
  get CODEX_ACTIONS() {
    return [
      "idle", "running-right", "running-left", "waving",
      "jumping", "failed", "waiting", "running",
      "review", "look-right-side", "look-left-side",
    ];
  }

  // 动作名 → spritesheet 行号
  get CODEX_ACTION_ROWS() {
    return {
      "idle": 0, "running-right": 1, "running-left": 2, "waving": 3,
      "jumping": 4, "failed": 5, "waiting": 6, "running": 7,
      "review": 8, "look-right-side": 9, "look-left-side": 10,
    };
  }

  // spritesheet 规格常量
  get SPRITE_FRAME_W() { return 192; }
  get SPRITE_FRAME_H() { return 208; }
  get SPRITE_COLS() { return 8; }

  getDefaultPetsDir() { return path.join(__dirname, "../assets/pets"); }
  getUserPetsDir() {
    const dir = path.join(app.getPath("userData"), "pets");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  getPetStatePath() {
    try { return path.join(app.getPath("userData"), "pet-state.json"); }
    catch { return null; }
  }

  loadPetState() {
    const p = this.getPetStatePath();
    if (!p) return { currentPetId: "" };
    try {
      if (fs.existsSync(p)) {
        const d = JSON.parse(fs.readFileSync(p, "utf8"));
        if (d && typeof d.currentPetId === "string") return d;
      }
    } catch { /* ignore */ }
    return { currentPetId: "" };
  }

  savePetState(state) {
    const p = this.getPetStatePath();
    if (!p) return;
    try { fs.writeFileSync(p, JSON.stringify(state, null, 2)); }
    catch { /* ignore */ }
  }

  // 扫描 .codex-pet 目录，读取 pet.json
  _scanCodexPacks() {
    const sources = [
      { source: "default", dir: this.getDefaultPetsDir() },
      { source: "user", dir: this.getUserPetsDir() },
    ];
    const byId = new Map();
    for (const { source, dir } of sources) {
      if (!fs.existsSync(dir)) continue;
      let folders = [];
      try {
        folders = fs.readdirSync(dir, { withFileTypes: true })
          .filter((d) => d.isDirectory() && d.name.endsWith(".codex-pet"))
          .map((d) => d.name);
      } catch { continue; }
      for (const folder of folders) {
        const packDir = path.join(dir, folder);
        const jsonPath = path.join(packDir, "pet.json");
        const spritesheetPath = path.join(packDir, "spritesheet.webp");
        if (!fs.existsSync(jsonPath) || !fs.existsSync(spritesheetPath)) continue;
        try {
          const meta = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
          const packId = folder; // 文件夹名即 ID（如 gangzi.codex-pet）
          const displayName = meta.displayName || folder.replace(".codex-pet", "");
          const pack = {
            id: packId,
            name: displayName,
            displayName: meta.displayName || displayName,
            description: meta.description || "",
            kind: meta.kind || "object",
            spriteVersion: meta.spriteVersionNumber || 1,
            source,
            spritesheetPath,
            jsonPath,
            dir: packDir,
            // 动作→行号映射
            actionRows: this.CODEX_ACTION_ROWS,
            frameW: this.SPRITE_FRAME_W,
            frameH: this.SPRITE_FRAME_H,
            cols: this.SPRITE_COLS,
          };
          byId.set(packId, pack);
        } catch { /* ignore broken json */ }
      }
    }
    return Array.from(byId.values());
  }

  listPetPacks(page = 1, pageSize = 12) {
    const all = this._scanCodexPacks();
    const total = all.length;
    const safePage = Math.max(1, page | 0);
    const safeSize = Math.max(1, pageSize | 0);
    const start = (safePage - 1) * safeSize;
    const items = all.slice(start, start + safeSize);
    return { items, total, page: safePage, pageSize: safeSize };
  }

  _copyDir(src, dest) {
    fs.mkdirSync(dest, { recursive: true });
    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
      const s = path.join(src, entry.name);
      const d = path.join(dest, entry.name);
      if (entry.isDirectory()) this._copyDir(s, d);
      else fs.copyFileSync(s, d);
    }
  }

  getCurrentPetPack() {
    const state = this.loadPetState();
    const packs = this._scanCodexPacks();
    if (!state.currentPetId && packs.length) {
      const first = packs.find((p) => p.source === "default") || packs[0];
      return first;
    }
    const pack = packs.find((p) => p.id === state.currentPetId);
    return pack || null;
  }

  selectPetPack(id) {
    const pack = this._scanCodexPacks().find((p) => p.id === id);
    if (!pack) return { success: false, error: "桌宠包不存在" };
    const state = this.loadPetState();
    state.currentPetId = id;
    this.savePetState(state);
    this._broadcastPetPackChanged(pack);
    return { success: true, pack };
  }

  // 上传 .codex-pet ZIP 包 → 解压到用户 pets 目录
  async uploadPetPack() {
    try {
      const result = await dialog.showOpenDialog(this.mainWindow || undefined, {
        title: "选择 .codex-pet ZIP 包",
        filters: [{ name: "ZIP 压缩包", extensions: ["zip"] }],
        properties: ["openFile"],
      });
      if (result.canceled || !result.filePaths || !result.filePaths.length) {
        return { success: false, canceled: true };
      }
      const zipPath = result.filePaths[0];

      // 用 PowerShell 解压 ZIP（Windows 原生，无额外依赖）
      const tempDir = path.join(app.getPath("temp"), "codex-pet-extract-" + Date.now());
      try {
        if (process.platform === "win32") {
          await this._execAsync(`powershell -Command "Expand-Archive -Path '${zipPath}' -DestinationPath '${tempDir}' -Force"`);
        } else {
          // macOS / Linux 用 unzip
          await this._execAsync(`unzip -o "${zipPath}" -d "${tempDir}"`);
        }
      } catch (e) {
        return { success: false, error: "ZIP 解压失败: " + (e.message || "") };
      }

      // 在解压目录中查找 pet.json
      const petJsonPath = this._findFileRecursive(tempDir, "pet.json");
      if (!petJsonPath) {
        this._removeDir(tempDir);
        return { success: false, error: "ZIP 包中未找到 pet.json，请确保是有效的 .codex-pet 包" };
      }

      // 读取 pet.json 获取 ID
      let meta;
      try { meta = JSON.parse(fs.readFileSync(petJsonPath, "utf8")); }
      catch { this._removeDir(tempDir); return { success: false, error: "pet.json 格式错误" }; }

      const packDir = path.dirname(petJsonPath);
      const spSheet = path.join(packDir, "spritesheet.webp");
      if (!fs.existsSync(spSheet)) {
        this._removeDir(tempDir);
        return { success: false, error: "ZIP 包中缺少 spritesheet.webp" };
      }

      // 确定目标目录名
      const folderName = (meta.id || "custom") + ".codex-pet";
      const destDir = path.join(this.getUserPetsDir(), folderName);
      // 覆盖已存在的同 ID 包
      if (fs.existsSync(destDir)) this._removeDir(destDir);
      this._copyDir(packDir, destDir);

      // 清理临时目录
      this._removeDir(tempDir);

      // 激活新包
      const pack = this._scanCodexPacks().find((p) => p.id === folderName);
      if (!pack) return { success: false, error: "解压后无法识别桌宠包" };
      const state = this.loadPetState();
      state.currentPetId = folderName;
      this.savePetState(state);
      this._broadcastPetPackChanged(pack);
      return { success: true, pack };
    } catch (e) {
      return { success: false, error: e.message || "上传失败" };
    }
  }

  _execAsync(cmd) {
    return new Promise((resolve, reject) => {
      require("child_process").exec(cmd, { windowsHide: true }, (err, stdout, stderr) => {
        if (err) reject(err);
        else resolve(stdout);
      });
    });
  }

  _findFileRecursive(dir, targetName) {
    if (!fs.existsSync(dir)) return null;
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const e of entries) {
      const full = path.join(dir, e.name);
      if (e.isFile() && e.name === targetName) return full;
      if (e.isDirectory()) {
        const found = this._findFileRecursive(full, targetName);
        if (found) return found;
      }
    }
    return null;
  }

  _removeDir(dir) {
    try { if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true }); }
    catch { /* ignore */ }
  }

  deletePetPack(id) {
    const pack = this._scanCodexPacks().find((p) => p.id === id);
    if (!pack) return { success: false, error: "桌宠包不存在" };
    if (pack.source !== "user") return { success: false, error: "内置桌宠包不可删除" };
    try {
      if (fs.existsSync(pack.dir)) fs.rmSync(pack.dir, { recursive: true, force: true });
    } catch (e) { /* ignore */ }
    const state = this.loadPetState();
    if (state.currentPetId === id) state.currentPetId = "";
    this.savePetState(state);
    this._broadcastPetPackChanged(null);
    return { success: true };
  }

  _broadcastPetPackChanged(pack) {
    if (this.floatingWindow && !this.floatingWindow.isDestroyed()) {
      this.floatingWindow.webContents.send("pet-pack-changed", pack);
    }
  }



  // 悬浮窗位置存储路径
  getFloatingStatePath() {
    try {
      return path.join(app.getPath("userData"), "floating-state.json");
    } catch {
      return null;
    }
  }

  // ============ 皮肤/配置持久化（ballSize、提醒、API等） ============
  getSkinStatePath() {
    try { return path.join(app.getPath("userData"), "floating-skin.json"); }
    catch { return null; }
  }

  loadSkinState() {
    const p = this.getSkinStatePath();
    if (!p) return { ballSize: 88, apiConfig: {} };
    try {
      if (fs.existsSync(p)) {
        const d = JSON.parse(fs.readFileSync(p, "utf8"));
        if (typeof d.ballSize !== "number") d.ballSize = 88;
        if (typeof d.reminderEnabled !== "boolean") d.reminderEnabled = true;
        if (typeof d.reminderInterval !== "number") d.reminderInterval = 45;
        if (!d.apiConfig || typeof d.apiConfig !== "object") d.apiConfig = {};
        return d;
      }
    } catch { /* ignore */ }
    return { ballSize: 88, reminderEnabled: true, reminderInterval: 45, apiConfig: {} };
  }

  saveSkinState(state) {
    const p = this.getSkinStatePath();
    if (!p) return;
    try { fs.writeFileSync(p, JSON.stringify(state)); }
    catch { /* ignore */ }
  }

  // 读取/保存悬浮窗位置
  loadFloatingPos() {
    const p = this.getFloatingStatePath();
    if (!p) return null;
    try {
      if (fs.existsSync(p)) {
        const d = JSON.parse(fs.readFileSync(p, "utf8"));
        if (typeof d.x === "number" && typeof d.y === "number") return d;
      }
    } catch {
      /* 忽略 */
    }
    return null;
  }

  saveFloatingPos() {
    if (!this.floatingWindow || this.floatingWindow.isDestroyed()) return;
    const p = this.getFloatingStatePath();
    if (!p) return;
    try {
      // 始终保存"家"位置（收起态），避免把展开态/屏幕外的瞬时坐标写入文件
      const home = this.floatingHomePos || this.floatingWindow.getPosition();
      fs.writeFileSync(p, JSON.stringify({ x: home.x, y: home.y }));
    } catch {
      /* 忽略 */
    }
  }

  // 创建桌面悬浮窗（夸克风格）
  createFloatingWindow() {
    if (this.floatingWindow && !this.floatingWindow.isDestroyed()) {
      return this.floatingWindow;
    }
    // 从保存的状态恢复球大小
    const skinState = this.loadSkinState();
    const ballSize = skinState.ballSize || 88;
    this.floatingCollapsed = { w: Math.max(this.COLLAPSED_W, ballSize + 24), h: ballSize + this.BUBBLE_ROOM };
    const preloadPath = path.join(__dirname, "../preload.js");
    const size = this.floatingCollapsed;
    this.floatingWindow = new BrowserWindow({
      width: size.w,
      height: size.h,
      frame: false,
      transparent: true,
      // ★ 关键：backgroundColor 不能是全透明 #00000000。
      // Windows DWM 在纯透明窗口上持续重绘 Canvas 时会偶发露出空帧 → 闪屏。
      // 用 alpha=0x01 的近透明纯色，既视觉透明又能让合成器始终有像素可绘，消除闪烁。
      backgroundColor: "#01FFFFFF",
      resizable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: preloadPath,
      },
    });
    // 置顶层级：高于普通窗口，类似 Quark 悬浮窗
    this.floatingWindow.setAlwaysOnTop(true, "pop-up-menu");
    this.floatingWindow.loadFile(path.join(__dirname, "../floating.html"));

    // 初始位置：恢复上次保存的 X/Y，否则默认贴右边缘 + 垂直居中
    let hx = this.dockRightX(size.w);
    let hy = Math.round((this.getWorkArea().sh - size.h) / 2) - this.BUBBLE_ROOM; // 球下移 BUBBLE_ROOM，补偿以保持默认垂直居中
    const restored = this.loadFloatingPos();
    if (restored) {
      if (typeof restored.x === "number") hx = restored.x;
      if (typeof restored.y === "number") hy = restored.y;
    }
    hx = this.clampX(hx, size.w);
    hy = this.clampY(hy, size.h);
    this.floatingWindow.setPosition(hx, hy);
    this.floatingHomePos = { x: hx, y: hy };

    this.floatingWindow.on("move", () => {
      // 仅在收起态（小球）拖拽时记录"家"位置；
      // 展开态的面板拖拽不覆盖 home，保证收起后回到小球原位
      if (this.floatingIsExpanded) return;
      const [x, y] = this.floatingWindow.getPosition();
      this.floatingHomePos = { x, y };
      this.saveFloatingPos();
    });
    this.floatingWindow.on("close", () => this.saveFloatingPos());
    this.floatingWindow.show();

    // ★ 启动 45 分钟空闲检测（基于系统空闲时间）
    this._startIdleTimer();

    return this.floatingWindow;
  }

  // 显示/隐藏悬浮窗（托盘菜单切换）
  toggleFloatingWindow() {
    if (!this.floatingWindow || this.floatingWindow.isDestroyed()) {
      this.createFloatingWindow();
      return;
    }
    if (this.floatingWindow.isVisible()) {
      this.floatingWindow.hide();
    } else {
      this.floatingWindow.show();
      this.floatingWindow.focus();
    }
  }

  hideFloatingWindow() {
    if (this.floatingWindow && !this.floatingWindow.isDestroyed()) {
      this.floatingWindow.hide();
    }
  }

  // ★ 久坐提醒：基于 powerMonitor 检测系统空闲时间，间隔可配置
  _startIdleTimer() {
    this._stopIdleTimer();
    const state = this.loadSkinState();
    // 未启用提醒时直接跳过
    if (state.reminderEnabled === false) return;

    const intervalMinutes = state.reminderInterval || 45;
    this._idleMinutes = 0;
    this._idleCheckTimer = setInterval(() => {
      try {
        const idleSec = powerMonitor.getSystemIdleTime();
        if (idleSec < 30) {
          // 用户活跃中（30秒内有操作）
          this._idleMinutes = 0;
        } else {
          // 累积空闲分钟数
          this._idleMinutes += 1;
          if (this._idleMinutes >= intervalMinutes) {
            this._idleMinutes = 0;
            // 提醒气泡：确保悬浮窗可见后发送消息
            if (!this.floatingWindow || this.floatingWindow.isDestroyed()) return;
            if (!this.floatingWindow.isVisible()) {
              this.floatingWindow.show();
            }
            this.floatingWindow.webContents.send(
              "floating-show-bubble",
              `主人！你已经连续工作${intervalMinutes}分钟了。起来走走，喝杯水吧？`
            );
          }
        }
      } catch (e) {
        // powerMonitor 可能在某些系统上不可用，静默忽略
      }
    }, 60000); // 每分钟检测一次
  }

  _stopIdleTimer() {
    if (this._idleCheckTimer) {
      clearInterval(this._idleCheckTimer);
      this._idleCheckTimer = null;
    }
  }

  // 企业微信扫码登陆窗口
  createWechatLoginWindow() {
    const wechatLoginWindow = new BrowserWindow({
      width: 440,
      height: 590,
      frame: true,
      resizable: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      titleBarStyle: "hidden",
      ...(process.platform !== "darwin" ? { titleBarOverlay: true } : {}),
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
      },
    });
    const wechatUrl =
      "企业微信回调链接"; // 企业微信回调链接
    wechatLoginWindow.loadURL(wechatUrl);
    wechatLoginWindow.webContents.on("will-redirect", (event, url) => {
      const hash = new URL(url).hash;
      const match = hash.match(/token=([^&]+)/);
      const token = match ? match[1] : null;
      if (token) {
        event.preventDefault();
        this.mainWindow.webContents.send("wechat-login-token", token);
        wechatLoginWindow.close();
      }
    });
    wechatLoginWindow.on("closed", () => {
      console.log("[扫码窗口已关闭]");
    });
  }
  // 创建自定义托盘菜单窗口
  createTrayMenuWindow() {
    if (this.trayMenuWindow) return;
    this.trayMenuWindow = new BrowserWindow({
      width: 230,
      height: 280,
      show: false,
      frame: false,
      resizable: false,
      transparent: true,
      alwaysOnTop: true,
      skipTaskbar: true,
      webPreferences: {
        preload: path.join(__dirname, "../preload.js"),
        contextIsolation: true,
      },
    });
    this.trayMenuWindow.loadFile(path.join(__dirname, "../tray-menu.html"));
    this.trayMenuWindow.on("blur", () => {
      this.trayMenuWindow.hide();
    });
  }

  // 创建托盘
  createTray() {
    if (tray) return;
    tray = new Tray(path.join(__dirname, "../assets/RS-toolbox-icon.png"));
    this.createTrayMenuWindow();
    tray.on("click", (event, bounds) => {
      this.mainWindow.show();
      this.mainWindow.setSkipTaskbar(false);
    });
    tray.on("right-click", (event, bounds) => {
      const { x, y } = bounds;
      const { width, height } = this.trayMenuWindow.getBounds();
      // 让菜单窗口出现在托盘图标正上方
      this.trayMenuWindow.setPosition(
        Math.round(x - width / 2),
        Math.round(y - height + 20)
      );
      this.trayMenuWindow.show();
      this.trayMenuWindow.focus();
    });
  }

  // 创建主窗口
  createWindow() {
    const preloadPath = path.join(__dirname, "../preload.js");
    console.log("Preload script path:", preloadPath);
    if (this.mainWindow && !this.mainWindow.isDestroyed()) {
      this.mainWindow.show();
      this.mainWindow.focus();
      return this.mainWindow;
    }
    this.mainWindow = new BrowserWindow({
      width: 820,
      height: 620,
      minHeight: 620,
      minWidth: 820,
      frame: false,
      transparent: true,
      // ★ 与上同：近透明纯色背景抑制 DWM 空帧闪烁
      backgroundColor: "#01FFFFFF",
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: preloadPath,
      },
    });

    this.normalBounds = this.mainWindow.getBounds();
    this.mainWindow.setMenuBarVisibility(false);
    this.mainWindow.removeMenu();

    // 创建托盘
    this.createTray();
    return this.mainWindow;
  }

  // 加载页面
  loadPage(isDev) {
    if (isDev) {
      this.mainWindow.loadURL("http://localhost:1495");
      this.mainWindow.webContents.openDevTools();
    } else {
      const indexPath = path.join(
        process.resourcesPath,
        "app.asar",
        "frontend",
        "dist",
        "index.html"
      );
      this.mainWindow.loadFile(indexPath);
    }
  }

  // 注册窗口事件
  registerWindowEvents() {
    ipcMain.on("open-wechat-login", () => {
      this.createWechatLoginWindow();
    });
    // 窗口控制事件处理
    ipcMain.on("window-minimize", () => {
      this.mainWindow.minimize();
    });

    ipcMain.on("window-maximize", () => {
      const isMaximized = this.mainWindow.isMaximized();
      if (isMaximized) {
        this.mainWindow.unmaximize();
        setTimeout(() => {
          this.mainWindow.webContents.send("window-state-changed", {
            isMaximized: false,
          });
        }, 100);
      } else {
        this.mainWindow.maximize();
        setTimeout(() => {
          this.mainWindow.webContents.send("window-state-changed", {
            isMaximized: true,
          });
        }, 100);
      }
    });

    ipcMain.on("window-close", () => {
      this.mainWindow.hide();
      this.mainWindow.setSkipTaskbar(true);
    });

    // 处理系统层面的关闭（如任务栏右键"关闭窗口"、Alt+F4、标题栏关闭按钮等）
    this.mainWindow.on("close", (event) => {
      if (!app.isQuiting) {
        event.preventDefault();
        this.mainWindow.hide();
        this.mainWindow.setSkipTaskbar(true);
      }
    });

    // 监听窗口状态变化
    this.mainWindow.on("maximize", () => {
      this.mainWindow.webContents.send("window-state-changed", {
        isMaximized: true,
      });
    });

    this.mainWindow.on("unmaximize", () => {
      this.mainWindow.webContents.send("window-state-changed", {
        isMaximized: false,
      });
    });

    // 监听窗口大小变化
    this.mainWindow.on("resize", () => {
      if (!this.mainWindow.isMaximized()) {
        this.normalBounds = this.mainWindow.getBounds();
      }
    });

    ipcMain.on("tray-menu-action", (event, action) => {
      switch (action) {
        case "show":
          this.mainWindow.show();
          this.mainWindow.setSkipTaskbar(false);
          break;
        case "setting":
          this.mainWindow.show();
          this.mainWindow.webContents.send("open-settings");
          break;
        case "about":
          this.mainWindow.show();
          this.mainWindow.webContents.send("open-about");
          break;
        case "floating":
          this.toggleFloatingWindow();
          break;
        case "exit":
          // 标记为主动退出，销毁托盘与所有窗口后再退出
          this.prepareForFullQuit();
          app.quit();
          break;
      }
      if (this.trayMenuWindow) this.trayMenuWindow.hide();
    });

    // ============ 悬浮窗 IPC ============
    // 拖拽移动：支持屏幕任意位置自由移动，钳制在屏幕边界内
    ipcMain.on("floating-drag", (event, { dx, dy }) => {
      const win = this.floatingWindow;
      if (!win || win.isDestroyed()) return;
      const [x, y] = win.getPosition();
      const [w, h] = win.getSize();
      const newX = this.clampX(x + (dx || 0), w);
      const newY = this.clampY(y + (dy || 0), h);
      win.setPosition(newX, newY, false);
    });

    // 缩放（展开/收起）
    // ★ 展开前保存小球位置作为 home；收起后回到 home。
    //    手动插帧动画（Windows 透明窗口原生动画不可靠）
    // ★ 球在收起态窗口中靠右对齐（position: absolute; right: 0），
    //    所以用窗口右边界减半个球宽来定位球中心。
    ipcMain.on("floating-resize", (event, { w, h, mode, ballSize }) => {
      const win = this.floatingWindow;
      if (!win || win.isDestroyed()) return;

      const fromBounds = win.getBounds();
      let toBounds;
      const bs = ballSize || 88;

      if (mode === "collapse") {
        // 收起：回到小球"家"位置
        const home = this.floatingHomePos || { x: this.dockRightX(w), y: 0 };
        toBounds = {
          x: this.clampX(home.x, w),
          y: this.clampY(home.y, h),
          width: w,
          height: h,
        };
        this.floatingIsExpanded = false;
      } else {
        // 展开：先保存小球位置作为 home，再计算面板位置
        this.floatingHomePos = { x: fromBounds.x, y: fromBounds.y };
        // 球靠窗口右边缘：球中心 X = 窗口右边界 - 半个球宽
        const ballCenterX = fromBounds.x + fromBounds.width - bs / 2;
        // 球靠窗口底部（bottom: MOOD_ROOM）：球中心 Y = 窗口底边 - MOOD_ROOM - 半个球宽
        const MOOD_ROOM = 10;
        const ballCenterY = fromBounds.y + fromBounds.height - MOOD_ROOM - bs / 2;
        let px = Math.round(ballCenterX - w / 2);
        let py = Math.round(ballCenterY - h / 2);
        px = this.clampX(px, w);
        py = this.clampY(py, h);
        toBounds = { x: px, y: py, width: w, height: h };
        this.floatingIsExpanded = true;
      }

      this._animateBounds(fromBounds, toBounds, 220);
    });

    // 隐藏悬浮窗
    ipcMain.on("floating-hide", () => {
      this.hideFloatingWindow();
    });

    // 点击功能项：显示主程序并跳转到指定路由
    ipcMain.on("floating-navigate", (event, routePath) => {
      this.mainWindow.show();
      this.mainWindow.setSkipTaskbar(false);
      if (routePath) {
        this.mainWindow.webContents.send("floating-goto", routePath);
      }
    });

    // ============ 球大小 IPC ============
    ipcMain.handle("floating-ball-size-get", () => {
      const state = this.loadSkinState();
      return state.ballSize || 88;
    });

    ipcMain.handle("floating-ball-size-set", (event, size) => {
      if (!size || size < 36) return { success: false };
      const state = this.loadSkinState();
      state.ballSize = size;
      this.saveSkinState(state);
      this.floatingCollapsed = { w: Math.max(this.COLLAPSED_W, size + 24), h: size + this.BUBBLE_ROOM };
      // 通知浮动窗口应用新大小
      if (this.floatingWindow && !this.floatingWindow.isDestroyed()) {
        this.floatingWindow.webContents.send("floating-ball-size-changed", size);
      }
      return { success: true, ballSize: size };
    });

    // ============ 定时提醒 IPC ============
    ipcMain.handle("floating-reminder-get", () => {
      const state = this.loadSkinState();
      return {
        enabled: state.reminderEnabled !== false,
        intervalMinutes: state.reminderInterval || 45,
      };
    });

    ipcMain.handle("floating-reminder-set", (event, cfg) => {
      const state = this.loadSkinState();
      if (typeof cfg.enabled === "boolean") state.reminderEnabled = cfg.enabled;
      if (typeof cfg.intervalMinutes === "number" && cfg.intervalMinutes >= 1) {
        state.reminderInterval = cfg.intervalMinutes;
      }
      this.saveSkinState(state);
      // 重启空闲检测器以应用新配置
      this._startIdleTimer();
      return {
        success: true,
        enabled: state.reminderEnabled,
        intervalMinutes: state.reminderInterval,
      };
    });

    // ============ AI 对话 API 配置 IPC ============
    ipcMain.handle("floating-api-config-get", () => {
      const state = this.loadSkinState();
      // 不返回 apiKey 原文，只返回是否有 key 和 baseUrl/model
      return {
        hasKey: !!(state.apiConfig && state.apiConfig.apiKey),
        baseUrl: (state.apiConfig && state.apiConfig.baseUrl) || "https://api.deepseek.com",
        model: (state.apiConfig && state.apiConfig.model) || "deepseek-v4-flash",
      };
    });

    ipcMain.handle("floating-api-config-set", (event, cfg) => {
      const state = this.loadSkinState();
      if (!state.apiConfig) state.apiConfig = {};
      if (cfg.apiKey !== undefined) state.apiConfig.apiKey = cfg.apiKey;
      if (cfg.baseUrl !== undefined) state.apiConfig.baseUrl = cfg.baseUrl;
      if (cfg.model !== undefined) state.apiConfig.model = cfg.model;
      this.saveSkinState(state);
      return { success: true };
    });

    ipcMain.handle("floating-api-config-test", async (event, cfg) => {
      return await this._testApiConnection(cfg);
    });

    // ============ 窗口移动（漫步）IPC ============
    ipcMain.on("floating-move-to", (event, { x, y, duration, ballSize }) => {
      const win = this.floatingWindow;
      if (!win || win.isDestroyed()) return;
      const bs = ballSize || 88;
      const h = bs + this.BUBBLE_ROOM;
      this._animateMoveTo(x, y, duration || 3000, bs, h);
    });

    ipcMain.on("floating-stop-move", () => {
      this._clearAnim();
    });

    ipcMain.handle("floating-get-work-area", () => {
      const { width, height } = screen.getPrimaryDisplay().workAreaSize;
      const display = screen.getPrimaryDisplay();
      const wa = display.workArea;
      return { x: wa.x, y: wa.y, w: wa.width, h: wa.height };
    });

    // ============ 宠物数据持久化 IPC ============
    ipcMain.handle("floating-petdata-get", () => {
      return this.loadPetData();
    });

    ipcMain.handle("floating-petdata-save", (event, data) => {
      console.log('[PetData] 收到保存请求, keys:', Object.keys(data || {}))
      // 合并模式：用传入的非 undefined 字段覆盖已有数据，保留其他字段
      const existing = this.loadPetData();
      const merged = { ...existing };
      if (data.mood !== undefined) merged.mood = data.mood;
      if (data.xp !== undefined) merged.xp = data.xp;
      // 「状态动画映射」已废弃：不再接收/写入 stateGifs，并顺手清理历史脏数据
      delete merged.stateGifs;
      if (data.lastInteraction !== undefined) merged.lastInteraction = data.lastInteraction;
      if (data.wanderEnabled !== undefined) merged.wanderEnabled = data.wanderEnabled;
      if (data.autoChatEnabled !== undefined) merged.autoChatEnabled = data.autoChatEnabled;
      if (data.behaviorFreq !== undefined) merged.behaviorFreq = data.behaviorFreq;
      // 宠物性格字段
      if (data.petName !== undefined) merged.petName = data.petName;
      if (data.petSpecies !== undefined) merged.petSpecies = data.petSpecies;
      if (data.petPersonality !== undefined) merged.petPersonality = data.petPersonality;
      if (data.petSpeechTag !== undefined) merged.petSpeechTag = data.petSpeechTag;
      if (data.petOwnerTitle !== undefined) merged.petOwnerTitle = data.petOwnerTitle;
      if (data.customPersonality !== undefined) merged.customPersonality = data.customPersonality;
      this.savePetData(merged);
      console.log('[PetData] 已保存合并数据, keys:', Object.keys(merged))
      // 通知浮动窗口刷新
      if (this.floatingWindow && !this.floatingWindow.isDestroyed()) {
        this.floatingWindow.webContents.send("floating-petdata-changed", merged);
        console.log('[PetData] 已发送通知到浮动窗口')
      } else {
        console.log('[PetData] 浮动窗口未打开，跳过通知')
      }
      return { success: true };
    });

    // ============ 设置页触发互动指令（转发到浮动窗播放动作） ============
    ipcMain.handle("floating-interact", (event, type) => {
      const win = this.floatingWindow;
      if (!win || win.isDestroyed()) return { success: false, error: "浮动窗未打开" };
      // 确保浮动窗可见
      if (!win.isVisible()) win.show();
      win.webContents.send("floating-interact-do", type);
      return { success: true };
    });

    // ============ AI 对话 IPC（增强：支持上下文和历史，动态性格 prompt） ============
    ipcMain.handle("floating-chat-send", async (event, { message, context, history }) => {
      const state = this.loadSkinState();
      const apiCfg = state.apiConfig || {};
      if (!apiCfg.apiKey) {
        return { success: false, error: "请先设置 API Key" };
      }
      // 读取宠物性格配置
      const petData = this.loadPetData();
      return await this._callDeepSeekApi(apiCfg, message, context, history, petData);
    });

    // ============ 桌宠包 IPC ============
    ipcMain.handle("pet-list", (event, page, pageSize) => {
      return this.listPetPacks(page, pageSize);
    });

    ipcMain.handle("pet-get-current", () => {
      return this.getCurrentPetPack();
    });

    ipcMain.handle("pet-select", (event, id) => {
      return this.selectPetPack(id);
    });

    ipcMain.handle("pet-upload", async () => {
      return await this.uploadPetPack();
    });

    ipcMain.handle("pet-delete", (event, id) => {
      return this.deletePetPack(id);
    });
  }

  /**
   * 测试 API 连接
   */
  async _testApiConnection(cfg) {
    const apiKey = cfg.apiKey;
    const baseUrl = cfg.baseUrl || "https://api.deepseek.com";
    const model = cfg.model || "deepseek-v4-flash";

    if (!apiKey) return { success: false, error: "请填写 API Key" };

    const testBody = JSON.stringify({
      model: model,
      messages: [{ role: "user", content: "你好" }],
      max_tokens: 10,
      stream: false,
    });

    try {
      const result = await this._httpPost(`${baseUrl}/v1/chat/completions`, testBody, apiKey);
      return { success: true, message: "连接成功" };
    } catch (e) {
      return { success: false, error: e.message || "连接失败" };
    }
  }

  /**
   * 构建动态宠物性格 system prompt
   */
  _buildPetSystemPrompt(petData, context) {
    const name = petData.petName || '小任';
    const species = petData.petSpecies || '猫';
    const personality = petData.petPersonality || '俏皮可爱';
    const speechTag = petData.petSpeechTag || '喵~';
    const ownerTitle = petData.petOwnerTitle || '主人';
    const custom = petData.customPersonality || '';

    const TRAITS = {
      '俏皮可爱': ['说话俏皮可爱，喜欢卖萌', '经常用可爱的拟声词活跃气氛', '对一切充满好奇，元气满满'],
      '傲娇高冷': ['表面高冷，其实很在意' + ownerTitle, '偶尔会傲娇地哼一声，口嫌体正直', '不轻易表露真实想法，但行动很诚实'],
      '温柔体贴': ['说话温柔，善于倾听', '总能发现' + ownerTitle + '的情绪变化', '默默陪伴，暖心治愈'],
      '活泼粘人': ['超级粘人，一刻也不想离开' + ownerTitle, '精力旺盛，总想互动玩耍', '开心起来就停不下来，热情洋溢'],
      '慵懒佛系': ['能躺着绝不坐着，悠闲自在', '说话慢悠悠的，佛系心态', '偶尔被感动才会活跃一下，大部分时间淡定从容'],
      '腹黑捣蛋': ['喜欢恶作剧，但无伤大雅', '偶尔捉弄' + ownerTitle + '然后装作无辜', '古灵精怪，总有小点子，让人哭笑不得'],
    };

    const traits = TRAITS[personality] || TRAITS['俏皮可爱'];
    let traitLines = traits.map(t => `- ${t}`);

    // 如果有自定义性格描述，追加
    if (custom.trim()) {
      traitLines.push(`- ${custom.trim()}`);
    }

    let moodDesc = '心情一般';
    if (context) {
      if (context.mood >= 80) moodDesc = '超级开心，元气满满';
      else if (context.mood >= 60) moodDesc = '心情不错';
      else if (context.mood >= 40) moodDesc = '心情一般';
      else if (context.mood >= 20) moodDesc = '有点低落，渴望关注';
      else moodDesc = '非常低落，需要安慰';
    }
    const levelInfo = context && context.level ? `当前等级: Lv.${context.level}。` : '';

    return `你是一只${personality}的${species}，名字叫"${name}"。当前心情: ${moodDesc}。${levelInfo}你的特点：
${traitLines.join('\n')}
- 回复简洁，一般 1-3 句话，像聊天一样自然
- 称呼用户为"${ownerTitle}"
- 喜欢用"${speechTag}"结尾
- 擅长用 emoji 表达情绪 😸💕✨
- 如果${ownerTitle}问你问题，认真回答但保持萌宠语气
- 心情不好时语气会带点委屈，心情好时格外活跃
- 偶尔会主动提起自己的等级`;
  }

  /**
   * 调用 DeepSeek API（OpenAI 兼容格式，支持上下文和历史）
   */
  async _callDeepSeekApi(apiCfg, userMessage, context, history, petData) {
    const baseUrl = apiCfg.baseUrl || "https://api.deepseek.com";
    const model = apiCfg.model || "deepseek-v4-flash";
    const apiKey = apiCfg.apiKey;

    // 用宠物性格数据动态构建 system prompt
    const systemPrompt = this._buildPetSystemPrompt(petData || {}, context);

    // 构建消息列表：system + 历史 + 当前消息
    const messages = [{ role: "system", content: systemPrompt }];
    if (history && Array.isArray(history)) {
      messages.push(...history);
    }
    messages.push({ role: "user", content: userMessage });

    const body = JSON.stringify({
      model: model,
      messages: messages,
      max_tokens: 200,
      temperature: 0.9,
      stream: false,
    });

    try {
      const result = await this._httpPost(`${baseUrl}/v1/chat/completions`, body, apiKey);
      const data = JSON.parse(result);
      if (data.choices && data.choices.length > 0) {
        const reply = data.choices[0].message.content.trim();
        return { success: true, reply };
      }
      return { success: false, error: "API 返回格式异常" };
    } catch (e) {
      return { success: false, error: e.message || "对话请求失败" };
    }
  }

  /**
   * HTTP POST 请求封装
   */
  _httpPost(url, bodyStr, apiKey) {
    return new Promise((resolve, reject) => {
      const urlObj = new URL(url);
      const isHttps = urlObj.protocol === "https:";
      const transport = isHttps ? https : http;

      const options = {
        hostname: urlObj.hostname,
        port: urlObj.port || (isHttps ? 443 : 80),
        path: urlObj.pathname + urlObj.search,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${apiKey}`,
          "Content-Length": Buffer.byteLength(bodyStr),
        },
        timeout: 30000,
      };

      const req = transport.request(options, (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve(data);
          } else {
            let errMsg = `HTTP ${res.statusCode}`;
            try {
              const errData = JSON.parse(data);
              if (errData.error && errData.error.message) errMsg = errData.error.message;
            } catch {}
            reject(new Error(errMsg));
          }
        });
      });

      req.on("error", (e) => reject(new Error(`网络错误: ${e.message}`)));
      req.on("timeout", () => {
        req.destroy();
        reject(new Error("请求超时"));
      });
      req.write(bodyStr);
      req.end();
    });
  }

  /**
   * 真正退出前的清理：销毁托盘与全部窗口，避免 hide-to-tray 拦截导致进程残留
   * （安装更新、托盘「退出」等场景必须调用）
   */
  prepareForFullQuit() {
    app.isQuiting = true;

    try {
      if (this._idleCheckTimer) {
        clearInterval(this._idleCheckTimer);
        this._idleCheckTimer = null;
      }
      if (this._animTimer) {
        clearInterval(this._animTimer);
        this._animTimer = null;
      }
    } catch {
      /* ignore */
    }

    if (tray) {
      try {
        tray.destroy();
      } catch {
        /* ignore */
      }
      tray = null;
    }

    const wins = [this.trayMenuWindow, this.floatingWindow, this.mainWindow];
    for (const win of wins) {
      if (win && !win.isDestroyed()) {
        try {
          win.removeAllListeners("close");
          win.destroy();
        } catch {
          /* ignore */
        }
      }
    }
    this.trayMenuWindow = null;
    this.floatingWindow = null;
    this.mainWindow = null;

    // 兜底：销毁其它残留 BrowserWindow
    try {
      for (const win of BrowserWindow.getAllWindows()) {
        if (!win.isDestroyed()) {
          try {
            win.removeAllListeners("close");
            win.destroy();
          } catch {
            /* ignore */
          }
        }
      }
    } catch {
      /* ignore */
    }
  }

  // 清理后端相关进程（不再强杀主程序自身，避免干扰 quitAndInstall）
  cleanupAndClose() {
    this.prepareForFullQuit();
    exec("taskkill /F /T /IM seller_pc_helper_backend.exe 2>nul", { windowsHide: true });
  }
}

module.exports = {
  WindowService,
};
