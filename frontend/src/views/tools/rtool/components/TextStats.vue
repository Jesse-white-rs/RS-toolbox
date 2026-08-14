<template>
  <TwoPage title="文本统计">
    <template #left>
      <div class="panel">
        <div class="glass-card input-card">
          <div class="card-topbar">
            <span class="card-label">输入文本</span>
            <div class="topbar-actions">
              <span class="char-count">{{ text.length }} 字符</span>
              <button class="icon-btn" @click="pasteFromClipboard" title="粘贴">
                <svg viewBox="0 0 20 20" fill="none" width="14" height="14">
                  <rect x="6" y="3" width="9" height="2" rx="1" fill="currentColor"/>
                  <rect x="5" y="4" width="11" height="13" rx="2" stroke="currentColor" stroke-width="1.5"/>
                  <rect x="8" y="3" width="5" height="3" rx="1" fill="currentColor" opacity=".7"/>
                </svg>
              </button>
              <button class="icon-btn" @click="text = ''" title="清空" :disabled="!text">
                <svg viewBox="0 0 20 20" fill="none" width="14" height="14">
                  <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
                </svg>
              </button>
            </div>
          </div>
          <textarea
            v-model="text"
            class="glass-textarea"
            placeholder="输入或粘贴文本进行统计..."
            spellcheck="false"
          ></textarea>
        </div>
      </div>
    </template>
    <template #right>
      <div class="panel">
        <div class="panel-header">统计结果</div>
        <div class="stat-grid">
          <div class="stat-card ios-glass">
            <span class="stat-label">总字符数</span>
            <span class="stat-val">{{ stats.chars }}</span>
          </div>
          <div class="stat-card ios-glass">
            <span class="stat-label">字符数(无空格)</span>
            <span class="stat-val">{{ stats.charsNoSpace }}</span>
          </div>
          <div class="stat-card ios-glass">
            <span class="stat-label">字节数</span>
            <span class="stat-val">{{ stats.bytes }}</span>
          </div>
          <div class="stat-card ios-glass">
            <span class="stat-label">单词数</span>
            <span class="stat-val">{{ stats.words }}</span>
          </div>
          <div class="stat-card ios-glass">
            <span class="stat-label">行数</span>
            <span class="stat-val">{{ stats.lines }}</span>
          </div>
          <div class="stat-card ios-glass">
            <span class="stat-label">中文字数</span>
            <span class="stat-val">{{ stats.chineseChars }}</span>
          </div>
          <div class="stat-card ios-glass">
            <span class="stat-label">数字</span>
            <span class="stat-val">{{ stats.digits }}</span>
          </div>
          <div class="stat-card ios-glass">
            <span class="stat-label">标点/符号</span>
            <span class="stat-val">{{ stats.punct }}</span>
          </div>
        </div>
        <Transition name="freq-fade">
          <div v-if="text" class="freq-section">
            <div class="freq-header">字符频率 TOP10</div>
            <div class="freq-list">
              <div v-for="({ char, count }, i) in freqSlice" :key="i" class="freq-item">
                <span class="freq-rank">#{{ i + 1 }}</span>
                <code class="freq-char">{{ char === " " ? "␣" : char === "\n" ? "↵" : char }}</code>
                <span class="freq-bar-bg"
                  ><span class="freq-bar" :style="{ width: (count / maxFreq) * 100 + '%' }"></span
                ></span>
                <span class="freq-count">{{ count }}</span>
              </div>
            </div>
          </div>
        </Transition>
      </div>
    </template>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

const text = ref("");

const stats = computed(() => {
  const t = text.value;
  const bytes = new TextEncoder().encode(t).length;
  const lines = t ? t.split(/\r?\n/).length : 0;
  const chineseChars = (
    t.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g) || []
  ).length;
  const digits = (t.match(/\d/g) || []).length;
  const punct = (
    t.match(/[^\w\s\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]/g) || []
  ).length;
  const words = t ? t.match(/[a-zA-Z0-9\u4e00-\u9fff]+/g)?.length || 0 : 0;
  return {
    chars: t.length,
    charsNoSpace: t.replace(/\s/g, "").length,
    bytes,
    lines,
    words,
    chineseChars,
    digits,
    punct,
  };
});

const freqList = computed(() => {
  const map: Record<string, number> = {};
  for (const ch of text.value) {
    map[ch] = (map[ch] || 0) + 1;
  }
  return Object.entries(map)
    .map(([char, count]) => ({ char, count }))
    .sort((a, b) => b.count - a.count);
});

const maxFreq = computed(() => freqList.value[0]?.count || 1);
const freqSlice = computed(() => freqList.value.slice(0, 10));

const pasteFromClipboard = async () => {
  try {
    text.value = await navigator.clipboard.readText();
  } catch { /* noop */ }
};
</script>

<style scoped>
/* ===== 面板 ===== */
.panel {
  padding: 10px;
  height: 75vh;
  display: flex;
  flex-direction: column;
}

/* ===== 毛玻璃基类 ===== */
.ios-glass {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
}

/* ===== 输入卡片 ===== */
.glass-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.04);
  overflow: hidden;
}

.card-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px 6px;
  border-bottom: 0.5px solid rgba(0, 0, 0, 0.06);
}
.card-label {
  font-size: 11px;
  font-weight: 650;
  color: rgba(60, 60, 67, 0.45);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.topbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.char-count {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.35);
  font-variant-numeric: tabular-nums;
}

/* 图标按钮 */
.icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: rgba(60, 60, 67, 0.5);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.icon-btn:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.06);
  color: rgba(60, 60, 67, 0.9);
}
.icon-btn:active:not(:disabled) { transform: scale(0.93); }
.icon-btn:disabled { opacity: 0.3; cursor: not-allowed; }

/* 文本域 */
.glass-textarea {
  flex: 1;
  width: 100%;
  min-height: 160px;
  padding: 12px 14px;
  border: none;
  background: transparent;
  font-size: 13px;
  font-family: "SF Mono", Menlo, Monaco, Consolas, monospace;
  line-height: 1.65;
  color: #1c1c1e;
  resize: none;
  outline: none;
  box-sizing: border-box;
}
.glass-textarea::placeholder { color: rgba(60, 60, 67, 0.3); }

/* ===== 右侧统计面板 ===== */
.panel-header {
  margin-bottom: 10px;
  font-size: 13px;
  color: rgba(60, 60, 67, 0.45);
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}
.stat-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 14px 8px;
  border-radius: 14px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.04);
  transition: transform 0.2s;
}
.stat-card:hover { transform: translateY(-1px); }
.stat-label {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.4);
  margin-bottom: 4px;
}
.stat-val {
  font-size: 24px;
  font-weight: 700;
  color: #1d1d1f;
  font-family: Consolas, monospace;
}

/* 频率 */
.freq-fade-enter-active { animation: freqIn 0.35s cubic-bezier(0.22,0.61,0.36,1); }
.freq-fade-leave-active { animation: freqOut 0.18s ease; }
@keyframes freqIn  { 0%{opacity:0;transform:translateY(10px)} 100%{opacity:1;transform:translateY(0)} }
@keyframes freqOut { 0%{opacity:1;transform:translateY(0)} 100%{opacity:0;transform:translateY(-6px)} }

.freq-section { margin-top: 16px; }
.freq-header {
  font-size: 12px;
  font-weight: 600;
  color: rgba(60, 60, 67, 0.45);
  margin-bottom: 10px;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.freq-list { display: flex; flex-direction: column; gap: 4px; }
.freq-item { display: flex; align-items: center; gap: 6px; font-size: 12px; }
.freq-rank { color: rgba(60, 60, 67, 0.3); min-width: 24px; }
.freq-char {
  min-width: 24px; text-align: center;
  background: rgba(0, 122, 255, 0.06); color: #007aff;
  padding: 2px 6px; border-radius: 4px; font-size: 12px;
}
.freq-bar-bg {
  flex: 1; height: 8px; background: rgba(120, 120, 128, 0.1);
  border-radius: 4px; overflow: hidden;
}
.freq-bar {
  height: 100%; background: linear-gradient(90deg, #4da3ff, #007aff);
  border-radius: 4px; transition: width 0.35s cubic-bezier(0.22,0.61,0.36,1);
}
.freq-count { color: rgba(60, 60, 67, 0.5); min-width: 30px; text-align: right; }
</style>
