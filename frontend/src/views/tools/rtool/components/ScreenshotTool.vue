<template>
  <TwoPage title="截屏工具">
    <div class="shot-tool">
      <!-- 顶部提示 -->
      <div class="hint-bar">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <span>支持区域截屏并标注文字、箭头；可设置全局快捷键，截屏自动复制 / 存入历史</span>
      </div>

      <!-- 快速操作 -->
      <div class="section">
        <button class="primary-btn" @click="startCapture">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.2l1-1.8A1.5 1.5 0 0 1 10 3h4a1.5 1.5 0 0 1 1.3.7l1 1.8h1.2A2.5 2.5 0 0 1 20 8.5v8A2.5 2.5 0 0 1 17.5 19h-11A2.5 2.5 0 0 1 4 16.5z" />
            <circle cx="12" cy="12.5" r="3.2" />
          </svg>
          开始截屏
        </button>
      </div>

      <!-- 快捷键设置 -->
      <div class="section card">
        <div class="sec-title">快捷键与默认行为</div>

        <div class="row">
          <span class="row-label">启用全局快捷键</span>
          <label class="switch">
            <input type="checkbox" v-model="config.enabled" @change="saveConfig" />
            <span class="slider"></span>
          </label>
        </div>

        <div class="row">
          <span class="row-label">当前快捷键</span>
          <div class="hotkey-box">
            <span class="hotkey-text">{{ displayHotkey }}</span>
            <button class="mini-btn" :class="{ recording }" @click="toggleRecord">
              {{ recording ? "按下按键…" : "重新设置" }}
            </button>
          </div>
        </div>

        <div class="row">
          <span class="row-label">截屏后自动复制</span>
          <label class="switch">
            <input type="checkbox" v-model="config.autoCopy" @change="saveConfig" />
            <span class="slider"></span>
          </label>
        </div>

        <div class="row">
          <span class="row-label">截屏后存入历史</span>
          <label class="switch">
            <input type="checkbox" v-model="config.saveToHistory" @change="saveConfig" />
            <span class="slider"></span>
          </label>
        </div>
      </div>

      <!-- 历史记录 -->
      <div class="section card">
        <div class="sec-title">
          截图历史
          <span class="count">{{ history.length }} 张</span>
          <button class="mini-btn ghost" @click="loadHistory" style="margin-left:auto">刷新</button>
        </div>

        <div v-if="loading" class="empty-tip">加载中…</div>
        <div v-else-if="!history.length" class="empty-tip">
          暂无截图，点击「开始截屏」或按快捷键试试吧
        </div>

        <div v-else class="grid">
          <div v-for="item in history" :key="item.path" class="shot-card" @click="openPreview(item)">
            <img class="thumb" :src="item.url" alt="" loading="lazy" />
            <div class="shot-meta">{{ formatTime(item.createdAt) }}</div>
            <div class="shot-actions" @click.stop>
              <button class="mini-btn" title="复制" @click="copyOne(item)">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
                复制
              </button>
              <button class="mini-btn danger" title="删除" @click="removeOne(item)">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 预览弹窗（使用 Modal 组件展示历史图片） -->
    <Modal
      v-model:visible="previewVisible"
      :title="previewItem ? previewItem.name : '预览'"
      :close-on-click-overlay="true"
      custom-class="shot-preview-modal"
    >
      <div class="preview-img-wrap">
        <img v-if="previewItem" :src="previewItem.url" alt="" />
      </div>
      <template #footer>
        <div class="preview-actions">
          <button class="mini-btn" @click="previewItem && copyOne(previewItem)">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2" />
              <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </svg>
            复制
          </button>
          <button class="mini-btn danger" @click="previewItem && removeOne(previewItem)">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            </svg>
            删除
          </button>
          <button class="mini-btn ghost" @click="previewVisible = false">关闭</button>
        </div>
      </template>
    </Modal>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, onBeforeUnmount, computed } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import Modal from "../../../../components/Modal/index.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";

interface ShotItem {
  name: string;
  path: string;
  createdAt: number;
  size: number;
  url?: string;
}

const config = reactive({
  enabled: true,
  hotkey: "CommandOrControl+Shift+S",
  autoCopy: true,
  saveToHistory: true,
});

const history = ref<ShotItem[]>([]);
const loading = ref(false);
const recording = ref(false);
const previewVisible = ref(false);
const previewItem = ref<ShotItem | null>(null);

const displayHotkey = computed(() =>
  config.hotkey
    .replace("CommandOrControl", "Ctrl/Cmd")
    .replace("Control", "Ctrl")
    .replace(/\+/g, " + ")
);

// ============ 配置 ============
async function loadConfig() {
  try {
    const c = await window.electronAPI.screenshot.getConfig();
    if (c) Object.assign(config, c);
  } catch {
    /* ignore */
  }
}
async function saveConfig() {
  try {
    await window.electronAPI.screenshot.setConfig({ ...config });
  } catch {
    GlassMessage.error("保存设置失败");
  }
}

// ============ 快捷键录制 ============
function toggleRecord() {
  if (recording.value) {
    stopRecord();
    return;
  }
  recording.value = true;
  window.addEventListener("keydown", onRecordKey, true);
}
function stopRecord() {
  recording.value = false;
  window.removeEventListener("keydown", onRecordKey, true);
}
function onRecordKey(e: KeyboardEvent) {
  e.preventDefault();
  e.stopPropagation();
  let key = e.key;
  // 只按下修饰键时忽略，等待用户按下真正的主键
  if (["Control", "Alt", "Shift", "Meta", "OS"].includes(key)) return;
  const parts: string[] = [];
  if (e.ctrlKey || e.metaKey) parts.push("CommandOrControl");
  if (e.altKey) parts.push("Alt");
  if (e.shiftKey) parts.push("Shift");
  // 需要至少一个修饰键 + 主键，避免注册无效或危险的快捷键
  if (parts.length < 1) {
    GlassMessage.warning("请同时按下修饰键（Ctrl/Alt/Shift）与目标键");
    return;
  }
  if (key === " ") key = "Space";
  else if (key.length === 1) key = key.toUpperCase();
  parts.push(key);
  config.hotkey = parts.join("+");
  config.enabled = true;
  stopRecord();
  saveConfig();
  GlassMessage.success("快捷键已设置为 " + displayHotkey.value);
}

// ============ 截屏 ============
function startCapture() {
  try {
    window.electronAPI.screenshot.start();
  } catch {
    GlassMessage.error("启动截屏失败");
  }
}

// ============ 历史 ============
async function loadHistory() {
  loading.value = true;
  try {
    const list = await window.electronAPI.screenshot.listHistory();
    // 释放旧 URL
    history.value.forEach((h) => h.url && URL.revokeObjectURL(h.url));
    const items: ShotItem[] = (list || []).map((x: any) => ({
      name: x.name,
      path: x.path,
      createdAt: x.createdAt,
      size: x.size,
    }));
    history.value = items;
    // 逐个生成缩略图
    for (const it of items) {
      try {
        const buf = await window.electronAPI.readFileAsBlob(it.path);
        const blob = new Blob([buf as ArrayBuffer], { type: "image/png" });
        it.url = URL.createObjectURL(blob);
      } catch {
        it.url = "";
      }
    }
  } catch {
    GlassMessage.error("读取历史失败");
  } finally {
    loading.value = false;
  }
}

async function copyOne(item: ShotItem) {
  try {
    const ok = await window.electronAPI.screenshot.copyImage(item.path);
    if (ok) GlassMessage.success("已复制到剪贴板");
    else GlassMessage.error("复制失败");
  } catch {
    GlassMessage.error("复制失败");
  }
}

async function removeOne(item: ShotItem) {
  try {
    const ok = await window.electronAPI.screenshot.deleteImage(item.path);
    if (ok) {
      if (previewItem.value && previewItem.value.path === item.path) {
        previewItem.value = null;
        previewVisible.value = false;
      }
      GlassMessage.success("已删除");
      await loadHistory();
    } else {
      GlassMessage.error("删除失败");
    }
  } catch {
    GlassMessage.error("删除失败");
  }
}

function openPreview(item: ShotItem) {
  previewItem.value = item;
  previewVisible.value = true;
}

function formatTime(ts: number) {
  const d = new Date(ts);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// ============ 监听保存事件 ============
function onSaved() {
  loadHistory();
}
function onError(msg: string) {
  GlassMessage.error("截屏失败：" + (msg || "未知错误"));
}

onMounted(() => {
  loadConfig();
  loadHistory();
  window.electronAPI.onScreenshotSaved(onSaved);
  window.electronAPI.onScreenshotError(onError);
});

onBeforeUnmount(() => {
  stopRecord();
  history.value.forEach((h) => h.url && URL.revokeObjectURL(h.url));
});
</script>

<style scoped>
.shot-tool {
  padding: 4px 6px 30px;
  color: #1d1d1f;
}

.hint-bar {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  font-size: 12px;
  color: #515158;
  background: #f2f3f5;
  border: 1px solid #e6e6ea;
  border-radius: 12px;
  padding: 10px 12px;
  margin-bottom: 14px;
}
.hint-bar svg {
  flex-shrink: 0;
  margin-top: 1px;
  color: #0a84ff;
}

.section {
  margin-bottom: 14px;
}
.card {
  background: #ffffff;
  border: 1px solid #e6e6ea;
  border-radius: 16px;
  padding: 14px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.primary-btn {
  width: 100%;
  height: 48px;
  border: none;
  border-radius: 14px;
  background: linear-gradient(135deg, #0a84ff, #007aff);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-shadow: 0 8px 20px rgba(0, 122, 255, 0.35);
  transition: transform 0.12s, filter 0.15s;
}
.primary-btn:hover {
  filter: brightness(1.08);
}
.primary-btn:active {
  transform: scale(0.98);
}

.sec-title {
  display: flex;
  align-items: center;
  font-size: 14px;
  font-weight: 600;
  color: #1d1d1f;
  margin-bottom: 10px;
}
.count {
  font-size: 12px;
  font-weight: 400;
  color: #8a8a90;
  margin-left: 8px;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 9px 0;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}
.row:last-child {
  border-bottom: none;
}
.row-label {
  font-size: 13px;
  color: #1d1d1f;
}

/* 开关 */
.switch {
  position: relative;
  display: inline-block;
  width: 42px;
  height: 24px;
}
.switch input {
  display: none;
}
.slider {
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  transition: 0.2s;
}
.slider::before {
  content: "";
  position: absolute;
  width: 18px;
  height: 18px;
  left: 3px;
  top: 3px;
  background: #fff;
  border-radius: 50%;
  transition: 0.2s;
}
.switch input:checked + .slider {
  background: #007aff;
}
.switch input:checked + .slider::before {
  transform: translateX(18px);
}

.hotkey-box {
  display: flex;
  align-items: center;
  gap: 8px;
}
.hotkey-text {
  font-size: 13px;
  font-weight: 600;
  color: #9a6a00;
  background: rgba(255, 196, 0, 0.18);
  padding: 3px 10px;
  border-radius: 8px;
  min-width: 86px;
  text-align: center;
}

.mini-btn {
  border: none;
  border-radius: 8px;
  padding: 5px 10px;
  font-size: 12px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  background: #f0f0f3;
  color: #1d1d1f;
  transition: filter 0.15s, transform 0.1s;
}
.mini-btn:hover {
  filter: brightness(0.95);
}
.mini-btn:active {
  transform: scale(0.96);
}
.mini-btn.recording {
  background: #ff453a;
  color: #fff;
}
.mini-btn.primary {
  background: #007aff;
  color: #fff;
}
.mini-btn.danger {
  background: rgba(255, 69, 58, 0.12);
  color: #d4322a;
}
.mini-btn.ghost {
  background: #f0f0f3;
  color: #515158;
}

.empty-tip {
  text-align: center;
  font-size: 13px;
  color: #8a8a90;
  padding: 26px 0;
}

.grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.shot-card {
  position: relative;
  border-radius: 12px;
  overflow: hidden;
  background: #ffffff;
  border: 1px solid #e6e6ea;
  cursor: pointer;
  transition: transform 0.12s, border-color 0.15s, box-shadow 0.15s;
}
.shot-card:hover {
  transform: translateY(-2px);
  border-color: rgba(0, 122, 255, 0.6);
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.08);
}
.thumb {
  width: 100%;
  height: 92px;
  object-fit: cover;
  display: block;
  background: #f2f3f5;
}
.shot-meta {
  font-size: 10px;
  color: #6b6b70;
  padding: 5px 6px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.shot-actions {
  position: absolute;
  top: 6px;
  right: 6px;
  display: flex;
  gap: 5px;
  opacity: 0;
  transition: opacity 0.15s;
}
.shot-card:hover .shot-actions {
  opacity: 1;
}

/* 预览（Modal 内显示历史图片） */
.preview-img-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  background: #f5f5f7;
  border-radius: 12px;
  padding: 14px;
  margin: 14px 0 4px;
  max-height: 70vh;
  overflow: auto;
}
.preview-img-wrap img {
  max-width: 100%;
  max-height: 70vh;
  object-fit: contain;
  border-radius: 6px;
  display: block;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12);
}
.preview-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  flex-wrap: wrap;
}
</style>
