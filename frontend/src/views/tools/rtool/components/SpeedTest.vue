<template>
  <TwoPage title="网络测速">
    <template #left>
      <div class="panel">
        <div class="glass-card">
          <div class="card-topbar">
            <div class="top-left">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#00b894"
                stroke-width="2"
              >
                <polyline
                  points="22 12 18 12 15 21 9 3 6 12 2 12"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
              <span>测速设置</span>
            </div>
          </div>

          <div class="section-label">测速服务器</div>
          <div class="options-row">
            <div class="opt-item">
              <label>服务商</label>
              <div class="custom-select" ref="serverSelectRef">
                <div class="select-trigger" :class="{ open: serverOpen, disabled: testing }" @click="!testing && (serverOpen = !serverOpen)">
                  <span>{{ servers[serverIndex].name }}</span>
                  <svg class="chevron" :class="{ open: serverOpen }" width="12" height="7" viewBox="0 0 12 7" fill="none">
                    <path d="M1 1l5 5 5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
                  </svg>
                </div>
                <Transition name="dropdown">
                  <div v-if="serverOpen" class="dropdown-panel">
                    <div
                      v-for="(s, i) in servers"
                      :key="i"
                      class="dropdown-item"
                      :class="{ selected: serverIndex === i }"
                      @click="serverIndex = i; serverOpen = false"
                    >{{ s.name }}</div>
                  </div>
                </Transition>
              </div>
            </div>
          </div>

          <div class="section-label">测速类型</div>
          <div class="options-row">
            <div class="opt-item">
              <label class="check-label">
                <input
                  type="checkbox"
                  v-model="testDownload"
                  :disabled="testing"
                />
                <span>下载</span>
              </label>
            </div>
            <div class="opt-item">
              <label class="check-label">
                <input
                  type="checkbox"
                  v-model="testUpload"
                  :disabled="testing"
                />
                <span>上传</span>
              </label>
            </div>
          </div>

          <button
            class="btn-primary speed-btn"
            @click="startTest"
            :disabled="testing"
          >
            <svg
              v-if="!testing"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2"
            >
              <polygon points="5 3 19 12 5 21 5 3" fill="currentColor" />
            </svg>
            <svg
              v-else
              class="spinner"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="2.5"
            >
              <circle
                cx="12"
                cy="12"
                r="10"
                stroke-dasharray="32"
                stroke-linecap="round"
              />
            </svg>
            {{ testing ? "测速中…" : "开始测速" }}
          </button>
        </div>
      </div>
    </template>

    <template #right>
      <div class="panel">
        <div class="glass-card result-card">
          <div class="card-topbar">
            <div class="top-left">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#00b894"
                stroke-width="2"
              >
                <path d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                <path
                  d="M9 12l2 2 4-4"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                />
              </svg>
              <span>测速结果</span>
            </div>
          </div>

          <div v-if="!result && !testing" class="empty-hint">
            <svg
              width="40"
              height="40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="rgba(0,184,148,0.25)"
              stroke-width="1.5"
            >
              <polyline
                points="22 12 18 12 15 21 9 3 6 12 2 12"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            <span>点击"开始测速"检测网络速度</span>
          </div>

          <!-- 测速指标 -->
          <div v-if="result || testing" class="score-area">
            <div class="speed-main">
              <span class="speed-num">{{ currentSpeed }}</span>
              <span class="speed-unit">Mbps</span>
            </div>
            <div v-if="testing && currentPhase" class="phase-tag">
              {{ currentPhase }}...
            </div>
          </div>

          <div v-if="result" class="stats-grid">
            <div class="stat-card">
              <div class="stat-icon dl-icon">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
                  <polyline
                    points="7 10 12 15 17 10"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <line x1="12" y1="15" x2="12" y2="3" stroke-linecap="round" />
                </svg>
              </div>
              <div class="stat-body">
                <span class="stat-val">{{ fmtSpeed(result.download) }}</span>
                <span class="stat-label">下载速度</span>
              </div>
            </div>
            <div class="stat-card">
              <div class="stat-icon ul-icon">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <path d="M21 3v4a2 2 0 01-2 2H5a2 2 0 01-2-2V3" />
                  <polyline
                    points="17 14 12 9 7 14"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                  <line x1="12" y1="9" x2="12" y2="21" stroke-linecap="round" />
                </svg>
              </div>
              <div class="stat-body">
                <span class="stat-val">{{ fmtSpeed(result.upload) }}</span>
                <span class="stat-label">上传速度</span>
              </div>
            </div>
            <div class="stat-card">
              <div class="stat-icon ping-icon">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <circle cx="12" cy="12" r="10" />
                  <polyline
                    points="12 6 12 12 16 14"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
              </div>
              <div class="stat-body">
                <span class="stat-val">{{ result.ping }}</span>
                <span class="stat-label">延迟 (ms)</span>
              </div>
            </div>
          </div>

          <!-- 带宽评估 -->
          <div v-if="result" class="eval-section">
            <div class="eval-block" v-if="bandwidthEval">
              <div class="eval-head">
                <span class="eval-title">带宽评估</span>
                <span
                  class="eval-badge"
                  :style="{ background: bandwidthEval.color + '22', color: bandwidthEval.color }"
                >{{ bandwidthEval.label }}</span>
              </div>
              <div class="gauge">
                <div
                  class="gauge-fill"
                  :style="{ width: bandwidthEval.level * 100 + '%', background: bandwidthEval.color }"
                ></div>
              </div>
              <div class="eval-foot">
                估算签约带宽约
                <b :style="{ color: bandwidthEval.color }">{{ bandwidthEval.plan }}</b>
              </div>
            </div>

            <div class="eval-block" v-if="experienceEval">
              <div class="eval-head">
                <span class="eval-title">综合体验</span>
                <span
                  class="eval-badge"
                  :style="{ background: experienceEval.color + '22', color: experienceEval.color }"
                >{{ experienceEval.label }}</span>
              </div>
              <p class="eval-desc">{{ experienceEval.desc }}</p>
            </div>
          </div>

          <!-- 进度条 -->
          <div v-if="testing" class="progress-area">
            <div class="progress-bar">
              <div
                class="progress-fill"
                :style="{ width: progressPercent + '%' }"
              ></div>
            </div>
            <span class="progress-text">{{ progressText }}</span>
          </div>
        </div>
      </div>
    </template>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

interface SpeedResult {
  download: number;
  upload: number;
  ping: number;
}

const servers = [
  {
    name: "Cloudflare (全球)",
    url: "https://speed.cloudflare.com/__down?bytes=",
    uploadUrl: "https://httpbin.org/post",
    pingUrl: "https://speed.cloudflare.com/__down?bytes=0",
  },
  {
    name: "httpbin (通用)",
    url: "https://httpbin.org/bytes/",
    uploadUrl: "https://httpbin.org/post",
    pingUrl: "https://httpbin.org/get",
  },
];

const serverIndex = ref(0);
const testDownload = ref(true);
const testUpload = ref(true);
const testing = ref(false);
const result = ref<SpeedResult | null>(null);
const currentSpeed = ref("--");
const currentPhase = ref("");
const progressPercent = ref(0);
const progressText = ref("");

const serverOpen = ref(false);
const serverSelectRef = ref<HTMLElement | null>(null);

function handleClickOutside(e: MouseEvent) {
  const target = e.target as Node;
  if (serverSelectRef.value && !serverSelectRef.value.contains(target)) {
    serverOpen.value = false;
  }
}

onMounted(() => document.addEventListener("mousedown", handleClickOutside));
onBeforeUnmount(() => document.removeEventListener("mousedown", handleClickOutside));

const selectedServer = computed(() => servers[serverIndex.value]);

/** 下载测速：通过 Fetch 下载指定大小数据 */
async function testDownloadSpeed(
  baseUrl: string,
  _targetMB: number,
  onProgress: (pct: number) => void
): Promise<number> {
  const sizes = [500 * 1024, 1 * 1024 * 1024, 2 * 1024 * 1024, 5 * 1024 * 1024];
  let totalBytes = 0;
  let totalTimeMs = 0;
  let bestSpeed = 0;

  for (let i = 0; i < sizes.length; i++) {
    const size = sizes[i];
    // 兼容两种 URL 格式：Cloudflare (?bytes=N) 和 httpbin (/N)
    const fetchUrl = baseUrl.includes("?bytes=")
      ? baseUrl + size
      : baseUrl + size;

    onProgress(Math.round((i / sizes.length) * 100));

    const start = performance.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20000);
      const resp = await fetch(fetchUrl, {
        cache: "no-store",
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!resp.ok) continue;
      const ab = await resp.arrayBuffer();
      const elapsed = performance.now() - start;
      if (elapsed < 30) continue;

      const bits = ab.byteLength * 8;
      const seconds = elapsed / 1000;
      const mbps = bits / seconds / 1_000_000;
      totalBytes += ab.byteLength;
      totalTimeMs += elapsed;
      bestSpeed = Math.max(bestSpeed, mbps);

      currentSpeed.value = mbps.toFixed(1);
    } catch {
      continue;
    }
  }

  onProgress(100);
  return totalTimeMs > 0 && bestSpeed > 0 ? bestSpeed : 0;
}

/** 上传测速：POST 纯文本到 httpbin.org/post（避免 CORS 预检） */
async function testUploadSpeed(
  uploadUrl: string,
  _targetMB: number,
  onProgress: (pct: number) => void
): Promise<number> {
  // 按档递增：64K → 256K → 512K → 1MB，最大 1MB 以内避免超时
  const sizes = [64 * 1024, 256 * 1024, 512 * 1024, 1 * 1024 * 1024];
  let bestSpeed = 0;
  let totalBytes = 0;
  let totalTimeMs = 0;

  for (let i = 0; i < sizes.length; i++) {
    const size = sizes[i];
    onProgress(Math.round((i / sizes.length) * 100));

    // 生成随机 ASCII 文本，显式设定 type: 'text/plain' 确保不触发 CORS 预检
    const chars = new Uint8Array(size);
    for (let j = 0; j < chars.length; j++) {
      chars[j] = (32 + Math.random() * 95) | 0; // 可打印 ASCII 32-126
    }
    const blob = new Blob([chars], { type: "text/plain" });

    const start = performance.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const resp = await fetch(uploadUrl, {
        method: "POST",
        body: blob,
        cache: "no-store",
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const elapsed = performance.now() - start;
      if (!resp.ok || elapsed < 20) continue;

      totalBytes += size;
      totalTimeMs += elapsed;

      const bits = size * 8;
      const seconds = elapsed / 1000;
      const mbps = bits / seconds / 1_000_000;
      bestSpeed = Math.max(bestSpeed, mbps);

      currentSpeed.value = mbps.toFixed(1);
    } catch {
      // 单档失败继续下一档
      continue;
    }
  }

  onProgress(100);

  // 如果逐档测速全失败，用总量计算兜底
  if (bestSpeed === 0 && totalTimeMs > 0 && totalBytes > 0) {
    const bits = totalBytes * 8;
    const seconds = totalTimeMs / 1000;
    bestSpeed = bits / seconds / 1_000_000;
  }

  return bestSpeed;
}

/** Ping 测试 */
async function measurePing(url: string): Promise<number> {
  const times: number[] = [];
  for (let i = 0; i < 4; i++) {
    const start = performance.now();
    try {
      await fetch(url, { method: "HEAD", cache: "no-store", mode: "no-cors" });
      times.push(performance.now() - start);
    } catch {
      times.push(performance.now() - start);
    }
  }
  times.sort((a, b) => a - b);
  return Math.round(times[0] ?? 0);
}

async function startTest() {
  if (testing.value) return;
  testing.value = true;
  result.value = null;
  currentSpeed.value = "--";
  currentPhase.value = "";
  progressPercent.value = 0;
  progressText.value = "";

  const server = selectedServer.value;
  let dlSpeed = 0;
  let ulSpeed = 0;
  let pingMs = 0;

  // Ping 测试
  currentPhase.value = "测延迟";
  progressText.value = "正在测试延迟…";
  pingMs = await measurePing(server.pingUrl);

  // 下载测速
  if (testDownload.value && server.url) {
    currentPhase.value = "测下载";
    progressText.value = "正在测下载速度…";
    try {
      dlSpeed = await testDownloadSpeed(server.url, 10, (pct) => {
        progressPercent.value = Math.round(pct * 0.5);
      });
    } catch {
      dlSpeed = 0;
    }
  }

  // 上传测速
  if (testUpload.value && server.uploadUrl) {
    currentPhase.value = "测上传";
    progressText.value = "正在测上传速度…";
    try {
      ulSpeed = await testUploadSpeed(server.uploadUrl, 3, (pct) => {
        progressPercent.value = 50 + Math.round(pct * 0.5);
      });
    } catch {
      ulSpeed = 0;
    }
  }

  progressPercent.value = 100;
  currentPhase.value = "";
  progressText.value = "";
  currentSpeed.value = "--";

  result.value = { download: dlSpeed, upload: ulSpeed, ping: pingMs };
  testing.value = false;
}

function fmtSpeed(mbps: number): string {
  if (mbps >= 1000) return (mbps / 1000).toFixed(1) + " Gbps";
  if (mbps >= 1) return mbps.toFixed(1) + " Mbps";
  return (mbps * 1000).toFixed(0) + " Kbps";
}

interface BandwidthEval {
  label: string;
  plan: string;
  color: string;
  level: number; // 0~1，用于进度条
}

interface ExperienceEval {
  label: string;
  desc: string;
  color: string;
}

// 根据实测下载速度评估带宽档位（实测速度通常约为签约带宽的 80%~90%）
function evaluateBandwidth(mbps: number): BandwidthEval {
  if (!mbps || mbps <= 0) {
    return { label: "未测出", plan: "—", color: "#b2bec3", level: 0.04 };
  }
  const plan = Math.max(1, Math.round(mbps / 0.9)) + "M";
  if (mbps < 10) return { label: "低速宽带", plan, color: "#d63031", level: 0.12 };
  if (mbps < 30) return { label: "30M 宽带", plan, color: "#e17055", level: 0.25 };
  if (mbps < 50) return { label: "50M 宽带", plan, color: "#fdcb6e", level: 0.4 };
  if (mbps < 100) return { label: "100M 宽带", plan, color: "#fdcb6e", level: 0.55 };
  if (mbps < 200) return { label: "200M 宽带", plan, color: "#00cec9", level: 0.68 };
  if (mbps < 500) return { label: "500M 宽带", plan, color: "#00b894", level: 0.82 };
  if (mbps < 1000) return { label: "1000M 宽带", plan, color: "#00b894", level: 0.92 };
  return { label: "千兆以上宽带", plan, color: "#0984e3", level: 1 };
}

// 综合下载速度与延迟，评估日常使用体验
function evaluateExperience(download: number, ping: number): ExperienceEval {
  if (!download || download <= 0)
    return { label: "无法评估", desc: "请先完成下载测速", color: "#b2bec3" };
  if (download >= 100 && ping <= 50)
    return { label: "极佳", desc: "可流畅 4K 视频、云游戏、视频会议", color: "#00b894" };
  if (download >= 50 && ping <= 100)
    return { label: "良好", desc: "满足高清视频与多设备同时使用", color: "#55efc4" };
  if (download >= 10)
    return { label: "一般", desc: "可网页浏览、标清视频", color: "#fdcb6e" };
  if (download >= 1)
    return { label: "较差", desc: "仅能进行基础网页浏览", color: "#e17055" };
  return { label: "极差", desc: "网络几乎不可用", color: "#d63031" };
}

const bandwidthEval = computed(() =>
  result.value ? evaluateBandwidth(result.value.download) : null
);
const experienceEval = computed(() =>
  result.value
    ? evaluateExperience(result.value.download, result.value.ping)
    : null
);
</script>

<style scoped>
.panel {
  padding: 10px;
  height: 75vh;
  display: flex;
  flex-direction: column;
}

.glass-card {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 18px;
  padding: 16px;
  box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.7),
    0 6px 24px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  display: flex;
  flex-direction: column;
  flex: 1;
  overflow: hidden;
  min-width: 0;
}

.card-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 14px;
  padding-bottom: 10px;
  border-bottom: 0.5px solid rgba(0, 0, 0, 0.05);
}
.top-left {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: #3a3a3c;
}

.section-label {
  font-size: 11px;
  font-weight: 650;
  color: rgba(60, 60, 67, 0.3);
  text-transform: uppercase;
  letter-spacing: 0.4px;
  margin-bottom: 8px;
}

.options-row {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.opt-item select {
  padding: 9px 30px 9px 12px;
  border: none;
  border-radius: 10px;
  background: rgba(118, 118, 128, 0.07),
    url("data:image/svg+xml,%3Csvg width='12' height='7' viewBox='0 0 12 7' fill='none' xmlns='http://www.w3.org/2000/svg'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%2300b894' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")
      no-repeat right 10px center;
  font-size: 13px;
  font-weight: 550;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  outline: none;
  cursor: pointer;
  color: #1d1d1f;
  appearance: none;
  transition: all 0.25s;
}
.opt-item select:focus {
  background: rgba(118, 118, 128, 0.12);
  box-shadow: 0 0 0 3px rgba(0, 184, 148, 0.1);
}
.opt-item select:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.opt-item select optgroup {
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.4px;
  color: rgba(60, 60, 67, 0.3);
  font-family: -apple-system, "SF Pro Text", "Segoe UI", sans-serif;
}
.opt-item select option {
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 500;
  background: #fff;
  color: #1d1d1f;
  font-family: -apple-system, "SF Pro Text", "Segoe UI", sans-serif;
}

.custom-select {
  position: relative;
}
.select-trigger {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 9px 14px;
  border: 1px solid rgba(255, 255, 255, 0.9);
  border-radius: 14px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.85), rgba(245, 245, 247, 0.95));
  font-size: 13px;
  font-weight: 550;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  color: #1d1d1f;
  cursor: pointer;
  transition: all 0.22s cubic-bezier(0.34, 1.4, 0.64, 1);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 0.8) inset, 0 2px 8px rgba(0, 0, 0, 0.06);
  user-select: none;
}
.select-trigger:hover {
  border-color: rgba(0, 184, 148, 0.3);
  box-shadow: 0 1px 0 rgba(255, 255, 255, 1) inset, 0 4px 14px rgba(0, 184, 148, 0.14);
}
.select-trigger.open {
  border-color: rgba(0, 184, 148, 0.45);
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 0 0 3px rgba(0, 184, 148, 0.15), 0 1px 0 rgba(255, 255, 255, 1) inset, 0 6px 20px rgba(0, 184, 148, 0.12);
}
.select-trigger.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.chevron {
  color: #00b894;
  transition: transform 0.25s cubic-bezier(0.34, 1.4, 0.64, 1);
  flex-shrink: 0;
}
.chevron.open {
  transform: rotate(180deg);
}
.dropdown-panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  right: 0;
  z-index: 100;
  padding: 4px;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
  border: 0.5px solid rgba(255, 255, 255, 0.8);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1), 0 2px 8px rgba(0, 0, 0, 0.04);
}
.dropdown-item {
  padding: 9px 14px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 550;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  color: #2d3436;
  cursor: pointer;
  transition: all 0.15s;
}
.dropdown-item:hover {
  background: rgba(0, 184, 148, 0.08);
  color: #00b894;
}
.dropdown-item.selected {
  background: rgba(0, 184, 148, 0.12);
  color: #00b894;
  font-weight: 650;
}
.dropdown-enter-active {
  transition: all 0.22s cubic-bezier(0.34, 1.4, 0.64, 1);
}
.dropdown-leave-active {
  transition: all 0.16s ease-in;
}
.dropdown-enter-from,
.dropdown-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.96);
}

.check-label {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  color: #3a3a3c;
  font-size: 12px;
  font-weight: 550;
}
.check-label input[type="checkbox"] {
  width: 16px;
  height: 16px;
  accent-color: #00b894;
  cursor: pointer;
}

/* 开始测速按钮 */
.btn-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  width: 100%;
  margin-top: 6px;
  padding: 10px;
  border: none;
  border-radius: 10px;
  background: #00b894;
  color: #fff;
  font-size: 14px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.2s;
}
.btn-primary:hover:not(:disabled) {
  background: #00a381;
  transform: translateY(-1px);
  box-shadow: 0 4px 12px rgba(0, 184, 148, 0.3);
}
.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.spinner {
  animation: spin 0.8s linear infinite;
}
@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

/* 结果卡片 */
.result-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* 空状态 */
.empty-hint {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  color: rgba(60, 60, 67, 0.25);
  font-size: 13px;
  font-weight: 500;
}

/* 测速大数字 */
.score-area {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 20px 0 14px;
}
.speed-main {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.speed-num {
  font-size: 56px;
  font-weight: 800;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  color: #00b894;
  line-height: 1;
  letter-spacing: -1px;
}
.speed-unit {
  font-size: 18px;
  font-weight: 650;
  color: rgba(0, 184, 148, 0.55);
}
.phase-tag {
  margin-top: 8px;
  padding: 4px 14px;
  border-radius: 20px;
  background: rgba(0, 184, 148, 0.08);
  color: #00b894;
  font-size: 12px;
  font-weight: 600;
}

/* 三项统计 */
.stats-grid {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.stat-card {
  flex: 1;
  min-width: 100px;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px;
  border-radius: 10px;
  background: rgba(118, 118, 128, 0.05);
  transition: background 0.15s;
}
.stat-card:hover {
  background: rgba(0, 184, 148, 0.06);
}
.stat-icon {
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  flex-shrink: 0;
}
.dl-icon {
  background: rgba(0, 184, 148, 0.12);
  color: #00b894;
}
.ul-icon {
  background: rgba(253, 121, 168, 0.12);
  color: #fd79a8;
}
.ping-icon {
  background: rgba(116, 185, 255, 0.12);
  color: #74b9ff;
}
.stat-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.stat-val {
  font-size: 15px;
  font-weight: 700;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  color: #2d3436;
}
.stat-label {
  font-size: 10px;
  color: rgba(60, 60, 67, 0.3);
  font-weight: 500;
}

/* 进度条 */
.progress-area {
  margin-top: 14px;
}
.progress-bar {
  height: 4px;
  border-radius: 2px;
  background: rgba(118, 118, 128, 0.1);
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  border-radius: 2px;
  background: linear-gradient(90deg, #00b894, #55efc4);
  transition: width 0.3s ease;
}
.progress-text {
  display: block;
  margin-top: 6px;
  font-size: 11px;
  color: rgba(60, 60, 67, 0.25);
  text-align: center;
}

/* 带宽评估 */
.eval-section {
  margin-top: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.eval-block {
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(118, 118, 128, 0.05);
  border: 0.5px solid rgba(0, 0, 0, 0.03);
}
.eval-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.eval-title {
  font-size: 12px;
  font-weight: 650;
  color: rgba(60, 60, 67, 0.35);
  text-transform: uppercase;
  letter-spacing: 0.4px;
}
.eval-badge {
  padding: 3px 12px;
  border-radius: 20px;
  font-size: 13px;
  font-weight: 700;
}
.gauge {
  height: 8px;
  border-radius: 4px;
  background: rgba(118, 118, 128, 0.12);
  overflow: hidden;
}
.gauge-fill {
  height: 100%;
  border-radius: 4px;
  transition: width 0.6s cubic-bezier(0.34, 1.2, 0.64, 1);
}
.eval-foot {
  margin-top: 8px;
  font-size: 12px;
  color: rgba(60, 60, 67, 0.45);
}
.eval-foot b {
  font-weight: 700;
}
.eval-desc {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: rgba(60, 60, 67, 0.55);
}

@media (max-width: 700px) {
  .speed-num {
    font-size: 40px;
  }
  .stats-grid {
    flex-direction: column;
  }
}
</style>
