<template>
  <button class="button ios-glass" @click="props.onMyClick">
    <span class="text">{{ props.btnName }}</span>

    <!-- iOS 高光层 -->
    <span class="ios-shine"></span>

    <!-- 能量光效 -->
    <div class="hoverEffect">
      <div></div>
    </div>
  </button>
</template>

<script lang="ts" setup>
const props = withDefaults(
  defineProps<{
    btnName: string
    onMyClick?: () => void
  }>(),
  {}
)
</script>

<style scoped>
/* ================= 按钮主体 ================= */
.button {
  margin-left: 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 16px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  position: relative;
  overflow: hidden;
  border-radius: 10rem;
  cursor: pointer;
  font-weight: 600;
  z-index: 0;

  /* Vision Pro / iOS 玻璃感 */
  background: rgba(255, 255, 255, 0.18);
  backdrop-filter: blur(12px) saturate(1.5);
  -webkit-backdrop-filter: blur(12px) saturate(1.5);

  color: #222;

  transition: transform 0.15s ease, box-shadow 0.2s ease;
  box-shadow:
    inset 0 0.1em 0.1em rgba(255, 255, 255, 0.4),
    inset 0 -0.1em 0.1em rgba(0, 0, 0, 0.05),
    0 4px 10px rgba(0, 0, 0, 0.12);
}

.button:active {
  transform: scale(0.96);
  box-shadow:
    inset 0 0.1em 0.1em rgba(255, 255, 255, 0.4),
    inset 0 -0.1em 0.1em rgba(0, 0, 0, 0.05),
    0 2px 4px rgba(0, 0, 0, 0.08);
}

/* ================= 文本层 ================= */
.text {
  position: relative;
  z-index: 3;
  font-size: 0.95em;
  letter-spacing: -0.02em;
}

/* ================= iOS 高光 ================= */
.ios-shine {
  position: absolute;
  top: 0;
  left: -110%;
  width: 120%;
  height: 100%;
  z-index: 2;
  pointer-events: none;
  background: linear-gradient(
    120deg,
    transparent 0%,
    rgba(255, 255, 255, 0.55) 50%,
    transparent 100%
  );
  opacity: 0.7;
  transition: all 0.25s ease;
}

.button:hover .ios-shine {
  animation: ios-shine-move 0.7s ease forwards;
}

@keyframes ios-shine-move {
  from { left: -110%; }
  to { left: 110%; }
}

/* ================= 能量核光效 ================= */
.hoverEffect {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1;
  pointer-events: none;
}

.hoverEffect div {
  background: linear-gradient(
    90deg,
    rgba(222, 0, 75, 0.8) 0%,
    rgba(191, 70, 255, 0.8) 49%,
    rgba(0, 212, 255, 0.8) 100%
  );
  border-radius: 50%;
  width: 6rem;
  height: 6rem;
  filter: blur(18px);
  animation: effect infinite 3s linear;
  opacity: 0.35;
  transition: all 0.4s ease;
}

.button:hover .hoverEffect div {
  width: 5rem;
  height: 5rem;
  opacity: 0.55;
}

@keyframes effect {
  0% { transform: rotate(0deg); }
  100% { transform: rotate(360deg); }
}
</style>
