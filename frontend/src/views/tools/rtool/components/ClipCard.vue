<template>
  <div class="clip-card" :class="{ copied, editing }">
    <!-- 头部 -->
    <div class="card-head">
      <span class="badge" :class="rec.type">{{ rec.type === 'image' ? '图片' : '文本' }}</span>
      <span class="time">{{ formatTime(rec.createdAt) }}</span>
      <button class="card-del" @click.stop="$emit('remove', rec)" title="删除">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
          <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>

    <!-- 图片内容 -->
    <div v-if="rec.type === 'image'" class="card-img-wrap">
      <img :src="rec.content" class="card-img" />
    </div>

    <!-- 文本内容 -->
    <div v-else class="card-body">
      <textarea
        v-if="editing"
        :value="editContent"
        @input="$emit('update:editContent', ($event.target as HTMLTextAreaElement).value)"
        class="edit-area"
        spellcheck="false"
      ></textarea>
      <div
        v-else
        class="clip-text"
      >{{ rec.content }}</div>
    </div>

    <!-- 操作区 -->
    <div class="card-actions">
      <button v-if="editing" class="act-btn save" @click="$emit('save', rec)">保存</button>
      <button v-if="editing" class="act-btn" @click="$emit('cancel')">取消</button>
      <template v-else>
        <button class="act-btn" @click="rec.type === 'image' ? $emit('copy-image', rec) : $emit('copy', rec)">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
          </svg>
          复制
        </button>
        <button v-if="rec.type === 'text'" class="act-btn" @click="$emit('select')">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 7V4h16v3" /><path d="M9 20h6" /><path d="M12 4v16" />
          </svg>
          选词
        </button>
        <button v-if="rec.type === 'text'" class="act-btn" @click="$emit('start-edit', rec)">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z" />
          </svg>
          编辑
        </button>
      </template>
    </div>

    <!-- 选词提示 -->
    <div v-if="rec.type === 'text' && !editing" class="select-hint">
      提示：双击选词，或框选文字后点「选词」复制选中部分
    </div>
  </div>
</template>

<script setup lang="ts">
interface ClipRecord {
  id?: number;
  type: "text" | "image";
  content: string;
  createdAt: number;
}

defineProps<{
  rec: ClipRecord;
  copied: boolean;
  editing: boolean;
  editContent: string;
}>();

defineEmits<{
  (e: "copy", rec: ClipRecord): void;
  (e: "copy-image", rec: ClipRecord): void;
  (e: "select"): void;
  (e: "start-edit", rec: ClipRecord): void;
  (e: "save", rec: ClipRecord): void;
  (e: "cancel"): void;
  (e: "remove", rec: ClipRecord): void;
  (e: "update:editContent", val: string): void;
}>();

function formatTime(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return "刚刚";
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getMonth() + 1}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
</script>

<style scoped>
.clip-card {
  break-inside: avoid;
  width: 100%;
  margin-bottom: 0;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  border: 0.5px solid rgba(255, 255, 255, 0.75);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06), 0 1px 3px rgba(0, 0, 0, 0.04),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 10px 12px 12px;
  transition: all 0.25s cubic-bezier(0.34, 1.4, 0.64, 1);
  -webkit-user-select: none;
  -moz-user-select: none;
  user-select: none;
  animation: clipCardIn 0.4s ease both;
}
.clip-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.1), 0 2px 6px rgba(0, 0, 0, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
  border-color: rgba(0, 122, 255, 0.18);
}
.clip-card.copied {
  border-color: rgba(52, 199, 89, 0.4);
  box-shadow: 0 0 0 2px rgba(52, 199, 89, 0.12), 0 8px 28px rgba(0, 0, 0, 0.1);
}
.clip-card.editing {
  border-color: rgba(108, 92, 231, 0.35);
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

/* 卡片内滚动条美化（长文本 / 编辑区） */
.clip-text,
.edit-area {
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 122, 255, 0.35) transparent;
}
.clip-text::-webkit-scrollbar,
.edit-area::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
.clip-text::-webkit-scrollbar-track,
.edit-area::-webkit-scrollbar-track {
  background: transparent;
}
.clip-text::-webkit-scrollbar-thumb,
.edit-area::-webkit-scrollbar-thumb {
  background: rgba(0, 122, 255, 0.3);
  border-radius: 999px;
  border: 1px solid transparent;
  background-clip: padding-box;
}
.clip-text::-webkit-scrollbar-thumb:hover,
.edit-area::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 122, 255, 0.55);
  background-clip: padding-box;
}

/* 卡片入场（仅透明度，不影响 hover 位移） */
@keyframes clipCardIn {
  from { opacity: 0; }
  to { opacity: 1; }
}
</style>
