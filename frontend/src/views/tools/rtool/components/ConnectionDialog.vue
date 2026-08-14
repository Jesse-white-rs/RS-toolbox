<template>
  <Modal
    :visible="visible"
    :title="isEdit ? '编辑连接' : '新建连接'"
    :show-footer="true"
    :loading="saving"
    @update:visible="(v: boolean) => emit('update:visible', v)"
  >
    <el-form :model="form" label-width="84px" class="conn-form">
      <el-form-item label="连接名称" required>
        <el-input v-model="form.name" placeholder="如：本地测试库 / 生产主库" />
      </el-form-item>

      <el-form-item label="数据库类型" required>
        <el-select v-model="form.type" @change="onTypeChange" style="width: 100%">
          <el-option
            v-for="opt in typeOptions"
            :key="opt.value"
            :label="opt.label"
            :value="opt.value"
          >
            <span>{{ opt.label }}</span>
            <span v-if="drivers && drivers[opt.value] === false" class="drv-miss">
              驱动未安装
            </span>
          </el-option>
        </el-select>
      </el-form-item>

      <!-- SQLite：文件路径 -->
      <template v-if="form.type === 'sqlite'">
        <el-form-item label="文件路径" required>
          <el-input v-model="form.path" placeholder="如：D:/data/demo.db 或 /Users/me/demo.db" />
        </el-form-item>
      </template>

      <!-- 其他：主机/端口/用户/密码/库 -->
      <template v-else>
        <el-form-item label="主机" required>
          <el-input v-model="form.host" placeholder="如：127.0.0.1 / localhost" />
        </el-form-item>
        <el-form-item label="端口">
          <el-input v-model.number="form.port" type="number" placeholder="默认端口" />
        </el-form-item>
        <el-form-item label="用户名">
          <el-input v-model="form.user" placeholder="数据库用户名" />
        </el-form-item>
        <el-form-item label="密码">
          <el-input
            v-model="form.password"
            type="password"
            show-password
            placeholder="密码（本地加密保存）"
          />
        </el-form-item>
        <el-form-item :label="form.type === 'oracle' ? 'Service' : '默认库'">
          <el-input
            v-if="form.type === 'oracle'"
            v-model="form.serviceName"
            placeholder="Oracle Service Name / SID"
          />
          <el-input v-else v-model="form.database" placeholder="可选，连接后默认使用的库" />
        </el-form-item>
      </template>
    </el-form>

    <template #footer>
      <div class="dialog-footer">
        <button class="cd-btn cd-test" @click="onTest" :disabled="testing || !canTest">
          {{ testing ? "测试中…" : "测试连接" }}
        </button>
        <div class="footer-right">
          <button class="cd-btn" @click="close">取消</button>
          <button class="cd-btn cd-primary" @click="onSave" :disabled="saving">
            {{ saving ? "保存中…" : "保存" }}
          </button>
        </div>
      </div>
    </template>
  </Modal>
</template>

<script setup lang="ts">
import { ref, watch, computed } from "vue";
import Modal from "../../../../components/Modal/index.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";
import dbApi, { DbConnection } from "../../../../api/services/db-api";

const props = defineProps<{
  visible: boolean;
  connection: DbConnection | null;
  drivers?: Record<string, boolean>;
}>();
const emit = defineEmits<{
  "update:visible": [boolean];
  saved: [];
}>();

const isEdit = computed(() => !!props.connection?.id);

const typeOptions = [
  { label: "SQLite", value: "sqlite" },
  { label: "MySQL / MariaDB", value: "mysql" },
  { label: "PostgreSQL", value: "postgresql" },
  { label: "SQL Server", value: "sqlserver" },
  { label: "Oracle", value: "oracle" },
];

const DEFAULT_PORTS: Record<string, number> = {
  sqlite: 0,
  mysql: 3306,
  postgresql: 5432,
  sqlserver: 1433,
  oracle: 1521,
};

const form = ref<DbConnection>(emptyForm());
const testing = ref(false);
const saving = ref(false);

function emptyForm(): DbConnection {
  return {
    name: "",
    type: "mysql",
    host: "",
    port: 3306,
    user: "",
    password: "",
    database: "",
    path: "",
    serviceName: "",
  };
}

// 打开弹窗时根据传入连接初始化表单
watch(
  () => props.visible,
  (v) => {
    if (v) {
      const c = props.connection;
      form.value = c ? { ...emptyForm(), ...c } : emptyForm();
    }
  },
  { immediate: true }
);

function onTypeChange() {
  if (!form.value.port || form.value.port === 0) {
    form.value.port = DEFAULT_PORTS[form.value.type] || 0;
  }
}

const canTest = computed(() => {
  const f = form.value;
  if (f.type === "sqlite") return !!f.path;
  return !!f.host && !!f.user;
});

async function onTest() {
  testing.value = true;
  try {
    const res = await dbApi.test(form.value);
    if (res.ok) GlassMessage.success("连接成功");
    else GlassMessage.error(res.message || "连接失败");
  } catch (e: any) {
    GlassMessage.error(e?.message || "连接测试失败");
  } finally {
    testing.value = false;
  }
}

async function onSave() {
  if (!form.value.name?.trim()) {
    GlassMessage.warning("请填写连接名称");
    return;
  }
  if (form.value.type === "sqlite" && !form.value.path?.trim()) {
    GlassMessage.warning("请填写 SQLite 文件路径");
    return;
  }
  if (form.value.type !== "sqlite" && !form.value.host?.trim()) {
    GlassMessage.warning("请填写主机地址");
    return;
  }
  saving.value = true;
  try {
    const saved = await dbApi.saveConnection(form.value);
    GlassMessage.success("已保存");
    emit("saved");
    emit("update:visible", false);
    void saved;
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
.conn-form {
  padding-top: 8px;
}
.drv-miss {
  margin-left: 8px;
  font-size: 11px;
  color: #ff9500;
}
.dialog-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0 4px;
}
.footer-right {
  display: flex;
  gap: 8px;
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
.cd-test { color: #6c5ce7; background: rgba(108, 92, 231, 0.12); }
.cd-test:hover { background: rgba(108, 92, 231, 0.2); }
.cd-primary {
  background: linear-gradient(135deg, #6c5ce7, #8e7bff);
  color: #fff;
}
.cd-primary:hover { background: linear-gradient(135deg, #5b4bd6, #7d6cff); }
.cd-danger {
  background: rgba(255, 59, 48, 0.12);
  color: #ff3b30;
}
.cd-danger:hover { background: rgba(255, 59, 48, 0.2); }
</style>
