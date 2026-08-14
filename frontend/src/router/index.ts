import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'
import { useUserStore } from '../stores/user-store'
import { MessagePlugin } from 'tdesign-vue-next';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'Layout',
    component: () => import('../views/index.vue'),
    children: [
      {
        path: 'rtool',
        name: 'RTool',
        component: () => import('../views/tools/rtool/index.vue'),
        meta: { title: '运维小工具' }
      },

      {
        path: 'apps',
        name: 'Apps',
        component: () => import('../views/apps/index.vue'),
        meta: { title: '系统应用' }
      },

      {
        path: 'about',
        name: 'about',
        component: () => import('../views/about/index.vue'),
        meta: { title: '关于' }
      },
      {
        path: 'pet',
        name: 'Pet',
        component: () => import('../views/pet/index.vue'),
        meta: { title: '桌宠设置' }
      },
      {
        path: 'screenshot',
        name: 'screenshot',
        component: () => import('../views/tools/rtool/components/ScreenshotTool.vue'),
        meta: { title: '截屏工具' }
      },
      {
        path:'hide-panel/countdown',
        name:'hide-panel-countdown',
        component: () => import('../views/tools/rtool/components/CountdownTimer.vue'),
        meta: { title: '倒计时器' }
      },
      {
        path:'hide-panel/decision',
        name:'hide-panel-decision',
        component: () => import('../views/tools/rtool/components/DecisionHelper.vue'),
        meta: { title: '随机决策助手' }
      },

      {
        path:'hide-panel/color',
        name:'hide-panel-color',
        component: () => import('../views/tools/rtool/components/ColorGradient.vue'),
        meta: { title: '颜色渐变器' }
      },
      {
        path:'hide-panel/pomodoro',
        name:'hide-panel-pomodoro',
        component: () => import('../views/tools/rtool/components/PomodoroTimer.vue'),
        meta: { title: '番茄钟' }
      },
      {
        path:'hide-panel/markdown',
        name:'hide-panel-markdown',
        component: () => import('../views/tools/rtool/components/MarkdownEditor.vue'),
        meta: { title: 'Markdown编辑器' }
      },
      {
        path:'hide-panel/json',
        name:'hide-panel-json',
        component: () => import('../views/tools/rtool/components/JSONFormatter.vue'),
        meta: { title: 'JSON格式化器' }
      },
      {
        path:'hide-panel/api-tester',
        name:'hide-panel-api-tester',
        component: () => import('../views/tools/rtool/components/ApiTester.vue'),
        meta: { title: 'API请求工具' }
      },
      {
        path:'hide-panel/calculator',
        name:'hide-panel-calculator',
        component: () => import('../views/tools/rtool/components/Calculator.vue'),
        meta: { title: '计算器' }
      },
      {
        path:'hide-panel/exchange-rate',
        name:'hide-panel-exchange-rate',
        component: () => import('../views/tools/rtool/components/ExchangeRateCalculator.vue'),
        meta: { title: '汇率计算器' }
      },
      {
        path:'hide-panel/base64',
        name:'hide-panel-base64',
        component: () => import('../views/tools/rtool/components/Base64Tool.vue'),
        meta: { title: 'Base64编解码' }
      },
      {
        path:'hide-panel/tts',
        name:'hide-panel-tts',
        component: () => import('../views/tools/rtool/components/TextToSpeech.vue'),
        meta: { title: '文字转语音' }
      },
      {
        path:'hide-panel/url-encode',
        name:'hide-panel-url-encode',
        component: () => import('../views/tools/rtool/components/URLEncoder.vue'),
        meta: { title: 'URL编解码' }
      },
      {
        path:'hide-panel/uuid',
        name:'hide-panel-uuid',
        component: () => import('../views/tools/rtool/components/UUIDGenerator.vue'),
        meta: { title: 'UUID生成器' }
      },
      {
        path:'hide-panel/hash',
        name:'hide-panel-hash',
        component: () => import('../views/tools/rtool/components/HashCalculator.vue'),
        meta: { title: '哈希计算器' }
      },
      {
        path:'hide-panel/uninstall',
        name:'hide-panel-uninstall',
        component: () => import('../views/tools/rtool/components/Uninstaller.vue'),
        meta: { title: '软件卸载' }
      },
      {
        path:'hide-panel/stopwatch',
        name:'hide-panel-stopwatch',
        component: () => import('../views/tools/rtool/components/Stopwatch.vue'),
        meta: { title: '秒表' }
      },


      {
        path:'hide-panel/sql-format',
        name:'hide-panel-sql-format',
        component: () => import('../views/tools/rtool/components/SQLFormatter.vue'),
        meta: { title: 'SQL格式化器' }
      },
      {
        path:'hide-panel/image-compress',
        name:'hide-panel-image-compress',
        component: () => import('../views/tools/rtool/components/ImageCompressor.vue'),
        meta: { title: '图片压缩器' }
      },
      {
        path:'hide-panel/text-stats',
        name:'hide-panel-text-stats',
        component: () => import('../views/tools/rtool/components/TextStats.vue'),
        meta: { title: '文本统计' }
      },
      {
        path:'hide-panel/unicode',
        name:'hide-panel-unicode',
        component: () => import('../views/tools/rtool/components/UnicodeTool.vue'),
        meta: { title: 'Unicode转换器' }
      },
      {
        path:'hide-panel/random',
        name:'hide-panel-random',
        component: () => import('../views/tools/rtool/components/RandomGenerator.vue'),
        meta: { title: '随机数生成器' }
      },
      {
        path:'hide-panel/ip-lookup',
        name:'hide-panel-ip-lookup',
        component: () => import('../views/tools/rtool/components/IPLookup.vue'),
        meta: { title: 'IP查询' }
      },
      {
        path:'hide-panel/ping',
        name:'hide-panel-ping',
        component: () => import('../views/tools/rtool/components/PingTool.vue'),
        meta: { title: 'Ping诊断' }
      },
      {
        path:'hide-panel/traceroute',
        name:'hide-panel-traceroute',
        component: () => import('../views/tools/rtool/components/TracerouteTool.vue'),
        meta: { title: '路由追踪' }
      },
      {
        path:'hide-panel/lan-scanner',
        name:'hide-panel-lan-scanner',
        component: () => import('../views/tools/rtool/components/LANScanner.vue'),
        meta: { title: '局域网扫描' }
      },
      {
        path:'hide-panel/speed-test',
        name:'hide-panel-speed-test',
        component: () => import('../views/tools/rtool/components/SpeedTest.vue'),
        meta: { title: '网络测速' }
      },
      {
        path:'hide-panel/company-names',
        name:'hide-panel-company-names',
        component: () => import('../views/tools/rtool/components/CompanyNames.vue'),
        meta: { title: '快捷复制器' }
      },
      {
        path:'hide-panel/food',
        name:'hide-panel-food',
        component: () => import('../views/tools/rtool/components/FoodPicker.vue'),
        meta: { title: '今天吃什么' }
      },
      {
        path:'global-time',
        name:'global-time',
        component: () => import('../views/globalTime/index.vue'),
        meta: { title: '全球时间' }
      },
      {
        path: 'image-convert',
        name: 'image-convert',
        component: () => import('../views/tools/rtool/components/imageConvert.vue'),
        meta: { title: '图片格式转换' }
      },
      {
        path: 'pic-download',
        name: 'pic-download',
        component: () => import('../views/tools/rtool/components/picDownload.vue'),
        meta: { title: '批量下载链接图片' }
      },
      {
        path: 'excel-compress',
        name: 'excel-compress',
        component: () => import('../views/tools/rtool/components/excelCompress.vue'),
        meta: { title: 'Excel压缩工具' }
      },
      {
        path: 'pdf-compress',
        name: 'pdf-compress',
        component: () => import('../views/tools/rtool/components/pdfCompress.vue'),
        meta: { title: 'PDF压缩工具' }
      },
      {
        path: 'translate',
        name: 'translate',
        component: () => import('../views/tools/rtool/components/translatePage.vue'),
        meta: { title: '多国语言互译' }
      },

      {
        path: 'tarot',
        name: 'tarot',
        component: () => import('../views/tools/rtool/components/tarotPage.vue'),
        meta: { title: '塔罗牌占卜' }
      },
      {
        path: 'memo',
        name: 'memo',
        component: () => import('../views/tools/rtool/components/memoPage.vue'),
        meta: { title: '备忘录' }
      },
      {
        path: 'file-explorer',
        name: 'file-explorer',
        component: () => import('../views/tools/rtool/components/fileExplorerPage.vue'),
        meta: { title: '文件批量重命名' }
      },
      {
        path: 'image-to-pdf',
        name: 'image-to-pdf',
        component: () => import('../views/tools/rtool/components/imageToPdfPage.vue'),
        meta: { title: '图片批量转PDF' }
      },
      {
        path: 'pdf-to-image',
        name: 'pdf-to-image',
        component: () => import('../views/tools/rtool/components/pdfToImage.vue'),
        meta: { title: 'PDF转图片' }
      },
      {
        path: 'pdf-to-scan',
        name: 'pdf-to-scan',
        component: () => import('../views/tools/rtool/components/pdfToScan.vue'),
        meta: { title: 'PDF转扫描件' }
      },
      {
        path: 'ssh-client',
        name: 'ssh-client',
        component: () => import('../views/tools/rtool/components/sshClient.vue'),
        meta: { title: 'SSH终端' }
      },
      {
        path: 'nginx-config',
        name: 'nginx-config',
        component: () => import('../views/tools/rtool/components/NginxConfig.vue'),
        meta: { title: 'Nginx配置助手' }
      },
      {
        path: 'dockerfile-config',
        name: 'dockerfile-config',
        component: () => import('../views/tools/rtool/components/DockerfileConfig.vue'),
        meta: { title: 'Dockerfile配置助手' }
      },
      {
        path: 'image-compress',
        name: 'image-compress',
        component: () => import('../views/tools/rtool/components/imageCompress.vue'),
        meta: { title: '图片批量压缩' }
      },
      {
        path: 'file-unlock',
        name: 'file-unlock',
        component: () => import('../views/tools/rtool/components/unlockFilePage.vue'),
        meta: { title: '解除文件占用' }
      },
      {
        path: 'process-manager',
        name: 'process-manager',
        component: () => import('../views/tools/rtool/components/processManagerPage.vue'),
        meta: { title: '进程管理器' }
      },
      {
        path: 'printer-fix',
        name: 'printer-fix',
        component: () => import('../views/tools/rtool/components/PrinterFix.vue'),
        meta: { title: '打印机修复' }
      },
      {
        path: 'photo-editor',
        name: 'photo-editor',
        component: () => import('../views/tools/rtool/components/photoEditor.vue'),
        meta: { title: '图片编辑器' }
      },
      {
        path: 'clipboard',
        name: 'clipboard',
        component: () => import('../views/tools/rtool/components/clipboardTool.vue'),
        meta: { title: '剪切板管理' }
      },
      {
        path: 'mx-lookup',
        name: 'mx-lookup',
        component: () => import('../views/tools/rtool/components/mxLookup.vue'),
        meta: { title: '邮箱MX查询' }
      },
      {
        path: 'email-validity',
        name: 'email-validity',
        component: () => import('../views/tools/rtool/components/emailValidity.vue'),
        meta: { title: '邮箱有效性查询' }
      },
      {
        path: 'cmd-tool',
        name: 'cmd-tool',
        component: () => import('../views/tools/rtool/components/cmdTool.vue'),
        meta: { title: 'CMD命令执行' }
      },
      {
        path: 'eml-viewer',
        name: 'eml-viewer',
        component: () => import('../views/tools/rtool/components/emlViewer.vue'),
        meta: { title: 'EML邮件查看器' }
      },
      {
        path: 'weather',
        name: 'weather',
        component: () => import('../views/tools/rtool/components/weatherTool.vue'),
        meta: { title: '天气' }
      },
      {
        path: 'sql-client',
        name: 'sql-client',
        component: () => import('../views/tools/rtool/components/SqlClient.vue'),
        meta: { title: '数据库管理' }
      },
      {
        path: 'disk-usage',
        name: 'disk-usage',
        component: () => import('../views/tools/rtool/components/DiskUsage.vue'),
        meta: { title: '磁盘空间分析' }
      },

      {
        path: 'pc-optimize',
        name: 'rtool-pc-optimize',
        component: () => import('../views/tools/rtool/components/PcOptimize.vue'),
        meta: { title: '一键优化' }
      },
      {
        path: 'system-info',
        name: 'rtool-system-info',
        component: () => import('../views/tools/rtool/components/SystemInfo.vue'),
        meta: { title: '本机信息' }
      },

    ]
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

// 全局前置守卫
router.beforeEach(async (to, _from, next) => {
  document.title = `${to.meta.title || '赛尔助手'}`
  const userStore = useUserStore()

  // 如果当前路由需要登录校验
  if (to.meta.requiresAuth) {
    if (userStore.token) {
      next()
    } else {
      MessagePlugin.error('您还未登录，无法使用该功能')

    }
  } else {
    next()
  }
})


// 全局后置钩子
router.afterEach(() => {
  // 路由切换后的处理
  window.scrollTo(0, 0)
})

export default router 