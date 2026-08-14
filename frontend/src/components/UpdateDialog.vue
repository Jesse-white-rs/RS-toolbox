<template>
  <Rmodal
    v-model:visible="updateDialogVisible"
    :title="updateDialogTitle"
    :show-footer="showFooter"
    :confirm-text="confirmText"
    :cancel-text="cancelText"
    :loading="footerLoading"
    @confirm="onConfirm"
    @cancel="onCancel"
    @close="onCancel"
  >
    <div class="update-body">
      <p class="update-msg">{{ updateDialogMessage }}</p>
      <div v-if="updateStatus === 'downloading'" class="progress-wrap">
        <div class="progress-bar">
          <div class="progress-fill" :style="{ width: downloadPercent + '%' }" />
        </div>
        <div class="progress-text">{{ downloadPercent }}%</div>
      </div>
      <div v-if="currentVersion" class="version-hint">
        当前版本：{{ currentVersion }}
        <span v-if="latestVersion && updateStatus !== 'not-available'">
          → {{ latestVersion }}
        </span>
      </div>
    </div>
  </Rmodal>
</template>

<script setup lang="ts">
import { computed } from "vue";
import Rmodal from "../components/Modal/index.vue";
import {
  updateDialogVisible,
  updateDialogTitle,
  updateDialogMessage,
  updateStatus,
  downloadPercent,
  currentVersion,
  latestVersion,
  downloadUpdate,
  installUpdate,
} from "../stores/update-store";

const showFooter = computed(() =>
  ["available", "downloaded", "error", "not-available"].includes(updateStatus.value)
);

const confirmText = computed(() => {
  if (updateStatus.value === "available") return "下载更新";
  if (updateStatus.value === "downloaded") return "立即安装";
  return "确定";
});

const cancelText = computed(() => {
  if (updateStatus.value === "downloaded") return "稍后";
  if (updateStatus.value === "available") return "取消";
  return "关闭";
});

const footerLoading = computed(() => updateStatus.value === "downloading");

const onConfirm = async () => {
  if (updateStatus.value === "available") {
    await downloadUpdate();
    return;
  }
  if (updateStatus.value === "downloaded") {
    await installUpdate();
    return;
  }
  updateDialogVisible.value = false;
};

const onCancel = () => {
  if (updateStatus.value === "downloading") return;
  updateDialogVisible.value = false;
};
</script>

<style scoped>
.update-body {
  padding: 4px 2px 8px;
  min-width: 280px;
}
.update-msg {
  margin: 0 0 12px;
  color: #555;
  font-size: 14px;
  line-height: 1.6;
  max-height: 220px;
  overflow-y: auto;
  white-space: pre-wrap;
  word-break: break-word;
}
.progress-wrap {
  margin-bottom: 12px;
}
.progress-bar {
  height: 8px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.08);
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  background: linear-gradient(90deg, #3b82f6, #2563eb);
  border-radius: 4px;
  transition: width 0.2s ease;
}
.progress-text {
  margin-top: 6px;
  font-size: 12px;
  color: #888;
  text-align: right;
}
.version-hint {
  font-size: 12px;
  color: #999;
}
</style>
