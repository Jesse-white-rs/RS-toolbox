const { ipcMain, dialog } = require('electron');
const fs = require('fs');
const log = require('electron-log');
const { shell } = require('electron');
const { app } = require('electron');

class IpcService {
  constructor(app, windowService) {
    this.app = app;
    this.windowService = windowService;
  }

  // 注册所有 IPC 处理程序
  register() {
    this.registerFolderSelection();
    this.registerFolderOpenHandler();
    this.registerExternalLinks();
    this.registerOpenInChrome();
    this.registerFileSelection();
    this.registerMultiFileSelection();
    this.registerGetFileSize();
    this.registerSaveFile();
    this.registerOpenFile();
    this.registerReadFileAsBlob();
    this.registerWriteFile();
  }

  // 注册文件夹选择处理程序
  registerFolderSelection() {
    ipcMain.handle('select-folder', async () => {
      const result = await dialog.showOpenDialog({
        properties: ['openDirectory']
      });
      return result.filePaths[0];
    });
  }


  registerFolderOpenHandler() {
    ipcMain.handle('open-folder', async (event, folderPath) => {
      if (folderPath) {
        const result = await shell.openPath(folderPath); // 成功返回空字符串，失败返回错误信息
        return result || 'success';
      }
      return 'invalid path';
    });
  }

  // 注册文件选择处理程序（单选）
  registerFileSelection() {
    ipcMain.handle('select-file', async () => {
      const result = await dialog.showOpenDialog({
        properties: ['openFile']
      });
      return result.filePaths[0];
    });
  }

  // 注册多文件选择处理程序（批量）
  registerMultiFileSelection() {
    ipcMain.handle('select-files', async (event, filters) => {
      const options = {
        properties: ['openFile', 'multiSelections'],
      };
      if (filters && Array.isArray(filters) && filters.length > 0) {
        options.filters = filters;
      }
      const result = await dialog.showOpenDialog(options);
      return result.filePaths;
    });
  }

  // 注册获取文件大小处理程序
  registerGetFileSize() {
    ipcMain.handle('get-file-size', async (event, filePath) => {
      try {
        const stat = fs.statSync(filePath);
        return stat.size;
      } catch (e) {
        return null;
      }
    });
  }

  // 注册文件保存处理程序
  registerSaveFile() {
    ipcMain.handle('save-file', async (event, { filePath, newPath }) => {
      fs.copyFileSync(filePath, newPath);
    });
  }

  // 注册文件打开处理程序
  registerOpenFile() {
    ipcMain.handle('open-file', async (event, filePath) => {
      shell.openPath(filePath);
    });
  }

  // 注册读取文件为Blob的处理程序
  registerReadFileAsBlob() {
    ipcMain.handle('read-file-as-blob', async (event, filePath) => {
      try {
        // 检查文件是否存在
        if (!fs.existsSync(filePath)) {
          throw new Error(`文件不存在: ${filePath}`);
        }

        // 读取文件内容并转换为ArrayBuffer
        const fileBuffer = fs.readFileSync(filePath);
        return fileBuffer.buffer.slice(fileBuffer.byteOffset, fileBuffer.byteOffset + fileBuffer.byteLength);
      } catch (error) {
        console.error('读取文件失败:', error);
        throw new Error(`无法读取文件: ${filePath}`);
      }
    });
  }

  // 注册写入文件处理程序（把 base64 内容写入本地文件，供 SSH 下载落盘到用户所选目录）
  registerWriteFile() {
    ipcMain.handle('write-file', async (event, { fullPath, b64 }) => {
      try {
        const buf = Buffer.from(b64, 'base64');
        fs.writeFileSync(fullPath, buf);
        return 'success';
      } catch (e) {
        log.error('写入文件失败:', e);
        throw e;
      }
    });
  }



  // 注册外部链接处理程序
  registerExternalLinks() {
    ipcMain.on('open-external', (event, url) => {
      try {
        const { shell } = require('electron');
        shell.openExternal(url);
      } catch (error) {
        console.error('打开外部链接失败:', error);
      }
    });
  }



  // 注册用 Chrome 打开网页处理程序
  registerOpenInChrome() {
    const { exec } = require('child_process');
    const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    ipcMain.handle('open-in-chrome', async (event, url) => {
      exec(`"${chromePath}" "${url}"`);
    });
  }



}

module.exports = {
  IpcService
}; 