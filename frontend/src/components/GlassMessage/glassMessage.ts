import { createApp, h } from 'vue'
import GlassMessage from './index.vue'

export default {
  info(msg: string, duration = 3000) {
    showMessage(msg, 'info', duration)
  },
  success(msg: string, duration = 3000) {
    showMessage(msg, 'success', duration)
  },
  warning(msg: string, duration = 3000) {
    showMessage(msg, 'warning', duration)
  },
  error(msg: string, duration = 3000) {
    showMessage(msg, 'error', duration)
  }
}

function showMessage(message: string, type: 'info' | 'success' | 'warning' | 'error', duration: number) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  
  const app = createApp({
    render() {
      return h(GlassMessage, { 
        message, 
        type, 
        duration,
        onClose: () => {
          // 组件关闭后清理DOM
          setTimeout(() => {
            if (container.parentNode) {
              container.parentNode.removeChild(container)
            }
          }, 300) // 等待动画完成
        }
      })
    }
  })
  
  app.mount(container)
}
