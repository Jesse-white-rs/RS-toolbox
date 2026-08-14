const { contextBridge, ipcRenderer } = require("electron");

// 截屏捕获叠加窗专用 preload
contextBridge.exposeInMainWorld("capAPI", {
  // 主进程推送初始化数据（屏幕截图 dataUrl、尺寸、缩放、配置）
  onInit: (callback) =>
    ipcRenderer.on("screenshot:init", (event, data) => callback(data)),
  // 提交最终结果：{ buffer: ArrayBuffer, copy: boolean, save: boolean }
  sendResult: (payload) => ipcRenderer.send("screenshot:result", payload),
  // 取消截屏
  cancel: () => ipcRenderer.send("screenshot:cancel"),
});
