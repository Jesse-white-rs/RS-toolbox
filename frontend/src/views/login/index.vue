<template>
  <div class="login-container">
    <el-row>
      <div class="login-form">
        <t-form
          ref="form"
          :data="store.loginFormData"
          :rules="store.LOGIN_FORM_RULES"
          :label-width="0"
          @submit="store.loginOnSubmit"
        >
          <t-form-item name="account">
            <t-input
              v-model="store.loginFormData.account"
              clearable
              placeholder="账号"
            >
              <template #prefix-icon>
                <user-icon />
              </template>
            </t-input>
          </t-form-item>

          <t-form-item name="password">
            <t-input
              v-model="store.loginFormData.password"
              type="password"
              clearable
              placeholder="密码"
            >
              <template #prefix-icon>
                <lock-on-icon />
              </template>
            </t-input>
          </t-form-item>
          <t-form-item>
            <button class="ios-glass-btn primary" type="submit">登录</button>
          </t-form-item>
        </t-form>
        <el-divider v-show="!showQywxLogin"></el-divider>
        <button
          v-if="!showQywxLogin"
          class="ios-glass-btn success"
          style="width: 100%"
          @click="showQywxLogin1"
        >
          企业微信扫码登录
        </button>
      </div>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import { ElDivider } from "element-plus";
import { useRouter } from "vue-router";
import { useUserStore } from "../../stores/user-store";

const store = useUserStore();
const router = useRouter();
const showQywxLogin = ref(false);

const showQywxLogin1 = () => {
  store.loginModalVisible = false;
  window.electronAPI.qywxLogin().then((token) => {
    if (token) {
      localStorage.setItem("token", token);
      store.token = token;
      console.log("token:", token);
      store.autoLogin();
    }
    router.push("/apps");
  });
};
</script>

<style scoped>
.login-form {
  padding: 40px 30px 30px 30px;
  width: 100%;
  max-width: 360px;
  margin: 0 auto;
}

.ios-glass-btn {
  all: unset;
  box-sizing: border-box;
  cursor: pointer;

  position: relative;
  height: 46px;
  width: 100%;
  border-radius: 14px;

  display: inline-flex;
  align-items: center;
  justify-content: center;

  font-weight: 500;
  font-size: small;
  letter-spacing: 0.5px;

  backdrop-filter: blur(18px) saturate(1.4);
  -webkit-backdrop-filter: blur(18px) saturate(1.4);

  border: 1px solid rgba(255, 255, 255, 0.45);

  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.7),
    inset 0 -1px 0 rgba(0, 0, 0, 0.08), 0 8px 20px rgba(0, 0, 0, 0.12);

  transition: transform 0.35s cubic-bezier(0.4, 0, 0.2, 1),
    box-shadow 0.35s cubic-bezier(0.4, 0, 0.2, 1), filter 0.35s;
}

.ios-glass-btn::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;

  background: linear-gradient(
    120deg,
    rgba(255, 255, 255, 0.55),
    rgba(255, 255, 255, 0.25) 35%,
    transparent 60%
  );

  opacity: 0.75;
  pointer-events: none;
}

.ios-glass-btn.primary {
  background: linear-gradient(
    180deg,
    rgba(70, 120, 255, 0.85),
    rgba(55, 100, 235, 0.85)
  );
  color: #fff;
}

.ios-glass-btn:hover {
  transform: translateY(-1.5px);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.8),
    inset 0 -1px 0 rgba(0, 0, 0, 0.1), 0 14px 32px rgba(0, 0, 0, 0.18);
}

.ios-glass-btn:active {
  transform: translateY(0.5px) scale(0.98);
  filter: brightness(0.95);
}

.ios-glass-btn.success {
  background: linear-gradient(
    180deg,
    rgba(235, 240, 238, 0.9),
    rgba(215, 225, 220, 0.9)
  );
  color: #2e4d42;
}

/* ================= 输入框样式优化 ================= */
:deep(.t-input) {
  border-radius: 12px !important;
  border: 1px solid rgba(255, 255, 255, 0.4) !important;
  background: rgba(255, 255, 255, 0.8) !important;
  backdrop-filter: blur(12px) saturate(1.6) !important;
  -webkit-backdrop-filter: blur(12px) saturate(1.6) !important;

  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9),
    inset 0 -1px 0 rgba(0, 0, 0, 0.05), 0 4px 12px rgba(0, 0, 0, 0.08) !important;

  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1) !important;
}

:deep(.t-input:hover) {
  border-color: rgba(255, 255, 255, 0.6) !important;
  background: rgba(255, 255, 255, 0.9) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95),
    inset 0 -1px 0 rgba(0, 0, 0, 0.08), 0 6px 18px rgba(0, 0, 0, 0.12) !important;
}

:deep(.t-input:focus) {
  border-color: rgba(70, 120, 255, 0.6) !important;
  background: rgba(255, 255, 255, 0.95) !important;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.95),
    inset 0 -1px 0 rgba(0, 0, 0, 0.1), 0 0 0 2px rgba(70, 120, 255, 0.2),
    0 8px 24px rgba(0, 0, 0, 0.15) !important;
}

:deep(.t-input__prefix) {
  color: rgba(70, 70, 70, 0.7) !important;
  margin-right: 8px !important;
}

:deep(.t-input__inner) {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  color: #2a2a2a !important;
  font-family: 黑体 !important;
}

:deep(.t-input__inner::placeholder) {
  color: rgba(100, 100, 100, 0.6) !important;
}

/* 输入框图标样式 */
:deep(.t-input__prefix-icon) {
  font-size: 16px !important;
  opacity: 0.8 !important;
}

/* 清除按钮样式 */
:deep(.t-input__suffix-clear) {
  border-radius: 50% !important;
  background: rgba(0, 0, 0, 0.05) !important;
  transition: all 0.2s ease !important;
}

:deep(.t-input__suffix-clear:hover) {
  background: rgba(0, 0, 0, 0.1) !important;
  transform: scale(1.1) !important;
}
</style>
