<template>
  <TwoPage title="一键优化">
    <div class="optimize-wrap">
      <div class="yjyh-button" @click="handleOptimizeAll">
        <div class="button-content">
          <svg
            class="button-icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
            <path d="M21 3v5h-5" />
          </svg>
          <span class="button-text">一键清理优化</span>
        </div>
      </div>
    </div>

    <!-- 进度弹窗 -->
    <Modal
      v-model:visible="progressDialog"
      title="正在清理优化"
      :show-footer="false"
      @cancel="progressDialog = false"
    >
      <div class="progress-body">
        <div class="progress-text">{{ progressText }}</div>
        <el-progress
          :percentage="progressPercent"
          :stroke-width="12"
          :status="progressPercent >= 100 ? 'success' : ''"
          class="optimize-progress"
        />
      </div>
    </Modal>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, onUnmounted } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import Modal from "../../../../components/Modal/index.vue";

const progressDialog = ref(false);
const progressText = ref("");
const progressPercent = ref(0);

let reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
let abortCtl: AbortController | null = null;

function updateByMessage(message: string) {
  // 后端 message 形如：✅ 1/4: 关闭非必要后台进程 完成
  progressText.value = message.replace(/^[✅❌]\s*/, "");

  const m = message.match(/(\d+)\/(\d+)/);
  if (m) {
    const current = parseInt(m[1], 10);
    const total = parseInt(m[2], 10);
    if (total > 0) {
      progressPercent.value = Math.min(100, Math.round((current / total) * 100));
    }
  }
}

async function handleOptimizeAll() {
  progressDialog.value = true;
  progressText.value = "初始化清理任务...";
  progressPercent.value = 0;

  // 关闭已有连接
  if (reader) {
    try {
      await reader.cancel();
    } catch {}
    reader = null;
  }
  if (abortCtl) abortCtl.abort();

  abortCtl = new AbortController();
  try {
    const resp = await fetch("http://127.0.0.1:1494/api/sse/fix/pc-optimize", {
      signal: abortCtl.signal,
    });
    if (!resp.body) throw new Error("无响应流");

    reader = resp.body.getReader();
    const decoder = new TextDecoder("utf-8");
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      // 按 SSE 事件边界（空行）切分
      const events = buffer.split("\n\n");
      buffer = events.pop() || "";

      for (const evt of events) {
        const line = evt
          .split("\n")
          .find((l) => l.startsWith("data:"));
        if (!line) continue;
        const payload = line.slice(5).trim();
        try {
          const obj = JSON.parse(payload);
          const msg: string = obj.message || "";
          if (obj.code === 0) {
            // 完成事件
            updateByMessage(msg);
            progressPercent.value = 100;
            progressText.value = msg;
          } else if (msg) {
            updateByMessage(msg);
          }
        } catch {
          // 忽略无法解析的片段
        }
      }
    }
  } catch (err: any) {
    if (err?.name !== "AbortError") {
      progressText.value = "清理任务出错：" + (err?.message || err);
    }
  } finally {
    reader = null;
  }
}

onUnmounted(() => {
  if (reader) {
    reader.cancel().catch(() => {});
    reader = null;
  }
  if (abortCtl) abortCtl.abort();
});
</script>

<style scoped>
.optimize-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 48px 16px;
}

.yjyh-button {
  position: relative;
  width: 220px;
  height: 64px;
  border-radius: 32px;
  background: linear-gradient(135deg, #ff9a3c, #ff6b35);
  box-shadow: 0 8px 24px rgba(255, 107, 53, 0.35);
  cursor: pointer;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
  user-select: none;
  overflow: hidden;
}

.yjyh-button::before {
  content: "";
  position: absolute;
  top: 0;
  left: -100%;
  width: 100%;
  height: 100%;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(255, 255, 255, 0.35),
    transparent
  );
  transition: left 0.6s ease;
}

.yjyh-button:hover {
  transform: translateY(-2px);
  box-shadow: 0 12px 32px rgba(255, 107, 53, 0.45);
}

.yjyh-button:hover::before {
  left: 100%;
}

.yjyh-button:active {
  transform: translateY(0);
  box-shadow: 0 4px 16px rgba(255, 107, 53, 0.3);
}

.button-content {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: 100%;
  color: #fff;
}

.button-icon {
  width: 22px;
  height: 22px;
}

.button-text {
  font-size: 17px;
  font-weight: 600;
  letter-spacing: 1px;
}

.progress-body {
  padding: 8px 4px;
}

.progress-text {
  font-size: 14px;
  color: #4a4a4a;
  margin-bottom: 16px;
  min-height: 20px;
  line-height: 1.5;
  word-break: break-all;
}

.optimize-progress {
  width: 100%;
}
</style>
