<template>
  <TwoPage title="批量下载图片">
    <!-- 右上角清空 -->
    <template #header-action>
      <button class="ios-clear-btn" @click="handleClear">
        <svg-icon name="delete" />
        清空
      </button>
    </template>

    <div class="page-wrap">
      <div class="download-card ios-glass">
        <!-- 图片链接 -->
        <div class="form-row">
          <div class="label">图片链接</div>
          <textarea
            v-model="urls"
            class="ios-textarea"
            rows="5"
            placeholder="每行一个图片链接"
          />
        </div>

        <!-- 保存路径 -->
        <div class="form-row">
          <div class="label">保存路径</div>
          <div class="input-line">
            <div class="ios-input">
              {{ outputDir || "请选择保存路径" }}
            </div>
            <button class="ios-btn" @click="selectOutputDir">选择</button>
          </div>
        </div>

        <!-- 文件前缀 -->
        <div class="form-row">
          <div class="label">文件命名</div>
          <input
            v-model="prefix"
            class="ios-input"
            placeholder="可选，如 myimg_"
          />
        </div>

        <!-- 开始下载 -->
        <button
          class="ios-primary-btn"
          :disabled="downloading"
          @click="startDownload"
        >
          {{ downloading ? "正在下载…" : "开始下载" }}
        </button>

        <!-- 结果 -->
        <div v-if="downloadFinished" class="result-info">
          <span class="success">成功 {{ successCount }}</span>
          <span v-if="failCount" class="fail">失败 {{ failCount }}</span>
          <button v-if="outputDir" class="link-btn" @click="openFolder">
            查看
          </button>
        </div>
      </div>
    </div>

    <!-- 进度弹窗（保持你原来的） -->
    <Modal
      v-model:visible="progressDialogVisible"
      title="下载进度"
      :closeOnClickOverlay="false"
    >
      <div class="progress-content">
        <el-progress
          :percentage="progressPercent"
          :text-inside="true"
          :stroke-width="20"
          status="success"
        />
        <div class="progress-message">{{ progressMessage }}</div>
      </div>
    </Modal>
  </TwoPage>
</template>

<script setup>
import { ref, computed } from "vue";
import Modal from "../../../../components/Modal/index.vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import glassMessage from "../../../../components/GlassMessage/glassMessage";

const urls = ref("");
const outputDir = ref("");
const prefix = ref("");

const downloading = ref(false);
const progress = ref(0);
const total = ref(0);
const progressMessage = ref("");
const successCount = ref(0);
const failCount = ref(0);
const downloadFinished = ref(false);
const progressDialogVisible = ref(false);

const progressPercent = computed(() =>
  total.value ? Math.round((progress.value / total.value) * 100) : 0,
);

const selectOutputDir = async () => {
  if (window.electronAPI?.selectFolder) {
    const path = await window.electronAPI.selectFolder();
    if (path) outputDir.value = path;
  } else {
    glassMessage.warning("未检测到 Electron 环境");
  }
};

const openFolder = () => {
  if (window.electronAPI?.openFolder && outputDir.value) {
    window.electronAPI.openFolder(outputDir.value);
  }
};

const handleClear = () => {
  // 清空数据
  urls.value = "";
  outputDir.value = "";
  prefix.value = "";
  successCount.value = 0;
  failCount.value = 0;
  downloadFinished.value = false;

  // 添加清空完成的视觉反馈
  glassMessage.success("已清空所有内容");
};

const startDownload = () => {
  const imageUrls = urls.value
    .split("\n")
    .map((v) => v.trim())
    .filter(Boolean);

  if (!imageUrls.length || !outputDir.value) {
    glassMessage.warning("请输入有效链接并选择保存路径");
    return;
  }

  downloading.value = true;
  downloadFinished.value = false;
  progress.value = 0;
  total.value = imageUrls.length;
  progressDialogVisible.value = true;
  progressMessage.value = "准备开始…";

  const params = new URLSearchParams({
    urls: imageUrls.join(","),
    output_dir: outputDir.value,
    prefix: prefix.value,
  });

  const sseUrl = `http://127.0.0.1:1494/api/sse/download-images?${params}`;

  const es = new EventSource(sseUrl);

  es.onmessage = (e) => {
    const data = JSON.parse(e.data);
    if (data.message) {
      progressMessage.value = data.message;
      if (data.message.startsWith("✅") || data.message.startsWith("❌")) {
        progress.value++;
      }
    }
    if (data.code !== undefined) {
      successCount.value = data.data?.downloaded.length || 0;
      failCount.value = data.data?.failed.length || 0;
      downloading.value = false;
      downloadFinished.value = true;
      setTimeout(() => (progressDialogVisible.value = false), 1200);
      es.close();
    }
  };

  es.onerror = () => {
    downloading.value = false;
    progressMessage.value = "SSE 连接错误";
    progressDialogVisible.value = false;
    es.close();
  };
};
</script>

<style scoped>
.page-wrap {
  display: flex;
  justify-content: center;
  padding-top: 20px;
}

/* 玻璃卡片 */
.download-card {
  width: 100%;
  max-width: 520px;
  padding: 24px;
  border-radius: 22px;

  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.75),
    rgba(255, 255, 255, 0.55)
  );

  backdrop-filter: blur(18px);
  box-shadow:
    0 20px 40px rgba(0, 0, 0, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

/* 表单结构 */
.form-row {
  margin-bottom: 18px;
  margin-right: 26px;
}

.label {
  font-size: 14px;
  color: #666;
  margin-bottom: 6px;
}

/* 输入 */
.ios-input {
  width: 100%;
  padding: 10px 14px;
  border-radius: 14px;
  border: none;
  font-size: 13px;
  color: #555;

  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(8px);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.08);
}

/* 文本域 */
.ios-textarea {
  width: 100%;
  padding: 12px 14px;
  border-radius: 16px;
  border: none;
  resize: none;

  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(8px);
  box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.08);
}

/* 行内 */
.input-line {
  display: flex;
  gap: 10px;
}

/* 普通按钮 */
.ios-btn {
  padding: 0 19px;
  border-radius: 14px;
  border: none;
  cursor: pointer;
  white-space: nowrap;
  flex-shrink: 0;
  min-width: 64px;
  background: rgba(255, 255, 255, 0.85);
  color: #007aff;
  font-weight: 500;

  box-shadow:
    0 6px 14px rgba(0, 0, 0, 0.1),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

.ios-btn:active {
  transform: scale(0.96);
}

/* 主按钮 */
.ios-primary-btn {
  width: 100%;
  margin-top: 8px;
  padding: 12px 0;
  border-radius: 18px;
  border: none;

  background: linear-gradient(180deg, #4da3ff, #007aff);
  color: white;
  font-size: 15px;
  font-weight: 600;

  box-shadow:
    0 12px 24px rgba(0, 122, 255, 0.35),
    inset 0 1px 0 rgba(255, 255, 255, 0.6);
}

.ios-primary-btn:disabled {
  opacity: 0.5;
}

/* 结果 */
.result-info {
  margin-top: 16px;
  text-align: center;
  font-size: 14px;
}

.success {
  color: #2ecc71;
  margin-right: 10px;
}

.fail {
  color: #ff4d4f;
}

.link-btn {
  background: none;
  border: none;
  color: #007aff;
  cursor: pointer;
}

/* 右上角清空 */
.ios-clear-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: 999px;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;

  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(10px);
  color: #ff3b30;

  box-shadow:
    0 4px 10px rgba(0, 0, 0, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.8);
}

.ios-clear-btn:hover {
  background: rgba(255, 255, 255, 0.9);
  transform: translateY(-1px);
  box-shadow:
    0 6px 15px rgba(0, 0, 0, 0.12),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);
}

.ios-clear-btn:active {
  transform: scale(0.95) translateY(0);
  transition: transform 0.1s ease;
}
</style>
