<template>
  <TwoPage title="随机数生成器">
    <template #left>
      <div class="panel">
        <div class="glass-card">
          <div class="card-label">配置</div>

          <!-- 模式切换 -->
          <div class="seg-ctrl">
            <button
              v-for="m in modeList"
              :key="m.key"
              :class="{ active: mode === m.key }"
              @click="onSwitchMode(m.key)"
            >
              <span>{{ m.icon }}</span>
              <span>{{ m.label }}</span>
            </button>
          </div>

          <!-- 模式面板 -->
          <Transition name="pane" mode="out-in">
            <!-- 范围随机 -->
            <div v-if="mode === 'range'" :key="'range-' + paneKey" class="pane">
              <div class="field-row">
                <div class="field">
                  <span class="field-label">最小值</span>
                  <input v-model.number="minVal" type="number" class="num-input" />
                </div>
                <div class="field">
                  <span class="field-label">最大值</span>
                  <input v-model.number="maxVal" type="number" class="num-input" />
                </div>
                <div class="field">
                  <span class="field-label">数量</span>
                  <input v-model.number="count" type="number" min="1" max="100" class="num-input" />
                </div>
              </div>
              <div class="options-row">
                <label class="check-label">
                  <input type="checkbox" v-model="unique" />
                  <span class="check-box"></span>
                  不重复
                </label>
                <label class="check-label">
                  <input type="checkbox" v-model="decimal" />
                  <span class="check-box"></span>
                  小数 ({{ decimals }}位)
                  <input v-model.number="decimals" type="number" min="1" max="8" class="num-sm" />
                </label>
              </div>
              <button class="action-btn" @click="genRange">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="1 4 1 10 7 10" />
                  <path d="M3.51 15a9 9 0 102.13-9.36L1 10" />
                </svg>
                生成随机数
              </button>
            </div>

            <!-- 随机抽取 -->
            <div v-else-if="mode === 'list'" :key="'list-' + paneKey" class="pane">
              <div class="search-box">
                <textarea
                  v-model="listInput"
                  class="ios-textarea"
                  placeholder="每行一个候选项&#10;例如:&#10;选项A&#10;选项B&#10;选项C"
                  rows="5"
                ></textarea>
              </div>
              <div class="field" style="margin-top: 12px">
                <span class="field-label">抽取数量</span>
                <input v-model.number="pickCount" type="number" min="1" max="100" class="num-input" />
              </div>
              <button class="action-btn" @click="genList">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="1 4 1 10 7 10" />
                  <path d="M3.51 15a9 9 0 102.13-9.36L1 10" />
                </svg>
                随机抽取
              </button>
            </div>

            <!-- 彩票模拟 -->
            <div v-else :key="'lottery-' + paneKey" class="pane">
              <div class="field">
                <span class="field-label">类型</span>
                <select v-model="lotteryType" class="sel">
                  <option value="ssq">双色球 (6红+1蓝)</option>
                  <option value="dlt">大乐透 (5红+2蓝)</option>
                </select>
              </div>
              <button class="action-btn" @click="genLottery">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polyline points="1 4 1 10 7 10" />
                  <path d="M3.51 15a9 9 0 102.13-9.36L1 10" />
                </svg>
                生成号码
              </button>
            </div>
          </Transition>
        </div>
      </div>
    </template>

    <template #right>
      <div class="panel">
        <div class="glass-card result-card">
          <div class="card-topbar">
            <span class="card-label">结果</span>
            <button
              v-if="hasResult"
              class="icon-btn clear-btn"
              @click="clearResult"
              title="清空"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <!-- 彩票球显示 -->
          <Transition name="result-scale" mode="out-in">
            <div v-if="lotteryNums" :key="'lottery-' + resultKey" class="lottery-display">
              <div class="lottery-label">
                <span v-if="lotteryType === 'ssq'"
                  >双色球 {{ lotteryNums.red.length }}+{{ lotteryNums.blue.length }}</span
                >
                <span v-else
                  >大乐透 {{ lotteryNums.red.length }}+{{ lotteryNums.blue.length }}</span
                >
              </div>
              <div class="balls-row">
                <div v-for="(n, i) in lotteryNums.red" :key="'r' + i" class="ball red">
                  {{ n }}
                </div>
                <div v-for="(n, i) in lotteryNums.blue" :key="'b' + i" class="ball blue">
                  {{ n }}
                </div>
              </div>
              <button class="btn-secondary" @click="copyLotteryNums">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                  <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
                </svg>
                复制号码
              </button>
            </div>

            <!-- 普通结果网格 -->
            <div v-else-if="results.length" :key="'grid-' + resultKey" class="result-grid">
              <TransitionGroup name="badge-pop">
                <span v-for="(r, i) in results" :key="'r' + i + '-' + resultKey" class="result-badge">
                  {{ r }}
                </span>
              </TransitionGroup>
            </div>

            <!-- 空状态 -->
            <div v-else key="empty" class="empty-state">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.12)" stroke-width="1.5">
                <ellipse cx="12" cy="5" rx="9" ry="3" />
                <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
                <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
              </svg>
              <p>点击左侧生成按钮<br />查看随机结果</p>
            </div>
          </Transition>
        </div>
      </div>
    </template>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

const mode = ref<"range" | "list" | "lottery">("range");
const modeList = [
  { key: "range", label: "范围随机", icon: "🎲" },
  { key: "list", label: "随机抽取", icon: "📋" },
  { key: "lottery", label: "彩票模拟", icon: "🎱" },
] as const;

const paneKey = ref(0);

function onSwitchMode(key: "range" | "list" | "lottery") {
  mode.value = key;
  paneKey.value++;
  clearResult();
}

const minVal = ref(1),
  maxVal = ref(100),
  count = ref(5);
const unique = ref(true),
  decimal = ref(false),
  decimals = ref(2);
const listInput = ref(""),
  pickCount = ref(3);
const lotteryType = ref("ssq");
const results = ref<string[]>([]);
const lotteryNums = ref<{ red: string[]; blue: string[] } | null>(null);
const resultKey = ref(0);

const hasResult = computed(
  () => results.value.length > 0 || !!lotteryNums.value
);

function genRange() {
  results.value = [];
  lotteryNums.value = null;
  resultKey.value++;
  if (unique.value && Math.abs(maxVal.value - minVal.value) < count.value - 1)
    return;
  const pool: number[] = [];
  for (let i = 0; i < count.value; i++) {
    let v: number;
    if (decimal.value) {
      v = Math.random() * (maxVal.value - minVal.value) + minVal.value;
      v = parseFloat(v.toFixed(decimals.value));
    } else {
      v =
        Math.floor(Math.random() * (maxVal.value - minVal.value + 1)) +
        minVal.value;
    }
    if (unique.value && pool.includes(v)) {
      i--;
      continue;
    }
    pool.push(v);
  }
  results.value = pool.map(String);
}

function genList() {
  results.value = [];
  lotteryNums.value = null;
  resultKey.value++;
  const items = listInput.value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  const pool = [...items];
  for (let i = 0; i < Math.min(pickCount.value, pool.length); i++) {
    const idx = Math.floor(Math.random() * pool.length);
    results.value.push(pool.splice(idx, 1)[0]);
  }
}

function genLottery() {
  results.value = [];
  resultKey.value++;
  const pick = (n: number, max: number) => {
    const set = new Set<number>();
    while (set.size < n) set.add(Math.floor(Math.random() * max) + 1);
    return [...set]
      .sort((a, b) => a - b)
      .map((v) => String(v).padStart(2, "0"));
  };
  if (lotteryType.value === "ssq") {
    lotteryNums.value = { red: pick(6, 33), blue: pick(1, 16) };
  } else {
    lotteryNums.value = { red: pick(5, 35), blue: pick(2, 12) };
  }
}

function clearResult() {
  results.value = [];
  lotteryNums.value = null;
  resultKey.value++;
}
function copyLotteryNums() {
  if (lotteryNums.value) {
    const nums = [...lotteryNums.value.red, ...lotteryNums.value.blue];
    navigator.clipboard.writeText(nums.join(" "));
  }
}
</script>

<style scoped>
/* ==================== 布局 ==================== */
.panel {
  padding: 10px;
  display: flex;
  flex-direction: column;
}

/* ==================== 玻璃卡片 ==================== */
.glass-card {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  padding: 16px;
  border: 1px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.04);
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

/* ==================== 分段控制器 ==================== */
.seg-ctrl {
  display: flex;
  gap: 4px;
  margin-bottom: 14px;
  background: rgba(120, 120, 128, 0.1);
  border-radius: 10px;
  padding: 3px;
}
.seg-ctrl button {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 7px 4px;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: rgba(60, 60, 67, 0.5);
  font-size: 12px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
.seg-ctrl button.active {
  background: #fff;
  color: #1d1d1f;
  font-weight: 650;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
}

/* ==================== 模式面板切换动画 ==================== */
.pane {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.pane-enter-active {
  animation: paneIn 0.32s cubic-bezier(0.22, 0.61, 0.36, 1);
}
.pane-leave-active {
  animation: paneOut 0.16s ease;
}
@keyframes paneIn {
  0%   { opacity: 0; transform: translateY(10px); }
  100% { opacity: 1; transform: translateY(0); }
}
@keyframes paneOut {
  0%   { opacity: 1; transform: translateY(0); }
  100% { opacity: 0; transform: translateY(-6px); }
}

/* ==================== 字段输入 ==================== */
.field-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.field-label {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.4);
}
.num-input {
  width: 66px;
  padding: 6px 8px;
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
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.12);
}
.num-sm {
  width: 48px;
  padding: 4px 6px;
  margin-left: 4px;
}

/* ==================== 复选框 ==================== */
.options-row {
  display: flex;
  gap: 16px;
  align-items: center;
  margin-bottom: 14px;
}
.check-label {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12.5px;
  color: rgba(60, 60, 67, 0.5);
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
  background: #007aff;
  border-color: #007aff;
}
.check-label input:checked + .check-box::after {
  content: "";
  width: 6px;
  height: 10px;
  border: solid #fff;
  border-width: 0 2px 2px 0;
  transform: rotate(45deg) translateY(-1px);
}

/* ==================== 文本区 ==================== */
.search-box {
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.04);
  overflow: hidden;
}
.ios-textarea {
  width: 100%;
  border: none;
  outline: none;
  resize: vertical;
  padding: 10px 14px;
  font-size: 13px;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  color: #333;
  background: transparent;
  box-sizing: border-box;
  line-height: 1.6;
}
.ios-textarea::placeholder {
  color: rgba(60, 60, 67, 0.24);
}

/* ==================== 下拉框 ==================== */
.sel {
  padding: 6px 10px;
  border: none;
  border-radius: 8px;
  background: rgba(118, 118, 128, 0.08);
  font-size: 13px;
  outline: none;
  color: #1d1d1f;
  cursor: pointer;
  transition: all 0.2s;
}
.sel:focus {
  background: rgba(118, 118, 128, 0.14);
}

/* ==================== 主操作按钮 ==================== */
.action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 14px;
  margin-top: 6px;
  border: none;
  border-radius: 14px;
  font-size: 15px;
  font-weight: 600;
  color: #fff;
  cursor: pointer;
  background: linear-gradient(180deg, #4da3ff, #007aff);
  box-shadow: 0 6px 20px rgba(0, 122, 255, 0.3);
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}
.action-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 28px rgba(0, 122, 255, 0.4);
}
.action-btn:active {
  transform: scale(0.97);
}

/* ==================== 图标按钮 ==================== */
.icon-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 8px;
  background: rgba(120, 120, 128, 0.08);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.18s;
}
.icon-btn:hover {
  transform: scale(1.06);
}
.clear-btn {
  color: #ff3b30;
  background: rgba(255, 59, 48, 0.08);
}
.clear-btn:hover {
  background: rgba(255, 59, 48, 0.15);
}

/* ==================== 结果卡片 ==================== */
.result-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ==================== 结果网格 ==================== */
.result-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  flex: 1;
  align-content: flex-start;
  overflow-y: auto;
}
.result-badge {
  padding: 8px 14px;
  border-radius: 10px;
  background: rgba(0, 122, 255, 0.07);
  font-size: 15px;
  font-weight: 600;
  color: #007aff;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  transition: all 0.15s;
}
.result-badge:hover {
  background: rgba(0, 122, 255, 0.14);
}

/* 结果标签弹出动画 */
.badge-pop-enter-active {
  animation: badgeIn 0.35s cubic-bezier(0.22, 0.61, 0.36, 1);
}
.badge-pop-leave-active {
  animation: badgeOut 0.2s ease;
}
@keyframes badgeIn {
  0%   { opacity: 0; transform: scale(0.5); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes badgeOut {
  0%   { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(0.5); }
}

/* 结果缩放切换 */
.result-scale-enter-active {
  animation: resultPopIn 0.4s cubic-bezier(0.22, 0.61, 0.36, 1);
}
.result-scale-leave-active {
  animation: resultPopOut 0.18s ease;
}
@keyframes resultPopIn {
  0%   { opacity: 0; transform: scale(0.9) translateY(8px); }
  100% { opacity: 1; transform: scale(1)   translateY(0); }
}
@keyframes resultPopOut {
  0%   { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(0.92); }
}

/* ==================== 彩票球 ==================== */
.lottery-display {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
}
.lottery-label {
  font-size: 13px;
  color: rgba(60, 60, 67, 0.45);
  font-weight: 550;
}
.balls-row {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: center;
}
.ball {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: 700;
  font-size: 15px;
  color: #fff;
  box-shadow: 0 3px 10px rgba(0, 0, 0, 0.18);
}
.ball.red {
  background: linear-gradient(135deg, #e74c3c, #ff6b6b);
}
.ball.blue {
  background: linear-gradient(135deg, #0984e3, #74b9ff);
}

.btn-secondary {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 7px 18px;
  border: 1px solid rgba(120, 120, 128, 0.2);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.55);
  color: #636e72;
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-secondary:hover {
  border-color: #007aff;
  color: #007aff;
  background: rgba(0, 122, 255, 0.05);
}

/* ==================== 空状态 ==================== */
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
