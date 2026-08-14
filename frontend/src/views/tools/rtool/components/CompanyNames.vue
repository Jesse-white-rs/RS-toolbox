<template>
  <TwoPage title="快捷复制器">
    <div class="phrase-tool">
      <!-- 顶部提示 -->
      <div class="hint-bar">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <span>点击卡片复制短语内容，拖拽卡片调整顺序，右上角删除</span>
      </div>

      <!-- 搜索 + 添加 -->
      <div class="toolbar">
        <div class="search-box">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input v-model="searchText" class="search-input" placeholder="搜索短语..." spellcheck="false" />
          <button v-if="searchText" class="clear-btn" @click="searchText = ''">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <div class="add-box">
          <input
            v-model="newName"
            class="add-input"
            placeholder="新增快捷短语"
            spellcheck="false"
            @keydown.enter="addPhrase"
          />
          <button class="add-btn" @click="addPhrase" :disabled="!newName.trim()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
        </div>
      </div>

      <!-- 统计 -->
      <div class="stats-row">
        共 {{ filteredPhrases.length }} 个短语
        <span v-if="searchText" class="stats-filter">｜搜索中</span>
      </div>

      <!-- 网格 -->
      <div class="grid-container">
        <TransitionGroup name="card" appear>
          <div
            v-for="phrase in filteredPhrases"
            :key="phrase.id"
            class="phrase-card"
            :class="{ copied: copiedId === phrase.id, dragging: dragId === phrase.id, dragover: dragOverId === phrase.id }"
            draggable="true"
            @dragstart="onDragStart($event, phrase)"
            @dragover.prevent="onDragOver($event, phrase)"
            @dragenter.prevent="onDragEnter(phrase)"
            @dragleave="onDragLeave(phrase)"
            @drop.prevent="onDrop($event, phrase)"
            @dragend="onDragEnd"
            @click="copyPhrase(phrase)"
          >
            <button class="card-delete" @click.stop="confirmDelete(phrase)" title="删除">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
            <div class="card-icon">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
              </svg>
            </div>
            <div class="card-name">{{ phrase.name }}</div>
            <div class="copy-indicator">
              <svg v-if="copiedId !== phrase.id" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
              </svg>
              <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>{{ copiedId === phrase.id ? "已复制" : "点击复制" }}</span>
            </div>
          </div>
        </TransitionGroup>
      </div>

      <!-- 空搜索提示 -->
      <div v-if="!filteredPhrases.length && !loading" class="empty-state">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.12)" stroke-width="1.5">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <p>{{ searchText ? "未找到匹配的短语" : "还没有短语，添加一个吧" }}</p>
      </div>

      <!-- 加载中 -->
      <div v-if="loading" class="loading-state">
        <div class="spinner"></div>
        <span>加载中...</span>
      </div>
    </div>

    <!-- 删除确认 -->
    <Modal
      :visible="!!deleteTarget"
      title="确认删除"
      :showFooter="true"
      confirmText="删除"
      cancelText="取消"
      @confirm="doDelete"
      @cancel="deleteTarget = null"
      @update:visible="(v: boolean) => { if (!v) deleteTarget = null; }"
    >
      <p class="confirm-text">确定要删除「{{ deleteTarget?.name }}」吗？此操作不可撤销。</p>
    </Modal>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import Dexie, { type Table } from "dexie";
import TwoPage from "../../../../components/twoPage/index.vue";
import Modal from "../../../../components/Modal/index.vue";

// ==================== IndexedDB ====================
interface PhraseRecord {
  id?: number;
  name: string;
  order: number;
  createdAt: number;
}

class PhraseDB extends Dexie {
  phrases!: Table<PhraseRecord, number>;

  constructor() {
    super("SellerPCHelperPhraseDB");
    this.version(1).stores({
      phrases: "++id, order, createdAt",
    });
  }
}

const db = new PhraseDB();

// ==================== 状态 ====================
const phrases = ref<PhraseRecord[]>([]);
const loading = ref(true);
const searchText = ref("");
const newName = ref("");
const copiedId = ref<number | null>(null);
const deleteTarget = ref<PhraseRecord | null>(null);

// 拖拽状态
const dragId = ref<number | null>(null);
const dragOverId = ref<number | null>(null);

// ==================== 计算属性 ====================
const filteredPhrases = computed(() => {
  const kw = searchText.value.trim().toLowerCase();
  let list = [...phrases.value];
  if (kw) {
    list = list.filter((c) => c.name.toLowerCase().includes(kw));
  }
  return list;
});

// ==================== 数据操作 ====================
async function loadPhrases() {
  loading.value = true;
  try {
    phrases.value = await db.phrases.orderBy("order").toArray();
  } catch (e) {
    console.error("加载短语列表失败:", e);
  } finally {
    loading.value = false;
  }
}

async function addPhrase() {
  const name = newName.value.trim();
  if (!name) return;
  // 去重
  if (phrases.value.some((c) => c.name === name)) {
    newName.value = "";
    return;
  }
  const maxOrder = phrases.value.reduce((max, c) => Math.max(max, c.order), -1);
  try {
    await db.phrases.add({
      name,
      order: maxOrder + 1,
      createdAt: Date.now(),
    });
    newName.value = "";
    await loadPhrases();
  } catch (e) {
    console.error("添加短语失败:", e);
  }
}

function confirmDelete(phrase: PhraseRecord) {
  deleteTarget.value = phrase;
}

async function doDelete() {
  if (!deleteTarget.value) return;
  try {
    await db.phrases.delete(deleteTarget.value.id!);
    deleteTarget.value = null;
    await loadPhrases();
  } catch (e) {
    console.error("删除失败:", e);
  }
}

// ==================== 复制 ====================
const copyPhrase = async (phrase: PhraseRecord) => {
  try {
    await navigator.clipboard.writeText(phrase.name);
  } catch {
    // fallback
  }
  copiedId.value = phrase.id!;
  setTimeout(() => (copiedId.value = null), 1800);
};

// ==================== 拖拽排序 ====================
function onDragStart(e: DragEvent, phrase: PhraseRecord) {
  dragId.value = phrase.id!;
  e.dataTransfer!.effectAllowed = "move";
  e.dataTransfer!.setData("text/plain", String(phrase.id));
}

function onDragOver(e: DragEvent, _phrase: PhraseRecord) {
  e.dataTransfer!.dropEffect = "move";
}

function onDragEnter(phrase: PhraseRecord) {
  if (phrase.id !== dragId.value) {
    dragOverId.value = phrase.id!;
  }
}

function onDragLeave(phrase: PhraseRecord) {
  if (dragOverId.value === phrase.id) {
    dragOverId.value = null;
  }
}

async function onDrop(_e: DragEvent, target: PhraseRecord) {
  dragOverId.value = null;
  const fromId = dragId.value;
  dragId.value = null;
  if (!fromId || fromId === target.id) return;

  const fromIdx = phrases.value.findIndex((c) => c.id === fromId);
  const toIdx = phrases.value.findIndex((c) => c.id === target.id);
  if (fromIdx === -1 || toIdx === -1) return;

  // 移动数组元素
  const list = [...phrases.value];
  const [moved] = list.splice(fromIdx, 1);
  list.splice(toIdx, 0, moved);

  // 更新 order 字段并批量写回 DB
  const updates = list.map((c, i) => ({ id: c.id!, order: i }));
  try {
    await Promise.all(updates.map((u) => db.phrases.update(u.id, { order: u.order })));
    phrases.value = list;
  } catch (e) {
    console.error("排序保存失败:", e);
  }
}

function onDragEnd() {
  dragId.value = null;
  dragOverId.value = null;
}

// ==================== 初始化 ====================
onMounted(() => {
  loadPhrases();
});
</script>

<style scoped>
.phrase-tool {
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
}

/* 工具栏 */
.toolbar {
  display: flex;
  gap: 8px;
}
.search-box {
  flex: 1;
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

/* 添加框 */
.add-box {
  display: flex;
  gap: 6px;
}
.add-input {
  width: 130px;
  padding: 10px 12px;
  border: none;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  font-size: 14px;
  outline: none;
  color: #1d1d1f;
  transition: all 0.25s;
  box-sizing: border-box;
}
.add-input::placeholder {
  color: rgba(60, 60, 67, 0.25);
}
.add-input:focus {
  box-shadow: 0 2px 18px rgba(0, 122, 255, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.9);
  border-color: rgba(0, 122, 255, 0.2);
}
.add-btn {
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 14px;
  background: linear-gradient(135deg, #4da3ff, #007aff);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.25);
  transition: all 0.2s;
}
.add-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 14px rgba(0, 122, 255, 0.35);
}
.add-btn:active:not(:disabled) {
  transform: scale(0.95);
}
.add-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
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

/* 网格容器 */
.grid-container {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

/* 短语卡片 */
.phrase-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 20px 10px 14px;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  border: 0.5px solid rgba(255, 255, 255, 0.75);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06), 0 1px 3px rgba(0, 0, 0, 0.04),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
  cursor: grab;
  transition: all 0.25s cubic-bezier(0.34, 1.4, 0.64, 1);
  user-select: none;
  position: relative;
  overflow: hidden;
}
.phrase-card::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(108, 92, 231, 0.03), rgba(0, 122, 255, 0.02));
  opacity: 0;
  transition: opacity 0.3s;
}
.phrase-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.1), 0 2px 6px rgba(0, 0, 0, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
  border-color: rgba(108, 92, 231, 0.2);
}
.phrase-card:hover::before {
  opacity: 1;
}
.phrase-card:active {
  transform: scale(0.96);
  transition: all 0.1s ease;
}
.phrase-card.copied {
  border-color: rgba(52, 199, 89, 0.35);
  box-shadow: 0 0 0 2px rgba(52, 199, 89, 0.12), 0 8px 28px rgba(0, 0, 0, 0.1);
}
.phrase-card.dragging {
  opacity: 0.4;
  transform: scale(0.95);
}
.phrase-card.dragover {
  border-color: #007aff;
  box-shadow: 0 0 0 2px rgba(0, 122, 255, 0.2);
}

/* 删除按钮 */
.card-delete {
  position: absolute;
  top: 6px;
  right: 6px;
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
  opacity: 0;
  transition: all 0.2s;
  z-index: 2;
}
.phrase-card:hover .card-delete {
  opacity: 1;
}
.card-delete:hover {
  background: rgba(255, 59, 48, 0.18);
  color: #ff3b30;
  transform: scale(1.1);
}

/* 卡片内图标 */
.card-icon {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: linear-gradient(135deg, rgba(108, 92, 231, 0.1), rgba(0, 122, 255, 0.08));
  display: flex;
  align-items: center;
  justify-content: center;
  color: #6c5ce7;
  transition: all 0.3s;
}
.phrase-card:hover .card-icon {
  background: linear-gradient(135deg, rgba(108, 92, 231, 0.18), rgba(0, 122, 255, 0.14));
  transform: scale(1.05);
}
.phrase-card.copied .card-icon {
  background: linear-gradient(135deg, rgba(52, 199, 89, 0.15), rgba(52, 199, 89, 0.1));
  color: #34c759;
}

/* 短语内容 */
.card-name {
  font-size: 15px;
  font-weight: 600;
  color: #1d1d1f;
  letter-spacing: 0.02em;
}

/* 复制提示 */
.copy-indicator {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  color: rgba(60, 60, 67, 0.3);
  transition: color 0.2s;
}
.phrase-card:hover .copy-indicator {
  color: #6c5ce7;
}
.phrase-card.copied .copy-indicator {
  color: #34c759;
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

/* 卡片过渡动画 */
.card-enter-active {
  transition: all 0.4s ease;
}
.card-leave-active {
  transition: all 0.25s ease;
}
.card-enter-from {
  opacity: 0;
  transform: scale(0.9) translateY(12px);
}
.card-leave-to {
  opacity: 0;
  transform: scale(0.9);
}
.card-move {
  transition: transform 0.35s ease;
}

/* 响应式 */
@media (min-width: 520px) {
  .grid-container {
    grid-template-columns: repeat(4, 1fr);
  }
}
@media (min-width: 720px) {
  .grid-container {
    grid-template-columns: repeat(6, 1fr);
  }
}
</style>
