<template>
  <TwoPage title="URL 编解码">
    <div class="url-tool">
      <!-- 模式选择：iOS 26 风格分段控制器 -->
      <div class="seg-ctrl">
        <div class="seg-track" :style="{ '--idx': modeIndex }">
          <div class="seg-thumb"></div>
          <button
            v-for="m in modes"
            :key="m.value"
            :class="['seg-btn', { active: mode === m.value }]"
            @click="mode = m.value"
          >
            {{ m.label }}
          </button>
        </div>
      </div>

      <!-- 主体：双栏编辑区 -->
      <div class="editor-wrap">
        <!-- 输入区 -->
        <div class="glass-card input-card">
          <div class="card-topbar">
            <span class="card-label">输入</span>
            <div class="topbar-actions">
              <span class="char-count">{{ input.length }} 字符</span>
              <button class="icon-btn" @click="pasteFromClipboard" title="粘贴">
                <svg viewBox="0 0 20 20" fill="none">
                  <rect
                    x="6"
                    y="3"
                    width="9"
                    height="2"
                    rx="1"
                    fill="currentColor"
                  />
                  <rect
                    x="5"
                    y="4"
                    width="11"
                    height="13"
                    rx="2"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                  <rect
                    x="8"
                    y="3"
                    width="5"
                    height="3"
                    rx="1"
                    fill="currentColor"
                    opacity=".7"
                  />
                </svg>
              </button>
              <button
                class="icon-btn"
                @click="input = ''"
                title="清空"
                :disabled="!input"
              >
                <svg viewBox="0 0 20 20" fill="none">
                  <path
                    d="M5 5l10 10M15 5L5 15"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                  />
                </svg>
              </button>
            </div>
          </div>
          <textarea
            v-model="input"
            :placeholder="modePlaceholder"
            class="glass-textarea"
            spellcheck="false"
          ></textarea>
        </div>

        <!-- 中间操作区 -->
        <div class="mid-actions">
          <button
            class="action-pill"
            @click="swapIO"
            :disabled="!result || !!errorMsg"
            title="互换输入输出"
          >
            <svg viewBox="0 0 20 20" fill="none" width="18" height="18">
              <path
                d="M5 8l3-3 3 3M8 5v10"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
              <path
                d="M15 12l-3 3-3-3M12 15V5"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
          </button>
        </div>

        <!-- 输出区 -->
        <div
          class="glass-card output-card"
          :class="{ 'has-error': !!errorMsg }"
        >
          <div class="card-topbar">
            <span class="card-label">{{ errorMsg ? "错误" : "结果" }}</span>
            <div class="topbar-actions">
              <span class="char-count" v-if="result && !errorMsg"
                >{{ result.length }} 字符</span
              >
              <span class="encode-ratio" v-if="result && !errorMsg && input">
                {{ encodeRatio }}
              </span>
              <button
                class="icon-btn copy-btn"
                @click="copyResult"
                :disabled="!result || !!errorMsg"
                title="复制结果"
              >
                <svg viewBox="0 0 20 20" fill="none">
                  <rect
                    x="8"
                    y="2"
                    width="10"
                    height="12"
                    rx="2"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                  <rect
                    x="2"
                    y="6"
                    width="10"
                    height="12"
                    rx="2"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
                <span>{{ copied ? "已复制" : "复制" }}</span>
              </button>
            </div>
          </div>
          <div v-if="errorMsg" class="error-display">
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none">
              <circle
                cx="10"
                cy="10"
                r="8"
                stroke="currentColor"
                stroke-width="1.5"
              />
              <path
                d="M10 6v5"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
              <circle cx="10" cy="14" r="1" fill="currentColor" />
            </svg>
            <span>{{ errorMsg }}</span>
          </div>
          <textarea
            v-else
            readonly
            :value="result"
            placeholder="-- 结果将在此显示 --"
            class="glass-textarea output"
            spellcheck="false"
          ></textarea>
        </div>
      </div>

      <!-- 底部信息栏 -->
      <div class="info-strip" v-if="mode === 'encode' || mode === 'encodeURI'">
        <div class="info-chip">
          <svg viewBox="0 0 16 16" width="12" height="12" fill="none">
            <circle
              cx="8"
              cy="8"
              r="6.5"
              stroke="currentColor"
              stroke-width="1.2"
            />
            <path
              d="M8 5v4"
              stroke="currentColor"
              stroke-width="1.2"
              stroke-linecap="round"
            />
            <circle cx="8" cy="11" r=".7" fill="currentColor" />
          </svg>
          {{
            mode === "encode"
              ? "encodeURIComponent：编码所有非字母数字字符（包括 : / ? # 等）"
              : "encodeURI：保留 : / ? # @ ! $ & ' ( ) * + , ; = 等合法字符"
          }}
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, watch } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

type Mode = "encode" | "decode" | "encodeURI";

const modes = [
  { value: "encode" as Mode, label: "URI编码" },
  { value: "decode" as Mode, label: "URI解码" },
  { value: "encodeURI" as Mode, label: "完整URI" },
];

const mode = ref<Mode>("encode");
const input = ref("");
const copied = ref(false);
const modeIndex = computed(() =>
  modes.findIndex((m) => m.value === mode.value)
);

const modePlaceholder = computed(() => {
  if (mode.value === "decode")
    return "输入 URL 编码字符串，如 %E4%B8%AD%E6%96%87...";
  if (mode.value === "encodeURI")
    return "输入完整 URL，如 https://example.com/搜索?q=你好...";
  return "输入原始文本，如 中文/特殊字符 & 符号...";
});

const result = computed(() => {
  if (!input.value) return "";
  try {
    if (mode.value === "encode") return encodeURIComponent(input.value);
    if (mode.value === "decode") return decodeURIComponent(input.value);
    if (mode.value === "encodeURI") return encodeURI(input.value);
  } catch {
    return "";
  }
  return "";
});

const errorMsg = computed(() => {
  if (!input.value) return "";
  try {
    if (mode.value === "encode") {
      encodeURIComponent(input.value);
      return "";
    }
    if (mode.value === "decode") {
      decodeURIComponent(input.value);
      return "";
    }
    if (mode.value === "encodeURI") {
      encodeURI(input.value);
      return "";
    }
  } catch (e: any) {
    return e.message || "无效输入";
  }
  return "";
});

const encodeRatio = computed(() => {
  if (!input.value || !result.value) return "";
  const ratio = ((result.value.length / input.value.length) * 100).toFixed(0);
  return ratio + "%";
});

const copyResult = async () => {
  if (!result.value || errorMsg.value) return;
  await navigator.clipboard.writeText(result.value);
  copied.value = true;
  setTimeout(() => (copied.value = false), 1800);
};

const pasteFromClipboard = async () => {
  try {
    input.value = await navigator.clipboard.readText();
  } catch {}
};

const swapIO = () => {
  if (result.value && !errorMsg.value) {
    input.value = result.value;
  }
};

// 切换模式时保留输入
watch(mode, () => {
  /* keep input */
});
</script>

<style scoped>
/* ===== 整体布局 ===== */
.url-tool {
  padding: 8px 4px 0;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
}

/* ===== iOS 26 分段控制器 ===== */
.seg-ctrl {
  display: flex;
  justify-content: center;
}
.seg-track {
  position: relative;
  display: inline-flex;
  background: rgba(120, 120, 128, 0.12);
  border-radius: 12px;
  padding: 3px;
  gap: 0;
}
.seg-thumb {
  position: absolute;
  top: 3px;
  bottom: 3px;
  left: 3px;
  width: calc((100% - 6px) / 3);
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-radius: 9px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.12), 0 1px 2px rgba(0, 0, 0, 0.08),
    inset 0 0.5px 0 rgba(255, 255, 255, 0.9);
  transform: translateX(calc(var(--idx, 0) * 100%));
  transition: transform 0.28s cubic-bezier(0.34, 1.4, 0.64, 1);
}
.seg-btn {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 90px;
  padding: 7px 16px;
  border: none;
  background: transparent;
  color: rgba(60, 60, 67, 0.6);
  font-size: 13px;
  font-weight: 500;
  border-radius: 9px;
  cursor: pointer;
  transition: color 0.2s;
  white-space: nowrap;
}
.seg-btn.active {
  color: #1c1c1e;
  font-weight: 600;
}

/* ===== 编辑器双栏 ===== */
.editor-wrap {
  display: flex;
  gap: 0;
  align-items: stretch;
  height: 60vh;
}

/* ===== 液态玻璃卡片 ===== */
.glass-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 18px;
  border: 0.5px solid rgba(255, 255, 255, 0.75);
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.07), 0 1px 4px rgba(0, 0, 0, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
  overflow: hidden;
  transition: box-shadow 0.2s;
}
.glass-card:focus-within {
  box-shadow: 0 4px 32px rgba(0, 122, 255, 0.14), 0 1px 4px rgba(0, 0, 0, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
  border-color: rgba(0, 122, 255, 0.25);
}
.glass-card.has-error {
  border-color: rgba(255, 59, 48, 0.3);
  box-shadow: 0 4px 24px rgba(255, 59, 48, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
}

/* ===== 卡片顶栏 ===== */
.card-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px 6px;
  border-bottom: 0.5px solid rgba(0, 0, 0, 0.06);
}
.card-label {
  font-size: 11px;
  font-weight: 600;
  color: rgba(60, 60, 67, 0.45);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.topbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.char-count {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.35);
  font-variant-numeric: tabular-nums;
}
.encode-ratio {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.35);
  font-variant-numeric: tabular-nums;
}

/* ===== 图标按钮 ===== */
.icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: rgba(60, 60, 67, 0.5);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.icon-btn svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}
.icon-btn:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.06);
  color: rgba(60, 60, 67, 0.9);
}
.icon-btn:active:not(:disabled) {
  transform: scale(0.93);
}
.icon-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.copy-btn {
  background: rgba(0, 122, 255, 0.08);
  color: #007aff;
  padding: 4px 10px;
  border-radius: 8px;
}
.copy-btn:hover:not(:disabled) {
  background: rgba(0, 122, 255, 0.15);
  color: #007aff;
}

/* ===== 文本域 ===== */
.glass-textarea {
  flex: 1;
  width: 100%;
  min-height: 240px;
  padding: 12px 14px;
  border: none;
  background: transparent;
  font-size: 13px;
  font-family: "SF Mono", "Menlo", "Monaco", Consolas, monospace;
  line-height: 1.65;
  color: #1c1c1e;
  resize: none;
  outline: none;
  box-sizing: border-box;
}
.glass-textarea::placeholder {
  color: rgba(60, 60, 67, 0.3);
}
.glass-textarea.output {
  color: #1c1c1e;
  cursor: text;
}

/* ===== 错误展示 ===== */
.error-display {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 20px 16px;
  color: #ff3b30;
  font-size: 13px;
  line-height: 1.5;
}

/* ===== 中间操作按钮 ===== */
.mid-actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0 10px;
  gap: 10px;
}
.action-pill {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.85);
  color: rgba(60, 60, 67, 0.7);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s cubic-bezier(0.34, 1.4, 0.64, 1);
}
.action-pill:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.85);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.14),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
  transform: scale(1.08);
  color: #007aff;
}
.action-pill:active:not(:disabled) {
  transform: scale(0.92);
}
.action-pill:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

/* ===== 底部信息条 ===== */
.info-strip {
  padding-bottom: 4px;
}
.info-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  background: rgba(120, 120, 128, 0.08);
  border-radius: 10px;
  font-size: 12px;
  color: rgba(60, 60, 67, 0.55);
  line-height: 1.4;
}
</style>
