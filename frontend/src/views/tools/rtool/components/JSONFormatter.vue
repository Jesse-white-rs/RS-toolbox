<template>
  <TwoPage title="JSON格式化器">
    <div class="json-tool">
      <!-- iOS 26 分段控制器 -->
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

      <!-- 双栏编辑区 -->
      <div class="editor-wrap">
        <!-- 输入卡片 -->
        <div class="glass-card input-card">
          <div class="card-topbar">
            <span class="card-label">输入</span>
            <div class="topbar-actions">
              <span class="char-count">{{ input.length }} 字符</span>
              <button class="icon-btn" @click="pasteFromClipboard" title="粘贴">
                <svg viewBox="0 0 20 20" fill="none">
                  <rect x="6" y="3" width="9" height="2" rx="1" fill="currentColor" />
                  <rect x="5" y="4" width="11" height="13" rx="2" stroke="currentColor" stroke-width="1.5" />
                  <rect x="8" y="3" width="5" height="3" rx="1" fill="currentColor" opacity=".7" />
                </svg>
              </button>
              <button class="icon-btn" @click="input = ''" title="清空" :disabled="!input">
                <svg viewBox="0 0 20 20" fill="none">
                  <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                </svg>
              </button>
              <button class="icon-btn" @click="loadSample" title="加载示例">
                <svg viewBox="0 0 20 20" fill="none">
                  <path d="M9 2a4 4 0 014 4c0 1.5-.5 3-2 4M13 7l3-3M7 11c-3 2-4 3.5-4 5a4 4 0 008 0c0-1.5-.5-2.5-2-4"
                    stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            </div>
          </div>
          <textarea
            v-model="input"
            placeholder="粘贴 JSON 字符串..."
            class="glass-textarea"
            spellcheck="false"
          ></textarea>
        </div>

        <!-- 中间操作区 -->
        <div class="mid-actions">
          <button class="action-pill" @click="process" title="处理">
            <svg viewBox="0 0 20 20" fill="none" width="18" height="18">
              <path d="M4 10h12M13 6l4 4-4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
          <button
            class="action-pill"
            @click="swapContent"
            :disabled="!output || infoType === 'error'"
            title="互换输入输出"
          >
            <svg viewBox="0 0 20 20" fill="none" width="18" height="18">
              <path d="M5 8l3-3 3 3M8 5v10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
              <path d="M15 12l-3 3-3-3M12 15V5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
          </button>
        </div>

        <!-- 输出卡片 -->
        <div
          class="glass-card output-card"
          :class="{ 'has-error': infoType === 'error' }"
        >
          <div class="card-topbar">
            <span class="card-label">{{ infoType === 'error' ? '错误' : '输出' }}</span>
            <div class="topbar-actions">
              <span class="char-count" v-if="output && infoType !== 'error'"
                >{{ output.length }} 字符</span
              >
              <button
                class="icon-btn copy-btn"
                @click="copyOutput"
                :disabled="!output || infoType === 'error'"
                title="复制结果"
              >
                <svg viewBox="0 0 20 20" fill="none">
                  <rect x="8" y="2" width="10" height="12" rx="2" stroke="currentColor" stroke-width="1.5" />
                  <rect x="2" y="6" width="10" height="12" rx="2" stroke="currentColor" stroke-width="1.5" />
                </svg>
                <span>{{ copied ? '已复制' : '复制' }}</span>
              </button>
            </div>
          </div>
          <div v-if="infoType === 'error' && infoText" class="error-display">
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none">
              <circle cx="10" cy="10" r="8" stroke="currentColor" stroke-width="1.5" />
              <path d="M10 6v5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
              <circle cx="10" cy="14" r="1" fill="currentColor" />
            </svg>
            <span>{{ infoText }}</span>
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

      <!-- 底部信息栏 -->
      <div class="info-strip" v-if="infoText && infoType !== 'error'">
        <div class="info-chip">{{ infoText }}</div>
      </div>

      <!-- 树形预览（校验模式） -->
      <div v-if="mode === 'validate' && parsedJSON" class="glass-card tree-card">
        <div class="card-topbar">
          <span class="card-label">结构预览</span>
        </div>
        <div class="tree-content">
          <TreeNode :data="parsedJSON" :key-name="'root'" :depth="0" />
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { computed, ref, shallowRef } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import TreeNode from "./TreeNode.vue";

type JMode = "format" | "validate" | "compress" | "escape";

const modes = [
  { value: "format" as JMode, label: "格式化" },
  { value: "validate" as JMode, label: "校验" },
  { value: "compress" as JMode, label: "压缩" },
  { value: "escape" as JMode, label: "转义" },
];

const mode = ref<JMode>("format");
const input = ref("");
const output = ref("");
const copied = ref(false);
const infoText = ref("");
const infoType = ref<"success" | "error" | "warning">("success");
const parsedJSON = shallowRef<any>(null);

const modeIndex = computed(() =>
  modes.findIndex((m) => m.value === mode.value)
);

const switchMode = (m: JMode) => {
  mode.value = m;
  infoText.value = "";
  infoType.value = "success";
  if (m !== "validate") parsedJSON.value = null;
};

const process = () => {
  if (!input.value.trim()) {
    infoText.value = "请输入 JSON 数据";
    infoType.value = "warning";
    output.value = "";
    return;
  }
  try {
    switch (mode.value) {
      case "format":
      case "validate": {
        const obj = JSON.parse(input.value);
        parsedJSON.value = obj;
        output.value = JSON.stringify(obj, null, 2);
        infoText.value = `✓ 有效的 JSON（${output.value.split("\n").length} 行）`;
        infoType.value = "success";
        break;
      }
      case "compress": {
        const obj = JSON.parse(input.value);
        output.value = JSON.stringify(obj);
        infoText.value = `✓ 已压缩（${output.value.length} 字符）`;
        infoType.value = "success";
        break;
      }
      case "escape": {
        output.value = JSON.stringify(input.value);
        infoText.value = "✓ 已转义";
        infoType.value = "success";
        break;
      }
    }
  } catch (e: any) {
    output.value = "";
    parsedJSON.value = null;
    infoText.value = `✗ JSON 解析错误：${e.message}`;
    infoType.value = "error";
  }
};

const swapContent = () => {
  if (output.value && infoType.value !== "error") {
    input.value = output.value;
    output.value = "";
    infoText.value = "";
    infoType.value = "success";
    parsedJSON.value = null;
  }
};

const copyOutput = async () => {
  if (!output.value || infoType.value === "error") return;
  try {
    await navigator.clipboard.writeText(output.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1800);
  } catch {}
};

const pasteFromClipboard = async () => {
  try {
    input.value = await navigator.clipboard.readText();
  } catch {}
};

const loadSample = () => {
  input.value = JSON.stringify(
    {
      name: "张三",
      age: 28,
      skills: ["Vue", "React", "Node.js"],
      address: { city: "深圳", district: "南山区" },
      active: true,
      score: null,
    },
    null,
    2
  );
  infoText.value = "";
  infoType.value = "success";
};
</script>

<style scoped>
/* ===== 整体布局 ===== */
.json-tool {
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
  width: calc((100% - 6px) / 4);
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
  min-width: 56px;
  padding: 7px 14px;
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

/* ===== 树形预览卡片 ===== */
.tree-card {
  margin-top: 4px;
  padding-bottom: 14px;
}
.tree-card .card-topbar {
  border-bottom: none;
  padding-bottom: 4px;
}
.tree-content {
  padding: 0 16px 8px;
  font-family: "SF Mono", "Menlo", "Monaco", Consolas, monospace;
  font-size: 13px;
  line-height: 1.8;
  color: #1c1c1e;
}
</style>
