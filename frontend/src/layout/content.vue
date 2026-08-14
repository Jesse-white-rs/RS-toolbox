<template>
  <div class="content-wrapper">
    <el-row>
      <el-col :span="isMaximized ? 23 : 21"></el-col>
      <el-col :span="isMaximized ? 1 : 3" style="display: flex">
        <div class="min-btn" @click="minimizeWindow"></div>
        <div
          class="tg-btn"
          :class="{ 'is-max': isMaximized }"
          @click="toggleMaximize"
        ></div>
        <div class="close-btn" @click="closeWindow"></div>
      </el-col>
    </el-row>

    <transition name="m-trans" appear>
      <!-- 渲染页面 --->
      <router-view></router-view>
    </transition>
  </div>
</template>

<script lang="ts" setup>
import { isMaximized } from "./layout";

// 监听窗口状态变化
window.addEventListener("window-state-changed", ((
  event: CustomEvent<{ isMaximized: boolean }>,
) => {
  console.log("Window state changed event received in Vue:", event.detail);
  isMaximized.value = event.detail.isMaximized;
}) as EventListener);

const minimizeWindow = () => {
  console.log("Minimize clicked");
  if (window.electronAPI?.windowControl?.minimize) {
    window.electronAPI.windowControl.minimize();
  } else {
    console.error("electronAPI.windowControl.minimize is not available");
  }
};

const toggleMaximize = () => {
  console.log("Toggle maximize clicked, current state:", isMaximized.value);
  if (window.electronAPI?.windowControl?.maximize) {
    window.electronAPI.windowControl.maximize();
  } else {
    console.error("electronAPI.windowControl.maximize is not available");
  }
};

const closeWindow = () => {
  console.log("Close clicked");
  if (window.electronAPI?.windowControl?.close) {
    window.electronAPI.windowControl.close();
  } else {
    console.error("electronAPI.windowControl.close is not available");
  }
};
</script>

<style scoped>
.content-wrapper {
  cursor: pointer;
  height: 100%;
  width: 100%;
  padding: 20px 15px;
  box-sizing: border-box;
  position: relative;
}
.min-btn,
.tg-btn,
.close-btn {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  position: relative;
  cursor: pointer;

  /* 🧊 液态玻璃本体 */
  /* background: radial-gradient(
    circle at 30% 30%,
    rgba(255, 255, 255, 0.75),
    rgba(255, 255, 255, 0.25) 60%,
    rgba(255, 255, 255, 0.15)
  );
  */

  backdrop-filter: blur(14px) saturate(180%);
  -webkit-backdrop-filter: blur(14px) saturate(180%);

  /* 🧠 Vision Pro 光学阴影（小而真实） */
  box-shadow:
    0 6px 14px rgba(0, 0, 0, 0.18),
    inset 0 1px 1px rgba(255, 255, 255, 0.6),
    inset 0 -1px 1px rgba(0, 0, 0, 0.12);

  display: flex;
  align-items: center;
  justify-content: center;

  transition:
    transform 0.25s cubic-bezier(0.25, 1, 0.4, 1),
    box-shadow 0.25s ease,
    background 0.25s ease;
}

/* 🧊 悬浮感 */
.min-btn:hover,
.tg-btn:hover,
.close-btn:hover {
  transform: translateY(-1.5px) scale(1.05);
  box-shadow:
    0 10px 22px rgba(0, 0, 0, 0.25),
    inset 0 1px 1px rgba(255, 255, 255, 0.7),
    inset 0 -1px 1px rgba(0, 0, 0, 0.15);
}

/* 👆 按压反馈 */
.min-btn:active,
.tg-btn:active,
.close-btn:active {
  transform: scale(0.92);
  box-shadow:
    0 4px 10px rgba(0, 0, 0, 0.18),
    inset 0 2px 4px rgba(0, 0, 0, 0.2);
}

.min-btn {
  margin-right: 5px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background-color: #4ad366;
  box-shadow: 1px 1px 10px rgb(76, 214, 168);
  color: rgba(255, 255, 255, 0);
  transition-duration: 0.5s;
}

.min-btn:hover {
  background-color: #27853a;
  box-shadow: 1px 1px 20px rgb(76, 214, 168);
  color: white;
}

.min-btn:active {
  background-color: #39cc56;
  box-shadow: 1px 1px 20px rgb(76, 214, 168);
  color: white;
}

.tg-btn {
  margin-right: 5px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background-color: #e8a44c;
  box-shadow: 1px 1px 10px rgb(255, 170, 79);
  color: rgba(255, 255, 255, 0);
  transition-duration: 0.5s;
}

.tg-btn:hover {
  background-color: #a8732f;
  box-shadow: 1px 1px 20px rgb(255, 170, 79);
  color: white;
}

.tg-btn:active {
  background-color: #d5943e;
  transition-duration: 0.5s;
  box-shadow: 1px 1px 20px rgb(255, 170, 79);
  color: white;
}

.close-btn {
  margin-right: 5px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background-color: #f04646ec;
  box-shadow: 1px 1px 10px rgb(255, 123, 93);
  color: rgba(255, 255, 255, 0);
  transition-duration: 0.5s;
}

.close-btn:active {
  background-color: #b63030;
  box-shadow: 1px 1px 20px rgb(255, 123, 93);
  color: white;
}

.close-btn:hover {
  background-color: #de3a3a;
  box-shadow: 1px 1px 20px rgb(255, 123, 93);
  color: white;
}

/* 红绿灯按钮内置字形（纯 CSS，零依赖，任何构建下都必定渲染） */
/* 最小化：横线 */
.min-btn::before {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 9px;
  height: 2px;
  background: currentColor;
  border-radius: 1px;
  transform: translate(-50%, -50%);
}

/* 最大化：方框；还原态：两个错位方框 */
.tg-btn::before {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 9px;
  height: 9px;
  border: 2px solid currentColor;
  box-sizing: border-box;
  transform: translate(-50%, -50%);
}
.tg-btn.is-max::before {
  top: 40%;
  left: 38%;
}
.tg-btn.is-max::after {
  content: "";
  position: absolute;
  top: 58%;
  left: 56%;
  width: 9px;
  height: 9px;
  border: 2px solid currentColor;
  background: #e8a44c;
  box-sizing: border-box;
  transform: translate(-50%, -50%);
}

/* 关闭：叉号 */
.close-btn::before,
.close-btn::after {
  content: "";
  position: absolute;
  top: 50%;
  left: 50%;
  width: 11px;
  height: 2px;
  background: currentColor;
  border-radius: 1px;
}
.close-btn::before {
  transform: translate(-50%, -50%) rotate(45deg);
}
.close-btn::after {
  transform: translate(-50%, -50%) rotate(-45deg);
}

/* 过渡动画 */
/* 🍎 iOS 光感过渡动画 */
.m-trans-enter-active,
.m-trans-leave-active {
  transition:
    opacity 0.45s cubic-bezier(0.22, 0.61, 0.36, 1),
    transform 0.45s cubic-bezier(0.22, 0.61, 0.36, 1),
    filter 0.45s ease;
  will-change: transform, opacity, filter;
}

/* ⬅️ 进入初始：光雾 + 位移 */
.m-trans-enter-from {
  opacity: 0;
  transform: translateX(-120px) scale(0.98);
  /* filter: blur(14px) brightness(1.15); */
}

/* ✅ 进入完成 */
.m-trans-enter-to {
  opacity: 1;
  transform: translateX(0) scale(1);
  filter: blur(0) brightness(1);
}

/* ➡️ 离开：轻微暗下去 */
.m-trans-leave-from {
  opacity: 1;
  transform: translateX(0) scale(1);
  filter: blur(0) brightness(1);
}

.m-trans-leave-to {
  opacity: 0;
  transform: translateX(40px) scale(0.98);
  filter: blur(10px) brightness(0.85);
}
</style>
