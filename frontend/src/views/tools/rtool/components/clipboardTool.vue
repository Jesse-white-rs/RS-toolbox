<template>
  <TwoPage title="剪切板管理">
    <div class="clip-tool">
      <!-- 顶部提示 -->
      <div class="hint-bar">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <span>自动监听会捕获本工具打开后复制的内容；点击「立即读取」可手动抓取当前剪切板</span>
      </div>

      <!-- 工具栏 -->
      <div class="toolbar">
        <div class="search-box">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input v-model="searchText" class="search-input" placeholder="搜索剪切板内容..." spellcheck="false" />
          <button v-if="searchText" class="clear-btn" @click="searchText = ''">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <button class="tool-btn primary" @click="readCurrent">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M23 4v6h-6" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" />
          </svg>
          立即读取
        </button>
        <button class="tool-btn" :class="{ active: autoListen }" @click="toggleAutoListen">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" />
          </svg>
          {{ autoListen ? "监听中" : "自动监听" }}
        </button>
        <button class="tool-btn danger" @click="clearModal = true" :disabled="!clips.length">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" />
          </svg>
          清空
        </button>
      </div>

      <!-- 统计 -->
      <div class="stats-row">
        共 {{ clips.length }} 条记录
        <span v-if="searchText" class="stats-filter">｜匹配 {{ filteredClips.length }} 条</span>
        <span v-if="autoListen" class="stats-live">｜实时监听中</span>
      </div>

      <!-- 双排瀑布流 -->
      <div v-if="filteredClips.length" class="clip-columns">
        <div class="clip-col">
          <ClipCard
            v-for="rec in splitClips.left"
            :key="rec.id"
            :rec="rec"
            :copied="copiedId === rec.id"
            :editing="editingId === rec.id"
            :edit-content="editContent"
            @copy="copyRecord"
            @copy-image="copyImage"
            @select="copySelection"
            @start-edit="startEdit"
            @save="saveEdit"
            @cancel="cancelEdit"
            @remove="removeClip"
            @update:edit-content="(v: string) => (editContent = v)"
          />
        </div>
        <div class="clip-col">
          <ClipCard
            v-for="rec in splitClips.right"
            :key="rec.id"
            :rec="rec"
            :copied="copiedId === rec.id"
            :editing="editingId === rec.id"
            :edit-content="editContent"
            @copy="copyRecord"
            @copy-image="copyImage"
            @select="copySelection"
            @start-edit="startEdit"
            @save="saveEdit"
            @cancel="cancelEdit"
            @remove="removeClip"
            @update:edit-content="(v: string) => (editContent = v)"
          />
        </div>
      </div>

      <!-- 空状态 -->
      <div v-else-if="!loading" class="empty-state">
        <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.15)" stroke-width="1.4">
          <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
        </svg>
        <p>{{ searchText ? "未找到匹配的内容" : "还没有记录，复制点东西或点「立即读取」试试" }}</p>
      </div>

      <!-- 加载 -->
      <div v-if="loading" class="loading-state">
        <div class="spinner"></div>
        <span>加载中...</span>
      </div>
    </div>

    <!-- 清空确认 -->
    <Modal
      :visible="clearModal"
      title="确认清空"
      :showFooter="true"
      confirmText="清空全部"
      cancelText="取消"
      @confirm="clearAll"
      @cancel="clearModal = false"
      @update:visible="(v: boolean) => { if (!v) clearModal = false; }"
    >
      <p class="confirm-text">确定清空全部 {{ clips.length }} 条剪切板记录吗？此操作不可撤销。</p>
    </Modal>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import Dexie, { type Table } from "dexie";
import TwoPage from "../../../../components/twoPage/index.vue";
import Modal from "../../../../components/Modal/index.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";
import ClipCard from "./ClipCard.vue";

// ==================== IndexedDB ====================
interface ClipRecord {
  id?: number;
  type: "text" | "image";
  content: string;
  createdAt: number;
}

class ClipDB extends Dexie {
  clips!: Table<ClipRecord, number>;
  constructor() {
    super("SellerPCHelperClipboardDB");
    this.version(1).stores({ clips: "++id, createdAt" });
  }
}
const db = new ClipDB();

// ==================== 状态 ====================
const clips = ref<ClipRecord[]>([]);
const loading = ref(true);
const searchText = ref("");
const autoListen = ref(false);
const copiedId = ref<number | null>(null);
const editingId = ref<number | null>(null);
const editContent = ref("");
const clearModal = ref(false);

// 防止把「我们自己的复制」又捕获进历史
const suppressCapture = ref(false);
// 轮询去重用：上一次读取到的文本
const lastClipText = ref("");
let pollTimer: ReturnType<typeof setInterval> | null = null;

// ==================== 计算属性 ====================
const filteredClips = computed(() => {
  const kw = searchText.value.trim().toLowerCase();
  const list = [...clips.value].sort((a, b) => b.createdAt - a.createdAt);
  if (kw) return list.filter((c) => c.content.toLowerCase().includes(kw));
  return list;
});

// 按估算高度均衡分到两列，保证瀑布流左右高度接近
const splitClips = computed(() => {
  const left: ClipRecord[] = [];
  const right: ClipRecord[] = [];
  let leftH = 0;
  let rightH = 0;
  for (const rec of filteredClips.value) {
    const est =
      rec.type === "image"
        ? 220
        : Math.min(220, Math.max(70, rec.content.length / 3));
    if (leftH <= rightH) {
      left.push(rec);
      leftH += est;
    } else {
      right.push(rec);
      rightH += est;
    }
  }
  return { left, right };
});

// ==================== 数据操作 ====================
async function loadClips() {
  loading.value = true;
  try {
    const list = await db.clips.toArray();
    list.sort((a, b) => b.createdAt - a.createdAt);
    clips.value = list;
    const lastText = list.find((c) => c.type === "text");
    if (lastText) lastClipText.value = lastText.content;
  } catch (e) {
    console.error("加载剪切板记录失败:", e);
  } finally {
    loading.value = false;
  }
}

async function addClip(type: "text" | "image", content: string) {
  if (!content) return;
  // 与最新一条去重
  const newest = clips.value[0];
  if (newest && newest.type === type && newest.content === content) return;
  const rec: ClipRecord = { type, content, createdAt: Date.now() };
  try {
    const id = await db.clips.add(rec);
    clips.value = [{ ...rec, id }, ...clips.value];
    if (type === "text") lastClipText.value = content;
  } catch (e) {
    console.error("保存剪切板记录失败:", e);
  }
}

// ==================== 复制 ====================
async function writeText(text: string) {
  suppressCapture.value = true;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // 兜底
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    document.body.removeChild(ta);
  } finally {
    lastClipText.value = text;
    setTimeout(() => (suppressCapture.value = false), 60);
  }
}

async function copyRecord(rec: ClipRecord) {
  if (rec.type === "image") return copyImage(rec);
  await writeText(rec.content);
  flashCopied(rec.id!);
}

async function copyImage(rec: ClipRecord) {
  try {
    const blob = await (await fetch(rec.content)).blob();
    await navigator.clipboard.write([
      new ClipboardItem({ [blob.type || "image/png"]: blob }),
    ]);
    flashCopied(rec.id!);
  } catch {
    await writeText(rec.content);
    flashCopied(rec.id!);
  }
}

// 选词：复制当前选中的文字
async function copySelection() {
  const sel = window.getSelection()?.toString();
  if (!sel || !sel.trim()) {
    GlassMessage.warning("请先选中要复制的文字");
    return;
  }
  await writeText(sel);
  GlassMessage.success("已复制选中内容");
}

function flashCopied(id: number) {
  copiedId.value = id;
  GlassMessage.success("已复制");
  setTimeout(() => {
    if (copiedId.value === id) copiedId.value = null;
  }, 1500);
}

// ==================== 编辑 ====================
function startEdit(rec: ClipRecord) {
  editingId.value = rec.id!;
  editContent.value = rec.content;
}
function cancelEdit() {
  editingId.value = null;
  editContent.value = "";
}
async function saveEdit(rec: ClipRecord) {
  const val = editContent.value;
  try {
    await db.clips.update(rec.id!, { content: val });
    rec.content = val;
    editingId.value = null;
    editContent.value = "";
    GlassMessage.success("已保存");
  } catch (e) {
    console.error("编辑失败:", e);
    GlassMessage.error("保存失败");
  }
}

// ==================== 删除 / 清空 ====================
async function removeClip(rec: ClipRecord) {
  try {
    await db.clips.delete(rec.id!);
    clips.value = clips.value.filter((c) => c.id !== rec.id);
  } catch (e) {
    console.error("删除失败:", e);
  }
}

async function clearAll() {
  try {
    await db.clips.clear();
    clips.value = [];
    lastClipText.value = "";
    clearModal.value = false;
    GlassMessage.success("已清空");
  } catch (e) {
    console.error("清空失败:", e);
  }
}

// ==================== 读取当前剪切板 ====================
async function readCurrent() {
  try {
    const text = await navigator.clipboard.readText();
    if (text) {
      await addClip("text", text);
      GlassMessage.success("已读取当前剪切板");
    } else {
      GlassMessage.warning("当前剪切板为空");
    }
  } catch {
    // 尝试读取图片
    try {
      const items = await navigator.clipboard.read();
      let got = false;
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) {
          const blob = await item.getType(type);
          const dataUrl = await blobToDataURL(blob);
          await addClip("image", dataUrl);
          got = true;
        }
      }
      if (got) GlassMessage.success("已读取剪切板图片");
      else GlassMessage.error("读取失败，请检查浏览器权限");
    } catch {
      GlassMessage.error("读取失败，请检查浏览器权限（需 HTTPS/localhost）");
    }
  }
}

// ==================== 自动监听 ====================
function toggleAutoListen() {
  autoListen.value = !autoListen.value;
  if (autoListen.value) {
    GlassMessage.info("已开启自动监听，将捕获之后的复制内容");
    pollClipboard();
  }
}

async function pollClipboard() {
  if (!autoListen.value) return;
  // 文本
  try {
    const text = await navigator.clipboard.readText();
    if (text && text !== lastClipText.value) {
      await addClip("text", text);
    }
  } catch {
    /* 权限未授予时静默 */
  }
  // 图片
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      const type = item.types.find((t) => t.startsWith("image/"));
      if (type) {
        const blob = await item.getType(type);
        const dataUrl = await blobToDataURL(blob);
        // 图片按内容去重
        if (!clips.value.some((c) => c.type === "image" && c.content === dataUrl)) {
          await addClip("image", dataUrl);
        }
      }
    }
  } catch {
    /* 静默 */
  }
}

function startPolling() {
  if (pollTimer) return;
  pollTimer = setInterval(pollClipboard, 2000);
}
function stopPolling() {
  if (pollTimer) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
}

// 捕获页面内复制/剪切事件（无需权限）
function onCopyCapture(e: ClipboardEvent) {
  if (suppressCapture.value) return;
  const text = e.clipboardData?.getData("text/plain");
  if (text) addClip("text", text);
}
function onCutCapture(e: ClipboardEvent) {
  if (suppressCapture.value) return;
  const text = e.clipboardData?.getData("text/plain");
  if (text) addClip("text", text);
}

// ==================== 工具函数 ====================
function blobToDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

// ==================== 初始化 ====================
onMounted(() => {
  loadClips();
  startPolling();
  document.addEventListener("copy", onCopyCapture);
  document.addEventListener("cut", onCutCapture);
});

onBeforeUnmount(() => {
  stopPolling();
  document.removeEventListener("copy", onCopyCapture);
  document.removeEventListener("cut", onCutCapture);
});
</script>

<style scoped>
.clip-tool {
  padding: 10px 6px 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 0;
}

/* 提示栏 */
.hint-bar {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 8px 14px;
  background: rgba(0, 122, 255, 0.06);
  border-radius: 10px;
  font-size: 12px;
  color: #007aff;
  line-height: 1.4;
}

/* 工具栏 */
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.search-box {
  flex: 1;
  min-width: 160px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 14px;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 14px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  color: rgba(60, 60, 67, 0.3);
  transition: all 0.25s;
}
.search-box:focus-within {
  box-shadow: 0 2px 18px rgba(0, 122, 255, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.9);
  border-color: rgba(0, 122, 255, 0.2);
  color: #007aff;
}
.search-input {
  flex: 1;
  border: none;
  background: transparent;
  font-size: 14px;
  outline: none;
  color: #1d1d1f;
  min-width: 0;
}
.search-input::placeholder {
  color: rgba(60, 60, 67, 0.25);
}
.clear-btn {
  border: none;
  background: rgba(120, 120, 128, 0.12);
  color: rgba(60, 60, 67, 0.4);
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s;
  flex-shrink: 0;
}
.clear-btn:hover {
  background: rgba(120, 120, 128, 0.2);
  color: rgba(60, 60, 67, 0.7);
}

.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 9px 12px;
  border: none;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  color: #555;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}
.tool-btn:hover {
  transform: translateY(-1px);
}
.tool-btn:active {
  transform: scale(0.95);
}
.tool-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.tool-btn.primary {
  background: linear-gradient(135deg, #4da3ff, #007aff);
  color: #fff;
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.25);
}
.tool-btn.active {
  background: linear-gradient(135deg, #34c759, #28a745);
  color: #fff;
  box-shadow: 0 2px 8px rgba(52, 199, 89, 0.25);
}
.tool-btn.danger {
  color: #ff3b30;
}

/* 统计 */
.stats-row {
  font-size: 12px;
  color: #999;
  padding: 0 4px;
}
.stats-filter {
  color: #007aff;
}
.stats-live {
  color: #34c759;
}

/* 双排瀑布流（flex 两列，间距可控、不会重叠） */
.clip-columns {
  display: flex;
  gap: 28px;
  align-items: flex-start;
  padding: 4px 14px 30px;
}
.clip-col {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

/* 卡片头部 */
.card-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 999px;
  flex-shrink: 0;
}
.badge.text {
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
}
.badge.image {
  background: rgba(255, 149, 0, 0.14);
  color: #ff9500;
}
.time {
  flex: 1;
  font-size: 11px;
  color: #aaa;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.card-del {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 59, 48, 0.08);
  color: rgba(255, 59, 48, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
  opacity: 0;
  flex-shrink: 0;
}
.clip-card:hover .card-del {
  opacity: 1;
}
.card-del:hover {
  background: rgba(255, 59, 48, 0.18);
  color: #ff3b30;
  transform: scale(1.1);
}

/* 文本 / 编辑区 */
.card-body {
  margin-bottom: 8px;
}
.clip-text {
  font-size: 13px;
  line-height: 1.6;
  color: #1d1d1f;
  max-height: 200px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-word;
  -webkit-user-select: text;
  -moz-user-select: text;
  user-select: text;
  cursor: text;
  padding: 2px 0;
}
.edit-area {
  box-sizing: border-box;
  width: 100%;
  min-height: 120px;
  max-height: 280px;
  border: 1px solid rgba(108, 92, 231, 0.25);
  border-radius: 10px;
  padding: 10px;
  font-size: 13px;
  line-height: 1.6;
  color: #1d1d1f;
  resize: vertical;
  outline: none;
  background: rgba(255, 255, 255, 0.8);
  font-family: inherit;
}
.edit-area:focus {
  border-color: rgba(108, 92, 231, 0.5);
  box-shadow: 0 0 0 2px rgba(108, 92, 231, 0.12);
}

/* 图片 */
.card-img-wrap {
  margin-bottom: 8px;
  border-radius: 10px;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.03);
}
.card-img {
  display: block;
  width: 100%;
  height: auto;
}

/* 操作区 */
.card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.act-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  border: none;
  border-radius: 10px;
  background: rgba(120, 120, 128, 0.1);
  color: #555;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.18s;
}
.act-btn:hover {
  background: rgba(120, 120, 128, 0.2);
  transform: translateY(-1px);
}
.act-btn:active {
  transform: scale(0.95);
}
.act-btn.save {
  background: linear-gradient(135deg, #34c759, #28a745);
  color: #fff;
}
.act-btn.save:hover {
  background: linear-gradient(135deg, #3ad35f, #2bb74a);
}

/* 选词提示 */
.select-hint {
  margin-top: 8px;
  font-size: 10.5px;
  color: rgba(60, 60, 67, 0.35);
  line-height: 1.4;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  gap: 12px;
}
.empty-state p {
  margin: 0;
  font-size: 13px;
  color: rgba(60, 60, 67, 0.25);
}

/* 加载 */
.loading-state {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 48px 0;
  font-size: 13px;
  color: #888;
}
.spinner {
  width: 20px;
  height: 20px;
  border: 2.5px solid rgba(0, 122, 255, 0.2);
  border-top-color: #007aff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

/* 确认文本 */
.confirm-text {
  font-size: 14px;
  color: #555;
  line-height: 1.6;
  text-align: center;
  padding: 8px 0;
}
</style>
