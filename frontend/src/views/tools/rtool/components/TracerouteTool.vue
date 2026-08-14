<template>
  <TwoPage title="Traceroute 路由追踪">
    <template #left>
      <div class="panel">
        <div class="glass-card">
          <div class="card-topbar">
            <div class="top-left">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#e17055"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <circle cx="5" cy="12" r="2" />
                <circle cx="12" cy="5" r="2" />
                <circle cx="19" cy="12" r="2" />
                <path d="M7 10.5l3.5-4" />
                <path d="M10.5 6l3.5 4.5" />
                <path d="M14 10.5l3.5 1" />
              </svg>
              <span>路由追踪</span>
            </div>
          </div>

          <div class="input-group">
            <input
              v-model="host"
              class="host-input"
              placeholder="输入域名或 IP，如 14.215.177.38"
              @keyup.enter="doTrace"
              spellcheck="false"
            />
            <button class="btn-primary" @click="doTrace" :disabled="loading">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M5 12h14" />
                <path d="M12 5l7 7-7 7" />
              </svg>
              {{ loading ? "追踪中..." : "追踪" }}
            </button>
          </div>

          <div class="section-label">参数设置</div>
          <div class="options-row">
            <div class="opt-item">
              <label>追踪到第几跳</label>
              <div class="custom-select" ref="maxHopsSelectRef">
                <div class="select-trigger" :class="{ open: maxHopsOpen }" @click="maxHopsOpen = !maxHopsOpen">
                  <span>{{ maxHops }}</span>
                  <svg class="chevron" :class="{ open: maxHopsOpen }" width="12" height="7" viewBox="0 0 12 7" fill="none">
                    <path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </div>
                <Transition name="dropdown">
                  <div v-if="maxHopsOpen" class="dropdown-panel">
                    <div
                      v-for="v in [3, 5, 10, 15, 20, 30]"
                      :key="v"
                      class="dropdown-item"
                      :class="{ selected: maxHops === v }"
                      @click="maxHops = v; maxHopsOpen = false"
                    >{{ v }}</div>
                  </div>
                </Transition>
              </div>
            </div>
            <div class="opt-item">
              <label>超时(s)</label>
              <div class="custom-select" ref="timeoutSelectRef">
                <div class="select-trigger" :class="{ open: timeoutOpen }" @click="timeoutOpen = !timeoutOpen">
                  <span>{{ timeout }}</span>
                  <svg class="chevron" :class="{ open: timeoutOpen }" width="12" height="7" viewBox="0 0 12 7" fill="none">
                    <path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </div>
                <Transition name="dropdown">
                  <div v-if="timeoutOpen" class="dropdown-panel">
                    <div
                      v-for="v in [1, 2, 3, 5]"
                      :key="v"
                      class="dropdown-item"
                      :class="{ selected: timeout === v }"
                      @click="timeout = v; timeoutOpen = false"
                    >{{ v }}</div>
                  </div>
                </Transition>
              </div>
            </div>
          </div>

          <div class="section-label">常用目标</div>
          <div class="preset-row">
            <span
              v-for="p in presets"
              :key="p.label"
              class="preset-chip"
              @click="
                host = p.host;
                doTrace();
              "
            >
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              >
                <circle cx="12" cy="12" r="10" />
                <path d="M2 12h20" />
                <path
                  d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"
                />
              </svg>
              {{ p.label }}
            </span>
          </div>
        </div>
      </div>
    </template>
    <template #right>
      <div class="panel">
        <div class="glass-card result-card">
          <div class="card-topbar">
            <div class="top-left">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#6c5ce7"
                stroke-width="2"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="11 9 14 12 11 15" />
              </svg>
              <span>追踪结果</span>
            </div>
            <button
              v-if="result"
              class="icon-btn copy-btn"
              @click="copyResult"
              :class="{ copied: copied }"
              title="复制结果"
            >
              <svg
                v-if="!copied"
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
              <svg
                v-else
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
              {{ copied ? "已复制" : "复制" }}
            </button>
          </div>

          <!-- 加载中 -->
          <div v-if="loading" class="loading-state">
            <div class="spinner"></div>
            <p>正在追踪到 {{ host }} 的路由...</p>
          </div>

          <!-- 追踪结果 -->
          <div v-else-if="result" class="result-list">
            <div
              v-for="hop in result.hops"
              :key="hop.hop"
              class="hop-item"
              :class="{ timeout: hop.status === 'timeout' }"
            >
              <div class="hop-num">{{ hop.hop }}</div>
              <div class="hop-info">
                <span class="hop-ip">{{ hop.ip }}</span>
                <span v-if="hop.times.length" class="hop-times">
                  <span v-for="(t, i) in hop.times" :key="i" class="time-tag"
                    >{{ t }}ms</span
                  >
                </span>
                <span v-else class="hop-timeout-tag">请求超时</span>
              </div>
            </div>
          </div>

          <!-- 错误 -->
          <div v-else-if="error" class="error-state">
            <svg
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="rgba(255,59,48,0.25)"
              stroke-width="1.5"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            <p>{{ error }}</p>
          </div>

          <!-- 空状态 -->
          <div v-else class="empty-state">
            <svg
              width="44"
              height="44"
              viewBox="0 0 24 24"
              fill="none"
              stroke="rgba(60,60,67,0.1)"
              stroke-width="1.3"
              stroke-linecap="round"
              stroke-linejoin="round"
            >
              <circle cx="5" cy="12" r="2" />
              <circle cx="12" cy="5" r="2" />
              <circle cx="19" cy="12" r="2" />
              <circle cx="12" cy="19" r="2" />
              <path d="M7 10.5l3.5-3.5" />
              <path d="M10.5 6.5l3.5 4.5" />
              <path d="M14 11l3.5 1" />
              <path d="M12 14v3.5" />
            </svg>
            <p>输入目标地址<br />追踪数据包路由路径</p>
          </div>
        </div>
      </div>
    </template>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, onMounted, onBeforeUnmount } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

interface Hop {
  hop: number;
  ip: string;
  times: number[];
  status: string;
}

const host = ref("");
const maxHops = ref(10);
const timeout = ref(3);
const loading = ref(false);
const copied = ref(false);
const result = ref<{ host: string; hops: Hop[] } | null>(null);
const error = ref("");

const maxHopsOpen = ref(false);
const timeoutOpen = ref(false);
const maxHopsSelectRef = ref<HTMLElement | null>(null);
const timeoutSelectRef = ref<HTMLElement | null>(null);

function handleClickOutside(e: MouseEvent) {
  const target = e.target as Node;
  if (maxHopsSelectRef.value && !maxHopsSelectRef.value.contains(target)) {
    maxHopsOpen.value = false;
  }
  if (timeoutSelectRef.value && !timeoutSelectRef.value.contains(target)) {
    timeoutOpen.value = false;
  }
}

onMounted(() => document.addEventListener("mousedown", handleClickOutside));
onBeforeUnmount(() => document.removeEventListener("mousedown", handleClickOutside));

const API_BASE = "http://127.0.0.1:1494";

const presets = [
  { label: "百度", host: "baidu.com" },
  { label: "Google", host: "google.com" },
  { label: "8.8.8.8", host: "8.8.8.8" },
  { label: "1.1.1.1", host: "1.1.1.1" },
  { label: "淘宝", host: "taobao.com" },
];

async function doTrace() {
  error.value = "";
  result.value = null;
  if (!host.value.trim()) {
    error.value = "请输入目标地址";
    return;
  }

  loading.value = true;
  try {
    const resp = await fetch(`${API_BASE}/api/traceroute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        host: host.value.trim(),
        maxHops: maxHops.value,
        timeout: timeout.value,
      }),
    });
    const data = await resp.json();
    if (data.success) {
      result.value = data.data;
    } else {
      error.value = data.message || "Traceroute 失败";
    }
  } catch {
    error.value = "无法连接后端服务，请确保服务已启动";
  } finally {
    loading.value = false;
  }
}

const copyResult = () => {
  if (result.value) {
    const lines = [`Traceroute 到 ${result.value.host}:`];
    for (const hop of result.value.hops) {
      const times = hop.times.length
        ? hop.times.map((t) => `${t}ms`).join("  ")
        : "请求超时";
      lines.push(`  ${hop.hop}  ${hop.ip}  ${times}`);
    }
    navigator.clipboard.writeText(lines.join("\n"));
    copied.value = true;
    setTimeout(() => (copied.value = false), 1800);
  }
};
</script>

<style scoped>
.panel {
  padding: 10px;
  height: 75vh;
  display: flex;
  flex-direction: column;
}

.glass-card {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 18px;
  padding: 16px;
  box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.7),
    0 6px 24px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: hidden;
  min-width: 0;
}

.card-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 0.5px solid rgba(0, 0, 0, 0.05);
}
.top-left {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #3a3a3c;
}

.input-group {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  min-width: 0;
}

.host-input {
  flex: 1;
  min-width: 0;
  padding: 10px 14px;
  border: none;
  border-radius: 10px;
  background: rgba(118, 118, 128, 0.07);
  font-size: 15px;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  outline: none;
  color: #1d1d1f;
  transition: all 0.25s;
}
.host-input::placeholder {
  color: rgba(60, 60, 67, 0.22);
}
.host-input:focus {
  background: rgba(118, 118, 128, 0.12);
  box-shadow: 0 0 0 3px rgba(225, 112, 85, 0.1);
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 9px 14px;
  border: none;
  border-radius: 10px;
  background: #e17055;
  color: #fff;
  font-size: 13px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  flex-shrink: 0;
}
.btn-primary:hover:not(:disabled) {
  background: #d35400;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(225, 112, 85, 0.3);
}
.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.section-label {
  font-size: 11px;
  font-weight: 650;
  color: rgba(60, 60, 67, 0.3);
  text-transform: uppercase;
  letter-spacing: 0.4px;
  margin-bottom: 8px;
}

.options-row {
  display: flex;
  gap: 10px;
  margin-bottom: 14px;
}
.opt-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}
.opt-item label {
  font-size: 11px;
  font-weight: 600;
  color: rgba(60, 60, 67, 0.45);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding-left: 2px;
}
.opt-item select {
  padding: 10px 34px 10px 14px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 14px;
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.85), rgba(245, 245, 247, 0.95)),
    url("data:image/svg+xml,%3Csvg width='12' height='7' viewBox='0 0 12 7' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23e17055' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 12px center;
  font-size: 14px;
  font-weight: 550;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  outline: none;
  cursor: pointer;
  color: #1d1d1f;
  appearance: none;
  transition: all 0.22s cubic-bezier(0.34, 1.4, 0.64, 1);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 0.8) inset,
    0 2px 8px rgba(0, 0, 0, 0.06);
}
.opt-item select:hover {
  background:
    linear-gradient(180deg, rgba(255, 255, 255, 0.95), rgba(248, 248, 252, 0.98)),
    url("data:image/svg+xml,%3Csvg width='12' height='7' viewBox='0 0 12 7' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23e17055' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 12px center;
  border-color: rgba(225, 112, 85, 0.3);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 1) inset,
    0 4px 14px rgba(225, 112, 85, 0.14);
}
.opt-item select:focus {
  border-color: rgba(225, 112, 85, 0.45);
  background: #fff;
  box-shadow:
    0 0 0 3px rgba(225, 112, 85, 0.15),
    0 1px 0 rgba(255, 255, 255, 1) inset,
    0 6px 20px rgba(225, 112, 85, 0.12);
}
.opt-item select option {
  padding: 10px 14px;
  font-size: 14px;
  font-weight: 500;
  background: #fff;
  color: #2d3436;
  font-family: -apple-system, "SF Pro Text", "Segoe UI", sans-serif;
}

.custom-select {
  position: relative;
}
.select-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 10px 14px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.85), rgba(245, 245, 247, 0.95));
  font-size: 14px;
  font-weight: 550;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  color: #1d1d1f;
  cursor: pointer;
  transition: all 0.22s cubic-bezier(0.34, 1.4, 0.64, 1);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.8) inset, 0 2px 8px rgba(0, 0, 0, 0.06);
  user-select: none;
}
.select-trigger:hover {
  border-color: rgba(225, 112, 85, 0.3);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 1) inset, 0 4px 14px rgba(225, 112, 85, 0.14);
}
.select-trigger.open {
  border-color: rgba(225, 112, 85, 0.45);
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 0 0 3px rgba(225, 112, 85, 0.15), 0 1px 0 rgba(255, 255, 255, 1) inset, 0 6px 20px rgba(225, 112, 85, 0.12);
}
.chevron {
  color: #e17055;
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
  padding: 4px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 0.5px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1), 0 2px 8px rgba(0, 0, 0, 0.04);
}
.dropdown-item {
  padding: 9px 14px;
  border-radius: 10px;
  font-size: 14px;
  font-weight: 550;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  color: #2d3436;
  cursor: pointer;
  transition: all 0.15s;
}
.dropdown-item:hover {
  background: rgba(225, 112, 85, 0.08);
  color: #e17055;
}
.dropdown-item.selected {
  background: rgba(225, 112, 85, 0.12);
  color: #e17055;
  font-weight: 650;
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

.preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}
.preset-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 13px;
  border-radius: 20px;
  background: rgba(225, 112, 85, 0.06);
  color: #e17055;
  font-size: 12px;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  cursor: pointer;
  transition: all 0.15s;
  border: 1px solid transparent;
}
.preset-chip:hover {
  background: rgba(225, 112, 85, 0.12);
  border-color: rgba(225, 112, 85, 0.2);
  transform: translateY(-1px);
}

/* 图标按钮 */
.icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 10px;
  border: none;
  border-radius: 8px;
  background: rgba(0, 122, 255, 0.08);
  color: #007aff;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.icon-btn:hover {
  background: rgba(0, 122, 255, 0.14);
}
.icon-btn:active {
  transform: scale(0.93);
}
.copy-btn.copied {
  color: #34c759;
  background: rgba(52, 199, 89, 0.08);
}

/* 结果卡片 */
.result-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.result-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.result-list::-webkit-scrollbar {
  display: none;
}

.hop-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(118, 118, 128, 0.05);
  transition: background 0.15s;
}
.hop-item:hover {
  background: rgba(108, 92, 231, 0.06);
}
.hop-item.timeout {
  opacity: 0.55;
  background: rgba(255, 59, 48, 0.04);
}

.hop-num {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: linear-gradient(135deg, #6c5ce7, #a29bfe);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
}
.hop-item.timeout .hop-num {
  background: linear-gradient(135deg, #b2bec3, #dfe6e9);
}

.hop-info {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  flex: 1;
  min-width: 0;
}
.hop-ip {
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  font-size: 13px;
  font-weight: 600;
  color: #2d3436;
  flex-shrink: 0;
}
.hop-times {
  display: flex;
  gap: 4px;
}
.time-tag {
  padding: 2px 7px;
  border-radius: 5px;
  background: rgba(108, 92, 231, 0.08);
  font-size: 11px;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  color: #6c5ce7;
  font-weight: 500;
}
.hop-timeout-tag {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.3);
  font-weight: 500;
}

/* 加载中 */
.loading-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 50px 0;
  gap: 12px;
  flex: 1;
}
.loading-state p {
  margin: 0;
  font-size: 13px;
  color: rgba(60, 60, 67, 0.35);
}
.spinner {
  width: 28px;
  height: 28px;
  border: 3px solid rgba(108, 92, 231, 0.15);
  border-top-color: #6c5ce7;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* 错误 */
.error-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 50px 0;
  gap: 10px;
  flex: 1;
}
.error-state p {
  color: #d63031;
  font-size: 13px;
  margin: 0;
  text-align: center;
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
  font-size: 13px;
  color: rgba(60, 60, 67, 0.28);
  line-height: 1.6;
  margin: 0;
}
</style>
