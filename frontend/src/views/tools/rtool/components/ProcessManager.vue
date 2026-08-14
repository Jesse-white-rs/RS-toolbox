<template>
  <TwoPage title="进程管理器">
    <div class="proc-tool">
      <!-- 顶层操作栏 -->
      <div class="toolbar">
        <div class="toolbar-left">
          <div class="search-wrap">
            <app-icon name="search" class="search-icon" />
            <input
              v-model="searchText"
              type="text"
              class="search-input"
              placeholder="搜索进程名或 PID..."
              @input="onSearch"
            />
            <button v-if="searchText" class="search-clear" @click="searchText = ''; onSearch()">
              <app-icon name="close" />
            </button>
          </div>
          <div class="stats-tag">
            <span class="stats-num">{{ filteredList.length }}</span>
            <span class="stats-label">个进程</span>
          </div>
        </div>
        <div class="toolbar-right">
          <button class="refresh-btn" :class="{ spinning: loading }" @click="fetchProcesses" :disabled="loading">
            <app-icon name="refresh" />
            <span>刷新</span>
          </button>
          <label class="auto-refresh-label">
            <input type="checkbox" v-model="autoRefresh" @change="toggleAutoRefresh" />
            <span>自动刷新</span>
          </label>
        </div>
      </div>

      <!-- 排序栏 -->
      <div class="sort-bar">
        <button
          v-for="col in sortColumns"
          :key="col.key"
          class="sort-btn"
          :class="{ active: sortKey === col.key }"
          @click="toggleSort(col.key)"
        >
          <span>{{ col.label }}</span>
          <span v-if="sortKey === col.key" class="sort-arrow">{{ sortAsc ? '▲' : '▼' }}</span>
        </button>
      </div>

      <!-- 加载态 -->
      <div v-if="loading && !processList.length" class="loading-wrap">
        <div class="spinner"></div>
        <span>正在获取进程列表...</span>
      </div>

      <!-- 进程表格 -->
      <div v-else class="table-card">
        <div class="table-wrap">
          <table class="proc-table">
            <thead>
              <tr>
                <th style="width:100px">名称</th>
                <th style="width:100px">CPU %</th>
                <th style="width:110px">内存</th>
                <th style="width:180px">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="proc in pagedList" :key="proc.pid" class="proc-row">
                <td class="name-cell" :title="proc.name">{{ proc.name }}</td>
                <td>
                  <div class="bar-cell">
                    <div class="bar-track">
                      <div class="bar-fill cpu" :style="{ width: Math.min(proc.cpu_percent || 0, 100) + '%' }"></div>
                    </div>
                    <span class="bar-val">{{ (proc.cpu_percent || 0).toFixed(1) }}%</span>
                  </div>
                </td>
                <td>
                  <div class="bar-cell">
                    <div class="bar-track">
                      <div class="bar-fill mem" :style="{ width: memPercent(proc) + '%' }"></div>
                    </div>
                    <span class="bar-val">{{ formatMem(proc.mem_rss) }}</span>
                  </div>
                </td>
                <td>
                  <div class="action-group">
                    <button
                      class="act-btn detail"
                      @click="showDetail(proc)"
                      title="查看详情"
                    >详情</button>
                    <button
                      class="act-btn kill"
                      :disabled="proc.killing || proc.restarting"
                      @click="killProcess(proc)"
                      title="结束进程"
                    >
                      {{ proc.killing ? '结束中' : '结束' }}
                    </button>
                    <button
                      class="act-btn restart"
                      :disabled="proc.killing || proc.restarting || !proc.exe"
                      @click="restartProcess(proc)"
                      :title="proc.exe ? '重启进程' : '无法重启（无路径）'"
                    >
                      {{ proc.restarting ? '重启中' : '重启' }}
                    </button>
                  </div>
                </td>
              </tr>
              <tr v-if="!pagedList.length">
                <td colspan="4" class="empty-cell">没有匹配的进程</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 分页 -->
      <div v-if="totalPages > 1" class="pager">
        <button :disabled="page === 1" @click="page = 1">首页</button>
        <button :disabled="page === 1" @click="page--">上一页</button>
        <span class="page-info">{{ page }} / {{ totalPages }}</span>
        <button :disabled="page === totalPages" @click="page++">下一页</button>
        <button :disabled="page === totalPages" @click="page = totalPages">末页</button>
        <span class="page-size-ctrl">
          每页
          <select v-model.number="pageSize" @change="page = 1">
            <option :value="7">7</option>
            <option :value="30">30</option>
            <option :value="100">100</option>
          </select>
          条
        </span>
      </div>
    </div>
    <!-- 进程详情弹窗 -->
    <Modal v-model:visible="detailVisible" :title="detailProc ? '进程详情 - ' + detailProc.name : '进程详情'">
      <div v-if="detailProc" class="detail-body">
        <div class="detail-item">
          <span class="detail-label">PID</span>
          <span class="detail-value">{{ detailProc.pid }}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">状态</span>
          <span class="status-badge" :class="detailProc.status">{{ statusMap[detailProc.status] || detailProc.status }}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">线程数</span>
          <span class="detail-value">{{ detailProc.num_threads || '-' }}</span>
        </div>
        <div class="detail-item">
          <span class="detail-label">路径</span>
          <span class="detail-value path-text" :title="detailProc.exe">{{ detailProc.exe || '-' }}</span>
        </div>
      </div>
      <template #footer>
        <button class="detail-btn copy" @click="copyPath" :disabled="!detailProc?.exe">复制路径</button>
        <button class="detail-btn open" @click="openFileLocation" :disabled="!detailProc?.exe">打开进程位置</button>
      </template>
    </Modal>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'
import Modal from '../../../../components/Modal/index.vue'
import apiClient from '../../../../api/index'
import GlassMessage from '../../../../components/GlassMessage/glassMessage'

const API_BASE = 'http://127.0.0.1:1494'

interface ProcessItem {
  pid: number
  name: string
  exe: string
  cpu_percent: number
  mem_rss: number
  num_threads: number
  status: string
  killing?: boolean
  restarting?: boolean
}

const statusMap: Record<string, string> = {
  running: '运行中',
  sleeping: '休眠',
  stopped: '已停止',
  zombie: '僵尸',
  disk_sleep: '磁盘休眠',
}

const sortColumns = [
  { key: 'name', label: '名称' },
  { key: 'cpu_percent', label: 'CPU' },
  { key: 'mem_rss', label: '内存' },
]

const processList = ref<ProcessItem[]>([])
const loading = ref(false)
const searchText = ref('')
const sortKey = ref<string>('cpu_percent')
const sortAsc = ref(false)
const page = ref(1)
const pageSize = ref(7)
const autoRefresh = ref(false)
let autoRefreshTimer: ReturnType<typeof setInterval> | null = null

const detailVisible = ref(false)
const detailProc = ref<ProcessItem | null>(null)

const filteredList = computed(() => {
  let list = [...processList.value]
  const kw = searchText.value.trim().toLowerCase()
  if (kw) {
    list = list.filter(
      p =>
        p.name.toLowerCase().includes(kw) ||
        String(p.pid).includes(kw)
    )
  }
  list.sort((a: any, b: any) => {
    const va = a[sortKey.value] ?? 0
    const vb = b[sortKey.value] ?? 0
    if (typeof va === 'string') {
      return sortAsc.value ? va.localeCompare(vb) : vb.localeCompare(va)
    }
    return sortAsc.value ? va - vb : vb - va
  })
  return list
})

const totalPages = computed(() => Math.max(1, Math.ceil(filteredList.value.length / pageSize.value)))
const pagedList = computed(() => {
  const start = (page.value - 1) * pageSize.value
  return filteredList.value.slice(start, start + pageSize.value)
})

function formatMem(bytes: number | undefined): string {
  if (!bytes) return '-'
  if (bytes > 1024 * 1024 * 1024) return (bytes / (1024 * 1024 * 1024)).toFixed(1) + ' GB'
  if (bytes > 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
  if (bytes > 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return bytes + ' B'
}

function memPercent(proc: ProcessItem): number {
  return Math.min(((proc.mem_rss || 0) / (1024 * 1024 * 1024)) * 100, 100)
}

function onSearch() {
  page.value = 1
}

function toggleSort(key: string) {
  if (sortKey.value === key) {
    sortAsc.value = !sortAsc.value
  } else {
    sortKey.value = key
    sortAsc.value = key === 'cpu_percent' || key === 'mem_rss' ? false : true
  }
  page.value = 1
}

async function fetchProcesses() {
  loading.value = true
  try {
    const resp = await apiClient.get(`${API_BASE}/api/process/list`)
    if (resp.data?.success) {
      processList.value = resp.data.data || []
    } else {
      GlassMessage.error(resp.data?.message || '获取进程列表失败')
    }
  } catch (e: any) {
    GlassMessage.error('获取进程列表失败: ' + (e.message || e))
  } finally {
    loading.value = false
  }
}

async function killProcess(proc: ProcessItem) {
  proc.killing = true
  try {
    const resp = await apiClient.post(`${API_BASE}/api/process/kill`, { pid: proc.pid })
    if (resp.data?.success) {
      GlassMessage.success(`已结束 ${proc.name} (PID: ${proc.pid})`)
      // 从列表中移除
      const idx = processList.value.findIndex(p => p.pid === proc.pid)
      if (idx >= 0) processList.value.splice(idx, 1)
    } else {
      GlassMessage.error(resp.data?.message || '结束失败')
      proc.killing = false
    }
  } catch (e: any) {
    GlassMessage.error('结束进程失败: ' + (e.message || e))
    proc.killing = false
  }
}

async function restartProcess(proc: ProcessItem) {
  if (!proc.exe) {
    GlassMessage.warning('无法重启：缺少可执行文件路径')
    return
  }

  proc.restarting = true
  try {
    const resp = await apiClient.post(`${API_BASE}/api/process/restart`, { pid: proc.pid })
    if (resp.data?.success) {
      GlassMessage.success(`已重启 ${proc.name}，新 PID: ${resp.data.new_pid || '-'}`)
      await fetchProcesses()
    } else {
      GlassMessage.error(resp.data?.message || '重启失败')
      proc.restarting = false
    }
  } catch (e: any) {
    GlassMessage.error('重启进程失败: ' + (e.message || e))
    proc.restarting = false
  }
}

function showDetail(proc: ProcessItem) {
  detailProc.value = proc
  detailVisible.value = true
}

async function copyPath() {
  if (!detailProc.value?.exe) return
  try {
    await navigator.clipboard.writeText(detailProc.value.exe)
    GlassMessage.success('路径已复制到剪贴板')
  } catch {
    // 降级方案
    const ta = document.createElement('textarea')
    ta.value = detailProc.value.exe
    ta.style.position = 'fixed'
    ta.style.left = '-9999px'
    document.body.appendChild(ta)
    ta.select()
    document.execCommand('copy')
    document.body.removeChild(ta)
    GlassMessage.success('路径已复制到剪贴板')
  }
}

function openFileLocation() {
  if (!detailProc.value?.exe) return
  // 通过后端 API 打开文件所在位置
  apiClient.post(`${API_BASE}/api/process/open-location`, { path: detailProc.value.exe })
    .catch(() => GlassMessage.error('打开文件位置失败'))
}

function toggleAutoRefresh() {
  if (autoRefresh.value) {
    autoRefreshTimer = setInterval(fetchProcesses, 5000)
  } else {
    if (autoRefreshTimer) { clearInterval(autoRefreshTimer); autoRefreshTimer = null }
  }
}

onMounted(() => fetchProcesses())
onUnmounted(() => { if (autoRefreshTimer) clearInterval(autoRefreshTimer) })
</script>

<style scoped>
.proc-tool {
  padding: 12px 8px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

/* ======== 工具栏 ======== */
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
}
.toolbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
}
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.search-wrap {
  position: relative;
  display: flex;
  align-items: center;
  background: rgba(255,255,255,0.7);
  backdrop-filter: blur(10px);
  border-radius: 12px;
  padding: 0 10px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,0.7);
}
.search-icon {
  color: #999;
  font-size: 15px;
  flex-shrink: 0;
}
.search-input {
  border: none;
  outline: none;
  background: transparent;
  padding: 10px 8px;
  font-size: 14px;
  color: #333;
  width: 190px;
}
.search-input::placeholder { color: #bbb; }
.search-clear {
  display: flex;
  align-items: center;
  border: none;
  background: none;
  color: #bbb;
  cursor: pointer;
  font-size: 14px;
  padding: 2px;
}
.search-clear:hover { color: #888; }

.stats-tag {
  display: flex;
  align-items: baseline;
  gap: 4px;
  padding: 6px 14px;
  background: rgba(255,255,255,0.6);
  backdrop-filter: blur(8px);
  border-radius: 10px;
}
.stats-num { font-size: 18px; font-weight: 700; color: #3b6de6; }
.stats-label { font-size: 12px; color: #888; }

.refresh-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 18px;
  border: none;
  border-radius: 10px;
  background: rgba(255,255,255,0.7);
  backdrop-filter: blur(8px);
  color: #555;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,0.7);
  transition: all 0.2s;
}
.refresh-btn:hover { background: rgba(255,255,255,0.9); color: #333; }
.refresh-btn:disabled { opacity: 0.5; }
.refresh-btn.spinning :deep(.t-icon) { animation: spin 0.8s linear infinite; }

.auto-refresh-label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: #888;
  cursor: pointer;
}

/* ======== 排序栏 ======== */
.sort-bar {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.sort-btn {
  padding: 4px 14px;
  border: none;
  border-radius: 8px;
  background: rgba(255,255,255,0.5);
  color: #888;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.sort-btn:hover { background: rgba(255,255,255,0.8); color: #555; }
.sort-btn.active { background: rgba(59,109,230,0.12); color: #3b6de6; font-weight: 600; }
.sort-arrow { font-size: 9px; margin-left: 2px; }

/* ======== 加载 ======== */
.loading-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 40px 0;
  color: #999;
  font-size: 14px;
}
.spinner {
  width: 22px; height: 22px;
  border: 2.5px solid rgba(59,109,230,0.2);
  border-top-color: #3b6de6;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

/* ======== 表格卡片 ======== */
.table-card {
  background: rgba(255,255,255,0.65);
  backdrop-filter: blur(12px);
  border-radius: 16px;
  box-shadow: 0 2px 12px rgba(0,0,0,0.06), inset 0 1px 0 rgba(255,255,255,0.6);
  overflow: hidden;
}
.table-wrap { overflow-x: auto; }
.proc-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;

}
.proc-table th {
  text-align: left;
  padding: 10px 10px;
  color: #888;
  font-weight: 500;
  font-size: 12px;
  background: rgba(255,255,255,0.4);
  border-bottom: 1px solid rgba(0,0,0,0.06);
  white-space: nowrap;
}
.proc-table td {
  padding: 9px 10px;
  color: #555;
  border-bottom: 1px solid rgba(0,0,0,0.04);
  vertical-align: middle;
}
.proc-row:hover { background: rgba(59,109,230,0.03); }

.pid-cell { font-family: 'SF Mono','Monaco','Menlo',monospace; color: #888; font-size: 12px; }
.name-cell { font-weight: 500; color: #333; max-width: 160px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.num-cell { font-family: 'SF Mono','Monaco','Menlo',monospace; }
.path-cell { max-width: 170px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; color: #aaa; }

/* 进度条 */
.bar-cell { display: flex; align-items: center; gap: 6px; }
.bar-track { flex: 1; height: 5px; background: rgba(0,0,0,0.06); border-radius: 3px; min-width: 40px; overflow: hidden; }
.bar-fill { height: 100%; border-radius: 3px; transition: width 0.3s; }
.bar-fill.cpu { background: linear-gradient(90deg, #5b8def, #3b6de6); }
.bar-fill.mem { background: linear-gradient(90deg, #52c41a, #389e0d); }
.bar-val { font-size: 11px; color: #888; white-space: nowrap; min-width: 38px; text-align: right; }

/* 状态标签 */
.status-badge {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 500;
}
.status-badge.running { background: rgba(82,196,26,0.12); color: #52c41a; }
.status-badge.sleeping { background: rgba(24,144,255,0.1); color: #1677ff; }
.status-badge.stopped { background: rgba(255,77,79,0.1); color: #ff4d4f; }
.status-badge.zombie { background: rgba(250,173,20,0.12); color: #faad14; }
.status-badge.disk_sleep { background: rgba(114,46,209,0.1); color: #722ed1; }

/* 操作按钮 */
.action-group { display: flex; gap: 6px; }
.act-btn {
  padding: 3px 12px;
  border-radius: 6px;
  border: none;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
}
.act-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.act-btn.kill {
  background: rgba(255,77,79,0.1);
  color: #ff4d4f;
  border: 1px solid rgba(255,77,79,0.25);
}
.act-btn.kill:hover:not(:disabled) { background: #ff4d4f; color: #fff; }
.act-btn.restart {
  background: rgba(24,144,255,0.1);
  color: #1677ff;
  border: 1px solid rgba(24,144,255,0.25);
}
.act-btn.restart:hover:not(:disabled) { background: #1677ff; color: #fff; }

.act-btn.detail {
  background: rgba(114,46,209,0.1);
  color: #722ed1;
  border: 1px solid rgba(114,46,209,0.25);
}
.act-btn.detail:hover:not(:disabled) { background: #722ed1; color: #fff; }

/* ======== 详情弹窗 ======== */
.detail-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 8px 0;
}
.detail-item {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  line-height: 1.6;
}
.detail-label {
  flex-shrink: 0;
  width: 50px;
  font-size: 13px;
  color: #999;
  font-weight: 500;
}
.detail-value {
  font-size: 13px;
  color: #333;
  word-break: break-all;
}
.path-text {
  font-family: 'SF Mono','Monaco','Menlo',monospace;
  font-size: 12px;
  color: #666;
  background: rgba(0,0,0,0.04);
  padding: 4px 8px;
  border-radius: 6px;
  word-break: break-all;
  max-height: 60px;
  overflow-y: auto;
}

.detail-btn {
  padding: 6px 16px;
  border-radius: 8px;
  border: none;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s;
  margin-left: 8px;
}
.detail-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.detail-btn.copy {
  background: rgba(24,144,255,0.1);
  color: #1677ff;
  border: 1px solid rgba(24,144,255,0.25);
}
.detail-btn.copy:hover:not(:disabled) { background: #1677ff; color: #fff; }
.detail-btn.open {
  background: rgba(82,196,26,0.1);
  color: #52c41a;
  border: 1px solid rgba(82,196,26,0.25);
}
.detail-btn.open:hover:not(:disabled) { background: #52c41a; color: #fff; }

.empty-cell { text-align: center; padding: 30px 0; color: #bbb; }

/* ======== 分页 ======== */
.pager {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 0;
}
.pager button {
  padding: 4px 12px;
  border: none;
  border-radius: 8px;
  background: rgba(255,255,255,0.6);
  color: #666;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.pager button:hover:not(:disabled) { background: rgba(255,255,255,0.9); color: #333; }
.pager button:disabled { opacity: 0.3; cursor: not-allowed; }
.page-info { font-size: 13px; color: #666; font-weight: 500; margin: 0 4px; }
.page-size-ctrl { font-size: 12px; color: #888; margin-left: 12px; }
.page-size-ctrl select {
  margin: 0 6px;
  padding: 6px 28px 6px 10px;
  border-radius: 10px;
  border: none;
  background: rgba(118,118,128,0.07) url("data:image/svg+xml,%3Csvg width='12' height='7' viewBox='0 0 12 7' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%233b6de6' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E") no-repeat right 10px center;
  font-size: 13px;
  font-weight: 550;
  font-family: 'SF Mono','Menlo','Consolas',monospace;
  color: #1d1d1f;
  outline: none;
  cursor: pointer;
  appearance: none;
  -webkit-appearance: none;
  transition: all 0.25s cubic-bezier(0.34,1.4,0.64,1);
}
.page-size-ctrl select:hover {
  background-color: rgba(118,118,128,0.12);
  box-shadow: 0 2px 10px rgba(59,109,230,0.12);
}
.page-size-ctrl select:focus {
  background-color: rgba(118,118,128,0.14);
  box-shadow: 0 0 0 3px rgba(59,109,230,0.1);
}
</style>
