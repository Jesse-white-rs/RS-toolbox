<template>
  <TwoPage title="API请求工具">
    <div class="api-layout">
      <!-- 左侧：接口列表 -->
      <div class="api-sidebar">
        <div class="sidebar-header">
          <button class="new-btn" @click="newRequest">
            <svg viewBox="0 0 20 20" fill="none" width="14" height="14">
              <path
                d="M10 4v12M4 10h12"
                stroke="currentColor"
                stroke-width="1.8"
                stroke-linecap="round"
              />
            </svg>
            新建接口
          </button>
        </div>
        <div class="api-list">
          <div
            v-for="(item, i) in savedList"
            :key="item.id"
            class="api-item"
            :class="{ active: item.id === activeId }"
            @click="loadSaved(item)"
            :title="item.method + ' ' + item.url"
          >
            <span :class="['item-method', item.method.toLowerCase()]">{{
              item.method
            }}</span>
            <span class="item-name">{{ item.name }}</span>
            <span class="item-del" title="删除" @click.stop="deleteSaved(i)"
              >×</span
            >
          </div>
          <div v-if="!savedList.length" class="api-empty">暂无保存的接口</div>
        </div>
      </div>

      <!-- 右侧：接口设置 + 输出 -->
      <div class="api-panel">
        <!-- 请求行：方法 + URL + 发送/保存 -->
        <div class="glass-card req-line-card">
          <div class="req-line">
            <input
              v-model="url"
              type="text"
              api.exam
              class="url-input"
              placeholder="api.example.com/path"
              spellcheck="false"
              @keydown.enter="sendRequest"
            />
            <button
              class="send-btn"
              :disabled="sending || !url.trim()"
              @click="sendRequest"
            >
              <svg
                v-if="!sending"
                viewBox="0 0 20 20"
                fill="none"
                width="15"
                height="15"
              >
                <path
                  d="M17 10l-14-7 4 7-4 7 14-7z"
                  stroke="currentColor"
                  stroke-width="1.5"
                  stroke-linejoin="round"
                />
              </svg>
              <span>{{ sending ? "请求中..." : "发送" }}</span>
            </button>
            <button
              class="save-btn"
              title="保存此接口"
              @click="openSave"
              :disabled="!url.trim()"
            >
              <svg viewBox="0 0 20 20" fill="none" width="15" height="15">
                <path
                  d="M4 4a2 2 0 012-2h7l3 3v11a2 2 0 01-2 2H6a2 2 0 01-2-2V4z"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
                <path
                  d="M7 2v4h6V2M7 17v-5h6v5"
                  stroke="currentColor"
                  stroke-width="1.5"
                />
              </svg>
              <span>保存</span>
            </button>
          </div>

          <!-- 保存命名弹层 -->
          <div v-if="showSave" class="save-pop">
            <input
              ref="saveNameRef"
              v-model="saveName"
              type="text"
              class="save-name-input"
              placeholder="给接口起个名字..."
              @keydown.enter="confirmSave"
              @keydown.esc="showSave = false"
            />
            <button class="pop-btn ok" @click="confirmSave">保存</button>
            <button class="pop-btn" @click="showSave = false">取消</button>
          </div>
        </div>

        <!-- 统一分段控制器：请求方式 / 请求头 / 请求体 -->
        <div class="seg-ctrl">
          <div
            class="seg-track"
            :style="{ '--idx': tabIndex, '--count': tabs.length }"
          >
            <div class="seg-thumb"></div>
            <button
              v-for="t in tabs"
              :key="t.value"
              :class="['seg-btn', { active: tab === t.value }]"
              @click="tab = t.value"
            >
              {{ t.label }}
            </button>
          </div>
        </div>

        <!-- 请求方式切换 -->
        <div v-show="tab === 'method'" class="glass-card cfg-card method-card">
          <div class="card-topbar">
            <span class="card-label">请求方式</span>
            <span class="topbar-actions">
              <span :class="['status-chip', 'mchip-' + method.toLowerCase()]">{{
                method
              }}</span>
            </span>
          </div>
          <div class="method-grid">
            <button
              v-for="m in methods"
              :key="m"
              :class="[
                'method-pill',
                'm-' + m.toLowerCase(),
                { active: method === m },
              ]"
              @click="method = m"
            >
              {{ m }}
            </button>
          </div>

          <!-- 协议选择（自定义美化下拉框） -->
          <div class="proto-row">
            <span class="proto-label">协议前缀</span>
            <div class="proto-wrap">
              <div
                v-if="protoOpen"
                class="proto-backdrop"
                @click="protoOpen = false"
              ></div>
              <div
                class="proto-select"
                :class="{ open: protoOpen }"
                @click="protoOpen = !protoOpen"
              >
                <span class="proto-value">{{ protocol }}://</span>
                <svg
                  class="proto-caret"
                  viewBox="0 0 20 20"
                  fill="none"
                  width="14"
                  height="14"
                >
                  <path
                    d="M5 8l5 5 5-5"
                    stroke="currentColor"
                    stroke-width="1.6"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <div v-if="protoOpen" class="proto-pop">
                  <div
                    v-for="p in protocols"
                    :key="p"
                    :class="['proto-opt', { active: protocol === p }]"
                    @click.stop="setProto(p)"
                  >
                    <span class="proto-opt-text">{{ p }}://</span>
                    <svg
                      v-if="protocol === p"
                      viewBox="0 0 20 20"
                      fill="none"
                      width="14"
                      height="14"
                    >
                      <path
                        d="M4 10l4 4 8-9"
                        stroke="currentColor"
                        stroke-width="1.8"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
            <span class="proto-hint">URL 无需手写协议，发送时自动补上</span>
          </div>
        </div>

        <!-- Headers 编辑 -->
        <div v-show="tab === 'headers'" class="glass-card cfg-card headers-card">
          <div class="card-topbar">
            <span class="card-label">请求头</span>
            <div class="topbar-actions">
              <button class="icon-btn" @click="addHeader" title="添加一行">
                <svg viewBox="0 0 20 20" fill="none">
                  <path
                    d="M10 4v12M4 10h12"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                  />
                </svg>
                <span>添加</span>
              </button>
            </div>
          </div>
          <!-- 常用请求头快捷插入 -->
          <div class="quick-headers">
            <span class="quick-label">常用：</span>
            <button
              v-for="q in quickHeaders"
              :key="q.key"
              class="quick-chip"
              :class="{ used: hasHeader(q.key) }"
              :disabled="hasHeader(q.key)"
              :title="hasHeader(q.key) ? '已添加' : '点击添加 ' + q.key"
              @click="addQuickHeader(q.key)"
            >
              {{ q.key }}
            </button>
          </div>
          <div class="kv-rows">
            <div v-if="activeSuggest !== null" class="hdr-backdrop" @click="activeSuggest = null"></div>
            <div v-for="(h, i) in headers" :key="i" class="kv-row">
              <div class="kv-key-wrap">
                <input
                  v-model="h.key"
                  class="kv-input"
                  placeholder="Header 名称"
                  spellcheck="false"
                  autocomplete="off"
                  @focus="openSuggest(i)"
                  @input="openSuggest(i)"
                  @keydown.esc="activeSuggest = null"
                  @keydown.down.prevent="moveSuggest(1)"
                  @keydown.up.prevent="moveSuggest(-1)"
                  @keydown.enter.prevent="pickSuggest(i, headerSuggestions(i)[suggestCursor] || '')"
                />
              </div>
              <div class="kv-val-wrap">
                <input
                  v-model="h.value"
                  class="kv-input val"
                  placeholder="值"
                  spellcheck="false"
                />
                <button
                  v-if="h.key.trim().toLowerCase() === 'user-agent'"
                  class="ua-rand"
                  title="随机生成一个 User-Agent"
                  @click="randomizeUA(i)"
                >
                  <svg viewBox="0 0 20 20" fill="none" width="15" height="15">
                    <rect x="3" y="3" width="6" height="6" rx="1.5" stroke="currentColor" stroke-width="1.4" />
                    <rect x="11" y="11" width="6" height="6" rx="1.5" stroke="currentColor" stroke-width="1.4" />
                    <circle cx="6" cy="6" r="1" fill="currentColor" />
                    <circle cx="14" cy="14" r="1" fill="currentColor" />
                  </svg>
                </button>
              </div>
              <button class="kv-del" title="删除" @click="headers.splice(i, 1)">
                <svg viewBox="0 0 20 20" fill="none">
                  <path
                    d="M6 6l8 8M14 6l-8 8"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                  />
                </svg>
              </button>
              <div v-if="activeSuggest === i" class="hdr-suggest">
                <div
                  v-for="(s, si) in headerSuggestions(i)"
                  :key="s"
                  :class="['hdr-opt', { hl: si === suggestCursor }]"
                  @mouseenter="suggestCursor = si"
                  @mousedown.prevent="pickSuggest(i, s)"
                >
                  <span class="hdr-opt-name">{{ s }}</span>
                  <span v-if="quickHeaders.find((q) => q.key === s)" class="hdr-opt-tag">常用</span>
                </div>
                <div v-if="!headerSuggestions(i).length" class="hdr-opt empty">
                  无匹配项
                </div>
              </div>
            </div>
            <div v-if="!headers.length" class="kv-empty">
              暂无请求头，点击「添加」新增
            </div>
          </div>
        </div>

        <!-- Body 编辑 -->
        <div v-show="tab === 'body'" class="glass-card cfg-card">
          <div class="card-topbar">
            <span class="card-label">请求体（JSON）</span>
            <div class="topbar-actions">
              <span class="char-count">{{ body.length }} 字符</span>
              <button
                class="icon-btn"
                @click="formatBody"
                title="格式化"
                :disabled="!body.trim()"
              >
                <svg viewBox="0 0 20 20" fill="none">
                  <path
                    d="M4 6h12M4 10h8M4 14h10"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                  />
                </svg>
                <span>格式化</span>
              </button>
              <button
                class="icon-btn"
                @click="body = ''"
                title="清空"
                :disabled="!body"
              >
                <svg viewBox="0 0 20 20" fill="none">
                  <path
                    d="M5 5l10 10M15 5L5 15"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                  />
                </svg>
              </button>
            </div>
          </div>
          <textarea
            v-model="body"
            class="glass-textarea body-area"
            placeholder='{ "key": "value" }'
            spellcheck="false"
          ></textarea>
        </div>

        <!-- 响应区 -->
        <div class="glass-card resp-card" :class="{ 'has-error': respError }">
          <div class="card-topbar">
            <span class="card-label">响应</span>
            <div class="topbar-actions">
              <span
                v-if="respStatus !== null"
                :class="['status-chip', statusClass]"
                >{{ respStatus }} {{ respStatusText }}</span
              >
              <span v-if="respTime !== null" class="char-count"
                >{{ respTime }} ms</span
              >
              <span v-if="respBody" class="char-count"
                >{{ respBody.length }} 字符</span
              >
              <button
                class="icon-btn copy-btn"
                @click="copyResp"
                :disabled="!respBody"
                title="复制响应"
              >
                <svg viewBox="0 0 20 20" fill="none">
                  <rect
                    x="8"
                    y="2"
                    width="10"
                    height="12"
                    rx="2"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                  <rect
                    x="2"
                    y="6"
                    width="10"
                    height="12"
                    rx="2"
                    stroke="currentColor"
                    stroke-width="1.5"
                  />
                </svg>
                <span>{{ copied ? "已复制" : "复制" }}</span>
              </button>
            </div>
          </div>
          <div v-if="respError" class="error-display">
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none">
              <circle
                cx="10"
                cy="10"
                r="8"
                stroke="currentColor"
                stroke-width="1.5"
              />
              <path
                d="M10 6v5"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
              />
              <circle cx="10" cy="14" r="1" fill="currentColor" />
            </svg>
            <span>{{ respError }}</span>
          </div>
          <textarea
            v-else
            readonly
            :value="respBody"
            class="glass-textarea output resp-area"
            placeholder="-- 响应结果将在此显示 --"
            spellcheck="false"
          ></textarea>
        </div>
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

type Method = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

interface HeaderRow {
  key: string;
  value: string;
}

interface SavedReq {
  id: string;
  name: string;
  method: Method;
  url: string;
  headers: HeaderRow[];
  body: string;
}

const STORAGE_KEY = "apiToolSavedRequests";

const methods: Method[] = ["GET", "POST", "PUT", "DELETE", "PATCH"];
const method = ref<Method>("POST");
const url = ref("");
const protocols = ["https", "http"] as const;
const protocol = ref<"https" | "http">("https");
const protoOpen = ref(false);
const headers = ref<HeaderRow[]>([
  { key: "Content-Type", value: "application/json" },
]);
const body = ref("");

// 自动补全协议前缀
function fullUrl(): string {
  const raw = url.value.trim();
  if (!raw) return raw;
  if (/^https?:\/\//i.test(raw)) return raw;
  return `${protocol.value}://${raw}`;
}
function setProto(p: "https" | "http") {
  protocol.value = p;
  protoOpen.value = false;
}
// 从已带协议的 URL 反推协议
function syncProtocolFromUrl() {
  const m = url.value.match(/^(https?):\/\//i);
  if (m) protocol.value = m[1].toLowerCase() as "https" | "http";
}

const tabs = [
  { value: "method", label: "请求方式" },
  { value: "headers", label: "请求头" },
  { value: "body", label: "请求体" },
];
const tab = ref("method");
const tabIndex = computed(() => tabs.findIndex((t) => t.value === tab.value));

const sending = ref(false);
const respStatus = ref<number | null>(null);
const respStatusText = ref("");
const respTime = ref<number | null>(null);
const respBody = ref("");
const respError = ref("");
const copied = ref(false);

// ============ 已保存接口 ============
const savedList = ref<SavedReq[]>([]);
const activeId = ref("");
const showSave = ref(false);
const saveName = ref("");
const saveNameRef = ref<HTMLInputElement | null>(null);

function loadStore() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) savedList.value = arr;
    }
  } catch {
    savedList.value = [];
  }
}
function persistStore() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedList.value));
  } catch {
    /* 忽略 */
  }
}

// 新建接口：清空当前设置
function newRequest() {
  activeId.value = "";
  method.value = "POST";
  url.value = "";
  protocol.value = "https";
  protoOpen.value = false;
  headers.value = [{ key: "Content-Type", value: "application/json" }];
  body.value = "";
  showSave.value = false;
}

function openSave() {
  showSave.value = true;
  // 默认名字：沿用当前已加载接口名或取 URL 尾段
  const cur = savedList.value.find((s) => s.id === activeId.value);
  saveName.value = cur
    ? cur.name
    : url.value.split("/").filter(Boolean).pop() || "未命名接口";
  nextTick(() => saveNameRef.value?.select());
}

function confirmSave() {
  const name = saveName.value.trim();
  if (!name) return;
  const data = {
    name,
    method: method.value,
    url: fullUrl(),
    headers: headers.value.filter((h) => h.key.trim()).map((h) => ({ ...h })),
    body: body.value,
  };
  const idx = savedList.value.findIndex((s) => s.id === activeId.value);
  if (idx >= 0 && savedList.value[idx].name === name) {
    // 覆盖当前加载的接口
    savedList.value[idx] = { ...savedList.value[idx], ...data };
  } else {
    const item: SavedReq = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      ...data,
    };
    savedList.value.push(item);
    activeId.value = item.id;
  }
  persistStore();
  showSave.value = false;
}

function loadSaved(item: SavedReq) {
  activeId.value = item.id;
  method.value = item.method;
  url.value = item.url;
  syncProtocolFromUrl();
  headers.value = item.headers.map((h) => ({ ...h }));
  body.value = item.body;
  tab.value = item.body ? "body" : "headers";
}

function deleteSaved(i: number) {
  const wasActive = savedList.value[i].id === activeId.value;
  savedList.value.splice(i, 1);
  if (wasActive) {
    activeId.value = "";
    respBody.value = "";
    respError.value = "";
    respStatus.value = null;
  }
  persistStore();
}

// ============ 请求 ============
const API_BASE = "http://127.0.0.1:1494";

function addHeader() {
  headers.value.push({ key: "", value: "" });
}

// 常用请求头（点击快捷插入，带合理默认值）
const DEFAULT_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 " +
  "(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
const quickHeaders: { key: string; value: string }[] = [
  { key: "User-Agent", value: DEFAULT_UA },
  { key: "Accept", value: "application/json, text/plain, */*" },
  { key: "Accept-Language", value: "zh-CN,zh;q=0.9,en;q=0.8" },
  { key: "Accept-Encoding", value: "gzip, deflate, br" },
  { key: "Authorization", value: "Bearer " },
  { key: "Content-Type", value: "application/json" },
  { key: "Cookie", value: "" },
  { key: "Referer", value: "" },
  { key: "Origin", value: "" },
  { key: "Cache-Control", value: "no-cache" },
  { key: "Pragma", value: "no-cache" },
  { key: "Connection", value: "keep-alive" },
];

function hasHeader(key: string): boolean {
  return headers.value.some((h) => h.key.trim().toLowerCase() === key.toLowerCase());
}
function addQuickHeader(key: string) {
  if (hasHeader(key)) return;
  const q = quickHeaders.find((x) => x.key === key);
  headers.value.push({ key, value: q ? q.value : "" });
}

// Header 名称自定义美化下拉
const activeSuggest = ref<number | null>(null);
const suggestCursor = ref(0);
function openSuggest(i: number) {
  activeSuggest.value = i;
  suggestCursor.value = 0;
}
// 过滤：按输入子串匹配，排除其他行已使用的 key（避免重复）
function headerSuggestions(i: number): string[] {
  const q = headers.value[i]?.key.trim().toLowerCase() || "";
  return quickHeaders
    .map((x) => x.key)
    .filter((k) => {
      if (q && !k.toLowerCase().includes(q)) return false;
      const usedByOther = headers.value.some(
        (h, j) => j !== i && h.key.trim().toLowerCase() === k.toLowerCase()
      );
      return !usedByOther;
    });
}
function moveSuggest(dir: number) {
  if (activeSuggest.value === null) return;
  const list = headerSuggestions(activeSuggest.value);
  if (!list.length) return;
  suggestCursor.value =
    (suggestCursor.value + dir + list.length) % list.length;
}
function pickSuggest(i: number, s: string) {
  if (!s) return;
  const h = headers.value[i];
  h.key = s;
  // 若值为空，自动填入该常用头的默认值
  const def = quickHeaders.find((x) => x.key === s);
  if (def && !h.value.trim()) h.value = def.value;
  activeSuggest.value = null;
}

// User-Agent 随机模式
function randInt(a: number, b: number): number {
  return Math.floor(Math.random() * (b - a + 1)) + a;
}
const UA_TEMPLATES: ((v: number) => string)[] = [
  (v) =>
    `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Safari/537.36`,
  (_v) =>
    `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.${randInt(0, 5)} Safari/605.1.15`,
  (v) =>
    `Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:${v}.0) Gecko/20100101 Firefox/${v}.0`,
  (v) =>
    `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Safari/537.36`,
  (_v) =>
    `Mozilla/5.0 (iPhone; CPU iPhone OS 17_${randInt(0, 5)} like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1`,
  (v) =>
    `Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${v}.0.0.0 Mobile Safari/537.36`,
];
function randomizeUA(i: number) {
  const tpl = UA_TEMPLATES[randInt(0, UA_TEMPLATES.length - 1)];
  headers.value[i].value = tpl(randInt(110, 126));
}

function formatBody() {
  try {
    body.value = JSON.stringify(JSON.parse(body.value), null, 2);
  } catch {
    /* 非 JSON 时不处理 */
  }
}

// 尽量美化 JSON 文本
function prettify(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

async function sendRequest() {
  const target = fullUrl();
  if (!target || sending.value) return;
  sending.value = true;
  respStatus.value = null;
  respStatusText.value = "";
  respTime.value = null;
  respBody.value = "";
  respError.value = "";

  // 经后端代理转发，绕开浏览器跨域(CORS)限制
  const payload = {
    method: method.value,
    url: target,
    headers: headers.value.filter((h) => h.key.trim()),
    body: method.value !== "GET" ? body.value : "",
  };

  const t0 = performance.now();
  try {
    const resp = await fetch(`${API_BASE}/api/rtools/http-proxy`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    respTime.value = Math.round(performance.now() - t0);
    const data = await resp.json();
    if (!data.success) {
      respError.value = data.message || "请求失败";
      return;
    }
    respStatus.value = data.status;
    respStatusText.value = data.statusText || "";
    let out = data.body ?? "";
    if (data.truncated) {
      out += `\n\n…（响应过大，已截断显示前 ${Math.round((data.size || 0) / 1024)} KB）`;
    }
    respBody.value = prettify(out);
  } catch (e: any) {
    respTime.value = Math.round(performance.now() - t0);
    respError.value = "请求失败：" + (e?.message || String(e));
  } finally {
    sending.value = false;
  }
}

const statusClass = computed(() => {
  const s = respStatus.value;
  if (s === null) return "";
  if (s >= 200 && s < 300) return "ok";
  if (s >= 300 && s < 400) return "redirect";
  return "err";
});

const copyResp = async () => {
  if (!respBody.value) return;
  try {
    await navigator.clipboard.writeText(respBody.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 1800);
  } catch {}
};

onMounted(loadStore);
</script>

<style scoped>
/* ===== 整体两栏布局 ===== */
.api-layout {
  padding-top: 10px;
  padding-bottom: 10px;
  display: flex;
  gap: 12px;
  height: 100%;
  min-height: 0;
}

/* ===== 左侧接口列表 ===== */
.api-sidebar {
  width: 240px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.7),
    rgba(255, 255, 255, 0.5)
  );
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border-radius: 20px;
  border: 1px solid rgba(255, 255, 255, 0.55);
  box-shadow:
    0 4px 14px rgba(0, 0, 0, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
  overflow: hidden;
}
.sidebar-header {
  flex-shrink: 0;
}
.new-btn {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 9px 12px;
  border: none;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 500;
  color: #fff;
  background: linear-gradient(180deg, #6fb1ff, #007aff);
  box-shadow: 0 4px 10px rgba(0, 122, 255, 0.25);
  cursor: pointer;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease;
}
.new-btn:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 14px rgba(0, 122, 255, 0.35);
}
.new-btn:active {
  transform: scale(0.97);
}
.api-list {
  flex: 1;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.api-list::-webkit-scrollbar {
  width: 6px;
}
.api-list::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.12);
  border-radius: 6px;
}
.api-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 12px;
  cursor: pointer;
  transition: background 0.15s ease;
  background: rgba(255, 255, 255, 0.4);
  border: 0.5px solid rgba(255, 255, 255, 0.6);
}
.api-item:hover {
  background: rgba(0, 0, 0, 0.04);
}
.api-item.active {
  background: rgba(0, 122, 255, 0.12);
  border-color: rgba(0, 122, 255, 0.3);
}
.item-method {
  flex-shrink: 0;
  font-size: 10px;
  font-weight: 700;
  padding: 2px 6px;
  border-radius: 6px;
  letter-spacing: 0.02em;
}
.item-method.get {
  color: #34c759;
  background: rgba(52, 199, 89, 0.12);
}
.item-method.post {
  color: #007aff;
  background: rgba(0, 122, 255, 0.1);
}
.item-method.put {
  color: #ff9500;
  background: rgba(255, 149, 0, 0.12);
}
.item-method.delete {
  color: #ff3b30;
  background: rgba(255, 59, 48, 0.1);
}
.item-method.patch {
  color: #af52de;
  background: rgba(175, 82, 222, 0.1);
}
.item-name {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  color: #1c1c1e;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.api-item.active .item-name {
  color: #007aff;
  font-weight: 600;
}
.item-del {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  line-height: 16px;
  text-align: center;
  border-radius: 50%;
  color: #bbb;
  font-size: 16px;
  opacity: 0;
  transition:
    opacity 0.15s ease,
    background 0.15s ease,
    color 0.15s ease;
}
.api-item:hover .item-del {
  opacity: 1;
}
.item-del:hover {
  background: rgba(255, 59, 48, 0.12);
  color: #ff3b30;
}
.api-empty {
  text-align: center;
  color: #b0b0b5;
  font-size: 12px;
  padding: 20px 0;
}

/* ===== 右侧设置 + 输出 ===== */
.api-panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  overflow-y: auto;
  padding-right: 2px;
}
.api-panel::-webkit-scrollbar {
  width: 6px;
}
.api-panel::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.12);
  border-radius: 6px;
}

/* ===== 液态玻璃卡片（同 JSONFormatter） ===== */
.glass-card {
  display: flex;
  flex-direction: column;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 18px;
  border: 0.5px solid rgba(255, 255, 255, 0.75);
  box-shadow:
    0 4px 24px rgba(0, 0, 0, 0.07),
    0 1px 4px rgba(0, 0, 0, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
  overflow: hidden;
  transition: box-shadow 0.2s;
}
.glass-card:focus-within {
  box-shadow:
    0 4px 32px rgba(0, 122, 255, 0.14),
    0 1px 4px rgba(0, 0, 0, 0.05),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
  border-color: rgba(0, 122, 255, 0.25);
}
.glass-card.has-error {
  border-color: rgba(255, 59, 48, 0.3);
  box-shadow:
    0 4px 24px rgba(255, 59, 48, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
}

/* ===== 请求行 ===== */
.req-line-card {
  overflow: visible;
  position: relative;
}
.req-line {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
}
/* 请求方式切换：卡片内方法药丸 */
.method-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  padding: 16px 14px;
}
.method-pill {
  flex: 1;
  min-width: 72px;
  padding: 11px 12px;
  border: 1px solid rgba(120, 120, 128, 0.18);
  border-radius: 12px;
  background: rgba(120, 120, 128, 0.06);
  color: rgba(60, 60, 67, 0.6);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
}
.method-pill:hover {
  background: rgba(120, 120, 128, 0.12);
}
.method-pill.active {
  color: #fff;
  border-color: transparent;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
}
.method-pill.m-get.active {
  background: #34c759;
  box-shadow: 0 4px 12px rgba(52, 199, 89, 0.35);
}
.method-pill.m-post.active {
  background: #007aff;
  box-shadow: 0 4px 12px rgba(0, 122, 255, 0.35);
}
.method-pill.m-put.active {
  background: #ff9500;
  box-shadow: 0 4px 12px rgba(255, 149, 0, 0.35);
}
.method-pill.m-delete.active {
  background: #ff3b30;
  box-shadow: 0 4px 12px rgba(255, 59, 48, 0.35);
}
.method-pill.m-patch.active {
  background: #af52de;
  box-shadow: 0 4px 12px rgba(175, 82, 222, 0.35);
}

/* 请求方式卡片内的当前方法徽标 */
.status-chip.mchip-get {
  color: #34c759;
  background: rgba(52, 199, 89, 0.12);
}
.status-chip.mchip-post {
  color: #007aff;
  background: rgba(0, 122, 255, 0.1);
}
.status-chip.mchip-put {
  color: #ff9500;
  background: rgba(255, 149, 0, 0.12);
}
.status-chip.mchip-delete {
  color: #ff3b30;
  background: rgba(255, 59, 48, 0.1);
}
.status-chip.mchip-patch {
  color: #af52de;
  background: rgba(175, 82, 222, 0.1);
}

/* ===== 协议前缀自定义下拉框 ===== */
.proto-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 0 14px 16px;
}
.proto-label {
  font-size: 12px;
  font-weight: 600;
  color: rgba(60, 60, 67, 0.5);
}
.proto-wrap {
  position: relative;
}
.proto-backdrop {
  position: fixed;
  inset: 0;
  z-index: 20;
}
.proto-select {
  position: relative;
  z-index: 21;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 116px;
  padding: 9px 12px;
  border: 0.5px solid rgba(0, 122, 255, 0.25);
  border-radius: 11px;
  background: rgba(255, 255, 255, 0.85);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  font-size: 13px;
  font-weight: 600;
  color: #1c1c1e;
  cursor: pointer;
  transition:
    border-color 0.18s,
    box-shadow 0.18s;
  user-select: none;
}
.proto-select:hover {
  border-color: rgba(0, 122, 255, 0.45);
}
.proto-select.open {
  border-color: #007aff;
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.15);
}
.proto-value {
  flex: 1;
  font-family: "SF Mono", "Menlo", "Monaco", Consolas, monospace;
  color: #007aff;
}
.proto-caret {
  flex-shrink: 0;
  color: rgba(60, 60, 67, 0.45);
  transition: transform 0.2s ease;
}
.proto-select.open .proto-caret {
  transform: rotate(180deg);
}
.proto-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  min-width: 100%;
  padding: 5px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 0.5px solid rgba(255, 255, 255, 0.8);
  box-shadow:
    0 8px 28px rgba(0, 0, 0, 0.16),
    0 2px 6px rgba(0, 0, 0, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
  z-index: 22;
  animation: protoPop 0.16s ease;
}
@keyframes protoPop {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.proto-opt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 10px;
  border-radius: 9px;
  font-size: 13px;
  font-family: "SF Mono", "Menlo", "Monaco", Consolas, monospace;
  color: rgba(60, 60, 67, 0.8);
  cursor: pointer;
  transition:
    background 0.14s,
    color 0.14s;
}
.proto-opt:hover {
  background: rgba(0, 122, 255, 0.08);
}
.proto-opt.active {
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
  font-weight: 700;
}
.proto-hint {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.35);
}

/* 请求方式卡片需放开溢出，使协议下拉列表不被裁切 */
.glass-card.method-card {
  overflow: visible;
  position: relative;
  z-index: 5;
}
.glass-card.method-card:focus-within {
  z-index: 6;
}
.url-input {
  flex: 1;
  min-width: 0;
  padding: 9px 12px;
  border: none;
  outline: none;
  border-radius: 10px;
  background: rgba(120, 120, 128, 0.08);
  font-size: 13px;
  font-family: "SF Mono", "Menlo", "Monaco", Consolas, monospace;
  color: #1c1c1e;
}
.url-input::placeholder {
  color: rgba(60, 60, 67, 0.3);
}
.send-btn,
.save-btn {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 14px;
  border: none;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.send-btn {
  background: #007aff;
  color: #fff;
  box-shadow: 0 2px 8px rgba(0, 122, 255, 0.3);
}
.send-btn:hover:not(:disabled) {
  background: #0071eb;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 122, 255, 0.35);
}
.send-btn:active:not(:disabled) {
  transform: scale(0.96);
}
.send-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.save-btn {
  background: rgba(0, 122, 255, 0.08);
  color: #007aff;
}
.save-btn:hover:not(:disabled) {
  background: rgba(0, 122, 255, 0.15);
}
.save-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* 保存命名弹层 */
.save-pop {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px 10px;
}
.save-name-input {
  flex: 1;
  min-width: 0;
  padding: 8px 12px;
  border: 0.5px solid rgba(0, 122, 255, 0.3);
  outline: none;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.8);
  font-size: 13px;
  color: #1c1c1e;
}
.pop-btn {
  flex-shrink: 0;
  padding: 7px 14px;
  border: none;
  border-radius: 9px;
  background: rgba(120, 120, 128, 0.12);
  color: rgba(60, 60, 67, 0.7);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s;
}
.pop-btn.ok {
  background: #007aff;
  color: #fff;
}
.pop-btn:hover {
  filter: brightness(0.96);
}

/* ===== iOS 26 分段控制器（同 JSONFormatter） ===== */
.seg-ctrl {
  display: flex;
  justify-content: center;
}
.seg-track {
  position: relative;
  display: inline-flex;
  background: rgba(120, 120, 128, 0.12);
  border-radius: 12px;
  padding: 3px;
  gap: 0;
}
.seg-thumb {
  position: absolute;
  top: 3px;
  bottom: 3px;
  left: 3px;
  width: calc((100% - 6px) / var(--count, 2));
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border-radius: 9px;
  box-shadow:
    0 2px 8px rgba(0, 0, 0, 0.12),
    0 1px 2px rgba(0, 0, 0, 0.08),
    inset 0 0.5px 0 rgba(255, 255, 255, 0.9);
  transform: translateX(calc(var(--idx, 0) * 100%));
  transition: transform 0.28s cubic-bezier(0.34, 1.4, 0.64, 1);
}
.seg-btn {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 72px;
  padding: 7px 14px;
  border: none;
  background: transparent;
  color: rgba(60, 60, 67, 0.6);
  font-size: 13px;
  font-weight: 500;
  border-radius: 9px;
  cursor: pointer;
  transition: color 0.2s;
  white-space: nowrap;
}
.seg-btn.active {
  color: #1c1c1e;
  font-weight: 600;
}

/* ===== 卡片顶栏（同 JSONFormatter） ===== */
.card-topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px 6px;
  border-bottom: 0.5px solid rgba(0, 0, 0, 0.06);
}
.card-label {
  font-size: 11px;
  font-weight: 600;
  color: rgba(60, 60, 67, 0.45);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
.topbar-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.char-count {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.35);
  font-variant-numeric: tabular-nums;
}

/* 响应状态码 */
.status-chip {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 7px;
}
.status-chip.ok {
  color: #34c759;
  background: rgba(52, 199, 89, 0.12);
}
.status-chip.redirect {
  color: #ff9500;
  background: rgba(255, 149, 0, 0.12);
}
.status-chip.err {
  color: #ff3b30;
  background: rgba(255, 59, 48, 0.1);
}

/* ===== 图标按钮（同 JSONFormatter） ===== */
.icon-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 8px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: rgba(60, 60, 67, 0.5);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.15s;
}
.icon-btn svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}
.icon-btn:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.06);
  color: rgba(60, 60, 67, 0.9);
}
.icon-btn:active:not(:disabled) {
  transform: scale(0.93);
}
.icon-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
.copy-btn {
  background: rgba(0, 122, 255, 0.08);
  color: #007aff;
  padding: 4px 10px;
  border-radius: 8px;
}
.copy-btn:hover:not(:disabled) {
  background: rgba(0, 122, 255, 0.15);
  color: #007aff;
}

/* ===== Headers 键值对 ===== */
.cfg-card {
  min-height: 120px;
}
/* 请求头卡片放开溢出，避免自定义下拉被裁切 */
.glass-card.headers-card {
  overflow: visible;
  position: relative;
  z-index: 5;
}
.glass-card.headers-card:focus-within {
  z-index: 6;
}
/* 常用请求头快捷栏 */
.quick-headers {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 0 14px 12px;
  border-bottom: 0.5px solid rgba(120, 120, 128, 0.12);
  margin-bottom: 4px;
}
.quick-label {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.4);
  margin-right: 2px;
}
.quick-chip {
  padding: 4px 9px;
  border: 0.5px solid rgba(0, 122, 255, 0.25);
  border-radius: 999px;
  background: rgba(0, 122, 255, 0.05);
  color: #007aff;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}
.quick-chip:hover:not(:disabled) {
  background: rgba(0, 122, 255, 0.12);
  border-color: rgba(0, 122, 255, 0.45);
}
.quick-chip.used {
  border-color: rgba(120, 120, 128, 0.18);
  background: rgba(120, 120, 128, 0.06);
  color: rgba(60, 60, 67, 0.35);
  cursor: default;
}
.kv-rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
}
.kv-row {
  display: flex;
  align-items: center;
  gap: 8px;
  position: relative;
}
.kv-key-wrap,
.kv-val-wrap {
  position: relative;
  min-width: 0;
}
.kv-key-wrap {
  flex: 1;
}
.kv-val-wrap {
  flex: 1.6;
  display: flex;
  align-items: center;
  gap: 6px;
}
.kv-input {
  width: 80%;
  min-width: 0;
  padding: 7px 10px;
  border: none;
  outline: none;
  border-radius: 9px;
  background: rgba(120, 120, 128, 0.08);
  font-size: 12px;
  font-family: "SF Mono", "Menlo", "Monaco", Consolas, monospace;
  color: #1c1c1e;
  transition: box-shadow 0.15s;
}
.kv-input:focus {
  box-shadow: 0 0 0 2px rgba(0, 122, 255, 0.2);
}
.kv-input.val {
  flex: 1;
}
.kv-input::placeholder {
  color: rgba(60, 60, 67, 0.3);
}

/* Header 名称自定义美化下拉 */
.hdr-backdrop {
  position: fixed;
  inset: 0;
  z-index: 18;
}
.hdr-suggest {
  position: absolute;
  top: calc(100% + 5px);
  left: 0;
  right: 0;
  min-width: 100%;
  max-height: 240px;
  overflow-y: auto;
  padding: 5px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.92);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 0.5px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.16), 0 2px 6px rgba(0, 0, 0, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
  z-index: 22;
  animation: hdrPop 0.15s ease;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.18) transparent;
}
@keyframes hdrPop {
  from { opacity: 0; transform: translateY(-4px); }
  to { opacity: 1; transform: translateY(0); }
}
.hdr-suggest::-webkit-scrollbar {
  width: 7px;
}
.hdr-suggest::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.16);
  border-radius: 7px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.hdr-opt {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 9px;
  font-size: 12px;
  font-family: "SF Mono", "Menlo", "Monaco", Consolas, monospace;
  color: rgba(60, 60, 67, 0.85);
  cursor: pointer;
  transition: background 0.12s, color 0.12s;
}
.hdr-opt.hl,
.hdr-opt:hover {
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
}
.hdr-opt-name {
  font-weight: 600;
}
.hdr-opt-tag {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
}
.hdr-opt.empty {
  justify-content: center;
  color: rgba(60, 60, 67, 0.4);
  cursor: default;
}
.hdr-opt.empty:hover {
  background: transparent;
  color: rgba(60, 60, 67, 0.4);
}

/* User-Agent 随机按钮 */
.ua-rand {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 9px;
  background: rgba(120, 120, 128, 0.1);
  color: rgba(60, 60, 67, 0.6);
  cursor: pointer;
  transition: all 0.15s;
}
.ua-rand:hover {
  background: rgba(175, 82, 222, 0.15);
  color: #af52de;
}
.ua-rand:active {
  transform: scale(0.92) rotate(-20deg);
}
.kv-del {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: rgba(60, 60, 67, 0.35);
  cursor: pointer;
  transition: all 0.15s;
}
.kv-del svg {
  width: 12px;
  height: 12px;
}
.kv-del:hover {
  background: rgba(255, 59, 48, 0.1);
  color: #ff3b30;
}
.kv-empty {
  padding: 12px 0;
  text-align: center;
  font-size: 12px;
  color: rgba(60, 60, 67, 0.3);
}

/* ===== 文本域（同 JSONFormatter） ===== */
.glass-textarea {
  flex: 1;
  width: 100%;
  padding: 12px 14px;
  border: none;
  background: transparent;
  font-size: 13px;
  font-family: "SF Mono", "Menlo", "Monaco", Consolas, monospace;
  line-height: 1.65;
  color: #1c1c1e;
  resize: none;
  outline: none;
  box-sizing: border-box;
}
.glass-textarea::placeholder {
  color: rgba(60, 60, 67, 0.3);
}
.body-area {
  min-height: 150px;
}
.resp-area {
  min-height: 220px;
}
/* ===== 输出框滚动条美化（玻璃细条） ===== */
.glass-textarea.output {
  overflow: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.18) transparent;
}
.glass-textarea.output::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.glass-textarea.output::-webkit-scrollbar-track {
  background: transparent;
  margin: 6px 0;
}
.glass-textarea.output::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.16);
  border-radius: 9px;
  border: 2px solid transparent;
  background-clip: content-box;
  transition: background 0.15s;
}
.glass-textarea.output::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 122, 255, 0.4);
  background-clip: content-box;
}
.glass-textarea.output::-webkit-scrollbar-corner {
  background: transparent;
}
.resp-card {
  flex: 1;
}

/* ===== 错误展示（同 JSONFormatter） ===== */
.error-display {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 20px 16px;
  color: #ff3b30;
  font-size: 13px;
  line-height: 1.5;
}
</style>
