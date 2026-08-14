<template>
  <TwoPage title="随机决策助手">
    <div class="tool-container">

      <!-- 模式切换 -->
      <div class="mode-bar ios-glass">
        <button
          v-for="m in modes"
          :key="m.key"
          class="mode-btn"
          :class="{ active: mode === m.key }"
          @click="switchMode(m.key)"
        >
          <span class="mode-icon">{{ m.icon }}</span>
          <span>{{ m.label }}</span>
        </button>
      </div>

      <!-- 结果展示卡片 -->
      <Transition name="result-pop" mode="out-in">
        <div v-if="result" :key="result" class="result-card ios-glass">
          <div class="result-emoji">{{ emojis[animationIndex % emojis.length] }}</div>
          <div class="result-text">{{ result }}</div>
        </div>
        <div v-else key="empty" class="result-card ios-glass empty-card">
          <div class="result-emoji empty-icon">🎯</div>
          <div class="empty-hint">添加选项后点击抽取</div>
        </div>
      </Transition>

      <!-- 随机抽取模式 -->
      <Transition name="mode-pane" mode="out-in">
        <div v-if="mode === 'random'" key="random" class="mode-pane">
          <div class="input-row">
            <div class="search-box">
              <input
                v-model="newOption"
                class="ios-input"
                placeholder="输入选项，回车添加..."
                @keyup.enter="addOption"
              />
            </div>
            <button class="ios-primary-btn-sm" @click="addOption">添加</button>
          </div>

          <div v-if="options.length" class="options-pool">
            <TransitionGroup name="tag-pop">
              <span
                v-for="(opt, i) in options"
                :key="opt"
                class="option-chip"
              >
                {{ opt }}
                <button class="chip-remove" @click="options.splice(i, 1)">×</button>
              </span>
            </TransitionGroup>
          </div>

          <button
            class="action-btn"
            :class="{ disabled: options.length < 2 }"
            @click="drawRandom"
          >
            <app-icon name="rollback" />
            随机抽取
          </button>
        </div>

        <!-- 做决定模式 -->
        <div v-else-if="mode === 'decision'" key="decision" class="mode-pane">
          <div class="search-box">
            <input
              v-model="question"
              class="ios-input"
              placeholder="请输入你的问题..."
              @keyup.enter="makeDecision"
            />
          </div>

          <button class="action-btn" @click="makeDecision">
            <app-icon name="tips" />
            帮我决定
          </button>
        </div>

        <!-- 掷骰子模式 -->
        <div v-else key="dice" class="mode-pane">
          <div class="dice-display ios-glass" :class="{ rolling: diceRolling }">
            <span v-if="diceResult" class="dice-num">{{ diceResult }}</span>
            <span v-else class="dice-placeholder">🎲</span>
          </div>

          <div class="dice-controls">
            <button
              v-for="s in diceSizes"
              :key="s"
              class="dice-btn ios-glass"
              @click="rollDice(s)"
            >
              D{{ s }}
            </button>
          </div>
        </div>
      </Transition>

    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'

const mode = ref<'random' | 'decision' | 'dice'>('random')
const result = ref('')
const animationIndex = ref(0)
const newOption = ref('')
const options = ref<string[]>(['学习', '运动', '看书', '打游戏', '看电影', '睡觉', '吃饭', '逛街'])
const question = ref('')
const diceResult = ref(0)
const diceRolling = ref(false)

const modes = [
  { key: 'random', label: '随机抽取', icon: '🎲' },
  { key: 'decision', label: '做决定', icon: '🔮' },
  { key: 'dice', label: '掷骰子', icon: '🎯' },
] as const

const diceSizes = [6, 20, 100]
const emojis = ['🎉', '✨', '🌟', '💫', '🔥', '👏', '🎊', '🏆']

function switchMode(key: typeof mode.value) {
  mode.value = key
  result.value = ''
  diceResult.value = 0
  diceRolling.value = false
}

const addOption = () => {
  const val = newOption.value.trim()
  if (val && !options.value.includes(val)) {
    options.value.push(val)
    newOption.value = ''
  }
}

const drawRandom = () => {
  if (options.value.length < 2) return
  result.value = ''
  let count = 0
  const total = 15
  const timer = setInterval(() => {
    animationIndex.value++
    result.value = options.value[Math.floor(Math.random() * options.value.length)]
    count++
    if (count >= total) {
      clearInterval(timer)
      result.value = options.value[Math.floor(Math.random() * options.value.length)]
    }
  }, 80)
}

const decisions = ['当然可以！', '再等等看', '现在就是最好时机', '不太建议', '试试看吧', '顺其自然', '勇敢去做吧', '先别急', '换个角度想想']
const makeDecision = () => {
  result.value = ''
  let count = 0
  const timer = setInterval(() => {
    animationIndex.value++
    result.value = decisions[Math.floor(Math.random() * decisions.length)]
    count++
    if (count >= 12) {
      clearInterval(timer)
      result.value = decisions[Math.floor(Math.random() * decisions.length)]
    }
  }, 80)
}

const rollDice = (sides: number) => {
  diceRolling.value = true
  result.value = ''
  let count = 0
  const timer = setInterval(() => {
    diceResult.value = Math.floor(Math.random() * sides) + 1
    count++
    if (count >= 12) {
      clearInterval(timer)
      diceResult.value = Math.floor(Math.random() * sides) + 1
      diceRolling.value = false
    }
  }, 80)
}
</script>

<style scoped>
/* ==================== 容器 ==================== */
.tool-container {
  max-width: 460px;
  margin: 0 auto;
  padding: 12px 0 24px;
}

/* ==================== 毛玻璃基类 ==================== */
.ios-glass {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
}

/* ==================== 模式切换栏 ==================== */
.mode-bar {
  display: flex;
  gap: 4px;
  padding: 4px;
  border-radius: 14px;
  margin-bottom: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05);
}

.mode-btn {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 9px 0;
  border: none;
  border-radius: 11px;
  background: transparent;
  color: #888;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.mode-btn:hover {
  color: #555;
}

.mode-btn.active {
  background: #fff;
  color: #1d1d1f;
  font-weight: 600;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08);
}

.mode-icon {
  font-size: 15px;
}

/* ==================== 结果卡片 ==================== */
.result-card {
  text-align: center;
  padding: 32px 24px;
  border-radius: 16px;
  margin-bottom: 18px;
  min-height: 120px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  box-shadow: 0 2px 16px rgba(0, 0, 0, 0.04);
}

.result-card.empty-card {
  background: rgba(255, 255, 255, 0.35);
  border-color: rgba(255, 255, 255, 0.5);
}

.result-emoji {
  font-size: 44px;
  line-height: 1;
}

.empty-icon {
  opacity: 0.35;
  font-size: 40px;
}

.result-text {
  font-size: 22px;
  font-weight: 700;
  color: #1d1d1f;
  letter-spacing: 0.5px;
}

.empty-hint {
  font-size: 14px;
  color: #b0b0b0;
  font-weight: 400;
}

/* 结果弹入动画 */
.result-pop-enter-active {
  animation: popIn 0.45s cubic-bezier(0.22, 0.61, 0.36, 1);
}
.result-pop-leave-active {
  animation: popOut 0.2s ease;
}
@keyframes popIn {
  0%   { opacity: 0; transform: scale(0.88) translateY(-8px); }
  100% { opacity: 1; transform: scale(1)   translateY(0); }
}
@keyframes popOut {
  0%   { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(0.92); }
}

/* ==================== 模式面板切换动画 ==================== */
.mode-pane-enter-active {
  animation: paneIn 0.35s cubic-bezier(0.22, 0.61, 0.36, 1);
}
.mode-pane-leave-active {
  animation: paneOut 0.18s ease;
}
@keyframes paneIn {
  0%   { opacity: 0; transform: translateY(14px); }
  100% { opacity: 1; transform: translateY(0); }
}
@keyframes paneOut {
  0%   { opacity: 1; transform: translateY(0); }
  100% { opacity: 0; transform: translateY(-8px); }
}

/* ==================== 输入行 ==================== */
.input-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 14px;
}

.search-box {
  flex: 1;
  display: flex;
  align-items: center;
  padding: 2px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.7);
  box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.04);
}

.ios-input {
  width: 100%;
  padding: 10px 14px;
  border: none;
  outline: none;
  font-size: 14px;
  color: #333;
  background: transparent;
  border-radius: 12px;
}

.ios-input::placeholder {
  color: #bbb;
}

/* ==================== 主要按钮 ==================== */
.ios-primary-btn-sm {
  flex-shrink: 0;
  padding: 10px 18px;
  border-radius: 12px;
  border: none;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: #fff;
  background: linear-gradient(180deg, #4da3ff, #007aff);
  box-shadow: 0 4px 12px rgba(0, 122, 255, 0.25);
  transition: all 0.2s;
}

.ios-primary-btn-sm:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(0, 122, 255, 0.35);
}

.ios-primary-btn-sm:active {
  transform: scale(0.96);
}

/* ==================== 操作按钮 ==================== */
.action-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 14px;
  border: none;
  border-radius: 14px;
  font-size: 15px;
  font-weight: 600;
  color: #fff;
  cursor: pointer;

  background: linear-gradient(180deg, #4da3ff, #007aff);
  box-shadow: 0 6px 20px rgba(0, 122, 255, 0.3);
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  margin-bottom: 8px;
}

.action-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 28px rgba(0, 122, 255, 0.4);
}

.action-btn:active {
  transform: scale(0.97);
}

.action-btn.disabled {
  opacity: 0.5;
  cursor: not-allowed;
  pointer-events: none;
}

/* ==================== 选项标签池 ==================== */
.options-pool {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 18px;
}

.option-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 14px;
  border-radius: 999px;
  font-size: 13px;
  font-weight: 500;
  color: #007aff;
  background: rgba(0, 122, 255, 0.08);
  border: 1px solid rgba(0, 122, 255, 0.15);
  transition: all 0.2s;
}

.option-chip:hover {
  background: rgba(0, 122, 255, 0.14);
}

.chip-remove {
  border: none;
  background: none;
  color: rgba(0, 122, 255, 0.5);
  cursor: pointer;
  font-size: 18px;
  padding: 0;
  line-height: 1;
  transition: color 0.15s;
  font-weight: 700;
}

.chip-remove:hover {
  color: #007aff;
}

/* 标签弹出动画 */
.tag-pop-enter-active {
  animation: tagIn 0.3s cubic-bezier(0.22, 0.61, 0.36, 1);
}
.tag-pop-leave-active {
  animation: tagOut 0.2s ease;
}
@keyframes tagIn {
  0%   { opacity: 0; transform: scale(0.6); }
  100% { opacity: 1; transform: scale(1); }
}
@keyframes tagOut {
  0%   { opacity: 1; transform: scale(1); }
  100% { opacity: 0; transform: scale(0.6); }
}

/* ==================== 骰子区域 ==================== */
.dice-display {
  width: 120px;
  height: 120px;
  margin: 0 auto 22px;
  border-radius: 24px;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.06);
  transition: transform 0.1s;
}

.dice-display.rolling {
  animation: diceShake 0.08s infinite;
}

.dice-num {
  font-size: 52px;
  font-weight: 800;
  color: #1d1d1f;
  font-variant-numeric: tabular-nums;
}

.dice-placeholder {
  font-size: 48px;
  opacity: 0.3;
}

@keyframes diceShake {
  0%, 100% { transform: rotate(0deg);  }
  25%      { transform: rotate(-8deg); }
  75%      { transform: rotate(8deg);  }
}

.dice-controls {
  display: flex;
  gap: 10px;
}

.dice-btn {
  flex: 1;
  padding: 12px 0;
  border: none;
  border-radius: 14px;
  cursor: pointer;
  font-size: 15px;
  font-weight: 600;
  color: #333;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.05);
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.dice-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.1);
}

.dice-btn:active {
  transform: scale(0.95);
}
</style>
