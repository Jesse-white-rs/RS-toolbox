<template>
  <TwoPage title="解除文件占用">
    <div class="unlock-tool">
      <!-- 文件选择区域 -->
      <div class="select-card">
        <div class="card-title">选择文件 / 文件夹</div>
        <div class="select-actions">
          <button class="glass-btn" @click="selectFiles">
            <app-icon name="file" />
            <span>选择文件</span>
          </button>
          <button class="glass-btn" @click="selectFolder">
            <app-icon name="folder" />
            <span>选择文件夹</span>
          </button>
        </div>

        <!-- 已选路径列表 -->
        <div v-if="selectedPaths.length" class="path-list">
          <div v-for="(p, idx) in selectedPaths" :key="idx" class="path-item">
            <app-icon :name="p.isDir ? 'folder' : 'file'" class="path-icon" />
            <span class="path-text" :title="p.path">{{ p.path }}</span>
            <button class="path-remove" @click="removePath(idx)" title="移除">
              <app-icon name="close" />
            </button>
          </div>
        </div>

        <button
          v-if="selectedPaths.length"
          class="scan-btn"
          :disabled="scanning"
          @click="startScan"
        >
          <app-icon name="search" />
          <span>{{ scanning ? '扫描中...' : '扫描占用进程' }}</span>
        </button>
      </div>

      <!-- 扫描结果 -->
      <div v-if="scanResult.length || scanDone" class="result-card">
        <div class="card-title">
          扫描结果
          <span v-if="scanResult.length" class="result-count">{{ scanResult.length }} 个占用</span>
        </div>

        <div v-if="scanning" class="scan-loading">
          <div class="spinner"></div>
          <span>正在扫描文件占用情况，请稍候...</span>
        </div>

        <div v-else-if="scanDone && !scanResult.length" class="scan-empty">
          <app-icon name="check-circle" size="36px" style="color: #52c41a" />
          <p>未发现文件占用，可以自由操作</p>
        </div>

        <div v-else class="lock-table-wrap">
          <table class="lock-table">
            <thead>
              <tr>
                <th style="width: 45%">文件路径</th>
                <th style="width: 25%">进程名</th>
                <th style="width: 10%">PID</th>
                <th style="width: 20%">操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(item, idx) in scanResult" :key="idx">
                <td :title="item.file_path" class="path-cell">{{ item.file_path }}</td>
                <td class="proc-cell">{{ item.proc_name }}</td>
                <td class="pid-cell">{{ item.pid }}</td>
                <td>
                  <button
                    class="unlock-btn"
                    :disabled="item.unlocking"
                    @click="unlockItem(idx)"
                  >
                    {{ item.unlocking ? '解除中...' : '解除占用' }}
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- 全部解除 -->
      <div v-if="scanResult.length" class="batch-bar">
        <button class="batch-unlock-btn" :disabled="batchUnlocking" @click="unlockAll">
          <app-icon name="unlock" />
          <span>{{ batchUnlocking ? '批量解除中...' : '一键解除全部占用' }}</span>
        </button>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { ElMessage } from 'element-plus'
import TwoPage from '../../../../components/twoPage/index.vue'
import apiClient from '../../../../api/index'

const API_BASE = 'http://127.0.0.1:1494'

interface PathItem {
  path: string
  isDir: boolean
}

interface LockItem {
  file_path: string
  proc_name: string
  pid: number
  unlocking?: boolean
}

const selectedPaths = ref<PathItem[]>([])
const scanResult = ref<LockItem[]>([])
const scanning = ref(false)
const scanDone = ref(false)
const batchUnlocking = ref(false)

async function selectFiles() {
  try {
    if (!(window as any).electronAPI?.selectFiles) {
      ElMessage.warning('文件选择功能仅在桌面端可用')
      return
    }
    const files = await (window as any).electronAPI.selectFiles([
      { name: '所有文件', extensions: ['*'] }
    ])
    if (files && files.length) {
      for (const f of files) {
        if (!selectedPaths.value.find(p => p.path === f)) {
          selectedPaths.value.push({ path: f, isDir: false })
        }
      }
    }
  } catch (e: any) {
    ElMessage.error('选择文件失败: ' + (e.message || e))
  }
}

async function selectFolder() {
  try {
    if (!(window as any).electronAPI?.selectFolder) {
      ElMessage.warning('文件夹选择功能仅在桌面端可用')
      return
    }
    const folder = await (window as any).electronAPI.selectFolder()
    if (folder) {
      // 扫描文件夹下所有文件
      if (!selectedPaths.value.find(p => p.path === folder)) {
        selectedPaths.value.push({ path: folder, isDir: true })
      }
    }
  } catch (e: any) {
    ElMessage.error('选择文件夹失败: ' + (e.message || e))
  }
}

function removePath(idx: number) {
  selectedPaths.value.splice(idx, 1)
}

async function startScan() {
  if (!selectedPaths.value.length) {
    ElMessage.warning('请先选择文件或文件夹')
    return
  }

  scanning.value = true
  scanDone.value = false
  scanResult.value = []

  try {
    const paths = selectedPaths.value.map(p => p.path)
    const resp = await apiClient.post(`${API_BASE}/api/unlock/scan`, {
      paths
    })
    if (resp.data?.success) {
      scanResult.value = resp.data.data || []
    } else {
      ElMessage.error(resp.data?.message || '扫描失败')
    }
  } catch (e: any) {
    ElMessage.error('扫描失败: ' + (e.message || e))
  } finally {
    scanning.value = false
    scanDone.value = true
  }
}

async function unlockItem(idx: number) {
  const item = scanResult.value[idx]
  if (!item || item.unlocking) return

  item.unlocking = true
  try {
    const resp = await apiClient.post(`${API_BASE}/api/unlock/kill`, {
      pid: item.pid
    })
    if (resp.data?.success) {
      ElMessage.success(`已解除 ${item.proc_name} (PID: ${item.pid}) 的占用`)
      // 从列表中移除已解锁的项
      scanResult.value.splice(idx, 1)
    } else {
      ElMessage.error(resp.data?.message || '解除失败')
      item.unlocking = false
    }
  } catch (e: any) {
    ElMessage.error('解除失败: ' + (e.message || e))
    item.unlocking = false
  }
}

async function unlockAll() {
  if (!scanResult.value.length) return

  batchUnlocking.value = true
  let successCount = 0
  let failCount = 0

  // 逐个解锁
  const items = [...scanResult.value]
  for (const item of items) {
    item.unlocking = true
    try {
      const resp = await apiClient.post(`${API_BASE}/api/unlock/kill`, {
        pid: item.pid
      })
      if (resp.data?.success) {
        successCount++
        const idx = scanResult.value.findIndex(r => r.pid === item.pid)
        if (idx >= 0) scanResult.value.splice(idx, 1)
      } else {
        failCount++
        item.unlocking = false
      }
    } catch {
      failCount++
      item.unlocking = false
    }
  }

  batchUnlocking.value = false

  if (failCount === 0) {
    ElMessage.success(`已全部解除 (${successCount} 个)`)
  } else {
    ElMessage.warning(`解除完成: 成功 ${successCount} 个, 失败 ${failCount} 个`)
  }
}
</script>

<style scoped>
.unlock-tool {
  padding: 16px 8px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* 卡片 */
.select-card,
.result-card {
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(12px);
  border-radius: 16px;
  padding: 20px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.6);
}

.card-title {
  font-size: 15px;
  font-weight: 600;
  color: #444;
  margin-bottom: 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.result-count {
  font-size: 13px;
  font-weight: 500;
  color: #e37318;
  background: rgba(227, 115, 24, 0.1);
  padding: 2px 10px;
  border-radius: 10px;
}

/* 按钮区域 */
.select-actions {
  display: flex;
  gap: 12px;
  margin-bottom: 16px;
}

.glass-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 22px;
  border: none;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(8px);
  color: #555;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.7);
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.glass-btn:hover {
  background: rgba(255, 255, 255, 0.9);
  color: #333;
  box-shadow: 0 4px 14px rgba(0, 0, 0, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.9);
  transform: translateY(-1px);
}

.glass-btn:active {
  transform: scale(0.97);
}

/* 已选路径列表 */
.path-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-bottom: 16px;
  max-height: 200px;
  overflow-y: auto;
}

.path-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.5);
  border-radius: 10px;
  font-size: 13px;
  color: #555;
}

.path-icon {
  flex-shrink: 0;
  color: #888;
}

.path-text {
  flex: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.path-remove {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 50%;
  background: rgba(0, 0, 0, 0.06);
  color: #999;
  cursor: pointer;
  font-size: 12px;
  transition: all 0.15s;
}

.path-remove:hover {
  background: rgba(255, 77, 79, 0.15);
  color: #ff4d4f;
}

/* 扫描按钮 */
.scan-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  width: 100%;
  padding: 12px;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #5b8def, #3b6de6);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 2px 10px rgba(59, 109, 230, 0.3);
}

.scan-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 16px rgba(59, 109, 230, 0.4);
}

.scan-btn:active:not(:disabled) {
  transform: scale(0.98);
}

.scan-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

/* 扫描加载 */
.scan-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  padding: 30px 0;
  color: #999;
  font-size: 14px;
}

.spinner {
  width: 20px;
  height: 20px;
  border: 2.5px solid rgba(59, 109, 230, 0.2);
  border-top-color: #3b6de6;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.scan-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 30px 0;
  color: #888;
  font-size: 14px;
}

.scan-empty p {
  margin: 0;
}

/* 结果表格 */
.lock-table-wrap {
  overflow-x: auto;
}

.lock-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.lock-table th {
  text-align: left;
  padding: 10px 8px;
  color: #888;
  font-weight: 500;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
  white-space: nowrap;
}

.lock-table td {
  padding: 10px 8px;
  color: #555;
  border-bottom: 1px solid rgba(0, 0, 0, 0.04);
}

.path-cell {
  max-width: 280px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.proc-cell {
  font-weight: 500;
  color: #444;
}

.pid-cell {
  font-family: 'SF Mono', 'Monaco', 'Menlo', monospace;
  color: #888;
}

/* 单个解锁按钮 */
.unlock-btn {
  padding: 4px 14px;
  border: 1px solid #ff4d4f;
  border-radius: 8px;
  background: transparent;
  color: #ff4d4f;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}

.unlock-btn:hover:not(:disabled) {
  background: #ff4d4f;
  color: #fff;
}

.unlock-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

/* 底部批量操作栏 */
.batch-bar {
  display: flex;
  justify-content: center;
}

.batch-unlock-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 32px;
  border: none;
  border-radius: 14px;
  background: linear-gradient(135deg, #ff6b6b, #e04848);
  color: #fff;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
  box-shadow: 0 2px 12px rgba(224, 72, 72, 0.3);
}

.batch-unlock-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  box-shadow: 0 4px 18px rgba(224, 72, 72, 0.45);
}

.batch-unlock-btn:active:not(:disabled) {
  transform: scale(0.97);
}

.batch-unlock-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
</style>
