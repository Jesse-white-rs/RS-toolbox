<template>
  <TwoPage title="打印机修复">
    <div class="printer-fix">
      <!-- 说明条 -->
      <div class="hint-bar">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <span>本工具直接调用本机 <b>backend/tools/打印机修复</b> 目录下的修复脚本与软件（.exe/.bat/.reg/.msu）。部分脚本需以管理员身份运行，且会修改系统配置，请确认后再执行。</span>
      </div>

      <div v-if="loading" class="loading-wrap">
        <div class="spinner"></div>
        <span>正在读取修复工具列表...</span>
      </div>

      <div v-else-if="!listData" class="error-wrap">
        <span>{{ loadError || '未找到打印机修复工具目录' }}</span>
        <button class="reload-btn" @click="loadList">重新加载</button>
      </div>

      <div v-else class="list-area">
        <!-- 根目录下的脚本 -->
        <div v-if="fileItems.length" class="group-block">
          <div class="group-title">通用修复工具</div>
          <div class="item-grid">
            <div
              v-for="item in fileItems"
              :key="item.path"
              class="fix-item"
              :class="{ running: item.running }"
              @click="runItem(item)"
            >
              <div class="fix-icon" :class="iconClass(item.ext)">
                <span v-html="iconSvg(item.ext)"></span>
              </div>
              <div class="fix-meta">
                <div class="fix-name" :title="item.name">{{ item.name }}</div>
                <div class="fix-sub">{{ extLabel(item.ext) }}</div>
              </div>
              <div class="fix-action">
                <span v-if="item.running" class="running-tag">执行中…</span>
                <span v-else class="run-tag">运行</span>
              </div>
            </div>
          </div>
        </div>

        <!-- 子目录分类 -->
        <div v-for="cat in listData.categories" :key="cat.name" class="group-block">
          <div class="group-title">{{ cat.name }}</div>
          <div class="item-grid">
            <div
              v-for="item in cat.files"
              :key="item.path"
              class="fix-item"
              :class="{ running: item.running }"
              @click="runItem(item)"
            >
              <div class="fix-icon" :class="iconClass(item.ext)">
                <span v-html="iconSvg(item.ext)"></span>
              </div>
              <div class="fix-meta">
                <div class="fix-name" :title="item.name">{{ item.name }}</div>
                <div class="fix-sub">{{ extLabel(item.ext) }}</div>
              </div>
              <div class="fix-action">
                <span v-if="item.running" class="running-tag">执行中…</span>
                <span v-else class="run-tag">运行</span>
              </div>
            </div>
          </div>
        </div>

        <div v-if="!fileItems.length && !listData.categories.length" class="empty-wrap">
          目录下暂无可执行的修复脚本
        </div>
      </div>

      <div style="height: 30px"></div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";

const API_BASE = "http://127.0.0.1:1494";

interface FixFile {
  name: string;
  path: string;
  ext: string;
  size: number;
  running?: boolean;
}

interface FixCategory {
  name: string;
  files: FixFile[];
}

interface ListData {
  base: string;
  categories: FixCategory[];
  files: FixFile[];
}

const loading = ref(true);
const loadError = ref("");
const listData = ref<ListData | null>(null);

const fileItems = computed(() => (listData.value ? listData.value.files : []));

async function loadList() {
  loading.value = true;
  loadError.value = "";
  try {
    const resp = await fetch(`${API_BASE}/api/printer-fix/list`);
    const data = await resp.json();
    if (data.success) {
      listData.value = data.data;
    } else {
      loadError.value = data.message || "读取失败";
      listData.value = null;
    }
  } catch (e: any) {
    loadError.value = "无法连接本机后端服务（端口 1494）" + (e?.message ? ":" + e.message : "");
    listData.value = null;
  } finally {
    loading.value = false;
  }
}

function iconSvg(ext: string): string {
  // 内联 Lucide 风格 SVG，避免依赖图标组件未注册名称
  const wrap = (inner: string) =>
    `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  switch (ext) {
    case ".exe":
      return wrap('<rect width="16" height="20" x="4" y="2" rx="2" /><line x1="8" x2="16" y1="6" y2="6" /><line x1="16" x2="16" y1="14" y2="18" /><path d="M16 10h.01" /><path d="M12 10h.01" /><path d="M8 10h.01" /><path d="M12 14h.01" /><path d="M8 14h.01" /><path d="M12 18h.01" /><path d="M8 18h.01" />');
    case ".bat":
      return wrap('<polyline points="4 17 10 11 4 5" /><line x1="12" x2="20" y1="19" y2="19" />');
    case ".reg":
      return wrap('<path d="M9 3v2" /><path d="M15 3v2" /><path d="M9 21v-2" /><path d="M15 21v-2" /><path d="M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" /><path d="M10 8h4" /><path d="M10 12h4" /><path d="M10 16h2" />');
    case ".msu":
      return wrap('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0Z" /><path d="m9 12 2 2 4-4" />');
    default:
      return wrap('<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" />');
  }
}

function iconClass(ext: string): string {
  return "ext-" + ext.replace(".", "");
}

function extLabel(ext: string): string {
  const map: Record<string, string> = {
    ".exe": "可执行程序",
    ".bat": "批处理脚本",
    ".reg": "注册表文件",
    ".msu": "系统更新补丁",
  };
  return map[ext] || ext;
}

async function runItem(item: FixFile) {
  if (item.running) return;
  item.running = true;
  try {
    const resp = await fetch(`${API_BASE}/api/printer-fix/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ path: item.path }),
    });
    const data = await resp.json();
    if (data.success) {
      GlassMessage.success(data.message || `已启动 ${item.name}`);
    } else {
      GlassMessage.error(data.message || "执行失败");
    }
  } catch (e: any) {
    GlassMessage.error("执行失败：" + (e?.message || e));
  } finally {
    item.running = false;
  }
}

onMounted(loadList);
</script>

<style scoped>
.printer-fix {
  padding: 4px 2px;
}

/* 说明条 */
.hint-bar {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 14px;
  background: rgba(227, 115, 24, 0.06);
  border-radius: 10px;
  font-size: 12px;
  color: #b3620f;
  line-height: 1.5;
  margin-bottom: 14px;
}
.hint-bar svg {
  flex-shrink: 0;
  margin-top: 1px;
}
.hint-bar b {
  font-weight: 600;
}

/* 加载 / 错误 */
.loading-wrap,
.error-wrap,
.empty-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  padding: 50px 0;
  color: #999;
  font-size: 13px;
}
.error-wrap {
  color: #e04848;
}

.reload-btn {
  border: none;
  background: rgba(227, 115, 24, 0.12);
  color: #b3620f;
  font-size: 12px;
  padding: 6px 16px;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.18s;
}
.reload-btn:hover {
  background: rgba(227, 115, 24, 0.2);
}

.spinner {
  width: 24px;
  height: 24px;
  border: 2.5px solid rgba(227, 115, 24, 0.2);
  border-top-color: #e37318;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}

/* 分组 */
.group-block {
  margin-bottom: 18px;
}
.group-title {
  font-size: 15px;
  font-weight: 600;
  color: #444;
  margin-bottom: 10px;
  padding-left: 4px;
  border-left: 3px solid #e37318;
  padding-left: 8px;
}

/* 卡片网格 */
.item-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
  gap: 10px;
}

.fix-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 14px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  cursor: pointer;
  transition: all 0.2s;
}
.fix-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.1);
}
.fix-item.running {
  opacity: 0.7;
  cursor: wait;
}

.fix-icon {
  flex-shrink: 0;
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  color: #fff;
  background: linear-gradient(135deg, #f0a35e, #e37318);
}
.fix-icon.ext-reg {
  background: linear-gradient(135deg, #f0888a, #d9534f);
}
.fix-icon.ext-msu {
  background: linear-gradient(135deg, #6fb1fc, #3b82f6);
}
.fix-icon.ext-bat {
  background: linear-gradient(135deg, #5cd6a9, #2bb673);
}

.fix-meta {
  flex: 1;
  min-width: 0;
}
.fix-name {
  font-size: 13.5px;
  font-weight: 600;
  color: #1d1d1f;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fix-sub {
  font-size: 11.5px;
  color: #999;
  margin-top: 2px;
}

.fix-action {
  flex-shrink: 0;
}
.run-tag,
.running-tag {
  display: inline-block;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
}
.run-tag {
  background: rgba(227, 115, 24, 0.14);
  color: #e37318;
}
.running-tag {
  background: rgba(120, 120, 128, 0.12);
  color: #888;
}
</style>
