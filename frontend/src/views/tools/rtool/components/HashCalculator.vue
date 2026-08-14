<template>
  <TwoPage title="哈希计算器">
    <div class="hash-tool">
      <!-- 算法选择：iOS 26 风格分段控制器 -->
      <div class="seg-ctrl">
        <div class="seg-track" :style="{ '--idx': algIndex }">
          <div class="seg-thumb"></div>
          <button
            v-for="alg in algorithms"
            :key="alg"
            :class="['seg-btn', { active: algorithm === alg }]"
            @click="switchAlg(alg)"
          >
            {{ alg }}
          </button>
        </div>
      </div>

      <!-- 主体：双栏布局 -->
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
            placeholder="输入文本或选择文件计算哈希..."
            class="glass-textarea"
            spellcheck="false"
            @input="calcHash"
          ></textarea>
          <div class="file-row">
            <label class="file-label">
              <input type="file" @change="onFile" class="file-input" />
              <span class="file-btn">
                <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
                  <path
                    d="M10 4l3 3m0 0l-3 3m3-3H4"
                    stroke="currentColor"
                    stroke-width="1.3"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <rect
                    x="2"
                    y="2"
                    width="12"
                    height="12"
                    rx="2"
                    stroke="currentColor"
                    stroke-width="1.3"
                  />
                </svg>
                选择文件
              </span>
            </label>
            <span class="file-name" v-if="fileName">📄 {{ fileName }}</span>
          </div>
        </div>

        <!-- 输出区 -->
        <div class="glass-card output-card">
          <div class="card-topbar">
            <span class="card-label">哈希值</span>
            <div class="topbar-actions">
              <span class="hash-alg-badge">{{ algorithm }}</span>
              <button
                class="icon-btn copy-btn"
                @click="copyHash"
                :disabled="!hash"
                title="复制"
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
          <div v-if="hash" class="hash-result">
            <code class="hash-value">{{ hash }}</code>
          </div>
          <div v-else class="empty-state">
            <svg viewBox="0 0 32 32" width="36" height="36" fill="none">
              <rect
                x="4"
                y="4"
                width="24"
                height="24"
                rx="6"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-dasharray="3 2"
              />
              <path
                d="M16 11v10m-5-5h10"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                opacity=".35"
              />
            </svg>
            <p>输入文本或选择文件</p>
          </div>
        </div>
      </div>

      <!-- 底部信息栏 -->
      <div class="info-strip">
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
            algorithm === "MD5"
              ? "MD5：128 位散列值，适用于文件校验（不推荐用于密码存储）"
              : algorithm === "SHA-1"
              ? "SHA-1：160 位散列值（已不安全，仅用于兼容）"
              : algorithm === "SHA-256"
              ? "SHA-256：256 位散列值，广泛使用的安全哈希算法"
              : "SHA-512：512 位散列值，最高安全性"
          }}
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

const algorithms = ["MD5", "SHA-1", "SHA-256", "SHA-512"];
const algorithm = ref("SHA-256");
const input = ref("");
const hash = ref("");
const fileName = ref("");
const copied = ref(false);

const algIndex = computed(() => algorithms.indexOf(algorithm.value));

const switchAlg = (alg: string) => {
  algorithm.value = alg;
  calcHash();
};

async function calcHash() {
  hash.value = "";
  const data = input.value;
  if (!data) return;
  const encoder = new TextEncoder();
  const buf = encoder.encode(data);
  hash.value = await digestData(buf, algorithm.value);
}

async function digestData(buf: Uint8Array, alg: string): Promise<string> {
  const h = await crypto.subtle.digest(alg, buf);
  return Array.from(new Uint8Array(h))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function onFile(e: Event) {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;
  fileName.value = file.name;
  const buf = await file.arrayBuffer();
  hash.value = await digestData(new Uint8Array(buf), algorithm.value);
}

const copyHash = async () => {
  if (!hash.value) return;
  await navigator.clipboard.writeText(hash.value);
  copied.value = true;
  setTimeout(() => (copied.value = false), 1800);
};

const pasteFromClipboard = async () => {
  try {
    input.value = await navigator.clipboard.readText();
  } catch {}
};
</script>

<style scoped>
/* ===== 整体布局 ===== */
.hash-tool {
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
  padding: 7px 12px;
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
  gap: 16px;
  align-items: stretch;
  min-height: 60vh;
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
}

/* ===== 文本域 ===== */
.glass-textarea {
  flex: 1;
  width: 100%;
  min-height: 160px;
  padding: 12px 14px;
  border: none;
  background: transparent;
  font-size: 13px;
  font-family: "SF Mono", Menlo, Monaco, Consolas, monospace;
  line-height: 1.65;
  color: #1c1c1e;
  resize: none;
  outline: none;
}
.glass-textarea::placeholder {
  color: rgba(60, 60, 67, 0.3);
}

/* ===== 文件上传行 ===== */
.file-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px 12px;
  border-top: 0.5px solid rgba(0, 0, 0, 0.04);
}
.file-label {
  cursor: pointer;
}
.file-input {
  display: none;
}
.file-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  border: 0.5px dashed rgba(0, 122, 255, 0.3);
  border-radius: 8px;
  font-size: 12px;
  color: #007aff;
  background: rgba(0, 122, 255, 0.04);
  transition: all 0.15s;
}
.file-btn:hover {
  background: rgba(0, 122, 255, 0.1);
  border-style: solid;
}
.file-name {
  font-size: 12px;
  color: #007aff;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* ===== 哈希结果 ===== */
.hash-result {
  flex: 1;
  display: flex;
  align-items: center;
  padding: 18px 16px;
  overflow-y: auto;
}
.hash-value {
  font-size: 13px;
  word-break: break-all;
  line-height: 1.7;
  font-family: "SF Mono", Menlo, Monaco, Consolas, monospace;
  color: #1c1c1e;
  letter-spacing: 0.02em;
}
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: rgba(60, 60, 67, 0.25);
  padding: 40px 16px;
}
.empty-state p {
  margin: 0;
  font-size: 13px;
}

/* ===== 算法标签 ===== */
.hash-alg-badge {
  font-size: 11px;
  font-weight: 600;
  padding: 2px 8px;
  border-radius: 6px;
  background: rgba(142, 68, 255, 0.1);
  color: #8e44ad;
  letter-spacing: 0.03em;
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
