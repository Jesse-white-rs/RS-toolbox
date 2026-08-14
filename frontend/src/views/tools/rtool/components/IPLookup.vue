<template>
  <TwoPage title="IP 查询">
    <template #left>
      <div class="panel">
        <div class="glass-card">
          <div class="card-topbar">
            <div class="top-left">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#6c5ce7" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <span>IP 查询</span>
            </div>
            <button class="my-ip-btn" @click="getMyIP" :disabled="loading">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="6" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
              我的 IP
            </button>
          </div>

          <div class="input-group">
            <input
              v-model="ip"
              class="ip-input"
              placeholder="输入 IP 地址，如 8.8.8.8"
              @keyup.enter="lookup"
              spellcheck="false"
            />
            <button class="btn-primary" @click="lookup" :disabled="loading">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              {{ loading ? '查询中...' : '查询' }}
            </button>
          </div>

          <!-- 快捷 DNS -->
          <div class="section-label">常用 DNS</div>
          <div class="preset-row">
            <span v-for="p in presets" :key="p" class="preset-chip" @click="ip = p; lookup()">
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>
              {{ p }}
            </span>
          </div>

          <div v-if="myIP" class="my-ip-banner">
            <span>我的公网 IP：<code>{{ myIP }}</code></span>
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
              <span>查询结果</span>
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
            <p>正在查询...</p>
          </div>

          <!-- 查询结果 -->
          <div v-else-if="result" class="result-list">
            <div class="result-item" v-for="(v, k) in result" :key="k">
              <span class="rkey">{{ k }}</span>
              <span class="rval">{{ v }}</span>
            </div>
          </div>

          <!-- 错误 -->
          <div v-else-if="error" class="error-state">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="rgba(255,59,48,0.25)" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
            <p>{{ error }}</p>
          </div>

          <!-- 空状态 -->
          <div v-else class="empty-state">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.1)" stroke-width="1.3"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>
            <p>输入 IP 地址<br>查询归属信息</p>
          </div>
        </div>
      </div>
    </template>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'

const ip = ref('')
const result = ref<Record<string, string> | null>(null)
const error = ref('')
const myIP = ref('')
const loading = ref(false)
const copied = ref(false)

const presets = ['8.8.8.8', '1.1.1.1', '114.114.114.114', '223.5.5.5']

function isValidIP(s: string): boolean {
  const ipv4 = /^(\d{1,3}\.){3}\d{1,3}$/
  const ipv6 = /^([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$/
  return ipv4.test(s) || ipv6.test(s)
}

function isPrivate(ipStr: string): string | null {
  const parts = ipStr.split('.').map(Number)
  if (parts[0] === 10) return 'A类私有地址 (10.0.0.0/8)'
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return 'B类私有地址 (172.16.0.0/12)'
  if (parts[0] === 192 && parts[1] === 168) return 'C类私有地址 (192.168.0.0/16)'
  if (parts[0] === 127) return '回环地址 (127.0.0.0/8)'
  return null
}

async function lookup() {
  error.value = ''
  result.value = null
  if (!ip.value) { error.value = '请输入 IP 地址'; return }
  if (!isValidIP(ip.value)) { error.value = '无效的 IP 地址格式'; return }

  const priv = isPrivate(ip.value)
  if (priv) {
    result.value = {
      'IP地址': ip.value,
      '类型': priv,
      '归属': '本地/局域网',
      '运营商': '--',
      '国家': '局域网',
      '备注': '此为私有地址，无法在公网路由'
    }
    return
  }

  loading.value = true
  try {
    const resp = await fetch(`http://ip-api.com/json/${ip.value}?lang=zh-CN&fields=country,regionName,city,isp,org,as,lat,lon,timezone`)
    const data = await resp.json()
    if (data.country) {
      result.value = {
        '国家': data.country,
        '地区': data.regionName || '--',
        '城市': data.city || '--',
        '运营商': data.isp || '--',
        '组织': data.org || '--',
        'AS': data.as || '--',
        '经纬度': data.lat && data.lon ? `${data.lat}, ${data.lon}` : '--',
        '时区': data.timezone || '--',
      }
    } else {
      error.value = '查询失败，请稍后重试'
    }
  } catch {
    result.value = {
      'IP地址': ip.value,
      '备注': '无法连接查询服务，请检查网络',
      '提示': '确保终端可以访问外网'
    }
  } finally {
    loading.value = false
  }
}

async function getMyIP() {
  error.value = ''
  loading.value = true
  try {
    const resp = await fetch('https://api.ipify.org?format=json')
    const data = await resp.json()
    myIP.value = data.ip
    ip.value = data.ip
    await lookup()
  } catch {
    error.value = '获取本机 IP 失败，请检查网络'
  } finally {
    loading.value = false
  }
}

const copyResult = () => {
  if (result.value) {
    const text = Object.entries(result.value).map(([k, v]) => `${k}: ${v}`).join('\n')
    navigator.clipboard.writeText(text)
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

/* ====== 玻璃卡片 ====== */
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

/* ====== 卡片顶栏 ====== */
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

/* ====== 我的 IP 按钮 ====== */
.my-ip-btn {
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
.my-ip-btn:hover:not(:disabled) {
  background: rgba(0, 184, 148, 0.12);
  border-color: #00b894;
}
.my-ip-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* ====== 输入组 ====== */
.input-group {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
  min-width: 0;
}

/* ====== IP 输入框 ====== */
.ip-input {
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
.ip-input::placeholder {
  color: rgba(60, 60, 67, 0.22);
}
.ip-input:focus {
  background: rgba(118, 118, 128, 0.12);
  box-shadow: 0 0 0 3px rgba(108, 92, 231, 0.1);
}

/* ====== 主按钮 ====== */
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

/* ====== 分组标题 ====== */
.section-label {
  font-size: 11px;
  font-weight: 650;
  color: rgba(60, 60, 67, 0.3);
  text-transform: uppercase;
  letter-spacing: 0.4px;
  margin-bottom: 8px;
}

/* ====== 预设 IP 标签 ====== */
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

/* ====== 我的 IP 横幅 ====== */
.my-ip-banner {
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(0, 184, 148, 0.06);
  border: 1px solid rgba(0, 184, 148, 0.12);
  font-size: 12px;
  color: #636e72;
}
.my-ip-banner code {
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  color: #00b894;
  font-weight: 600;
  font-size: 12px;
}

/* ====== 图标按钮 ====== */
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

/* ====== 结果卡片 ====== */
.result-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ====== 加载中 ====== */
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
  to { transform: rotate(360deg); }
}

/* ====== 结果列表 ====== */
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
.result-item {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(118, 118, 128, 0.05);
  font-size: 13px;
  transition: background 0.15s;
}
.result-item:hover {
  background: rgba(108, 92, 231, 0.06);
}
.rkey {
  color: rgba(60, 60, 67, 0.4);
  min-width: 60px;
  font-weight: 500;
  font-size: 12px;
  flex-shrink: 0;
}
.rval {
  color: #2d3436;
  flex: 1;
  word-break: break-all;
  font-weight: 500;
  font-family: 'SF Mono', 'Menlo', 'Consolas', monospace;
  font-size: 12.5px;
}

/* ====== 错误状态 ====== */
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

/* ====== 空状态 ====== */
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
