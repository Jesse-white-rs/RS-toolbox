<template>
  <TwoPage title="邮箱有效性查询">
    <div class="ev-tool">
      <!-- 顶部提示 -->
      <div class="hint-bar">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        <span>支持批量输入：每行一个，或用空格 / 逗号分隔。自动校验「语法 + 域名收信能力 + 临时/角色邮箱」</span>
      </div>

      <!-- 批量输入 -->
      <div class="input-area">
        <textarea
          v-model="inputText"
          class="batch-input"
          placeholder="每行一个，或用空格 / 逗号分隔&#10;例如：user@gmail.com  info@outlook.com  test@qq.com"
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
          <button class="tool-btn primary" :class="{ loading: loading }" :disabled="loading || !emailCount" @click="runQuery">
            <svg v-if="!loading" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <span v-else class="spinner-sm"></span>
            {{ loading ? "验证中" : emailCount ? `验证 ${emailCount} 个` : "验证" }}
          </button>
        </div>
      </div>

      <!-- 统计 / 进度 -->
      <div v-if="emailCount || results.length" class="stats-row">
        <span>共 <b>{{ emailCount }}</b> 个邮箱</span>
        <span v-if="loading" class="stats-live">｜验证中 {{ currentIndex }} / {{ totalCount }}</span>
        <template v-else-if="results.length">
          <span class="st-valid">｜有效 {{ validCount }}</span>
          <span class="st-risk">｜风险 {{ riskyCount }}</span>
          <span class="st-invalid">｜无效 {{ invalidCount }}</span>
        </template>
      </div>

      <!-- 结果 -->
      <div v-if="results.length" class="result-list">
        <TransitionGroup name="card">
          <div v-for="r in results" :key="r.email" class="result-card" :class="verdictClass(r.verdict)">
            <div class="rc-head">
              <span class="rc-email" :title="r.email" @click="copyText(r.email)">{{ r.email }}</span>
              <span class="rc-verdict" :class="verdictClass(r.verdict)">{{ verdictText(r.verdict) }}</span>
              <button class="copy-mini" @click="copyText(r.email)" title="复制邮箱">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 0 0 1-2-2V4a2 0 0 1 2-2h9a2 0 0 1 2 2v1" />
                </svg>
              </button>
            </div>

            <!-- 说明 -->
            <ul class="rc-reasons">
              <li v-for="(rs, i) in r.reasons" :key="i" :class="reasonClass(rs.level)">
                <span class="dot"></span>{{ rs.text }}
              </li>
            </ul>

            <!-- MX 详情 -->
            <div v-if="r.mxRecords.length" class="rc-mx">
              <div v-for="(rec, idx) in r.mxRecords" :key="rec.exchange + idx" class="mx-line">
                <span class="mx-pri">{{ rec.priority }}</span>
                <span class="mx-host" :title="rec.exchange" @click="copyText(rec.exchange)">{{ rec.exchange }}</span>
                <span v-if="rec.ips.length" class="mx-ip">{{ rec.ips[0] }}</span>
              </div>
            </div>
          </div>
        </TransitionGroup>
      </div>

      <!-- 初始状态 -->
      <div v-if="!results.length && !loading" class="empty-state">
        <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.15)" stroke-width="1.4">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
          <polyline points="22,6 12,13 2,6" />
        </svg>
        <p>输入一个或多个邮箱，批量校验格式与可收信性</p>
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

type Verdict = "valid" | "invalid" | "risky" | "unknown";

interface Reason {
  text: string;
  level: "ok" | "bad" | "warn" | "info";
}

interface EmailResult {
  email: string;
  verdict: Verdict;
  reasons: Reason[];
  syntaxOk: boolean;
  domain: string;
  mxStatus: "ok" | "nomx" | "nxdomain" | "error";
  mxRecords: MxRecord[];
  isDisposable: boolean;
  isRole: boolean;
}

const inputText = ref("");
const loading = ref(false);
const results = ref<EmailResult[]>([]);
const currentIndex = ref(0);
const totalCount = ref(0);

const examples = ["user@gmail.com", "info@outlook.com", "test@qq.com", "admin@163.com"];

const emailCount = computed(() => parseEmails(inputText.value).length);
const validCount = computed(() => results.value.filter((r) => r.verdict === "valid").length);
const riskyCount = computed(() => results.value.filter((r) => r.verdict === "risky").length);
const invalidCount = computed(() => results.value.filter((r) => r.verdict === "invalid").length);

// 常见临时 / 一次性邮箱域名
const DISPOSABLE = new Set<string>([
  "mailinator.com", "tempmail.com", "temp-mail.org", "10minutemail.com", "guerrillamail.com",
  "yopmail.com", "trashmail.com", "getnada.com", "maildrop.cc", "throwawaymail.com",
  "disposablemail.com", "emailondeck.com", "fakeinbox.com", "mailnesia.com", "mohmal.com",
  "tempmailo.com", "tempemail.co", "discard.email", "mailnull.com", "spam4.me",
  "sharklasers.com", "spambog.com", "trashmail.net", "snapmail.cc", "tempmailaddress.com",
  "mailtemp.com", "emailtemporal.com", "tempmail.net", "mailcatch.com", "tempr.email",
  "mailsac.com", "inboxbear.com", "yopmail.net", "dispostable.com", "maildaq.com",
  "tempmail.ws", "nobours.com", "krashmail.com", "tempinbox.com", "mintemail.com"
]);

// 角色邮箱本地名（非个人收件箱概率高）
const ROLE = new Set<string>([
  "admin", "administrator", "info", "support", "sales", "contact", "billing", "help",
  "office", "hello", "noreply", "no-reply", "donotreply", "do-not-reply", "postmaster",
  "abuse", "webmaster", "marketing", "service", "team", "mail", "root", "test", "demo",
  "hr", "careers", "jobs", "press", "media", "notification", "notify", "security"
]);

const EMAIL_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

// 解析输入：按换行/逗号/分号/空格拆分，去重
function parseEmails(raw: string): string[] {
  const tokens = raw
    .split(/[\n,;，；\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const seen = new Set<string>();
  const out: string[] = [];
  for (const t of tokens) {
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(t)) continue;
    if (!seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out;
}

function appendExample(ex: string) {
  inputText.value = inputText.value.trim() ? inputText.value.trim() + "\n" + ex : ex;
}

// 公共 DNS-over-HTTPS 查询（Cloudflare 优先，Google 兜底）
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

// 校验单个邮箱，返回结果
async function verifyEmail(email: string): Promise<EmailResult> {
  const domain = email.split("@")[1] || "";
  const local = email.split("@")[0] || "";
  const reasons: Reason[] = [];
  const isDisposable = DISPOSABLE.has(domain);
  const isRole = ROLE.has(local);

  // 1) 语法
  const syntaxOk = EMAIL_RE.test(email);
  if (!syntaxOk) {
    return {
      email,
      verdict: "invalid",
      reasons: [{ text: "邮箱格式不正确（缺少 @、域名或后缀）", level: "bad" }],
      syntaxOk,
      domain,
      mxStatus: "error",
      mxRecords: [],
      isDisposable,
      isRole,
    };
  }
  reasons.push({ text: "格式校验通过", level: "ok" });

  // 2) 域名 MX 收信能力
  let mxStatus: EmailResult["mxStatus"] = "error";
  let mxRecords: MxRecord[] = [];
  try {
    const data = await queryType(domain, "MX");
    const status = data.Status;
    if (status === 3) {
      mxStatus = "nxdomain";
      reasons.push({ text: "域名不存在（NXDOMAIN），无法收信", level: "bad" });
    } else {
      const answers = (data.Answer || []).filter((a: any) => a.type === 15);
      if (!answers.length) {
        mxStatus = "nomx";
        reasons.push({ text: "该域名未配置 MX 记录，无法接收邮件", level: "bad" });
      } else {
        mxStatus = "ok";
        mxRecords = answers.map((a: any) => {
          const cleaned = String(a.data).trim().replace(/\.$/, "");
          const parts = cleaned.split(/\s+/);
          const priority = parseInt(parts[0], 10) || 0;
          const exchange = parts.slice(1).join(" ").replace(/\.$/, "");
          return { priority, exchange, ttl: a.TTL || 0, ips: [] };
        });
        mxRecords.sort((a, b) => a.priority - b.priority);
        await resolveIps(mxRecords);
        reasons.push({ text: `域名可正常收信（发现 ${mxRecords.length} 条 MX 记录）`, level: "ok" });
      }
    }
  } catch (e: any) {
    mxStatus = "error";
    reasons.push({ text: "DNS 查询失败，无法验证收信能力：" + (e?.message || e), level: "warn" });
  }

  // 3) 临时 / 角色邮箱判定
  if (isDisposable) {
    reasons.push({ text: "检测到该域名属于临时 / 一次性邮箱服务商，可信度低", level: "warn" });
  }
  if (isRole) {
    reasons.push({ text: "本地名为角色账号（如客服 / 管理员），可能不是真人收件箱", level: "warn" });
  }

  // 综合结论
  let verdict: Verdict;
  if (mxStatus === "nomx" || mxStatus === "nxdomain") {
    verdict = "invalid";
  } else if (mxStatus === "error") {
    verdict = "unknown";
    if (!reasons.some((r) => r.level === "bad")) reasons.push({ text: "无法判断邮箱是否存在（前端无法做 SMTP 收件箱探测）", level: "info" });
  } else {
    verdict = isDisposable || isRole ? "risky" : "valid";
  }

  return { email, verdict, reasons, syntaxOk, domain, mxStatus, mxRecords, isDisposable, isRole };
}

// 并发池：限制同时请求数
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
  const emails = parseEmails(inputText.value);
  if (!emails.length) {
    GlassMessage.warning("请至少输入一个格式正确的邮箱");
    return;
  }
  loading.value = true;
  results.value = [];
  totalCount.value = emails.length;
  currentIndex.value = 0;
  await runPool(emails, 3, async (e) => {
    const res = await verifyEmail(e);
    results.value.push(res);
    currentIndex.value++;
  });
  loading.value = false;
  GlassMessage.success(`验证完成：有效 ${validCount.value} / 风险 ${riskyCount.value} / 无效 ${invalidCount.value}`);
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

function verdictText(v: Verdict): string {
  return { valid: "有效", invalid: "无效", risky: "风险", unknown: "未知" }[v];
}

function verdictClass(v: Verdict): string {
  return { valid: "vc-valid", invalid: "vc-invalid", risky: "vc-risky", unknown: "vc-unknown" }[v];
}

function reasonClass(level: Reason["level"]): string {
  return { ok: "rc-ok", bad: "rc-bad", warn: "rc-warn", info: "rc-info" }[level];
}
</script>

<style scoped>
.ev-tool {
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

/* 统计 */
.stats-row {
  font-size: 12.5px;
  padding: 12px 4px 4px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  color: #999;
}
.stats-row b { color: #555; }
.stats-live { color: #007aff; }
.st-valid { color: #34c759; }
.st-risk { color: #ff9500; }
.st-invalid { color: #ff3b30; }

/* 结果列表 */
.result-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 6px;
}
.result-card {
  background: rgba(255, 255, 255, 0.45);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 12px 14px;
  border-left: 4px solid transparent;
}
.result-card.vc-valid { border-left-color: #34c759; }
.result-card.vc-invalid { border-left-color: #ff3b30; }
.result-card.vc-risky { border-left-color: #ff9500; }
.result-card.vc-unknown { border-left-color: #8e8e93; }

.rc-head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}
.rc-email {
  font-size: 14px;
  font-weight: 700;
  color: #1d1d1f;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
  cursor: pointer;
}
.rc-verdict {
  font-size: 11.5px;
  padding: 2px 10px;
  border-radius: 999px;
  flex-shrink: 0;
  font-weight: 600;
}
.rc-verdict.vc-valid { background: rgba(52, 199, 89, 0.14); color: #34c759; }
.rc-verdict.vc-invalid { background: rgba(255, 59, 48, 0.14); color: #ff3b30; }
.rc-verdict.vc-risky { background: rgba(255, 149, 0, 0.16); color: #ff9500; }
.rc-verdict.vc-unknown { background: rgba(142, 142, 147, 0.16); color: #8e8e93; }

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

/* 说明 */
.rc-reasons {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.rc-reasons li {
  font-size: 12.5px;
  line-height: 1.5;
  display: flex;
  align-items: flex-start;
  gap: 7px;
  color: #555;
}
.rc-reasons .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin-top: 6px;
  flex-shrink: 0;
  background: #c7c7cc;
}
.rc-ok .dot { background: #34c759; }
.rc-bad .dot { background: #ff3b30; }
.rc-warn .dot { background: #ff9500; }
.rc-info .dot { background: #8e8e93; }
.rc-ok { color: #2a8a44; }
.rc-bad { color: #d8332a; }
.rc-warn { color: #c97a00; }

/* MX 详情 */
.rc-mx {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding-top: 8px;
  border-top: 0.5px solid rgba(0, 0, 0, 0.06);
}
.mx-line {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
}
.mx-pri {
  font-size: 10.5px;
  color: #007aff;
  background: rgba(0, 122, 255, 0.1);
  padding: 1px 7px;
  border-radius: 999px;
  flex-shrink: 0;
}
.mx-host {
  font-weight: 600;
  color: #1d1d1f;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  cursor: pointer;
}
.mx-ip {
  color: #34c759;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  flex-shrink: 0;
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
