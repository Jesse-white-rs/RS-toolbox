<template>
  <div class="translate-ios">
    <div class="ambient ambient-a" aria-hidden="true" />
    <div class="ambient ambient-b" aria-hidden="true" />

    <!-- 语言选择栏 -->
    <div class="lang-bar glass-surface">
      <div class="lang-field">
        <span class="lang-caption">源语言</span>
        <div class="lang-picker">
          <button
            ref="sourceTriggerRef"
            type="button"
            class="lang-trigger"
            :class="{ open: openDropdown === 'source' }"
            @click.stop="toggleDropdown('source')"
          >
            <span class="lang-badge" :data-code="sourceLang">{{
              langMeta(sourceLang).short
            }}</span>
            <span class="lang-trigger-text">
              <span class="lang-trigger-label">{{
                langMeta(sourceLang).label
              }}</span>
              <span class="lang-trigger-native">{{
                langMeta(sourceLang).native
              }}</span>
            </span>
            <svg
              class="trigger-chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
            >
              <path
                d="M6 9l6 6 6-6"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      <button
        type="button"
        class="swap-btn"
        title="交换语言"
        :disabled="translating || sourceLang === 'auto'"
        @click="swapLanguages"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
        >
          <path
            d="M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>

      <div class="lang-field">
        <span class="lang-caption">目标语言</span>
        <div class="lang-picker">
          <button
            ref="targetTriggerRef"
            type="button"
            class="lang-trigger"
            :class="{ open: openDropdown === 'target' }"
            @click.stop="toggleDropdown('target')"
          >
            <span class="lang-badge" :data-code="targetLang">{{
              langMeta(targetLang).short
            }}</span>
            <span class="lang-trigger-text">
              <span class="lang-trigger-label">{{
                langMeta(targetLang).label
              }}</span>
              <span class="lang-trigger-native">{{
                langMeta(targetLang).native
              }}</span>
            </span>
            <svg
              class="trigger-chevron"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
            >
              <path
                d="M6 9l6 6 6-6"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>

    <!-- 下拉列表（Teleport 避免被裁剪） -->
    <Teleport to="body">
      <Transition name="menu-fade">
        <div
          v-if="openDropdown"
          class="lang-menu lang-menu--fixed"
          :style="menuStyle"
          @click.stop
        >
          <div class="menu-header">
            {{ openDropdown === "source" ? "选择源语言" : "选择目标语言" }}
          </div>
          <div class="menu-search">
            <input
              v-model="menuFilter"
              type="text"
              class="menu-search-input"
              placeholder="搜索语言…"
            />
          </div>
          <ul class="menu-list">
            <li
              v-for="lang in filteredMenuLangs"
              :key="openDropdown + '-' + lang.code"
            >
              <button
                type="button"
                class="lang-option"
                :class="{ selected: currentPickerLang === lang.code }"
                @click="pickLang(openDropdown, lang.code)"
              >
                <span class="option-badge" :data-code="lang.code">{{
                  lang.short
                }}</span>
                <span class="option-body">
                  <span class="option-label">{{ lang.label }}</span>
                  <span class="option-native">{{ lang.native }}</span>
                </span>
                <span class="option-code">{{ lang.code.toUpperCase() }}</span>
                <svg
                  v-if="currentPickerLang === lang.code"
                  class="option-check"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2.5"
                >
                  <path
                    d="M5 13l4 4L19 7"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </button>
            </li>
            <li v-if="filteredMenuLangs.length === 0" class="menu-empty">
              未找到匹配语言
            </li>
          </ul>
        </div>
      </Transition>
    </Teleport>

    <!-- 翻译 API 选择 -->
    <div class="quick-pills glass-surface">
      <span class="pills-label">翻译接口</span>
      <div class="pills-scroll">
        <button
          v-for="p in PROVIDERS"
          :key="p.value"
          type="button"
          class="pill"
          :class="{ active: apiProvider === p.value }"
          :title="p.tip"
          @click="setProvider(p.value)"
        >
          {{ p.label }}
        </button>
      </div>
    </div>

    <!-- 快捷：中文互译 -->
    <div class="quick-pills glass-surface">
      <span class="pills-label">中文互译</span>
      <div class="pills-scroll">
        <button
          v-for="lang in QUICK_LANGS"
          :key="lang.code"
          type="button"
          class="pill"
          :class="{ active: isQuickActive(lang.code) }"
          @click="setQuickPair(lang.code)"
        >
          {{ lang.short }}
        </button>
      </div>
    </div>

    <!-- 双栏翻译区 -->
    <div class="translate-main">
      <div class="glass-panel input-panel" :class="{ focused: inputFocused }">
        <div class="panel-shine" aria-hidden="true" />
        <div class="panel-edge" aria-hidden="true" />
        <label class="panel-label">输入</label>
        <textarea
          v-model="translateInput"
          class="panel-textarea"
          :dir="textDir(sourceLang)"
          autocomplete="off"
          placeholder="请键入要翻译的文字…"
          @focus="inputFocused = true"
          @blur="inputFocused = false"
          @input="handleTranslateInput"
        />
        <div class="panel-footer">
          <span class="char-count">{{ translateInput.length }} 字</span>
          <button
            v-if="translateInput"
            type="button"
            class="mini-btn"
            title="清空"
            @click="clearInput"
          >
            清空
          </button>
        </div>
      </div>

      <div class="glass-panel output-panel" :class="{ loading: translating }">
        <div class="panel-shine" aria-hidden="true" />
        <div class="panel-edge" aria-hidden="true" />
        <label class="panel-label">译文</label>
        <textarea
          v-model="translateOutput"
          class="panel-textarea output"
          :dir="textDir(targetLang)"
          readonly
          placeholder="翻译结果将显示在这里"
        />
        <div class="panel-footer">
          <span
            v-if="provider || detectedLang"
            class="provider-tag"
          >
            <template v-if="detectedLang && sourceLang === 'auto'">
              检测：{{ langMeta(detectedLang).label }}
            </template>
            <template v-if="provider && provider !== 'none'">
              · {{ provider }}
            </template>
          </span>
          <button
            v-if="translateOutput.trim()"
            type="button"
            class="mini-btn copy"
            title="复制译文"
            @click="copyTranslation"
          >
            复制
          </button>
        </div>
        <div v-if="translating" class="translating-badge">
          <span class="pulse-dot" />
          翻译中
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, computed, onMounted, onUnmounted, nextTick } from "vue";
import axios from "axios";
import glassMessage from "../../../../components/GlassMessage/glassMessage";

const API_BASE = "http://127.0.0.1:1494";

type LangItem = {
  code: string;
  label: string;
  short: string;
  native: string;
  auto?: boolean;
};

/** 支持的语言（前端简码，后端会归一化 zh→zh-CN 等） */
const LANGUAGES: LangItem[] = [
  { code: "auto", label: "自动检测", short: "自动", native: "Auto Detect", auto: true },
  { code: "zh", label: "中文", short: "中", native: "中文" },
  { code: "en", label: "英语", short: "英", native: "English" },
  { code: "ja", label: "日语", short: "日", native: "日本語" },
  { code: "ko", label: "韩语", short: "韩", native: "한국어" },
  { code: "fr", label: "法语", short: "法", native: "Français" },
  { code: "de", label: "德语", short: "德", native: "Deutsch" },
  { code: "es", label: "西班牙语", short: "西", native: "Español" },
  { code: "ru", label: "俄语", short: "俄", native: "Русский" },
  { code: "ar", label: "阿拉伯语", short: "阿", native: "العربية" },
  { code: "pt", label: "葡萄牙语", short: "葡", native: "Português" },
  { code: "it", label: "意大利语", short: "意", native: "Italiano" },
  { code: "vi", label: "越南语", short: "越", native: "Tiếng Việt" },
  { code: "th", label: "泰语", short: "泰", native: "ไทย" },
  { code: "id", label: "印尼语", short: "印尼", native: "Bahasa Indonesia" },
  { code: "ms", label: "马来语", short: "马来", native: "Bahasa Melayu" },
  { code: "tr", label: "土耳其语", short: "土", native: "Türkçe" },
  { code: "nl", label: "荷兰语", short: "荷", native: "Nederlands" },
  { code: "pl", label: "波兰语", short: "波", native: "Polski" },
  { code: "uk", label: "乌克兰语", short: "乌", native: "Українська" },
  { code: "hi", label: "印地语", short: "印", native: "हिन्दी" },
];

const TARGET_LANGS = LANGUAGES.filter((l) => !l.auto);

function langMeta(code: string): LangItem {
  return (
    LANGUAGES.find((l) => l.code === code) ?? {
      code,
      label: code,
      short: code,
      native: code,
    }
  );
}

const openDropdown = ref<"source" | "target" | null>(null);
const sourceTriggerRef = ref<HTMLButtonElement | null>(null);
const targetTriggerRef = ref<HTMLButtonElement | null>(null);
const menuStyle = ref<Record<string, string>>({});
const menuFilter = ref("");

const filteredMenuLangs = computed(() => {
  const kw = menuFilter.value.trim().toLowerCase();
  const list = openDropdown.value === "target" ? TARGET_LANGS : LANGUAGES;
  if (!kw) return list;
  return list.filter(
    (l) =>
      l.label.toLowerCase().includes(kw) ||
      l.native.toLowerCase().includes(kw) ||
      l.code.toLowerCase().includes(kw)
  );
});

const currentPickerLang = computed(() =>
  openDropdown.value === "source" ? sourceLang.value : targetLang.value
);

async function updateMenuPosition(which: "source" | "target") {
  await nextTick();
  const el =
    which === "source" ? sourceTriggerRef.value : targetTriggerRef.value;
  if (!el) return;
  const rect = el.getBoundingClientRect();
  menuStyle.value = {
    top: `${rect.bottom + 8}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`,
  };
}

async function toggleDropdown(which: "source" | "target") {
  if (openDropdown.value === which) {
    closeDropdown();
    return;
  }
  menuFilter.value = "";
  openDropdown.value = which;
  await updateMenuPosition(which);
}

function closeDropdown() {
  openDropdown.value = null;
}

function pickLang(which: "source" | "target", code: string) {
  if (which === "source") sourceLang.value = code;
  else targetLang.value = code;
  closeDropdown();
  onDirectionChange();
}

function onDocumentClick(e: MouseEvent) {
  const el = e.target as HTMLElement;
  if (!el.closest(".lang-picker") && !el.closest(".lang-menu")) closeDropdown();
}

function onWindowChange() {
  if (openDropdown.value) updateMenuPosition(openDropdown.value);
}

onMounted(() => {
  document.addEventListener("click", onDocumentClick);
  window.addEventListener("resize", onWindowChange);
  window.addEventListener("scroll", onWindowChange, true);
});
onUnmounted(() => {
  document.removeEventListener("click", onDocumentClick);
  window.removeEventListener("resize", onWindowChange);
  window.removeEventListener("scroll", onWindowChange, true);
});

/** 中文互译快捷语言（不含中文本身） */
const QUICK_LANGS = TARGET_LANGS.filter((l) => l.code !== "zh");

/** 翻译 API 源 */
type ProviderValue = "auto" | "local" | "mymemory" | "libre";
const PROVIDERS: { value: ProviderValue; label: string; tip: string }[] = [
  { value: "auto", label: "自动", tip: "MyMemory 优先，失败自动回退公共 LibreTranslate" },
  { value: "local", label: "内网自建", tip: "局域网自建 LibreTranslate（192.168.24.6:5001）" },
  { value: "mymemory", label: "MyMemory", tip: "免费公网 API，匿名约 5000 词/日" },
  { value: "libre", label: "公共Libre", tip: "LibreTranslate 公共实例，可用性视网络而定" },
];
const PROVIDER_KEY = "translate.apiProvider";
const apiProvider = ref<ProviderValue>(
  (localStorage.getItem(PROVIDER_KEY) as ProviderValue) || "auto"
);

function setProvider(p: ProviderValue) {
  if (apiProvider.value === p) return;
  apiProvider.value = p;
  localStorage.setItem(PROVIDER_KEY, p);
  if (translateInput.value.trim()) translateText();
}

const sourceLang = ref("auto");
const targetLang = ref("zh");
const translateInput = ref("");
const translateOutput = ref("");
const translating = ref(false);
const inputFocused = ref(false);
const provider = ref("");
const detectedLang = ref("");

let translateTimeout: ReturnType<typeof setTimeout> | null = null;

function textDir(code: string) {
  return code === "ar" ? "rtl" : "ltr";
}

function isQuickActive(code: string) {
  return (
    (sourceLang.value === "zh" && targetLang.value === code) ||
    (targetLang.value === "zh" && sourceLang.value === code)
  );
}

function setQuickPair(code: string) {
  closeDropdown();
  if (sourceLang.value === "zh" && targetLang.value === code) {
    sourceLang.value = code;
    targetLang.value = "zh";
  } else {
    sourceLang.value = "zh";
    targetLang.value = code;
  }
  onDirectionChange();
}

function swapLanguages() {
  closeDropdown();
  if (sourceLang.value === "auto") return;
  const s = sourceLang.value;
  sourceLang.value = targetLang.value;
  targetLang.value = s;
  const inText = translateInput.value;
  const outText = translateOutput.value;
  if (outText && !inText) {
    translateInput.value = outText;
    translateOutput.value = "";
  }
  provider.value = "";
  detectedLang.value = "";
  onDirectionChange();
}

function onDirectionChange() {
  if (translateInput.value.trim()) translateText();
}

function handleTranslateInput() {
  if (translateTimeout) clearTimeout(translateTimeout);
  translateTimeout = setTimeout(() => translateText(), 350);
}

function clearInput() {
  translateInput.value = "";
  translateOutput.value = "";
  provider.value = "";
  detectedLang.value = "";
}

async function copyTranslation() {
  const text = translateOutput.value.trim();
  if (!text) {
    glassMessage.warning("暂无译文可复制");
    return;
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    glassMessage.success("已复制译文");
  } catch {
    glassMessage.error("复制失败，请手动选择文本复制");
  }
}

async function translateText() {
  const text = translateInput.value.trim();
  if (!text) {
    translateOutput.value = "";
    provider.value = "";
    detectedLang.value = "";
    return;
  }
  if (sourceLang.value !== "auto" && sourceLang.value === targetLang.value) {
    translateOutput.value = text;
    provider.value = "none";
    return;
  }

  translating.value = true;
  try {
    const resp = await axios.post(`${API_BASE}/api/translate`, {
      q: text,
      source: sourceLang.value,
      target: targetLang.value,
      provider: apiProvider.value,
    });
    const data = resp.data;
    if (data && data.success) {
      translateOutput.value = data.data?.translatedText ?? "";
      provider.value = data.data?.provider ?? "";
      detectedLang.value = data.data?.detectedLang ?? "";
    } else {
      translateOutput.value = "";
      glassMessage.error(data?.message || "翻译失败，请重试");
    }
  } catch (e: any) {
    console.error("翻译出错:", e);
    translateOutput.value = "";
    const msg =
      e?.response?.data?.message ||
      (e?.message && e.message.includes("timeout")
        ? "翻译超时，请重试"
        : "翻译服务不可用，请检查网络");
    glassMessage.error(msg);
  } finally {
    translating.value = false;
  }
}

watch([sourceLang, targetLang], () => {
  if (
    sourceLang.value !== "auto" &&
    sourceLang.value === targetLang.value
  ) {
    const fallback = TARGET_LANGS.find((l) => l.code !== sourceLang.value);
    if (fallback) targetLang.value = fallback.code;
  }
});

defineExpose({ clearInput });
</script>

<style scoped>
.translate-ios {
  --ios-radius: 22px;
  --ios-surface: rgba(255, 255, 255, 0.52);
  --ios-border: rgba(255, 255, 255, 0.72);
  --ios-shadow: 0 1px 0 rgba(255, 255, 255, 0.9) inset,
    0 -1px 0 rgba(0, 0, 0, 0.04) inset, 0 8px 32px rgba(0, 0, 0, 0.08),
    0 2px 8px rgba(0, 0, 0, 0.04);
  --ios-glow: 0 0 40px rgba(120, 180, 255, 0.22);
  --accent: #007aff;
  --text: #1c1c1e;
  --text-muted: rgba(60, 60, 67, 0.65);

  position: relative;
  width: 100%;
  height: 100%;
  padding: 14px 2px 22px;
  font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI",
    system-ui, sans-serif;
  color: var(--text);
  isolation: isolate;
}

.glass-surface {
  position: relative;
  background: var(--ios-surface);
  backdrop-filter: blur(28px) saturate(1.85);
  -webkit-backdrop-filter: blur(28px) saturate(1.85);
  border: 1px solid var(--ios-border);
  border-radius: var(--ios-radius);
  box-shadow: var(--ios-shadow);
  overflow: hidden;
}
.glass-surface::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(
    165deg,
    rgba(255, 255, 255, 0.55) 0%,
    rgba(255, 255, 255, 0.08) 42%,
    transparent 70%
  );
  pointer-events: none;
}

/* 语言栏 */
.lang-bar {
  display: flex;
  align-items: flex-end;
  gap: 12px;
  padding: 14px 16px;
  margin-bottom: 12px;
  overflow: visible;
  z-index: 20;
}

.lang-field {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lang-caption {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--text-muted);
  padding-left: 4px;
}

.lang-picker {
  position: relative;
}

.lang-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  text-align: left;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.82),
    rgba(245, 245, 247, 0.95)
  );
  border: 1px solid rgba(255, 255, 255, 0.95);
  border-radius: 14px;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 1) inset,
    0 2px 8px rgba(0, 0, 0, 0.06);
  cursor: pointer;
  transition: box-shadow 0.2s, border-color 0.2s, transform 0.15s;
}
.lang-trigger:hover {
  box-shadow: 0 1px 0 rgba(255, 255, 255, 1) inset,
    0 4px 14px rgba(0, 122, 255, 0.14);
}
.lang-trigger.open {
  border-color: rgba(0, 122, 255, 0.45);
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.2),
    0 1px 0 rgba(255, 255, 255, 1) inset, 0 6px 20px rgba(0, 122, 255, 0.15);
}

.lang-badge,
.option-badge {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  font-weight: 700;
  color: #fff;
  border-radius: 10px;
  background: linear-gradient(145deg, #5ac8fa, #007aff);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.45) inset,
    0 2px 6px rgba(0, 122, 255, 0.35);
}
.lang-badge[data-code="auto"],
.option-badge[data-code="auto"] {
  background: linear-gradient(145deg, #b0b0b8, #8a8a92);
}
.lang-badge[data-code="zh"],
.option-badge[data-code="zh"] {
  background: linear-gradient(145deg, #ff6b6b, #e53935);
  box-shadow: 0 2px 6px rgba(229, 57, 53, 0.35);
}
.lang-badge[data-code="en"],
.option-badge[data-code="en"] {
  background: linear-gradient(145deg, #64b5f6, #1976d2);
}
.lang-badge[data-code="ja"],
.option-badge[data-code="ja"] {
  background: linear-gradient(145deg, #f48fb1, #c2185b);
}
.lang-badge[data-code="ko"],
.option-badge[data-code="ko"] {
  background: linear-gradient(145deg, #b39ddb, #5e35b1);
}
.lang-badge[data-code="ar"],
.option-badge[data-code="ar"] {
  background: linear-gradient(145deg, #81c784, #388e3c);
}
.lang-badge[data-code="fr"],
.option-badge[data-code="fr"] {
  background: linear-gradient(145deg, #7986cb, #303f9f);
}
.lang-badge[data-code="de"],
.option-badge[data-code="de"] {
  background: linear-gradient(145deg, #ffb74d, #f57c00);
}
.lang-badge[data-code="es"],
.option-badge[data-code="es"] {
  background: linear-gradient(145deg, #ff8a65, #d84315);
}
.lang-badge[data-code="ru"],
.option-badge[data-code="ru"] {
  background: linear-gradient(145deg, #90a4ae, #455a64);
}

.lang-trigger-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.lang-trigger-label {
  font-size: 15px;
  font-weight: 600;
  color: var(--text);
  line-height: 1.2;
}
.lang-trigger-native {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.trigger-chevron {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  color: var(--text-muted);
  transition: transform 0.25s cubic-bezier(0.34, 1.4, 0.64, 1);
}
.lang-trigger.open .trigger-chevron {
  transform: rotate(180deg);
  color: var(--accent);
}

/* 下拉列表 */
.lang-menu {
  z-index: 1100;
  padding: 6px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(40px) saturate(2);
  -webkit-backdrop-filter: blur(40px) saturate(2);
  border: 1px solid rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  box-shadow: 0 1px 0 rgba(255, 255, 255, 1) inset,
    0 12px 40px rgba(0, 0, 0, 0.14), 0 4px 12px rgba(0, 122, 255, 0.1);
  overflow: hidden;
}
.lang-menu--fixed {
  position: fixed;
}
.lang-menu::before {
  content: "";
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 50%;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.6), transparent);
  pointer-events: none;
  border-radius: 16px 16px 0 0;
}

.menu-header {
  position: relative;
  z-index: 1;
  padding: 8px 12px 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--text-muted);
}

.menu-search {
  position: relative;
  z-index: 1;
  padding: 0 8px 6px;
}
.menu-search-input {
  width: 100%;
  padding: 8px 10px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.9);
  font-size: 13px;
  outline: none;
}
.menu-search-input:focus {
  border-color: rgba(0, 122, 255, 0.45);
}

.menu-list {
  position: relative;
  z-index: 1;
  list-style: none;
  margin: 0;
  padding: 0 2px 4px;
  max-height: 280px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 122, 255, 0.35) transparent;
}
.menu-list::-webkit-scrollbar {
  width: 5px;
}
.menu-list::-webkit-scrollbar-thumb {
  background: rgba(0, 122, 255, 0.35);
  border-radius: 3px;
}
.menu-empty {
  padding: 14px 10px;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
}

.lang-option {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  margin-bottom: 2px;
  border: none;
  border-radius: 12px;
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s, transform 0.12s;
}
.lang-option:hover {
  background: rgba(0, 122, 255, 0.08);
}
.lang-option:active {
  transform: scale(0.985);
}
.lang-option.selected {
  background: linear-gradient(
    90deg,
    rgba(0, 122, 255, 0.14),
    rgba(0, 122, 255, 0.06)
  );
  box-shadow: inset 0 0 0 1px rgba(0, 122, 255, 0.2);
}

.option-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}
.option-label {
  font-size: 14px;
  font-weight: 600;
  color: var(--text);
  line-height: 1.25;
}
.option-native {
  font-size: 11px;
  color: var(--text-muted);
  line-height: 1.2;
}

.option-code {
  flex-shrink: 0;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: rgba(60, 60, 67, 0.45);
  padding: 3px 6px;
  background: rgba(0, 0, 0, 0.04);
  border-radius: 6px;
}

.option-check {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  color: var(--accent);
}

.menu-fade-enter-active,
.menu-fade-leave-active {
  transition: opacity 0.2s ease,
    transform 0.22s cubic-bezier(0.34, 1.2, 0.64, 1);
}
.menu-fade-enter-from,
.menu-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.97);
}

.swap-btn {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  margin-bottom: 2px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  color: var(--accent);
  background: linear-gradient(145deg, #fff 0%, #e8e8ed 100%);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 1) inset,
    0 4px 14px rgba(0, 122, 255, 0.2), 0 2px 4px rgba(0, 0, 0, 0.08);
  cursor: pointer;
  transition: transform 0.2s cubic-bezier(0.34, 1.4, 0.64, 1), box-shadow 0.2s;
}
.swap-btn svg {
  width: 22px;
  height: 22px;
}
.swap-btn:hover:not(:disabled) {
  transform: scale(1.06);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 1) inset,
    0 6px 20px rgba(0, 122, 255, 0.28);
}
.swap-btn:active:not(:disabled) {
  transform: scale(0.94);
}
.swap-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

/* 快捷 pill */
.quick-pills {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  margin-bottom: 14px;
}
.pills-label {
  flex-shrink: 0;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  padding: 0 4px;
}
.pills-scroll {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  max-height: 72px;
  overflow-y: auto;
  scrollbar-width: thin;
}
.pill {
  padding: 6px 12px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text);
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.85);
  border-radius: 20px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
  cursor: pointer;
  transition: all 0.2s;
}
.pill:hover {
  background: rgba(255, 255, 255, 0.85);
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.15);
}
.pill.active {
  color: #fff;
  background: linear-gradient(145deg, #3b9eff, #007aff);
  border-color: rgba(255, 255, 255, 0.4);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.35) inset,
    0 4px 12px rgba(0, 122, 255, 0.35);
}

/* 双栏主体 */
.translate-main {
  display: flex;
  gap: 16px;
  align-items: stretch;
}

.glass-panel {
  position: relative;
  flex: 1;
  width: auto;
  height: 42vh;
  padding: 12px 14px 14px;
  background: var(--ios-surface);
  backdrop-filter: blur(32px) saturate(1.9);
  -webkit-backdrop-filter: blur(32px) saturate(1.9);
  border: 1px solid var(--ios-border);
  border-radius: var(--ios-radius);
  box-shadow: var(--ios-shadow);
  transition: box-shadow 0.3s, border-color 0.3s;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}
.glass-panel.focused {
  border-color: rgba(0, 122, 255, 0.45);
  box-shadow: var(--ios-shadow), var(--ios-glow),
    0 0 0 1px rgba(0, 122, 255, 0.12);
}
.glass-panel.loading {
  border-color: rgba(0, 122, 255, 0.25);
}

.panel-shine {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 45%;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.5) 0%,
    rgba(255, 255, 255, 0.06) 100%
  );
  border-radius: var(--ios-radius) var(--ios-radius) 0 0;
  pointer-events: none;
}
.panel-edge {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.65);
  pointer-events: none;
}

.panel-label {
  position: relative;
  z-index: 1;
  display: block;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--text-muted);
  margin-bottom: 8px;
  padding-left: 2px;
}

.panel-textarea {
  position: relative;
  z-index: 1;
  flex: 1;
  width: 100%;
  resize: none;
  padding: 4px 2px;
  font-size: 15px;
  line-height: 1.55;
  color: var(--text);
  background: transparent;
  border: none;
  outline: none;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 122, 255, 0.35) transparent;
}
.panel-textarea::placeholder {
  color: rgba(60, 60, 67, 0.4);
}
.panel-textarea.output {
  color: rgba(28, 28, 30, 0.92);
}
.panel-textarea::-webkit-scrollbar {
  width: 6px;
}
.panel-textarea::-webkit-scrollbar-thumb {
  background: rgba(0, 122, 255, 0.35);
  border-radius: 3px;
}

.panel-footer {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 6px;
  gap: 8px;
}
.char-count {
  font-size: 12px;
  color: var(--text-muted);
}
.provider-tag {
  font-size: 12px;
  font-weight: 600;
  color: var(--accent);
  background: rgba(0, 122, 255, 0.08);
  padding: 3px 8px;
  border-radius: 20px;
}
.mini-btn {
  flex-shrink: 0;
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
  background: rgba(255, 255, 255, 0.7);
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 20px;
  cursor: pointer;
  transition: all 0.15s;
}
.mini-btn:hover {
  color: var(--accent);
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.15);
}
.mini-btn.copy {
  color: #fff;
  background: linear-gradient(145deg, #5ac8fa, #007aff);
  border: none;
}

.translating-badge {
  position: absolute;
  bottom: 12px;
  right: 12px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  font-size: 12px;
  font-weight: 600;
  color: var(--accent);
  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(12px);
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 2px 10px rgba(0, 122, 255, 0.15);
}
.pulse-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--accent);
  animation: pulse 1s ease-in-out infinite;
}
@keyframes pulse {
  0%,
  100% {
    opacity: 0.4;
    transform: scale(0.85);
  }
  50% {
    opacity: 1;
    transform: scale(1.15);
  }
}

@media (max-width: 640px) {
  .translate-ios {
    min-width: unset;
    width: 100%;
  }
  .translate-main {
    flex-direction: column;
  }
  .glass-panel {
    min-height: 200px;
    height: auto;
  }
  .panel-textarea {
    height: 180px;
  }
}
</style>
