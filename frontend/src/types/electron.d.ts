interface ElectronAPI {
  windowControl: {
    minimize: () => void;
    maximize: () => void;
    unmaximize: () => void;
    close: () => void;
  };

  qywxLogin: () => Promise<any>;

  openFile: (filePath: string) => Promise<any>;
  saveFile: (filePath: string, newPath: string) => Promise<any>;
  readFileAsBlob: (filePath: string) => Promise<any>;
  selectFolder: (args:any) => Promise<any>;
  openFolder: (args:any) => Promise<any>;
  selectFile: (args:any) => Promise<any>;
  selectFiles: (filters?: Array<{name: string, extensions: string[]}>) => Promise<string[]>;
  getFileSize: (filePath: string) => Promise<number | null>;
  openExternal: (url: string) => void;
  openInChrome: (url: string) => Promise<any>;
  openInElectronWindow: (url: string, title?: string) => void;
  // 截屏工具
  screenshot: {
    start: () => void;
    getConfig: () => Promise<{
      enabled: boolean;
      hotkey: string;
      autoCopy: boolean;
      saveToHistory: boolean;
    }>;
    setConfig: (partial: {
      enabled?: boolean;
      hotkey?: string;
      autoCopy?: boolean;
      saveToHistory?: boolean;
    }) => Promise<any>;
    listHistory: () => Promise<
      Array<{ name: string; path: string; createdAt: number; size: number }>
    >;
    copyImage: (path: string) => Promise<boolean>;
    deleteImage: (path: string) => Promise<boolean>;
  };
  onScreenshotSaved: (callback: (record: any) => void) => void;
  onScreenshotError: (callback: (msg: string) => void) => void;

  // 自动更新
  updater: {
    getVersion: () => Promise<string>;
    check: () => Promise<any>;
    download: () => Promise<any>;
    install: () => Promise<any>;
    onChecking: (callback: () => void) => void;
    onAvailable: (callback: (info: { version: string; releaseNotes?: string | object }) => void) => void;
    onNotAvailable: (callback: (info: { version: string }) => void) => void;
    onProgress: (callback: (progress: { percent: number }) => void) => void;
    onDownloaded: (callback: (info: { version: string }) => void) => void;
    onError: (callback: (err: { message?: string }) => void) => void;
  };
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
