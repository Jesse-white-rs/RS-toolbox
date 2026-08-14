<template>
  <Modal
    :visible="visible"
    :title="mode === 'edit' ? '编辑行' : '新增行'"
    :show-footer="true"
    :loading="saving"
    @update:visible="(v: boolean) => emit('update:visible', v)"
  >
    <div class="row-edit">
      <p class="re-hint">留空 = NULL；主键列在编辑时只读。</p>
      <div class="re-row" v-for="col in columns" :key="col.name">
        <label class="re-label">
          <span class="re-name">{{ col.name }}</span>
          <span class="re-type">{{ col.type || "—" }}</span>
          <span v-if="col.primaryKey" class="re-pk">PK</span>
        </label>
        <input
          v-model="form[col.name]"
          class="re-input"
          :disabled="saving || (mode === 'edit' && isPk(col.name))"
          :placeholder="col.primaryKey ? '主键（只读）' : (col.nullable ? '可空' : '必填')"
        />
      </div>
    </div>

    <template #footer>
      <div class="re-footer">
        <button class="cd-btn" @click="close" :disabled="saving">取消</button>
        <button class="cd-btn cd-primary" @click="onSave" :disabled="saving">
          {{ saving ? "保存中…" : "保存" }}
        </button>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { ref, watch, computed } from "vue";
import Modal from "../../../../components/Modal/index.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";
import dbApi from "../../../../api/services/db-api";

const props = defineProps<{
  visible: boolean;
  mode: "add" | "edit";
  connId: string;
  database: string;
  tableName: string;
  columns: { name: string; type: string; nullable?: boolean; primaryKey?: boolean }[];
  pk?: { name: string; value: any }[];
  row?: Record<string, any>;
}>();
const emit = defineEmits<{
  "update:visible": [boolean];
  saved: [];
}>();

const saving = ref(false);
const form = ref<Record<string, any>>({});

const pkNames = computed(() => (props.pk || []).map((p) => p.name));
function isPk(name: string) {
  return pkNames.value.includes(name);
}

watch(
  () => props.visible,
  (v) => {
    if (v) {
      const f: Record<string, any> = {};
      for (const col of props.columns) {
        if (props.mode === "edit" && props.row) {
          const raw = props.row[col.name];
          f[col.name] = raw === null || raw === undefined ? "" : String(raw);
        } else {
          f[col.name] = "";
        }
      }
      form.value = f;
    }
  },
  { immediate: true }
);

async function onSave() {
  saving.value = true;
  try {
    const values: Record<string, any> = {};
    for (const col of props.columns) {
      const raw = form.value[col.name];
      values[col.name] = raw === "" || raw === null ? null : raw;
    }
    await dbApi.saveRow({
      connId: props.connId,
      database: props.database,
      table: props.tableName,
      mode: props.mode === "add" ? "insert" : "update",
      columns: props.columns.map((c) => ({ name: c.name, type: c.type || "" })),
      values,
      pk: props.pk || [],
    });
    GlassMessage.success(props.mode === "edit" ? "已更新" : "已新增");
    emit("saved");
    emit("update:visible", false);
  } catch (e: any) {
    GlassMessage.error(e?.message || "保存失败");
  } finally {
    saving.value = false;
  }
}

function close() {
  emit("update:visible", false);
}
</script>

<style scoped>
.row-edit {
  max-height: 56vh;
  overflow-y: auto;
  padding: 2px 2px 4px;
}
.re-hint {
  font-size: 12px;
  color: rgba(60, 60, 67, 0.5);
  margin: 0 0 10px;
}
.re-row {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 8px;
}
.re-label {
  width: 148px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: #1d1d1f;
  overflow: hidden;
}
.re-name {
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.re-type {
  font-size: 10.5px;
  color: rgba(60, 60, 67, 0.45);
  white-space: nowrap;
}
.re-pk {
  flex-shrink: 0;
  font-size: 9px;
  font-weight: 700;
  color: #fff;
  background: #ff9500;
  border-radius: 4px;
  padding: 1px 4px;
}
.re-input {
  flex: 1;
  min-width: 0;
  padding: 7px 10px;
  border: none;
  border-radius: 9px;
  background: rgba(118, 118, 128, 0.1);
  font-size: 13px;
  outline: none;
  color: #1d1d1f;
}
.re-input:focus {
  box-shadow: 0 0 0 2px rgba(108, 92, 231, 0.2);
}
.re-input:disabled {
  opacity: 0.6;
  background: rgba(118, 118, 128, 0.06);
}
.re-footer {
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
