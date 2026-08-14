import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import AppIcon from './components/AppIcon.vue'
import SvgIcon from './components/SvgIcon.vue'

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(router)
app.use(ElementPlus)
app.component('AppIcon', AppIcon)
app.component('SvgIcon', SvgIcon)
app.mount('#app')

// 监听 Electron 主进程的 open-about 事件，跳转到关于页面
if (window.electronAPI && (window.electronAPI as any).onOpenAbout) {
  (window.electronAPI as any).onOpenAbout(() => {
    router.push('/about');
  });
}

// 监听悬浮窗跳转指令，跳转到指定路由
if (window.electronAPI && (window.electronAPI as any).onFloatingGoto) {
  (window.electronAPI as any).onFloatingGoto((route: string) => {
    router.push(route || '/');
  });
}
