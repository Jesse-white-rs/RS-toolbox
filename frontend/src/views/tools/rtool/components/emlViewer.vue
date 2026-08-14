<template>
  <TwoPage title="EML 邮件查看器">
    <div class="eml-tool">
      <!-- 载入区（未解析时显示） -->
      <div
        v-if="!mail"
        class="drop-zone"
        :class="{ 'drag-over': dragOver }"
        @click="triggerFile"
        @dragover.prevent="dragOver = true"
        @dragleave.prevent="dragOver = false"
        @drop.prevent="onDrop"
      >
        <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.18)" stroke-width="1.3">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
          <polyline points="22,6 12,13 2,6" />
        </svg>
        <p class="dz-title">点击选择或拖入 .eml 邮件文件</p>
        <p class="dz-sub">本地解析，文件不会上传</p>
        <input ref="fileInput" type="file" accept=".eml,message/rfc822,text/plain" hidden @change="onFileInput" />
      </div>

      <!-- 解析结果 -->
      <template v-else>
        <!-- 顶部操作栏 -->
        <div class="action-bar">
          <button class="tool-btn" @click="reselect">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            重新选择
          </button>
          <div class="view-tabs" v-if="mail.textBody && mail.htmlBody">
            <button :class="{ active: viewMode === 'html' }" @click="viewMode = 'html'">HTML 正文</button>
            <button :class="{ active: viewMode === 'text' }" @click="viewMode = 'text'">纯文本</button>
          </div>
        </div>

        <!-- 邮件元信息卡 -->
        <div class="meta-card">
          <div class="sender">
            <div class="avatar">{{ avatarText }}</div>
            <div class="sender-main">
              <div class="sender-name" @click="copyText(senderName)">{{ senderName }}</div>
              <div class="sender-mail" @click="copyText(senderEmail)">{{ senderEmail }}</div>
            </div>
          </div>

          <div class="meta-rows">
            <div class="meta-row">
              <span class="meta-label">收件人</span>
              <span class="meta-value" :title="mail.to" @click="copyText(mail.to || '')">{{ mail.to || "—" }}</span>
            </div>
            <div class="meta-row" v-if="mail.cc">
              <span class="meta-label">抄送</span>
              <span class="meta-value" :title="mail.cc" @click="copyText(mail.cc)">{{ mail.cc }}</span>
            </div>
            <div class="meta-row" v-if="mail.replyTo">
              <span class="meta-label">回复</span>
              <span class="meta-value" :title="mail.replyTo" @click="copyText(mail.replyTo)">{{ mail.replyTo }}</span>
            </div>
            <div class="meta-row">
              <span class="meta-label">时间</span>
              <span class="meta-value">{{ mail.date || "—" }}</span>
            </div>
            <div class="meta-row" v-if="mail.messageId">
              <span class="meta-label">Message-ID</span>
              <span class="meta-value mono" :title="mail.messageId" @click="copyText(mail.messageId)">{{ mail.messageId }}</span>
            </div>
          </div>

          <div class="subject" v-if="mail.subject">{{ mail.subject }}</div>
        </div>

        <!-- 正文 -->
        <div class="body-card">
          <iframe
            v-if="viewMode === 'html' && mail.htmlBody"
            class="html-frame"
            sandbox="allow-same-origin"
            :srcdoc="mail.htmlBody"
          ></iframe>
          <pre v-else-if="mail.textBody" class="text-body">{{ mail.textBody }}</pre>
          <div v-else class="no-body">该邮件没有可显示的正文</div>
        </div>

        <!-- 附件 -->
        <div class="attach-card" v-if="mail.attachments.length">
          <div class="attach-head">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
            </svg>
            附件（{{ mail.attachments.length }}）
          </div>
          <div class="attach-list">
            <div class="attach-item" v-for="(att, i) in mail.attachments" :key="i">
              <div class="att-icon">{{ fileExt(att.filename) }}</div>
              <div class="att-info">
                <div class="att-name" :title="att.filename">{{ att.filename }}</div>
                <div class="att-size">{{ formatSize(att.size) }} · {{ att.mime }}</div>
              </div>
              <button class="att-dl" @click="downloadAtt(att)" title="下载">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
                </svg>
              </button>
            </div>
          </div>
        </div>

        <div style="height: 30px"></div>
      </template>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";
import { parseEml, type ParsedMail, type Attachment } from "./emlParser";

const mail = ref<ParsedMail | null>(null);
const dragOver = ref(false);
const viewMode = ref<"html" | "text">("html");
const fileInput = ref<HTMLInputElement | null>(null);

const senderName = computed(() => nameOf(mail.value?.from));
const senderEmail = computed(() => emailOf(mail.value?.from));
const avatarText = computed(() => {
  const n = senderName.value;
  return n ? n.charAt(0).toUpperCase() : "?";
});

function nameOf(from?: string): string {
  if (!from) return "未知发件人";
  const m = from.match(/^["']?([^<"']+)["']?\s*</);
  if (m && m[1].trim()) return m[1].trim();
  const email = from.match(/[\w.+-]+@[\w.-]+/);
  if (email) return email[0].split("@")[0];
  return from;
}

function emailOf(from?: string): string {
  if (!from) return "";
  const m = from.match(/<([^>]+)>/);
  return m ? m[1] : from;
}

function triggerFile() {
  fileInput.value?.click();
}

function onFileInput(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0];
  if (f) handleFile(f);
}

function onDrop(e: DragEvent) {
  dragOver.value = false;
  const f = e.dataTransfer?.files?.[0];
  if (f) handleFile(f);
}

function handleFile(file: File) {
  if (!/\.eml$/i.test(file.name) && file.type !== "message/rfc822") {
    GlassMessage.warning("请选择 .eml 格式的邮件文件");
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const text = String(reader.result || "");
      mail.value = parseEml(text);
      viewMode.value = mail.value?.htmlBody ? "html" : "text";
      GlassMessage.success("邮件解析成功");
    } catch (err: any) {
      GlassMessage.error("解析失败：" + (err?.message || err));
    }
  };
  reader.onerror = () => GlassMessage.error("文件读取失败");
  reader.readAsText(file, "utf-8");
}

function reselect() {
  mail.value = null;
  viewMode.value = "html";
}

function fileExt(name: string): string {
  const m = name.match(/\.([^.]+)$/);
  if (!m) return "FILE";
  return m[1].slice(0, 4).toUpperCase();
}

function formatSize(bytes: number): string {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const v = bytes / Math.pow(1024, i);
  return `${v.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function downloadAtt(att: Attachment) {
  const a = document.createElement("a");
  a.href = att.dataUrl;
  a.download = att.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

async function copyText(t: string) {
  if (!t) return;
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
    GlassMessage.success("已复制");
  } catch {
    GlassMessage.error("复制失败");
  }
}
</script>

<style scoped>
.eml-tool {
  padding: 4px 2px;
}

/* 载入区 */
.drop-zone {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 60px 20px;
  background: rgba(255, 255, 255, 0.5);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 20px;
  border: 1.5px dashed rgba(0, 122, 255, 0.3);
  cursor: pointer;
  transition: all 0.2s;
}
.drop-zone:hover,
.drop-zone.drag-over {
  background: rgba(0, 122, 255, 0.06);
  border-color: rgba(0, 122, 255, 0.6);
}
.dz-title {
  margin: 6px 0 0;
  font-size: 15px;
  font-weight: 600;
  color: #1d1d1f;
}
.dz-sub {
  margin: 0;
  font-size: 12px;
  color: #999;
}

/* 操作栏 */
.action-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
  flex-wrap: wrap;
  gap: 8px;
}
.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 8px 14px;
  border: none;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  color: #555;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}
.tool-btn:active {
  transform: scale(0.96);
}
.view-tabs {
  display: inline-flex;
  background: rgba(120, 120, 128, 0.1);
  border-radius: 10px;
  padding: 3px;
}
.view-tabs button {
  border: none;
  background: transparent;
  color: #666;
  font-size: 12.5px;
  padding: 5px 14px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.18s;
}
.view-tabs button.active {
  background: #fff;
  color: #007aff;
  box-shadow: 0 1px 6px rgba(0, 0, 0, 0.08);
}

/* 元信息卡 */
.meta-card {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 14px;
  margin-bottom: 12px;
}
.sender {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 0.5px solid rgba(0, 0, 0, 0.06);
}
.avatar {
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: linear-gradient(135deg, #4da3ff, #007aff);
  color: #fff;
  font-size: 18px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.sender-main {
  min-width: 0;
}
.sender-name {
  font-size: 15px;
  font-weight: 700;
  color: #1d1d1f;
  cursor: pointer;
}
.sender-mail {
  font-size: 12.5px;
  color: #007aff;
  cursor: pointer;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.meta-rows {
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.meta-row {
  display: flex;
  gap: 10px;
  font-size: 13px;
  align-items: baseline;
}
.meta-label {
  flex-shrink: 0;
  width: 64px;
  color: #999;
}
.meta-value {
  color: #333;
  cursor: pointer;
  word-break: break-all;
}
.meta-value.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11.5px;
  color: #666;
}
.subject {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 0.5px solid rgba(0, 0, 0, 0.06);
  font-size: 15px;
  font-weight: 700;
  color: #1d1d1f;
  line-height: 1.4;
}

/* 正文 */
.body-card {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 14px;
  margin-bottom: 12px;
  min-height: 120px;
}
.html-frame {
  width: 100%;
  min-height: 420px;
  border: none;
  background: #fff;
  border-radius: 8px;
}
.text-body {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 13.5px;
  line-height: 1.7;
  color: #333;
  font-family: inherit;
}
.no-body {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100px;
  color: #bbb;
  font-size: 13px;
}

/* 附件 */
.attach-card {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 14px;
}
.attach-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13.5px;
  font-weight: 600;
  color: #555;
  margin-bottom: 10px;
}
.attach-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.attach-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  background: rgba(255, 255, 255, 0.5);
  border-radius: 10px;
  transition: background 0.18s;
}
.attach-item:hover {
  background: rgba(255, 255, 255, 0.85);
}
.att-icon {
  width: 38px;
  height: 38px;
  border-radius: 9px;
  background: linear-gradient(135deg, #ffd479, #ff9f0a);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}
.att-info {
  flex: 1;
  min-width: 0;
}
.att-name {
  font-size: 13.5px;
  color: #1d1d1f;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.att-size {
  font-size: 11.5px;
  color: #999;
}
.att-dl {
  border: none;
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
  width: 32px;
  height: 32px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.18s;
}
.att-dl:hover {
  background: rgba(0, 122, 255, 0.2);
}
.att-dl:active {
  transform: scale(0.92);
}
</style>
