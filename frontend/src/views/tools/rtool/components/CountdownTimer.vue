<template>
  <TwoPage title="倒计时器">
    <div class="tool-container">
      <!-- 时间显示卡片 -->
      <div class="display-card ios-glass">
        <div class="time-display" :class="{ warning: remaining <= 0 && isRunning }">
          <span class="time-digit">{{ pad(displayHours) }}</span>
          <span class="time-colon">:</span>
          <span class="time-digit">{{ pad(displayMinutes) }}</span>
          <span class="time-colon">:</span>
          <span class="time-digit">{{ pad(displaySeconds) }}</span>
        </div>
        <div class="progress-bar">
          <div class="progress-fill" :style="{ width: progressPercent + '%' }"></div>
        </div>
      </div>

      <!-- 设置区域 -->
      <div v-if="!isRunning && remaining <= 0" class="settings-card ios-glass">
        <div class="input-row">
          <label>时</label>
          <input type="number" v-model.number="hours" min="0" max="99" class="num-input" />
          <label>分</label>
          <input type="number" v-model.number="minutes" min="0" max="59" class="num-input" />
          <label>秒</label>
          <input type="number" v-model.number="seconds" min="0" max="59" class="num-input" />
        </div>
        <button class="action-btn" @click="startCountdown" :disabled="totalSeconds <= 0">
          开始倒计时
        </button>
        <div class="quick-btns">
          <button @click="setQuick(1)">1分钟</button>
          <button @click="setQuick(3)">3分钟</button>
          <button @click="setQuick(5)">5分钟</button>
          <button @click="setQuick(10)">10分钟</button>
          <button @click="setQuick(25)">25分钟</button>
        </div>
      </div>

      <!-- 运行中控制 -->
      <div v-if="isRunning" class="control-card ios-glass">
        <div class="status-text">{{ isPaused ? '已暂停' : (remaining > 0 ? '倒计时中...' : '时间到！') }}</div>
        <div class="btn-row">
          <button class="ctrl-btn pause-btn" @click="pauseResume">
            {{ isPaused ? '▶ 继续' : '⏸ 暂停' }}
          </button>
          <button class="ctrl-btn reset-btn" @click="reset">↺ 重置</button>
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'

const hours = ref(0); const minutes = ref(0); const seconds = ref(0)
const remaining = ref(0); const total = ref(0)
const isRunning = ref(false); const isPaused = ref(false)
let timer: number|null = null; let audioCtx: AudioContext|null = null

const totalSeconds = computed(() => hours.value * 3600 + minutes.value * 60 + seconds.value)
const displayHours = computed(() => Math.floor(remaining.value / 3600))
const displayMinutes = computed(() => Math.floor((remaining.value % 3600) / 60))
const displaySeconds = computed(() => remaining.value % 60)
const progressPercent = computed(() => total.value <= 0 ? 100 : (remaining.value / total.value) * 100)
const pad = (n: number) => String(n).padStart(2, '0')

const setQuick = (min: number) => { hours.value = 0; minutes.value = min; seconds.value = 0 }

const startCountdown = () => {
  if (totalSeconds.value <= 0) return
  remaining.value = totalSeconds.value; total.value = totalSeconds.value
  isRunning.value = true; isPaused.value = false
  runTimer()
}
const runTimer = () => {
  if (timer) clearInterval(timer)
  timer = window.setInterval(() => {
    if (isPaused.value) return
    if (remaining.value > 0) { remaining.value--; if (remaining.value <= 0) playBeep() }
    else { clearInterval(timer!); timer = null }
  }, 1000)
}
const pauseResume = () => { isPaused.value = !isPaused.value }
const reset = () => { if (timer) { clearInterval(timer); timer = null } isRunning.value = false; isPaused.value = false; remaining.value = 0; total.value = 0 }
const playBeep = () => { try { if (!audioCtx) audioCtx = new AudioContext(); const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain(); osc.connect(gain); gain.connect(audioCtx.destination); osc.frequency.value = 880; gain.gain.value = 0.3; osc.start(); setTimeout(() => osc.stop(), 200) } catch {} }
onUnmounted(() => { if (timer) clearInterval(timer) })
</script>

<style scoped>
.tool-container { max-width: 480px; margin: 0 auto; padding: 20px 0; }

/* ===== 毛玻璃基类 ===== */
.ios-glass {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
}

/* ===== 时间显示卡片 ===== */
.display-card {
  border-radius: 20px; padding: 32px 20px; text-align: center; margin-bottom: 18px;
  box-shadow: 0 4px 20px rgba(0,0,0,0.05);
}
.time-display {
  font-size: 52px; font-weight: 300; font-family: 'SF Mono', 'Courier New', monospace;
  color: #1d1d1f; margin-bottom: 18px; letter-spacing: 2px;
}
.time-display.warning { color: #ff3b30; animation: pulse 0.6s ease-in-out infinite alternate; }
@keyframes pulse { to { opacity: 0.55; } }
.time-digit { display: inline-block; min-width: 68px; }
.time-colon { color: rgba(60,60,67,0.2); font-weight: 200; }
.progress-bar { height: 5px; background: rgba(120,120,128,0.1); border-radius: 3px; overflow: hidden; }
.progress-fill { height: 100%; background: linear-gradient(90deg, #4da3ff, #007aff); border-radius: 3px; transition: width 1s linear; }

/* ===== 设置卡片 ===== */
.settings-card {
  border-radius: 16px; padding: 18px; box-shadow: 0 2px 16px rgba(0,0,0,0.04);
}
.input-row { display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 16px; }
.input-row label { font-size: 14px; color: rgba(60,60,67,0.4); font-weight: 500; }
.num-input {
  width: 56px; padding: 8px; border: 1px solid rgba(0,0,0,0.08); border-radius: 10px;
  text-align: center; font-size: 16px; outline: none; background: rgba(255,255,255,0.6);
  transition: all 0.2s; color: #1d1d1f;
}
.num-input:focus { border-color: #007aff; box-shadow: 0 0 0 3px rgba(0,122,255,0.1); }

.action-btn {
  width: 100%; padding: 14px; border: none; border-radius: 14px;
  background: linear-gradient(180deg, #4da3ff, #007aff); color: #fff;
  font-size: 16px; font-weight: 600; cursor: pointer;
  box-shadow: 0 6px 20px rgba(0,122,255,0.3); transition: all 0.25s;
}
.action-btn:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 10px 28px rgba(0,122,255,0.4); }
.action-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.quick-btns { display: flex; gap: 8px; margin-top: 14px; justify-content: center; flex-wrap: wrap; }
.quick-btns button {
  padding: 6px 16px; border: 1px solid rgba(0,0,0,0.1); border-radius: 999px;
  background: rgba(255,255,255,0.6); color: rgba(60,60,67,0.5);
  font-size: 13px; cursor: pointer; transition: all 0.15s;
}
.quick-btns button:hover { border-color: #007aff; color: #007aff; background: rgba(0,122,255,0.06); }

/* ===== 运行控制 ===== */
.control-card {
  border-radius: 16px; padding: 20px; text-align: center;
  box-shadow: 0 2px 16px rgba(0,0,0,0.04);
}
.status-text { font-size: 18px; color: #1d1d1f; margin-bottom: 16px; font-weight: 500; }
.btn-row { display: flex; gap: 12px; justify-content: center; }
.ctrl-btn {
  padding: 12px 28px; border: none; border-radius: 14px;
  font-size: 15px; font-weight: 600; cursor: pointer; transition: all 0.2s;
}
.pause-btn { background: #f39c12; color: #fff; box-shadow: 0 4px 14px rgba(243,156,18,0.3); }
.pause-btn:hover { transform: translateY(-1px); box-shadow: 0 6px 18px rgba(243,156,18,0.4); }
.reset-btn { background: rgba(120,120,128,0.08); color: rgba(60,60,67,0.55); }
.reset-btn:hover { background: rgba(120,120,128,0.14); }
</style>
