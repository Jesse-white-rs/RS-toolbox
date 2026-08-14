<template>
  <TwoPage title="图片格式转换">
    <template #header-action>
      <button class="ios-clear-btn" @click="handleClear">
        <svg-icon name="delete" />
        清空
      </button>
    </template>

    <div class="image-convert-container">
      <div class="convert-card ios-glass">
        <div class="form-row format-row">
          <div class="label">转换格式</div>
          <div class="format-line">
            <div class="format-field">
              <span class="format-caption">源格式</span>
              <div class="format-picker">
                <button
                  ref="sourceTriggerRef"
                  type="button"
                  class="format-trigger"
                  :class="{ open: openDropdown === 'source' }"
                  @click.stop="toggleDropdown('source')"
                >
                  <span class="format-badge" :data-code="sourceFormat">{{ formatMeta(sourceFormat).badge }}</span>
                  <span class="format-trigger-text">
                    <span class="format-trigger-label">{{ formatMeta(sourceFormat).label }}</span>
                    <span class="format-trigger-desc">{{ formatMeta(sourceFormat).desc }}</span>
                  </span>
                  <svg class="trigger-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <path d="M6 9l6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
              </div>
            </div>

            <div class="format-arrow" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M5 12h14M13 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </div>

            <div class="format-field">
              <span class="format-caption">目标格式</span>
              <div class="format-picker">
                <button
                  ref="targetTriggerRef"
                  type="button"
                  class="format-trigger"
                  :class="{ open: openDropdown === 'target' }"
                  @click.stop="toggleDropdown('target')"
                >
                  <span class="format-badge" :data-code="targetFormat">{{ formatMeta(targetFormat).badge }}</span>
                  <span class="format-trigger-text">
                    <span class="format-trigger-label">{{ formatMeta(targetFormat).label }}</span>
                    <span class="format-trigger-desc">{{ formatMeta(targetFormat).desc }}</span>
                  </span>
                  <svg class="trigger-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                    <path d="M6 9l6 6 6-6" stroke-linecap="round" stroke-linejoin="round" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>

        <Teleport to="body">
          <Transition name="menu-fade">
            <div
              v-if="openDropdown"
              class="format-menu format-menu--fixed"
              :style="menuStyle"
              @click.stop
            >
              <div class="menu-header">{{ openDropdown === 'source' ? '选择源格式' : '选择目标格式' }}</div>
              <ul class="menu-list">
                <li v-for="fmt in FORMATS" :key="openDropdown + '-' + fmt.code">
                  <button
                    type="button"
                    class="format-option"
                    :class="{ selected: currentPickerFormat === fmt.code }"
                    @click="pickFormat(openDropdown, fmt.code)"
                  >
                    <span class="format-badge" :data-code="fmt.code">{{ fmt.badge }}</span>
                    <span class="option-body">
                      <span class="option-label">{{ fmt.label }}</span>
                      <span class="option-desc">{{ fmt.desc }}</span>
                    </span>
                    <span class="option-ext">.{{ fmt.code }}</span>
                    <svg
                      v-if="currentPickerFormat === fmt.code"
                      class="option-check"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.5"
                    >
                      <path d="M5 13l4 4L19 7" stroke-linecap="round" stroke-linejoin="round" />
                    </svg>
                  </button>
                </li>
              </ul>
            </div>
          </Transition>
        </Teleport>

        <div class="form-row">
          <div class="label">输入文件夹</div>
          <div class="input-line">
            <div class="ios-input">{{ inputDir || '请选择输入文件夹' }}</div>
            <button class="ios-btn" @click="selectInputDir">选择</button>
          </div>
        </div>

        <div class="form-row">
          <div class="label">输出文件夹</div>
          <div class="input-line">
            <div class="ios-input">{{ outputDir || '请选择输出文件夹' }}</div>
            <button class="ios-btn" @click="selectOutputDir">选择</button>
          </div>
        </div>

        <button class="ios-primary-btn" :disabled="converting" @click="startConvert">
          {{ converting ? '正在转换…' : '开始转换' }}
        </button>

        <div v-if="progressMessage" class="progress-msg">
          {{ progressMessage }}
          <span v-if="total > 0">（{{ progress }}/{{ total }}，{{ progressPercent }}%）</span>
        </div>

        <div v-if="convertFinished" class="result-info">
          <span class="success">成功 {{ successCount }}</span>
          <span v-if="failCount" class="fail">失败 {{ failCount }}</span>
          <button v-if="outputDir" class="link-btn" @click="openFolder">查看</button>
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'
import glassMessage from '../../../../components/GlassMessage/glassMessage'

const FORMATS = [
  { code: 'jpg', label: 'JPG', badge: 'JPG', desc: '通用压缩图像' },
  { code: 'jpeg', label: 'JPEG', badge: 'JPEG', desc: '标准 JPEG 格式' },
  { code: 'heic', label: 'HEIC', badge: 'HEI', desc: 'Apple 高效图像' },
  { code: 'webp', label: 'WEBP', badge: 'WEB', desc: '网页轻量图像' },
  { code: 'png', label: 'PNG', badge: 'PNG', desc: '支持透明通道' },
]

const sourceFormat = ref('heic')
const targetFormat = ref('jpg')
const openDropdown = ref(null)
const sourceTriggerRef = ref(null)
const targetTriggerRef = ref(null)
const menuStyle = ref({})

const currentPickerFormat = computed(() =>
  openDropdown.value === 'source' ? sourceFormat.value : targetFormat.value
)

function formatMeta(code) {
  return FORMATS.find((f) => f.code === code) ?? { code, label: code.toUpperCase(), badge: code.slice(0, 3).toUpperCase(), desc: '' }
}

async function updateMenuPosition(which) {
  await nextTick()
  const el = which === 'source' ? sourceTriggerRef.value : targetTriggerRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  menuStyle.value = {
    top: `${rect.bottom + 8}px`,
    left: `${rect.left}px`,
    width: `${Math.max(rect.width, 220)}px`,
  }
}

async function toggleDropdown(which) {
  if (openDropdown.value === which) {
    openDropdown.value = null
    return
  }
  openDropdown.value = which
  await updateMenuPosition(which)
}

function closeDropdown() {
  openDropdown.value = null
}

function pickFormat(which, code) {
  if (which === 'source') sourceFormat.value = code
  else targetFormat.value = code
  closeDropdown()
}

function onDocumentClick(e) {
  const el = e.target
  if (!el.closest?.('.format-picker') && !el.closest?.('.format-menu')) closeDropdown()
}

function onWindowChange() {
  if (openDropdown.value) updateMenuPosition(openDropdown.value)
}

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  window.addEventListener('resize', onWindowChange)
  window.addEventListener('scroll', onWindowChange, true)
})
onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick)
  window.removeEventListener('resize', onWindowChange)
  window.removeEventListener('scroll', onWindowChange, true)
})
const inputDir = ref('')
const outputDir = ref('')
const converting = ref(false)
const progress = ref(0)
const total = ref(0)
const progressMessage = ref('')
const successCount = ref(0)
const failCount = ref(0)
const convertFinished = ref(false)
const convertedList = ref([])
const failedList = ref([])

const progressPercent = computed(() =>
  total.value ? Math.round((progress.value / total.value) * 100) : 0
)

const selectInputDir = async () => {
  if (window.electronAPI && window.electronAPI.selectFolder) {
    const path = await window.electronAPI.selectFolder()
    if (path) inputDir.value = path
  } else {
    glassMessage.warning('未检测到 Electron 环境')
  }
}

const selectOutputDir = async () => {
  if (window.electronAPI && window.electronAPI.selectFolder) {
    const path = await window.electronAPI.selectFolder()
    if (path) outputDir.value = path
  } else {
    glassMessage.warning('未检测到 Electron 环境')
  }
}

const openFolder = () => {
  if (window.electronAPI && window.electronAPI.openFolder && outputDir.value) {
    window.electronAPI.openFolder(outputDir.value)
  } else {
    glassMessage.warning('未检测到 Electron 环境')
  }
}

const handleClear = () => {
  
  inputDir.value = ''
  outputDir.value = ''
  progress.value = 0
  total.value = 0
  progressMessage.value = ''
  successCount.value = 0
  failCount.value = 0
  convertFinished.value = false
  convertedList.value = []
  failedList.value = []
}

const startConvert = () => {
  if (sourceFormat.value === targetFormat.value) {
    glassMessage.warning('输入格式和输出格式不能相同')
    return
  }
  if (!inputDir.value || !outputDir.value) {
    glassMessage.warning('请选择输入/输出文件夹')
    return
  }

  successCount.value = 0
  failCount.value = 0
  progress.value = 0
  total.value = 0
  progressMessage.value = '准备开始...'
  convertFinished.value = false
  convertedList.value = []
  failedList.value = []
  converting.value = true

  fetchFilesCount()

  const params = new URLSearchParams({
    input_dir: inputDir.value,
    output_dir: outputDir.value,
    input_format: sourceFormat.value,
    output_format: targetFormat.value,
  })

  const sseUrl = `http://127.0.0.1:1494/api/sse/convert-image?${params.toString()}`
  const eventSource = new EventSource(sseUrl)

  eventSource.onmessage = function (event) {
    try {
      const data = JSON.parse(event.data)
      if (data.message) {
        progressMessage.value = data.message
        const match = data.message.match(/[✅❌]\s*(\d+)\/(\d+)/)
        if (match) {
          progress.value = parseInt(match[1], 10)
          total.value = parseInt(match[2], 10)
        }
      }
      if (data.code !== undefined) {
        if (data.code === 0 && data.data) {
          successCount.value = data.data.converted.length
          failCount.value = data.data.failed.length
          convertedList.value = data.data.converted
          failedList.value = data.data.failed
        } else if (data.message) {
          glassMessage.error(data.message)
        }
        convertFinished.value = true
        converting.value = false
        eventSource.close()
      }
    } catch (e) {
      progressMessage.value = '解析消息失败'
      converting.value = false
      eventSource.close()
    }
  }

  eventSource.onerror = function () {
    converting.value = false
    progressMessage.value = 'SSE 连接错误'
    eventSource.close()
  }
}

const fetchFilesCount = () => {
  if (!inputDir.value || !sourceFormat.value) return
  const fileExtension = `.${sourceFormat.value}`
  if (window.electronAPI && window.electronAPI.readDir) {
    window.electronAPI.readDir(inputDir.value, fileExtension).then((files) => {
      if (Array.isArray(files)) total.value = files.length
    })
  }
}
</script>

<style scoped>
/* 页面布局 */
.image-convert-container {
  display: flex;
  justify-content: center;
  padding-top: 20px;
}

/* 卡片玻璃态 */
.convert-card {
  width: 100%;
  max-width: 520px;
  padding: 24px;
  border-radius: 22px;

  background: linear-gradient(
    180deg,
    rgba(255,255,255,0.75),
    rgba(255,255,255,0.55)
  );

  backdrop-filter: blur(18px);
  box-shadow:
    0 20px 40px rgba(0,0,0,0.08),
    inset 0 1px 0 rgba(255,255,255,0.9);
}

/* 表单行 */
.form-row {
  margin-bottom: 18px;
}

.label {
  font-size: 14px;
  color: #666;
  margin-bottom: 6px;
}

/* 格式选择 */
.format-row {
  position: relative;
  z-index: 10;
}

.format-line {
  display: flex;
  align-items: flex-end;
  gap: 8px;
}

.format-field {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.format-caption {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: rgba(60, 60, 67, 0.65);
  padding-left: 4px;
}

.format-picker {
  position: relative;
}

.format-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  text-align: left;
  border: 1px solid rgba(255, 255, 255, 0.95);
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.88), rgba(245, 245, 247, 0.96));
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 1) inset,
    0 2px 8px rgba(0, 0, 0, 0.06);
  cursor: pointer;
  transition: box-shadow 0.2s, border-color 0.2s;
}

.format-trigger:hover {
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 1) inset,
    0 4px 14px rgba(0, 122, 255, 0.12);
}

.format-trigger.open {
  border-color: rgba(0, 122, 255, 0.45);
  box-shadow:
    0 0 0 3px rgba(0, 122, 255, 0.18),
    0 1px 0 rgba(255, 255, 255, 1) inset,
    0 6px 18px rgba(0, 122, 255, 0.14);
}

.format-badge {
  flex-shrink: 0;
  width: 30px;
  height: 30px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: #fff;
  border-radius: 9px;
  background: linear-gradient(145deg, #5ac8fa, #007aff);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.4) inset, 0 2px 6px rgba(0, 122, 255, 0.3);
}

.format-badge[data-code='jpg'],
.format-badge[data-code='jpeg'] {
  background: linear-gradient(145deg, #ffb74d, #f57c00);
  box-shadow: 0 2px 6px rgba(245, 124, 0, 0.35);
}
.format-badge[data-code='heic'] {
  background: linear-gradient(145deg, #b39ddb, #7e57c2);
  box-shadow: 0 2px 6px rgba(126, 87, 194, 0.35);
}
.format-badge[data-code='webp'] {
  background: linear-gradient(145deg, #4db6ac, #00897b);
  box-shadow: 0 2px 6px rgba(0, 137, 123, 0.35);
}
.format-badge[data-code='png'] {
  background: linear-gradient(145deg, #64b5f6, #1e88e5);
  box-shadow: 0 2px 6px rgba(30, 136, 229, 0.35);
}

.format-trigger-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.format-trigger-label {
  font-size: 14px;
  font-weight: 600;
  color: #1c1c1e;
  line-height: 1.2;
}

.format-trigger-desc {
  font-size: 10px;
  color: rgba(60, 60, 67, 0.6);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.trigger-chevron {
  flex-shrink: 0;
  width: 16px;
  height: 16px;
  color: rgba(60, 60, 67, 0.55);
  transition: transform 0.22s cubic-bezier(0.34, 1.3, 0.64, 1);
}

.format-trigger.open .trigger-chevron {
  transform: rotate(180deg);
  color: #007aff;
}

.format-arrow {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  margin-bottom: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #007aff;
  background: rgba(255, 255, 255, 0.7);
  border-radius: 50%;
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.15);
}

.format-arrow svg {
  width: 16px;
  height: 16px;
}

/* 下拉菜单 */
.format-menu {
  z-index: 1200;
  padding: 6px;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(36px) saturate(1.9);
  -webkit-backdrop-filter: blur(36px) saturate(1.9);
  border: 1px solid rgba(255, 255, 255, 0.95);
  border-radius: 16px;
  box-shadow:
    0 1px 0 rgba(255, 255, 255, 1) inset,
    0 12px 36px rgba(0, 0, 0, 0.14),
    0 4px 12px rgba(0, 122, 255, 0.1);
  overflow: hidden;
}

.format-menu--fixed {
  position: fixed;
}

.format-menu::before {
  content: '';
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 48%;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.55), transparent);
  pointer-events: none;
  border-radius: 16px 16px 0 0;
}

.menu-header {
  position: relative;
  z-index: 1;
  padding: 8px 12px 6px;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.05em;
  color: rgba(60, 60, 67, 0.65);
}

.menu-list {
  position: relative;
  z-index: 1;
  list-style: none;
  margin: 0;
  padding: 0 2px 4px;
}

.format-option {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 10px;
  margin-bottom: 2px;
  border: none;
  border-radius: 12px;
  background: transparent;
  cursor: pointer;
  text-align: left;
  transition: background 0.15s, transform 0.12s;
}

.format-option:hover {
  background: rgba(0, 122, 255, 0.08);
}

.format-option.selected {
  background: linear-gradient(90deg, rgba(0, 122, 255, 0.14), rgba(0, 122, 255, 0.06));
  box-shadow: inset 0 0 0 1px rgba(0, 122, 255, 0.2);
}

.option-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.option-label {
  font-size: 14px;
  font-weight: 600;
  color: #1c1c1e;
}

.option-desc {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.6);
}

.option-ext {
  flex-shrink: 0;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: rgba(60, 60, 67, 0.45);
  padding: 3px 6px;
  background: rgba(0, 0, 0, 0.04);
  border-radius: 6px;
}

.option-check {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  color: #007aff;
}

.menu-fade-enter-active,
.menu-fade-leave-active {
  transition: opacity 0.2s ease, transform 0.2s cubic-bezier(0.34, 1.2, 0.64, 1);
}

.menu-fade-enter-from,
.menu-fade-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.97);
}

/* 输入行 */
.input-line {
  display: flex;
  gap: 10px;
}

.ios-input {
  flex: 1;
  padding: 10px 14px;
  border-radius: 14px;
  font-size: 13px;
  color: #666;

  background: rgba(255,255,255,0.65);
  backdrop-filter: blur(8px);
  box-shadow: inset 0 1px 2px rgba(0,0,0,0.08);
}

/* 普通按钮 */
.ios-btn {
  padding: 0 16px;
  border-radius: 14px;
  border: none;
  cursor: pointer;

  background: rgba(255,255,255,0.85);
  color: #007aff;
  font-weight: 500;

  box-shadow:
    0 6px 14px rgba(0,0,0,0.1),
    inset 0 1px 0 rgba(255,255,255,0.9);

  transition: all .2s ease;
}

.ios-btn:active {
  transform: scale(0.96);
}

/* 主按钮 */
.ios-primary-btn {
  width: 100%;
  margin-top: 10px;
  padding: 12px 0;
  border-radius: 18px;
  border: none;
  cursor: pointer;

  background: linear-gradient(180deg,#4da3ff,#007aff);
  color: white;
  font-size: 15px;
  font-weight: 600;

  box-shadow:
    0 12px 24px rgba(0,122,255,0.35),
    inset 0 1px 0 rgba(255,255,255,0.6);
}

.ios-primary-btn:disabled {
  opacity: 0.5;
  box-shadow: none;
}

.progress-msg {
  margin-top: 10px;
  color: #666;
  font-size: 13px;
  text-align: center;
}

/* 结果信息 */
.result-info {
  margin-top: 16px;
  text-align: center;
  font-size: 14px;
}

.success {
  color: #2ecc71;
  margin-right: 10px;
}

.fail {
  color: #ff4d4f;
}

.link-btn {
  margin-left: 10px;
  background: none;
  border: none;
  color: #007aff;
  cursor: pointer;
}

/* 右上角清空按钮 */
.ios-clear-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 999px;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;

  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(10px);
  color: #ff3b30;

  box-shadow:
    0 4px 10px rgba(0, 0, 0, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
}

.ios-clear-btn:hover {
  background: rgba(255, 255, 255, 0.9);
  transform: translateY(-1px);
  box-shadow:
    0 6px 15px rgba(0, 0, 0, 0.12),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

.ios-clear-btn:active {
  transform: scale(0.95) translateY(0);
  transition: transform 0.1s ease;
}
</style>
