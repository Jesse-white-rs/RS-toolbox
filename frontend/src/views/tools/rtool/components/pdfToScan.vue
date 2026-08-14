<template>
  <TwoPage title="PDF 转扫描件">
    <template #header-action>
      <button class="ios-clear-btn" @click="handleClear">
        <svg-icon name="delete" />
        清空
      </button>
    </template>

    <div class="scan-container">
      <div class="scan-grid">
        <!-- 左侧：预览 -->
        <div class="scan-col">
          <div class="preview-card ios-glass">
            <div class="preview-title">预览（首页）</div>
            <div class="preview-box">
              <img v-if="previewUrl" :src="previewUrl" class="preview-img" alt="预览" />
              <div v-else class="preview-empty">
                <app-icon name="file-pdf" size="32px" style="color:#ccc" />
                <p>{{ previewHint }}</p>
              </div>
            </div>
            <div class="preview-tip">拖动下方滑块即可实时预览扫描效果</div>
          </div>
        </div>

        <!-- 右侧：设置 + 文件 -->
        <div class="scan-col">
          <div class="settings-card ios-glass">
            <!-- 色彩模式 -->
            <div class="form-row">
              <div class="label">色彩模式</div>
              <div class="segmented">
                <button
                  v-for="opt in colorOptions"
                  :key="opt.value"
                  class="seg-item"
                  :class="{ active: colorMode === opt.value }"
                  @click="colorMode = opt.value"
                >{{ opt.label }}</button>
              </div>
            </div>

            <!-- DPI -->
            <div class="form-row">
              <div class="slider-head">
                <span class="label">扫描分辨率（DPI）</span>
                <span class="val-badge">{{ dpi }}</span>
              </div>
              <input type="range" class="ios-slider" min="72" max="600" step="12"
                     v-model.number="dpi" @input="onSettingChange" />
              <div class="slider-labels">
                <span :class="{ active: dpi <= 150 }">普通</span>
                <span :class="{ active: dpi > 150 && dpi <= 300 }">清晰</span>
                <span :class="{ active: dpi > 300 }">高清</span>
              </div>
            </div>

            <!-- 亮度 -->
            <div class="form-row">
              <div class="slider-head">
                <span class="label">亮度</span>
                <span class="val-badge">{{ brightness }}</span>
              </div>
              <input type="range" class="ios-slider" min="0" max="100" step="1"
                     v-model.number="brightness" @input="onSettingChange" />
            </div>

            <!-- 对比度 -->
            <div class="form-row">
              <div class="slider-head">
                <span class="label">对比度</span>
                <span class="val-badge">{{ contrast }}</span>
              </div>
              <input type="range" class="ios-slider" min="0" max="100" step="1"
                     v-model.number="contrast" @input="onSettingChange" />
            </div>

            <!-- 噪点 -->
            <div class="form-row">
              <div class="slider-head">
                <span class="label">噪点</span>
                <span class="val-badge">{{ noise }}</span>
              </div>
              <input type="range" class="ios-slider" min="0" max="100" step="1"
                     v-model.number="noise" @input="onSettingChange" />
            </div>

            <!-- 模糊 -->
            <div class="form-row">
              <div class="slider-head">
                <span class="label">柔化模糊</span>
                <span class="val-badge">{{ blur }}</span>
              </div>
              <input type="range" class="ios-slider" min="0" max="100" step="1"
                     v-model.number="blur" @input="onSettingChange" />
            </div>

            <!-- 旋转 -->
            <div class="form-row">
              <div class="slider-head">
                <span class="label">旋转角度</span>
                <span class="val-badge">{{ rotate }}°</span>
              </div>
              <input type="range" class="ios-slider" min="-15" max="15" step="1"
                     v-model.number="rotate" @input="onSettingChange" />
            </div>

            <!-- 边缘暗角 -->
            <div class="form-row">
              <div class="slider-head">
                <span class="label">边缘暗角</span>
                <span class="val-badge">{{ edge }}</span>
              </div>
              <input type="range" class="ios-slider" min="0" max="100" step="1"
                     v-model.number="edge" @input="onSettingChange" />
            </div>

            <button class="reset-btn" @click="resetSettings">恢复默认</button>
          </div>

          <!-- 文件列表 -->
          <div class="file-card ios-glass">
            <div class="file-header">
              <span class="label">文件列表（{{ fileList.length }} 个）</span>
              <div class="file-actions">
                <button class="ios-btn-sm" @click="selectInputFiles">
                  <app-icon name="add" /> 添加文件
                </button>
              </div>
            </div>

            <div v-if="fileList.length > 0" class="file-list">
              <div
                v-for="(file, idx) in fileList"
                :key="file.path"
                class="file-row"
                :class="{ 'row-done': file.status === 'done', 'row-fail': file.status === 'fail' }"
              >
                <div class="file-name" :title="file.path">{{ file.name }}</div>
                <div class="file-info-row">
                  <span class="file-size">{{ formatSize(file.originalSize) }}</span>
                  <span v-if="file.status === 'pending'" class="file-status pending">等待中</span>
                  <span v-if="file.status === 'processing'" class="file-status processing">转换中…</span>
                  <span v-if="file.status === 'done'" class="file-status done">完成</span>
                  <span v-if="file.status === 'fail'" class="file-status fail" :title="file.error">{{ file.error || '失败' }}</span>
                </div>
                <button
                  v-if="file.status !== 'processing'"
                  class="file-remove"
                  @click="removeFile(idx)"
                >×</button>
              </div>
            </div>

            <div v-else class="file-list-empty">
              <app-icon name="file-pdf" size="32px" style="color:#ccc" />
              <p>请添加要转换的 PDF 文件</p>
            </div>

            <!-- 输出文件夹 -->
            <div class="form-row out-row">
              <div class="label">输出文件夹</div>
              <div class="input-line">
                <div class="ios-input" :class="{ placeholder: !outputDir }">
                  {{ outputDir || '请选择输出文件夹' }}
                </div>
                <button class="ios-btn" @click="selectOutputDir">选择</button>
              </div>
            </div>

            <div class="action-row">
              <button class="ios-primary-btn" :disabled="processing || !canStart" @click="startBatch">
                {{ processing ? `转换中 (${doneCount}/${fileList.length})…` : `开始转换 ${fileList.length} 个文件` }}
              </button>
              <button v-if="processing" class="ios-btn-cancel" @click="stopConvert">停止</button>
            </div>

            <div v-if="processing" class="progress-section">
              <div class="progress-info">
                <span>{{ progressMessage }}</span>
                <span>{{ doneCount }} / {{ fileList.length }}</span>
              </div>
              <div class="progress-bar-bg">
                <div class="progress-bar-fill" :style="{ width: overallProgress + '%' }"></div>
              </div>
            </div>

            <div v-if="batchFinished" class="result-info">
              <div class="result-summary">
                <span v-if="failCount === 0" class="success">全部转换成功！</span>
                <span v-else class="result-mixed">
                  完成 {{ doneCount }} 个
                  <span v-if="failCount > 0" class="fail" style="margin-left:8px">{{ failCount }} 个失败</span>
                </span>
              </div>
              <div class="result-actions">
                <button class="link-btn" @click="openOutputFolder">查看输出文件夹</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup>
import { ref, computed, onBeforeUnmount, watch } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'
import glassMessage from '../../../../components/GlassMessage/glassMessage'

// ===================== 扫描设置 =====================
const colorOptions = [
  { label: '灰度', value: 'gray' },
  { label: '彩色', value: 'color' },
]
const DEFAULTS = {
  colorMode: 'gray',
  dpi: 200,
  brightness: 50,
  contrast: 50,
  noise: 25,
  blur: 8,
  rotate: 0,
  edge: 25,
}
const colorMode = ref(DEFAULTS.colorMode)
const dpi = ref(DEFAULTS.dpi)
const brightness = ref(DEFAULTS.brightness)
const contrast = ref(DEFAULTS.contrast)
const noise = ref(DEFAULTS.noise)
const blur = ref(DEFAULTS.blur)
const rotate = ref(DEFAULTS.rotate)
const edge = ref(DEFAULTS.edge)

function resetSettings() {
  colorMode.value = DEFAULTS.colorMode
  dpi.value = DEFAULTS.dpi
  brightness.value = DEFAULTS.brightness
  contrast.value = DEFAULTS.contrast
  noise.value = DEFAULTS.noise
  blur.value = DEFAULTS.blur
  rotate.value = DEFAULTS.rotate
  edge.value = DEFAULTS.edge
  onSettingChange()
}

// ===================== 文件列表 =====================
const fileList = ref([])
const outputDir = ref('')
const processing = ref(false)
const batchFinished = ref(false)
const progressMessage = ref('')
const stopFlag = ref(false)
const previewUrl = ref('')
const previewHint = ref('添加 PDF 后显示预览')

let activeEventSource = null
let previewTimer = null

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

const canStart = computed(() => fileList.value.length > 0 && outputDir.value)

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
    newFiles.push({ path: p, name, originalSize: size, status: 'pending', error: '', progress: 0 })
  }
  if (newFiles.length === 0) {
    glassMessage.info('所选文件已在列表中')
    return
  }
  fileList.value = [...fileList.value, ...newFiles]
  requestPreview()
}

function browserSelectFiles(accept = '.pdf', multiple = true) {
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
      { name: 'PDF文件', extensions: ['pdf'] }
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
    const files = await browserSelectFiles('.pdf', true)
    if (files.length > 0) glassMessage.warning('浏览器模式下无法获取完整文件路径，请使用 Electron 应用')
  } catch (e) {
    glassMessage.warning('文件选择失败')
  }
}

const removeFile = (idx) => {
  fileList.value.splice(idx, 1)
  if (fileList.value.length > 0) requestPreview()
  else previewUrl.value = ''
}

const selectOutputDir = async () => {
  if (window.electronAPI && window.electronAPI.selectFolder) {
    const path = await window.electronAPI.selectFolder()
    if (path) outputDir.value = path
  } else {
    glassMessage.warning('未检测到 Electron 环境')
  }
}

const openOutputFolder = () => {
  if (window.electronAPI && window.electronAPI.openFolder && outputDir.value) {
    window.electronAPI.openFolder(outputDir.value)
  }
}

const handleClear = () => {
  fileList.value = []
  outputDir.value = ''
  progressMessage.value = ''
  processing.value = false
  batchFinished.value = false
  stopFlag.value = false
  previewUrl.value = ''
  if (activeEventSource) {
    activeEventSource.close()
    activeEventSource = null
  }
}

// ===================== 实时预览 =====================
function requestPreview() {
  if (previewTimer) clearTimeout(previewTimer)
  previewTimer = setTimeout(doPreview, 350)
}

async function doPreview() {
  const first = fileList.value[0]
  if (!first) { previewUrl.value = ''; return }
  previewHint.value = '预览生成中…'
  try {
    const resp = await fetch('http://127.0.0.1:1494/api/tools/pdf-scan-preview', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input_file: first.path,
        dpi: dpi.value,
        color: colorMode.value,
        brightness: brightness.value,
        contrast: contrast.value,
        noise: noise.value,
        blur: blur.value,
        rotate: rotate.value,
        edge: edge.value,
      }),
    })
    const data = await resp.json()
    if (data.code === 0 && data.preview) {
      previewUrl.value = data.preview
      previewHint.value = '添加 PDF 后显示预览'
    } else {
      previewUrl.value = ''
      previewHint.value = data.message || '预览失败'
    }
  } catch (e) {
    previewUrl.value = ''
    previewHint.value = '预览失败，请确认后端已启动'
  }
}

function onSettingChange() {
  requestPreview()
}

// 监听文件首个变化触发预览
watch(() => fileList.value.map(f => f.path).join('|'), () => {
  if (fileList.value.length > 0) requestPreview()
})

// ===================== 批量转换 =====================
function convertSingleFile(fileItem) {
  return new Promise((resolve) => {
    fileItem.status = 'processing'
    fileItem.error = ''
    fileItem.progress = 0

    const params = new URLSearchParams({
      input_file: fileItem.path,
      output_dir: outputDir.value,
      dpi: String(dpi.value),
      color: colorMode.value,
      brightness: String(brightness.value),
      contrast: String(contrast.value),
      noise: String(noise.value),
      blur: String(blur.value),
      rotate: String(rotate.value),
      edge: String(edge.value),
    })

    const sseUrl = `http://127.0.0.1:1494/api/sse/pdf-to-scan?${params.toString()}`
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
          } else {
            fileItem.status = 'fail'
            fileItem.error = data.message || '转换失败'
          }
          finish()
        }
      } catch (e) {
        fileItem.status = 'fail'
        fileItem.error = '解析消息失败'
        finish()
      }
    }

    eventSource.onerror = function () {
      if (!finished) {
        fileItem.status = 'fail'
        fileItem.error = 'SSE 连接失败'
        finish()
      }
    }

    timeoutId = setTimeout(() => {
      if (!finished) {
        fileItem.status = 'fail'
        fileItem.error = '转换超时'
        finish()
      }
    }, 600000)
  })
}

const startBatch = async () => {
  if (!canStart.value || processing.value) return
  processing.value = true
  batchFinished.value = false
  stopFlag.value = false
  activeEventSource = null

  fileList.value.forEach(f => {
    f.status = 'pending'
    f.error = ''
    f.progress = 0
  })

  for (let i = 0; i < fileList.value.length; i++) {
    if (stopFlag.value) break
    const file = fileList.value[i]
    progressMessage.value = `正在转换: ${file.name}`
    await convertSingleFile(file)
    if (stopFlag.value) break
    if (i < fileList.value.length - 1) await new Promise(r => setTimeout(r, 300))
  }

  processing.value = false
  batchFinished.value = true
  activeEventSource = null
  progressMessage.value = stopFlag.value ? '已停止' : '全部处理完成'
}

const stopConvert = () => {
  stopFlag.value = true
  if (activeEventSource) {
    activeEventSource.close()
    activeEventSource = null
  }
}

onBeforeUnmount(() => {
  if (activeEventSource) {
    try { activeEventSource.close() } catch (e) { /* ignore */ }
  }
  if (previewTimer) clearTimeout(previewTimer)
})
</script>

<style scoped>
.scan-container {
  display: flex;
  justify-content: center;
  padding-top: 20px;
}
.scan-grid {
  width: 100%;
  max-width: 920px;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  align-items: start;
}
.scan-col { display: flex; flex-direction: column; gap: 16px; }

.preview-card, .settings-card, .file-card {
  padding: 20px;
  border-radius: 22px;
  background: linear-gradient(180deg, rgba(255,255,255,0.75), rgba(255,255,255,0.55));
  backdrop-filter: blur(18px);
  box-shadow: 0 20px 40px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.9);
}
.preview-title { font-size: 14px; font-weight: 600; color: #333; margin-bottom: 10px; }
.preview-box {
  height: 360px;
  border-radius: 14px;
  background: rgba(0,0,0,0.04);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}
.preview-img { max-width: 100%; max-height: 100%; object-fit: contain; }
.preview-empty {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  color: #ccc; font-size: 13px;
}
.preview-empty p { margin-top: 8px; }
.preview-tip { font-size: 11px; color: #aaa; margin-top: 8px; text-align: center; }

.form-row { margin-bottom: 16px; }
.label { font-size: 14px; color: #666; margin-bottom: 6px; }
.slider-head { display: flex; align-items: center; justify-content: space-between; }
.slider-head .label { margin-bottom: 6px; }
.val-badge {
  flex-shrink: 0; min-width: 38px; height: 24px; padding: 0 8px;
  display: inline-flex; align-items: center; justify-content: center;
  font-size: 13px; font-weight: 700; color: #fff; border-radius: 10px;
  background: linear-gradient(145deg, #5ac8fa, #007aff);
  box-shadow: 0 3px 8px rgba(0,122,255,0.3);
}
.slider-labels { display: flex; justify-content: space-between; margin-top: 4px; padding: 0 4px; }
.slider-labels span { font-size: 11px; color: rgba(60,60,67,0.45); }
.slider-labels span.active { color: #007aff; font-weight: 600; }

/* 分段选择器 */
.segmented { display: inline-flex; padding: 3px; border-radius: 12px; background: rgba(0,0,0,0.05); }
.seg-item {
  border: none; cursor: pointer; padding: 6px 18px; border-radius: 9px;
  font-size: 13px; font-weight: 500; color: #888; background: transparent;
  transition: all .2s ease;
}
.seg-item.active { background: #fff; color: #007aff; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }

.ios-slider {
  width: 100%; height: 6px; -webkit-appearance: none; appearance: none; border-radius: 3px;
  background: linear-gradient(90deg, #4cd964, #ffcc02, #ff3b30); outline: none; cursor: pointer;
}
.ios-slider::-webkit-slider-thumb {
  -webkit-appearance: none; appearance: none; width: 26px; height: 26px; border-radius: 50%;
  background: #fff; border: 2px solid #007aff; box-shadow: 0 2px 8px rgba(0,0,0,0.15), 0 0 0 4px rgba(0,122,255,0.12);
  cursor: pointer; transition: transform 0.15s ease;
}
.ios-slider::-webkit-slider-thumb:active { transform: scale(1.15); }

.reset-btn {
  width: 100%; margin-top: 4px; padding: 8px 0; border-radius: 14px; border: none; cursor: pointer;
  background: rgba(0,0,0,0.05); color: #666; font-size: 13px; font-weight: 500; transition: all .2s;
}
.reset-btn:active { transform: scale(0.98); }

.file-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
.file-header .label { margin-bottom: 0; }
.file-actions { display: flex; gap: 8px; }
.file-list { max-height: 200px; overflow-y: auto; margin-bottom: 10px; }
.file-list::-webkit-scrollbar { width: 4px; }
.file-list::-webkit-scrollbar-thumb { border-radius: 2px; background: rgba(0,0,0,0.15); }
.file-row {
  display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 10px 12px;
  margin-bottom: 6px; border-radius: 12px; background: rgba(255,255,255,0.55);
  backdrop-filter: blur(8px); box-shadow: 0 1px 3px rgba(0,0,0,0.06);
  position: relative; transition: background 0.2s;
}
.file-row.row-done { background: rgba(52,199,89,0.08); }
.file-row.row-fail { background: rgba(255,59,48,0.06); }
.file-name {
  flex: 1; min-width: 0; font-size: 13px; font-weight: 500; color: #333;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.file-info-row { display: flex; align-items: center; gap: 6px; width: 100%; font-size: 11px; }
.file-size { color: #999; }
.file-status { font-weight: 500; margin-left: auto; }
.file-status.pending { color: #aaa; }
.file-status.processing { color: #007aff; }
.file-status.done { color: #34c759; }
.file-status.fail { color: #ff3b30; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.file-remove {
  position: absolute; top: 6px; right: 8px; width: 20px; height: 20px; border-radius: 50%;
  border: none; background: rgba(0,0,0,0.08); color: #999; cursor: pointer; font-size: 13px;
  display: flex; align-items: center; justify-content: center; line-height: 1; transition: all 0.15s;
}
.file-remove:hover { background: rgba(255,59,48,0.15); color: #ff3b30; }
.file-list-empty { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 20px 0; color: #ccc; font-size: 13px; }
.file-list-empty p { margin-top: 8px; }

.out-row { margin-bottom: 12px; }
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
.ios-btn-sm {
  padding: 6px 12px; border-radius: 10px; border: none; cursor: pointer;
  font-size: 12px; background: rgba(255,255,255,0.8); color: #007aff; font-weight: 500;
  display: inline-flex; align-items: center; gap: 4px;
  box-shadow: 0 4px 10px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.8);
  transition: all .2s ease;
}
.ios-btn-sm:active { transform: scale(0.95); }

.action-row { display: flex; gap: 10px; }
.ios-primary-btn {
  flex: 1; margin-top: 6px; padding: 12px 0; border-radius: 18px; border: none; cursor: pointer;
  background: linear-gradient(180deg,#4da3ff,#007aff); color: white; font-size: 15px; font-weight: 600;
  box-shadow: 0 12px 24px rgba(0,122,255,0.35), inset 0 1px 0 rgba(255,255,255,0.6);
}
.ios-primary-btn:disabled { opacity: 0.5; box-shadow: none; }
.ios-btn-cancel {
  margin-top: 6px; padding: 12px 20px; border-radius: 18px; border: none; cursor: pointer;
  background: rgba(255,59,48,0.1); color: #ff3b30; font-size: 14px; font-weight: 500; transition: all 0.2s;
}
.ios-btn-cancel:active { transform: scale(0.95); }

.progress-section { margin-top: 14px; }
.progress-info { display: flex; justify-content: space-between; font-size: 12px; color: #888; margin-bottom: 6px; }
.progress-bar-bg { height: 6px; border-radius: 3px; background: rgba(0,0,0,0.08); overflow: hidden; }
.progress-bar-fill { height: 100%; border-radius: 3px; background: linear-gradient(90deg, #007aff, #5ac8fa); transition: width 0.3s ease; }

.result-info { margin-top: 14px; text-align: center; font-size: 14px; }
.result-summary { font-weight: 600; margin-bottom: 6px; }
.result-mixed { color: #333; }
.success { color: #2ecc71; font-weight: 500; }
.fail { color: #ff4d4f; }
.link-btn { background: none; border: none; color: #007aff; cursor: pointer; font-size: 14px; }

.ios-clear-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 6px 14px; border-radius: 999px;
  border: none; cursor: pointer; transition: all 0.2s ease;
  background: rgba(255,255,255,0.75); backdrop-filter: blur(10px); color: #ff3b30;
  box-shadow: 0 4px 10px rgba(0,0,0,0.08), inset 0 1px 0 rgba(255,255,255,0.8);
}
.ios-clear-btn:hover { background: rgba(255,255,255,0.9); transform: translateY(-1px); box-shadow: 0 6px 15px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.9); }
.ios-clear-btn:active { transform: scale(0.95) translateY(0); transition: transform 0.1s ease; }

@media (max-width: 720px) {
  .scan-grid { grid-template-columns: 1fr; }
}
</style>
