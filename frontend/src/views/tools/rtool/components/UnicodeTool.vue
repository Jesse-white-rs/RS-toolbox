<template>
  <TwoPage title="Unicode 转换器">
    <div class="tool-container">
      <!-- 模式切换 -->
      <div class="mode-switch">
        <button :class="{ active: mode === 'escape' }" @click="mode = 'escape'">
          转义
        </button>
        <button
          :class="{ active: mode === 'unescape' }"
          @click="mode = 'unescape'"
        >
          反转义
        </button>
        <button
          :class="{ active: mode === 'codePoint' }"
          @click="mode = 'codePoint'"
        >
          码点查询
        </button>
      </div>

      <!-- 双栏面板 -->
      <div class="panels">
        <div class="panel">
          <div class="panel-header">
            <span>输入</span>
            <button class="icon-btn" @click="pasteFromClipboard" title="粘贴">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              >
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
              </svg>
            </button>
          </div>
          <textarea
            v-model="input"
            class="code-area"
            :placeholder="placeholder"
            @keydown.ctrl.enter="convert"
            spellcheck="false"
          ></textarea>
          <div class="panel-footer" v-if="input">{{ input.length }} 字符</div>
        </div>

        <div class="panel-actions">
          <button
            @click="convert"
            class="btn-process"
            title="转换 (Ctrl+Enter)"
          >
            →
          </button>
          <button
            @click="swapContent"
            class="btn-swap"
            title="交换输入输出"
            :disabled="!canSwap"
          >
            ⇄
          </button>
        </div>

        <div class="panel">
          <div class="panel-header">
            <span>输出</span>
            <button
              v-if="hasOutput"
              class="icon-btn copy-btn"
              @click="copyResult"
              title="复制结果"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              >
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
              </svg>
            </button>
          </div>

          <!-- 码点查询模式 -->
          <div v-if="mode === 'codePoint' && cpResult.length" class="cp-list">
            <div v-for="(cp, i) in cpResult" :key="i" class="cp-item">
              <span class="cp-char">{{ cp.char }}</span>
              <code>U+{{ cp.code }}</code>
              <span class="cp-desc">{{ cpDesc(cp.char) }}</span>
            </div>
          </div>

          <!-- 转义/反转义模式 -->
          <textarea
            v-else
            readonly
            :value="result"
            class="code-area output"
            placeholder="-- 结果将显示在这里 --"
            spellcheck="false"
          ></textarea>

          <!-- 空状态 -->
          <div
            v-if="!hasOutput && !(mode === 'codePoint' && cpResult.length)"
            class="empty-state"
          >
            <svg
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="rgba(60,60,67,0.12)"
              stroke-width="1.5"
            >
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
            </svg>
            <p>输入文本后<br />点击 → 或 Ctrl+Enter 转换</p>
          </div>

          <div
            class="panel-footer"
            v-if="result && !(mode === 'codePoint' && cpResult.length)"
          >
            {{
              mode === "escape"
                ? `${result.split("\\u").length - 1} 个 Unicode 转义`
                : `${result.length} 字符`
            }}
          </div>
          <div
            class="panel-footer"
            v-if="mode === 'codePoint' && cpResult.length"
          >
            {{ cpResult.length }} 个字符
          </div>
        </div>
      </div>

      <!-- 底部操作栏 -->
      <div class="actions">
        <button
          class="btn-action"
          @click="copyResult"
          :disabled="!hasCopyTarget"
        >
          复制结果
        </button>
        <button class="btn-action" @click="clearAll">清空</button>
        <button class="btn-action" @click="loadSample">加载示例</button>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

const mode = ref<"escape" | "unescape" | "codePoint">("escape");
const input = ref("");
const result = ref("");
const cpResult = ref<{ char: string; code: string }[]>([]);

const placeholder = computed(() => {
  if (mode.value === "escape")
    return "输入文本，中文/特殊字符将转为 \\uXXXX 转义序列...";
  if (mode.value === "unescape") return "输入 \\uXXXX 格式的转义字符串...";
  return "输入任意字符，查看每个字符的 Unicode 码点...";
});

const hasOutput = computed(() => !!result.value);
const canSwap = computed(() => !!(result.value || cpResult.value.length));
const hasCopyTarget = computed(() => !!(result.value || cpResult.value.length));

function toUnicodeEscape(str: string): string {
  return str
    .split("")
    .map((ch) => {
      const cp = ch.codePointAt(0)!;
      return cp > 127 ? "\\u" + cp.toString(16).padStart(4, "0") : ch;
    })
    .join("");
}

function fromUnicodeEscape(str: string): string {
  return str.replace(/\\[uU]([0-9a-fA-F]{4})/g, (_, hex) =>
    String.fromCharCode(parseInt(hex, 16))
  );
}

function cpDesc(ch: string): string {
  if (/^\d$/.test(ch)) return "数字";
  if (/^[a-zA-Z]$/.test(ch)) return "字母";
  if (/\s/.test(ch)) return "空白";
  if (/[\u4e00-\u9fff]/.test(ch)) return "汉字";
  if (/[\u3000-\u303f]/.test(ch)) return "标点";
  if (/[\u3040-\u309f]/.test(ch)) return "平假名";
  if (/[\u30a0-\u30ff]/.test(ch)) return "片假名";
  if (/[\uac00-\ud7af]/.test(ch)) return "韩文";
  if (/[!-/:-@[-`{-~]/.test(ch)) return "符号";
  return "";
}

const convert = () => {
  cpResult.value = [];
  if (!input.value) {
    result.value = "";
    return;
  }

  if (mode.value === "escape") {
    result.value = toUnicodeEscape(input.value);
  } else if (mode.value === "unescape") {
    result.value = fromUnicodeEscape(input.value);
  } else {
    cpResult.value = [...input.value].map((ch) => {
      const cp = ch.codePointAt(0)!;
      return { char: ch, code: cp.toString(16).toUpperCase().padStart(4, "0") };
    });
    result.value = "";
  }
};

const swapContent = () => {
  if (mode.value === "codePoint") return;
  if (result.value) {
    const tmp = input.value;
    input.value = result.value;
    result.value = tmp;
  }
};

const copyResult = () => {
  if (result.value) {
    navigator.clipboard.writeText(result.value);
  } else if (cpResult.value.length) {
    const text = cpResult.value
      .map((cp) => `${cp.char}  U+${cp.code}  ${cpDesc(cp.char)}`)
      .join("\n");
    navigator.clipboard.writeText(text);
  }
};

const pasteFromClipboard = async () => {
  try {
    const t = await navigator.clipboard.readText();
    if (t) input.value = t;
  } catch {}
};

const clearAll = () => {
  input.value = "";
  result.value = "";
  cpResult.value = [];
};

const loadSample = () => {
  input.value = "你好世界 🌍 Hello 世界！\n\\u4f60\\u597d \\u4e16\\u754c";
};
</script>

<style scoped>
.tool-container {
  max-width: 100%;
  margin: 0 auto;
  padding: 10px 0;
}

/* ====== 模式切换 ====== */
.mode-switch {
  display: flex;
  gap: 6px;
  margin-bottom: 14px;
  background: rgba(120, 120, 128, 0.1);
  border-radius: 11px;
  padding: 4px;
}
.mode-switch button {
  flex: 1;
  padding: 8px 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: rgba(60, 60, 67, 0.5);
  font-size: 12.5px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.25s;
}
.mode-switch button.active {
  background: #fff;
  color: #1d1d1f;
  font-weight: 650;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08), 0 0.5px 2px rgba(0, 0, 0, 0.06);
}

/* ====== 双栏布局 ====== */
.panels {
  display: flex;
  gap: 10px;
  align-items: stretch;
  margin-bottom: 12px;
}
.panel {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  padding: 14px;
  box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.7),
    0 6px 24px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
}

/* 面板头部 */
.panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  font-size: 11.5px;
  font-weight: 650;
  color: rgba(60, 60, 67, 0.45);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

/* 图标按钮 */
.icon-btn {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 7px;
  background: rgba(120, 120, 128, 0.1);
  color: #6c5ce7;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.18s;
}
.icon-btn:hover {
  transform: scale(1.06);
}
.copy-btn {
  color: #007aff;
  background: rgba(0, 122, 255, 0.08);
}
.copy-btn:hover {
  background: rgba(0, 122, 255, 0.14);
}

/* 代码文本框 */
.code-area {
  flex: 1;
  min-height: 19vh;
  padding: 12px;
  border: none;
  border-radius: 12px;
  background: rgba(118, 118, 128, 0.07);
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  font-size: 12.5px;
  line-height: 1.65;
  resize: none;
  outline: none;
  color: #1d1d1f;
  transition: all 0.25s;
}
.code-area::placeholder {
  color: rgba(60, 60, 67, 0.22);
}
.code-area:focus {
  background: rgba(118, 118, 128, 0.12);
  box-shadow: 0 0 0 3px rgba(108, 92, 231, 0.1);
}
.code-area.output {
  background: rgba(245, 245, 247, 0.55);
  color: #2d3436;
  cursor: default;
}

/* 面板底部统计 */
.panel-footer {
  margin-top: 6px;
  font-size: 10.5px;
  color: rgba(60, 60, 67, 0.3);
  padding: 0 2px;
}

/* 中间操作按钮 */
.panel-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  justify-content: center;
}
.btn-process,
.btn-swap {
  width: 38px;
  height: 38px;
  border: 1.5px solid rgba(108, 92, 231, 0.2);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.7);
  font-size: 16px;
  cursor: pointer;
  color: #6c5ce7;
  transition: all 0.15s;
  display: flex;
  align-items: center;
  justify-content: center;
}
.btn-process:hover,
.btn-swap:hover {
  border-color: #6c5ce7;
  background: #f0edff;
  transform: scale(1.05);
}
.btn-swap:disabled {
  opacity: 0.3;
  cursor: not-allowed;
  pointer-events: none;
}

/* ====== 码点列表 ====== */
.cp-list {
  flex: 1;
  overflow-y: auto;
}
.cp-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  background: rgba(118, 118, 128, 0.05);
  border-radius: 8px;
  font-size: 13px;
  margin-bottom: 4px;
  transition: background 0.15s;
}
.cp-item:hover {
  background: rgba(108, 92, 231, 0.06);
}
.cp-char {
  font-size: 20px;
  min-width: 32px;
  text-align: center;
  font-weight: 500;
}
.cp-item code {
  color: #6c5ce7;
  font-size: 12.5px;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  background: rgba(108, 92, 231, 0.06);
  padding: 2px 6px;
  border-radius: 4px;
  min-width: 70px;
  text-align: center;
}
.cp-desc {
  margin-left: auto;
  font-size: 11px;
  color: rgba(60, 60, 67, 0.35);
  background: rgba(118, 118, 128, 0.08);
  padding: 2px 7px;
  border-radius: 4px;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 0;
  gap: 10px;
  flex: 1;
}
.empty-state p {
  text-align: center;
  font-size: 12.5px;
  color: rgba(60, 60, 67, 0.3);
  line-height: 1.6;
  margin: 0;
}

/* ====== 底部操作栏 ====== */
.actions {
  display: flex;
  gap: 10px;
}
.btn-action {
  flex: 1;
  padding: 10px;
  border: 1px solid rgba(120, 120, 128, 0.2);
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.55);
  color: #636e72;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}
.btn-action:hover {
  border-color: #6c5ce7;
  color: #6c5ce7;
  background: rgba(108, 92, 231, 0.04);
}
.btn-action:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
