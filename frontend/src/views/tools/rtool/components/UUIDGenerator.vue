<template>
  <TwoPage title="UUID 生成器">
    <template #left>
      <div class="panel">
        <div class="glass-card">
          <div class="card-label">配置</div>

          <!-- 版本选择 -->
          <div class="seg-ctrl">
            <button
              :class="{ active: version === 'v4' }"
              @click="version = 'v4'"
            >
              UUID v4 (随机)
            </button>
            <button
              :class="{ active: version === 'v7' }"
              @click="version = 'v7'"
            >
              UUID v7 (时间戳)
            </button>
            <span class="seg-pill"></span>
          </div>

          <!-- 数量 -->
          <div class="field">
            <span class="field-label">生成数量</span>
            <input
              type="number"
              v-model.number="count"
              min="1"
              max="100"
              class="num-input"
            />
          </div>

          <!-- 选项 -->
          <div class="options-row">
            <label class="check-label">
              <input type="checkbox" v-model="uppercase" />
              <span class="check-box"></span>
              大写
            </label>
            <label class="check-label">
              <input type="checkbox" v-model="noDash" />
              <span class="check-box"></span>
              无连字符
            </label>
          </div>

          <button class="btn-primary" @click="generate">
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <polyline points="1 4 1 10 7 10" />
              <path d="M3.51 15a9 9 0 102.13-9.36L1 10" />
            </svg>
            批量生成
          </button>
        </div>
      </div>
    </template>
    <template #right>
      <div class="panel">
        <div class="glass-card result-card">
          <div class="card-topbar">
            <span class="card-label">结果 ({{ uuids.length }})</span>
            <button
              v-if="uuids.length"
              class="icon-btn copy-all-btn"
              @click="copyAll"
              title="复制全部"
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

          <div class="result-list" v-if="uuids.length">
            <div v-for="(id, i) in uuids" :key="i" class="uuid-item">
              <span class="index">{{ i + 1 }}</span>
              <code>{{ id }}</code>
              <button class="copy-item-btn" @click="copyOne(id)" title="复制">
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path
                    d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"
                  />
                </svg>
              </button>
            </div>
          </div>

          <div v-else class="empty-state">
            <svg
              width="40"
              height="40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="rgba(60,60,67,0.12)"
              stroke-width="1.5"
            >
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
            </svg>
            <p>点击「批量生成」<br />生成 UUID</p>
          </div>
        </div>
      </div>
    </template>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

const version = ref<"v4" | "v7">("v4");
const count = ref(5);
const uppercase = ref(false);
const noDash = ref(false);
const uuids = ref<string[]>([]);

function v4(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function v7(): string {
  const ts = Date.now().toString(16).padStart(12, "0");
  let r = "";
  for (let i = 0; i < 20; i++) r += Math.floor(Math.random() * 16).toString(16);
  return (
    ts.slice(0, 8) +
    "-" +
    ts.slice(8) +
    "-7" +
    r.slice(0, 3) +
    "-" +
    ((parseInt(r[3], 16) & 0x3) | 0x8).toString(16) +
    r.slice(4, 7) +
    "-" +
    r.slice(7, 19)
  );
}

function format(id: string): string {
  if (noDash.value) id = id.replace(/-/g, "");
  if (uppercase.value) id = id.toUpperCase();
  return id;
}

const generate = () => {
  const list: string[] = [];
  for (let i = 0; i < count.value; i++) {
    list.push(format(version.value === "v4" ? v4() : v7()));
  }
  uuids.value = list;
};

const copyAll = () => navigator.clipboard.writeText(uuids.value.join("\n"));
const copyOne = (id: string) => navigator.clipboard.writeText(id);
generate();
</script>

<style scoped>
.panel {
  padding: 10px;
  display: flex;
  flex-direction: column;
}

/* ====== 玻璃卡片 ====== */
.glass-card {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  padding: 16px;
  box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.7),
    0 6px 24px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  display: flex;
  flex-direction: column;
  flex: 1;
}

.card-label {
  font-size: 11.5px;
  font-weight: 650;
  color: rgba(60, 60, 67, 0.45);
  text-transform: uppercase;
  letter-spacing: 0.5px;
  margin-bottom: 12px;
}

.card-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.card-topbar .card-label {
  margin-bottom: 0;
}

/* 分段控制器 */
.seg-ctrl {
  position: relative;
  display: flex;
  gap: 1px;
  background: rgba(120, 120, 128, 0.1);
  border-radius: 10px;
  padding: 3px;
  margin-bottom: 14px;
}
.seg-ctrl button {
  position: relative;
  z-index: 1;
  flex: 1;
  padding: 8px 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: rgba(60, 60, 67, 0.5);
  font-size: 12.5px;
  font-weight: 550;
  cursor: pointer;
  transition: color 0.25s;
}
.seg-ctrl button.active {
  color: #1d1d1f;
  font-weight: 650;
}
.seg-pill {
  position: absolute;
  top: 3px;
  left: 3px;
  width: calc(50% - 2px);
  height: calc(100% - 6px);
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 1.5px 4px rgba(0, 0, 0, 0.1), 0 0.5px 1.5px rgba(0, 0, 0, 0.08);
  transition: transform 0.35s cubic-bezier(0.34, 1.4, 0.64, 1);
  transform: translateX(calc(var(--idx) * 100%));
}
/* v7 激活时 pill 右移 */
button:nth-child(2).active ~ .seg-pill {
  transform: translateX(100%);
}

/* 字段 */
.field {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 14px;
}
.field-label {
  font-size: 13px;
  color: rgba(60, 60, 67, 0.55);
}
.num-input {
  width: 72px;
  padding: 6px 10px;
  border: none;
  border-radius: 8px;
  background: rgba(118, 118, 128, 0.08);
  font-size: 14px;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  outline: none;
  color: #1d1d1f;
  transition: all 0.2s;
}
.num-input:focus {
  background: rgba(118, 118, 128, 0.14);
  box-shadow: 0 0 0 3px rgba(108, 92, 231, 0.1);
}

/* checkbox */
.options-row {
  display: flex;
  gap: 20px;
  margin-bottom: 14px;
}
.check-label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  color: rgba(60, 60, 67, 0.55);
  cursor: pointer;
}
.check-label input {
  display: none;
}
.check-box {
  width: 16px;
  height: 16px;
  border-radius: 4px;
  border: 1.5px solid rgba(120, 120, 128, 0.3);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}
.check-label input:checked + .check-box {
  background: #6c5ce7;
  border-color: #6c5ce7;
}
.check-label input:checked + .check-box::after {
  content: "";
  width: 6px;
  height: 10px;
  border: solid #fff;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg) translateY(-1px);
}

/* 主按钮 */
.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  padding: 9px 22px;
  border: none;
  border-radius: 10px;
  background: #6c5ce7;
  color: #fff;
  font-size: 13.5px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-primary:hover {
  background: #5a4bd1;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(108, 92, 231, 0.3);
}
.btn-primary:active {
  transform: translateY(0);
}

/* 图标按钮 */
.icon-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 8px;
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
.copy-all-btn {
  color: #007aff;
  background: rgba(0, 122, 255, 0.08);
}
.copy-all-btn:hover {
  background: rgba(0, 122, 255, 0.14);
}

/* 结果卡片 */
.result-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* UUID 列表 */
.result-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.uuid-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(118, 118, 128, 0.05);
  transition: background 0.15s;
}
.uuid-item:hover {
  background: rgba(108, 92, 231, 0.06);
}
.index {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.3);
  min-width: 22px;
  text-align: right;
}
.uuid-item code {
  flex: 1;
  font-size: 12px;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  word-break: break-all;
  color: #2d3436;
}
.copy-item-btn {
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 6px;
  background: rgba(120, 120, 128, 0.08);
  color: rgba(60, 60, 67, 0.35);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
  flex-shrink: 0;
}
.copy-item-btn:hover {
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 50px 0;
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
</style>
