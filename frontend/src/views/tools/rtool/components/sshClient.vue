<template>
  <TwoPage title="SSH终端">
      <div class="ssh-layout">
        <aside class="ssh-sidebar">
          <div class="sidebar-head">
            <span class="sidebar-title">会话列表</span>
            <button class="btn btn-primary btn-sm" @click="openCreate">
              <span class="ico" v-html="ICONS.plus"></span> 新建
            </button>
          </div>
          <div class="session-list">
            <template v-for="group in groupedSessions" :key="group.name">
              <div class="group-label" v-if="group.items.length">
                {{ group.name }} <span class="group-count">{{ group.items.length }}</span>
              </div>
              <div
                v-for="s in group.items"
                :key="s.id"
                class="session-item"
                :class="{ active: currentId === s.id }"
                @click="connectSession(s)"
              >
                <span class="session-ico" v-html="ICONS.server"></span>
                <div class="session-main">
                  <div class="session-name">{{ s.name || (s.username + "@" + s.host) }}</div>
                  <div class="session-sub">{{ s.username }}@{{ s.host }}:{{ s.port }}</div>
                </div>
                <div class="session-actions" @click.stop>
                  <button class="icon-btn" title="编辑" @click="openEdit(s)" v-html="ICONS.edit"></button>
                  <button class="icon-btn danger" title="删除" @click="askDelete(s)" v-html="ICONS.trash"></button>
                </div>
              </div>
            </template>
            <div v-if="!sessions.length" class="empty-hint">
              <span class="ico lg" v-html="ICONS.server"></span>
              <p>还没有保存的会话</p>
              <p class="tip">点击右上角「新建」添加主机</p>
            </div>
          </div>
        </aside>

        <section class="ssh-main">
          <div class="tab-bar">
            <button class="tab" :class="{ active: activeTab === 'terminal' }" @click="switchTab('terminal')">
              <span class="ico" v-html="ICONS.terminal"></span> 终端
            </button>
            <button class="tab" :class="{ active: activeTab === 'file' }" @click="switchTab('file')">
              <span class="ico" v-html="ICONS.folder"></span> 文件
            </button>
          </div>

          <div v-show="activeTab === 'terminal'" class="terminal-view">
            <div class="term-bar">
              <div class="status">
                <span class="dot" :class="statusClass"></span>
                <span>{{ statusText }}</span>
                <span v-if="currentName" class="cur-name">{{ currentName }}</span>
                <span v-if="termIsRoot" class="cur-root">root</span>
              </div>
              <div class="term-ops">
                <button class="btn btn-sm" @click="sendProbe" :disabled="!connected" title="重新检测终端当前权限">检测权限</button>
                <button class="btn btn-sm" @click="cmdModalVisible = true" title="常用命令">
                  <span class="ico" v-html="ICONS.commands"></span> 常用命令
                </button>
                <button class="btn btn-sm" @click="sendInterrupt" :disabled="!connected">
                  <span class="ico" v-html="ICONS.close"></span> 中断
                </button>
                <button class="btn btn-sm" @click="clearTerm" :disabled="!term">清屏</button>
                <button class="btn btn-sm btn-danger" @click="disconnect" :disabled="!connected">断开</button>
              </div>
            </div>
            <div ref="termRef" class="term-box"></div>
          </div>

          <div v-show="activeTab === 'file'" class="file-view">
            <div class="file-bar">
              <button class="btn btn-sm" @click="triggerUpload" :disabled="!connected">
                <span class="ico" v-html="ICONS.upload"></span> 上传
              </button>
              <button class="btn btn-sm" @click="openNewFolder" :disabled="!connected">
                <span class="ico" v-html="ICONS.plus"></span> 新建文件夹
              </button>
              <button class="btn btn-sm" @click="loadRemote" :disabled="!connected || fileLoading">
                <span class="ico" v-html="ICONS.refresh"></span> 刷新
              </button>
              <button class="btn btn-sm" @click="downloadSelected" :disabled="!connected || !selectedFile">
                <span class="ico" v-html="ICONS.download"></span> 下载
              </button>
              <button class="btn btn-sm btn-danger" @click="askDeleteFile" :disabled="!connected || !selectedFile">
                <span class="ico" v-html="ICONS.trash"></span> 删除
              </button>
              <button class="btn btn-sm" :class="{ 'btn-warn': sudoMode }" @click="toggleSudo" :disabled="!connected" :title="sudoMode ? '已开启 root 模式，所有文件操作将使用 sudo 执行' : '开启 root 文件操作模式'">
                <span class="ico" v-html="ICONS.key"></span> {{ sudoMode ? 'root' : '普通' }}
              </button>
              <input
                v-if="sudoMode"
                class="sudo-pwd-input"
                type="password"
                v-model="sudoPassword"
                placeholder="sudo/root 密码"
                @keyup.enter="loadRemote"
              />
              <div class="file-path">
                <span class="ico" v-html="ICONS.folder"></span>
                <span class="path-text">{{ remotePath || "~" }}</span>
              </div>
            </div>
            <div class="file-list" v-if="connected">
              <div class="file-row up" @click="goUp">
                <span class="f-ico" v-html="ICONS.up"></span>
                <span class="f-name">..</span>
                <span class="f-size"></span>
                <span class="f-mtime"></span>
              </div>
              <div
                v-for="item in fileItems"
                :key="item.name"
                class="file-row"
                :class="{ active: selectedFile === item.name, dir: item.isDir }"
                @click="selectedFile = item.name"
                @dblclick="item.isDir && enterDir(item.name)"
              >
                <span class="f-ico" v-html="item.isDir ? ICONS.folder : ICONS.file"></span>
                <span class="f-name">{{ item.name }}</span>
                <span class="f-size">{{ item.isDir ? "" : formatSize(item.size) }}</span>
                <span class="f-mtime">{{ formatTime(item.mtime) }}</span>
              </div>
              <div v-if="!fileItems.length && !fileLoading" class="file-empty">空目录</div>
              <div v-if="fileLoading" class="file-empty">加载中…</div>
            </div>
            <div v-else class="file-list">
              <div class="file-empty">请先连接到服务器，再使用文件传输</div>
            </div>
            <input ref="fileInputRef" type="file" multiple hidden @change="uploadFiles" />
          </div>
        </section>
      </div>

      <!-- 新建/编辑 会话弹窗 -->
      <Modal
        v-model:visible="dialogVisible"
        :title="dialogMode === 'edit' ? '编辑会话' : '新建会话'"
        :showFooter="true"
        @close="onDialogClose"
      >
        <div class="form-grid">
          <label class="f-label">名称</label>
          <input class="f-input" v-model="form.name" placeholder="可选，默认 用户名@主机" />
          <label class="f-label">主机 <span class="req">*</span></label>
          <input class="f-input" v-model="form.host" placeholder="例如 192.168.1.10 或 example.com" />
          <label class="f-label">端口</label>
          <input class="f-input" type="number" v-model.number="form.port" min="1" max="65535" />
          <label class="f-label">用户名 <span class="req">*</span></label>
          <input class="f-input" v-model="form.username" placeholder="登录用户名" />
          <label class="f-label">密码</label>
          <input class="f-input" type="password" v-model="form.password" placeholder="连接密码（会记住）" />
          <label class="f-label">私钥</label>
          <textarea class="f-input f-textarea" v-model="form.privateKey" placeholder="可选：粘贴私钥内容(PEM)，填写后优先用密钥登录" rows="3"></textarea>
          <label class="f-label">分组</label>
          <input class="f-input" v-model="form.group" placeholder="可选，如 生产 / 测试" />
        </div>
        <template #footer>
          <div class="footer-divider"></div>
          <div class="ios-button-group">
            <button class="ios-button ios-button-cancel" @click="onConnectFromDialog">
              <span class="ios-button-text">连接</span>
            </button>
            <div class="button-divider"></div>
            <button
              class="ios-button ios-button-confirm"
              @click="onSaveFromDialog"
              :disabled="dialogSaving"
            >
              <span class="ios-button-text">{{ dialogSaving ? '保存中…' : '保存' }}</span>
            </button>
          </div>
        </template>
      </Modal>

      <!-- 删除会话确认 -->
      <Modal
        :visible="!!delTarget"
        title="删除会话"
        confirmText="删除"
        cancelText="取消"
        showFooter
        @confirm="confirmDelete"
        @cancel="delTarget = null"
        @update:visible="(v: boolean) => { if (!v) delTarget = null }"
      >
        <p class="confirm-text">
          确定删除会话「{{ delTarget?.name || (delTarget?.username + "@" + delTarget?.host) }}」吗？此操作不可撤销。
        </p>
      </Modal>

      <!-- 新建文件夹 -->
      <Modal
        v-model:visible="newFolderVisible"
        title="新建文件夹"
        confirmText="创建"
        cancelText="取消"
        @confirm="confirmNewFolder"
      >
        <input class="f-input" v-model="newFolderName" placeholder="文件夹名称" @keyup.enter="confirmNewFolder" />
      </Modal>

      <!-- 删除文件确认 -->
      <Modal
        :visible="!!delFile"
        title="删除文件"
        confirmText="删除"
        cancelText="取消"
        showFooter
        @confirm="confirmDeleteFile"
        @cancel="delFile = null"
        @update:visible="(v: boolean) => { if (!v) delFile = null }"
      >
        <p class="confirm-text">确定删除「{{ delFile?.name }}」吗？此操作不可撤销。</p>
      </Modal>

      <!-- 常用命令弹窗 -->
      <Modal v-model:visible="cmdModalVisible" title="常用命令" customClass="cmd-modal" :showFooter="false">
        <div class="cmd-toolbar">
          <div class="cmd-tabs">
            <button class="cmd-tab" :class="{ active: cmdTab === 'all' }" @click="cmdTab = 'all'">全部</button>
            <button class="cmd-tab" :class="{ active: cmdTab === 'fav' }" @click="cmdTab = 'fav'">
              <span class="ico" v-html="ICONS.star"></span> 收藏夹
            </button>
          </div>
          <input class="cmd-search" v-model="cmdSearch" placeholder="搜索命令…" />
          <button class="btn btn-sm" @click="showAddForm = !showAddForm">
            <span class="ico" v-html="ICONS.plus"></span> 添加
          </button>
        </div>

        <div v-if="showAddForm" class="cmd-add">
          <input class="f-input" v-model="addForm.cat" placeholder="分类，如 自定义" />
          <input class="f-input" v-model="addForm.name" placeholder="命令名称" />
          <textarea class="f-input f-textarea" v-model="addForm.cmd" placeholder="命令内容" rows="2"></textarea>
          <button class="btn btn-primary btn-sm" @click="addUserCmd">保存命令</button>
        </div>

        <div class="cmd-cats">
          <button class="cat-chip" :class="{ active: cmdCat === '' }" @click="cmdCat = ''">全部</button>
          <button
            v-for="c in allCats"
            :key="c"
            class="cat-chip"
            :class="{ active: cmdCat === c }"
            @click="cmdCat = cmdCat === c ? '' : c"
          >{{ c }}</button>
        </div>

        <div class="cmd-list">
          <div v-for="c in filteredCmds" :key="c.id" class="cmd-card">
            <div class="cmd-head">
              <span class="cmd-name">{{ c.name }}</span>
              <span class="cmd-cat">{{ c.cat }}</span>
            </div>
            <pre class="cmd-code">{{ c.cmd }}</pre>
            <div class="cmd-ops">
              <button class="mini-btn" :class="{ fav: isFav(c.id) }" @click="toggleFav(c.id)" :title="isFav(c.id) ? '取消收藏' : '收藏'">
                <span class="ico" v-html="ICONS.star"></span>
              </button>
              <button class="mini-btn" @click="copyCmd(c.cmd)" title="复制">
                <span class="ico" v-html="ICONS.copy"></span> 复制
              </button>
              <button class="mini-btn" @click="sendCmd(c.cmd)" :disabled="!connected" title="发送到终端">
                <span class="ico" v-html="ICONS.send"></span> 发送
              </button>
            </div>
          </div>
          <div v-if="!filteredCmds.length" class="cmd-empty">没有匹配的命令</div>
        </div>
      </Modal>

      <!-- 轻提示 -->
      <div v-if="toastMsg" class="toast" :class="toastType">{{ toastMsg }}</div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, nextTick } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import Modal from "../../../../components/Modal/index.vue";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { BUILTIN_CMDS, type Cmd } from "./sshCommands";

const API_BASE = "http://127.0.0.1:1494";
const WS_BASE = "ws://127.0.0.1:1495";

const ICONS: Record<string, string> = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><polygon points="12 2 15.1 8.6 22 9.3 17 14 18.2 21 12 17.3 5.8 21 7 14 2 9.3 8.9 8.6"/></svg>',
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
  terminal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>',
  commands: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="3.5" cy="6" r="1.2"/><circle cx="3.5" cy="12" r="1.2"/><circle cx="3.5" cy="18" r="1.2"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.5 9a9 9 0 0 1 14.8-3.4L23 10M1 14l4.7 4.4A9 9 0 0 0 20.5 15"/></svg>',
  up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></svg>',
  server: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="7" rx="1"/><rect x="2" y="14" width="20" height="7" rx="1"/><line x1="6" y1="6.5" x2="6.01" y2="6.5"/><line x1="6" y1="17.5" x2="6.01" y2="17.5"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>',
};

interface SshSession {
  id?: string;
  name: string;
  host: string;
  port: number;
  username: string;
  password: string;
  privateKey?: string;
  group?: string;
  protocol?: string;
  lastConnected?: number;
}

interface FileItem {
  name: string;
  size: number;
  mtime: number;
  isDir: boolean;
}


const sessions = ref<SshSession[]>([]);
const termRef = ref<HTMLElement | null>(null);
let term: Terminal | null = null;
let fitAddon: FitAddon | null = null;
let resizeObserver: ResizeObserver | null = null;
let ws: WebSocket | null = null;
let dataDisposable: { dispose: () => void } | null = null;

const connected = ref(false);
const connecting = ref(false);
const currentId = ref<string | null>(null);
const currentName = ref("");
const activeTab = ref<"terminal" | "file">("terminal");

// 终端当前是否已切换到 root（由隐藏探针检测），用于联动文件面板的 root 模式
const termIsRoot = ref(false);
// 当前登录用户的密码（用于切换到 root 后自动以 sudo 执行文件操作）
const currentPwd = ref("");
let lastInputTime = 0;
let lastDataTime = 0;
let probeTimer: any = null;

const statusText = computed(() => {
  if (connecting.value) return "连接中…";
  if (connected.value) return "已连接";
  return "未连接";
});
const statusClass = computed(() => {
  if (connecting.value) return "warn";
  if (connected.value) return "ok";
  return "off";
});

const groupedSessions = computed(() => {
  const map = new Map<string, SshSession[]>();
  for (const s of sessions.value) {
    const g = s.group || "默认分组";
    if (!map.has(g)) map.set(g, []);
    map.get(g)!.push(s);
  }
  return Array.from(map.entries()).map(([name, items]) => ({ name, items }));
});

function initTerm() {
  if (!termRef.value) return;
  term = new Terminal({
    fontSize: 13,
    fontFamily: 'Consolas, "Courier New", monospace',
    cursorBlink: true,
    theme: {
      background: "#1e1e1e",
      foreground: "#d4d4d4",
      cursor: "#ffffff",
      selectionBackground: "rgba(255,255,255,0.25)",
    },
    scrollback: 5000,
  });
  fitAddon = new FitAddon();
  term.loadAddon(fitAddon);
  term.open(termRef.value);
  fitAddon.fit();

  dataDisposable = term.onData((data) => {
    lastInputTime = Date.now();
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "input", data }));
    }
  });

  resizeObserver = new ResizeObserver(() => {
    if (!fitAddon || !term) return;
    try {
      fitAddon.fit();
      sendResize();
    } catch (e) {
      /* ignore */
    }
  });
  resizeObserver.observe(termRef.value);
}

function sendResize() {
  if (!ws || ws.readyState !== WebSocket.OPEN || !term) return;
  ws.send(JSON.stringify({ type: "resize", cols: term.cols, rows: term.rows }));
}

function clearTerm() {
  if (term) term.clear();
}

function buildInit(s: SshSession) {
  return {
    id: s.id,
    name: s.name,
    host: s.host,
    port: Number(s.port) || 22,
    username: s.username,
    password: s.password,
    privateKey: s.privateKey || "",
    group: s.group || "",
    term: "xterm-256color",
    cols: term ? term.cols : 80,
    rows: term ? term.rows : 24,
  };
}

function connectSession(s: SshSession) {
  connect(buildInit(s));
}

function connect(init: any) {
  if (!term) initTerm();
  if (ws) {
    try { ws.close(); } catch (e) { /* ignore */ }
    ws = null;
  }
  connected.value = false;
  connecting.value = true;
  currentId.value = init.id || null;
  currentPwd.value = init.password || "";
  termIsRoot.value = false;
  currentName.value = init.name || `${init.username}@${init.host}`;

  term!.reset();
  term!.writeln(`\x1b[36m正在连接 ${init.username}@${init.host}:${init.port} …\x1b[0m`);

  try {
    ws = new WebSocket(WS_BASE);
  } catch (e: any) {
    connecting.value = false;
    term!.writeln(`\x1b[31m创建连接失败: ${e?.message || e}\x1b[0m`);
    toast("无法连接本地 SSH 服务，请确认后端已启动", "err");
    return;
  }

  ws.onopen = () => {
    ws!.send(JSON.stringify(init));
    nextTick(() => sendResize());
  };
  ws.onmessage = (ev) => onWsMessage(ev);
  ws.onclose = () => {
    connecting.value = false;
    if (connected.value) term!.writeln("\x1b[33m\x1b[0m\r\n\x1b[33m连接已断开\x1b[0m");
    connected.value = false;
  };
  ws.onerror = () => {
    connecting.value = false;
    connected.value = false;
    term!.writeln("\x1b[31mWebSocket 错误\x1b[0m");
  };
}

async function onWsMessage(ev: MessageEvent) {
  let msg: any;
  try {
    msg = JSON.parse(ev.data);
  } catch (e) {
    term!.write(ev.data);
    return;
  }
  switch (msg.type) {
    case "data":
      handleTermData(msg.data);
      break;
    case "connected":
      connecting.value = false;
      connected.value = true;
      term!.writeln("\x1b[32m\x1b[1m连接成功\x1b[0m");
      loadSessions();
      if (activeTab.value === "file") loadRemote();
      // 连接成功后稍等 shell 就绪再探测当前权限
      setTimeout(sendProbe, 1500);
      break;
    case "error":
      connecting.value = false;
      connected.value = false;
      term!.writeln(`\x1b[31m连接错误: ${msg.data}\x1b[0m`);
      toast("SSH 连接失败：" + msg.data, "err");
      break;
    case "sftp_list_result":
      fileLoading.value = false;
      if (msg.ok === false) {
        toast("列出目录失败：" + msg.error, "err");
        break;
      }
      fileItems.value = msg.items || [];
      if (msg.path) remotePath.value = msg.path;
      selectedFile.value = null;
      break;
    case "sftp_upload_result":
    case "sftp_mkdir_result":
    case "sftp_delete_result":
    case "sftp_rename_result":
      if (msg.ok === false) toast("操作失败：" + msg.error, "err");
      else loadRemote();
      break;
    case "sftp_download_result":
      if (msg.ok === false) {
        toast("下载失败：" + msg.error, "err");
        downloadDir.value = "";
        break;
      }
      {
        const ea: any = (window as any).electronAPI;
        if (ea && typeof ea.writeFile === "function" && downloadDir.value) {
          // Electron 环境：把文件内容写入用户所选目录
          const full = downloadDir.value.replace(/[\\/]+$/, "") + "/" + msg.name;
          try {
            await ea.writeFile(full, msg.data);
            toast("已下载到 " + full, "ok");
            if (typeof ea.openFolder === "function") ea.openFolder(downloadDir.value);
          } catch (e: any) {
            toast("写入失败：" + (e?.message || e), "err");
          }
          downloadDir.value = "";
        } else {
          // 浏览器环境回退：本地另存为
          downloadBlob(msg.data, msg.name);
          toast("已开始下载 " + msg.name, "ok");
          downloadDir.value = "";
        }
      }
      break;
  }
}

function disconnect() {
  if (ws) {
    try { ws.close(); } catch (e) { /* ignore */ }
  }
  ws = null;
  connected.value = false;
  termIsRoot.value = false;
  sudoMode.value = false;
  sudoPassword.value = "";
}

function sendInterrupt() {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: "input", data: "\x03" }));
  }
}

async function loadSessions() {
  try {
    const resp = await fetch(`${API_BASE}/api/ssh/sessions`);
    const json = await resp.json();
    if (json.code === 0) sessions.value = json.data || [];
  } catch (e) {
    /* ignore */
  }
}

async function saveSessionRest(s: SshSession) {
  const resp = await fetch(`${API_BASE}/api/ssh/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(s),
  });
  const json = await resp.json();
  if (json.code !== 0) {
    throw new Error(json.message || "保存失败");
  }
  await loadSessions();
}

const dialogVisible = ref(false);
const dialogMode = ref<"create" | "edit">("create");
const dialogSaving = ref(false);
const form = ref<SshSession>({
  name: "",
  host: "",
  port: 22,
  username: "",
  password: "",
  privateKey: "",
  group: "",
});

function openCreate() {
  dialogMode.value = "create";
  form.value = { name: "", host: "", port: 22, username: "", password: "", privateKey: "", group: "" };
  dialogSaving.value = false;
  dialogVisible.value = true;
}
function openEdit(s: SshSession) {
  dialogMode.value = "edit";
  form.value = { ...s };
  dialogSaving.value = false;
  dialogVisible.value = true;
}
function onDialogClose() {
  // 弹窗关闭时的清理
  dialogSaving.value = false;
}
function onConnectFromDialog() {
  const f = form.value;
  if (!f.host || !f.username) {
    toast("请填写主机和用户名", "err");
    return;
  }
  dialogVisible.value = false;
  connect(buildInit(f));
}
async function onSaveFromDialog() {
  const f = form.value;
  if (!f.host || !f.username) {
    toast("请填写主机和用户名", "err");
    return;
  }
  if (dialogSaving.value) return; // 防止重复保存
  dialogSaving.value = true;
  try {
    await saveSessionRest({ ...f });
    dialogVisible.value = false;
    toast("已保存会话", "ok");
  } catch (e: any) {
    toast("保存失败：" + (e?.message || "未知错误"), "err");
  } finally {
    dialogSaving.value = false;
  }
}

const delTarget = ref<SshSession | null>(null);
function askDelete(s: SshSession) {
  delTarget.value = s;
}
async function confirmDelete() {
  const s = delTarget.value;
  if (s && s.id) {
    try {
      await fetch(`${API_BASE}/api/ssh/session/${s.id}`, { method: "DELETE" });
      await loadSessions();
      toast("已删除", "ok");
    } catch (e) {
      toast("删除失败", "err");
    }
  }
  delTarget.value = null;
}

const remotePath = ref("");
const fileItems = ref<FileItem[]>([]);
const selectedFile = ref<string | null>(null);
// 下载时通过 Electron 选择的本地保存目录（留空表示走浏览器另存）
const downloadDir = ref("");
const fileLoading = ref(false);
const fileInputRef = ref<HTMLInputElement | null>(null);

const sudoMode = ref(false);
const sudoPassword = ref("");

function sudoPayload(): Record<string, string> {
  // 开了 root 模式后用面板密码；若未单独填密码，则回退到登录密码（终端 su 也是用登录用户走 sudo）
  if (sudoMode.value) return { sudo_password: sudoPassword.value || currentPwd.value };
  return {};
}
function toggleSudo() {
  sudoMode.value = !sudoMode.value;
  sudoPassword.value = "";
}

// ===== 终端权限探测（隐藏探针，输出会被剥离） =====
const UID_MARK_RE = /__UID__(\d+)__UID__/;
function handleTermData(text: string) {
  lastDataTime = Date.now();
  const m = text.match(UID_MARK_RE);
  if (m) applyTermRoot(parseInt(m[1], 10) === 0);
  let out = text;
  if (text.includes("__UID__")) {
    // 去除探针命令行及其输出行，避免污染终端显示
    out = text.split("\n").filter((l) => !l.includes("__UID__")).join("\n");
  }
  term!.write(out);
}
function applyTermRoot(isRoot: boolean) {
  if (termIsRoot.value === isRoot) return;
  termIsRoot.value = isRoot;
  if (isRoot) {
    sudoMode.value = true;
    if (!sudoPassword.value) sudoPassword.value = currentPwd.value;
  } else {
    sudoMode.value = false;
    sudoPassword.value = "";
  }
}
function sendProbe() {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  if (activeTab.value !== "terminal") return;
  const now = Date.now();
  // 仅在终端空闲（近期无输入、无输出）时探测，避免打断正在运行的命令
  if (now - lastInputTime < 3000 || now - lastDataTime < 3000) return;
  ws.send(JSON.stringify({ type: "input", data: "\necho __UID__$(id -u)__UID__\n" }));
}

function joinPath(base: string, name: string) {
  if (!base || base === "/") return "/" + name;
  return base.replace(/\/$/, "") + "/" + name;
}
function dirName(p: string) {
  if (!p || p === "/") return "/";
  const i = p.replace(/\/$/, "").lastIndexOf("/");
  return i <= 0 ? "/" : p.slice(0, i);
}

function loadRemote() {
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    toast("请先连接到服务器", "err");
    return;
  }
  fileLoading.value = true;
  ws.send(JSON.stringify({ type: "sftp_list", path: remotePath.value, ...sudoPayload() }));
}
function enterDir(name: string) {
  remotePath.value = joinPath(remotePath.value, name);
  loadRemote();
}
function goUp() {
  remotePath.value = dirName(remotePath.value);
  loadRemote();
}
function triggerUpload() {
  fileInputRef.value?.click();
}
function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const res = r.result as string;
      const comma = res.indexOf(",");
      resolve(comma >= 0 ? res.slice(comma + 1) : res);
    };
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}
async function uploadFiles(e: Event) {
  const input = e.target as HTMLInputElement;
  const files = input.files;
  if (!files || !files.length) return;
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    toast("请先连接", "err");
    input.value = "";
    return;
  }
  for (const f of Array.from(files)) {
    const b64 = await fileToBase64(f);
    ws.send(JSON.stringify({ type: "sftp_upload", path: remotePath.value, name: f.name, data: b64, ...sudoPayload() }));
  }
  input.value = "";
  toast(`已发送 ${files.length} 个文件，上传中…`, "ok");
}
async function downloadSelected() {
  if (!selectedFile.value) return;
  const item = fileItems.value.find((f) => f.name === selectedFile.value);
  if (!item) return;
  if (item.isDir) {
    toast("暂不支持直接下载文件夹（请先打包）", "err");
    return;
  }
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    toast("请先连接", "err");
    return;
  }
  const rp = joinPath(remotePath.value, item.name);
  const ea: any = (window as any).electronAPI;
  if (ea && typeof ea.selectFolder === "function") {
    // 通过 Electron 选择本地保存目录
    const dir = await ea.selectFolder();
    if (!dir) {
      toast("已取消下载", "info");
      return;
    }
    downloadDir.value = dir;
  } else {
    downloadDir.value = "";
  }
  // 文件内容由后端经 WebSocket 返回（base64），前端写入所选目录或由浏览器另存
  ws.send(JSON.stringify({ type: "sftp_download", path: rp, ...sudoPayload() }));
}
function downloadBlob(b64: string, name: string) {
  const bin = atob(b64);
  const len = bin.length;
  const arr = new Uint8Array(len);
  for (let i = 0; i < len; i++) arr[i] = bin.charCodeAt(i);
  const blob = new Blob([arr]);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
const delFile = ref<FileItem | null>(null);
function askDeleteFile() {
  if (!selectedFile.value) return;
  const item = fileItems.value.find((f) => f.name === selectedFile.value);
  if (item) delFile.value = item;
}
async function confirmDeleteFile() {
  const item = delFile.value;
  if (item && ws && ws.readyState === WebSocket.OPEN) {
    ws.send(
      JSON.stringify({
        type: "sftp_delete",
        path: joinPath(remotePath.value, item.name),
        isDir: item.isDir,
        ...sudoPayload(),
      })
    );
    toast("已删除 " + item.name, "ok");
  }
  delFile.value = null;
}
const newFolderVisible = ref(false);
const newFolderName = ref("");
function openNewFolder() {
  newFolderName.value = "";
  newFolderVisible.value = true;
}
function confirmNewFolder() {
  const name = newFolderName.value.trim();
  if (!name) {
    toast("请输入文件夹名称", "err");
    return;
  }
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    toast("请先连接", "err");
    return;
  }
  ws.send(JSON.stringify({ type: "sftp_mkdir", path: joinPath(remotePath.value, name), ...sudoPayload() }));
  newFolderVisible.value = false;
  toast("已创建文件夹 " + name, "ok");
}
function switchTab(tab: "terminal" | "file") {
  activeTab.value = tab;
  if (tab === "terminal") {
    // 终端用 v-show 保活，切回时重新适配尺寸并聚焦，避免黑屏/无法输入
    nextTick(() => {
      if (!fitAddon || !term) return;
      try {
        fitAddon.fit();
        sendResize();
      } catch (e) {
        /* ignore */
      }
      term.focus();
      sendProbe();
    });
  } else if (tab === "file" && connected.value && !fileItems.value.length && !fileLoading.value) {
    loadRemote();
  }
}
function formatSize(bytes: number) {
  if (!bytes && bytes !== 0) return "";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return (i === 0 ? n : n.toFixed(1)) + " " + units[i];
}
function formatTime(ts: number) {
  if (!ts) return "";
  const d = new Date(ts * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const cmdModalVisible = ref(false);
const cmdTab = ref<"all" | "fav">("all");
const cmdSearch = ref("");
const cmdCat = ref("");
const showAddForm = ref(false);
const addForm = ref({ cat: "", name: "", cmd: "" });

const favCmds = ref<string[]>([]);
const userCmds = ref<Cmd[]>([]);

function loadCmdStore() {
  try {
    const f = localStorage.getItem("sshFavCmds");
    if (f) favCmds.value = JSON.parse(f);
  } catch (e) { /* ignore */ }
  try {
    const u = localStorage.getItem("sshUserCmds");
    if (u) userCmds.value = JSON.parse(u);
  } catch (e) { /* ignore */ }
}
function persistFav() {
  try { localStorage.setItem("sshFavCmds", JSON.stringify(favCmds.value)); } catch (e) { /* ignore */ }
}
function isFav(id: string) {
  return favCmds.value.includes(id);
}
function toggleFav(id: string) {
  const s = new Set(favCmds.value);
  if (s.has(id)) s.delete(id);
  else s.add(id);
  favCmds.value = Array.from(s);
  persistFav();
}
function addUserCmd() {
  if (!addForm.value.cat || !addForm.value.name || !addForm.value.cmd) {
    toast("请填写分类/名称/命令", "err");
    return;
  }
  const id = "u-" + Date.now();
  userCmds.value = [...userCmds.value, { id, cat: addForm.value.cat, name: addForm.value.name, cmd: addForm.value.cmd }];
  try { localStorage.setItem("sshUserCmds", JSON.stringify(userCmds.value)); } catch (e) { /* ignore */ }
  addForm.value = { cat: "", name: "", cmd: "" };
  showAddForm.value = false;
  toast("已添加命令", "ok");
}

const allCats = computed(() => {
  const set = new Set<string>();
  for (const c of BUILTIN_CMDS) set.add(c.cat);
  for (const c of userCmds.value) set.add(c.cat);
  return Array.from(set);
});

const filteredCmds = computed(() => {
  const all = [...BUILTIN_CMDS, ...userCmds.value];
  const q = cmdSearch.value.trim().toLowerCase();
  return all.filter((c) => {
    if (cmdTab.value === "fav" && !isFav(c.id)) return false;
    if (cmdCat.value && c.cat !== cmdCat.value) return false;
    if (q && !(c.name.toLowerCase().includes(q) || c.cmd.toLowerCase().includes(q))) return false;
    return true;
  });
});

function copyCmd(cmd: string) {
  navigator.clipboard?.writeText(cmd).then(
    () => toast("已复制命令", "ok"),
    () => toast("复制失败", "err")
  );
}
function sendCmd(cmd: string) {
  if (!ws || ws.readyState !== WebSocket.OPEN) {
    toast("请先连接服务器", "err");
    return;
  }
  ws.send(JSON.stringify({ type: "input", data: cmd + "\n" }));
  toast("已发送到终端", "ok");
  cmdModalVisible.value = false;
}

const toastMsg = ref("");
const toastType = ref<"info" | "ok" | "err">("info");
let toastTimer: any = null;
function toast(msg: string, type: "info" | "ok" | "err" = "info") {
  toastMsg.value = msg;
  toastType.value = type;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastMsg.value = ""), 2200);
}

onMounted(() => {
  initTerm();
  loadSessions();
  loadCmdStore();
  // 周期性探测终端权限（空闲时），保持 termIsRoot 与文件面板的 root 模式同步
  probeTimer = setInterval(sendProbe, 4000);
});

onBeforeUnmount(() => {
  if (probeTimer) clearInterval(probeTimer);
  if (dataDisposable) dataDisposable.dispose();
  if (resizeObserver) resizeObserver.disconnect();
  if (ws) {
    try { ws.close(); } catch (e) { /* ignore */ }
  }
  if (term) term.dispose();
});
</script>

<style scoped>
.ssh-layout {
  display: flex;
  height: calc(100vh - 120px);
  gap: 12px;
  padding: 10px;
  box-sizing: border-box;
}
.ssh-sidebar {
  width: 280px;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.7);
  backdrop-filter: blur(12px);
  border-radius: 16px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.08);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.sidebar-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 14px 10px;
  border-bottom: 1px solid rgba(0, 0, 0, 0.06);
}
.sidebar-title {
  font-size: 15px;
  font-weight: 600;
  color: #1d1d1f;
}
.session-list {
  flex: 1;
  overflow-y: auto;
  padding: 8px;
}
.group-label {
  font-size: 12px;
  color: #999;
  padding: 8px 6px 4px;
  font-weight: 600;
}
.group-count {
  color: #bbb;
  font-weight: 400;
}
.session-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px;
  border-radius: 10px;
  cursor: pointer;
  margin-bottom: 4px;
  transition: background 0.15s;
}
.session-item:hover {
  background: rgba(0, 0, 0, 0.05);
}
.session-item.active {
  background: rgba(0, 120, 242, 0.12);
}
.session-ico {
  color: #6b8cff;
  flex-shrink: 0;
  display: flex;
}
.session-main {
  min-width: 0;
  flex: 1;
}
.session-name {
  font-size: 13px;
  font-weight: 600;
  color: #1d1d1f;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.session-sub {
  font-size: 11px;
  color: #999;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.session-actions {
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.15s;
}
.session-item:hover .session-actions {
  opacity: 1;
}
.icon-btn {
  width: 26px;
  height: 26px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: rgba(0, 0, 0, 0.05);
  color: #777;
  border-radius: 7px;
  cursor: pointer;
  font-size: 13px;
}
.icon-btn:hover {
  color: #333;
  background: rgba(0, 0, 0, 0.1);
}
.icon-btn.danger:hover {
  color: #e34d59;
  background: rgba(227, 77, 89, 0.12);
}
.empty-hint {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 0;
  color: #ccc;
  font-size: 13px;
  text-align: center;
}
.empty-hint .tip {
  font-size: 12px;
  color: #bbb;
}
.ssh-main {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #1e1e1e;
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.12);
  min-width: 0;
}
.tab-bar {
  display: flex;
  gap: 4px;
  padding: 8px 10px 0;
  background: #252525;
}
.tab {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border: none;
  background: transparent;
  color: #aaa;
  font-size: 13px;
  cursor: pointer;
  border-radius: 8px 8px 0 0;
}
.tab.active {
  background: #1e1e1e;
  color: #fff;
}
.tab .ico {
  color: inherit;
}
.terminal-view,
.file-view {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.term-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  background: #2a2a2a;
  border-bottom: 1px solid #333;
  flex-wrap: wrap;
  gap: 8px;
}
.status {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #ddd;
  font-size: 13px;
}
.dot {
  width: 9px;
  height: 9px;
  border-radius: 50%;
  background: #888;
}
.dot.ok {
  background: #2ba471;
  box-shadow: 0 0 6px #2ba471;
}
.dot.warn {
  background: #e37318;
}
.dot.off {
  background: #888;
}
.cur-name {
  color: #8ab4f8;
  font-size: 12px;
}
.cur-root {
  color: #f0b429;
  font-size: 12px;
  font-weight: 600;
  background: rgba(240, 180, 41, 0.18);
  padding: 1px 8px;
  border-radius: 999px;
}
.term-ops {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.term-box {
  flex: 1;
  padding: 8px 10px;
  overflow: hidden;
  min-height: 0;
}
.term-box :deep(.xterm) {
  height: 100%;
}
.term-box :deep(.xterm-viewport) {
  background-color: transparent !important;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.3) transparent;
  overflow-y: auto;
}
.term-box :deep(.xterm-viewport)::-webkit-scrollbar {
  width: 10px;
}
.term-box :deep(.xterm-viewport)::-webkit-scrollbar-track {
  background: transparent;
}
.term-box :deep(.xterm-viewport)::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.22);
  border-radius: 6px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.term-box :deep(.xterm-viewport)::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.4);
  background-clip: content-box;
}
.file-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: #2a2a2a;
  border-bottom: 1px solid #333;
  flex-wrap: wrap;
}
.file-path {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 6px;
  color: #9aa;
  font-size: 12px;
  background: #1e1e1e;
  padding: 5px 10px;
  border-radius: 8px;
  max-width: 50%;
  overflow: hidden;
}
.file-path .ico {
  color: #6b8cff;
  flex-shrink: 0;
}
.path-text {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.file-list {
  flex: 1;
  overflow-y: auto;
  padding: 6px;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.3) transparent;
}
.file-list::-webkit-scrollbar {
  width: 10px;
}
.file-list::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.22);
  border-radius: 6px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.file-row {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border-radius: 8px;
  cursor: pointer;
  color: #ddd;
  font-size: 13px;
}
.file-row:hover {
  background: rgba(255, 255, 255, 0.06);
}
.file-row.active {
  background: rgba(0, 120, 242, 0.25);
}
.file-row.up .f-name {
  color: #8ab4f8;
}
.f-ico {
  color: #6b8cff;
  display: flex;
  flex-shrink: 0;
}
.file-row.dir .f-ico {
  color: #f0b429;
}
.f-name {
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.f-size {
  width: 90px;
  text-align: right;
  color: #999;
  font-size: 12px;
  flex-shrink: 0;
}
.f-mtime {
  width: 130px;
  text-align: right;
  color: #777;
  font-size: 12px;
  flex-shrink: 0;
}
.file-empty {
  text-align: center;
  color: #777;
  padding: 40px 0;
  font-size: 13px;
}
.btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 7px 14px;
  border-radius: 10px;
  border: none;
  cursor: pointer;
  font-size: 13px;
  background: rgba(255, 255, 255, 0.92);
  color: #333;
  transition: all 0.18s;
}
.btn:hover {
  background: #fff;
  transform: translateY(-1px);
}
.btn:active {
  transform: scale(0.97);
}
.btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
  transform: none;
}
.btn-sm {
  padding: 5px 11px;
  font-size: 12px;
}
.btn-primary {
  background: linear-gradient(135deg, #4da3ff, #007aff);
  color: #fff;
}
.btn-primary:hover {
  background: linear-gradient(135deg, #5aabff, #1a86ff);
}
.btn-danger {
  background: rgba(227, 77, 89, 0.15);
  color: #ff6b78;
}
.btn-danger:hover {
  background: rgba(227, 77, 89, 0.28);
}
.btn-warn {
  background: rgba(240, 180, 41, 0.2);
  color: #f0b429;
  border: 1px solid rgba(240, 180, 41, 0.35);
}
.btn-warn:hover {
  background: rgba(240, 180, 41, 0.35);
}
.sudo-pwd-input {
  width: 140px;
  padding: 5px 10px;
  border-radius: 8px;
  border: 1px solid rgba(240, 180, 41, 0.5);
  font-size: 12px;
  color: #f0b429;
  background: rgba(30, 30, 30, 0.85);
  outline: none;
  font-family: inherit;
}
.sudo-pwd-input::placeholder {
  color: rgba(240, 180, 41, 0.45);
}
.sudo-pwd-input:focus {
  border-color: #f0b429;
  box-shadow: 0 0 0 2px rgba(240, 180, 41, 0.2);
}
.ico {
  width: 15px;
  height: 15px;
  display: inline-flex;
}
.ico svg {
  width: 100%;
  height: 100%;
  display: block;
}
.ico.lg {
  width: 30px;
  height: 30px;
}
.form-grid {
  display: grid;
  grid-template-columns: 70px 1fr;
  gap: 12px 10px;
  align-items: center;
  padding: 6px 2px;
}
.f-label {
  font-size: 13px;
  color: #555;
  text-align: right;
}
.req {
  color: #e34d59;
}
.f-input {
  width: 100%;
  padding: 9px 12px;
  border-radius: 10px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  font-size: 14px;
  color: #333;
  background: rgba(255, 255, 255, 0.85);
  outline: none;
  box-sizing: border-box;
  font-family: inherit;
}
.f-input:focus {
  border-color: #007aff;
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.15);
}
.f-textarea {
  resize: vertical;
  font-family: Consolas, "Courier New", monospace;
  font-size: 12px;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.25) transparent;
}
.f-textarea::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
.f-textarea::-webkit-scrollbar-track {
  background: transparent;
}
.f-textarea::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 6px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.f-textarea::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 0, 0, 0.38);
  background-clip: content-box;
}
.confirm-text {
  font-size: 14px;
  color: #555;
  line-height: 1.6;
}
.toast {
  position: fixed;
  bottom: 40px;
  left: 50%;
  transform: translateX(-50%);
  padding: 10px 20px;
  border-radius: 12px;
  font-size: 13px;
  color: #fff;
  background: rgba(30, 30, 30, 0.92);
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.3);
  z-index: 2000;
  animation: toastIn 0.2s ease;
}
.toast.ok {
  background: rgba(43, 164, 113, 0.95);
}
.toast.err {
  background: rgba(227, 77, 89, 0.95);
}
@keyframes toastIn {
  from {
    opacity: 0;
    transform: translate(-50%, 10px);
  }
  to {
    opacity: 1;
    transform: translate(-50%, 0);
  }
}

:deep(.cmd-modal) {
  max-width: 760px;
}
:deep(.cmd-modal) .modal-content {
  min-width: 0;
  max-height: 70vh;
}
.cmd-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.cmd-tabs {
  display: flex;
  gap: 4px;
  background: rgba(0, 0, 0, 0.05);
  border-radius: 10px;
  padding: 3px;
}
.cmd-tab {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 12px;
  border: none;
  background: transparent;
  color: #666;
  font-size: 13px;
  border-radius: 8px;
  cursor: pointer;
}
.cmd-tab.active {
  background: #fff;
  color: #007aff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
}
.cmd-tab .ico {
  width: 13px;
  height: 13px;
  color: #f0b429;
}
.cmd-search {
  flex: 1;
  min-width: 120px;
  padding: 7px 12px;
  border-radius: 10px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  font-size: 13px;
  outline: none;
  background: #fff;
}
.cmd-search:focus {
  border-color: #007aff;
}
.cmd-add {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  margin-bottom: 10px;
  background: rgba(0, 122, 255, 0.06);
  border-radius: 10px;
}
.cmd-cats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.cat-chip {
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  background: #fff;
  font-size: 12px;
  color: #555;
  cursor: pointer;
}
.cat-chip.active {
  background: #007aff;
  color: #fff;
  border-color: #007aff;
}
.cmd-list {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  max-height: 56vh;
  overflow-y: auto;
  padding-right: 4px;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 122, 255, 0.35) transparent;
}
.cmd-list::-webkit-scrollbar {
  width: 8px;
}
.cmd-list::-webkit-scrollbar-track {
  background: transparent;
}
.cmd-list::-webkit-scrollbar-thumb {
  background: rgba(0, 122, 255, 0.32);
  border-radius: 6px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.cmd-list::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 122, 255, 0.55);
  background-clip: content-box;
}
.cmd-card {
  background: rgba(255, 255, 255, 0.7);
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 12px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cmd-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.cmd-name {
  font-size: 13px;
  font-weight: 600;
  color: #1d1d1f;
}
.cmd-cat {
  font-size: 11px;
  color: #007aff;
  background: rgba(0, 122, 255, 0.1);
  padding: 1px 8px;
  border-radius: 999px;
  flex-shrink: 0;
}
.cmd-code {
  margin: 0;
  font-family: Consolas, "Courier New", monospace;
  font-size: 12px;
  color: #2d2d2d;
  background: #f5f6f8;
  border-radius: 8px;
  padding: 8px 10px;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 90px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.22) transparent;
}
.cmd-code::-webkit-scrollbar {
  width: 7px;
  height: 7px;
}
.cmd-code::-webkit-scrollbar-track {
  background: transparent;
}
.cmd-code::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.18);
  border-radius: 6px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.cmd-code::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 0, 0, 0.34);
  background-clip: content-box;
}
.cmd-ops {
  display: flex;
  gap: 6px;
}
.mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: #fff;
  color: #555;
  font-size: 12px;
  cursor: pointer;
}
.mini-btn:hover {
  background: #f0f4ff;
  color: #007aff;
}
.mini-btn .ico {
  width: 13px;
  height: 13px;
}
.mini-btn.fav {
  color: #f0b429;
  border-color: rgba(240, 180, 41, 0.4);
}
.mini-btn.fav .ico {
  color: #f0b429;
}
.cmd-empty {
  grid-column: 1 / -1;
  text-align: center;
  color: #999;
  padding: 30px 0;
  font-size: 13px;
}

/* ====== 会话弹窗自定义 footer 按钮 ====== */
.footer-divider {
  height: 0.5px;
  background: rgba(60, 60, 67, 0.132);
  margin: 0;
}
.ios-button-group {
  display: flex;
  width: 100%;
  height: 56px;
}
.button-divider {
  width: 0.5px;
  background: rgba(60, 60, 67, 0.127);
  height: 100%;
}
.ios-button {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  padding: 0;
  margin: 0;
  font-size: 17px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  position: relative;
  overflow: hidden;
  color: #007aff;
}
.ios-button:active {
  background: rgba(0, 122, 255, 0.1);
}
.ios-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.ios-button:disabled:active {
  background: transparent;
}
.ios-button-cancel {
  border-radius: 0 0 0 25px;
}
.ios-button-confirm {
  border-radius: 0 0 25px 0;
}
.ios-button-text {
  line-height: 1;
  position: relative;
  z-index: 1;
}
</style>

<style>
/* 修复会话弹窗自定义 footer 时 Modal 默认的 padding / flex-end 布局冲突 */
.modal-footer:has(.footer-divider) {
  padding: 0 !important;
  display: block !important;
}
</style>
