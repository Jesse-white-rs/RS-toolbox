<template>
  <TwoPage title="图片压缩器">
    <template #left>
      <div class="panel">
        <!-- 选择按钮 -->
        <div class="select-actions">
          <button class="btn-select" @click="selectFiles">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg>
            选择图片
          </button>
          <button class="btn-select" @click="selectFolder">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>
            选择文件夹
          </button>
          <button v-if="files.length" class="btn-select btn-compress" @click="compressAll" :disabled="compressing">
            {{ compressing ? `压缩中 ${doneCount}/${files.length}` : '全部压缩' }}
          </button>
          <button v-if="files.length" class="btn-select btn-clear" @click="clearAll">清空</button>
          <input ref="fileInput" type="file" accept="image/*" class="file-inp" @change="onFilesSelected" />
          <input ref="folderInput" type="file" accept="image/*" webkitdirectory class="file-inp" @change="onFilesSelected" />
        </div>

        <!-- 配置栏 -->
        <div class="config-bar" v-if="files.length">
          <div class="config-item">
            <label>质量</label>
            <input type="range" v-model.number="quality" min="10" max="100" step="5" />
            <span class="q-val">{{ quality }}%</span>
          </div>
          <div class="config-item">
            <label>最大宽度</label>
            <input type="number" v-model.number="maxWidth" min="100" max="4000" step="100" class="num-inp" />px
          </div>
          <select v-model="format" class="fmt-select">
            <option value="image/jpeg">JPEG</option>
            <option value="image/png">PNG</option>
            <option value="image/webp">WebP</option>
          </select>
        </div>

        <!-- 文件列表 -->
        <div class="file-list" v-if="files.length">
          <div class="list-header">
            <span>文件列表 ({{ files.length }})</span>
            <span class="list-summary" v-if="totalOriginal">共 {{ formatSize(totalOriginal) }}</span>
          </div>
          <div class="file-items">
            <div
              v-for="(f, idx) in files"
              :key="f.id"
              :class="['file-row', { selected: selectedIdx === idx }]"
              @click="selectedIdx = idx"
            >
              <div class="file-thumb">
                <img v-if="f.originalSrc" :src="f.originalSrc" />
                <span v-else class="thumb-placeholder">🖼</span>
              </div>
              <div class="file-info">
                <div class="file-name" :title="f.name">{{ f.name }}</div>
                <div class="file-meta">
                  <template v-if="f.status === 'done'">
                    <span>{{ formatSize(f.originalSize) }} → </span>
                    <span class="size-new">{{ formatSize(f.compressedSize) }}</span>
                    <span class="saved-pct">-{{ getSavedPct(f) }}%</span>
                  </template>
                  <template v-else-if="f.status === 'compressing'">
                    <span class="compressing-tag">压缩中...</span>
                  </template>
                  <template v-else-if="f.status === 'error'">
                    <span class="error-tag">{{ f.error || '失败' }}</span>
                  </template>
                  <template v-else>
                    <span>{{ formatSize(f.originalSize) }}</span>
                  </template>
                </div>
              </div>
              <div class="file-actions">
                <button
                  v-if="f.status === 'done'"
                  class="btn-icon"
                  title="下载"
                  @click.stop="downloadOne(f)"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                </button>
                <button
                  v-if="f.status !== 'compressing'"
                  class="btn-icon btn-remove"
                  title="移除"
                  @click.stop="removeFile(idx)"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        <!-- 空状态 -->
        <div v-else class="empty-state">
          <span class="empty-icon">🏞️</span>
          <p>选择图片文件或文件夹<br>支持批量压缩</p>
        </div>
      </div>
    </template>

    <template #right>
      <div class="panel">
        <!-- 预览区 -->
        <template v-if="selectedFile">
          <div class="preview-area">
            <img :src="selectedFile.compressedSrc || selectedFile.originalSrc" class="preview-img" />
          </div>
          <div class="preview-info" v-if="selectedFile.status === 'done'">
            <div class="info-row">
              <span class="info-label">文件名</span>
              <span class="info-value">{{ selectedFile.name }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">原始大小</span>
              <span class="info-value">{{ formatSize(selectedFile.originalSize) }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">压缩后</span>
              <span class="info-value size-new">{{ formatSize(selectedFile.compressedSize) }}</span>
            </div>
            <div class="info-row">
              <span class="info-label">节省</span>
              <span class="info-value saved-highlight">
                {{ formatSize(selectedFile.originalSize - selectedFile.compressedSize) }} ({{ getSavedPct(selectedFile) }}%)
              </span>
            </div>
          </div>
          <button
            v-if="selectedFile.status === 'done'"
            class="btn-dl-lg"
            @click="downloadOne(selectedFile)"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            下载此图
          </button>
        </template>

        <!-- 批量统计 -->
        <div class="batch-summary" v-if="doneCount">
          <div class="summary-title">批量统计</div>
          <div class="summary-grid">
            <div class="summary-item">
              <span class="s-label">文件数</span>
              <span class="s-value">{{ files.length }}</span>
            </div>
            <div class="summary-item">
              <span class="s-label">已压缩</span>
              <span class="s-value green">{{ doneCount }}</span>
            </div>
            <div class="summary-item">
              <span class="s-label">原始总大小</span>
              <span class="s-value">{{ formatSize(totalOriginal) }}</span>
            </div>
            <div class="summary-item">
              <span class="s-label">压缩总大小</span>
              <span class="s-value green">{{ formatSize(totalCompressed) }}</span>
            </div>
            <div class="summary-item full-width">
              <span class="s-label">节省总计</span>
              <span class="s-value saved-highlight">{{ formatSize(totalOriginal - totalCompressed) }} ({{ totalSavedPct }}%)</span>
            </div>
          </div>
          <button v-if="doneCount" class="btn-dl-all" @click="downloadAll">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            批量下载 ({{ doneCount }}张)
          </button>
        </div>

        <div v-if="!selectedFile" class="empty">← 选择左侧图片查看预览</div>
      </div>
    </template>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'

interface FileItem {
  id: number
  name: string
  file: File
  originalSize: number
  originalSrc: string
  compressedSize: number
  compressedSrc: string
  compressedBlob: Blob | null
  status: 'pending' | 'compressing' | 'done' | 'error'
  error: string
}

const fileInput = ref<HTMLInputElement>()
const folderInput = ref<HTMLInputElement>()
const files = ref<FileItem[]>([])
const selectedIdx = ref(-1)
const compressing = ref(false)
const quality = ref(80)
const maxWidth = ref(1920)
const format = ref('image/jpeg')
let idCounter = 0

const selectedFile = computed(() => {
  if (selectedIdx.value >= 0 && selectedIdx.value < files.value.length) {
    return files.value[selectedIdx.value]
  }
  return null
})

const doneCount = computed(() => files.value.filter(f => f.status === 'done').length)

const totalOriginal = computed(() => files.value.reduce((s, f) => s + f.originalSize, 0))

const totalCompressed = computed(() =>
  files.value.filter(f => f.status === 'done').reduce((s, f) => s + f.compressedSize, 0)
)

const totalSavedPct = computed(() => {
  if (!totalOriginal.value) return '0'
  return ((totalOriginal.value - totalCompressed.value) / totalOriginal.value * 100).toFixed(1)
})

const formatSize = (b: number) => {
  if (b < 1024) return b + ' B'
  if (b < 1048576) return (b / 1024).toFixed(1) + ' KB'
  return (b / 1048576).toFixed(2) + ' MB'
}

const getSavedPct = (f: FileItem) => {
  if (!f.originalSize) return 0
  return ((f.originalSize - f.compressedSize) / f.originalSize * 100).toFixed(1)
}

const selectFiles = () => {
  const inp = fileInput.value
  if (inp) {
    inp.multiple = true
    inp.removeAttribute('webkitdirectory')
    inp.value = ''
    inp.click()
  }
}

const selectFolder = () => {
  const inp = folderInput.value
  if (inp) {
    inp.value = ''
    inp.click()
  }
}

const onFilesSelected = (e: Event) => {
  const fileList = (e.target as HTMLInputElement).files
  if (!fileList) return
  const imageFiles = Array.from(fileList).filter(f => f.type.startsWith('image/'))
  if (!imageFiles.length) return

  for (const file of imageFiles) {
    const item: FileItem = {
      id: ++idCounter,
      name: file.name,
      file,
      originalSize: file.size,
      originalSrc: '',
      compressedSize: 0,
      compressedSrc: '',
      compressedBlob: null,
      status: 'pending',
      error: '',
    }
    files.value.push(item)
    // 读取缩略图
    const reader = new FileReader()
    reader.onload = () => {
      item.originalSrc = reader.result as string
    }
    reader.readAsDataURL(file)
  }
  selectedIdx.value = files.value.length - 1
}

const removeFile = (idx: number) => {
  files.value.splice(idx, 1)
  if (selectedIdx.value >= files.value.length) {
    selectedIdx.value = Math.max(0, files.value.length - 1)
  }
}

const clearAll = () => {
  files.value = []
  selectedIdx.value = -1
  compressing.value = false
}

const compressAll = async () => {
  if (compressing.value) return
  compressing.value = true
  for (const item of files.value) {
    if (item.status === 'done') continue
    item.status = 'compressing'
    try {
      await compressOne(item)
      item.status = 'done'
    } catch (e: any) {
      item.status = 'error'
      item.error = e.message || '压缩失败'
    }
  }
  compressing.value = false
}

const compressOne = (item: FileItem): Promise<void> => {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      let w = img.width, h = img.height
      if (w > maxWidth.value) {
        h = h * maxWidth.value / w
        w = maxWidth.value
      }
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(img, 0, 0, w, h)
      canvas.toBlob(blob => {
        if (!blob) return reject(new Error('Blob 生成失败'))
        item.compressedSize = blob.size
        item.compressedBlob = blob
        const reader = new FileReader()
        reader.onload = () => {
          item.compressedSrc = reader.result as string
          resolve()
        }
        reader.onerror = () => reject(new Error('读取压缩结果失败'))
        reader.readAsDataURL(blob)
      }, format.value, quality.value / 100)
    }
    img.onerror = () => reject(new Error('图片加载失败'))
    img.src = item.originalSrc
  })
}

const downloadOne = (item: FileItem) => {
  if (!item.compressedSrc) return
  const ext = format.value.split('/')[1]
  const name = item.name.replace(/\.[^.]+$/, '') + '_compressed.' + ext
  const a = document.createElement('a')
  a.href = item.compressedSrc
  a.download = name
  a.click()
}

const downloadAll = () => {
  const doneFiles = files.value.filter(f => f.status === 'done')
  for (const item of doneFiles) {
    setTimeout(() => downloadOne(item), 0)
  }
}
</script>

<style scoped>
.panel {
  padding: 12px;
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  gap: 12px;
}

/* 选择按钮 */
.select-actions {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}
.btn-select {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 8px 14px;
  border: 1.5px solid #dfe6e9;
  border-radius: 20px;
  background: #fff;
  color: #636e72;
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-select:hover {
  border-color: #6c5ce7;
  color: #6c5ce7;
  background: #f8f7ff;
}
.btn-compress {
  background: linear-gradient(135deg, #6c5ce7, #a29bfe);
  color: #fff;
  border-color: transparent;
  font-weight: 600;
}
.btn-compress:hover {
  background: linear-gradient(135deg, #5a4bd1, #8c7ae6);
  color: #fff;
}
.btn-compress:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.btn-clear {
  color: #e17055;
  border-color: #fab1a0;
}
.btn-clear:hover {
  background: #fff5f5;
  border-color: #e17055;
  color: #e17055;
}
.file-inp { display: none; }

/* 配置栏 */
.config-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding: 10px 14px;
  background: #f8f9fa;
  border-radius: 12px;
}
.config-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #636e72;
}
.config-item input[type="range"] {
  width: 80px;
  accent-color: #6c5ce7;
}
.q-val {
  min-width: 30px;
  font-weight: 600;
  color: #6c5ce7;
  font-size: 12px;
}
.num-inp {
  width: 60px;
  padding: 3px 6px;
  border: 1px solid #dfe6e9;
  border-radius: 6px;
  font-size: 12px;
  outline: none;
  text-align: center;
}
.num-inp:focus {
  border-color: #6c5ce7;
  box-shadow: 0 0 0 2px rgba(108,92,231,0.1);
}
.fmt-select {
  padding: 4px 8px;
  border: 1px solid #dfe6e9;
  border-radius: 6px;
  font-size: 12px;
  outline: none;
  margin-left: auto;
}
.fmt-select:focus {
  border-color: #6c5ce7;
}

/* 文件列表 */
.file-list {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0 2px 6px;
  font-size: 12px;
  color: #b2bec3;
}
.list-summary {
  font-weight: 500;
  color: #636e72;
}
.file-items {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.file-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s;
  border: 1px solid transparent;
}
.file-row:hover {
  background: #f8f9fa;
}
.file-row.selected {
  background: #f0eeff;
  border-color: #6c5ce7;
}
.file-thumb {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  overflow: hidden;
  background: #f1f3f5;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}
.file-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.thumb-placeholder {
  font-size: 18px;
}
.file-info {
  flex: 1;
  min-width: 0;
}
.file-name {
  font-size: 13px;
  color: #2c3e50;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.file-meta {
  font-size: 11px;
  color: #b2bec3;
}
.size-new {
  color: #00b894;
  font-weight: 600;
}
.saved-pct {
  color: #00b894;
  margin-left: 4px;
  font-size: 11px;
}
.compressing-tag {
  color: #6c5ce7;
  font-weight: 500;
}
.error-tag {
  color: #e17055;
}
.file-actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}
.btn-icon {
  width: 28px;
  height: 28px;
  border: none;
  border-radius: 8px;
  background: #f1f3f5;
  color: #636e72;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.15s;
}
.btn-icon:hover {
  background: #00b894;
  color: #fff;
}
.btn-remove:hover {
  background: #e17055;
  color: #fff;
}

/* 预览区 */
.preview-area {
  border-radius: 12px;
  overflow: hidden;
  background: #f1f3f5;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}
.preview-img {
  max-width: 100%;
  max-height: 300px;
  object-fit: contain;
}
.preview-info {
  padding: 12px 14px;
  background: #f8f9fa;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.info-row {
  display: flex;
  justify-content: space-between;
  font-size: 13px;
}
.info-label {
  color: #b2bec3;
}
.info-value {
  color: #2c3e50;
  font-weight: 500;
}
.saved-highlight {
  color: #00b894;
  font-weight: 600;
}

/* 下载按钮 */
.btn-dl-lg {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  padding: 10px 0;
  border: none;
  border-radius: 10px;
  background: linear-gradient(135deg, #00b894, #55efc4);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-dl-lg:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0,184,148,0.3);
}

/* 批量统计 */
.batch-summary {
  padding: 14px;
  background: #f8f9fa;
  border-radius: 12px;
}
.summary-title {
  font-size: 13px;
  font-weight: 600;
  color: #2c3e50;
  margin-bottom: 10px;
}
.summary-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.summary-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.summary-item.full-width {
  grid-column: span 2;
}
.s-label {
  font-size: 11px;
  color: #b2bec3;
}
.s-value {
  font-size: 14px;
  font-weight: 600;
  color: #2c3e50;
}
.s-value.green {
  color: #00b894;
}
.btn-dl-all {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  margin-top: 12px;
  padding: 9px 0;
  border: none;
  border-radius: 10px;
  background: #6c5ce7;
  color: #fff;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-dl-all:hover {
  background: #5a4bd1;
  box-shadow: 0 4px 12px rgba(108,92,231,0.3);
}

/* 空状态 */
.empty-state {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: #b2bec3;
  font-size: 13px;
  text-align: center;
  gap: 8px;
}
.empty-icon {
  font-size: 48px;
  opacity: 0.6;
}
.empty {
  color: #b2bec3;
  text-align: center;
  padding: 40px 0;
  font-size: 13px;
}
</style>
