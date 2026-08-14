<template>
  <TwoPage title="Base64 编解码">
    <div class="b64-tool">
      <!-- 模式选择：iOS 26 风格分段控制器 -->
      <div class="seg-ctrl">
        <div class="seg-track" :style="{ '--idx': modeIndex }">
          <div class="seg-thumb"></div>
          <button
            v-for="m in modes"
            :key="m.value"
            :class="['seg-btn', { active: mode === m.value }]"
            @click="switchMode(m.value)"
          >
            {{ m.label }}
          </button>
        </div>
      </div>

      <!-- 文本模式：双栏编辑区 -->
      <div class="editor-wrap" v-if="mode !== 'image'">
        <!-- 输入区 -->
        <div class="glass-card input-card">
          <div class="card-topbar">
            <span class="card-label">{{
              mode === "encode" ? "原文" : "Base64"
            }}</span>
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
            :placeholder="
              mode === 'encode'
                ? '输入要编码的文字...'
                : '输入 Base64 字符串...'
            "
            class="glass-textarea"
            spellcheck="false"
            @input="process"
          ></textarea>
        </div>

        <!-- 中间操作区 -->
        <div class="mid-actions">
          <button
            class="action-pill"
            @click="swapContent"
            :disabled="!output || !!errorMsg"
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
            <span class="card-label">{{
              errorMsg ? "错误" : mode === "encode" ? "Base64" : "原文"
            }}</span>
            <div class="topbar-actions">
              <span class="char-count" v-if="output && !errorMsg"
                >{{ output.length }} 字符</span
              >
              <span
                class="encode-ratio"
                v-if="output && !errorMsg && input && mode === 'encode'"
                >{{ b64Ratio }}</span
              >
              <button
                class="icon-btn copy-btn"
                @click="copyOutput"
                :disabled="!output || !!errorMsg"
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
            :value="output"
            placeholder="-- 结果将在此显示 --"
            class="glass-textarea output"
            spellcheck="false"
          ></textarea>
        </div>
      </div>

      <!-- 图片模式 -->
      <div class="image-mode" v-if="mode === 'image'">
        <div class="glass-card upload-card">
          <div class="upload-area" @click="triggerUpload" v-if="!inputImage">
            <div class="upload-icon">
              <svg viewBox="0 0 40 40" width="48" height="48" fill="none">
                <rect
                  x="4"
                  y="4"
                  width="32"
                  height="32"
                  rx="8"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-dasharray="4 3"
                />
                <circle
                  cx="20"
                  cy="18"
                  r="6"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path
                  d="M10 30l6-6 4 4 8-8 4 4v6a2 2 0 01-2 2H10a2 2 0 01-2-2v-4z"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linejoin="round"
                />
              </svg>
            </div>
            <p>点击选择图片</p>
          </div>
          <div class="image-preview" v-if="inputImage">
            <img :src="inputImage" alt="preview" />
          </div>
          <input
            type="file"
            accept="image/*"
            @change="handleImageUpload"
            ref="fileInput"
            style="display: none"
          />
        </div>
        <div class="img-actions" v-if="inputImage">
          <button class="glass-btn" @click="triggerUpload">换图</button>
          <button class="glass-btn primary" @click="copyOutput">
            复制 Base64
          </button>
        </div>
        <div class="glass-card output-card" v-if="output && mode === 'image'">
          <div class="card-topbar">
            <span class="card-label">Base64 编码</span>
            <span class="char-count">{{ output.length }} 字符</span>
          </div>
          <textarea
            readonly
            :value="output"
            class="glass-textarea output"
            style="min-height: 100px"
            spellcheck="false"
          ></textarea>
        </div>
      </div>

      <!-- 底部信息栏 -->
      <div class="info-strip" v-if="mode !== 'image'">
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
          Base64 编码会将每 3 字节转为 4 个 ASCII 字符，数据量增大约 33%
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

type Mode = "encode" | "decode" | "image";

const modes = [
  { value: "encode" as Mode, label: "编码" },
  { value: "decode" as Mode, label: "解码" },
  { value: "image" as Mode, label: "图片" },
];

const mode = ref<Mode>("encode");
const input = ref("");
const output = ref("");
const copied = ref(false);
const errorMsg = ref("");
const inputImage = ref("");
const fileInput = ref<HTMLInputElement | null>(null);

const modeIndex = computed(() =>
  modes.findIndex((m) => m.value === mode.value)
);

const b64Ratio = computed(() => {
  if (!input.value || !output.value) return "";
  const ratio = ((output.value.length / input.value.length) * 100).toFixed(0);
  return ratio + "%";
});

const switchMode = (m: Mode) => {
  mode.value = m;
  output.value = "";
  errorMsg.value = "";
  if (m !== "image") process();
};

const process = () => {
  if (!input.value.trim()) {
    output.value = "";
    errorMsg.value = "";
    return;
  }
  try {
    if (mode.value === "encode") {
      const bytes = new TextEncoder().encode(input.value);
      output.value = btoa(String.fromCharCode(...bytes));
    } else {
      const binary = atob(input.value);
      const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
      output.value = new TextDecoder().decode(bytes);
    }
    errorMsg.value = "";
  } catch {
    if (mode.value === "decode") {
      errorMsg.value = "无效的 Base64 字符串";
      output.value = "";
    } else {
      output.value = "";
    }
  }
};

const swapContent = () => {
  if (output.value && !errorMsg.value) {
    input.value = output.value;
    output.value = "";
    process();
  }
};

const copyOutput = async () => {
  if (!output.value || errorMsg.value) return;
  await navigator.clipboard.writeText(output.value);
  copied.value = true;
  setTimeout(() => (copied.value = false), 1800);
};

const pasteFromClipboard = async () => {
  try {
    input.value = await navigator.clipboard.readText();
  } catch {}
};

const triggerUpload = () => fileInput.value?.click();

const handleImageUpload = (e: Event) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    inputImage.value = reader.result as string;
    output.value = reader.result as string;
  };
  reader.readAsDataURL(file);
};
</script>

<style scoped>
/* ===== 整体布局 ===== */
.b64-tool {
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
  min-width: 72px;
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

/* ===== 图片模式 ===== */
.image-mode {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.upload-card {
  padding: 0;
}
.upload-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 48px 20px;
  cursor: pointer;
  min-height: 200px;
  transition: background 0.2s;
}
.upload-area:hover {
  background: rgba(0, 0, 0, 0.02);
}
.upload-icon {
  color: rgba(60, 60, 67, 0.25);
}
.upload-area p {
  font-size: 14px;
  color: rgba(60, 60, 67, 0.4);
  margin: 0;
}
.image-preview {
  padding: 16px;
  text-align: center;
}
.image-preview img {
  max-width: 100%;
  max-height: 220px;
  border-radius: 12px;
}
.img-actions {
  display: flex;
  gap: 10px;
  justify-content: center;
}
.glass-btn {
  padding: 8px 24px;
  border: 0.5px solid rgba(0, 0, 0, 0.08);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  font-size: 13px;
  font-weight: 500;
  color: rgba(60, 60, 67, 0.7);
  cursor: pointer;
  transition: all 0.2s;
}
.glass-btn:hover {
  background: rgba(255, 255, 255, 0.85);
  color: #1c1c1e;
}
.glass-btn.primary {
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
  border-color: rgba(0, 122, 255, 0.2);
}
.glass-btn.primary:hover {
  background: rgba(0, 122, 255, 0.18);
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
