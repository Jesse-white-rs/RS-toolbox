import { ref } from "vue";
import GlassMessage from "../components/GlassMessage/glassMessage";

export type UpdateStatus =
  | "idle"
  | "checking"
  | "available"
  | "not-available"
  | "downloading"
  | "downloaded"
  | "error";

export const currentVersion = ref("");
export const updateDialogVisible = ref(false);
export const updateStatus = ref<UpdateStatus>("idle");
export const updateDialogTitle = ref("检查更新");
export const updateDialogMessage = ref("");
export const latestVersion = ref("");
export const downloadPercent = ref(0);
/** 是否由用户主动点击触发（用于静默检查时控制是否弹窗） */
export const userInitiated = ref(false);

let listenersBound = false;

function formatReleaseNotes(notes: string | object | undefined): string {
  if (!notes) return "";
  if (typeof notes === "string") return notes;
  try {
    return JSON.stringify(notes, null, 2);
  } catch {
    return String(notes);
  }
}

function ensureListeners() {
  const api = window.electronAPI?.updater;
  if (!api || listenersBound) return;
  listenersBound = true;

  api.onChecking(() => {
    updateStatus.value = "checking";
    updateDialogTitle.value = "检查更新";
    updateDialogMessage.value = "正在检查更新...";
    if (userInitiated.value) updateDialogVisible.value = true;
  });

  api.onAvailable((info) => {
    latestVersion.value = info.version;
    updateStatus.value = "available";
    updateDialogTitle.value = `发现新版本 ${info.version}`;
    updateDialogMessage.value =
      formatReleaseNotes(info.releaseNotes) || "是否立即下载并安装？";
    updateDialogVisible.value = true;
  });

  api.onNotAvailable((info) => {
    updateStatus.value = "not-available";
    updateDialogTitle.value = "当前已是最新版本";
    updateDialogMessage.value = `当前版本：${info.version || currentVersion.value}`;
    if (userInitiated.value) updateDialogVisible.value = true;
  });

  api.onProgress((progress) => {
    updateStatus.value = "downloading";
    downloadPercent.value = Math.min(100, Math.round(progress.percent || 0));
    updateDialogTitle.value = "正在下载更新";
    updateDialogMessage.value = `已下载 ${downloadPercent.value}%`;
    updateDialogVisible.value = true;
  });

  api.onDownloaded((info) => {
    updateStatus.value = "downloaded";
    latestVersion.value = info.version;
    downloadPercent.value = 100;
    updateDialogTitle.value = `更新已就绪 (${info.version})`;
    updateDialogMessage.value = "点击安装将关闭应用并完成更新。";
    updateDialogVisible.value = true;
  });

  api.onError((err) => {
    updateStatus.value = "error";
    updateDialogTitle.value = "更新失败";
    updateDialogMessage.value = err?.message || "未知错误";
    if (userInitiated.value) updateDialogVisible.value = true;
    else GlassMessage.error("检查更新失败：" + (err?.message || "未知错误"));
  });
}

/** 获取并缓存当前版本号 */
export const loadCurrentVersion = async () => {
  ensureListeners();
  try {
    if (window.electronAPI?.updater?.getVersion) {
      currentVersion.value = await window.electronAPI.updater.getVersion();
    }
  } catch (e) {
    console.warn("获取版本号失败", e);
  }
};

/**
 * 手动检查更新（弹出对话框）
 */
export const checkUpdate = async () => {
  ensureListeners();
  userInitiated.value = true;
  updateDialogVisible.value = true;
  updateStatus.value = "checking";
  updateDialogTitle.value = "检查更新";
  updateDialogMessage.value = "正在检查更新...";
  downloadPercent.value = 0;

  if (!window.electronAPI?.updater?.check) {
    updateStatus.value = "error";
    updateDialogTitle.value = "更新失败";
    updateDialogMessage.value = "当前环境不支持自动更新";
    return;
  }

  await loadCurrentVersion();
  await window.electronAPI.updater.check();
};

/**
 * 下载更新包
 */
export const downloadUpdate = async () => {
  ensureListeners();
  if (!window.electronAPI?.updater?.download) return;
  updateStatus.value = "downloading";
  downloadPercent.value = 0;
  updateDialogTitle.value = "正在下载更新";
  updateDialogMessage.value = "准备下载...";
  await window.electronAPI.updater.download();
};

/**
 * 退出并安装
 */
export const installUpdate = async () => {
  if (!window.electronAPI?.updater?.install) return;
  await window.electronAPI.updater.install();
};

/**
 * 启动时静默检查：有新版本才弹窗
 */
export const silentCheckUpdate = async () => {
  ensureListeners();
  userInitiated.value = false;
  if (!window.electronAPI?.updater?.check) return;
  await loadCurrentVersion();
  await window.electronAPI.updater.check();
};
