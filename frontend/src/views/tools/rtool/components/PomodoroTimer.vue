<template>
  <TwoPage title="番茄钟">
    <div class="tool-container">

      <!-- 进度环 -->
      <div class="timer-ring" :class="status">
        <svg viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="88" fill="none" stroke="rgba(120,120,128,0.1)" stroke-width="8"/>
          <circle cx="100" cy="100" r="88" fill="none" :stroke="ringColor" stroke-width="8" stroke-linecap="round" :stroke-dasharray="circumference" :stroke-dashoffset="dashOffset" transform="rotate(-90 100 100)"/>
        </svg>
        <div class="timer-inner">
          <div class="status-label">{{ statusLabel }}</div>
          <div class="time-text">{{ pad(minutes) }}:{{ pad(seconds) }}</div>
          <div class="session-count">已完成 {{ sessions }} 个番茄</div>
        </div>
      </div>

      <!-- 控制按钮 -->
      <div class="controls">
        <button class="btn-main" @click="toggleTimer" :class="isRunning ? 'pause' : 'start'">
          {{ isRunning ? "⏸ 暂停" : "▶ 开始" }}
        </button>
        <button class="btn-reset" @click="reset" v-if="isRunning || minutes !== workMinutes">↺ 重置</button>
      </div>

      <!-- 设置 -->
      <div class="settings ios-glass">
        <div class="setting-row">
          <label>工作时长 (分钟)</label>
          <input type="number" v-model.number="workMinutes" :disabled="isRunning" min="1" max="60" class="num-input" />
        </div>
        <div class="setting-row">
          <label>休息时长 (分钟)</label>
          <input type="number" v-model.number="breakMinutes" :disabled="isRunning" min="1" max="30" class="num-input" />
        </div>
        <div class="preset-btns">
          <button @click="setPreset(25,5)" :disabled="isRunning">25+5 经典</button>
          <button @click="setPreset(50,10)" :disabled="isRunning">50+10 深度</button>
          <button @click="setPreset(15,3)" :disabled="isRunning">15+3 短时</button>
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

type TimerStatus = "work" | "break";

const workMinutes = ref(25); const breakMinutes = ref(5)
const timeRemaining = ref(25 * 60); const isRunning = ref(false)
const status = ref<TimerStatus>("work"); const sessions = ref(0)
let timer: number|null = null; let audioCtx: AudioContext|null = null

const circumference = 2 * Math.PI * 88;
const minutes = computed(() => Math.floor(timeRemaining.value / 60));
const seconds = computed(() => timeRemaining.value % 60);
const statusLabel = computed(() => status.value === "work" ? "🍅 专注" : "☕ 休息");
const ringColor = computed(() => status.value === "work" ? "#e74c3c" : "#007aff");
const dashOffset = computed(() => { const total = status.value === "work" ? workMinutes.value * 60 : breakMinutes.value * 60; return circumference * (1 - timeRemaining.value / total); });
const pad = (n: number) => String(n).padStart(2, "0");

const setPreset = (work: number, brk: number) => { if (isRunning.value) return; workMinutes.value = work; breakMinutes.value = brk; timeRemaining.value = work * 60; status.value = "work"; };

const toggleTimer = () => {
  if (!isRunning.value) {
    isRunning.value = true;
    timer = window.setInterval(() => {
      if (timeRemaining.value > 0) { timeRemaining.value-- } else {
        if (status.value === "work") { status.value = "break"; timeRemaining.value = breakMinutes.value * 60; sessions.value++; playSound(); }
        else { status.value = "work"; timeRemaining.value = workMinutes.value * 60; playSound(); }
      }
    }, 1000);
  } else { if (timer) { clearInterval(timer); timer = null } isRunning.value = false; }
};

const reset = () => { if (timer) { clearInterval(timer); timer = null } isRunning.value = false; status.value = "work"; timeRemaining.value = workMinutes.value * 60; };

const playSound = () => { try { if (!audioCtx) audioCtx = new AudioContext(); [523,659,784].forEach((freq,i)=>{ const osc=audioCtx!.createOscillator(); const gain=audioCtx!.createGain(); osc.connect(gain); gain.connect(audioCtx!.destination); osc.frequency.value=freq; gain.gain.value=0.15; osc.start(audioCtx!.currentTime+i*0.15); osc.stop(audioCtx!.currentTime+i*0.15+0.15) }) } catch {} };

watch([workMinutes, breakMinutes], () => { if (!isRunning.value && status.value === "work") timeRemaining.value = workMinutes.value * 60; });
onUnmounted(() => { if (timer) clearInterval(timer); });
</script>

<style scoped>
.tool-container { max-width: 480px; margin: 0 auto; padding: 20px 0; text-align: center; }

/* ===== 毛玻璃基类 ===== */
.ios-glass {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
}

/* ===== 进度环 ===== */
.timer-ring { position: relative; width: 200px; height: 200px; margin: 0 auto 24px; }
.timer-ring svg { width: 100%; height: 100%; }
.timer-inner { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.status-label { font-size: 14px; color: rgba(60,60,67,0.45); margin-bottom: 4px; }
.time-text { font-size: 38px; font-weight: 700; font-family: "SF Mono","Courier New",monospace; color: #1d1d1f; }
.session-count { font-size: 12px; color: rgba(60,60,67,0.35); margin-top: 4px; }

/* ===== 控制按钮 ===== */
.controls { display: flex; gap: 10px; justify-content: center; margin-bottom: 24px; }
.btn-main, .btn-reset { padding: 12px 32px; border: none; border-radius: 14px; font-size: 16px; font-weight: 600; cursor: pointer; transition: all 0.2s; }
.btn-main.start { background: linear-gradient(180deg, #e74c3c, #c0392b); color: #fff; box-shadow: 0 6px 20px rgba(231,76,60,0.3); }
.btn-main.pause { background: linear-gradient(180deg, #f5a623, #e67e22); color: #fff; box-shadow: 0 6px 20px rgba(245,166,35,0.3); }
.btn-reset { background: rgba(120,120,128,0.08); color: rgba(60,60,67,0.55); box-shadow: 0 2px 8px rgba(0,0,0,0.04); }
.btn-main:hover, .btn-reset:hover { transform: translateY(-1px); }

/* ===== 设置 ===== */
.settings { border-radius: 16px; padding: 16px; text-align: left; box-shadow: 0 2px 16px rgba(0,0,0,0.04); }
.setting-row { display: flex; align-items: center; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid rgba(0,0,0,0.04); }
.setting-row:last-of-type { border-bottom: none; }
.setting-row label { font-size: 14px; color: rgba(60,60,67,0.55); }
.num-input {
  width: 60px; padding: 6px 10px; border: 1px solid rgba(0,0,0,0.08); border-radius: 8px;
  text-align: center; font-size: 14px; outline: none; background: rgba(255,255,255,0.6);
  color: #1d1d1f; transition: all 0.2s;
}
.num-input:focus { border-color: #007aff; box-shadow: 0 0 0 3px rgba(0,122,255,0.1); }
.preset-btns { display: flex; gap: 8px; margin-top: 14px; }
.preset-btns button {
  flex: 1; padding: 8px 0; border: 1px solid rgba(0,0,0,0.1); border-radius: 10px;
  background: rgba(255,255,255,0.6); color: rgba(60,60,67,0.5); font-size: 12px; cursor: pointer; transition: all 0.15s;
}
.preset-btns button:hover:not(:disabled) { border-color: #007aff; color: #007aff; background: rgba(0,122,255,0.06); }
.preset-btns button:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
