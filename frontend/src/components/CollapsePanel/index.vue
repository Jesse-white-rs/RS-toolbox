<template>
  <div class="collapse-panel">
    <el-row class="collapse-header" @click="toggleCollapse">
      <el-col :span="23"
        ><span class="header-title">{{ title }}</span></el-col
      >
      <el-col :span="1" class="collapse-arrow-col"
        ><span
          class="collapse-chevron"
          :class="{ 'is-collapsed': isCollapsed }"
        ></span
      ></el-col>
    </el-row>
    <Transition name="collapse-fade">
      <div class="collapse-content" v-show="!isCollapsed">
        <el-row
          v-if="needSecurity && !isVerified"
          class="security-code-container"
        >
          <el-col :span="10">
            <el-input
              v-model="securityCode"
              type="password"
              placeholder="请输入安全码"
              :maxlength="6"
              @keyup.enter="verifySecurityCode"
              style="margin-right: 8px"
            />
          </el-col>
          <el-col :span="10">
            <el-button
              type="primary"
              @click="verifySecurityCode"
              :loading="verifying"
              >验证</el-button
            >
          </el-col>
          <p v-if="verifyError" class="error-message">{{ verifyError }}</p>
          <el-col :span="24">
            <p style="color: red">
              "该功能涉及危险操作，仅面向it人员使用，因此加密"
            </p>
          </el-col>
        </el-row>
        <slot v-else></slot>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { ElMessage } from "element-plus";

const props = withDefaults(
  defineProps<{
    title: string;
    icon?: string;
    defaultCollapsed?: boolean;
    securityCode?: string;
    needSecurity?: boolean;
  }>(),
  {
    icon: "settings",
    defaultCollapsed: false,
    securityCode: "123456",
    needSecurity: false,
  }
);

const isCollapsed = ref(props.defaultCollapsed);
const isVerified = ref(false);
const securityCode = ref("");
const verifying = ref(false);
const verifyError = ref("");

function toggleCollapse() {
  isCollapsed.value = !isCollapsed.value;
  if (isCollapsed.value && props.needSecurity) {
    isVerified.value = false;
    securityCode.value = "";
    verifyError.value = "";
  }
}

function verifySecurityCode() {
  if (!securityCode.value) {
    verifyError.value = "请输入安全码";
    return;
  }
  verifying.value = true;
  verifyError.value = "";
  setTimeout(() => {
    if (securityCode.value === props.securityCode) {
      isVerified.value = true;
      ElMessage.success("验证成功");
    } else {
      verifyError.value = "安全码错误";
    }
    verifying.value = false;
  }, 500);
}
</script>

<style scoped>
.collapse-panel {
  background: #ffffff;
  margin-left: 3px;
  margin-right: 3px;
  border-radius: 8px;
  margin-bottom: 10px;

  border: 1px solid #ececec;

  transition: border-color 0.2s ease;
  overflow: hidden;
}

/* Header */
.collapse-header {
  padding: 12px 14px;
  cursor: pointer;
  border-radius: 8px;

  display: flex;
  align-items: center;
  transition: background 0.2s ease;
}

.collapse-header:hover {
  background: #f7f8fa;
}

.collapse-header:active {
  background: #eef0f3;
}

.header-icon {
  font-size: 14px;
  color: #888;
  margin: 3px 6px;
}

.header-title {
  margin-left: 8px;
  font-size: 14px;
  font-weight: 500;
  color: #4a4a4a;
}

/* 折叠箭头列：保证有足够宽度，避免被 el-col 挤压裁剪 */
.collapse-arrow-col {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 18px;
}

/* 自编辑折叠箭头（纯 CSS，无图标库依赖） */
.collapse-chevron {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-right: 2px solid #999;
  border-bottom: 2px solid #999;
  transform: rotate(-135deg); /* 展开态：向上 (^) */
  transition: transform 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}

/* 收起态：向下 (v) */
.collapse-chevron.is-collapsed {
  transform: rotate(45deg);
}

/* 内容 */
.collapse-content {
  padding: 12px 14px;
  position: relative;
  overflow: hidden;
  background: #fafbfc;
  border-top: 1px solid #ececec;
  border-radius: 0 0 8px 8px;
}

/* 折叠动画 */
.collapse-fade-enter-active,
.collapse-fade-leave-active {
  transition: max-height 0.45s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.35s ease,
    transform 0.35s cubic-bezier(0.4, 0, 0.2, 1);
}

.collapse-fade-enter-from,
.collapse-fade-leave-to {
  max-height: 0;
  opacity: 0;
  transform: translateY(-6px) scale(0.985);
}

.collapse-fade-enter-to,
.collapse-fade-leave-from {
  max-height: 800px;
  opacity: 1;
  transform: translateY(0) scale(1);
}

/* 安全码提示 */
.security-code-container {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.error-message {
  color: #ff4d4f;
  font-size: 14px;
  margin: 0 0 0 8px;
}
</style>
