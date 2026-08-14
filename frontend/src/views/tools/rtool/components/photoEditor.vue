<template>
  <TwoPage title="图片编辑器">
    <div class="editor-container">
      <!-- 左列：图片预览 & 操作区 -->
      <div class="col-preview">
        <!-- 文件选择器（保持 DOM 存在，避免更换按钮无法触发） -->
        <input ref="fileInputRef" type="file" accept="image/*" multiple hidden @change="onFileChange" />
        <!-- 上传区域 -->
        <div v-if="!hasImage" class="drop-zone" @dragover.prevent @drop.prevent="onDrop" @click="triggerFileInput">
          <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.2)" stroke-width="1.3"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
          <span class="drop-text">拖拽图片到此处或点击选择</span>
          <span class="drop-hint">支持 JPG / PNG / WebP</span>
        </div>

        <!-- 图片预览区 -->
        <div v-else class="preview-area" ref="previewAreaRef">
          <div class="preview-toolbar">
            <button class="tool-btn-sm" @click="triggerFileInput" title="更换图片">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg> 更换
            </button>
            <button class="tool-btn-sm" @click="resetAll" title="重置所有编辑">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 102.13-9.36L1 10"/></svg> 重置
            </button>
            <span class="image-info">{{ originalWidth }}×{{ originalHeight }}</span>
          </div>
          <div class="canvas-wrap" ref="canvasWrapRef" :class="{ cropping: cropMode }" @click="openImagePreview">
            <canvas ref="previewCanvasRef" class="preview-canvas"></canvas>
            <!-- 裁剪遮罩 -->
            <div v-if="cropMode" class="crop-overlay" @mousedown="startCrop" @mousemove="moveCrop" @mouseup="endCrop">
              <div class="crop-box" :style="cropBoxStyle" @mousedown.stop></div>
            </div>
          </div>
        </div>

        <!-- 已选拼接图片 -->
        <div v-if="stitchImages.length > 1" class="stitch-bar">
          <div class="stitch-head">拼接图片（{{ stitchImages.length }} 张）</div>
          <div class="stitch-strip">
            <div v-for="(img, i) in stitchImages" :key="i" class="stitch-thumb" @click.stop="previewStitchImage(img.src)">
              <img :src="img.src" />
              <button class="stitch-rm" @click.stop="removeStitchImage(i)">×</button>
              <span class="stitch-idx">{{ i + 1 }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 右列：编辑面板 -->
      <div class="col-config">
        <!-- 切换标签 -->
        <div class="tabs-bar">
          <button v-for="t in tabs" :key="t.key" class="tab-btn" :class="{ active: activeTab === t.key }" @click="activeTab = t.key">{{ t.label }}</button>
        </div>

        <!-- 滤镜调节 -->
        <div v-show="activeTab === 'filter'" class="config-card">
          <div class="config-title">基础调节</div>
          <div class="slider-group">
            <div class="slider-item">
              <label>亮度</label>
              <input type="range" min="0" max="200" v-model.number="filters.brightness" class="range-input" @input="applyFilters" />
              <span class="range-val">{{ filters.brightness }}%</span>
            </div>
            <div class="slider-item">
              <label>对比度</label>
              <input type="range" min="0" max="200" v-model.number="filters.contrast" class="range-input" @input="applyFilters" />
              <span class="range-val">{{ filters.contrast }}%</span>
            </div>
            <div class="slider-item">
              <label>饱和度</label>
              <input type="range" min="0" max="200" v-model.number="filters.saturation" class="range-input" @input="applyFilters" />
              <span class="range-val">{{ filters.saturation }}%</span>
            </div>
            <div class="slider-item">
              <label>色相</label>
              <input type="range" min="-180" max="180" v-model.number="filters.hue" class="range-input" @input="applyFilters" />
              <span class="range-val">{{ filters.hue }}°</span>
            </div>
            <div class="slider-item">
              <label>颗粒度</label>
              <input type="range" min="0" max="100" v-model.number="filters.grain" class="range-input" @input="applyFilters" />
              <span class="range-val">{{ filters.grain }}</span>
            </div>
            <div class="slider-item">
              <label>模糊</label>
              <input type="range" min="0" max="20" step="0.1" v-model.number="filters.blur" class="range-input" @input="applyFilters" />
              <span class="range-val">{{ filters.blur.toFixed(1) }}px</span>
            </div>
            <div class="slider-item">
              <label>褐色</label>
              <input type="range" min="0" max="100" v-model.number="filters.sepia" class="range-input" @input="applyFilters" />
              <span class="range-val">{{ filters.sepia }}%</span>
            </div>
            <div class="slider-item">
              <label>灰度</label>
              <input type="range" min="0" max="100" v-model.number="filters.grayscale" class="range-input" @input="applyFilters" />
              <span class="range-val">{{ filters.grayscale }}%</span>
            </div>
          </div>
          <button class="tool-btn reset-btn" @click="resetFilters">重置滤镜</button>
        </div>

        <!-- 预设 -->
        <div v-show="activeTab === 'preset'" class="config-card">
          <div class="config-title">滤镜预设</div>
          <div class="preset-list">
            <div v-for="p in presets" :key="p.id" class="preset-item" @click="applyPreset(p)">
              <span class="preset-name">{{ p.name }}</span>
              <button class="preset-del" @click.stop="deletePreset(p.id!)">×</button>
            </div>
            <div v-if="!presets.length" class="preset-empty">暂无保存的预设</div>
          </div>
          <div class="preset-save-row">
            <input v-model="presetName" class="preset-input" placeholder="预设名称..." @keydown.enter="savePreset" />
            <button class="tool-btn save-btn" @click="savePreset" :disabled="!presetName.trim()">保存当前滤镜</button>
          </div>
        </div>

        <!-- 裁切 & 旋转 -->
        <div v-show="activeTab === 'crop'" class="config-card">
          <div class="config-title">裁切</div>
          <button class="tool-btn" :class="{ active: cropMode }" @click="toggleCropMode">
            {{ cropMode ? '退出裁切' : '进入裁切模式' }}
          </button>
          <button v-if="cropMode" class="tool-btn apply-btn" @click="applyCrop">应用裁切</button>
          <div class="config-title" style="margin-top:14px">旋转 / 翻转</div>
          <div class="btn-grid">
            <button class="tool-btn" @click="rotateImage(-90)">左转90°</button>
            <button class="tool-btn" @click="rotateImage(90)">右转90°</button>
            <button class="tool-btn" @click="flipImage('horizontal')">水平翻转</button>
            <button class="tool-btn" @click="flipImage('vertical')">垂直翻转</button>
          </div>
        </div>

        <!-- 水印 -->
        <div v-show="activeTab === 'watermark'" class="config-card">
          <div class="config-title">文字水印</div>
          <label class="switch-row">
            <input type="checkbox" v-model="watermark.enabled" @change="applyFilters" />
            <span>启用水印</span>
          </label>
          <template v-if="watermark.enabled">
            <div class="field">
              <label>水印文字</label>
              <input v-model="watermark.text" class="num-input full" placeholder="输入水印文字" @input="applyFilters" />
            </div>
            <div class="rc-row">
              <label>字号</label>
              <input type="number" min="8" max="200" v-model.number="watermark.fontSize" class="num-input" @input="applyFilters" />
              <label>旋转°</label>
              <input type="number" min="-180" max="180" v-model.number="watermark.rotation" class="num-input" @input="applyFilters" />
            </div>
            <div class="rc-row">
              <label>透明度</label>
              <input type="range" min="0.05" max="1" step="0.05" v-model.number="watermark.opacity" class="range-input" @input="applyFilters" />
              <span class="range-val">{{ Math.round(watermark.opacity * 100) }}%</span>
            </div>
            <div class="rc-row">
              <label>颜色</label>
              <input type="color" v-model="watermark.color" class="color-input" @input="applyFilters" />
              <label>位置</label>
              <select v-model="watermark.position" class="pos-select" @change="applyFilters">
                <option value="center">居中</option>
                <option value="top-left">左上</option>
                <option value="top-right">右上</option>
                <option value="bottom-left">左下</option>
                <option value="bottom-right">右下</option>
              </select>
            </div>
          </template>
        </div>

        <!-- 拼接 -->
        <div v-show="activeTab === 'stitch'" class="config-card">
          <div class="config-title">图像拼接</div>
          <p class="hint-text">先选择多张图片，再选择拼接布局</p>
          <div class="btn-grid">
            <button class="tool-btn" @click="triggerFileInput">添加图片</button>
            <button class="tool-btn" @click="clearStitchImages" v-if="stitchImages.length">清空</button>
          </div>
          <div class="config-title" style="margin-top:14px">拼接布局</div>
          <div class="btn-grid">
            <button class="tool-btn" @click="stitchGrid(3, 3)" :disabled="stitchImages.length < 9">九宫格 3×3</button>
            <button class="tool-btn" @click="stitchGrid(2, 2)" :disabled="stitchImages.length < 4">四宫格 2×2</button>
            <button class="tool-btn" @click="stitchGrid(1, 3)" :disabled="stitchImages.length < 3">竖向三图</button>
            <button class="tool-btn" @click="stitchGrid(3, 1)" :disabled="stitchImages.length < 3">横向三图</button>
          </div>
          <div class="rc-row" style="margin-top:10px">
            <label>自定义</label>
            <input type="number" min="1" max="5" v-model.number="stitchRows" class="num-input" placeholder="行" />
            <span>×</span>
            <input type="number" min="1" max="5" v-model.number="stitchCols" class="num-input" placeholder="列" />
            <button class="tool-btn" @click="stitchGrid(stitchRows, stitchCols)" :disabled="stitchImages.length < stitchRows * stitchCols">拼接</button>
          </div>
        </div>

        <!-- 导出 -->
        <div v-show="activeTab === 'export'" class="config-card">
          <div class="config-title">导出设置</div>
          <div class="field">
            <label>输出格式</label>
            <select v-model="exportFormat" class="pos-select full">
              <option value="image/jpeg">JPEG</option>
              <option value="image/png">PNG</option>
              <option value="image/webp">WebP</option>
            </select>
          </div>
          <div v-if="exportFormat === 'image/jpeg' || exportFormat === 'image/webp'" class="slider-item">
            <label>质量</label>
            <input type="range" min="0.1" max="1" step="0.05" v-model.number="exportQuality" class="range-input" />
            <span class="range-val">{{ Math.round(exportQuality * 100) }}%</span>
          </div>
          <div class="field">
            <label>输出目录</label>
            <div class="dir-row">
              <input v-model="exportDir" class="num-input" placeholder="选择输出目录..." />
              <button class="tool-btn" @click="openExportPicker">选择</button>
            </div>
          </div>
          <div class="field">
            <label>文件名</label>
            <input v-model="exportFilename" class="num-input full" placeholder="默认：编辑图片_时间戳" />
          </div>
          <button class="gen-btn" :disabled="!hasImage || exporting" @click="exportImage">
            {{ exporting ? '导出中...' : '导出图片' }}
          </button>
        </div>
      </div>
    </div>

    <!-- 输出目录选择弹窗 -->
    <Modal v-model:visible="exportPickerVisible" title="选择输出目录" :showFooter="true" confirmText="选择此目录" cancelText="取消" @confirm="pickerSelectFolder" @cancel="exportPickerVisible = false">
      <div class="picker">
        <div class="addr-bar">
          <button class="nav-btn" @click="pickerGoUp" title="上级">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <div class="addr-input-wrap"><input v-model="pickerPath" class="addr-input" placeholder="输入路径后回车..." @keydown.enter="pickerNavigate(pickerPath)" /></div>
        </div>
        <div class="picker-body">
          <div class="drive-panel">
            <div class="panel-title">磁盘</div>
            <div v-for="d in pickerDrives" :key="d.mount" class="drive-item" @click="pickerNavigate(d.mount)"><span class="drive-letter">{{ d.mount }}</span></div>
          </div>
          <div class="file-panel">
            <div v-if="pickerLoading" class="file-loading"><div class="spinner"></div><span>加载中...</span></div>
            <div v-else class="file-grid">
              <div v-for="f in pickerFiles" :key="f.path" class="file-item" :class="{ 'is-dir': f.isDir }" @click="f.isDir && pickerNavigate(f.path)" @dblclick="f.isDir && pickerNavigate(f.path)">
                <div class="file-icon" :class="{ 'dir-icon': f.isDir }">
                  <svg v-if="f.isDir" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/></svg>
                  <svg v-else width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M13 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>
                </div>
                <div class="file-name">{{ f.name }}</div>
              </div>
            </div>
          </div>
        </div>
        <div class="picker-current">当前目录：{{ pickerPath || '（未选择）' }}</div>
      </div>
    </Modal>

    <!-- 图片预览弹窗 -->
    <Modal v-model:visible="imagePreviewVisible" title="图片预览" customClass="image-preview-modal">
      <div class="image-preview-wrap">
        <img v-if="imagePreviewSrc" :src="imagePreviewSrc" class="image-preview-img" />
        <div v-else class="image-preview-empty">暂无图片</div>
      </div>
    </Modal>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onMounted, nextTick, watch } from "vue"
import Dexie, { type Table } from "dexie"
import TwoPage from "../../../../components/twoPage/index.vue"
import Modal from "../../../../components/Modal/index.vue"
import apiClient from "../../../../api/index"
import GlassMessage from "../../../../components/GlassMessage/glassMessage"

const API_BASE = "http://127.0.0.1:1494"

// ==================== IndexedDB 预设存储 ====================
interface PresetRecord {
  id?: number
  name: string
  filters: FilterState
  createdAt: number
}

interface FilterState {
  brightness: number
  contrast: number
  saturation: number
  hue: number
  grain: number
  blur: number
  sepia: number
  grayscale: number
}

class PresetDB extends Dexie {
  presets!: Table<PresetRecord, number>
  constructor() {
    super("SellerPCHelperPhotoPresetsDB")
    this.version(1).stores({ presets: "++id, name" })
    this.version(2).stores({ presets: "++id, name, createdAt" })
  }
}
const db = new PresetDB()

// ==================== DOM refs ====================
const fileInputRef = ref<HTMLInputElement | null>(null)
const previewCanvasRef = ref<HTMLCanvasElement | null>(null)
const canvasWrapRef = ref<HTMLElement | null>(null)
const previewAreaRef = ref<HTMLElement | null>(null)

// ==================== 图片状态 ====================
const hasImage = ref(false)
const originalWidth = ref(0)
const originalHeight = ref(0)
const sourceImage = ref<HTMLImageElement | null>(null) // 原始图片对象
const currentImageData = ref<ImageData | null>(null) // 当前编辑后的图像数据
const displayWidth = ref(0)
const displayHeight = ref(0)

// ==================== 滤镜 ====================
const filters = reactive<FilterState>({
  brightness: 100,
  contrast: 100,
  saturation: 100,
  hue: 0,
  grain: 0,
  blur: 0,
  sepia: 0,
  grayscale: 0,
})

// ==================== 裁切 ====================
const cropMode = ref(false)
const cropBox = reactive({ x: 0, y: 0, w: 0, h: 0 })
let cropStart = { x: 0, y: 0 }
let isCropping = false

const cropBoxStyle = computed(() => ({
  left: `${cropBox.x}px`,
  top: `${cropBox.y}px`,
  width: `${cropBox.w}px`,
  height: `${cropBox.h}px`,
}))

// ==================== 水印 ====================
const watermark = reactive({
  enabled: false,
  text: "",
  fontSize: 36,
  rotation: 0,
  opacity: 0.3,
  color: "#888888",
  position: "center" as "center" | "top-left" | "top-right" | "bottom-left" | "bottom-right",
})

// ==================== 拼接 ====================
const stitchImages = ref<{ src: string; img: HTMLImageElement }[]>([])
const stitchRows = ref(2)
const stitchCols = ref(2)

// ==================== 导出 ====================
const exportFormat = ref("image/jpeg")
const exportQuality = ref(0.92)
const exportDir = ref("")
const exportFilename = ref("")
const exporting = ref(false)

// ==================== 预设 ====================
const presets = ref<PresetRecord[]>([])
const presetName = ref("")

// ==================== 标签页 ====================
const activeTab = ref("filter")
const tabs = [
  { key: "filter", label: "滤镜" },
  { key: "preset", label: "预设" },
  { key: "crop", label: "裁切旋转" },
  { key: "watermark", label: "水印" },
  { key: "stitch", label: "拼接" },
  { key: "export", label: "导出" },
]

// ==================== 图片预览弹窗 ====================
const imagePreviewVisible = ref(false)
const imagePreviewSrc = ref("")

function openImagePreview(e: MouseEvent) {
  // 裁切模式下不触发预览
  if (cropMode.value || !hasImage.value) return
  // 如果点击的是按钮等交互元素，不触发预览
  const target = e.target as HTMLElement
  if (target.closest(".tool-btn-sm, .preview-toolbar, .crop-overlay")) return

  // 在原始尺寸下渲染高清预览图（与导出逻辑一致）
  const canvas = document.createElement("canvas")
  canvas.width = originalWidth.value
  canvas.height = originalHeight.value
  const ctx = canvas.getContext("2d")!

  ctx.fillStyle = "transparent"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  ctx.filter = filterStyle.value
  ctx.drawImage(sourceImage.value!, 0, 0, canvas.width, canvas.height)

  if (filters.grain > 0) {
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    addGrain(imageData, filters.grain)
    ctx.putImageData(imageData, 0, 0)
  }

  if (watermark.enabled && watermark.text) {
    drawWatermark(ctx, canvas.width, canvas.height)
  }

  imagePreviewSrc.value = canvas.toDataURL("image/png")
  imagePreviewVisible.value = true
}

function previewStitchImage(src: string) {
  imagePreviewSrc.value = src
  imagePreviewVisible.value = true
}

// ==================== 输出选择弹窗 ====================
const exportPickerVisible = ref(false)
const pickerDrives = ref<Drive[]>([])
const pickerFiles = ref<FileItem[]>([])
const pickerPath = ref("")
const pickerLoading = ref(false)

interface Drive { mount: string; fstype: string; total: number; used: number; free: number; percent: number }
interface FileItem { name: string; path: string; isDir: boolean; size: number; modified: number; ext: string }

// ==================== 滤镜 CSS 字符串 ====================
const filterStyle = computed(() => {
  const parts: string[] = []
  if (filters.brightness !== 100) parts.push(`brightness(${filters.brightness}%)`)
  if (filters.contrast !== 100) parts.push(`contrast(${filters.contrast}%)`)
  if (filters.saturation !== 100) parts.push(`saturate(${filters.saturation}%)`)
  if (filters.hue !== 0) parts.push(`hue-rotate(${filters.hue}deg)`)
  if (filters.blur > 0) parts.push(`blur(${filters.blur}px)`)
  if (filters.sepia > 0) parts.push(`sepia(${filters.sepia}%)`)
  if (filters.grayscale > 0) parts.push(`grayscale(${filters.grayscale}%)`)
  return parts.join(" ")
})

// ==================== 图片加载 ====================
function triggerFileInput() {
  fileInputRef.value?.click()
}

function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  if (!input.files?.length) return
  const files = Array.from(input.files)
  if (files.length === 1) {
    loadMainImage(files[0])
  } else {
    loadMultipleImages(files)
  }
  input.value = ""
}

function onDrop(e: DragEvent) {
  const files = e.dataTransfer?.files
  if (!files?.length) return
  const arr = Array.from(files).filter(f => f.type.startsWith("image/"))
  if (arr.length === 1) {
    loadMainImage(arr[0])
  } else if (arr.length > 1) {
    loadMultipleImages(arr)
  }
}

function loadMainImage(file: File) {
  const reader = new FileReader()
  reader.onload = (ev) => {
    const img = new Image()
    img.onload = () => {
      sourceImage.value = img
      originalWidth.value = img.width
      originalHeight.value = img.height
      hasImage.value = true
      resetAllInternal()
      nextTick(() => renderPreview())
    }
    img.src = ev.target?.result as string
  }
  reader.readAsDataURL(file)
}

function loadMultipleImages(files: File[]) {
  const readers = files.map(f => {
    return new Promise<{ src: string; img: HTMLImageElement }>((resolve) => {
      const reader = new FileReader()
      reader.onload = (ev) => {
        const img = new Image()
        img.onload = () => resolve({ src: ev.target?.result as string, img })
        img.src = ev.target?.result as string
      }
      reader.readAsDataURL(f)
    })
  })
  Promise.all(readers).then(imgs => {
    stitchImages.value = [...stitchImages.value, ...imgs]
    if (!hasImage.value && imgs.length > 0) {
      sourceImage.value = imgs[0].img
      originalWidth.value = imgs[0].img.width
      originalHeight.value = imgs[0].img.height
      hasImage.value = true
      nextTick(() => renderPreview())
    }
  })
}

// ==================== 预览渲染 ====================
function renderPreview() {
  const canvas = previewCanvasRef.value
  const wrap = canvasWrapRef.value
  if (!canvas || !wrap || !hasImage.value) return

  const wrapW = wrap.clientWidth
  const wrapH = wrap.clientHeight || 500

  // 计算适配尺寸
  let w = originalWidth.value, h = originalHeight.value
  const maxW = wrapW - 16, maxH = wrapH - 16
  const scale = Math.min(maxW / w, maxH / h, 1)
  w = Math.round(w * scale)
  h = Math.round(h * scale)
  displayWidth.value = w
  displayHeight.value = h

  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")!
  ctx.clearRect(0, 0, w, h)

  // 绘制原始图片
  ctx.filter = "none"
  ctx.drawImage(sourceImage.value!, 0, 0, w, h)

  // 获取当前像素数据用于后续导出
  currentImageData.value = ctx.getImageData(0, 0, w, h)

  // 重绘带滤镜
  ctx.filter = filterStyle.value
  ctx.drawImage(sourceImage.value!, 0, 0, w, h)

  // 颗粒度效果
  if (filters.grain > 0) {
    const imageData = ctx.getImageData(0, 0, w, h)
    addGrain(imageData, filters.grain)
    ctx.putImageData(imageData, 0, 0)
  }

  // 绘制水印
  if (watermark.enabled && watermark.text) {
    drawWatermark(ctx, w, h)
  }
}

function addGrain(imageData: ImageData, amount: number) {
  const d = imageData.data
  const intensity = amount / 100
  for (let i = 0; i < d.length; i += 4) {
    const noise = (Math.random() - 0.5) * 255 * intensity
    d[i] = Math.min(255, Math.max(0, d[i] + noise))
    d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + noise))
    d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + noise))
  }
}

function drawWatermark(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.save()
  const fontSize = Math.max(12, Math.min(w, h) * (watermark.fontSize / 500))
  ctx.font = `600 ${fontSize}px "PingFang SC", "Microsoft YaHei", sans-serif`
  ctx.fillStyle = watermark.color
  ctx.globalAlpha = watermark.opacity
  ctx.textAlign = "center"
  ctx.textBaseline = "middle"

  // 根据位置计算坐标
  let x = w / 2, y = h / 2
  const pad = fontSize
  if (watermark.position === "top-left") { x = pad + ctx.measureText(watermark.text).width / 2; y = pad }
  else if (watermark.position === "top-right") { x = w - pad - ctx.measureText(watermark.text).width / 2; y = pad }
  else if (watermark.position === "bottom-left") { x = pad + ctx.measureText(watermark.text).width / 2; y = h - pad }
  else if (watermark.position === "bottom-right") { x = w - pad - ctx.measureText(watermark.text).width / 2; y = h - pad }

  ctx.translate(x, y)
  ctx.rotate((watermark.rotation * Math.PI) / 180)
  ctx.fillText(watermark.text, 0, 0)
  ctx.restore()
}

function applyFilters() {
  if (hasImage.value) renderPreview()
}

// 监听滤镜变化实时刷新
watch(() => [filters.brightness, filters.contrast, filters.saturation, filters.hue, filters.grain, filters.blur, filters.sepia, filters.grayscale], () => {
  if (hasImage.value) renderPreview()
})

// ==================== 裁切 ====================
function toggleCropMode() {
  cropMode.value = !cropMode.value
  if (cropMode.value) {
    cropBox.x = displayWidth.value * 0.1
    cropBox.y = displayHeight.value * 0.1
    cropBox.w = displayWidth.value * 0.8
    cropBox.h = displayHeight.value * 0.8
  }
}

function startCrop(e: MouseEvent) {
  if (!cropMode.value || !canvasWrapRef.value) return
  isCropping = true
  const rect = canvasWrapRef.value.getBoundingClientRect()
  const cx = e.clientX - rect.left - 8
  const cy = e.clientY - rect.top - 8
  cropStart = { x: cx, y: cy }
  cropBox.x = cx
  cropBox.y = cy
  cropBox.w = 0
  cropBox.h = 0
}

function moveCrop(e: MouseEvent) {
  if (!isCropping || !canvasWrapRef.value) return
  const rect = canvasWrapRef.value.getBoundingClientRect()
  const cx = e.clientX - rect.left - 8
  const cy = e.clientY - rect.top - 8
  cropBox.x = Math.min(cropStart.x, cx)
  cropBox.y = Math.min(cropStart.y, cy)
  cropBox.w = Math.abs(cx - cropStart.x)
  cropBox.h = Math.abs(cy - cropStart.y)
}

function endCrop() {
  isCropping = false
}

function applyCrop() {
  if (!hasImage.value || cropBox.w < 10 || cropBox.h < 10) return
  const canvas = previewCanvasRef.value
  if (!canvas) return

  // 从当前 canvas 中裁切
  const scaleX = originalWidth.value / displayWidth.value
  const scaleY = originalHeight.value / displayHeight.value

  const sx = Math.round(cropBox.x * scaleX)
  const sy = Math.round(cropBox.y * scaleY)
  const sw = Math.round(cropBox.w * scaleX)
  const sh = Math.round(cropBox.h * scaleY)

  const offCanvas = document.createElement("canvas")
  offCanvas.width = sw
  offCanvas.height = sh
  const offCtx = offCanvas.getContext("2d")!

  // 用原始尺寸重新绘制带滤镜的图片，再裁切
  offCtx.filter = filterStyle.value
  offCtx.drawImage(sourceImage.value!, sx, sy, sw, sh, 0, 0, sw, sh)

  // 替换 sourceImage
  const dataUrl = offCanvas.toDataURL("image/png")
  const img = new Image()
  img.onload = () => {
    sourceImage.value = img
    originalWidth.value = sw
    originalHeight.value = sh
    cropMode.value = false
    nextTick(() => renderPreview())
  }
  img.src = dataUrl
}

// ==================== 旋转/翻转 ====================
function rotateImage(deg: number) {
  if (!hasImage.value) return
  const offCanvas = document.createElement("canvas")
  const w = originalWidth.value
  const h = originalHeight.value

  if (deg === 90 || deg === -90) {
    offCanvas.width = h
    offCanvas.height = w
  } else {
    offCanvas.width = w
    offCanvas.height = h
  }

  const ctx = offCanvas.getContext("2d")!
  if (deg === 90 || deg === -90) {
    ctx.translate(offCanvas.width / 2, offCanvas.height / 2)
    ctx.rotate((deg * Math.PI) / 180)
    ctx.filter = filterStyle.value
    ctx.drawImage(sourceImage.value!, -w / 2, -h / 2, w, h)
  } else {
    ctx.filter = filterStyle.value
    ctx.drawImage(sourceImage.value!, 0, 0, w, h)
  }

  const dataUrl = offCanvas.toDataURL("image/png")
  const img = new Image()
  img.onload = () => {
    sourceImage.value = img
    originalWidth.value = offCanvas.width
    originalHeight.value = offCanvas.height
    nextTick(() => renderPreview())
  }
  img.src = dataUrl
}

function flipImage(dir: "horizontal" | "vertical") {
  if (!hasImage.value) return
  const offCanvas = document.createElement("canvas")
  offCanvas.width = originalWidth.value
  offCanvas.height = originalHeight.value
  const ctx = offCanvas.getContext("2d")!

  ctx.translate(dir === "horizontal" ? offCanvas.width : 0, dir === "vertical" ? offCanvas.height : 0)
  ctx.scale(dir === "horizontal" ? -1 : 1, dir === "vertical" ? -1 : 1)
  ctx.filter = filterStyle.value
  ctx.drawImage(sourceImage.value!, 0, 0)

  const dataUrl = offCanvas.toDataURL("image/png")
  const img = new Image()
  img.onload = () => {
    sourceImage.value = img
    nextTick(() => renderPreview())
  }
  img.src = dataUrl
}

// ==================== 拼接 ====================
function removeStitchImage(i: number) {
  stitchImages.value.splice(i, 1)
}

function clearStitchImages() {
  stitchImages.value = []
}

function stitchGrid(rows: number, cols: number) {
  const images = stitchImages.value
  const count = rows * cols
  if (images.length < count) {
    GlassMessage.warning(`需要至少 ${count} 张图片`)
    return
  }

  // 取前 N 张，找到最小宽高作为单元格
  const cells = images.slice(0, count)
  const cellW = Math.min(...cells.map(c => c.img.width))
  const cellH = Math.min(...cells.map(c => c.img.height))

  const canvas = document.createElement("canvas")
  canvas.width = cellW * cols
  canvas.height = cellH * rows
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = "#fff"
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  cells.forEach((c, i) => {
    const row = Math.floor(i / cols)
    const col = i % cols
    const sx = (c.img.width - cellW) / 2
    const sy = (c.img.height - cellH) / 2
    ctx.drawImage(c.img, sx, sy, cellW, cellH, col * cellW, row * cellH, cellW, cellH)
  })

  const dataUrl = canvas.toDataURL("image/png")
  const img = new Image()
  img.onload = () => {
    sourceImage.value = img
    originalWidth.value = canvas.width
    originalHeight.value = canvas.height
    hasImage.value = true
    stitchImages.value = []
    resetAllInternal()
    nextTick(() => renderPreview())
  }
  img.src = dataUrl
}

// ==================== 预设 ====================
async function loadPresets() {
  try {
    const list = await db.presets.toArray()
    presets.value = list.sort((a, b) => b.createdAt - a.createdAt)
  } catch (e) {
    console.error("加载预设失败", e)
    presets.value = []
  }
}

async function savePreset() {
  const name = presetName.value.trim()
  if (!name) return
  try {
    await db.presets.add({
      name,
      filters: JSON.parse(JSON.stringify(filters)),
      createdAt: Date.now(),
    })
    presetName.value = ""
    GlassMessage.success("预设已保存")
    await loadPresets()
  } catch (e: any) {
    console.error("保存预设失败", e)
    GlassMessage.error("保存预设失败：" + (e?.message || e))
  }
}

function applyPreset(p: PresetRecord) {
  Object.assign(filters, p.filters)
  applyFilters()
  GlassMessage.success(`已应用预设「${p.name}」`)
}

async function deletePreset(id: number) {
  await db.presets.delete(id)
  await loadPresets()
}

// ==================== 导出 ====================
function tsName(): string {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, "0")
  return `编辑图片_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

async function exportImage() {
  if (!hasImage.value || exporting.value) return
  exporting.value = true

  try {
    // 用原始尺寸渲染最终结果
    const canvas = document.createElement("canvas")
    canvas.width = originalWidth.value
    canvas.height = originalHeight.value
    const ctx = canvas.getContext("2d")!

    ctx.fillStyle = exportFormat.value === "image/png" ? "transparent" : "#ffffff"
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    ctx.filter = filterStyle.value
    ctx.drawImage(sourceImage.value!, 0, 0, canvas.width, canvas.height)

    if (filters.grain > 0) {
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
      addGrain(imageData, filters.grain)
      ctx.putImageData(imageData, 0, 0)
    }

    if (watermark.enabled && watermark.text) {
      drawWatermark(ctx, canvas.width, canvas.height)
    }

    const dataUrl = canvas.toDataURL(exportFormat.value, exportQuality.value)
    const dir = exportDir.value || ""
    const name = exportFilename.value || tsName()
    const ext = exportFormat.value === "image/jpeg" ? "jpg" : exportFormat.value === "image/webp" ? "webp" : "png"

    const resp = await apiClient.post(`${API_BASE}/api/file-browser/save-image`, {
      data_url: dataUrl,
      output_dir: dir,
      filename: `${name}.${ext}`,
    })

    if (resp.data.success) {
      const savedPath = resp.data.data.path
      GlassMessage.success(`图片已保存到：${savedPath}`)
      // 问用户是否打开文件位置
      setTimeout(() => {
        apiClient.post(`${API_BASE}/api/process/open-location`, { path: savedPath }).catch(() => {})
      }, 500)
    } else {
      GlassMessage.error(resp.data.message || "保存失败")
    }
  } catch (e: any) {
    GlassMessage.error("导出失败：" + (e?.message || e))
  } finally {
    exporting.value = false
  }
}

// ==================== 输出目录选择 ====================
async function openExportPicker() {
  exportPickerVisible.value = true
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/drives`)
    if (resp.data.success) pickerDrives.value = resp.data.data
  } catch { /* skip */ }
}

async function pickerNavigate(path: string) {
  pickerLoading.value = true
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/list`, { params: { path } })
    if (resp.data.success) {
      pickerFiles.value = resp.data.data
      pickerPath.value = resp.data.path || path
    }
  } catch { /* skip */ } finally {
    pickerLoading.value = false
  }
}

function pickerGoUp() {
  if (!pickerPath.value) { pickerFiles.value = []; return }
  const parent = pickerPath.value.replace(/[\\/][^\\/]+$/, "")
  if (parent && parent !== pickerPath.value) pickerNavigate(parent)
  else { pickerPath.value = ""; pickerFiles.value = [] }
}

function pickerSelectFolder() {
  if (pickerPath.value) exportDir.value = pickerPath.value
  exportPickerVisible.value = false
}

// ==================== 重置 ====================
function resetFilters() {
  filters.brightness = 100
  filters.contrast = 100
  filters.saturation = 100
  filters.hue = 0
  filters.grain = 0
  filters.blur = 0
  filters.sepia = 0
  filters.grayscale = 0
  applyFilters()
}

function resetAllInternal() {
  cropMode.value = false
  resetFilters()
  watermark.enabled = false
  watermark.text = ""
}

function resetAll() {
  if (!hasImage.value) return
  // 从原始图片重新开始
  const w = originalWidth.value
  const h = originalHeight.value
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext("2d")!
  ctx.drawImage(sourceImage.value!, 0, 0, w, h)

  sourceImage.value = null
  hasImage.value = false

  nextTick(() => {
    const dataUrl = canvas.toDataURL("image/png")
    const img = new Image()
    img.onload = () => {
      sourceImage.value = img
      hasImage.value = true
      resetAllInternal()
      nextTick(() => renderPreview())
    }
    img.src = dataUrl
  })
}

// ==================== 响应式 ====================
let resizeTimer: ReturnType<typeof setTimeout> | null = null
function onResize() {
  if (!hasImage.value) return
  if (resizeTimer) clearTimeout(resizeTimer)
  resizeTimer = setTimeout(() => renderPreview(), 150)
}

onMounted(() => {
  loadPresets()
  window.addEventListener("resize", onResize)
})
</script>

<style scoped>
/* ======== 布局 ======== */
.editor-container {
  display: flex;
  gap: 8px;
  min-height: calc(83vh - 20px);
  margin-top: 20px;
  margin-bottom: 40px;
}
.col-preview {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.col-config {
  flex: 0 0 340px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

/* 卡片通用 */
.config-card, .drop-zone {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 14px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 10px;
}

/* ======== 上传区域 ======== */
.drop-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 300px;
  cursor: pointer;
  transition: all 0.2s;
}
.drop-zone:hover {
  background: rgba(255, 255, 255, 0.7);
  border-color: rgba(0, 122, 255, 0.3);
  box-shadow: 0 4px 20px rgba(0, 122, 255, 0.1);
}
.drop-text { font-size: 15px; color: #666; font-weight: 500; }
.drop-hint { font-size: 12px; color: #bbb; }

/* ======== 预览区 ======== */
.preview-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: rgba(255, 255, 255, 0.4);
  border-radius: 14px;
  overflow: hidden;
  border: 0.5px solid rgba(255, 255, 255, 0.6);
}
.preview-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.5);
  border-bottom: 1px solid rgba(0, 0, 0, 0.04);
}
.image-info {
  margin-left: auto;
  font-size: 11px;
  color: #aaa;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
}
.canvas-wrap {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 8px;
  position: relative;
  overflow: hidden;
}
.canvas-wrap.cropping { cursor: crosshair; }
.preview-canvas {
  max-width: 100%;
  max-height: 100%;
  border-radius: 6px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.08);
  image-rendering: auto;
}

/* 裁剪遮罩 */
.crop-overlay {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.3);
  z-index: 10;
}
.crop-box {
  position: absolute;
  border: 2px dashed #fff;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.3);
  cursor: move;
}

/* ======== 拼接图片条 ======== */
.stitch-bar {
  background: rgba(255, 255, 255, 0.45);
  border-radius: 12px;
  padding: 8px 10px;
  border: 0.5px solid rgba(255, 255, 255, 0.6);
}
.stitch-head { font-size: 12px; color: #888; margin-bottom: 6px; }
.stitch-strip { display: flex; gap: 6px; flex-wrap: wrap; }
.stitch-thumb {
  position: relative;
  width: 52px; height: 52px;
  border-radius: 8px;
  overflow: hidden;
  border: 1.5px solid rgba(0, 122, 255, 0.15);
  cursor: pointer;
  transition: all 0.15s;
}
.stitch-thumb:hover { transform: scale(1.05); border-color: rgba(0, 122, 255, 0.4); }
.stitch-thumb img { width: 100%; height: 100%; object-fit: cover; }
.stitch-rm {
  position: absolute;
  top: 2px; right: 2px;
  width: 16px; height: 16px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 0, 0, 0.7);
  color: #fff;
  font-size: 11px;
  cursor: pointer;
  display: flex; align-items: center; justify-content: center;
  line-height: 1;
}
.stitch-idx {
  position: absolute;
  bottom: 2px; left: 2px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  font-size: 9px;
  padding: 0 4px;
  border-radius: 6px;
}

/* ======== 标签栏 ======== */
.tabs-bar {
  display: flex;
  gap: 3px;
  padding: 3px;
  background: rgba(255, 255, 255, 0.45);
  border-radius: 12px;
  border: 0.5px solid rgba(255, 255, 255, 0.5);
}
.tab-btn {
  flex: 1;
  padding: 7px 0;
  border-radius: 10px;
  border: none;
  background: transparent;
  font-size: 12px;
  font-weight: 550;
  color: #888;
  cursor: pointer;
  transition: all 0.2s;
}
.tab-btn.active {
  background: rgba(255, 255, 255, 0.85);
  color: #007aff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}
.tab-btn:hover:not(.active) { color: #555; background: rgba(0, 0, 0, 0.03); }

/* ======== 控制卡片 ======== */
.config-title {
  font-size: 13px; font-weight: 650; color: #444; margin-bottom: 10px;
}

.slider-group { display: flex; flex-direction: column; gap: 2px; }
.slider-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 0;
}
.slider-item label { font-size: 12px; color: #888; width: 52px; flex-shrink: 0; }
.range-input { flex: 1; accent-color: #007aff; height: 4px; }
.range-val { font-size: 12px; color: #666; min-width: 44px; text-align: right; }

.num-input {
  width: 64px;
  padding: 6px 8px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 8px;
  font-size: 13px;
  outline: none;
  background: rgba(255, 255, 255, 0.7);
  box-sizing: border-box;
}
.num-input:focus { border-color: rgba(0, 122, 255, 0.3); box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.08); }
.num-input.full { width: 100%; }

.rc-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px; }
.rc-row label { font-size: 12px; color: #888; }
.rc-row span { font-size: 12px; color: #666; }

.field { margin-bottom: 10px; }
.field label { display: block; font-size: 11px; color: #999; margin-bottom: 4px; }

.switch-row { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; color: #444; cursor: pointer; margin-bottom: 10px; }
.switch-row input { width: 15px; height: 15px; accent-color: #007aff; }

.color-input { width: 36px; height: 26px; padding: 0; border: 1px solid rgba(0, 0, 0, 0.1); border-radius: 6px; background: none; cursor: pointer; }

.pos-select {
  padding: 6px 10px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 8px;
  font-size: 12px;
  outline: none;
  background: rgba(255, 255, 255, 0.7);
}
.pos-select.full { width: 100%; }

.hint-text { font-size: 12px; color: #999; margin: 0 0 10px; }

.btn-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
}

/* ======== 按钮 ======== */
.tool-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 6px 14px;
  border-radius: 10px;
  border: none;
  background: rgba(0, 122, 255, 0.08);
  color: #007aff;
  font-size: 12px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
}
.tool-btn:hover:not(:disabled) { background: rgba(0, 122, 255, 0.15); }
.tool-btn:disabled { opacity: 0.4; cursor: not-allowed; }
.tool-btn.active { background: #007aff; color: #fff; }
.tool-btn-sm {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 8px;
  border: none;
  background: rgba(0, 122, 255, 0.06);
  color: #007aff;
  font-size: 11px;
  cursor: pointer;
  transition: all 0.15s;
}
.tool-btn-sm:hover { background: rgba(0, 122, 255, 0.12); }

.reset-btn { background: rgba(255, 149, 0, 0.08); color: #ff9500; }
.reset-btn:hover { background: rgba(255, 149, 0, 0.15) !important; }
.apply-btn { background: rgba(52, 199, 89, 0.08); color: #34c759; }
.apply-btn:hover { background: rgba(52, 199, 89, 0.15) !important; }
.save-btn { background: rgba(114, 46, 209, 0.08); color: #722ed1; }
.save-btn:hover:not(:disabled) { background: rgba(114, 46, 209, 0.15) !important; }

/* 导出按钮 */
.gen-btn {
  width: 100%;
  padding: 11px;
  border-radius: 12px;
  border: none;
  background: #007aff;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
  margin-top: 8px;
}
.gen-btn:hover:not(:disabled) { background: #0066d6; }
.gen-btn:active:not(:disabled) { transform: scale(0.98); }
.gen-btn:disabled { opacity: 0.4; cursor: not-allowed; }

/* ======== 预设列表 ======== */
.preset-list { display: flex; flex-direction: column; gap: 6px; margin-bottom: 12px; max-height: 200px; overflow-y: auto; }
.preset-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.03);
  cursor: pointer;
  transition: all 0.15s;
}
.preset-item:hover { background: rgba(0, 122, 255, 0.08); }
.preset-name { font-size: 13px; color: #333; font-weight: 500; }
.preset-del {
  width: 22px; height: 22px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: #ccc;
  font-size: 16px;
  cursor: pointer;
  transition: all 0.15s;
  display: flex; align-items: center; justify-content: center;
}
.preset-del:hover { background: rgba(255, 59, 48, 0.1); color: #ff3b30; }
.preset-empty { font-size: 12px; color: #bbb; text-align: center; padding: 16px 0; }
.preset-save-row { display: flex; gap: 6px; }
.preset-input {
  flex: 1;
  padding: 7px 10px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 8px;
  font-size: 12px;
  outline: none;
  background: rgba(255, 255, 255, 0.7);
}
.preset-input:focus { border-color: rgba(0, 122, 255, 0.3); }
.dir-row { display: flex; gap: 6px; align-items: center; }
.dir-row .num-input { flex: 1; }

/* ======== 输出选择弹窗（复用 ImageToPdf 样式） ======== */
.picker { display: flex; flex-direction: column; gap: 8px; }
.picker-body { display: flex; gap: 8px; height: 320px; }
.picker-current { font-size: 11px; color: #999; word-break: break-all; }
.addr-bar {
  display: flex; align-items: center; gap: 6px;
  padding: 6px 8px;
  background: rgba(255, 255, 255, 0.55);
  border-radius: 12px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
}
.nav-btn {
  width: 30px; height: 30px;
  border-radius: 8px; border: none;
  background: transparent; color: #666;
  display: flex; align-items: center; justify-content: center;
  cursor: pointer; transition: all 0.15s; flex-shrink: 0;
}
.nav-btn:hover { background: rgba(0, 0, 0, 0.06); color: #333; }
.addr-input-wrap { flex: 1; }
.addr-input {
  width: 100%; border: none; outline: none; background: transparent;
  font-size: 13px; font-family: "SF Mono", "Menlo", "Consolas", monospace;
  color: #1d1d1f; padding: 6px 8px;
}
.addr-input::placeholder { color: rgba(60, 60, 67, 0.25); }
.drive-panel {
  width: 120px; flex-shrink: 0; overflow-y: auto;
  display: flex; flex-direction: column; gap: 6px;
}
.panel-title { font-size: 11px; font-weight: 650; color: rgba(60, 60, 67, 0.3); padding: 0 4px 4px; }
.drive-item {
  display: flex; align-items: center; padding: 8px 10px;
  border-radius: 10px; cursor: pointer; transition: all 0.15s;
}
.drive-item:hover { background: rgba(0, 122, 255, 0.06); }
.drive-letter { font-size: 13px; font-weight: 600; color: #1d1d1f; }
.file-panel {
  flex: 1; min-width: 0; overflow-y: auto;
}
.file-loading, .file-empty {
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 10px; height: 100%; color: #bbb; font-size: 13px;
}
.spinner {
  width: 22px; height: 22px;
  border: 2.5px solid rgba(0, 122, 255, 0.15);
  border-top-color: #007aff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }
.file-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
  gap: 8px;
}
.file-item {
  display: flex; flex-direction: column; align-items: center; gap: 6px;
  padding: 10px 6px 8px; border-radius: 12px;
  cursor: pointer; transition: all 0.2s;
  border: 1.5px solid transparent;
}
.file-item:hover { background: rgba(0, 122, 255, 0.04); }
.file-icon { color: #8e8e93; }
.dir-icon { color: #007aff; }
.file-name { font-size: 12px; color: #1d1d1f; text-align: center; width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

/* ======== 图片预览弹窗 ======== */
.image-preview-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 120px;
  padding: 8px 0;
}
.image-preview-img {
  max-width: 80vw;
  max-height: 70vh;
  object-fit: contain;
  border-radius: 10px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
}
.image-preview-empty {
  color: #bbb;
  font-size: 14px;
  padding: 40px 0;
}
</style>
