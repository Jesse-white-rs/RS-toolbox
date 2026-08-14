<template>
  <TwoPage title="CMD命令执行">
    <div class="cmd-tool">
      <!-- 提示 -->
      <div class="hint-bar">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <span>在本机执行 CMD 命令，可保存常用命令随时调用。多命令请用 &amp;&amp; 或 &amp; 连接</span>
      </div>

      <!-- 输入区 -->
      <div class="input-area">
        <textarea
          v-model="command"
          class="cmd-input"
          placeholder="输入要执行的命令，例如：&#10;ipconfig&#10;ping 127.0.0.1 -n 2&#10;dir &amp;&amp; echo done"
          spellcheck="false"
          @keydown.ctrl.enter="runCmd"
          @keydown.meta.enter="runCmd"
        ></textarea>

        <div class="cmd-row">
          <input
            v-model="cwd"
            class="cwd-input"
            placeholder="工作目录（留空=程序目录）"
            spellcheck="false"
          />
          <div class="cmd-actions">
            <button class="tool-btn" @click="saveCurrent" title="保存当前命令">保存</button>
            <button class="tool-btn primary" :class="{ loading: loading }" :disabled="loading || !command.trim()" @click="runCmd">
              <svg v-if="!loading" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <polygon points="5 3 19 12 5 21 5 3" />
              </svg>
              <span v-else class="spinner-sm"></span>
              {{ loading ? "执行中" : "执行" }}
            </button>
          </div>
        </div>

        <div class="examples">
          <span class="ex-label">示例：</span>
          <button v-for="ex in examples" :key="ex" class="ex-chip" @click="command = ex">{{ ex }}</button>
        </div>
      </div>

      <!-- 输出 -->
      <div v-if="output !== null" class="output-card">
        <div class="output-head">
          <div class="output-meta">
            <span class="exit" :class="exitClass">{{ exitText }}</span>
            <span class="ts">{{ runTime }}</span>
          </div>
          <button class="copy-mini" @click="copyText(output)" title="复制输出">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 0 0 1-2-2V4a2 0 0 1 2-2h9a2 0 0 1 2 2v1" />
            </svg>
          </button>
        </div>
        <pre class="output-body" ref="outputRef">{{ output || "(无输出)" }}</pre>
      </div>

      <!-- 已保存命令 -->
      <div class="saved-block">
        <div class="saved-head">
          <span>已保存命令 <b>{{ saved.length }}</b></span>
          <button v-if="saved.length" class="clear-all" @click="clearAll">清空全部</button>
        </div>

        <div v-if="saved.length" class="saved-list">
          <div v-for="item in saved" :key="item.id" class="saved-item">
            <div class="si-main" @click="loadItem(item)">
              <div class="si-name">{{ item.name }}</div>
              <div class="si-cmd">{{ item.command }}</div>
              <div v-if="item.cwd" class="si-cwd">📁 {{ item.cwd }}</div>
            </div>
            <div class="si-actions">
              <button class="mini-btn run" @click="runSaved(item)" title="执行">执行</button>
              <button class="mini-btn" @click="loadItem(item)" title="载入">载入</button>
              <button class="mini-btn del" @click="removeItem(item.id)" title="删除">删</button>
            </div>
          </div>
        </div>
        <div v-else class="saved-empty">还没有保存的命令，编写命令后点「保存」</div>
      </div>

      <div style="height: 30px"></div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, nextTick, computed } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";

const API_BASE = "http://127.0.0.1:1494";

interface SavedCmd {
  id: string;
  name: string;
  command: string;
  cwd: string;
}

const command = ref("");
const cwd = ref("");
const loading = ref(false);
const output = ref<string | null>(null);
const exitCode = ref<number | null>(null);
const runTime = ref("");
const outputRef = ref<HTMLElement | null>(null);

const examples = ["ipconfig", "ping 127.0.0.1 -n 2", "systeminfo | findstr /C:\"OS\"", "dir"];

// ---- 已保存命令（localStorage 持久化）----
const STORE_KEY = "cmd_tool_saved";
const saved = ref<SavedCmd[]>(loadSaved());

function loadSaved(): SavedCmd[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? (JSON.parse(raw) as SavedCmd[]) : [];
  } catch {
    return [];
  }
}
function persist() {
  localStorage.setItem(STORE_KEY, JSON.stringify(saved.value));
}

function saveCurrent() {
  const cmd = command.value.trim();
  if (!cmd) {
    GlassMessage.warning("请先输入命令");
    return;
  }
  const name = (cwd.value.trim() ? "[" + cwd.value.trim().split(/[\\/]/).pop() + "] " : "") + cmd.split(/\s+/)[0];
  saved.value.unshift({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    name: name.slice(0, 30),
    command: cmd,
    cwd: cwd.value.trim(),
  });
  persist();
  GlassMessage.success("已保存命令");
}

function loadItem(item: SavedCmd) {
  command.value = item.command;
  cwd.value = item.cwd || "";
}
function removeItem(id: string) {
  saved.value = saved.value.filter((s) => s.id !== id);
  persist();
}
function clearAll() {
  saved.value = [];
  persist();
}

// ---- 执行 ----
async function runCmd() {
  const cmd = command.value.trim();
  if (!cmd) {
    GlassMessage.warning("请输入要执行的命令");
    return;
  }
  if (loading.value) return;
  loading.value = true;
  output.value = "";
  exitCode.value = null;
  try {
    const resp = await fetch(`${API_BASE}/api/cmd/execute`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ command: cmd, cwd: cwd.value.trim() || null, timeout: 120 }),
    });
    const data = await resp.json();
    if (data.success) {
      output.value = data.data.stdout;
      exitCode.value = data.data.exitCode;
      output.value += `\n\n[进程退出码: ${exitCode.value}]`;
    } else {
      output.value = data.message + (data.data?.stdout ? "\n\n" + data.data.stdout : "");
      exitCode.value = data.data?.exitCode ?? -1;
    }
    runTime.value = new Date().toLocaleTimeString();
  } catch (e: any) {
    output.value = "无法连接本机后端服务，请确保程序已启动（后端端口 1494）\n" + (e?.message || e);
    exitCode.value = -1;
  } finally {
    loading.value = false;
    nextTick(() => {
      if (outputRef.value) outputRef.value.scrollTop = outputRef.value.scrollHeight;
    });
  }
}

async function runSaved(item: SavedCmd) {
  command.value = item.command;
  cwd.value = item.cwd || "";
  await runCmd();
}

const exitClass = computed(() => {
  if (exitCode.value === null) return "ex-unknown";
  return exitCode.value === 0 ? "ex-ok" : "ex-err";
});
const exitText = computed(() => {
  if (exitCode.value === null) return "超时/未知";
  return `退出码 ${exitCode.value}`;
});

async function copyText(t: string) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(t);
    } else {
      const ta = document.createElement("textarea");
      ta.value = t;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    GlassMessage.success("已复制输出");
  } catch {
    GlassMessage.error("复制失败");
  }
}
</script>

<style scoped>
.cmd-tool {
  padding: 4px 2px;
}

/* 提示条 */
.hint-bar {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 14px;
  background: rgba(0, 122, 255, 0.06);
  border-radius: 10px;
  font-size: 12px;
  color: #007aff;
  line-height: 1.4;
  margin-bottom: 12px;
}
.hint-bar svg {
  flex-shrink: 0;
  margin-top: 1px;
}

/* 输入区 */
.input-area {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 12px;
}
.cmd-input {
  box-sizing: border-box;
  width: 100%;
  min-height: 76px;
  max-height: 200px;
  resize: vertical;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13.5px;
  line-height: 1.6;
  color: #1d1d1f;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 122, 255, 0.35) transparent;
}
.cmd-input::placeholder {
  color: rgba(60, 60, 67, 0.3);
}
.cmd-input::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
.cmd-input::-webkit-scrollbar-thumb {
  background: rgba(0, 122, 255, 0.3);
  border-radius: 999px;
  border: 1px solid transparent;
  background-clip: padding-box;
}
.cmd-input::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 122, 255, 0.55);
  background-clip: padding-box;
}

.cmd-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
}
.cwd-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: rgba(120, 120, 128, 0.08);
  border-radius: 10px;
  padding: 8px 12px;
  font-size: 12.5px;
  color: #1d1d1f;
  font-family: inherit;
}
.cwd-input:focus {
  box-shadow: 0 0 0 2px rgba(0, 122, 255, 0.2);
}
.cmd-actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}

/* 按钮 */
.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 9px 16px;
  border: none;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  color: #555;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}
.tool-btn.primary {
  background: linear-gradient(135deg, #4da3ff, #007aff);
  color: #fff;
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.25);
}
.tool-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}
.tool-btn:active:not(:disabled) {
  transform: scale(0.96);
}

/* 示例 */
.examples {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-top: 10px;
}
.ex-label {
  font-size: 12px;
  color: #999;
}
.ex-chip {
  border: none;
  background: rgba(120, 120, 128, 0.1);
  color: #666;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 999px;
  cursor: pointer;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  transition: all 0.18s;
}
.ex-chip:hover {
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
}

/* 输出 */
.output-card {
  margin-top: 14px;
  background: #1b1d23;
  border-radius: 14px;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.18);
  overflow: hidden;
}
.output-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  background: #23262e;
  border-bottom: 1px solid rgba(255, 255, 255, 0.06);
}
.output-meta {
  display: flex;
  align-items: center;
  gap: 10px;
}
.exit {
  font-size: 12px;
  font-weight: 600;
  padding: 2px 10px;
  border-radius: 999px;
}
.ex-ok { background: rgba(52, 199, 89, 0.18); color: #4cd964; }
.ex-err { background: rgba(255, 59, 48, 0.18); color: #ff6b60; }
.ex-unknown { background: rgba(255, 149, 0, 0.18); color: #ffb340; }
.ts {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.4);
}
.copy-mini {
  border: none;
  background: rgba(255, 255, 255, 0.1);
  color: #cfcfcf;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.18s;
}
.copy-mini:hover {
  background: rgba(0, 122, 255, 0.3);
  color: #fff;
}
.output-body {
  margin: 0;
  padding: 14px;
  max-height: 320px;
  overflow: auto;
  color: #d6d6d6;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, "Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", monospace;
  font-size: 12.5px;
  line-height: 1.55;
  white-space: pre-wrap;
  word-break: break-all;
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.25) transparent;
}
.output-body::-webkit-scrollbar {
  width: 7px;
  height: 7px;
}
.output-body::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.25);
  border-radius: 999px;
}
.output-body::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.4);
}

/* 已保存命令 */
.saved-block {
  margin-top: 18px;
}
.saved-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  color: #555;
  padding: 0 4px 8px;
}
.saved-head b { color: #007aff; }
.clear-all {
  border: none;
  background: transparent;
  color: #ff3b30;
  font-size: 12px;
  cursor: pointer;
}
.saved-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.saved-item {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(255, 255, 255, 0.45);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 12px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 9px 12px;
  transition: all 0.2s;
}
.saved-item:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
}
.si-main {
  flex: 1;
  min-width: 0;
  cursor: pointer;
}
.si-name {
  font-size: 13px;
  font-weight: 600;
  color: #1d1d1f;
}
.si-cmd {
  font-size: 12px;
  color: #666;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  margin-top: 2px;
}
.si-cwd {
  font-size: 11px;
  color: #999;
  margin-top: 2px;
}
.si-actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}
.mini-btn {
  border: none;
  background: rgba(120, 120, 128, 0.1);
  color: #555;
  font-size: 12px;
  padding: 5px 10px;
  border-radius: 9px;
  cursor: pointer;
  transition: all 0.18s;
}
.mini-btn:hover {
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
}
.mini-btn.run {
  background: rgba(0, 122, 255, 0.14);
  color: #007aff;
  font-weight: 600;
}
.mini-btn.del:hover {
  background: rgba(255, 59, 48, 0.12);
  color: #ff3b30;
}
.saved-empty {
  font-size: 12.5px;
  color: rgba(60, 60, 67, 0.35);
  padding: 16px 4px;
  text-align: center;
}

/* spinner */
.spinner-sm {
  width: 14px;
  height: 14px;
  border: 2px solid rgba(255, 255, 255, 0.4);
  border-top-color: #fff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
