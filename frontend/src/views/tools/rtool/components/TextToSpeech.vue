<template>
  <TwoPage title="文字转语音">
    <div class="tool-container">

      <!-- 音频可视化卡片 -->
      <div class="display-card ios-glass">
        <div class="wave-animation" :class="{ playing: isPlaying }">
          <span v-for="i in 12" :key="i" class="wave-bar" :style="{ animationDelay: i * 0.08 + 's' }"></span>
        </div>
        <div class="status-text">{{ isPlaying ? '正在朗读...' : (isLoading ? '正在合成...' : '就绪') }}</div>
        <audio
          ref="audioEl"
          :src="audioUrl || undefined"
          @play="isPlaying = true"
          @pause="isPlaying = false"
          @ended="isPlaying = false"
        ></audio>
      </div>

      <!-- 输入区域 -->
      <div class="input-group ios-glass">
        <textarea v-model="text" placeholder="输入要转为语音的文字..." rows="4"
                  class="tts-textarea" @input="charCount = text.length"></textarea>
        <div class="char-count">{{ charCount }} / 2000 字符</div>
      </div>

      <!-- 设置 -->
      <div class="options ios-glass">
        <div class="option-row">
          <label>语速</label>
          <input type="range" v-model.number="rate" min="0.5" max="2" step="0.1" />
          <span>{{ rate }}x</span>
        </div>
        <div class="option-row">
          <label>音量</label>
          <input type="range" v-model.number="volume" min="0" max="1" step="0.1" />
          <span>{{ Math.round(volume * 100) }}%</span>
        </div>
        <div class="option-row select-row">
          <label>语音</label>
          <div class="custom-select" :class="{ open: dropdownOpen }" @click="toggleDropdown">
            <div class="cs-selected">
              <span class="cs-name">{{ currentVoiceName }}</span>
              <span class="cs-caret">▾</span>
            </div>
            <div class="cs-overlay" v-if="dropdownOpen" @click.stop="dropdownOpen = false"></div>
            <ul class="cs-list" v-if="dropdownOpen">
              <li v-for="v in voices" :key="v.id" class="cs-item" :class="{ active: v.id === selectedVoice }" @click.stop="selectVoice(v)">
                <span class="cs-dot" :style="{ background: v.id === selectedVoice ? '#007aff' : '#dfe6e9' }"></span>
                <span class="cs-item-name">{{ v.name }}</span>
                <span class="cs-badge">{{ langLabel(v.lang) }}</span>
              </li>
              <li v-if="voices.length === 0" class="cs-empty">暂无可用语音（需本机安装语音包）</li>
            </ul>
          </div>
        </div>
      </div>

      <!-- 控制按钮 -->
      <div class="controls">
        <button class="btn-speak" @click="togglePlay" :class="{ playing: isPlaying }" :disabled="!text.trim() || isLoading">
          {{ isLoading ? '⏳ 合成中' : (isPlaying ? '⏸ 暂停' : (audioReady && !audioEnded ? '▶ 继续' : '🔊 朗读')) }}
        </button>
        <button class="btn-save" @click="save" :disabled="!text.trim() || isLoading">💾 保存语音</button>
        <button class="btn-stop" @click="stop" :disabled="!audioReady">⏹ 停止</button>
      </div>

      <!-- 快捷文本 -->
      <div class="presets">
        <div class="preset-title">快捷文本</div>
        <div class="preset-list">
          <span v-for="p in presets" :key="p" class="preset-item" @click="text = p; charCount = p.length">{{ p }}</span>
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'
import GlassMessage from '../../../../components/GlassMessage/glassMessage'

const API_BASE = 'http://127.0.0.1:1494'

const text = ref('')
const rate = ref(1)
const volume = ref(0.8)
const voices = ref<{ id: number; name: string; lang: string }[]>([])
const selectedVoice = ref(0)
const dropdownOpen = ref(false)
const charCount = ref(0)

const audioEl = ref<HTMLAudioElement | null>(null)
const audioUrl = ref<string | null>(null)
const audioReady = ref(false)
const audioEnded = ref(false)
const isPlaying = ref(false)
const isLoading = ref(false)

const presets = [
  '你好，欢迎使用文字转语音工具！',
  'The quick brown fox jumps over the lazy dog.',
  '今天天气真不错，适合出去走走。',
  'Stay hungry, stay foolish.',
]

const currentVoiceName = computed(() => {
  const v = voices.value.find(x => x.id === selectedVoice.value)
  return v ? v.name : '请选择语音'
})

const langLabel = (lang: string) => {
  const map: Record<string, string> = { '804': '中文', '409': '英文', '411': '日文', '40c': '法文', '407': '德文' }
  return map[lang] || (lang ? `语言${lang}` : '未知')
}

const loadVoices = async () => {
  try {
    const resp = await fetch(`${API_BASE}/api/tts/voices`)
    const data = await resp.json()
    if (data.success && Array.isArray(data.data)) {
      voices.value = data.data
      if (voices.value.length > 0) selectedVoice.value = voices.value[0].id
    } else {
      GlassMessage.error(data.message || '获取语音列表失败')
    }
  } catch (e: any) {
    GlassMessage.error('获取语音列表失败：' + (e?.message || e))
  }
}

const toggleDropdown = () => { dropdownOpen.value = !dropdownOpen.value }
const selectVoice = (v: { id: number }) => {
  selectedVoice.value = v.id
  dropdownOpen.value = false
  audioReady.value = false
  audioEnded.value = false
  if (audioUrl.value) { URL.revokeObjectURL(audioUrl.value); audioUrl.value = null }
}

const synthesizeBlob = async (): Promise<Blob> => {
  const resp = await fetch(`${API_BASE}/api/tts/synthesize`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: text.value, voice_id: selectedVoice.value, rate: rate.value, volume: volume.value }),
  })
  if (!resp.ok) {
    let msg = '合成失败'
    try { const j = await resp.json(); msg = j.message || msg } catch (e) {}
    throw new Error(msg)
  }
  return await resp.blob()
}

const setAudioFromBlob = async (blob: Blob) => {
  if (audioUrl.value) URL.revokeObjectURL(audioUrl.value)
  audioUrl.value = URL.createObjectURL(blob)
  audioReady.value = true
  audioEnded.value = false
}

const togglePlay = async () => {
  if (isLoading.value || !text.value.trim()) return
  const el = audioEl.value
  if (!el) return
  if (isPlaying.value) { el.pause(); return }
  if (audioReady.value && audioUrl.value) {
    try { await el.play(); return } catch (e) {}
  }
  isLoading.value = true
  try {
    const blob = await synthesizeBlob()
    await setAudioFromBlob(blob)
    await el.play()
  } catch (e: any) {
    GlassMessage.error('朗读失败：' + (e?.message || e))
  } finally { isLoading.value = false }
}

const stop = () => {
  const el = audioEl.value
  if (el) { el.pause(); el.currentTime = 0 }
  audioEnded.value = true
  isPlaying.value = false
}

const save = async () => {
  if (isLoading.value || !text.value.trim()) return
  isLoading.value = true
  try {
    const blob = await synthesizeBlob()
    const safe = (text.value.trim().slice(0, 12) || '语音').replace(/[\\/:*?"<>|]/g, '_')
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `${safe}.wav`
    document.body.appendChild(a); a.click(); document.body.removeChild(a)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    GlassMessage.success('语音已保存为 .wav 文件')
  } catch (e: any) {
    GlassMessage.error('保存失败：' + (e?.message || e))
  } finally { isLoading.value = false }
}

onUnmounted(() => { if (audioUrl.value) URL.revokeObjectURL(audioUrl.value); audioUrl.value = null })
loadVoices()
</script>

<style scoped>
.tool-container { max-width: 480px; margin: 0 auto; padding: 20px 0; }

/* ===== 毛玻璃基类 ===== */
.ios-glass {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
}

/* ===== 音频可视化卡片 ===== */
.display-card {
  border-radius: 16px;
  padding: 30px 20px; text-align: center; margin-bottom: 18px; min-height: 100px;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.04);
}
.wave-animation { display: flex; gap: 3px; align-items: flex-end; height: 40px; margin-bottom: 12px; }
.wave-bar { width: 4px; background: #007aff; border-radius: 2px; height: 10px; transition: height 0.15s; }
.wave-animation.playing .wave-bar { animation: wave 0.6s ease-in-out infinite alternate; }
@keyframes wave { to { height: 36px; } }
.status-text { font-size: 14px; color: rgba(60, 60, 67, 0.5); }

/* ===== 输入 ===== */
.input-group { border-radius: 14px; padding: 12px; margin-bottom: 14px; box-shadow: 0 2px 12px rgba(0,0,0,0.04); }
.tts-textarea {
  width: 100%; padding: 0; border: none; border-radius: 0; font-size: 14px;
  line-height: 1.6; resize: vertical; outline: none; box-sizing: border-box;
  font-family: inherit; color: #333; background: transparent;
}
.char-count { text-align: right; font-size: 12px; color: rgba(60,60,67,0.35); margin-top: 4px; }

/* ===== 设置 ===== */
.options { border-radius: 14px; padding: 12px; margin-bottom: 16px; box-shadow: 0 2px 12px rgba(0,0,0,0.04); }
.option-row {
  display: flex; align-items: center; gap: 10px; padding: 8px 0; position: relative;
  border-bottom: 1px solid rgba(0,0,0,0.04);
}
.option-row:last-child { border-bottom: none; }
.option-row label { font-size: 13px; color: rgba(60,60,67,0.5); font-weight: 500; min-width: 36px; }
.option-row input[type="range"] { flex: 1; accent-color: #007aff; }
.option-row span { font-size: 13px; color: rgba(60,60,67,0.5); min-width: 40px; text-align: right; }

.select-row { cursor: pointer; }
.custom-select { flex: 1; position: relative; }
.cs-selected {
  display: flex; align-items: center; justify-content: space-between;
  padding: 6px 10px; background: rgba(255,255,255,0.7);
  border: 1px solid rgba(0,0,0,0.08); border-radius: 10px;
  font-size: 13px; color: #333; transition: all 0.2s;
}
.custom-select.open .cs-selected, .cs-selected:hover { border-color: #007aff; box-shadow: 0 0 0 3px rgba(0,122,255,0.08); }
.cs-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cs-caret { color: #bbb; transition: transform 0.2s; }
.custom-select.open .cs-caret { transform: rotate(180deg); }
.cs-overlay { position: fixed; inset: 0; z-index: 20; }
.cs-list {
  position: absolute; top: calc(100% + 6px); left: 0; right: 0; z-index: 21;
  margin: 0; padding: 6px; list-style: none;
  background: rgba(255,255,255,0.95); backdrop-filter: blur(20px);
  border: 1px solid rgba(255,255,255,0.7); border-radius: 14px;
  box-shadow: 0 12px 36px rgba(0,0,0,0.12); max-height: 260px; overflow-y: auto;
  animation: dropIn 0.18s cubic-bezier(0.4,0,0.2,1);
}
@keyframes dropIn { from { opacity:0; transform:translateY(-6px) } to { opacity:1; transform:translateY(0) } }
.cs-item { display: flex; align-items: center; gap: 10px; padding: 8px 12px; border-radius: 8px; font-size: 13px; color: #333; cursor: pointer; transition: background 0.15s; }
.cs-item:hover { background: rgba(0,122,255,0.06); }
.cs-item.active { background: rgba(0,122,255,0.1); font-weight: 600; }
.cs-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
.cs-item-name { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cs-badge { font-size: 11px; color: #007aff; background: rgba(0,122,255,0.08); padding: 2px 8px; border-radius: 10px; flex-shrink: 0; }
.cs-empty { padding: 10px 12px; font-size: 12px; color: #bbb; text-align: center; }

/* ===== 按钮 ===== */
.controls { display: flex; gap: 10px; }
.btn-speak, .btn-save, .btn-stop {
  flex: 1; padding: 14px; border: none; border-radius: 14px; font-size: 15px; font-weight: 600; cursor: pointer; transition: all 0.2s;
}
.btn-speak {
  background: linear-gradient(180deg, #4da3ff, #007aff); color: #fff; box-shadow: 0 6px 20px rgba(0,122,255,0.3);
}
.btn-speak.playing { background: linear-gradient(180deg, #f5a623, #e67e22); box-shadow: 0 6px 20px rgba(245,166,35,0.3); }
.btn-save {
  background: linear-gradient(180deg, #34c759, #28a745); color: #fff; box-shadow: 0 6px 18px rgba(52,199,89,0.3);
}
.btn-stop { flex: 0 0 auto; padding: 14px 18px; background: rgba(120,120,128,0.08); color: rgba(60,60,67,0.55); }
.btn-speak:hover, .btn-save:hover, .btn-stop:hover { transform: translateY(-1px); }
.btn-speak:disabled, .btn-save:disabled, .btn-stop:disabled { opacity: 0.4; cursor: not-allowed; transform: none; }

/* ===== 快捷文本 ===== */
.presets { margin-top: 18px; }
.preset-title { font-size: 12px; color: rgba(60,60,67,0.35); margin-bottom: 10px; font-weight: 500; }
.preset-list { display: flex; flex-wrap: wrap; gap: 8px; }
.preset-item {
  padding: 6px 14px; background: rgba(0,122,255,0.06); color: #007aff;
  border: 1px solid rgba(0,122,255,0.12); border-radius: 999px;
  font-size: 13px; cursor: pointer; transition: all 0.15s;
}
.preset-item:hover { background: rgba(0,122,255,0.12); }
</style>
