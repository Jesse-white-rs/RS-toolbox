<template>
  <Modal
    :visible="visible"
    title="导入 CSV"
    :show-footer="true"
    :loading="importing"
    @update:visible="(v: boolean) => emit('update:visible', v)"
  >
    <div class="imp">
      <p class="imp-hint">
        首行作为表头（列名需与表字段一致，以逗号或制表符分隔）。留空单元格导入为 NULL。
      </p>

      <div class="imp-bar">
        <label class="imp-file">
          选择文件
          <input type="file" accept=".csv,.txt" @change="onFile" />
        </label>
        <button class="cd-btn" @click="parsePreview" :disabled="!text">解析预览</button>
      </div>

      <textarea
        v-model="text"
        class="imp-area"
        spellcheck="false"
        placeholder="粘贴 CSV 文本，或点击「选择文件」加载..."
      ></textarea>

      <div class="imp-preview" v-if="previewCount >= 0">
        已解析 <b>{{ previewCount }}</b> 行，列：{{ matchedCols.join(", ") || "—" }}
        <span v-if="unmatchedCols.length" class="imp-warn">
          （未匹配：{{ unmatchedCols.join(", ") }}）
        </span>
      </div>
    </div>

    <template #footer>
      <div class="imp-footer">
        <button class="cd-btn" @click="close" :disabled="importing">取消</button>
        <button class="cd-btn cd-primary" @click="onImport" :disabled="importing || previewCount <= 0">
          {{ importing ? "导入中…" : "导入" }}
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
  database: string;
  tableName: string;
  columns: { name: string; type: string }[];
}>();
const emit = defineEmits<{
  "update:visible": [boolean];
  imported: [];
}>();

const text = ref("");
const importing = ref(false);
const previewCount = ref(-1);
const matchedCols = ref<string[]>([]);
const unmatchedCols = ref<string[]>([]);
let parsedRows: Record<string, any>[] = [];

function detectDelimiter(line: string): string {
  if (line.includes("\t")) return "\t";
  return ",";
}

function splitCsvLine(line: string, delim: string): string[] {
  // 简化处理：支持双引号包裹（含分隔符/换行不适合，作为工具够用）
  const out: string[] = [];
  let cur = "";
  let inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQ = !inQ;
      }
    } else if (ch === delim && !inQ) {
      out.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  out.push(cur);
  return out;
}

function parsePreview() {
  parsedRows = [];
  previewCount.value = 0;
  matchedCols.value = [];
  unmatchedCols.value = [];
  const raw = (text.value || "").trim();
  if (!raw) {
    GlassMessage.warning("请先粘贴或选择 CSV 内容");
    return;
  }
  const lines = raw.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) {
    GlassMessage.warning("至少需要表头 + 1 行数据");
    return;
  }
  const delim = detectDelimiter(lines[0]);
  const header = splitCsvLine(lines[0], delim).map((h) => h.trim());
  const tableNames = new Set(props.columns.map((c) => c.name));
  matchedCols.value = header.filter((h) => tableNames.has(h));
  unmatchedCols.value = header.filter((h) => !tableNames.has(h));

  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i], delim);
    const row: Record<string, any> = {};
    header.forEach((h, idx) => {
      if (!tableNames.has(h)) return;
      const v = cells[idx] ?? "";
      row[h] = v === "" ? null : v;
    });
    parsedRows.push(row);
  }
  previewCount.value = parsedRows.length;
  if (!matchedCols.value.length) {
    GlassMessage.error("表头未匹配到任何表字段");
  }
}

async function onFile(e: Event) {
  const el = e.target as HTMLInputElement;
  const file = el.files && el.files[0];
  if (!file) return;
  try {
    const content = await file.text();
    text.value = content;
    parsePreview();
  } catch (err: any) {
    GlassMessage.error("读取文件失败：" + (err?.message || err));
  } finally {
    el.value = "";
  }
}

async function onImport() {
  if (previewCount.value <= 0) {
    parsePreview();
    if (previewCount.value <= 0) return;
  }
  importing.value = true;
  try {
    const res = await dbApi.importRows({
      connId: props.connId,
      database: props.database,
      table: props.tableName,
      columns: props.columns.map((c) => ({ name: c.name, type: c.type || "" })),
      rows: parsedRows,
    });
    GlassMessage.success(`已导入 ${res.inserted} 行`);
    emit("imported");
    emit("update:visible", false);
  } catch (e: any) {
    GlassMessage.error(e?.message || "导入失败");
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
  parsedRows = [];
  matchedCols.value = [];
  unmatchedCols.value = [];
}
defineExpose({ reset });
</script>

<style scoped>
.imp-hint {
  font-size: 12px;
  color: rgba(60, 60, 67, 0.5);
  margin: 0 0 10px;
  line-height: 1.6;
}
.imp-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.imp-file {
  font-size: 12.5px;
  color: #1d1d1f;
  cursor: pointer;
}
.imp-file input {
  margin-left: 6px;
  font-size: 12px;
}
.imp-area {
  width: 100%;
  box-sizing: border-box;
  height: 200px;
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
.imp-area:focus {
  box-shadow: 0 0 0 2px rgba(108, 92, 231, 0.15);
}
.imp-preview {
  margin-top: 8px;
  font-size: 12px;
  color: #1d1d1f;
}
.imp-preview b { color: #6c5ce7; }
.imp-warn { color: #ff9500; }
.imp-footer {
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
.cd-btn:hover { background: rgba(120, 120, 128, 0.24); }
.cd-btn:disabled { opacity: 0.55; cursor: default; }
.cd-primary {
  background: linear-gradient(135deg, #6c5ce7, #8e7bff);
  color: #fff;
}
.cd-primary:hover { background: linear-gradient(135deg, #5b4bd6, #7d6cff); }
</style>
