<template>
  <TwoPage title="邮箱MX查询">
    <div class="mx-tool">
      <!-- 顶部提示 -->
      <div class="hint-bar">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <span>支持批量输入：每行一个，或用空格 / 逗号分隔；可填域名或完整邮箱，自动提取域名</span>
      </div>

      <!-- 批量输入 -->
      <div class="input-area">
        <textarea
          v-model="inputText"
          class="batch-input"
          placeholder="每行一个，或用空格 / 逗号分隔&#10;例如：gmail.com  user@outlook.com  qq.com"
          spellcheck="false"
          @keydown.ctrl.enter="runQuery"
          @keydown.meta.enter="runQuery"
        ></textarea>
        <div class="toolbar">
          <div class="examples">
            <span class="ex-label">示例：</span>
            <button v-for="ex in examples" :key="ex" class="ex-chip" @click="appendExample(ex)">{{ ex }}</button>
            <button class="ex-chip clear" @click="inputText = ''">清空</button>
          </div>
          <button class="tool-btn primary" :class="{ loading: loading }" :disabled="loading || !domainCount" @click="runQuery">
            <svg v-if="!loading" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <span v-else class="spinner-sm"></span>
            {{ loading ? "查询中" : domainCount ? `查询 ${domainCount} 个` : "查询" }}
          </button>
        </div>
      </div>

      <!-- 统计 / 进度 -->
      <div v-if="domainCount || results.length" class="stats-row">
        <span>共解析出 <b>{{ domainCount }}</b> 个域名</span>
        <span v-if="loading" class="stats-live">｜查询中 {{ currentIndex }} / {{ totalCount }}</span>
        <span v-else-if="results.length" class="stats-ok">｜完成 {{ results.length }} 个</span>
      </div>

      <!-- 结果 -->
      <div v-if="results.length" class="result-groups">
        <TransitionGroup name="card">
          <div v-for="grp in results" :key="grp.domain" class="result-group">
            <div class="group-head">
              <span class="group-domain" :title="grp.domain" @click="copyText(grp.domain)">{{ grp.domain }}</span>
              <span class="group-status" :class="statusClass(grp.status)">{{ statusText(grp) }}</span>
              <button class="copy-mini" @click="copyText(grp.domain)" title="复制域名">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                </svg>
              </button>
            </div>

            <!-- 有 MX 记录 -->
            <div v-if="grp.records.length" class="mx-list">
              <div v-for="(rec, idx) in grp.records" :key="rec.exchange + idx" class="mx-card">
                <div class="mx-rank">
                  <span class="rank-num">{{ rec.priority }}</span>
                  <span class="rank-label">优先级</span>
                </div>
                <div class="mx-main">
                  <div class="mx-host-row">
                    <span class="mx-host" :title="rec.exchange" @click="copyText(rec.exchange)">{{ rec.exchange }}</span>
                    <button class="copy-mini" @click="copyText(rec.exchange)" title="复制主机名">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                      </svg>
                    </button>
                  </div>
                  <div class="mx-meta">
                    <span class="meta-pill">TTL {{ rec.ttl }}s</span>
                    <span class="meta-pill">{{ rec.ips.length ? rec.ips.length + " 个 IP" : "IP 未解析" }}</span>
                  </div>
                  <div v-if="rec.ips.length" class="mx-ips">
                    <span v-for="ip in rec.ips" :key="ip" class="ip-chip" @click="copyText(ip)">{{ ip }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- 无记录 / 异常说明 -->
            <div v-else class="group-note">{{ grp.message }}</div>
          </div>
        </TransitionGroup>
      </div>

      <!-- 初始状态 -->
      <div v-if="!results.length && !loading" class="empty-state">
        <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.15)" stroke-width="1.4">
          <rect x="2" y="4" width="20" height="16" rx="2" /><path d="M22 7l-10 6L2 7" />
        </svg>
        <p>输入一个或多个域名 / 邮箱，批量查询邮件服务器配置</p>
      </div>

      <div style="height: 30px"></div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";

interface MxRecord {
  priority: number;
  exchange: string;
  ttl: number;
  ips: string[];
}

type DomainStatus = "ok" | "nomx" | "nxdomain" | "error";

interface DomainResult {
  domain: string;
  status: DomainStatus;
  message: string;
  records: MxRecord[];
}

const inputText = ref("");
const loading = ref(false);
const results = ref<DomainResult[]>([]);
const currentIndex = ref(0);
const totalCount = ref(0);

const examples = ["gmail.com", "outlook.com", "qq.com", "163.com"];

const domainCount = computed(() => parseDomains(inputText.value).length);

// 解析输入：按换行/逗号/分号/空格拆分，去重、过滤非法
function parseDomains(raw: string): string[] {
  const tokens = raw
    .split(/[\n,;，；\s]+/)
    .map((s) => normalizeInput(s))
    .filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tokens) {
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(t)) continue;
    const key = t.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(t);
    }
  }
  return out;
}

// 去掉邮箱前缀、协议、路径、端口，只保留域名
function normalizeInput(raw: string): string {
  let v = raw.trim().toLowerCase();
  v = v.replace(/^mailto:/, "");
  if (v.includes("@")) v = v.split("@")[1];
  v = v.replace(/^https?:\/\//, "");
  v = v.split("/")[0].split(":")[0];
  return v.trim();
}

function appendExample(ex: string) {
  inputText.value = inputText.value.trim() ? inputText.value.trim() + "\n" + ex : ex;
}

// 通过公共 DNS-over-HTTPS 查询（Cloudflare 优先，Google 兜底）
async function dohQuery(name: string, type: string, provider: "cloudflare" | "google"): Promise<any> {
  const url =
    provider === "google"
      ? `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`
      : `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`;
  const headers: Record<string, string> = provider === "cloudflare" ? { Accept: "application/dns-json" } : {};
  const res = await fetch(url, { headers, mode: "cors" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function queryType(name: string, type: string): Promise<any> {
  try {
    return await dohQuery(name, type, "cloudflare");
  } catch (e) {
    return await dohQuery(name, type, "google");
  }
}

async function resolveIps(recs: MxRecord[]) {
  await Promise.all(
    recs.map(async (r) => {
      try {
        const data = await queryType(r.exchange, "A");
        const ips = (data.Answer || [])
          .filter((a: any) => a.type === 1 || a.type === 28)
          .map((a: any) => String(a.data).replace(/\.$/, ""));
        r.ips = [...new Set(ips)] as string[];
      } catch {
        r.ips = [];
      }
    })
  );
}

// 查询单个域名，返回分组结果
async function queryDomain(d: string): Promise<DomainResult> {
  try {
    const data = await queryType(d, "MX");
    const status = data.Status;
    if (status === 3) {
      return { domain: d, status: "nxdomain", message: "域名不存在（NXDOMAIN）", records: [] };
    }
    const answers = (data.Answer || []).filter((a: any) => a.type === 15);
    if (!answers.length) {
      return { domain: d, status: "nomx", message: "未配置 MX 记录，无法接收邮件", records: [] };
    }
    const recs: MxRecord[] = answers.map((a: any) => {
      const cleaned = String(a.data).trim().replace(/\.$/, "");
      const parts = cleaned.split(/\s+/);
      const priority = parseInt(parts[0], 10) || 0;
      const exchange = parts.slice(1).join(" ").replace(/\.$/, "");
      return { priority, exchange, ttl: a.TTL || 0, ips: [] };
    });
    recs.sort((a, b) => a.priority - b.priority);
    await resolveIps(recs);
    return { domain: d, status: "ok", message: "", records: recs };
  } catch (e: any) {
    return { domain: d, status: "error", message: "查询失败：" + (e?.message || e), records: [] };
  }
}

// 并发池：限制同时请求数，避免触发 DoH 限流
async function runPool(items: string[], size: number, worker: (item: string) => Promise<void>) {
  let i = 0;
  const runners = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await worker(items[idx]);
    }
  });
  await Promise.all(runners);
}

async function runQuery() {
  const domains = parseDomains(inputText.value);
  if (!domains.length) {
    GlassMessage.warning("请至少输入一个有效的域名或邮箱");
    return;
  }
  loading.value = true;
  results.value = [];
  totalCount.value = domains.length;
  currentIndex.value = 0;
  await runPool(domains, 3, async (d) => {
    const res = await queryDomain(d);
    results.value.push(res);
    currentIndex.value++;
  });
  loading.value = false;
  const ok = results.value.filter((r) => r.status === "ok").length;
  GlassMessage.success(`查询完成：成功 ${ok} / ${domains.length} 个`);
}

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
    GlassMessage.success("已复制：" + t);
  } catch {
    GlassMessage.error("复制失败");
  }
}

function statusText(grp: DomainResult): string {
  switch (grp.status) {
    case "ok":
      return `${grp.records.length} 条 MX`;
    case "nomx":
      return "无 MX 记录";
    case "nxdomain":
      return "域名不存在";
    case "error":
      return "查询失败";
  }
}

function statusClass(status: DomainStatus): string {
  switch (status) {
    case "ok":
      return "st-ok";
    case "nomx":
      return "st-warn";
    case "nxdomain":
    case "error":
      return "st-err";
  }
}
</script>

<style scoped>
.mx-tool {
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
.batch-input {
  box-sizing: border-box;
  width: 100%;
  min-height: 88px;
  max-height: 200px;
  resize: vertical;
  border: none;
  outline: none;
  background: transparent;
  font-size: 14px;
  line-height: 1.6;
  color: #1d1d1f;
  font-family: inherit;
}
.batch-input::placeholder {
  color: rgba(60, 60, 67, 0.25);
}
/* 输入框滚动条美化 */
.batch-input {
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 122, 255, 0.35) transparent;
}
.batch-input::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
.batch-input::-webkit-scrollbar-track {
  background: transparent;
}
.batch-input::-webkit-scrollbar-thumb {
  background: rgba(0, 122, 255, 0.3);
  border-radius: 999px;
  border: 1px solid transparent;
  background-clip: padding-box;
}
.batch-input::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 122, 255, 0.55);
  background-clip: padding-box;
}
.input-area:focus-within {
  border-color: rgba(0, 122, 255, 0.25);
  box-shadow: 0 2px 18px rgba(0, 122, 255, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}

/* 示例 */
.examples {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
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
  transition: all 0.18s;
}
.ex-chip:hover {
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
}
.ex-chip.clear:hover {
  background: rgba(255, 59, 48, 0.12);
  color: #ff3b30;
}

/* 查询按钮 */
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

/* 统计 */
.stats-row {
  font-size: 12.5px;
  padding: 12px 4px 4px;
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  color: #999;
}
.stats-row b { color: #555; }
.stats-live { color: #007aff; }
.stats-ok { color: #34c759; }

/* 结果分组 */
.result-groups {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 6px;
}
.result-group {
  background: rgba(255, 255, 255, 0.45);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 12px 14px;
  transition: all 0.25s cubic-bezier(0.34, 1.4, 0.64, 1);
}
.group-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 10px;
}
.group-domain {
  font-size: 15px;
  font-weight: 700;
  color: #1d1d1f;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.group-status {
  font-size: 11.5px;
  padding: 2px 9px;
  border-radius: 999px;
  flex-shrink: 0;
}
.st-ok { background: rgba(52, 199, 89, 0.12); color: #34c759; }
.st-warn { background: rgba(255, 149, 0, 0.14); color: #ff9500; }
.st-err { background: rgba(255, 59, 48, 0.12); color: #ff3b30; }

.copy-mini {
  border: none;
  background: rgba(120, 120, 128, 0.1);
  color: #888;
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.18s;
}
.copy-mini:hover {
  background: rgba(0, 122, 255, 0.14);
  color: #007aff;
}
.group-note {
  font-size: 12.5px;
  color: #ff9500;
  padding: 2px 0 4px;
}

/* MX 记录卡片 */
.mx-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.mx-card {
  display: flex;
  gap: 12px;
  background: rgba(255, 255, 255, 0.6);
  border-radius: 12px;
  border: 0.5px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 10px 12px;
  transition: all 0.2s;
}
.mx-card:hover {
  transform: translateY(-1px);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.08);
}
.mx-rank {
  flex-shrink: 0;
  width: 50px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  background: linear-gradient(135deg, rgba(0, 122, 255, 0.12), rgba(0, 122, 255, 0.06));
  border-radius: 10px;
  padding: 6px 0;
}
.rank-num {
  font-size: 18px;
  font-weight: 700;
  color: #007aff;
  line-height: 1.1;
}
.rank-label {
  font-size: 10px;
  color: rgba(0, 122, 255, 0.7);
  margin-top: 2px;
}
.mx-main {
  flex: 1;
  min-width: 0;
}
.mx-host-row {
  display: flex;
  align-items: center;
  gap: 6px;
}
.mx-host {
  font-size: 13.5px;
  font-weight: 600;
  color: #1d1d1f;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.mx-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 6px;
}
.meta-pill {
  font-size: 11px;
  color: #777;
  background: rgba(120, 120, 128, 0.08);
  padding: 2px 8px;
  border-radius: 999px;
}
.mx-ips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.ip-chip {
  font-size: 11.5px;
  color: #34c759;
  background: rgba(52, 199, 89, 0.1);
  padding: 2px 9px;
  border-radius: 999px;
  cursor: pointer;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  transition: all 0.18s;
}
.ip-chip:hover {
  background: rgba(52, 199, 89, 0.2);
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 20px;
  gap: 12px;
}
.empty-state p {
  margin: 0;
  font-size: 13px;
  color: rgba(60, 60, 67, 0.25);
}

/* 小 spinner */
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

/* 卡片过渡 */
.card-enter-active { transition: all 0.35s ease; }
.card-leave-active { transition: all 0.25s ease; }
.card-enter-from { opacity: 0; transform: translateY(12px); }
.card-leave-to { opacity: 0; transform: scale(0.96); }
.card-move { transition: transform 0.3s ease; }
</style>
