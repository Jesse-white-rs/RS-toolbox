<template>
  <TwoPage title="备忘录">
    <template #header-action>
      <button class="help-btn" @click="showHelp = true" title="隐私说明">
        <svg-icon name="message-circle-help" />
      </button>
      <!-- 隐私说明弹窗 -->
      <Modal
        :visible="showHelp"
        title="隐私说明"
        :showFooter="true"
        confirmText="知道了"
        @confirm="showHelp = false"
        @update:visible="(v: boolean) => { showHelp = v; }"
      >
        <p class="privacy-text">
          备忘录的数据是存储于本地的，不会上传泄露您的隐私。
        </p>
      </Modal>
    </template>
    <memoModal />
  </TwoPage>
</template>

<script setup lang="ts">
import { ref } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import memoModal from "./memoModal.vue";
import Modal from "../../../../components/Modal/index.vue";

const showHelp = ref(false);
</script>

<style scoped>
.help-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(10px);
  color: #888;
  font-size: 18px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  transition: all 0.2s;
}

.help-btn:hover {
  background: rgba(255, 255, 255, 0.9);
  color: #555;
}

.help-btn:active {
  transform: scale(0.92);
}

.privacy-text {
  font-size: 14px;
  color: #555;
  line-height: 1.8;
  text-align: center;
  padding: 8px 0;
}
</style>
