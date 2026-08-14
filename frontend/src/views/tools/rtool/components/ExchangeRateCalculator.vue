<template>
  <TwoPage title="汇率计算器">
    <div class="fx-tool">
      <!-- 金额输入 -->
      <div class="amount-card">
        <div class="amount-label">金额</div>
        <input
          v-model="amount"
          class="amount-input"
          type="number"
          inputmode="decimal"
          min="0"
          placeholder="请输入金额"
        />
      </div>

      <!-- 货币选择 -->
      <div class="cur-row">
        <div class="cur-box">
          <div class="cur-label">从</div>
          <div class="custom-select" ref="fromSelectRef">
            <div class="select-trigger" :class="{ open: fromOpen }" @click="fromOpen = !fromOpen">
              <span class="trigger-text">
                <span class="cc-code">{{ fromCur.code }}</span>
                <span class="cc-name">{{ fromCur.name }}</span>
              </span>
              <svg class="chevron" :class="{ open: fromOpen }" width="12" height="7" viewBox="0 0 12 7" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </div>
            <Transition name="dropdown">
              <div v-if="fromOpen" class="dropdown-panel">
                <div
                  v-for="c in currencies"
                  :key="c.code"
                  class="dropdown-item"
                  :class="{ selected: c.code === from }"
                  @click="from = c.code; fromOpen = false"
                >
                  <span class="cc-code">{{ c.code }}</span>
                  <span class="cc-name">{{ c.name }}</span>
                </div>
              </div>
            </Transition>
          </div>
        </div>

        <button class="swap-btn" :disabled="loading" title="互换" @click="swap">
          <app-icon name="swap" />
        </button>

        <div class="cur-box">
          <div class="cur-label">到</div>
          <div class="custom-select" ref="toSelectRef">
            <div class="select-trigger" :class="{ open: toOpen }" @click="toOpen = !toOpen">
              <span class="trigger-text">
                <span class="cc-code">{{ toCur.code }}</span>
                <span class="cc-name">{{ toCur.name }}</span>
              </span>
              <svg class="chevron" :class="{ open: toOpen }" width="12" height="7" viewBox="0 0 12 7" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
            </div>
            <Transition name="dropdown">
              <div v-if="toOpen" class="dropdown-panel">
                <div
                  v-for="c in currencies"
                  :key="c.code"
                  class="dropdown-item"
                  :class="{ selected: c.code === to }"
                  @click="to = c.code; toOpen = false"
                >
                  <span class="cc-code">{{ c.code }}</span>
                  <span class="cc-name">{{ c.name }}</span>
                </div>
              </div>
            </Transition>
          </div>
        </div>
      </div>

      <!-- 结果 -->
      <div class="result-card">
        <div class="result-label">{{ from }} → {{ to }}</div>
        <div class="result-value">{{ resultText }}</div>
        <div class="rate-line">1 {{ from }} = {{ rateText }} {{ to }}</div>
      </div>

      <!-- 状态栏 -->
      <div class="status-bar">
        <span v-if="loading" class="status">
          <span class="spinner-xs"></span> 汇率更新中…
        </span>
        <span v-else-if="errorMsg" class="status err">{{ errorMsg }}</span>
        <span v-else class="status">更新时间：{{ updatedText }}</span>
        <button class="refresh-btn" :disabled="loading" @click="fetchRates">
          <app-icon name="refresh" /> 刷新
        </button>
      </div>

      <div class="data-source">数据来源：open.er-api.com · 实时参考汇率</div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

interface Currency {
  code: string;
  name: string;
}

// 常用货币列表（中英文）
const currencies: Currency[] = [
  { code: "USD", name: "美元" },
  { code: "CNY", name: "人民币" },
  { code: "EUR", name: "欧元" },
  { code: "JPY", name: "日元" },
  { code: "GBP", name: "英镑" },
  { code: "HKD", name: "港币" },
  { code: "KRW", name: "韩元" },
  { code: "AUD", name: "澳元" },
  { code: "CAD", name: "加元" },
  { code: "CHF", name: "瑞士法郎" },
  { code: "SGD", name: "新加坡元" },
  { code: "TWD", name: "新台币" },
  { code: "THB", name: "泰铢" },
  { code: "RUB", name: "卢布" },
  { code: "INR", name: "印度卢比" },
  { code: "MYR", name: "马来西亚林吉特" },
  { code: "PHP", name: "菲律宾比索" },
  { code: "NZD", name: "新西兰元" },
  { code: "MXN", name: "墨西哥比索" },
  { code: "BRL", name: "巴西雷亚尔" },
];

const amount = ref("1");
const from = ref("USD");
const to = ref("CNY");
const rates = ref<Record<string, number>>({});
const loading = ref(false);
const errorMsg = ref("");
const updatedAt = ref<number | null>(null);

const fromOpen = ref(false);
const toOpen = ref(false);
const fromSelectRef = ref<HTMLElement | null>(null);
const toSelectRef = ref<HTMLElement | null>(null);

const fromCur = computed(
  () => currencies.find((c) => c.code === from.value) || currencies[0]
);
const toCur = computed(
  () => currencies.find((c) => c.code === to.value) || currencies[0]
);

function handleClickOutside(e: MouseEvent) {
  const t = e.target as Node;
  if (fromSelectRef.value && !fromSelectRef.value.contains(t)) fromOpen.value = false;
  if (toSelectRef.value && !toSelectRef.value.contains(t)) toOpen.value = false;
}

function rate(): number | null {
  const r = rates.value;
  if (!r[from.value] || !r[to.value]) return null;
  return r[to.value] / r[from.value];
}

function convert(): number | null {
  const amt = parseFloat(amount.value);
  const r = rate();
  if (isNaN(amt) || r === null) return null;
  return amt * r;
}

function formatNum(n: number): string {
  if (!isFinite(n)) return "—";
  const fixed = n >= 1 ? 4 : 6;
  return Number(n.toFixed(fixed)).toLocaleString("zh-CN", {
    maximumFractionDigits: fixed,
  });
}

const resultText = computed(() => {
  const v = convert();
  if (v === null) return "—";
  return formatNum(v) + " " + to.value;
});

const rateText = computed(() => {
  const r = rate();
  return r === null ? "—" : formatNum(r);
});

const updatedText = computed(() => {
  if (!updatedAt.value) return "—";
  const d = new Date(updatedAt.value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
});

function swap() {
  const t = from.value;
  from.value = to.value;
  to.value = t;
}

async function fetchRates() {
  loading.value = true;
  errorMsg.value = "";
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD");
    if (!res.ok) throw new Error("HTTP " + res.status);
    const j = await res.json();
    if (j.result !== "success" || !j.rates) throw new Error("汇率数据格式异常");
    rates.value = j.rates;
    updatedAt.value = j.time_last_update_unix
      ? j.time_last_update_unix * 1000
      : Date.now();
  } catch (e: any) {
    errorMsg.value = "获取汇率失败：" + (e?.message || e);
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  fetchRates();
  document.addEventListener("mousedown", handleClickOutside);
});
onBeforeUnmount(() => document.removeEventListener("mousedown", handleClickOutside));
</script>

<style scoped>
.fx-tool {
  padding: 10px 12px 4px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

/* 金额卡片 */
.amount-card {
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  border-radius: 16px;
  padding: 12px 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.8);
}
.amount-label {
  font-size: 12px;
  color: #8a8a8a;
  margin-bottom: 4px;
  font-weight: 600;
}
.amount-input {
  width: 100%;
  border: none;
  outline: none;
  background: transparent;
  font-size: 30px;
  font-weight: 700;
  color: #1c1c1e;
  font-family: "SF Mono", Menlo, Consolas, monospace;
}

/* 货币选择行 */
.cur-row {
  display: flex;
  align-items: flex-end;
  gap: 10px;
}
.cur-box {
  flex: 1;
  min-width: 0;
}
.cur-label {
  font-size: 12px;
  color: #8a8a8a;
  margin-bottom: 4px;
  font-weight: 600;
  padding-left: 2px;
}

/* 自定义下拉框（参考 PingTool 风格） */
.custom-select {
  position: relative;
  min-width: 0;
}
.select-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 12px 14px;
  border: 0.5px solid rgba(255, 255, 255, 0.9);
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.85), rgba(245, 245, 247, 0.95));
  cursor: pointer;
  transition: all 0.22s cubic-bezier(0.34, 1.4, 0.64, 1);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.8) inset, 0 2px 8px rgba(0, 0, 0, 0.06);
  user-select: none;
}
.select-trigger:hover {
  border-color: rgba(0, 122, 255, 0.3);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 1) inset, 0 4px 14px rgba(0, 122, 255, 0.14);
}
.select-trigger.open {
  border-color: rgba(0, 122, 255, 0.45);
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.15), 0 1px 0 rgba(255, 255, 255, 1) inset, 0 6px 20px rgba(0, 122, 255, 0.12);
}
.trigger-text {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  overflow: hidden;
}
.cc-code {
  font-size: 15px;
  font-weight: 700;
  font-family: "SF Mono", Menlo, Consolas, monospace;
  color: #1c1c1e;
}
.cc-name {
  font-size: 12px;
  color: #8a8a8a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.chevron {
  color: #007aff;
  transition: transform 0.25s cubic-bezier(0.34, 1.4, 0.64, 1);
  flex-shrink: 0;
}
.chevron.open {
  transform: rotate(180deg);
}
.dropdown-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: 100;
  max-height: 240px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 122, 255, 0.35) transparent;
  padding: 4px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 0.5px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1), 0 2px 8px rgba(0, 0, 0, 0.04);
}
.dropdown-panel::-webkit-scrollbar {
  width: 6px;
}
.dropdown-panel::-webkit-scrollbar-track {
  background: transparent;
  margin: 4px 0;
}
.dropdown-panel::-webkit-scrollbar-thumb {
  background: rgba(0, 122, 255, 0.3);
  border-radius: 6px;
  transition: background 0.2s;
}
.dropdown-panel::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 122, 255, 0.5);
}
.dropdown-item {
  display: flex;
  align-items: baseline;
  gap: 6px;
  padding: 10px 14px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s;
}
.dropdown-item:hover {
  background: rgba(0, 122, 255, 0.08);
}
.dropdown-item.selected {
  background: rgba(0, 122, 255, 0.12);
}
.dropdown-item.selected .cc-code,
.dropdown-item.selected .cc-name {
  color: #007aff;
}
.dropdown-enter-active {
  transition: all 0.22s cubic-bezier(0.34, 1.4, 0.64, 1);
}
.dropdown-leave-active {
  transition: all 0.16s ease-in;
}
.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.96);
}

.swap-btn {
  flex-shrink: 0;
  width: 42px;
  height: 42px;
  margin-top: 0;
  border-radius: 50%;
  border: 0.5px solid rgba(0, 122, 255, 0.2);
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.2s, background 0.2s;
}
.swap-btn:active:not(:disabled) {
  transform: rotate(180deg) scale(0.92);
}
.swap-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

/* 结果卡片 */
.result-card {
  background: linear-gradient(
    135deg,
    rgba(0, 122, 255, 0.12),
    rgba(0, 206, 201, 0.12)
  );
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 0.5px solid rgba(255, 255, 255, 0.5);
  border-radius: 18px;
  padding: 18px 16px;
  text-align: center;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.08);
}
.result-label {
  font-size: 13px;
  color: #6a6a6a;
  font-weight: 600;
}
.result-value {
  font-size: 34px;
  font-weight: 700;
  color: #007aff;
  margin: 6px 0 4px;
  word-break: break-all;
  font-family: "SF Mono", Menlo, Consolas, monospace;
}
.rate-line {
  font-size: 12.5px;
  color: #8a8a8a;
}

/* 状态栏 */
.status-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px;
}
.status {
  font-size: 12px;
  color: #8a8a8a;
  display: flex;
  align-items: center;
  gap: 6px;
}
.status.err {
  color: #e0533d;
}
.refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0.5px solid rgba(0, 0, 0, 0.1);
  background: rgba(255, 255, 255, 0.7);
  color: #007aff;
  font-size: 13px;
  font-weight: 600;
  padding: 7px 14px;
  border-radius: 12px;
  cursor: pointer;
  transition: background 0.2s;
}
.refresh-btn:active:not(:disabled) {
  transform: scale(0.96);
}
.refresh-btn:disabled {
  opacity: 0.5;
  cursor: default;
}

.data-source {
  text-align: center;
  font-size: 11px;
  color: #aaa;
  margin-top: 4px;
}

.spinner-xs {
  width: 12px;
  height: 12px;
  border: 2px solid rgba(0, 0, 0, 0.15);
  border-top-color: #007aff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
