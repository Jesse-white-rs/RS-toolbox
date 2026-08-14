const { spawn } = require('child_process');
const path = require('path');

/**
 * 后端服务管理类
 * 负责启动和停止后端进程
 */
class BackendService {
  constructor() {
    this.backendProcess = null;
  }

  /**
   * 启动后端进程
   * @param {boolean} isDev - 是否为开发环境
   * @returns {ChildProcess|null} 返回进程对象，开发环境下返回null
   */
  startBackend(isDev) {
    // 开发环境下不启动后端exe
    if (isDev) {
      console.log('开发环境：跳过后端进程启动');
      return null;
    }

    // 生产环境下启动后端进程
    const backendPath = path.join(process.resourcesPath, 'backend/seller_pc_helper_backend.exe');
    console.log('生产环境后端路径:', backendPath);
    
    try {
      // 设置工作目录为 backend 目录
      const backendDir = path.join(process.resourcesPath, 'backend');
      console.log('后端工作目录:', backendDir);
      
      // 设置环境变量
      // 注意：electron 打包时 backend/src/tools 被复制到 resources/backend 下
      // （见 electron/package.json 的 extraResources/files），
      // 因此实际路径为 resources/backend/打印机修复，TOOLS_DIR 应指向 backend 目录本身。
      const env = {
        ...process.env,
        TOOLS_DIR: backendDir
      };
      
      this.backendProcess = spawn(backendPath, [], {
        cwd: backendDir,
        env: env
      });
      
      // 监听标准输出
      this.backendProcess.stdout.on('data', (data) => {
        console.log(`后端输出: ${data}`);
      });
      
      // 监听标准错误
      this.backendProcess.stderr.on('data', (data) => {
        console.error(`后端警告: ${data}`);
      });
      
      // 监听进程退出
      this.backendProcess.on('close', (code) => {
        console.log(`后端进程退出，退出码: ${code}`);
        this.backendProcess = null;
      });
      
      console.log('后端进程启动成功');
      return this.backendProcess;
    } catch (error) {
      console.error('启动后端进程时发生错误:', error);
      throw error;
    }
  }

  /**
   * 停止后端进程
   * 开发环境下无需停止
   */
  stopBackend() {
    if (!this.backendProcess) return;

    console.log('停止后端进程');
    const proc = this.backendProcess;
    this.backendProcess = null;

    try {
      if (process.platform === 'win32' && proc.pid) {
        // /T 结束子进程树，避免后端残留导致安装包无法覆盖文件
        spawn('taskkill', ['/pid', String(proc.pid), '/f', '/t'], {
          windowsHide: true,
          stdio: 'ignore',
        });
      } else {
        proc.kill();
      }
    } catch (error) {
      console.error('停止后端进程失败:', error);
      try {
        proc.kill();
      } catch {
        /* ignore */
      }
    }
  }
}

module.exports = {
  BackendService
}; 