<template>
  <TwoPage title="颜色渐变器">
    <div class="tool-container">
      <div class="gradient-preview" :style="{ background: gradientCSS }"></div>

      <div class="color-pickers">
        <div class="color-item" v-for="(_, idx) in colors" :key="idx">
          <input type="color" v-model="colors[idx]" @input="updateGradient" />
          <span class="color-hex">{{ colors[idx] }}</span>
          <button v-if="colors.length > 2" class="btn-remove" @click="removeColor(idx)">×</button>
        </div>
        <button class="btn-add-color" @click="addColor" :disabled="colors.length >= 6">+ 添加颜色</button>
      </div>

      <div class="gradient-type">
        <button :class="{ active: gradType === 'linear' }" @click="gradType = 'linear'; updateGradient()">线性</button>
        <button :class="{ active: gradType === 'radial' }" @click="gradType = 'radial'; updateGradient()">径向</button>
        <button :class="{ active: gradType === 'conic' }" @click="gradType = 'conic'; updateGradient()">锥形</button>
      </div>

      <div class="angle-control" v-if="gradType === 'linear'">
        <label>角度</label>
        <input type="range" v-model.number="angle" min="0" max="360" @input="updateGradient" />
        <span>{{ angle }}°</span>
      </div>

      <div class="css-output">
        <div class="output-header">CSS 代码</div>
        <pre class="css-code" @click="copyCSS">{{ gradientCSSFull }}</pre>
        <span v-if="showCopied" class="copied-tip">已复制 ✓</span>
      </div>

      <div class="swatches">
        <div class="swatch-title">预设渐变</div>
        <div class="swatch-grid">
          <div v-for="preset in presets" :key="preset.name" class="swatch-item"
               :style="{ background: preset.css }" :title="preset.name"
               @click="applyPreset(preset)"></div>
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import TwoPage from '../../../../components/twoPage/index.vue'

const colors = ref(['#ff6b6b', '#feca57', '#48dbfb'])
const gradType = ref<'linear' | 'radial' | 'conic'>('linear')
const angle = ref(90)
const showCopied = ref(false)

const gradientCSS = computed(() => {
  const stops = colors.value.join(', ')
  switch (gradType.value) {
    case 'linear': return `linear-gradient(${angle.value}deg, ${stops})`
    case 'radial': return `radial-gradient(circle, ${stops})`
    case 'conic': return `conic-gradient(from ${angle.value}deg, ${stops})`
  }
})

const gradientCSSFull = computed(() => `background: ${gradientCSS.value};`)

const presets = [
  { name: '日落', css: 'linear-gradient(135deg, #ff6b6b, #feca57)', colors: ['#ff6b6b', '#feca57'] },
  { name: '海洋', css: 'linear-gradient(135deg, #2193b0, #6dd5ed)', colors: ['#2193b0', '#6dd5ed'] },
  { name: '森林', css: 'linear-gradient(135deg, #11998e, #38ef7d)', colors: ['#11998e', '#38ef7d'] },
  { name: '紫霞', css: 'linear-gradient(135deg, #8e2de2, #4a00e0)', colors: ['#8e2de2', '#4a00e0'] },
  { name: '极光', css: 'linear-gradient(135deg, #00c6ff, #0072ff)', colors: ['#00c6ff', '#0072ff'] },
  { name: '蜜桃', css: 'linear-gradient(135deg, #f093fb, #f5576c)', colors: ['#f093fb', '#f5576c'] },
  { name: '薄荷', css: 'linear-gradient(135deg, #43e97b, #38f9d7)', colors: ['#43e97b', '#38f9d7'] },
  { name: '午夜', css: 'linear-gradient(135deg, #0f0c29, #302b63, #24243e)', colors: ['#0f0c29', '#302b63', '#24243e'] },
]

const addColor = () => {
  if (colors.value.length < 6) colors.value.push('#a29bfe')
}

const removeColor = (idx: number) => {
  if (colors.value.length > 2) colors.value.splice(idx, 1)
}

const updateGradient = () => { /* computed handles it */ }

const applyPreset = (preset: { colors: string[] }) => {
  gradType.value = 'linear'
  colors.value = [...preset.colors]
}

const copyCSS = async () => {
  try {
    await navigator.clipboard.writeText(gradientCSSFull.value)
    showCopied.value = true
    setTimeout(() => { showCopied.value = false }, 1500)
  } catch {}
}
</script>

<style scoped>
.tool-container { max-width: 480px; margin: 0 auto; padding: 20px 0; }
.gradient-preview { height: 140px; border-radius: 16px; margin-bottom: 20px; box-shadow: 0 4px 12px rgba(0,0,0,0.1); }
.color-pickers { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 16px; }
.color-item { display: flex; align-items: center; gap: 6px; padding: 6px 10px; background: #f8f9fa; border-radius: 10px; }
.color-item input[type="color"] { width: 32px; height: 32px; border: none; cursor: pointer; border-radius: 6px; }
.color-hex { font-family: 'Courier New', monospace; font-size: 12px; color: #636e72; }
.btn-remove { background: none; border: none; color: #e74c3c; font-size: 16px; cursor: pointer; }
.btn-add-color { padding: 8px 16px; border: 2px dashed #dfe6e9; border-radius: 10px; background: transparent; color: #636e72; font-size: 13px; cursor: pointer; }
.btn-add-color:hover { border-color: #6c5ce7; color: #6c5ce7; }
.btn-add-color:disabled { opacity: 0.4; }
.gradient-type { display: flex; gap: 8px; margin-bottom: 14px; background: #f1f3f5; border-radius: 10px; padding: 4px; }
.gradient-type button {
  flex: 1; padding: 8px 0; border: none; border-radius: 8px; background: transparent; color: #636e72; font-size: 13px; cursor: pointer; transition: all 0.2s;
}
.gradient-type button.active { background: #fff; color: #2d3436; font-weight: 600; box-shadow: 0 2px 6px rgba(0,0,0,0.08); }
.angle-control { display: flex; align-items: center; gap: 10px; margin-bottom: 16px; padding: 8px 14px; background: #f8f9fa; border-radius: 10px; }
.angle-control label { font-size: 14px; color: #636e72; }
.angle-control input[type="range"] { flex: 1; accent-color: #6c5ce7; }
.angle-control span { font-size: 13px; color: #636e72; min-width: 36px; }
.css-output { position: relative; margin-bottom: 20px; }
.output-header { font-size: 13px; color: #b2bec3; margin-bottom: 6px; }
.css-code {
  padding: 14px; background: #1e1e2e; color: #00ff88; border-radius: 12px; font-size: 13px;
  cursor: pointer; overflow-x: auto; margin: 0; font-family: 'Courier New', monospace;
}
.copied-tip { position: absolute; top: 4px; right: 12px; font-size: 12px; color: #00b894; font-weight: 500; }
.swatch-title { font-size: 13px; color: #b2bec3; margin-bottom: 10px; }
.swatch-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
.swatch-item { height: 50px; border-radius: 10px; cursor: pointer; transition: transform 0.15s; box-shadow: 0 2px 6px rgba(0,0,0,0.1); }
.swatch-item:hover { transform: scale(1.08); }
</style>
