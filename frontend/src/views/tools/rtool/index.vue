<template>
  <Rpage>
    <template #content>
      <!-- 加载动画 -->
      <div v-if="loading" class="loading-container">
        <iosLoading />
      </div>

      <!-- 工具列表 -->
      <div v-else class="tool-list">
        <!-- 搜索入口 -->
        <div class="search-area">
          <!-- 圆形搜索按钮 -->
          <Transition name="btn-fade">
            <button
              v-if="!showSearch"
              class="search-trigger-btn"
              @click="openSearch"
            >
              <SvgIcon name="search" />
            </button>
          </Transition>

          <!-- 展开的搜索条 -->
          <Transition name="search-expand">
            <div v-if="showSearch" class="search-bar">
              <div class="search-input-wrap">
                <SvgIcon name="search" class="search-icon" />
                <input
                  ref="searchInputRef"
                  v-model="searchKeyword"
                  type="text"
                  class="search-input"
                  placeholder="搜索工具名称..."
                  @input="onSearchInput"
                  @blur="onSearchBlur"
                />
                <button class="search-close-btn" @click="closeSearch">
                  <SvgIcon name="close" />
                </button>
              </div>
            </div>
          </Transition>
        </div>

        <!-- 分类标题 + 工具数量 -->
        <div class="cat-header">
          <span class="cat-title">{{ currentCatLabel }}</span>
          <span class="cat-count">{{ filteredTools.length }} 个工具</span>
        </div>

        <!-- 搜索结果提示 -->
        <div
          v-if="searchKeyword && filteredTools.length === 0"
          class="search-empty"
        >
          <SvgIcon name="search" size="28px" style="color: #ccc" />
          <p>未找到匹配的工具</p>
        </div>

        <TransitionGroup name="tool-item" appear>
          <div
            v-for="tool in filteredTools"
            :key="tool.id"
            class="tool-item"
            @click="handleToolClick(tool)"
          >
            <Ritem :icon="tool.icon" :title="tool.name" :btn-visible="false" />
            <button
              class="fav-btn"
              :class="{ active: isFav(tool.id) }"
              :title="isFav(tool.id) ? '取消收藏' : '收藏'"
              @click.stop="toggleFav(tool.id)"
            >
              ★
            </button>
          </div>
        </TransitionGroup>

        <div
          v-if="selectedCategory === 'favorites' && filteredTools.length === 0"
          class="fav-empty"
        >
          <SvgIcon name="star" size="28px" style="color: #ccc" />
          <p>还没有收藏的工具</p>
          <p class="fav-tip">
            点击工具卡片右上角的 ★ 即可收藏，收藏后将显示在这里
          </p>
        </div>
      </div>

      <div style="height: 100px"></div>

      <!-- 底部固定切换栏 -->
      <div class="toggle-container">
        <ToggleBar
          v-model="selectedCategory"
          :items="categoryItems"
          @change="onCategoryChange"
        />
      </div>
    </template>
  </Rpage>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, onMounted, watch } from "vue";
import { useRouter } from "vue-router";
import Ritem from "../../../components/item/index.vue";
import Rpage from "../../../components/newPage/index.vue";
import iosLoading from "../../../components/loading/index.vue";
import ToggleBar from "../../../components/toggleBar.vue";
import SvgIcon from "../../../components/SvgIcon.vue";

const router = useRouter();
const loading = ref(false);
const selectedCategory = ref("favorites");
const searchKeyword = ref("");
const showSearch = ref(false);
const searchInputRef = ref<HTMLInputElement | null>(null);

const openSearch = () => {
  showSearch.value = true;
  nextTick(() => {
    searchInputRef.value?.focus();
  });
};

const closeSearch = () => {
  showSearch.value = false;
  searchKeyword.value = "";
};

const onSearchBlur = () => {
  // 输入框失焦时，如果没有输入内容就收起搜索条
  if (!searchKeyword.value.trim()) {
    showSearch.value = false;
  }
};

const onSearchInput = () => {
  // 搜索在当前分类（含收藏）范围内过滤，无需切换分类
};

// ============ 工具收藏 ============
const FAV_KEY = "rtoolFavorites";
const favIds = ref<string[]>([]);

function loadFav() {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr))
        favIds.value = arr.filter((x) => typeof x === "string");
    }
  } catch {
    favIds.value = [];
  }
}
function saveFav() {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(favIds.value));
  } catch {
    /* 忽略 */
  }
}
function isFav(id: string) {
  return favIds.value.includes(id);
}
function toggleFav(id: string) {
  if (isFav(id)) favIds.value = favIds.value.filter((x) => x !== id);
  else favIds.value = [...favIds.value, id];
  saveFav();
}

const CAT_KEY = "rtoolSelectedCategory";
const categoryItems = [
  { label: "收藏", value: "favorites", icon: "star" },
  { label: "开发", value: "开发", icon: "code" },
  { label: "网络", value: "网络", icon: "internet" },
  { label: "翻译", value: "翻译", icon: "translate" },
  { label: "时间", value: "时间", icon: "time" },
  { label: "图像", value: "图像", icon: "palette" },
  { label: "工具", value: "工具", icon: "tools" },
  { label: "生活", value: "生活", icon: "smile" },
  { label: "系统", value: "系统", icon: "computer" },
];

interface Tool {
  id: string;
  name: string;
  icon: string;
  category: string;
  action: string;
}

const tools: Tool[] = [
  {
    id: "email",
    name: "邮箱有效性查询",
    icon: "mail",
    category: "网络",
    action: "email",
  },
  {
    id: "speedtest",
    name: "网络测速",
    icon: "dashboard",
    category: "网络",
    action: "speedtest",
  },
  {
    id: "translate",
    name: "多国语言互译",
    icon: "book-open",
    category: "翻译",
    action: "translate",
  },

  {
    id: "worldclock",
    name: "世界时钟",
    icon: "earth",
    category: "时间",
    action: "worldclock",
  },
  {
    id: "countdown",
    name: "倒计时器",
    icon: "time",
    category: "时间",
    action: "countdown",
  },
  {
    id: "pomodoro",
    name: "番茄钟",
    icon: "time",
    category: "时间",
    action: "pomodoro",
  },
  {
    id: "stopwatch",
    name: "秒表",
    icon: "time",
    category: "时间",
    action: "stopwatch",
  },
  {
    id: "imageconvert",
    name: "图片格式互转",
    icon: "image",
    category: "图像",
    action: "imageconvert",
  },
  {
    id: "imgdownload",
    name: "批量下载图片",
    icon: "download-1",
    category: "图像",
    action: "imgdownload",
  },
  {
    id: "calculator",
    name: "科学计算器",
    icon: "calculator",
    category: "工具",
    action: "calculator",
  },
  {
    id: "decision",
    name: "随机决策助手",
    icon: "system-marked",
    category: "工具",
    action: "decision",
  },
  {
    id: "random",
    name: "随机数生成器",
    icon: "system-marked",
    category: "工具",
    action: "random",
  },
  {
    id: "textstats",
    name: "文本统计",
    icon: "chart-bar",
    category: "工具",
    action: "textstats",
  },
  {
    id: "food",
    name: "今天吃什么",
    icon: "smile",
    category: "生活",
    action: "food",
  },
  {
    id: "tarot",
    name: "塔罗牌占卜",
    icon: "star",
    category: "生活",
    action: "tarot",
  },
  {
    id: "memo",
    name: "备忘录",
    icon: "file-paste",
    category: "工具",
    action: "memo",
  },
  {
    id: "quickcopy",
    name: "快捷复制器",
    icon: "copy",
    category: "工具",
    action: "quickcopy",
  },
  {
    id: "file-explorer",
    name: "文件批量重命名",
    icon: "folder",
    category: "工具",
    action: "file-explorer",
  },
  {
    id: "excelcompress",
    name: "Excel压缩工具",
    icon: "file-excel",
    category: "工具",
    action: "excelcompress",
  },
  {
    id: "pdfcompress",
    name: "PDF压缩工具",
    icon: "file-pdf",
    category: "图像",
    action: "pdfcompress",
  },
  {
    id: "imagetopdf",
    name: "图片批量转PDF",
    icon: "file-pdf",
    category: "图像",
    action: "imagetopdf",
  },
  {
    id: "pdf2img",
    name: "PDF转图片",
    icon: "file-image",
    category: "图像",
    action: "pdf2img",
  },
  {
    id: "pdf-scan",
    name: "PDF转扫描件",
    icon: "file-pdf",
    category: "图像",
    action: "pdf-scan",
  },
  {
    id: "ssh-client",
    name: "SSH终端",
    icon: "terminal",
    category: "网络",
    action: "ssh-client",
  },
  {
    id: "nginx-config",
    name: "Nginx配置助手",
    icon: "server",
    category: "开发",
    action: "nginx-config",
  },
  {
    id: "dockerfile-config",
    name: "Dockerfile配置助手",
    icon: "box",
    category: "开发",
    action: "dockerfile-config",
  },
  {
    id: "imagecompress",
    name: "图片批量压缩",
    icon: "image",
    category: "图像",
    action: "imagecompress",
  },
  {
    id: "fileunlock",
    name: "解除文件占用",
    icon: "file-text",
    category: "工具",
    action: "fileunlock",
  },
  {
    id: "procmanager",
    name: "进程管理器",
    icon: "server",
    category: "工具",
    action: "procmanager",
  },
  {
    id: "photoeditor",
    name: "图片编辑器",
    icon: "palette",
    category: "图像",
    action: "photoeditor",
  },
  {
    id: "clipboard",
    name: "剪切板管理",
    icon: "file-paste",
    category: "工具",
    action: "clipboard",
  },
  {
    id: "screenshot",
    name: "截屏工具",
    icon: "photo",
    category: "工具",
    action: "screenshot",
  },
  {
    id: "mxlookup",
    name: "邮箱MX查询",
    icon: "mail",
    category: "网络",
    action: "mxlookup",
  },
  {
    id: "eml",
    name: "EML邮件查看器",
    icon: "mail",
    category: "工具",
    action: "eml",
  },
  {
    id: "cmdtool",
    name: "CMD命令执行",
    icon: "terminal",
    category: "工具",
    action: "cmdtool",
  },
  {
    id: "weather",
    name: "天气",
    icon: "cloud",
    category: "网络",
    action: "weather",
  },
  // ===== 以下为从 hidePanel 迁移过来的工具 =====
  {
    id: "json",
    name: "JSON格式化器",
    icon: "code",
    category: "开发",
    action: "json",
  },
  {
    id: "api-tester",
    name: "API请求工具",
    icon: "api",
    category: "开发",
    action: "api-tester",
  },
  {
    id: "base64",
    name: "Base64编解码",
    icon: "transform",
    category: "开发",
    action: "base64",
  },
  {
    id: "markdown",
    name: "Markdown编辑器",
    icon: "edit",
    category: "开发",
    action: "markdown",
  },
  {
    id: "url-encode",
    name: "URL编解码",
    icon: "link",
    category: "开发",
    action: "url-encode",
  },
  {
    id: "sql-format",
    name: "SQL格式化器",
    icon: "file-paste",
    category: "开发",
    action: "sql-format",
  },
  {
    id: "unicode",
    name: "Unicode转换器",
    icon: "translate",
    category: "开发",
    action: "unicode",
  },
  {
    id: "uuid",
    name: "UUID生成器",
    icon: "barcode",
    category: "开发",
    action: "uuid",
  },
  {
    id: "hash",
    name: "哈希计算器",
    icon: "secured",
    category: "开发",
    action: "hash",
  },
  {
    id: "uninstall",
    name: "软件卸载",
    icon: "delete",
    category: "系统",
    action: "uninstall",
  },
  {
    id: "tts",
    name: "文字转语音",
    icon: "sound",
    category: "工具",
    action: "tts",
  },
  {
    id: "color",
    name: "颜色渐变器",
    icon: "palette",
    category: "工具",
    action: "color",
  },
  {
    id: "exchange-rate",
    name: "汇率计算器",
    icon: "money",
    category: "工具",
    action: "exchange-rate",
  },
  {
    id: "ip-lookup",
    name: "IP查询",
    icon: "internet",
    category: "网络",
    action: "ip-lookup",
  },
  {
    id: "ping",
    name: "Ping诊断",
    icon: "send",
    category: "网络",
    action: "ping",
  },
  {
    id: "traceroute",
    name: "路由追踪",
    icon: "send",
    category: "网络",
    action: "traceroute",
  },
  {
    id: "lan-scanner",
    name: "局域网扫描",
    icon: "scan",
    category: "网络",
    action: "lan-scanner",
  },
  {
    id: "sql-client",
    name: "数据库管理",
    icon: "database",
    category: "开发",
    action: "sql-client",
  },
  {
    id: "disk-usage",
    name: "磁盘空间分析",
    icon: "hard-drive",
    category: "系统",
    action: "disk-usage",
  },
  {
    id: "printer-fix",
    name: "打印机修复",
    icon: "tools",
    category: "系统",
    action: "printer-fix",
  },
  {
    id: "pc-optimize",
    name: "一键优化",
    icon: "zap",
    category: "系统",
    action: "pc-optimize",
  },
  {
    id: "system-info",
    name: "本机信息",
    icon: "computer",
    category: "系统",
    action: "system-info",
  },
];

const filteredTools = computed(() => {
  const kw = searchKeyword.value.trim().toLowerCase();
  let result = tools;
  if (selectedCategory.value === "favorites") {
    const set = new Set(favIds.value);
    result = result.filter((t) => set.has(t.id));
  } else if (selectedCategory.value) {
    result = result.filter((t) => t.category === selectedCategory.value);
  }
  if (kw) {
    result = result.filter((t) => t.name.toLowerCase().includes(kw));
  }
  return result;
});

// 当前分类显示名称（搜索时显示「搜索结果」）
const currentCatLabel = computed(() => {
  if (searchKeyword.value.trim()) return "搜索结果";
  const item = categoryItems.find((c) => c.value === selectedCategory.value);
  return item ? item.label : "全部";
});

async function handleToolClick(tool: Tool) {
  // await recordButtonClick(`rtool-${tool.action}`);
  switch (tool.action) {
    case "email":
      router.push({ name: "email-validity" });
      break;
    case "speedtest":
      router.push({ name: "hide-panel-speed-test" });
      break;
    case "translate":
      router.push({ name: "translate" });
      break;

    case "worldclock":
      router.push({ name: "global-time" });
      break;
    case "countdown":
      router.push({ name: "hide-panel-countdown" });
      break;
    case "pomodoro":
      router.push({ name: "hide-panel-pomodoro" });
      break;
    case "stopwatch":
      router.push({ name: "hide-panel-stopwatch" });
      break;
    case "imageconvert":
      router.push({ name: "image-convert" });
      break;
    case "imgdownload":
      router.push({ name: "pic-download" });
      break;
    case "calculator":
      router.push({ name: "hide-panel-calculator" });
      break;
    case "decision":
      router.push({ name: "hide-panel-decision" });
      break;
    case "random":
      router.push({ name: "hide-panel-random" });
      break;
    case "textstats":
      router.push({ name: "hide-panel-text-stats" });
      break;
    case "food":
      router.push({ name: "hide-panel-food" });
      break;
    case "tarot":
      router.push({ name: "tarot" });
      break;
    case "memo":
      router.push({ name: "memo" });
      break;
    case "quickcopy":
      router.push({ name: "hide-panel-company-names" });
      break;
    case "file-explorer":
      router.push({ name: "file-explorer" });
      break;
    case "excelcompress":
      router.push({ name: "excel-compress" });
      break;
    case "pdfcompress":
      router.push({ name: "pdf-compress" });
      break;
    case "imagetopdf":
      router.push({ name: "image-to-pdf" });
      break;
    case "pdf2img":
      router.push({ name: "pdf-to-image" });
      break;
    case "pdf-scan":
      router.push({ name: "pdf-to-scan" });
      break;
    case "ssh-client":
      router.push({ name: "ssh-client" });
      break;
    case "nginx-config":
      router.push({ name: "nginx-config" });
      break;
    case "dockerfile-config":
      router.push({ name: "dockerfile-config" });
      break;
    case "imagecompress":
      router.push({ name: "image-compress" });
      break;
    case "fileunlock":
      router.push({ name: "file-unlock" });
      break;
    case "procmanager":
      router.push({ name: "process-manager" });
      break;
    case "photoeditor":
      router.push({ name: "photo-editor" });
      break;
    case "clipboard":
      router.push({ name: "clipboard" });
      break;
    case "screenshot":
      router.push({ name: "screenshot" });
      break;
    case "mxlookup":
      router.push({ name: "mx-lookup" });
      break;
    case "eml":
      router.push({ name: "eml-viewer" });
      break;
    case "cmdtool":
      router.push({ name: "cmd-tool" });
      break;
    case "weather":
      router.push({ name: "weather" });
      break;
    // ===== 以下为从 hidePanel 迁移过来的工具 =====
    case "json":
      router.push({ name: "hide-panel-json" });
      break;
    case "api-tester":
      router.push({ name: "hide-panel-api-tester" });
      break;
    case "base64":
      router.push({ name: "hide-panel-base64" });
      break;
    case "markdown":
      router.push({ name: "hide-panel-markdown" });
      break;
    case "url-encode":
      router.push({ name: "hide-panel-url-encode" });
      break;
    case "sql-format":
      router.push({ name: "hide-panel-sql-format" });
      break;
    case "unicode":
      router.push({ name: "hide-panel-unicode" });
      break;
    case "uuid":
      router.push({ name: "hide-panel-uuid" });
      break;
    case "hash":
      router.push({ name: "hide-panel-hash" });
      break;
    case "uninstall":
      router.push({ name: "hide-panel-uninstall" });
      break;
    case "tts":
      router.push({ name: "hide-panel-tts" });
      break;
    case "color":
      router.push({ name: "hide-panel-color" });
      break;
    case "exchange-rate":
      router.push({ name: "hide-panel-exchange-rate" });
      break;
    case "ip-lookup":
      router.push({ name: "hide-panel-ip-lookup" });
      break;
    case "ping":
      router.push({ name: "hide-panel-ping" });
      break;
    case "traceroute":
      router.push({ name: "hide-panel-traceroute" });
      break;
    case "lan-scanner":
      router.push({ name: "hide-panel-lan-scanner" });
      break;
    case "sql-client":
      router.push({ name: "sql-client" });
      break;
    case "disk-usage":
      router.push({ name: "disk-usage" });
      break;
    case "printer-fix":
      router.push({ name: "printer-fix" });
      break;
    case "pc-optimize":
      router.push({ name: "rtool-pc-optimize" });
      break;
    case "system-info":
      router.push({ name: "rtool-system-info" });
      break;
  }
}

async function onCategoryChange() {
  loading.value = true;
  await nextTick();
  await new Promise((r) => setTimeout(r, 280));
  loading.value = false;
}

onMounted(() => {
  loadFav();
  // 恢复上次选中的分类，使返回后停留在原类别
  try {
    const saved = localStorage.getItem(CAT_KEY);
    if (saved && categoryItems.some((c) => c.value === saved)) {
      selectedCategory.value = saved;
    }
  } catch {
    /* 忽略 */
  }
});

// 切换分类时持久化，供返回时恢复
watch(selectedCategory, (val) => {
  try {
    localStorage.setItem(CAT_KEY, val);
  } catch {
    /* 忽略 */
  }
});
</script>

<style scoped>
.loading-container {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 350px;
}

/* 搜索区域 */
.search-area {
  display: flex;
  justify-content: flex-start;
  padding: 5px 5px 10px 5px;
  min-height: 42px;
  position: sticky;
  top: 0;
  z-index: 999;
}

/* 圆形搜索按钮 */
.search-trigger-btn {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(10px);
  box-shadow:
    0 2px 8px rgba(0, 0, 0, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.7);
  color: #888;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  transition:
    background 0.25s,
    box-shadow 0.25s,
    color 0.25s,
    transform 0.2s;
}

.search-trigger-btn:hover {
  background: rgba(255, 255, 255, 0.9);
  box-shadow:
    0 4px 14px rgba(0, 0, 0, 0.14),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
  color: #555;
}

.search-trigger-btn:active {
  transform: scale(0.92);
}

/* 搜索栏 (展开后) */
.search-bar {
  width: 100%;
}

.search-input-wrap {
  position: relative;
  display: flex;
  align-items: center;
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(12px);
  border-radius: 14px;
  box-shadow:
    0 2px 8px rgba(0, 0, 0, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
  transition: box-shadow 0.25s ease;
}

.search-icon {
  flex-shrink: 0;
  margin-left: 12px;
  color: #999;
  font-size: 16px;
}

.search-input {
  flex: 1;
  padding: 10px 12px;
  border: none;
  outline: none;
  background: transparent;
  font-size: 14px;
  color: #333;
  min-width: 0;
}

.search-input::placeholder {
  color: #bbb;
}

.search-close-btn {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 6px;
  width: 28px;
  height: 28px;
  border: none;
  background: none;
  color: #bbb;
  cursor: pointer;
  border-radius: 50%;
  font-size: 14px;
  transition:
    color 0.15s,
    background 0.15s;
}

.search-close-btn:hover {
  color: #888;
  background: rgba(0, 0, 0, 0.06);
}

.search-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 0;
  color: #ccc;
  font-size: 13px;
}

/* 分类标题 + 工具数量 */
.cat-header {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 2px 6px 8px 6px;
}
.cat-title {
  font-size: 18px;
  font-weight: 600;
  color: #1d1d1f;
}
.cat-count {
  font-size: 12px;
  color: #999;
}

.search-empty p {
  margin-top: 8px;
}

.tool-item {
  cursor: pointer;
  position: relative;
}

/* 收藏星标按钮 */
.fav-btn {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 22px;
  height: 22px;
  border: none;
  background: rgba(0, 0, 0, 0.28);
  color: #fff;
  border-radius: 50%;
  font-size: 13px;
  line-height: 1;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  opacity: 0;
  transition:
    opacity 0.15s,
    background 0.15s,
    color 0.15s,
    transform 0.15s;
  z-index: 2;
}
.tool-item:hover .fav-btn {
  opacity: 1;
}
.fav-btn.active {
  opacity: 1;
  color: #ffb400;
  background: rgba(255, 180, 0, 0.2);
}
.fav-btn:hover {
  transform: scale(1.12);
}

/* 收藏为空提示 */
.fav-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 50px 0;
  color: #ccc;
  font-size: 13px;
  text-align: center;
}
.fav-empty p {
  margin-top: 8px;
}
.fav-tip {
  font-size: 12px;
  color: #bbb;
}

/* 底部固定切换栏 */
.toggle-container {
  position: absolute;
  bottom: 5px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  background: rgba(255, 255, 255, 0);
  backdrop-filter: blur(10px);
  border-radius: 16px;
  box-shadow:
    0 8px 12px rgba(52, 52, 52, 0.12),
    inset 0 1px 0 rgba(255, 255, 255, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.2);
}

/* 工具项过渡动画 */
.tool-item-enter-active,
.tool-item-leave-active {
  transition: all 0.4s ease;
}
.tool-item-enter-from {
  opacity: 0;
  transform: translateY(20px);
}
.tool-item-move {
  transition: transform 0.4s ease;
}

/* 搜索按钮淡入淡出 */
.btn-fade-enter-active,
.btn-fade-leave-active {
  transition:
    opacity 0.2s ease,
    transform 0.2s ease;
}
.btn-fade-enter-from,
.btn-fade-leave-to {
  opacity: 0;
  transform: scale(0.7);
}

/* 搜索条展开收起动画 */
.search-expand-enter-active {
  animation: searchBarIn 0.35s ease;
}
.search-expand-leave-active {
  animation: searchBarOut 0.25s ease;
}
@keyframes searchBarIn {
  0% {
    opacity: 0;
    transform: translateX(-30px) scale(0.9);
  }
  100% {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
}
@keyframes searchBarOut {
  0% {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
  100% {
    opacity: 0;
    transform: translateX(-20px) scale(0.95);
  }
}
</style>
