<template>
  <TwoPage title="软件卸载">
    <template #left>
      <div class="panel">
        <div class="glass-card">
          <div class="card-topbar">
            <div class="top-left">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ff6b6b" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
              <span>已安装程序</span>
            </div>
            <button class="refresh-btn" @click="fetchList" :disabled="loading">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
              刷新
            </button>
          </div>

          <div class="input-group">
            <svg class="search-ico" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.35)" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              v-model="keyword"
              class="search-input"
              placeholder="搜索名称或发布者..."
              spellcheck="false"
            />
          </div>

          <div class="section-label">排序</div>
          <div class="chip-row">
            <span :class="['chip', { on: sortBy === 'name' }]" @click="sortBy = 'name'">名称</span>
            <span :class="['chip', { on: sortBy === 'size' }]" @click="sortBy = 'size'">大小</span>
            <span :class="['chip', { on: sortBy === 'date' }]" @click="sortBy = 'date'">安装日期</span>
          </div>

          <div class="section-label">筛选</div>
          <div class="chip-row">
            <span :class="['chip', { on: filterBy === 'all' }]" @click="filterBy = 'all'">全部</span>
            <span :class="['chip', { on: filterBy === 'sized' }]" @click="filterBy = 'sized'">有大小信息</span>
            <span :class="['chip', { on: filterBy === 'recent' }]" @click="filterBy = 'recent'">近一年安装</span>
          </div>

          <div class="stat-line">
            共 <b>{{ apps.length }}</b> 个程序 · 过滤后 <b>{{ filteredApps.length }}</b> 个
          </div>

          <div class="tip-box">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#ff6b6b" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            卸载系统自带组件请谨慎；删除残留会真实移除文件，建议先确认。
          </div>
        </div>
      </div>
    </template>

    <template #right>
      <div class="panel">
        <div class="glass-card result-card">
          <div class="card-topbar">
            <div class="top-left">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#ff6b6b" stroke-width="2"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></svg>
              <span>程序列表 <template v-if="filteredApps.length">（{{ filteredApps.length }}）</template></span>
            </div>
            <button v-if="selectedId" class="icon-btn" @click="selectedId = ''">收起详情</button>
          </div>

          <!-- 加载 -->
          <div v-if="loading" class="loading-state">
            <div class="spinner"></div>
            <p>正在读取已安装程序...</p>
          </div>

          <!-- 错误 -->
          <div v-else-if="error" class="error-state">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="rgba(255,107,107,0.3)" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>
            <p>{{ error }}</p>
            <button class="retry-btn" @click="fetchList">重试</button>
          </div>

          <!-- 空 -->
          <div v-else-if="!filteredApps.length" class="empty-state">
            <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.1)" stroke-width="1.3"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
            <p v-if="keyword || filterBy !== 'all'">没有匹配的程序</p>
            <p v-else>未发现已安装程序</p>
          </div>

          <!-- 列表 -->
          <div v-else class="app-list">
            <div
              v-for="app in filteredApps"
              :key="app.registry_key"
              class="app-item"
              :class="{ open: selectedId === app.registry_key }"
            >
              <div class="app-row" @click="toggleExpand(app)">
                <div class="app-avatar" :style="{ background: avatarColor(app.name) }">{{ avatarText(app.name) }}</div>
                <div class="app-main">
                  <div class="app-name">{{ app.name }}</div>
                  <div class="app-sub">
                    <span v-if="app.publisher">{{ app.publisher }}</span>
                    <span v-if="app.version">· v{{ app.version }}</span>
                  </div>
                </div>
                <div class="app-meta">
                  <span class="app-size" v-if="app.size_kb">{{ formatSize(app.size_kb) }}</span>
                  <span class="app-date" v-if="app.install_date">{{ formatDate(app.install_date) }}</span>
                </div>
                <button
                  class="uninstall-btn"
                  :class="{ confirm: uninstallConfirmId === app.registry_key }"
                  @click.stop="onUninstallClick(app)"
                  title="卸载"
                >
                  <template v-if="uninstallConfirmId === app.registry_key">确认卸载?</template>
                  <template v-else>卸载</template>
                </button>
              </div>

              <!-- 展开详情 -->
              <div v-if="selectedId === app.registry_key" class="app-detail">
                <div class="detail-grid">
                  <div class="detail-cell">
                    <span class="dc-label">安装位置</span>
                    <span class="dc-value mono">{{ app.install_location || '未知' }}</span>
                  </div>
                  <div class="detail-cell">
                    <span class="dc-label">卸载命令</span>
                    <span class="dc-value mono break">{{ app.uninstall_string || '未知' }}</span>
                  </div>
                </div>

                <div class="detail-actions">
                  <button class="act-btn ghost" @click="scanLeftovers(app)" :disabled="scanning">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    {{ scanning ? '扫描中...' : '扫描残留' }}
                  </button>
                </div>

                <!-- 残留结果 -->
                <div v-if="leftovers[app.registry_key]" class="leftover-box">
                  <div class="lo-head">
                    <span>残留项（{{ leftoverCount(leftovers[app.registry_key]) }}）</span>
                    <button
                      class="act-btn danger"
                      :class="{ confirm: leftoverConfirmId === app.registry_key }"
                      @click="onRemoveClick(app)"
                      :disabled="leftoverCount(leftovers[app.registry_key]) === 0"
                    >
                      {{ leftoverConfirmId === app.registry_key ? '确认删除?' : '删除残留' }}
                    </button>
                  </div>
                  <div v-if="leftoverCount(leftovers[app.registry_key]) === 0" class="lo-empty">未发现明显残留 🎉</div>
                  <template v-else>
                    <div class="lo-section" v-if="leftovers[app.registry_key].folders.length">
                      <div class="lo-title">文件夹</div>
                      <div class="lo-list">
                        <div v-for="(f, i) in leftovers[app.registry_key].folders" :key="'f'+i" class="lo-item mono">{{ f }}</div>
                      </div>
                    </div>
                    <div class="lo-section" v-if="leftovers[app.registry_key].registry_keys.length">
                      <div class="lo-title">注册表</div>
                      <div class="lo-list">
                        <div v-for="(r, i) in leftovers[app.registry_key].registry_keys" :key="'r'+i" class="lo-item mono">{{ r }}</div>
                      </div>
                    </div>
                  </template>
                </div>

                <div v-if="removeResult[app.registry_key]" class="remove-result">
                  <span :class="removeResult[app.registry_key].fail ? 'rr-bad' : 'rr-ok'">
                    {{ removeResult[app.registry_key].fail ? '部分删除失败，请检查权限' : '残留清理完成' }}
                  </span>
                  <span class="rr-sub">已删除 {{ removeResult[app.registry_key].deleted }} 项 / 失败 {{ removeResult[app.registry_key].failed }}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </template>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'
import GlassMessage from '../../../../components/GlassMessage/glassMessage'

interface AppItem {
  registry_key: string
  name: string
  version: string
  publisher: string
  install_date: string
  install_location: string
  uninstall_string: string
  quiet_uninstall_string: string
  size_kb: number
}

const API_BASE = 'http://127.0.0.1:1494'

const apps = ref<AppItem[]>([])
const loading = ref(false)
const error = ref('')
const keyword = ref('')
const sortBy = ref<'name' | 'size' | 'date'>('name')
const filterBy = ref<'all' | 'sized' | 'recent'>('all')

const selectedId = ref('')
const uninstallConfirmId = ref('')
let confirmTimer: any = null

const scanning = ref(false)
const leftovers = ref<Record<string, { folders: string[]; registry_keys: string[]; keywords: string[] }>>({})
const leftoverConfirmId = ref('')
let leftoverTimer: any = null
const removeResult = ref<Record<string, { deleted: number; failed: number; fail: boolean }>>({})

async function fetchList() {
  error.value = ''
  loading.value = true
  try {
    const resp = await fetch(`${API_BASE}/api/uninstall/list`)
    const data = await resp.json()
    if (data.success) {
      apps.value = data.data.apps || []
    } else {
      error.value = data.message || '读取已安装程序失败'
    }
  } catch {
    error.value = '无法连接后端服务，请确保已启动'
  } finally {
    loading.value = false
  }
}

const filteredApps = computed(() => {
  let list = apps.value
  const kw = keyword.value.trim().toLowerCase()
  if (kw) {
    list = list.filter(a =>
      (a.name || '').toLowerCase().includes(kw) ||
      (a.publisher || '').toLowerCase().includes(kw)
    )
  }
  if (filterBy.value === 'sized') {
    list = list.filter(a => a.size_kb > 0)
  } else if (filterBy.value === 'recent') {
    const oneYearAgo = new Date()
    oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1)
    list = list.filter(a => {
      if (!a.install_date) return false
      const d = new Date(
        +a.install_date.slice(0, 4),
        (+a.install_date.slice(4, 6) || 1) - 1,
        +a.install_date.slice(6, 8) || 1
      )
      return d >= oneYearAgo
    })
  }

  const sorted = [...list]
  if (sortBy.value === 'name') {
    sorted.sort((a, b) => (a.name || '').toLowerCase().localeCompare((b.name || '').toLowerCase()))
  } else if (sortBy.value === 'size') {
    sorted.sort((a, b) => (b.size_kb || 0) - (a.size_kb || 0))
  } else {
    sorted.sort((a, b) => (b.install_date || '').localeCompare(a.install_date || ''))
  }
  return sorted
})

function toggleExpand(app: AppItem) {
  selectedId.value = selectedId.value === app.registry_key ? '' : app.registry_key
}

function onUninstallClick(app: AppItem) {
  if (uninstallConfirmId.value === app.registry_key) {
    doUninstall(app)
    uninstallConfirmId.value = ''
    if (confirmTimer) clearTimeout(confirmTimer)
  } else {
    uninstallConfirmId.value = app.registry_key
    if (confirmTimer) clearTimeout(confirmTimer)
    confirmTimer = setTimeout(() => (uninstallConfirmId.value = ''), 3000)
  }
}

async function doUninstall(app: AppItem) {
  try {
    const resp = await fetch(`${API_BASE}/api/uninstall/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        uninstall_string: app.uninstall_string,
        quiet_uninstall_string: app.quiet_uninstall_string,
        name: app.name,
        silent: false,
      }),
    })
    const data = await resp.json()
    if (data.success) {
      GlassMessage.success(data.message || '已启动卸载')
    } else {
      GlassMessage.error(data.message || '卸载启动失败')
    }
  } catch {
    GlassMessage.error('卸载请求失败')
  }
}

async function scanLeftovers(app: AppItem) {
  scanning.value = true
  try {
    const resp = await fetch(`${API_BASE}/api/uninstall/scan-leftovers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: app.name,
        install_location: app.install_location,
        registry_key: app.registry_key,
      }),
    })
    const data = await resp.json()
    if (data.success) {
      leftovers.value[app.registry_key] = data.data
    } else {
      GlassMessage.error(data.message || '扫描失败')
    }
  } catch {
    GlassMessage.error('扫描残留请求失败')
  } finally {
    scanning.value = false
  }
}

function leftoverCount(lo: { folders: string[]; registry_keys: string[] }) {
  return (lo.folders?.length || 0) + (lo.registry_keys?.length || 0)
}

function onRemoveClick(app: AppItem) {
  if (leftoverConfirmId.value === app.registry_key) {
    doRemove(app)
    leftoverConfirmId.value = ''
    if (leftoverTimer) clearTimeout(leftoverTimer)
  } else {
    leftoverConfirmId.value = app.registry_key
    if (leftoverTimer) clearTimeout(leftoverTimer)
    leftoverTimer = setTimeout(() => (leftoverConfirmId.value = ''), 3000)
  }
}

async function doRemove(app: AppItem) {
  const lo = leftovers.value[app.registry_key]
  if (!lo) return
  try {
    const resp = await fetch(`${API_BASE}/api/uninstall/remove-leftovers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ folders: lo.folders, registry_keys: lo.registry_keys }),
    })
    const data = await resp.json()
    if (data.success) {
      const d = data.data
      removeResult.value[app.registry_key] = {
        deleted: d.deleted?.length || 0,
        failed: d.failed?.length || 0,
        fail: (d.failed?.length || 0) > 0,
      }
      if ((d.failed?.length || 0) > 0) GlassMessage.warning('部分残留删除失败')
      else GlassMessage.success('残留清理完成')
    } else {
      GlassMessage.error(data.message || '删除失败')
    }
  } catch {
    GlassMessage.error('删除残留请求失败')
  }
}

// ---- 展示辅助 ----
function formatSize(kb: number) {
  if (!kb) return '0 KB'
  if (kb >= 1024 * 1024) return (kb / 1024 / 1024).toFixed(2) + ' GB'
  if (kb >= 1024) return (kb / 1024).toFixed(1) + ' MB'
  return kb + ' KB'
}

function formatDate(s: string) {
  if (!s || s.length < 8) return s || '-'
  return `${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}`
}

function avatarText(name: string) {
  const c = (name || '?').trim().charAt(0)
  return c ? c.toUpperCase() : '?'
}

const AVATAR_COLORS = [
  '#ff6b6b', '#ee5253', '#f368e0', '#ff9f43', '#feca57',
  '#48dbfb', '#0abde3', '#5f27cd', '#ff6348', '#1dd1a1',
]
function avatarColor(name: string) {
  let h = 0
  for (let i = 0; i < (name || '').length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

onUnmounted(() => {
  if (confirmTimer) clearTimeout(confirmTimer)
  if (leftoverTimer) clearTimeout(leftoverTimer)
})

fetchList()
</script>

<style scoped>
/* 统一盒模型，避免 padding 撑破卡片 */
.panel, .panel *, .panel *::before, .panel *::after { box-sizing: border-box; }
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

/* 刷新按钮 */
.refresh-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 5px 12px;
  border: 1px solid rgba(255, 107, 107, 0.25);
  border-radius: 8px;
  background: rgba(255, 107, 107, 0.05);
  color: #ff6b6b;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.refresh-btn:hover:not(:disabled) {
  background: rgba(255, 107, 107, 0.12);
  border-color: #ff6b6b;
}
.refresh-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.input-group {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 16px;
  min-width: 0;
  position: relative;
}
.search-ico {
  position: absolute;
  left: 12px;
  pointer-events: none;
}
.search-input {
  flex: 1;
  min-width: 0;
  padding: 10px 14px 10px 34px;
  border: none;
  border-radius: 10px;
  background: rgba(118, 118, 128, 0.07);
  font-size: 14px;
  outline: none;
  color: #1d1d1f;
  transition: all 0.25s;
}
.search-input::placeholder { color: rgba(60, 60, 67, 0.22); }
.search-input:focus {
  background: rgba(118, 118, 128, 0.12);
  box-shadow: 0 0 0 3px rgba(255, 107, 107, 0.12);
}

.section-label {
  font-size: 11px;
  font-weight: 650;
  color: rgba(60, 60, 67, 0.3);
  text-transform: uppercase;
  letter-spacing: 0.4px;
  margin-bottom: 8px;
}
.chip-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 14px;
}
.chip {
  padding: 5px 13px;
  border-radius: 20px;
  background: rgba(118, 118, 128, 0.06);
  color: #636e72;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
  border: 1px solid transparent;
}
.chip:hover { background: rgba(255, 107, 107, 0.08); color: #ff6b6b; }
.chip.on {
  background: rgba(255, 107, 107, 0.14);
  color: #ff6b6b;
  border-color: rgba(255, 107, 107, 0.25);
}

.stat-line {
  font-size: 12px;
  color: rgba(60, 60, 67, 0.45);
  margin-bottom: 12px;
}
.stat-line b { color: #ff6b6b; font-weight: 700; }

.tip-box {
  display: flex;
  gap: 6px;
  align-items: flex-start;
  padding: 10px 12px;
  border-radius: 10px;
  background: rgba(255, 107, 107, 0.07);
  font-size: 11.5px;
  line-height: 1.6;
  color: rgba(60, 60, 67, 0.55);
}

/* 图标按钮 */
.icon-btn {
  display: inline-flex;
  align-items: center;
  padding: 5px 10px;
  border: none;
  border-radius: 8px;
  background: rgba(255, 107, 107, 0.08);
  color: #ff6b6b;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.icon-btn:hover { background: rgba(255, 107, 107, 0.16); }

.result-card { flex: 1; display: flex; flex-direction: column; overflow: hidden; }

.app-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 107, 107, 0.25) transparent;
}
.app-list::-webkit-scrollbar { width: 9px; }
.app-list::-webkit-scrollbar-thumb {
  background: rgba(255, 107, 107, 0.28);
  border-radius: 999px;
  border: 2px solid transparent;
  background-clip: padding-box;
}
.app-list::-webkit-scrollbar-thumb:hover { background: rgba(255, 107, 107, 0.45); background-clip: padding-box; }

.app-item {
  border-radius: 12px;
  background: rgba(118, 118, 128, 0.05);
  transition: background 0.15s;
}
.app-item:hover { background: rgba(255, 107, 107, 0.06); }
.app-item.open { background: rgba(255, 107, 107, 0.09); }

.app-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  cursor: pointer;
}
.app-avatar {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
}
.app-main { flex: 1; min-width: 0; }
.app-name {
  font-size: 13.5px;
  font-weight: 600;
  color: #2d3436;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.app-sub {
  font-size: 11.5px;
  color: rgba(60, 60, 67, 0.45);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.app-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  flex-shrink: 0;
}
.app-size { font-size: 12px; font-weight: 600; color: #ff6b6b; }
.app-date { font-size: 11px; color: rgba(60, 60, 67, 0.4); font-family: 'SF Mono', 'Menlo', monospace; }

.uninstall-btn {
  flex-shrink: 0;
  padding: 6px 14px;
  border: 1px solid rgba(255, 107, 107, 0.35);
  border-radius: 9px;
  background: rgba(255, 107, 107, 0.08);
  color: #ff6b6b;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.uninstall-btn:hover { background: rgba(255, 107, 107, 0.16); }
.uninstall-btn.confirm {
  background: #ff5252;
  border-color: #ff5252;
  color: #fff;
  box-shadow: 0 3px 10px rgba(255, 82, 82, 0.35);
}

/* 展开详情 */
.app-detail {
  padding: 4px 12px 14px 56px;
  border-top: 0.5px solid rgba(0, 0, 0, 0.04);
}
.detail-grid { display: flex; flex-direction: column; gap: 8px; margin: 10px 0; }
.detail-cell { display: flex; flex-direction: column; gap: 3px; }
.dc-label { font-size: 11px; color: rgba(60, 60, 67, 0.4); font-weight: 600; }
.dc-value { font-size: 12px; color: #2d3436; }
.dc-value.mono { font-family: 'SF Mono', 'Menlo', 'Consolas', monospace; }
.dc-value.break { word-break: break-all; }

.detail-actions { display: flex; gap: 8px; margin-bottom: 10px; }
.act-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 7px 13px;
  border: none;
  border-radius: 9px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.act-btn.ghost {
  background: rgba(255, 107, 107, 0.1);
  color: #ff6b6b;
}
.act-btn.ghost:hover:not(:disabled) { background: rgba(255, 107, 107, 0.18); }
.act-btn.danger {
  background: rgba(255, 82, 82, 0.92);
  color: #fff;
  box-shadow: 0 3px 10px rgba(255, 82, 82, 0.3);
}
.act-btn.danger:hover:not(:disabled) { filter: brightness(1.05); }
.act-btn.danger.confirm { background: #d63031; animation: pulse 1s infinite; }
.act-btn:disabled { opacity: 0.45; cursor: not-allowed; }
@keyframes pulse { 0%,100% { box-shadow: 0 3px 10px rgba(255,82,82,0.3); } 50% { box-shadow: 0 3px 16px rgba(255,82,82,0.55); } }

.leftover-box {
  border-radius: 10px;
  background: rgba(118, 118, 128, 0.05);
  padding: 10px 12px;
}
.lo-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  font-weight: 600;
  color: #3a3a3c;
  margin-bottom: 8px;
}
.lo-empty { font-size: 12px; color: rgba(60, 60, 67, 0.4); padding: 4px 0; }
.lo-section { margin-bottom: 8px; }
.lo-title {
  font-size: 10.5px;
  font-weight: 650;
  color: rgba(60, 60, 67, 0.4);
  text-transform: uppercase;
  letter-spacing: 0.4px;
  margin-bottom: 4px;
}
.lo-list {
  max-height: 140px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 3px;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.2) transparent;
}
.lo-list::-webkit-scrollbar { width: 8px; }
.lo-list::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 999px;
  border: 2px solid transparent;
  background-clip: padding-box;
}
.lo-item {
  font-size: 11.5px;
  color: #2d3436;
  background: rgba(255, 255, 255, 0.4);
  padding: 4px 8px;
  border-radius: 6px;
  word-break: break-all;
}
.mono { font-family: 'SF Mono', 'Menlo', 'Consolas', monospace; }

.remove-result {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: 8px;
  font-size: 12px;
}
.rr-ok { color: #1dd1a1; font-weight: 600; }
.rr-bad { color: #ee5253; font-weight: 600; }
.rr-sub { font-size: 11px; color: rgba(60, 60, 67, 0.45); }

/* 加载/错误/空状态 */
.loading-state, .error-state, .empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 50px 0;
  gap: 12px;
  flex: 1;
}
.loading-state p, .empty-state p {
  margin: 0;
  font-size: 13px;
  color: rgba(60, 60, 67, 0.35);
  text-align: center;
}
.error-state p {
  color: #ee5253;
  font-size: 13px;
  margin: 0;
  text-align: center;
}
.spinner {
  width: 28px;
  height: 28px;
  border: 3px solid rgba(255, 107, 107, 0.15);
  border-top-color: #ff6b6b;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.retry-btn {
  margin-top: 6px;
  padding: 7px 18px;
  border: none;
  border-radius: 9px;
  background: #ff6b6b;
  color: #fff;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.retry-btn:hover { background: #fa5252; }
</style>
