<template>
  <div class="memo-page">
    <!-- 搜索 & 筛选栏 -->
    <div class="toolbar ios-glass">
      <div class="search-box">
        <app-icon name="search" class="search-icon" />
        <input
          v-model="searchText"
          class="search-input"
          type="text"
          placeholder="搜索备忘录..."
          @input="onSearch"
        />
        <button
          v-if="searchText"
          class="search-clear"
          @click="
            searchText = '';
            onSearch();
          "
        >
          <app-icon name="close-circle-filled" />
        </button>
      </div>
      <button
        class="filter-btn"
        :class="{ active: filterTag }"
        @click="showTagPicker = !showTagPicker"
      >
        <app-icon :name="filterTag ? 'filter-1' : 'filter'" />
        {{ filterTag || "标签" }}
      </button>
      <button class="add-btn" @click="openCreate" title="新建备忘录">
        <app-icon name="add" />
        新建
      </button>
    </div>

    <!-- 标签筛选下拉 -->
    <Transition name="tag-fade">
      <div v-if="showTagPicker" class="tag-picker ios-glass">
        <button
          class="tag-chip"
          :class="{ active: !filterTag }"
          @click="
            filterTag = '';
            showTagPicker = false;
          "
        >
          全部
        </button>
        <button
          v-for="t in allTags"
          :key="t"
          class="tag-chip"
          :class="{ active: filterTag === t }"
          @click="
            filterTag = t;
            showTagPicker = false;
          "
        >
          {{ t }}
        </button>
      </div>
    </Transition>

    <!-- 统计 -->
    <div class="stats-row">
      共 {{ filteredMemos.length }} 条备忘录
      <span v-if="filterTag" class="stats-tag">｜筛选：{{ filterTag }}</span>
      <span v-if="pinnedCount" class="stats-pinned"
        >｜置顶 {{ pinnedCount }}</span
      >
    </div>

    <!-- 备忘录列表 -->
    <div v-if="loading" class="loading-wrap">
      <span class="loading-spinner"></span>
      <span>加载中...</span>
    </div>

    <TransitionGroup v-else name="memo-list" tag="div" class="memo-list">
      <div
        v-for="memo in filteredMemos"
        :key="memo.id"
        class="memo-card"
        :class="{ pinned: memo.isPinned }"
        @click="openEdit(memo)"
      >
        <div class="memo-top">
          <div class="memo-header">
            <span v-if="memo.isPinned" class="pin-badge">
              <app-icon name="pin" />
            </span>
            <span class="memo-title">{{ memo.title || "无标题" }}</span>
          </div>
          <div class="memo-actions" @click.stop>
            <button
              class="icon-btn pin-btn"
              :class="{ pinned: memo.isPinned }"
              @click="togglePin(memo)"
              :title="memo.isPinned ? '取消置顶' : '置顶'"
            >
              <app-icon name="pin" />
            </button>
            <button
              class="icon-btn del-btn"
              @click="confirmDelete(memo)"
              title="删除"
            >
              <app-icon name="delete" />
            </button>
          </div>
        </div>
        <div v-if="memo.content" class="memo-preview">{{ memo.content }}</div>
        <div class="memo-bottom">
          <div v-if="memo.tags?.length" class="memo-tags">
            <span
              v-for="t in memo.tags"
              :key="t"
              class="memo-tag"
              :style="{ background: tagColorMap[t] || '#e0e0e0' }"
              >{{ t }}</span
            >
          </div>
          <span class="memo-date">{{ formatDate(memo.updatedAt) }}</span>
        </div>
      </div>
      <div v-if="!filteredMemos.length" key="empty" class="empty-hint">
        <app-icon name="file-unknown" />
        <span>{{
          searchText || filterTag
            ? "没有匹配的备忘录"
            : "还没有备忘录，点击右下角按钮创建吧"
        }}</span>
      </div>
    </TransitionGroup>

    <!-- 编辑弹窗 -->
    <Modal
      v-model:visible="editing"
      :title="editId ? '编辑备忘录' : '新建备忘录'"
      @close="closeEdit"
    >
      <div class="edit-form">
        <input
          v-model="editTitle"
          class="ios-input"
          type="text"
          placeholder="标题（可选）"
          ref="titleInputRef"
        />
        <textarea
          v-model="editContent"
          class="ios-textarea"
          rows="5"
          placeholder="内容..."
        ></textarea>
        <div class="edit-row">
          <label class="edit-label">标签（回车添加）</label>
          <div class="tag-input-wrap">
            <span v-for="(t, i) in editTags" :key="i" class="edit-tag">
              {{ t }}
              <button class="tag-remove" @click="editTags.splice(i, 1)">
                ×
              </button>
            </span>
            <input
              v-model="tagInput"
              class="tag-input"
              type="text"
              placeholder="输入标签"
              @keydown.enter="handleTagKeydown"
              @keydown.backspace="removeLastTag"
            />
          </div>
        </div>
        <div class="edit-row">
          <label class="edit-label">
            <app-icon name="pin" />
            置顶
          </label>
          <label class="switch-label">
            <input v-model="editPinned" type="checkbox" class="ios-switch" />
            <span class="switch-track"></span>
          </label>
        </div>
      </div>
      <template #footer>
        <div class="custom-footer">
          <button
            v-if="editId"
            class="ios-clear-btn"
            @click="confirmDeleteEdit"
          >
            删除
          </button>
          <div class="footer-right">
            <button class="ios-btn" @click="closeEdit">取消</button>
            <button class="ios-primary-btn-sm" @click="saveMemo">保存</button>
          </div>
        </div>
      </template>
    </Modal>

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
      <p class="confirm-text">
        确定要删除「{{ deleteTarget?.title || "无标题" }}」吗？此操作不可撤销。
      </p>
    </Modal>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, nextTick } from "vue";
import Dexie, { type Table } from "dexie";
import Modal from "../../../../components/Modal/index.vue";

// ==================== IndexedDB 数据库定义 ====================
interface MemoRecord {
  id?: number;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  createdAt: number; // timestamp
  updatedAt: number; // timestamp
}

class MemoDB extends Dexie {
  memos!: Table<MemoRecord, number>;

  constructor() {
    super("SellerPCHelperMemoDB");
    this.version(1).stores({
      memos: "++id, isPinned, updatedAt, *tags",
    });
  }
}

const db = new MemoDB();

// ==================== 预定义标签颜色 ====================
const TAG_COLORS = [
  "#3498db",
  "#e74c3c",
  "#2ecc71",
  "#f39c12",
  "#9b59b6",
  "#1abc9c",
  "#e91e63",
  "#ff9800",
  "#00bcd4",
  "#8bc34a",
  "#3f51b5",
  "#ff5722",
  "#009688",
  "#795548",
  "#607d8b",
];
const tagColorMap = ref<Record<string, string>>({});

// ==================== 状态 ====================
const memos = ref<MemoRecord[]>([]);
const searchText = ref("");
const filterTag = ref("");
const showTagPicker = ref(false);
const loading = ref(true);

// 编辑态
const editing = ref(false);
const editId = ref<number | null>(null);
const editTitle = ref("");
const editContent = ref("");
const editTags = ref<string[]>([]);
const editPinned = ref(false);
const tagInput = ref("");
const titleInputRef = ref<HTMLInputElement | null>(null);

// 删除确认
const deleteTarget = ref<MemoRecord | null>(null);

// ==================== 计算属性 ====================
const allTags = computed(() => {
  const set = new Set<string>();
  for (const m of memos.value) {
    for (const t of m.tags) set.add(t);
  }
  return Array.from(set).sort();
});

const pinnedCount = computed(
  () => memos.value.filter((m) => m.isPinned).length
);

const filteredMemos = computed(() => {
  let list = [...memos.value];

  // 按标签筛选
  if (filterTag.value) {
    list = list.filter((m) => m.tags.includes(filterTag.value));
  }

  // 按关键字搜索
  const q = searchText.value.trim().toLowerCase();
  if (q) {
    list = list.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.content.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
    );
  }

  // 排序：置顶优先 → 更新时间倒序
  list.sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });

  return list;
});

// ==================== 方法 ====================
async function loadMemos() {
  loading.value = true;
  try {
    memos.value = await db.memos.orderBy("updatedAt").reverse().toArray();
    // 更新标签颜色映射
    for (const m of memos.value) {
      for (const t of m.tags) {
        if (!tagColorMap.value[t]) {
          tagColorMap.value[t] =
            TAG_COLORS[
              Object.keys(tagColorMap.value).length % TAG_COLORS.length
            ];
        }
      }
    }
  } catch (e) {
    console.error("加载备忘录失败:", e);
  } finally {
    loading.value = false;
  }
}

function onSearch() {
  // 防抖由 v-model 自动处理
}

function formatDate(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const timeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}`;

  if (d.toDateString() === now.toDateString()) {
    return `今天 ${timeStr}`;
  }
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (d.toDateString() === yesterday.toDateString()) {
    return `昨天 ${timeStr}`;
  }
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )} ${timeStr}`;
}

// ==================== CRUD ====================
function openCreate() {
  editId.value = null;
  editTitle.value = "";
  editContent.value = "";
  editTags.value = [];
  editPinned.value = false;
  tagInput.value = "";
  editing.value = true;
  nextTick(() => titleInputRef.value?.focus());
}

function openEdit(memo: MemoRecord) {
  editId.value = memo.id!;
  editTitle.value = memo.title;
  editContent.value = memo.content;
  editTags.value = [...memo.tags];
  editPinned.value = memo.isPinned;
  tagInput.value = "";
  editing.value = true;
}

function closeEdit() {
  editing.value = false;
  editId.value = null;
}

async function saveMemo() {
  const now = Date.now();
  const title = editTitle.value.trim();
  const content = editContent.value.trim();
  const tags = [...editTags.value];

  // 更新标签颜色映射
  for (const t of tags) {
    if (!tagColorMap.value[t]) {
      tagColorMap.value[t] =
        TAG_COLORS[Object.keys(tagColorMap.value).length % TAG_COLORS.length];
    }
  }

  try {
    if (editId.value) {
      await db.memos.update(editId.value, {
        title,
        content,
        tags,
        isPinned: editPinned.value,
        updatedAt: now,
      });
    } else {
      await db.memos.add({
        title,
        content,
        tags,
        isPinned: editPinned.value,
        createdAt: now,
        updatedAt: now,
      });
    }
    editId.value = null;
    editing.value = false;
    await loadMemos();
  } catch (e) {
    console.error("保存失败:", e);
  }
}

async function togglePin(memo: MemoRecord) {
  try {
    await db.memos.update(memo.id!, {
      isPinned: !memo.isPinned,
      updatedAt: Date.now(),
    });
    await loadMemos();
  } catch (e) {
    console.error("置顶操作失败:", e);
  }
}

function confirmDelete(memo: MemoRecord) {
  deleteTarget.value = memo;
}

async function doDelete() {
  if (!deleteTarget.value) return;
  try {
    await db.memos.delete(deleteTarget.value.id!);
    deleteTarget.value = null;
    await loadMemos();
  } catch (e) {
    console.error("删除失败:", e);
  }
}

function confirmDeleteEdit() {
  if (!editId.value) return;
  const memo = memos.value.find((m) => m.id === editId.value);
  if (memo) {
    deleteTarget.value = memo;
  }
}

// 标签输入
function handleTagKeydown(e: KeyboardEvent) {
  // IME 组合中输入法按回车确认候选字时跳过，等确认后再次按回车添加
  if (e.isComposing) return;
  e.preventDefault();
  addTag();
}

function addTag() {
  const val = tagInput.value.trim();
  if (val && !editTags.value.includes(val)) {
    editTags.value.push(val);
  }
  tagInput.value = "";
}

function removeLastTag(e: KeyboardEvent) {
  if (!tagInput.value && editTags.value.length) {
    editTags.value.pop();
    e.preventDefault();
  }
}

onMounted(() => {
  loadMemos();
});
</script>

<style scoped>
/* ==================== 布局 ==================== */
.memo-page {
  margin-top: 15px;
  position: relative;
  min-height: 100%;
}

/* ==================== 工具栏 ==================== */
.toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 14px;
  border-radius: 14px;
  margin-bottom: 10px;

  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05);
}

.search-box {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.7);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.06);
}

.search-icon {
  flex-shrink: 0;
  font-size: 16px;
  color: #aaa;
}

.search-input {
  flex: 1;
  border: none;
  outline: none;
  font-size: 14px;
  color: #333;
  background: transparent;
}

.search-input::placeholder {
  color: #bbb;
}

.search-clear {
  flex-shrink: 0;
  border: none;
  background: none;
  cursor: pointer;
  padding: 0;
  color: #ccc;
  transition: color 0.2s;
}

.search-clear:hover {
  color: #999;
}

.filter-btn {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 7px 14px;
  border-radius: 10px;
  border: none;
  cursor: pointer;
  font-size: 13px;
  color: #666;
  background: rgba(255, 255, 255, 0.6);

  transition: all 0.2s;
}

.filter-btn.active {
  color: #007aff;
  background: rgba(0, 122, 255, 0.1);
}

.filter-btn:hover {
  background: rgba(0, 122, 255, 0.08);
}

.add-btn {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 7px 14px;
  border-radius: 10px;
  border: none;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(135deg, #4da3ff, #007aff);
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.25);
  transition: all 0.2s;
}

.add-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 14px rgba(0, 122, 255, 0.35);
}

.add-btn:active {
  transform: scale(0.96);
}

/* 标签筛选 */
.tag-picker {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 12px;
  border-radius: 14px;
  margin-bottom: 10px;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
}

.tag-chip {
  padding: 4px 14px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  background: rgba(255, 255, 255, 0.7);
  font-size: 12px;
  color: #555;
  cursor: pointer;
  transition: all 0.2s;
}

.tag-chip:hover {
  background: rgba(0, 122, 255, 0.08);
}

.tag-chip.active {
  background: #007aff;
  color: #fff;
  border-color: #007aff;
}

.tag-fade-enter-active,
.tag-fade-leave-active {
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
.tag-fade-enter-from,
.tag-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}

/* 统计 */
.stats-row {
  font-size: 12px;
  color: #999;
  padding: 4px 4px 8px;
}

.stats-tag {
  color: #007aff;
}

.stats-pinned {
  color: #f39c12;
}

/* ==================== 加载 ==================== */
.loading-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 48px 0;
  font-size: 14px;
  color: #888;
}

.loading-spinner {
  width: 18px;
  height: 18px;
  border: 2.5px solid rgba(102, 126, 234, 0.2);
  border-top-color: #667eea;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* ==================== 备忘录列表 ==================== */
.memo-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.memo-card {
  padding: 14px 16px;
  border-radius: 14px;
  cursor: pointer;

  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04);

  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.memo-card:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.08);
}

.memo-card.pinned {
  border-left: 3px solid #f39c12;
}

.memo-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.memo-header {
  display: flex;
  align-items: center;
  gap: 6px;
  flex: 1;
  min-width: 0;
}

.pin-badge {
  flex-shrink: 0;
  color: #f39c12;
  font-size: 14px;
}

.memo-title {
  font-size: 15px;
  font-weight: 600;
  color: #222;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.memo-actions {
  display: flex;
  gap: 2px;
  flex-shrink: 0;
  opacity: 0;
  transition: opacity 0.2s;
}

.memo-card:hover .memo-actions {
  opacity: 1;
}

.icon-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: none;
  cursor: pointer;
  background: transparent;
  color: #999;
  font-size: 15px;
  transition: all 0.2s;
}

.icon-btn:hover {
  background: rgba(0, 0, 0, 0.06);
}

.pin-btn.pinned {
  color: #f39c12;
}

.del-btn:hover {
  color: #e74c3c;
}

.memo-preview {
  margin-top: 8px;
  font-size: 13px;
  color: #666;
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.memo-bottom {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 10px;
}

.memo-tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.memo-tag {
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 11px;
  color: #fff;
  font-weight: 500;
}

.memo-date {
  font-size: 11px;
  color: #bbb;
  white-space: nowrap;
}

.empty-hint {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  padding: 48px 0;
  color: #bbb;
  font-size: 14px;
}

.empty-hint .t-icon {
  font-size: 40px;
}

/* 列表动画 */
.memo-list-enter-active,
.memo-list-leave-active {
  transition: all 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}
.memo-list-enter-from {
  opacity: 0;
  transform: translateY(16px);
}
.memo-list-leave-to {
  opacity: 0;
  transform: translateX(-30px);
}
.memo-list-move {
  transition: transform 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}

/* ==================== 编辑弹窗内容 ==================== */
.edit-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 4px 0;
  width: 90%;
}

/* 输入 */
.ios-input {
  width: 100%;
  padding: 10px 14px;
  border-radius: 12px;
  border: none;
  font-size: 15px;
  font-weight: 500;
  color: #333;
  background: rgba(255, 255, 255, 0.7);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.06);
  outline: none;
}

.ios-textarea {
  width: 100%;
  padding: 10px 14px;
  border-radius: 12px;
  border: none;
  resize: vertical;
  font-size: 14px;
  color: #444;
  line-height: 1.6;
  background: rgba(255, 255, 255, 0.7);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.06);
  outline: none;
}

.edit-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.edit-label {
  flex-shrink: 0;
  font-size: 13px;
  color: #888;
  display: flex;
  align-items: center;
  gap: 4px;
}

/* 标签输入 */
.tag-input-wrap {
  flex: 1;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
  padding: 6px 10px;
  border-radius: 12px;
  min-height: 36px;
  background: rgba(255, 255, 255, 0.7);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.06);
}

.edit-tag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 10px;
  border-radius: 999px;
  font-size: 12px;
  background: #007aff;
  color: #fff;
}

.tag-remove {
  border: none;
  background: none;
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  font-size: 16px;
  padding: 0;
  line-height: 1;
}

.tag-remove:hover {
  color: #fff;
}

.tag-input {
  border: none;
  outline: none;
  font-size: 13px;
  min-width: 80px;
  flex: 1;
  background: transparent;
}

/* 开关 */
.switch-label {
  position: relative;
  width: 46px;
  height: 26px;
  cursor: pointer;
}

.ios-switch {
  display: none;
}

.switch-track {
  position: absolute;
  inset: 0;
  border-radius: 999px;
  background: #e0e0e0;
  transition: background 0.25s;
}

.switch-track::after {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.15);
  transition: transform 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.ios-switch:checked + .switch-track {
  background: #34c759;
}

.ios-switch:checked + .switch-track::after {
  transform: translateX(20px);
}

/* 自定义底部 */
.custom-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
  padding: 8px 10px;
}

.footer-right {
  display: flex;
  gap: 10px;
  margin-left: auto;
}

.ios-clear-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 12px;
  border: none;
  cursor: pointer;
  font-size: 13px;
  background: rgba(255, 59, 48, 0.1);
  color: #ff3b30;
  transition: all 0.2s;
}

.ios-clear-btn:hover {
  background: rgba(255, 59, 48, 0.18);
}

.ios-btn {
  padding: 8px 20px;
  border-radius: 12px;
  border: none;
  cursor: pointer;
  font-size: 14px;
  background: rgba(0, 0, 0, 0.06);
  color: #666;
  transition: all 0.2s;
}

.ios-btn:hover {
  background: rgba(0, 0, 0, 0.1);
}

.ios-primary-btn-sm {
  padding: 8px 24px;
  border-radius: 12px;
  border: none;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  background: linear-gradient(180deg, #4da3ff, #007aff);
  color: #fff;
  box-shadow: 0 6px 16px rgba(0, 122, 255, 0.3);
  transition: all 0.2s;
}

.ios-primary-btn-sm:hover {
  transform: translateY(-1px);
  box-shadow: 0 8px 20px rgba(0, 122, 255, 0.4);
}

.ios-primary-btn-sm:active {
  transform: scale(0.97);
}

.ios-primary-btn-sm.danger {
  background: linear-gradient(180deg, #ff5e5e, #e74c3c);
  box-shadow: 0 6px 16px rgba(231, 76, 60, 0.3);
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
