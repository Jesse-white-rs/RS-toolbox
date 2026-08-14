<template>
  <TwoPage title="图片批量压缩">
    <template #header-action>
      <button class="ios-clear-btn" @click="handleClear">
        <svg-icon name="delete" />
        清空
      </button>
    </template>

    <div class="excel-compress-container">
      <div class="compress-card ios-glass">
        <!-- 压缩质量 -->
        <div class="form-row">
          <div class="label">压缩质量</div>
          <div class="slider-line">
            <div class="slider-track">
              <input
                type="range"
                class="ios-slider"
                min="10"
                max="100"
                step="5"
                v-model.number="quality"
              />
              <div class="slider-labels">
                <span class="slider-label-item" :class="{ active: quality <= 40 }">高压缩</span>
                <span class="slider-label-item" :class="{ active: quality > 40 && quality <= 80 }">适中</span>
                <span class="slider-label-item" :class="{ active: quality > 80 }">保画质</span>
              </div>
            </div>
            <div class="rate-badge" :class="qualityLevelClass">{{ quality }}</div>
          </div>
          <div class="hint-text">质量越低压缩越狠，10 为最小体积、100 为几乎不压缩</div>
        </div>

        <!-- 输出格式 -->
        <div class="form-row">
          <div class="label">输出格式</div>
          <div class="segmented">
            <button
              v-for="opt in formatOptions"
              :key="opt.value"
              class="seg-item"
              :class="{ active: outputFormat === opt.value }"
              @click="outputFormat = opt.value"
            >{{ opt.label }}</button>
          </div>
          <div class="hint-text">转 JPG/PNG 会丢弃透明背景；保持原格式则按原类型压缩</div>
        </div>

        <!-- 输出文件夹 -->
        <div class="form-row">
          <div class="label">输出文件夹</div>
          <div class="input-line">
            <div class="ios-input" :class="{ placeholder: !outputDir }">
              {{ outputDir || '请选择输出文件夹' }}
            </div>
            <button class="ios-btn" @click="selectOutputDir">选择</button>
          </div>
        </div>

        <!-- 文件管理区 -->
        <div class="form-row">
          <div class="file-header">
            <span class="label">文件列表（{{ fileList.length }} 个）</span>
            <div class="file-actions">
              <button class="ios-btn-sm" @click="selectInputFiles">
                <app-icon name="add" /> 添加文件
              </button>
              <button class="ios-btn-sm" @click="selectInputFolder">
                <app-icon name="folder-open" /> 选择文件夹
              </button>
            </div>
          </div>
        </div>

        <!-- 文件列表 -->
        <div v-if="fileList.length > 0" class="file-list">
          <div
            v-for="(file, idx) in fileList"
            :key="file.path"
            class="file-row"
            :class="{ 'row-done': file.status === 'done', 'row-fail': file.status === 'fail', 'row-processing': file.status === 'processing' }"
          >
            <div class="file-name" :title="file.path">{{ file.name }}</div>
            <div class="file-info-row">
              <span class="file-size">{{ formatSize(file.originalSize) }}</span>
              <span v-if="file.status === 'done'" class="file-arrow">→</span>
              <span v-if="file.status === 'done'" class="file-size file-size-new">{{ formatSize(file.compressedSize) }}</span>
              <span v-if="file.status === 'done'" class="file-reduce">↓{{ file.reductionPct }}%</span>
              <span v-if="file.status === 'pending'" class="file-status pending">等待中</span>
              <span v-if="file.status === 'processing'" class="file-status processing">压缩中…</span>
              <span v-if="file.status === 'done'" class="file-status done">完成</span>
              <span v-if="file.status === 'fail'" class="file-status fail" :title="file.error">{{ file.error || '失败' }}</span>
            </div>
            <div v-if="file.status === 'processing'" class="sub-progress-bar">
              <div class="sub-progress-fill" :style="{ width: (file.progress || 0) + '%' }"></div>
            </div>
            <button
              v-if="file.status !== 'processing'"
              class="file-remove"
              @click="removeFile(idx)"
            >×</button>
          </div>
        </div>

        <div v-else class="file-list-empty">
          <app-icon name="image" size="32px" style="color:#ccc" />
          <p>请添加要压缩的图片</p>
        </div>

        <!-- 操作按钮 -->
        <div class="action-row">
          <button class="ios-primary-btn" :disabled="processing || !canCompress" @click="startBatchCompress">
            {{ processing ? `压缩中 (${doneCount}/${fileList.length})…` : `开始压缩 ${fileList.length} 个文件` }}
          </button>
          <button v-if="processing" class="ios-btn-cancel" @click="stopCompress">停止</button>
        </div>

        <!-- 总体进度条 -->
        <div v-if="processing" class="progress-section">
          <div class="progress-info">
            <span>{{ progressMessage }}</span>
            <span>{{ doneCount }} / {{ fileList.length }}</span>
          </div>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" :style="{ width: overallProgress + '%' }"></div>
          </div>
        </div>

        <!-- 结果汇总 -->
        <div v-if="batchFinished" class="result-info">
          <div class="result-summary">
            <span v-if="failCount === 0" class="success">全部压缩成功！</span>
            <span v-else class="result-mixed">
              完成 {{ doneCount }} 个
              <span v-if="failCount > 0" class="fail" style="margin-left:8px">{{ failCount }} 个失败</span>
            </span>
          </div>
          <div class="result-stats">
            <span>原始总大小：{{ formatSize(totalOriginalSize) }}</span>
            <span class="success-color" style="margin-left:12px">压缩后总大小：{{ formatSize(totalCompressedSize) }}</span>
            <span class="success-color" style="margin-left:12px">总共减小：{{ totalReductionPercent }}%</span>
          </div>
          <div class="result-actions">
            <button class="link-btn" @click="openOutputFolder">查看输出文件夹</button>
            <button class="link-btn" @click="handleClear">重新开始</button>
          </div>
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup>
import { ref, computed, onBeforeUnmount } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'
import glassMessage from '../../../../components/GlassMessage/glassMessage'

const quality = ref(70)
const outputFormat = ref('')
const outputDir = ref('')
const fileList = ref([])
const processing = ref(false)
const batchFinished = ref(false)
const progressMessage = ref('')
const stopFlag = ref(false)

let activeEventSource = null

const formatOptions = [
  { label: '保持原格式', value: '' },
  { label: 'JPG', value: 'jpg' },
  { label: 'PNG', value: 'png' },
  { label: 'WEBP', value: 'webp' },
]

const doneCount = computed(() => fileList.value.filter(f => f.status === 'done').length)
const failCount = computed(() => fileList.value.filter(f => f.status === 'fail').length)

const overallProgress = computed(() => {
  if (fileList.value.length === 0) return 0
  const total = fileList.value.reduce((sum, f) => {
    if (f.status === 'done') return sum + 100
    if (f.status === 'fail') return sum + 100
    if (f.status === 'processing') return sum + (f.progress || 0)
    return sum
  }, 0)
  return Math.round(total / fileList.value.length)
})

const canCompress = computed(() => fileList.value.length > 0 && outputDir.value)

const totalOriginalSize = computed(() => fileList.value.reduce((s, f) => s + (f.originalSize || 0), 0))
const totalCompressedSize = computed(() => fileList.value.reduce((s, f) => s + (f.compressedSize || 0), 0))
const totalReductionPercent = computed(() => {
  if (!totalOriginalSize.value) return 0
  return Math.round((1 - totalCompressedSize.value / totalOriginalSize.value) * 100)
})

const qualityLevelClass = computed(() => {
  if (quality.value <= 40) return 'rate-high'
  if (quality.value <= 80) return 'rate-mid'
  return 'rate-low'
})

function formatSize(bytes) {
  if (bytes === null || bytes === undefined) return '--'
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
}

async function addFiles(paths) {
  const existing = new Set(fileList.value.map(f => f.path))
  const newFiles = []
  for (const p of paths) {
    if (existing.has(p)) continue
    const name = p.replace(/\\/g, '/').split('/').pop() || p
    let size = null
    if (window.electronAPI && window.electronAPI.getFileSize) {
      size = await window.electronAPI.getFileSize(p)
    } else {
      try {
        const resp = await fetch(`http://127.0.0.1:1494/api/tools/get-file-size?path=${encodeURIComponent(p)}`)
        const data = await resp.json()
        size = data.size
      } catch (e) { /* 忽略 */ }
    }
    newFiles.push({ path: p, name, originalSize: size, status: 'pending', compressedSize: null, error: '', reductionPct: 0, progress: 0 })
  }
  if (newFiles.length === 0) {
    glassMessage.info('所选文件已在列表中')
    return
  }
  fileList.value = [...fileList.value, ...newFiles]
}

function browserSelectFiles(accept = 'image/*', multiple = true) {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = accept
    input.multiple = multiple
    input.style.display = 'none'
    document.body.appendChild(input)
    input.addEventListener('change', () => {
      const files = Array.from(input.files || [])
      document.body.removeChild(input)
      resolve(files)
    })
    input.addEventListener('cancel', () => {
      document.body.removeChild(input)
      resolve([])
    })
    const onFocus = () => {
      setTimeout(() => {
        if (document.body.contains(input) && input.files && input.files.length === 0) {
          document.body.removeChild(input)
          resolve([])
        }
      }, 500)
    }
    window.addEventListener('focus', onFocus, { once: true })
    input.click()
  })
}

const selectInputFiles = async () => {
  if (window.electronAPI && window.electronAPI.selectFiles) {
    const paths = await window.electronAPI.selectFiles([
      { name: '图片文件', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif', 'tif', 'tiff'] }
    ])
    if (paths && paths.length > 0) await addFiles(paths)
    return
  }
  if (window.electronAPI && window.electronAPI.selectFile) {
    const path = await window.electronAPI.selectFile()
    if (path) await addFiles([path])
    return
  }
  try {
    const files = await browserSelectFiles('image/*', true)
    if (files.length > 0) glassMessage.warning('浏览器模式下无法获取完整文件路径，请使用 Electron 应用')
  } catch (e) {
    glassMessage.warning('文件选择失败')
  }
}

const selectInputFolder = async () => {
  if (window.electronAPI && window.electronAPI.selectFolder) {
    const folder = await window.electronAPI.selectFolder()
    if (!folder) return
    try {
      const resp = await fetch(`http://127.0.0.1:1494/api/tools/list-image-files?folder=${encodeURIComponent(folder)}`)
      const data = await resp.json()
      if (data.code === 0 && data.files.length > 0) {
        const paths = data.files.map(f => f.path)
        await addFiles(paths)
      } else {
        glassMessage.info('该文件夹内没有图片文件')
      }
    } catch (e) {
      glassMessage.warning('扫描文件夹失败，请确认后端已启动')
    }
  } else {
    glassMessage.warning('未检测到 Electron 环境，请使用添加文件按钮')
  }
}

const removeFile = (idx) => fileList.value.splice(idx, 1)

const selectOutputDir = async () => {
  if (window.electronAPI && window.electronAPI.selectFolder) {
    const path = await window.electronAPI.selectFolder()
    if (path) outputDir.value = path
  } else {
    glassMessage.warning('未检测到 Electron 环境')
  }
}

const handleClear = () => {
  fileList.value = []
  outputDir.value = ''
  quality.value = 70
  outputFormat.value = ''
  progressMessage.value = ''
  processing.value = false
  batchFinished.value = false
  stopFlag.value = false
  if (activeEventSource) {
    activeEventSource.close()
    activeEventSource = null
  }
}

const openOutputFolder = () => {
  if (window.electronAPI && window.electronAPI.openFolder && outputDir.value) {
    window.electronAPI.openFolder(outputDir.value)
  }
}

const stopCompress = () => {
  stopFlag.value = true
  if (activeEventSource) {
    activeEventSource.close()
    activeEventSource = null
  }
}

function compressSingleFile(fileItem) {
  return new Promise((resolve) => {
    fileItem.status = 'processing'
    fileItem.progress = 0
    fileItem.error = ''

    const params = new URLSearchParams({
      input_file: fileItem.path,
      output_dir: outputDir.value,
      quality: String(quality.value),
      output_format: outputFormat.value,
    })

    const sseUrl = `http://127.0.0.1:1494/api/sse/compress-image?${params.toString()}`
    const eventSource = new EventSource(sseUrl)
    activeEventSource = eventSource

    let finished = false
    let timeoutId = null

    const cleanup = () => {
      if (timeoutId) clearTimeout(timeoutId)
      try { eventSource.close() } catch (e) { /* ignore */ }
      if (activeEventSource === eventSource) activeEventSource = null
    }
    const finish = () => {
      if (finished) return
      finished = true
      cleanup()
      resolve()
    }

    eventSource.onopen = function () { console.log('[SSE] 连接已建立:', fileItem.name) }

    eventSource.onmessage = function (event) {
      if (stopFlag.value) {
        fileItem.status = 'fail'
        fileItem.error = '已停止'
        finish()
        return
      }
      try {
        const data = JSON.parse(event.data)
        if (data.type === 'progress') {
          if (data.progress !== undefined) fileItem.progress = data.progress
        }
        if (data.type === 'file_info' && data.original_size !== undefined) {
          fileItem.originalSize = data.original_size
        }
        if (data.code !== undefined) {
          if (data.code === 0) {
            fileItem.status = 'done'
            fileItem.compressedSize = data.compressed_size || 0
            fileItem.reductionPct = data.reduction_pct || 0
            fileItem.outputFile = data.output_file || ''
            console.log('[SSE] 压缩完成:', fileItem.name)
          } else {
            fileItem.status = 'fail'
            fileItem.error = data.message || '压缩失败'
            console.log('[SSE] 压缩失败:', fileItem.name, data.message)
          }
          finish()
        }
      } catch (e) {
        fileItem.status = 'fail'
        fileItem.error = '解析消息失败'
        console.error('[SSE] 消息解析错误:', e)
        finish()
      }
    }

    eventSource.onerror = function () {
      console.log('[SSE] 连接错误/关闭:', fileItem.name, 'readyState:', eventSource.readyState)
      if (!finished) {
        if (eventSource.readyState === EventSource.CLOSED && fileItem.status !== 'processing') {
          finish()
        } else if (eventSource.readyState === EventSource.CLOSED && fileItem.status === 'processing') {
          fileItem.status = 'fail'
          fileItem.error = '处理中断'
          finish()
        } else {
          fileItem.status = 'fail'
          fileItem.error = 'SSE 连接失败'
          finish()
        }
      }
    }

    timeoutId = setTimeout(() => {
      if (!finished) {
        fileItem.status = 'fail'
        fileItem.error = '压缩超时'
        finish()
      }
    }, 600000)
  })
}

const startBatchCompress = async () => {
  if (!canCompress.value || processing.value) return
  processing.value = true
  batchFinished.value = false
  stopFlag.value = false
  activeEventSource = null

  fileList.value.forEach(f => {
    f.status = 'pending'
    f.compressedSize = null
    f.error = ''
    f.reductionPct = 0
    f.progress = 0
  })

  for (let i = 0; i < fileList.value.length; i++) {
    if (stopFlag.value) break
    const file = fileList.value[i]
    progressMessage.value = `正在压缩: ${file.name}`
    await compressSingleFile(file)
    if (stopFlag.value) break
    if (i < fileList.value.length - 1) await new Promise(r => setTimeout(r, 300))
  }

  processing.value = false
  batchFinished.value = true
  activeEventSource = null
  progressMessage.value = stopFlag.value ? '已停止' : '全部处理完成'
}

onBeforeUnmount(() => {
  if (activeEventSource) {
    try { activeEventSource.close() } catch (e) { /* ignore */ }
  }
})
</script>

<style scoped>
.excel-compress-container { display: flex; justify-content: center; padding-top: 20px; }
.compress-card {
  width: 100%; max-width: 600px; padding: 24px; border-radius: 22px;
  background: linear-gradient(180deg, rgba(255,255,255,0.75), rgba(255,255,255,0.55));
  backdrop-filter: blur(18px);
  box-shadow: 0 20px 40px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.9);
}
.form-row { margin-bottom: 18px; }
.label { font-size: 14px; color: #666; margin-bottom: 6px; }
.input-line { display: flex; gap: 10px; }
.ios-input {
  flex: 1; padding: 10px 14px; border-radius: 14px; font-size: 13px; color: #333;
  background: rgba(255,255,255,0.65); backdrop-filter: blur(8px);
  box-shadow: inset 0 1px 2px rgba(0,0,0,0.08);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.ios-input.placeholder { color: #aaa; }
.ios-btn {
  padding: 0 16px; border-radius: 14px; border: none; cursor: pointer;
  background: rgba(255,255,255,0.85); color: #007aff; font-weight: 500;
  box-shadow: 0 6px 14px rgba(0,0,0,0.1), inset 0 1px 0 rgba(255,255,255,0.9);
  transition: all .2s ease;
}
.ios-btn:active { transform: scale(0.96); }
.hint-text { font-size: 11px; color: #aaa; margin-top: 4px; }
.segmented {
  display: inline-flex; padding: 3px; border-radius: 12px;
  background: rgba(0,0,0,0.05); backdrop-filter: blur(8px); flex-wrap: wrap; gap: 2px;
}
.seg-item {
  border: none; cursor: pointer; padding: 6px 14px; border-radius: 9px;
  font-size: 13px; font-weight: 500; color: #888; background: transparent;
  transition: all .2s ease;
}
.seg-item.active { background: #fff; color: #007aff; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
.ios-btn-sm {
  padding: 6px 12px; border-radius: 10px; border: none; cursor: pointer;
  font-size: 12px; background: rgba(255,255,255,0.8); color: #007aff; font-weight: 500;
  display: inline-flex; align-items: center; gap: 4px;
  box-shadow: 0 4px 10px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.8);
  transition: all .2s ease;
}
.ios-btn-sm:active { transform: scale(0.95); }
.file-header { display: flex; align-items: center; justify-content: space-between; }
.file-header .label { margin-bottom: 0; }
.file-actions { display: flex; gap: 8px; }
.file-list { margin-bottom: 10px; max-height: 320px; overflow-y: auto; }
.file-list::-webkit-scrollbar { width: 4px; }
.file-list::-webkit-scrollbar-thumb { border-radius: 2px; background: rgba(0,0,0,0.15); }
.file-row {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 10px 12px;
  margin-bottom: 6px; border-radius: 12px; background: rgba(255,255,255,0.55);
  backdrop-filter: blur(8px); box-shadow: 0 1px 3px rgba(0,0,0,0.06);
  position: relative; transition: background 0.2s;
}
.file-row.row-processing { background: rgba(0,122,255,0.08); }
.file-row.row-done { background: rgba(52,199,89,0.08); }
.file-row.row-fail { background: rgba(255,59,48,0.06); }
.file-name {
  flex: 1; min-width: 0; font-size: 13px; font-weight: 500; color: #333;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.file-info-row { display: flex; align-items: center; gap: 6px; width: 100%; font-size: 11px; }
.file-size { color: #999; }
.file-arrow { color: #ccc; }
.file-size-new { color: #333; }
.file-reduce { color: #34c759; font-weight: 600; }
.file-status { font-weight: 500; margin-left: auto; }
.file-status.pending { color: #aaa; }
.file-status.processing { color: #007aff; }
.file-status.done { color: #34c759; }
.file-status.fail { color: #ff3b30; max-width: 100px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sub-progress-bar { width: 100%; height: 3px; border-radius: 2px; background: rgba(0,0,0,0.06); overflow: hidden; }
.sub-progress-fill { height: 100%; border-radius: 2px; background: linear-gradient(90deg, #007aff, #5ac8fa); transition: width 0.2s ease; }
.file-remove {
  position: absolute; top: 6px; right: 8px; width: 20px; height: 20px; border-radius: 50%;
  border: none; background: rgba(0,0,0,0.08); color: #999; cursor: pointer; font-size: 13px;
  display: flex; align-items: center; justify-content: center; line-height: 1; transition: all 0.15s;
}
.file-remove:hover { background: rgba(255,59,48,0.15); color: #ff3b30; }
.file-list-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 30px 0 20px; color: #ccc; font-size: 13px; }
.file-list-empty p { margin-top: 8px; }
.action-row { display: flex; gap: 10px; }
.ios-primary-btn {
  flex: 1; margin-top: 10px; padding: 12px 0; border-radius: 18px; border: none; cursor: pointer;
  background: linear-gradient(180deg,#4da3ff,#007aff); color: white; font-size: 15px; font-weight: 600;
  box-shadow: 0 12px 24px rgba(0,122,255,0.35), inset 0 1px 0 rgba(255,255,255,0.6);
}
.ios-primary-btn:disabled { opacity: 0.5; box-shadow: none; }
.ios-btn-cancel {
  margin-top: 10px; padding: 12px 20px; border-radius: 18px; border: none; cursor: pointer;
  background: rgba(255,59,48,0.1); color: #ff3b30; font-size: 14px; font-weight: 500; transition: all 0.2s;
}
.ios-btn-cancel:active { transform: scale(0.95); }
.slider-line { display: flex; align-items: center; gap: 14px; }
.slider-track { flex: 1; }
.ios-slider {
  width: 100%; height: 6px; -webkit-appearance: none; appearance: none; border-radius: 3px;
  background: linear-gradient(90deg, #4cd964, #ffcc02, #ff3b30); outline: none; cursor: pointer;
}
.ios-slider::-webkit-slider-thumb {
  -webkit-appearance: none; appearance: none; width: 28px; height: 28px; border-radius: 50%;
  background: #fff; border: 2px solid #007aff; box-shadow: 0 2px 8px rgba(0,0,0,0.15), 0 0 0 4px rgba(0,122,255,0.12);
  cursor: pointer; transition: transform 0.15s ease;
}
.ios-slider::-webkit-slider-thumb:active { transform: scale(1.15); }
.slider-labels { display: flex; justify-content: space-between; margin-top: 4px; padding: 0 4px; }
.slider-label-item { font-size: 11px; color: rgba(60,60,67,0.45); transition: color 0.2s; }
.slider-label-item.active { color: #007aff; font-weight: 600; }
.rate-badge {
  flex-shrink: 0; width: 52px; height: 52px; display: flex; align-items: center; justify-content: center;
  font-size: 16px; font-weight: 700; color: #fff; border-radius: 16px; letter-spacing: -0.02em;
}
.rate-badge.rate-low { background: linear-gradient(145deg, #4cd964, #34c759); box-shadow: 0 4px 12px rgba(76,217,100,0.4); }
.rate-badge.rate-mid { background: linear-gradient(145deg, #ffcc02, #ff9500); box-shadow: 0 4px 12px rgba(255,149,0,0.4); }
.rate-badge.rate-high { background: linear-gradient(145deg, #ff6b6b, #ff3b30); box-shadow: 0 4px 12px rgba(255,59,48,0.4); }
.progress-section { margin-top: 14px; }
.progress-info { display: flex; justify-content: space-between; font-size: 12px; color: #888; margin-bottom: 6px; }
.progress-bar-bg { height: 6px; border-radius: 3px; background: rgba(0,0,0,0.08); overflow: hidden; }
.progress-bar-fill { height: 100%; border-radius: 3px; background: linear-gradient(90deg, #007aff, #5ac8fa); transition: width 0.3s ease; }
.result-info { margin-top: 16px; text-align: center; font-size: 14px; }
.result-summary { font-weight: 600; margin-bottom: 6px; }
.result-mixed { color: #333; }
.result-stats { font-size: 12px; color: #888; margin-bottom: 8px; }
.success { color: #2ecc71; font-weight: 500; }
.fail { color: #ff4d4f; }
.success-color { color: #34c759; }
.link-btn { background: none; border: none; color: #007aff; cursor: pointer; font-size: 14px; }
.ios-clear-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; border-radius: 999px;
  border: none; cursor: pointer; transition: all 0.2s ease;
  background: rgba(255,255,255,0.75); backdrop-filter: blur(10px); color: #ff3b30;
  box-shadow: 0 4px 10px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.8);
}
.ios-clear-btn:hover { background: rgba(255,255,255,0.9); transform: translateY(-1px); box-shadow: 0 6px 15px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.9); }
.ios-clear-btn:active { transform: scale(0.95) translateY(0); transition: transform 0.1s ease; }
</style>
