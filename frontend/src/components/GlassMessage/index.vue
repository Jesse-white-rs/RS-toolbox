<template>
  <transition name="glass-fade" appear>
    <div
      v-if="visible"
      :class="['glass-message', type]"
      @mouseenter="pauseTimer"
      @mouseleave="resumeTimer"
    >
      <div class="icon">
        <slot name="icon">
          <svg v-if="type === 'info'" viewBox="0 0 24 24" width="20" height="20">
            <circle cx="12" cy="12" r="10" stroke="#5a8fff" stroke-width="2" fill="none"/>
            <line x1="12" y1="8" x2="12" y2="12" stroke="#5a8fff" stroke-width="2"/>
            <circle cx="12" cy="16" r="1" fill="#5a8fff"/>
          </svg>
          <svg v-if="type === 'success'" viewBox="0 0 24 24" width="20" height="20">
            <polyline points="4 12 10 18 20 6" stroke="#4cd964" stroke-width="2" fill="none"/>
          </svg>
          <svg v-if="type === 'warning'" viewBox="0 0 24 24" width="20" height="20">
            <polygon points="12,2 22,20 2,20" stroke="#ffcc00" stroke-width="2" fill="none"/>
            <line x1="12" y1="8" x2="12" y2="14" stroke="#ffcc00" stroke-width="2"/>
            <circle cx="12" cy="17" r="1" fill="#ffcc00"/>
          </svg>
          <svg v-if="type === 'error'" viewBox="0 0 24 24" width="20" height="20">
            <line x1="6" y1="6" x2="18" y2="18" stroke="#ff4d4f" stroke-width="2"/>
            <line x1="6" y1="18" x2="18" y2="6" stroke="#ff4d4f" stroke-width="2"/>
          </svg>
        </slot>
      </div>
      <div class="message-content">{{ message }}</div>
      <span class="shine"></span>
    </div>
  </transition>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'

interface Props {
  message: string
  type?: 'info' | 'success' | 'warning' | 'error'
  duration?: number
  onClose?: () => void
}



const props = withDefaults(defineProps<Props>(), {
  type: 'info',
  duration: 3000
})

const visible = ref(true)
let timer: ReturnType<typeof setTimeout>



const pauseTimer = () => clearTimeout(timer)
const resumeTimer = () => {
  timer = setTimeout(() => visible.value = false, props.duration)
}

onMounted(() => {
  timer = setTimeout(() => visible.value = false, props.duration)
})
</script>

<style scoped>
.glass-message {
  position: fixed;
  top: 20px;
  left: 55%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  min-width: 280px;
  max-width: 90%;
  padding: 12px 16px;
  border-radius: 16px;
  backdrop-filter: blur(14px) saturate(180%);
  -webkit-backdrop-filter: blur(14px) saturate(180%);
  background: rgba(255, 255, 255, 0.22);
  box-shadow: 0 12px 24px rgba(0,0,0,0.18), inset 0 1px 1px rgba(255,255,255,0.25);
  color: #fff;
  font-weight: 500;
  font-size: 14px;
  pointer-events: auto;
  overflow: hidden;
  z-index: 9999;
  transition: transform 0.3s cubic-bezier(0.25, 1, 0.5, 1), box-shadow 0.3s ease;
    /* 关键：禁用默认选中 */
  -webkit-user-select: none;
  -moz-user-select: none;
  -ms-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}

.glass-message:hover {
  transform: translateX(-50%) translateY(-2px) scale(1.02);
  box-shadow: 0 16px 28px rgba(0,0,0,0.2), inset 0 1px 1px rgba(255,255,255,0.25);
}

.glass-message .icon {
  margin-right: 12px;
  display: flex;
  align-items: center;
}

.glass-message .message-content {
  flex: 1;
}


.glass-message .shine {
  position: absolute;
  top: 0;
  left: -120%;
  width: 120%;
  height: 100%;
  background: linear-gradient(120deg, transparent 0%, rgba(255,255,255,0.35) 50%, transparent 100%);
  opacity: 0.6;
  pointer-events: none;
}

.glass-message:hover .shine {
  animation: shine-move 1s ease forwards;
}

@keyframes shine-move {
  0% { left: -120%; }
  100% { left: 120%; }
}

/* iOS/Vision Pro 弹性动画 */
.glass-fade-enter-active,
.glass-fade-leave-active {
  transition: all 0.4s cubic-bezier(0.25, 1.25, 0.5, 1);
}

.glass-fade-enter-from {
  opacity: 0;
  transform: translateX(-50%) translateY(-20px) scale(0.95);
}

.glass-fade-enter-to {
  opacity: 1;
  transform: translateX(-50%) translateY(0) scale(1);
}

.glass-fade-leave-from {
  opacity: 1;
  transform: translateX(-50%) translateY(0) scale(1);
}

.glass-fade-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-20px) scale(0.95);
}

/* 类型颜色 */
.glass-message.info { color: #5a8fff; }
.glass-message.success { color: #4cd964; }
.glass-message.warning { color: #ffcc00; }
.glass-message.error { color: #ff4d4f; }

</style>
