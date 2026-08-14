<template>
  <TwoPage title="秒表">
    <template #left>
      <div class="sw-left">
        <!-- 时间显示 -->
        <div class="time-card ios-glass">
          <div class="time-display" :class="{ running: running }">
            <span class="tv-num">{{ pad(hours) }}</span><span class="tv-sep">:</span>
            <span class="tv-num">{{ pad(minutes) }}</span><span class="tv-sep">:</span>
            <span class="tv-num">{{ pad(seconds) }}</span><span class="tv-ms">.{{ padMs(ms) }}</span>
          </div>
        </div>

        <!-- 控制按钮 -->
        <div class="ctrl-group">
          <button v-if="!running" class="ctrl-btn start-btn" @click="start">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>
            开始
          </button>
          <button v-else class="ctrl-btn pause-btn" @click="pause">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>
            暂停
          </button>
          <button class="ctrl-btn lap-btn" @click="lap" :disabled="!running && elapsed === 0">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            计次
          </button>
          <button class="ctrl-btn reset-btn" @click="reset">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
            重置
          </button>
        </div>

        <!-- 状态指示 -->
        <div class="status-dot" :class="{ active: running }">
          <span class="dot"></span>{{ running ? "运行中" : "已停止" }}
        </div>
      </div>
    </template>

    <template #right>
      <div class="sw-right">
        <div class="glass-card lap-card">
          <div class="card-topbar">
            <div class="top-left">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#007aff" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              <span>计次记录</span>
            </div>
            <span class="lap-count-badge">{{ laps.length }}</span>
            <button v-if="laps.length" class="clear-tiny" @click="laps = []">清空</button>
          </div>

          <div class="lap-list">
            <TransitionGroup name="lap-anim" tag="div" class="lap-inner">
              <div v-for="(l, i) in laps.slice().reverse()" :key="'lap-' + (laps.length - i)" class="lap-item" :class="{ best: l.isBest, worst: l.isWorst }">
                <span class="li-no">#{{ laps.length - i }}</span>
                <span class="li-split">{{ formatLap(l.t) }}</span>
                <span class="li-total">{{ formatLap(l.total) }}</span>
                <span class="li-badge best-b" v-if="l.isBest">最快</span>
                <span class="li-badge worst-b" v-else-if="l.isWorst">最慢</span>
              </div>
            </TransitionGroup>

            <div v-if="laps.length === 0" class="empty-laps">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.13)" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
              <p>开始计时后<br />点击「计次」记录</p>
            </div>
          </div>
        </div>
      </div>
    </template>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, onUnmounted } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

const elapsed = ref(0); const running = ref(false);
let startTs = 0, acc = 0, timer: ReturnType<typeof setInterval>|null = null;

interface LapEntry { t: number; total: number; isBest?: boolean; isWorst?: boolean }
const laps = ref<LapEntry[]>([]);

const hours = computed(() => Math.floor(elapsed.value / 3600000) % 100);
const minutes = computed(() => Math.floor(elapsed.value / 60000) % 60);
const seconds = computed(() => Math.floor(elapsed.value / 1000) % 60);
const ms = computed(() => Math.floor((elapsed.value % 1000) / 10));
const pad = (n: number) => String(n).padStart(2, "0");
const padMs = (n: number) => String(n).padStart(2, "0");
const formatLap = (t: number) => { const m = Math.floor(t / 60000); const s = Math.floor((t % 60000) / 1000); const ms = Math.floor((t % 1000) / 10); return `${pad(m)}:${pad(s)}.${padMs(ms)}` };

const start = () => { running.value = true; startTs = Date.now(); timer = setInterval(() => { elapsed.value = acc + (Date.now() - startTs) }, 10) };
const pause = () => { running.value = false; if (timer) clearInterval(timer); acc = elapsed.value };
const lap = () => { const total = elapsed.value; const last = laps.value[laps.value.length-1]; const t = last ? total - last.total : total; laps.value = laps.value.map(l => ({...l, isBest: false, isWorst: false})); laps.value.push({t, total}); if (laps.value.length > 1) { const allT = laps.value.map(l => l.t); const min = Math.min(...allT), max = Math.max(...allT); laps.value.find(l => l.t === min)!.isBest = true; laps.value.find(l => l.t === max)!.isWorst = true } };
const reset = () => { pause(); elapsed.value = 0; acc = 0; laps.value = [] };

onUnmounted(() => { if (timer) clearInterval(timer) });
</script>

<style scoped>
/* ===== 毛玻璃基类 ===== */
.ios-glass {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
}

/* ===== 左侧 ===== */
.sw-left { padding: 20px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 28px; }

/* 时间卡片 */
.time-card { border-radius: 20px; padding: 28px 20px; box-shadow: 0 4px 20px rgba(0,0,0,0.05); }
.time-display {
  font-family: "SF Mono","Menlo","Consolas",monospace; display: flex; align-items: baseline; gap: 1px;
  font-size: 52px; font-weight: 200; color: rgba(30,30,46,0.88); letter-spacing: -1px; transition: all 0.35s;
}
.time-display.running { color: #1d1d1f; }
.tv-num { min-width: 70px; text-align: center; }
.tv-sep { font-size: 38px; color: rgba(60,60,67,0.22); }
.tv-ms { font-size: 26px; color: rgba(60,60,67,0.38); margin-left: 2px; }

/* 控制按钮 */
.ctrl-group { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; }
.ctrl-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 11px 20px; border: none;
  border-radius: 14px; font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.2s;
}
.ctrl-btn:hover:not(:disabled) { transform: translateY(-1.5px); box-shadow: 0 6px 20px rgba(0,0,0,0.12); }
.ctrl-btn:active:not(:disabled) { transform: translateY(0) scale(0.97); }

.start-btn { background: linear-gradient(180deg, #34c759, #28a745); color: #fff; box-shadow: 0 4px 14px rgba(52,199,89,0.35); }
.start-btn:hover { box-shadow: 0 8px 22px rgba(52,199,89,0.45); }
.pause-btn { background: linear-gradient(180deg, #f5a623, #e67e22); color: #fff; box-shadow: 0 4px 14px rgba(245,166,35,0.35); }
.lap-btn {
  background: rgba(120,120,128,0.08); backdrop-filter: blur(12px); color: #007aff;
  border: 1px solid rgba(255,255,255,0.5); box-shadow: 0 2px 8px rgba(0,0,0,0.04);
}
.lap-btn:disabled { opacity: 0.35; cursor: not-allowed; transform: none !important; }
.reset-btn { background: rgba(120,120,128,0.06); color: rgba(60,60,67,0.5); }

/* 状态指示器 */
.status-dot { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 550; color: rgba(60,60,67,0.35); }
.dot { width: 7px; height: 7px; border-radius: 50%; background: rgba(199,199,204,0.5); transition: all 0.3s; }
.status-dot.active .dot { background: #34c759; box-shadow: 0 0 6px rgba(52,199,89,0.55); animation: pulseDot 1.5s ease-in-out infinite; }
.status-dot.active { color: rgba(29,185,84,0.7); }
@keyframes pulseDot { 0%,100%{transform:scale(1);opacity:1} 50%{transform:scale(1.3);opacity:0.65} }

/* ===== 右侧 ===== */
.sw-right { padding: 10px; height: 75vh; display: flex; flex-direction: column; }

.lap-card {
  flex: 1; display: flex; flex-direction: column; overflow: hidden;
  background: rgba(255,255,255,0.55); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px);
  border-radius: 16px; padding: 14px;
  border: 1px solid rgba(255,255,255,0.7);
  box-shadow: 0 2px 16px rgba(0,0,0,0.04);
}

.card-topbar { display: flex; align-items: center; gap: 6px; margin-bottom: 12px; padding-bottom: 10px; border-bottom: 0.5px solid rgba(0,0,0,0.05); }
.top-left { display: flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; color: #3a3a3c; }

.lap-count-badge {
  display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 20px;
  padding: 0 7px; border-radius: 10px; font-size: 11px; font-weight: 700;
  background: linear-gradient(180deg, #4da3ff, #007aff); color: #fff; margin-left: auto;
}

.clear-tiny {
  padding: 3px 10px; border: none; border-radius: 7px;
  background: rgba(255,59,48,0.08); color: #ff3b30; font-size: 11px; cursor: pointer; transition: all 0.15s;
}
.clear-tiny:hover { background: rgba(255,59,48,0.15); }

.lap-list { flex: 1; overflow-y: auto; scrollbar-width: none; -ms-overflow-style: none; }
.lap-list::-webkit-scrollbar { display: none; }
.lap-inner { display: flex; flex-direction: column; gap: 5px; }
.lap-item { display: flex; align-items: center; gap: 10px; padding: 9px 11px; border-radius: 12px; background: rgba(120,120,128,0.04); transition: all 0.2s; }
.lap-item.best { background: rgba(52,199,89,0.06); border: 0.5px solid rgba(52,199,89,0.14); }
.lap-item.worst { background: rgba(255,59,48,0.05); border: 0.5px solid rgba(255,59,48,0.12); }
.li-no { font-size: 12px; font-weight: 650; color: rgba(60,60,67,0.35); min-width: 28px; }
.li-split { font-family: "SF Mono","Menlo",monospace; font-size: 13px; font-weight: 650; color: #007aff; }
.li-total { margin-left: auto; font-family: "SF Mono","Menlo",monospace; font-size: 12px; color: rgba(60,60,67,0.45); }
.li-badge { padding: 2px 8px; border-radius: 8px; font-size: 10px; font-weight: 650; }
.best-b { background: rgba(52,199,89,0.12); color: #1d873a; }
.worst-b { background: rgba(255,59,48,0.08); color: #d70015; }

.lap-anim-enter-active { transition: all 0.3s ease-out; }
.lap-anim-enter-from { opacity: 0; transform: translateX(20px); }

.empty-laps { display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 50px 0; gap: 12px; }
.empty-laps p { text-align: center; font-size: 13px; color: rgba(60,60,67,0.32); line-height: 1.6; margin: 0; }
</style>
