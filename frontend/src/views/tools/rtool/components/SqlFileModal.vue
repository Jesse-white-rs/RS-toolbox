<template>
  <Modal
    :visible="visible"
    title="导入 SQL"
    :show-footer="true"
    :loading="importing"
    @update:visible="(v: boolean) => emit('update:visible', v)"
  >
    <div class="sql-imp">
      <p class="si-hint">
        选择或粘贴 <b>.sql</b> 文件内容，将在当前连接上顺序执行其中的全部语句（自动按方言提交）。
      </p>

      <div class="si-bar">
        <label class="si-file">
          选择文件
          <input type="file" accept=".sql,.txt" @change="onFile" />
        </label>
      </div>

      <textarea
        v-model="text"
        class="si-area"
        spellcheck="false"
        placeholder="粘贴 SQL 文本，或点击「选择文件」加载..."
      ></textarea>

      <div class="si-preview" v-if="previewCount >= 0">
        已识别 <b>{{ previewCount }}</b> 条语句
      </div>
    </div>

    <template #footer>
      <div class="si-footer">
        <button class="cd-btn" @click="close" :disabled="importing">取消</button>
        <button class="cd-btn cd-primary" @click="onImport" :disabled="importing || !text.trim()">
          {{ importing ? "执行中…" : "执行" }}
        </button>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { ref } from "vue";
import Modal from "../../../../components/Modal/index.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";
import dbApi from "../../../../api/services/db-api";

const props = defineProps<{
  visible: boolean;
  connId: string;
  database?: string;
}>();
const emit = defineEmits<{
  "update:visible": [boolean];
  imported: [];
}>();

const text = ref("");
const importing = ref(false);
const previewCount = ref(-1);

// 粗略统计语句数（以分号分隔，忽略空白），仅用于预览提示
function countStatements(s: string): number {
  const cleaned = s
    .replace(/--[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/#[^\n]*/g, "");
  return cleaned
    .split(";")
    .map((x) => x.trim())
    .filter((x) => x.length > 0).length;
}

async function onFile(e: Event) {
  const el = e.target as HTMLInputElement;
  const file = el.files && el.files[0];
  if (!file) return;
  try {
    text.value = await file.text();
    previewCount.value = countStatements(text.value);
  } catch (err: any) {
    GlassMessage.error("读取文件失败：" + (err?.message || err));
  } finally {
    el.value = "";
  }
}

async function onImport() {
  const sql = (text.value || "").trim();
  if (!sql) {
    GlassMessage.warning("请先粘贴或选择 SQL 内容");
    return;
  }
  importing.value = true;
  try {
    const res = await dbApi.runSql({
      connId: props.connId,
      database: props.database,
      sql,
    });
    GlassMessage.success(`已执行 ${res.statements} 条语句`);
    emit("imported");
    emit("update:visible", false);
  } catch (e: any) {
    GlassMessage.error(e?.message || "执行失败");
  } finally {
    importing.value = false;
  }
}

function close() {
  emit("update:visible", false);
}

function reset() {
  text.value = "";
  previewCount.value = -1;
}
defineExpose({ reset });
</script>

<style scoped>
.si-hint {
  font-size: 12px;
  color: rgba(60, 60, 67, 0.5);
  margin: 0 0 10px;
  line-height: 1.6;
}
.si-bar {
  margin-bottom: 8px;
}
.si-file {
  font-size: 12.5px;
  color: #1d1d1f;
  cursor: pointer;
}
.si-file input {
  margin-left: 6px;
  font-size: 12px;
}
.si-area {
  width: 100%;
  box-sizing: border-box;
  height: 220px;
  resize: vertical;
  padding: 10px;
  border: none;
  border-radius: 11px;
  background: rgba(118, 118, 128, 0.08);
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  font-size: 12.5px;
  line-height: 1.5;
  outline: none;
  color: #1d1d1f;
}
.si-area:focus {
  box-shadow: 0 0 0 2px rgba(108, 92, 231, 0.15);
}
.si-preview {
  margin-top: 8px;
  font-size: 12px;
  color: #1d1d1f;
}
.si-preview b {
  color: #6c5ce7;
}
.si-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 0 4px;
}
.cd-btn {
  border: none;
  border-radius: 9px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  background: rgba(120, 120, 128, 0.14);
  color: #444;
  transition: all 0.18s;
}
.cd-btn:hover {
  background: rgba(120, 120, 128, 0.24);
}
.cd-btn:disabled {
  opacity: 0.55;
  cursor: default;
}
.cd-primary {
  background: linear-gradient(135deg, #6c5ce7, #8e7bff);
  color: #fff;
}
.cd-primary:hover {
  background: linear-gradient(135deg, #5b4bd6, #7d6cff);
}
</style>
