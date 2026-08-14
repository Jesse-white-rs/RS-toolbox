<template>
  <TwoPage title="局域网 IP 扫描">
    <template #left>
      <div class="panel">
        <div class="glass-card">
          <div class="card-topbar">
            <div class="top-left">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#00b894" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01M18 12h.01"/></svg>
              <span>子网扫描</span>
            </div>
            <button class="auto-btn" @click="detectSubnet" :disabled="loading">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="6" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              自动检测
            </button>
          </div>

          <div class="input-group">
            <input
              v-model="subnet"
              class="subnet-input"
              placeholder="网段前缀，如 192.168.1."
              @keyup.enter="doScan"
              spellcheck="false"
            />
            <button class="btn-primary" @click="doScan" :disabled="loading">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              {{ loading ? '扫描中...' : '扫描' }}
            </button>
          </div>

          <div class="section-label">常用网段</div>
          <div class="preset-row">
            <span v-for="p in presets" :key="p" class="preset-chip" @click="subnet = p; doScan()">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/><line x1="6" y1="12" x2="18" y2="12"/></svg>
              {{ p }}
            </span>
          </div>

          <div class="section-label">快速操作</div>
          <div class="quick-actions">
            <div class="action-item" @click="doPing('192.168.1.1')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/></svg>
              路由器 (.1)
            </div>
            <div class="action-item" @click="doPing('192.168.0.1')">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="6" width="20" height="12" rx="2"/></svg>
              路由器 (.0.1)
            </div>
            <div class="action-item" @click="doCopyGateway">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/></svg>
              复制网关地址
            </div>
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
              <span>扫描结果 <template v-if="results.length">（{{ results.length }} 台在线）</template></span>
            </div>
            <button
              v-if="results.length"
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
            <p>正在扫描 {{ subnet }}...</p>
            <p class="progress-text">{{ scanProgress }}</p>
            <div class="progress-bar">
              <div class="progress-fill" :style="{ width: (scanPercent * 100) + '%' }"></div>
            </div>
          </div>

          <!-- 结果列表 -->
          <div v-else-if="results.length" class="result-list">
            <div v-for="ip in results" :key="ip" class="ip-item">
              <div class="ip-dot"></div>
              <span class="ip-addr">{{ ip }}</span>
              <button class="copy-ip-btn" @click="copyIP(ip)" title="复制IP">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
              </button>
            </div>
          </div>

          <!-- 空结果 -->
          <div v-else-if="scanned" class="empty-state">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.08)" stroke-width="1.3"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>
            <p>未发现活动设备</p>
          </div>

          <!-- 错误 -->
          <div v-else-if="error" class="error-state">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="rgba(255,59,48,0.25)" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
            <p>{{ error }}</p>
          </div>

          <!-- 空状态 -->
          <div v-else class="empty-state">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.1)" stroke-width="1.3"><rect x="2" y="6" width="20" height="12" rx="2"/><line x1="6" y1="12" x2="12" y2="12"/><line x1="15" y1="12" x2="18" y2="12"/></svg>
            <p>输入子网前缀<br>扫描局域网内在线设备</p>
          </div>
        </div>
      </div>
    </template>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, onUnmounted } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'

const subnet = ref('192.168.1.')
const results = ref<string[]>([])
const error = ref('')
const loading = ref(false)
const copied = ref(false)
const scanned = ref(false)
const scanProgress = ref('')
const scanPercent = ref(0)
let progressTimer: any = null

const API_BASE = 'http://127.0.0.1:1494'

const presets = ['192.168.1.', '192.168.0.', '10.0.0.', '172.16.0.']

function startProgress() {
  scanPercent.value = 0
  scanProgress.value = '正在初始化...'
  let elapsed = 0
  progressTimer = setInterval(() => {
    elapsed += 0.2
    const p = Math.min(elapsed / 10, 0.95)
    scanPercent.value = p
    const current = Math.floor(p * 254)
    scanProgress.value = `已扫描 ${current}/254`
  }, 200)
}

function stopProgress() {
  if (progressTimer) {
    clearInterval(progressTimer)
    progressTimer = null
  }
  scanPercent.value = 1
  scanProgress.value = '扫描完成'
}

onUnmounted(() => {
  stopProgress()
})

async function doScan() {
  error.value = ''
  results.value = []
  scanned.value = false
  if (!subnet.value.trim() || !subnet.value.endsWith('.')) {
    error.value = '请输入正确的网段前缀（以 . 结尾）'
    return
  }

  loading.value = true
  startProgress()
  try {
    const resp = await fetch(`${API_BASE}/api/scan-lan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subnet: subnet.value.trim() })
    })
    // 后端返回可能是JSON字符串格式
    const text = await resp.text()
    let data: any
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
    if (typeof data === 'object' && data.available_ips) {
      results.value = data.available_ips
    } else if (Array.isArray(data)) {
      results.value = data
    } else if (data.error) {
      error.value = data.error
    }
    scanned.value = true
  } catch {
    error.value = '无法连接后端服务，请确保服务已启动'
  } finally {
    stopProgress()
    loading.value = false
  }
}

async function detectSubnet() {
  try {
    const resp = await fetch(`${API_BASE}/api/pc-info`)
    const data = await resp.json()
    if (data.code === 0 && data.data?.ip) {
      const ip = data.data.ip
      const parts = ip.split('.')
      if (parts.length === 4) {
        subnet.value = `${parts[0]}.${parts[1]}.${parts[2]}.`
        doScan()
      }
    }
  } catch {
    error.value = '无法获取本机 IP，请手动输入网段'
  }
}

async function doPing(ip: string) {
  try {
    const resp = await fetch(`${API_BASE}/api/ping`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ host: ip, count: 1, timeout: 1, size: 32 })
    })
    const data = await resp.json()
    if (data.success) {
      const msg = data.data.stats['接收'] > 0 ? `${ip} 可达 ✅` : `${ip} 不可达 ❌`
      error.value = ''
      alert(msg)
    }
  } catch {
    error.value = 'Ping 失败'
  }
}

async function doCopyGateway() {
  try {
    const resp = await fetch(`${API_BASE}/api/pc-info`)
    const data = await resp.json()
    if (data.code === 0 && data.data?.ip) {
      const ip = data.data.ip
      const parts = ip.split('.')
      if (parts.length === 4) {
        // 尝试常见网关
        const gateways = [
          `${parts[0]}.${parts[1]}.${parts[2]}.1`,
          `${parts[0]}.${parts[1]}.${parts[2]}.254`,
        ]
        await navigator.clipboard.writeText(gateways[0])
        alert(`已复制网关地址: ${gateways[0]}`)
      }
    }
  } catch {
    error.value = '无法获取网卡信息'
  }
}

const copyResult = () => {
  if (results.value.length) {
    const text = results.value.join('\n')
    navigator.clipboard.writeText(text)
    copied.value = true
    setTimeout(() => (copied.value = false), 1800)
  }
}

const copyIP = (ip: string) => {
  navigator.clipboard.writeText(ip)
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

/* 自动检测按钮 */
.auto-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 12px;
  border: 1px solid rgba(0, 184, 148, 0.25);
  border-radius: 8px;
  background: rgba(0, 184, 148, 0.05);
  color: #00b894;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.auto-btn:hover:not(:disabled) {
  background: rgba(0, 184, 148, 0.12);
  border-color: #00b894;
}
.auto-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.input-group {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  min-width: 0;
}

.subnet-input {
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
.subnet-input::placeholder { color: rgba(60, 60, 67, 0.22); }
.subnet-input:focus {
  background: rgba(118, 118, 128, 0.12);
  box-shadow: 0 0 0 3px rgba(0, 184, 148, 0.1);
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 9px 14px;
  border: none;
  border-radius: 10px;
  background: #00b894;
  color: #fff;
  font-size: 13px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
  flex-shrink: 0;
}
.btn-primary:hover:not(:disabled) {
  background: #00a381;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 184, 148, 0.3);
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
  background: rgba(0, 184, 148, 0.06);
  color: #00b894;
  font-size: 12px;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  cursor: pointer;
  transition: all 0.15s;
  border: 1px solid transparent;
}
.preset-chip:hover {
  background: rgba(0, 184, 148, 0.12);
  border-color: rgba(0, 184, 148, 0.2);
  transform: translateY(-1px);
}

/* 快速操作 */
.quick-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.action-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(118, 118, 128, 0.05);
  font-size: 12px;
  color: #636e72;
  cursor: pointer;
  transition: all 0.15s;
  border: 1px solid transparent;
}
.action-item:hover {
  background: rgba(0, 184, 148, 0.08);
  border-color: rgba(0, 184, 148, 0.15);
  color: #00b894;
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
.icon-btn:hover { background: rgba(0, 122, 255, 0.14); }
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

.result-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 3px;
  scrollbar-width: none;
  -ms-overflow-style: none;
}
.result-list::-webkit-scrollbar { display: none; }

.ip-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(118, 118, 128, 0.05);
  transition: background 0.15s;
}
.ip-item:hover { background: rgba(0, 184, 148, 0.06); }

.ip-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #00b894;
  flex-shrink: 0;
  box-shadow: 0 0 6px rgba(0, 184, 148, 0.4);
}
.ip-addr {
  flex: 1;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  font-size: 13px;
  font-weight: 600;
  color: #2d3436;
}
.copy-ip-btn {
  padding: 4px 6px;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: rgba(60, 60, 67, 0.2);
  cursor: pointer;
  transition: all 0.15s;
}
.copy-ip-btn:hover {
  color: #007aff;
  background: rgba(0, 122, 255, 0.08);
}

/* 进度条 */
.progress-text {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.25);
  margin: 0;
}
.progress-bar {
  width: 200px;
  height: 4px;
  border-radius: 2px;
  background: rgba(118, 118, 128, 0.1);
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  border-radius: 2px;
  background: linear-gradient(90deg, #00b894, #55efc4);
  transition: width 0.3s ease;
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
  border: 3px solid rgba(0, 184, 148, 0.15);
  border-top-color: #00b894;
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
