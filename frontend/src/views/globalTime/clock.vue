<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';

const props = defineProps<{
  city: string
  offset: number // 时区偏移（小时）
}>();

const hourDeg = ref(0);
const minuteDeg = ref(0);
const secondDeg = ref(0);
const isNightMode = ref(false);

let timer: number;

/** 检查是否是夜间（18:00 - 06:00） */
const checkNightMode = (localTime: Date) => {
  const hours = localTime.getHours();
  return hours >= 18 || hours < 6;
};

/** 根据时区计算时间 */
const updateTime = () => {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  const local = new Date(utc + props.offset * 3600000);

  const h = local.getHours() % 12;
  const m = local.getMinutes();
  const s = local.getSeconds();

  secondDeg.value = s * 6;
  minuteDeg.value = m * 6 + s * 0.1;
  hourDeg.value = h * 30 + m * 0.5;
  
  // 更新夜间模式状态
  isNightMode.value = checkNightMode(local);
};

onMounted(() => {
  updateTime();
  timer = window.setInterval(updateTime, 1000);
});

onUnmounted(() => {
  clearInterval(timer);
});
</script>

<style scoped>
.clock-wrapper {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

/* 城市名 */
.city-name {
  font-size: 14px;
  font-weight: 600;
  color: #8a94a6;
  letter-spacing: 1px;
  transition: color 0.3s ease;
}

/* 夜间模式城市名 */
.night-mode .city-name {
  color: #a0aec0;
}

/* 表盘 */
.clock-face {
  width: 200px;
  height: 200px;
  border-radius: 50%;
  background: #e0e5ec;
  position: relative;
  box-shadow:
    10px 10px 20px #a3b1c6,
    -10px -10px 20px #ffffff;
  transition: all 0.3s ease;
}

.clock-face::before {
  content: "";
  position: absolute;
  inset: 10px;
  border-radius: 50%;
  box-shadow:
    inset 6px 6px 12px #a3b1c6,
    inset -6px -6px 12px #ffffff;
  transition: all 0.3s ease;
}

/* 夜间模式表盘 */
.night-mode .clock-face {
  background: #2d3748;
  box-shadow:
    10px 10px 20px #1a202c,
    
}

.night-mode .clock-face::before {
  box-shadow:
    inset 6px 6px 12px #1a202c,
    inset -6px -6px 12px #4a5568;
}

/* 刻度 */
.marker {
  position: absolute;
  width: 100%;
  height: 100%;
}

.marker-dot {
  position: absolute;
  top: 10px;
  left: 50%;
  transform: translateX(-50%);
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #e0e5ec;
  box-shadow:
    inset 1px 1px 2px #a3b1c6,
    inset -1px -1px 2px #ffffff;
  transition: all 0.3s ease;
}

.marker-dot.big {
  width: 7px;
  height: 7px;
}

/* 夜间模式刻度 */
.night-mode .marker-dot {
  background: #4a5568;
  box-shadow:
    inset 1px 1px 2px #1a202c,
    inset -1px -1px 2px #718096;
}

.night-mode .marker-dot.big {
  background: #5a6678;
}

/* 数字 */
.number {
  position: absolute;
  width: 100%;
  height: 100%;
  text-align: center;
}

.number span {
  display: inline-block;
  margin-top: 20px;
  font-size: 16px;
  font-weight: 600;
  color: #b0b8c9;
  text-shadow:
    1px 1px 1px #ffffff,
    -1px -1px 1px #a3b1c6;
  transition: all 0.3s ease;
}

/* 夜间模式数字 */
.night-mode .number span {
  color: #a0aec0;
  text-shadow:
    1px 1px 1px #2d3748,
    -1px -1px 1px #4a5568;
}

/* 指针通用 */
.hand {
  position: absolute;
  bottom: 50%;
  left: 50%;
  transform-origin: bottom center;
  border-radius: 8px;
  transition: all 0.3s ease;
}

/* 时针 */
.hour {
  width: 6px;
  height: 40px;
  background: #4a5463;
  z-index: 5;
}

/* 分针 */
.minute {
  width: 4px;
  height: 60px;
  background: #7a8a9e;
  z-index: 6;
}

/* 秒针 */
.second {
  width: 2px;
  height: 72px;
  background: #e65e5e;
  z-index: 7;
}

/* 夜间模式指针 */
.night-mode .hour {
  background: #cbd5e0;
}

.night-mode .minute {
  background: #a0aec0;
}

.night-mode .second {
  background: #fc8181;
}

/* 中心轴 */
.center-pin {
  position: absolute;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #e0e5ec;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  box-shadow:
    inset 2px 2px 4px #a3b1c6,
    inset -2px -2px 4px #ffffff;
  transition: all 0.3s ease;
}

/* 夜间模式中心轴 */
.night-mode .center-pin {
  background: #4a5568;
  box-shadow:
    inset 2px 2px 4px #1a202c,
    inset -2px -2px 4px #718096;
}
</style>


<template>
  <div class="clock-wrapper" :class="{ 'night-mode': isNightMode }">
    <div class="city-name">{{ city }}</div>

    <div class="clock-face">
      <!-- 刻度 -->
      <div
        v-for="i in 12"
        :key="i"
        class="marker"
        :style="{ transform: `rotate(${i * 30}deg)` }"
      >
        <div class="marker-dot" :class="{ big: i % 3 === 0 }"></div>
      </div>

      <!-- 数字 -->
      <div
        v-for="i in 12"
        :key="'n' + i"
        class="number"
        :style="{ transform: `rotate(${i * 30}deg)` }"
      >
        <span :style="{ transform: `rotate(-${i * 30}deg)` }">{{ i }}</span>
      </div>

      <!-- 指针 -->
      <div
        class="hand hour"
        :style="{ transform: `translateX(-50%) rotate(${hourDeg}deg)` }"
      />
      <div
        class="hand minute"
        :style="{ transform: `translateX(-50%) rotate(${minuteDeg}deg)` }"
      />
      <div
        class="hand second"
        :style="{ transform: `translateX(-50%) rotate(${secondDeg}deg)` }"
      />

      <div class="center-pin" />
    </div>
  </div>
</template>

