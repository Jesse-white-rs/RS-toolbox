<template>
  <TwoPage title="Ping 诊断">
    <template #left>
      <div class="panel">
        <div class="glass-card">
          <div class="card-topbar">
            <div class="top-left">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6c5ce7" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
              <span>Ping 设置</span>
            </div>
          </div>

          <div class="input-group">
            <input
              v-model="host"
              class="host-input"
              placeholder="输入域名或 IP，如 baidu.com"
              @keyup.enter="doPing"
              spellcheck="false"
            />
            <button class="btn-primary" @click="doPing" :disabled="loading">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
              {{ loading ? 'Ping中...' : 'Ping' }}
            </button>
          </div>

          <div class="section-label">参数设置</div>
          <div class="options-row">
            <div class="opt-item">
              <label>次数</label>
              <div class="custom-select" ref="countSelectRef">
                <div class="select-trigger" :class="{ open: countOpen }" @click="countOpen = !countOpen">
                  <span>{{ count }}</span>
                  <svg class="chevron" :class="{ open: countOpen }" width="12" height="7" viewBox="0 0 12 7" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </div>
                <Transition name="dropdown">
                  <div v-if="countOpen" class="dropdown-panel">
                    <div v-for="v in [1, 4, 10, 20, 50]" :key="v" class="dropdown-item" :class="{ selected: count === v }" @click="count = v; countOpen = false">{{ v }}</div>
                  </div>
                </Transition>
              </div>
            </div>
            <div class="opt-item">
              <label>超时(s)</label>
              <div class="custom-select" ref="timeoutSelectRef">
                <div class="select-trigger" :class="{ open: timeoutOpen }" @click="timeoutOpen = !timeoutOpen">
                  <span>{{ timeout }}</span>
                  <svg class="chevron" :class="{ open: timeoutOpen }" width="12" height="7" viewBox="0 0 12 7" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </div>
                <Transition name="dropdown">
                  <div v-if="timeoutOpen" class="dropdown-panel">
                    <div v-for="v in [1, 2, 3, 5, 10]" :key="v" class="dropdown-item" :class="{ selected: timeout === v }" @click="timeout = v; timeoutOpen = false">{{ v }}</div>
                  </div>
                </Transition>
              </div>
            </div>
            <div class="opt-item">
              <label>包大小</label>
              <div class="custom-select" ref="sizeSelectRef">
                <div class="select-trigger" :class="{ open: sizeOpen }" @click="sizeOpen = !sizeOpen">
                  <span>{{ size }}</span>
                  <svg class="chevron" :class="{ open: sizeOpen }" width="12" height="7" viewBox="0 0 12 7" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
                </div>
                <Transition name="dropdown">
                  <div v-if="sizeOpen" class="dropdown-panel">
                    <div v-for="v in [32, 64, 128, 256, 512, 1024]" :key="v" class="dropdown-item" :class="{ selected: size === v }" @click="size = v; sizeOpen = false">{{ v }}</div>
                  </div>
                </Transition>
              </div>
            </div>
          </div>

          <div class="section-label">常用目标</div>
          <div class="preset-row">
            <span v-for="p in presets" :key="p" class="preset-chip" @click="host = p; doPing()">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>
              {{ p }}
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
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6c5ce7" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="11 9 14 12 11 15"/></svg>
              <span>Ping 结果</span>
            </div>
            <button
              v-if="result"
              class="icon-btn copy-btn"
              @click="copyResult"
              :class="{ copied: copied }"
              title="复制结果"
            >
              <svg v-if="!copied" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
              <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>
              {{ copied ? '已复制' : '复制' }}
            </button>
          </div>

          <!-- 加载中 -->
          <div v-if="loading" class="loading-state">
            <div class="spinner"></div>
            <p>正在 Ping {{ host }}...</p>
          </div>

          <!-- 统计卡片 -->
          <div v-else-if="result" class="result-area">
            <div class="stats-grid">
              <div class="stat-card" v-for="(s, i) in statCards" :key="i">
                <span class="stat-val">{{ s.value }}</span>
                <span class="stat-label">{{ s.label }}</span>
              </div>
            </div>

            <div class="section-label" style="margin-top:14px">延迟时序</div>
            <div class="times-bar">
              <div
                v-for="(t, i) in result.times"
                :key="i"
                class="time-dot"
                :style="timeBarStyle(t)"
                :title="`第${i+1}次: ${t}ms`"
              >
                <span class="dot-label">{{ t }}ms</span>
              </div>
              <div v-if="!result.times.length" class="empty-hint">无法到达目标主机</div>
            </div>
          </div>

          <!-- 错误 -->
          <div v-else-if="error" class="error-state">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="rgba(255,59,48,0.25)" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
            <p>{{ error }}</p>
          </div>

          <!-- 空状态 -->
          <div v-else class="empty-state">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.1)" stroke-width="1.3"><path d="M12 20V10"/><path d="M18 20V4"/><path d="M6 20v-4"/></svg>
            <p>输入主机地址<br>开始 Ping 测试</p>
          </div>
        </div>
      </div>
    </template>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'

const host = ref('baidu.com')
const count = ref(4)
const timeout = ref(3)
const size = ref(32)
const loading = ref(false)
const copied = ref(false)
const result = ref<{ host: string; count: number; times: number[]; stats: Record<string, string | number> } | null>(null)
const error = ref('')

const countOpen = ref(false)
const timeoutOpen = ref(false)
const sizeOpen = ref(false)
const countSelectRef = ref<HTMLElement | null>(null)
const timeoutSelectRef = ref<HTMLElement | null>(null)
const sizeSelectRef = ref<HTMLElement | null>(null)

function handleClickOutside(e: MouseEvent) {
  const target = e.target as Node
  if (countSelectRef.value && !countSelectRef.value.contains(target)) countOpen.value = false
  if (timeoutSelectRef.value && !timeoutSelectRef.value.contains(target)) timeoutOpen.value = false
  if (sizeSelectRef.value && !sizeSelectRef.value.contains(target)) sizeOpen.value = false
}

onMounted(() => document.addEventListener('mousedown', handleClickOutside))
onBeforeUnmount(() => document.removeEventListener('mousedown', handleClickOutside))

const API_BASE = 'http://127.0.0.1:1494'

const presets = ['baidu.com', 'google.com', '8.8.8.8', '1.1.1.1', 'localhost']

const statCards = computed(() => {
  if (!result.value) return []
  const s = result.value.stats
  const cards: { label: string; value: string }[] = []
  if (s['发送'] !== undefined) cards.push({ label: '发送', value: String(s['发送']) })
  if (s['接收'] !== undefined) cards.push({ label: '接收', value: String(s['接收']) })
  if (s['丢失'] !== undefined) cards.push({ label: '丢失', value: String(s['丢失']) })
  if (s['丢包率']) cards.push({ label: '丢包率', value: String(s['丢包率']) })
  if (s['最短延迟']) cards.push({ label: '最短', value: String(s['最短延迟']) })
  if (s['最长延迟']) cards.push({ label: '最长', value: String(s['最长延迟']) })
  if (s['平均延迟']) cards.push({ label: '平均', value: String(s['平均延迟']) })
  return cards
})

function timeBarStyle(t: number) {
  const max = Math.max(...(result.value!.times), 100)
  const ratio = Math.max((t / max) * 100, 5)
  const hue = 30 - (ratio / 100) * 20 // green-yellow-red
  return {
    width: ratio + '%',
    background: `hsl(${hue}, 90%, 50%)`
  }
}

async function doPing() {
  error.value = ''
  result.value = null
  if (!host.value.trim()) { error.value = '请输入目标地址'; return }

  loading.value = true
  try {
    const resp = await fetch(`${API_BASE}/api/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ host: host.value.trim(), count: count.value, timeout: timeout.value, size: size.value })
    })
    const data = await resp.json()
    if (data.success) {
      result.value = data.data
    } else {
      error.value = data.message || 'Ping 失败'
    }
  } catch {
    error.value = '无法连接后端服务，请确保服务已启动'
  } finally {
    loading.value = false
  }
}

const copyResult = () => {
  if (result.value) {
    const lines = [`Ping ${result.value.host} (${count.value}次):`]
    for (const card of statCards.value) {
      lines.push(`${card.label}: ${card.value}`)
    }
    if (result.value.times.length) {
      lines.push(`延迟序列: ${result.value.times.join('ms, ')}ms`)
    }
    navigator.clipboard.writeText(lines.join('\n'))
    copied.value = true
    setTimeout(() => (copied.value = false), 1800)
  }
}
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
  box-shadow:
    0 0 0 0.5px rgba(255, 255, 255, 0.7),
    0 6px 24px rgba(0, 0, 0, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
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
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  outline: none;
  color: #1d1d1f;
  transition: all 0.25s;
}
.host-input::placeholder {
  color: rgba(60, 60, 67, 0.22);
}
.host-input:focus {
  background: rgba(118, 118, 128, 0.12);
  box-shadow: 0 0 0 3px rgba(108, 92, 231, 0.1);
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 9px 14px;
  border: none;
  border-radius: 10px;
  background: #6c5ce7;
  color: #fff;
  font-size: 13px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  flex-shrink: 0;
}
.btn-primary:hover:not(:disabled) {
  background: #5a4bd1;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(108, 92, 231, 0.3);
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
    url("data:image/svg+xml,%3Csvg width='12' height='7' viewBox='0 0 12 7' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%236c5ce7' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 12px center;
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
    url("data:image/svg+xml,%3Csvg width='12' height='7' viewBox='0 0 12 7' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%236c5ce7' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 12px center;
  border-color: rgba(108, 92, 231, 0.3);
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 1) inset,
    0 4px 14px rgba(108, 92, 231, 0.14);
}
.opt-item select:focus {
  border-color: rgba(108, 92, 231, 0.45);
  background: #fff;
  box-shadow:
    0 0 0 3px rgba(108, 92, 231, 0.15),
    0 1px 0 rgba(255, 255, 255, 1) inset,
    0 6px 20px rgba(108, 92, 231, 0.12);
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
  border-color: rgba(108, 92, 231, 0.3);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 1) inset, 0 4px 14px rgba(108, 92, 231, 0.14);
}
.select-trigger.open {
  border-color: rgba(108, 92, 231, 0.45);
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 0 0 3px rgba(108, 92, 231, 0.15), 0 1px 0 rgba(255, 255, 255, 1) inset, 0 6px 20px rgba(108, 92, 231, 0.12);
}
.chevron {
  color: #6c5ce7;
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
  background: rgba(108, 92, 231, 0.08);
  color: #6c5ce7;
}
.dropdown-item.selected {
  background: rgba(108, 92, 231, 0.12);
  color: #6c5ce7;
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
  background: rgba(108, 92, 231, 0.06);
  color: #6c5ce7;
  font-size: 12px;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  cursor: pointer;
  transition: all 0.15s;
  border: 1px solid transparent;
}
.preset-chip:hover {
  background: rgba(108, 92, 231, 0.12);
  border-color: rgba(108, 92, 231, 0.2);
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
.icon-btn:active { transform: scale(0.93); }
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

.result-area {
  flex: 1;
  overflow-y: auto;
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.result-area::-webkit-scrollbar { display: none; }

.stats-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.stat-card {
  background: rgba(108, 92, 231, 0.05);
  border-radius: 10px;
  padding: 12px 10px;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.stat-val {
  font-size: 20px;
  font-weight: 700;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  color: #6c5ce7;
}
.stat-label {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.35);
  font-weight: 500;
}

.times-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 0;
  flex-wrap: wrap;
}
.time-dot {
  padding: 6px 12px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 48px;
  transition: all 0.15s;
  cursor: default;
}
.time-dot:hover {
  transform: scale(1.08);
}
.dot-label {
  font-size: 11px;
  font-weight: 700;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  color: #fff;
  white-space: nowrap;
}
.empty-hint {
  font-size: 12px;
  color: rgba(60, 60, 67, 0.3);
  padding: 12px;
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
@keyframes spin { to { transform: rotate(360deg); } }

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
