<template>
  <TwoPage title="计算器">
    <div class="calc-tool">
      <!-- 显示屏 -->
      <div class="display-card">
        <div class="expression">{{ expression || '0' }}</div>
        <div class="result">{{ result || '&nbsp;' }}</div>
      </div>

      <!-- 按键区 -->
      <div class="key-grid">
        <button class="key func" @click="clear">C</button>
        <button class="key func" @click="input('(')">(</button>
        <button class="key func" @click="input(')')">)</button>
        <button class="key operator" @click="input('/')">÷</button>

        <button class="key func" @click="input('sin(')">sin</button>
        <button class="key func" @click="input('cos(')">cos</button>
        <button class="key func" @click="input('sqrt(')">√</button>
        <button class="key operator" @click="input('*')">×</button>

        <button class="key num" @click="input('7')">7</button>
        <button class="key num" @click="input('8')">8</button>
        <button class="key num" @click="input('9')">9</button>
        <button class="key operator" @click="input('-')">−</button>

        <button class="key num" @click="input('4')">4</button>
        <button class="key num" @click="input('5')">5</button>
        <button class="key num" @click="input('6')">6</button>
        <button class="key operator" @click="input('+')">+</button>

        <button class="key num" @click="input('1')">1</button>
        <button class="key num" @click="input('2')">2</button>
        <button class="key num" @click="input('3')">3</button>
        <button class="key func" @click="backspace">⌫</button>

        <button class="key num wide" @click="input('0')">0</button>
        <button class="key num" @click="input('.')">.</button>
        <button class="key func" @click="input('%')">%</button>
        <button class="key equal" @click="calculate">=</button>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'

const expression = ref('')
const result = ref('')

const input = (char: string) => {
  expression.value += char
  tryPreview()
}

const clear = () => { expression.value = ''; result.value = '' }

const backspace = () => {
  expression.value = expression.value.slice(0, -1)
  tryPreview()
}

const tryPreview = () => {
  try {
    const val = evaluate(expression.value)
    if (val !== undefined && !isNaN(val) && isFinite(val)) {
      result.value = String(Math.round(val * 1e10) / 1e10)
    } else {
      result.value = ''
    }
  } catch { result.value = '' }
}

const calculate = () => {
  try {
    const val = evaluate(expression.value)
    if (val !== undefined && !isNaN(val) && isFinite(val)) {
      result.value = String(Math.round(val * 1e10) / 1e10)
      expression.value = result.value
    }
  } catch { result.value = '错误' }
}

const evaluate = (expr: string): number => {
  let safe = expr
    .replace(/sin\(/g, 'Math.sin(').replace(/cos\(/g, 'Math.cos(')
    .replace(/tan\(/g, 'Math.tan(').replace(/sqrt\(/g, 'Math.sqrt(')
    .replace(/log\(/g, 'Math.log(').replace(/abs\(/g, 'Math.abs(')
    .replace(/pow\(/g, 'Math.pow(').replace(/PI/g, 'Math.PI')
    .replace(/E/g, 'Math.E').replace(/\^/g, '**')
  if (/[^0-9+\-().%\s,Math.sincotaglqrwpeE]/.test(safe.replace(/Math\.\w+/g, ''))) throw new Error('Invalid expression')
  return new Function(`return (${safe})`)()
}
</script>

<style scoped>
.calc-tool {
  padding: 8px 10px; display: flex; flex-direction: column; gap: 10px;
  max-width: 100%;
}

/* ===== 液态玻璃显示屏 ===== */
.display-card {
  background: rgba(30, 30, 46, 0.85);
  border-radius: 18px;
  padding: 14px 18px;
  text-align: right;
  min-height: 70px;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  box-shadow:
    0 8px 32px rgba(0, 0, 0, 0.18),
    inset 0 1px 0 rgba(255, 255, 255, 0.06);
  border: 0.5px solid rgba(255, 255, 255, 0.08);
}
.expression {
  font-size: 14px; color: rgba(255, 255, 255, 0.4); word-break: break-all;
  min-height: 18px; font-family: 'SF Mono', Menlo, Consolas, monospace;
}
.result {
  font-size: 30px; color: #00ffc3; font-weight: 700; word-break: break-all;
  font-family: 'SF Mono', Menlo, Consolas, monospace;
  text-shadow: 0 0 20px rgba(0, 255, 195, 0.25);
}

/* ===== 液态玻璃按键网格 ===== */
.key-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 8px;
}
.key {
  height: 44px;
  border: none;
  border-radius: 13px;
  font-size: 16px;
  cursor: pointer;
  transition: transform 0.12s, box-shadow 0.12s, background-color 0.15s;
  display: flex; align-items: center; justify-content: center;
  font-weight: 500;
}
.key:active { transform: scale(0.94); }

/* 数字键 — 玻璃白 */
.key.num {
  background: rgba(255, 255, 255, 0.6);
  color: #1c1c1e;
  font-weight: 600;
  box-shadow:
    0 2px 8px rgba(0, 0, 0, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.85),
    inset 0 -0.5px 0 rgba(0, 0, 0, 0.04);
  border: 0.5px solid rgba(255, 255, 255, 0.7);
}
.key.num:hover {
  background: rgba(255, 255, 255, 0.82);
  box-shadow:
    0 4px 14px rgba(0, 0, 0, 0.09),
    inset 0 1px 0 rgba(255, 255, 255, 0.9),
    inset 0 -0.5px 0 rgba(0, 0, 0, 0.04);
}

/* 运算符 — 蓝调玻璃 */
.key.operator {
  background: rgba(0, 122, 255, 0.1);
  color: #007AFF;
  font-size: 19px;
  font-weight: 700;
  border: 0.5px solid rgba(0, 122, 255, 0.15);
  box-shadow:
    0 2px 8px rgba(0, 122, 255, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.5);
}
.key.operator:hover {
  background: rgba(0, 122, 255, 0.18);
  box-shadow: 0 4px 14px rgba(0, 122, 255, 0.14), inset 0 1px 0 rgba(255, 255, 255, 0.55);
}

/* 功能键 — 紫调玻璃 */
.key.func {
  background: rgba(142, 68, 255, 0.07);
  color: #8E44AD;
  font-size: 14px;
  font-weight: 600;
  border: 0.5px solid rgba(142, 68, 255, 0.12);
  box-shadow:
    0 2px 8px rgba(142, 68, 255, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.5);
}
.key.func:hover {
  background: rgba(142, 68, 255, 0.14);
  box-shadow: 0 4px 14px rgba(142, 68, 255, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.55);
}

/* 等号键 — 绿渐变 */
.key.equal {
  background: linear-gradient(135deg, rgba(0, 200, 140, 0.85), rgba(0, 206, 201, 0.85));
  color: #fff;
  font-size: 22px;
  font-weight: 700;
  border: 0.5px solid rgba(0, 200, 140, 0.3);
  box-shadow:
    0 4px 16px rgba(0, 184, 148, 0.25),
    inset 0 1px 0 rgba(255, 255, 255, 0.2);
}
.key.equal:hover {
  box-shadow:
    0 6px 24px rgba(0, 184, 148, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.25);
  transform: scale(1.02);
}

/* 宽按键（0） */
.key.wide { grid-column: span 2; }
</style>
