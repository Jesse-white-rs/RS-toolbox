<template>
  <el-container class="layout-container">
    <!-- 拖拽区域 -->
    <div class="drag-region"></div>

    <!-- 侧边栏 -->
    <el-aside class="aside-container" width="165px">
      <sidebar></sidebar>
    </el-aside>

    <!-- 主内容区域 -->
    <el-container class="main-container">
      <el-main class="content-container">
        <content></content>
      </el-main>
    </el-container>

    <UpdateDialog />
  </el-container>
</template>

<script lang="ts" setup>
import sidebar from "../layout/sidebar.vue";
import content from "../layout/content.vue";
import UpdateDialog from "../components/UpdateDialog.vue";
import { recordButtonClick } from "../api/services/dashboard-api.ts";
import { onMounted } from "vue";
import { silentCheckUpdate, loadCurrentVersion } from "../stores/update-store";

onMounted(() => {
  recordButtonClick("index");
  loadCurrentVersion();
  // 启动后静默检查更新（有新版本才弹窗）
  silentCheckUpdate();
});
</script>

<style>
/* ================= 拖拽区域 ================= */
.drag-region {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  height: 65px;
  width: 85%;
  -webkit-app-region: drag;
  z-index: 9999;
}

/* ================= 整体外壳 ================= */
.layout-container {
  height: 100vh;
  width: 100vw;
  margin: 0;
  overflow: hidden;
  position: fixed;
  inset: 0;
  border-radius: 12px;
  
  /* 关键：禁用默认选中 */
  -webkit-user-select: none;
  -moz-user-select: none;
  -ms-user-select: none;
  user-select: none;
  -webkit-touch-callout: none;
  -webkit-tap-highlight-color: transparent;
}

/* ================= 侧边栏卡片 ================= */
.aside-container {
  border-top-left-radius: 12px;
  border-bottom-left-radius: 12px;

  background-color: #ffffff;

  /* 关键：高级卡片阴影 */
  box-shadow:
    0 10px 28px rgba(0, 0, 0, 0.18),
    inset -1px 0 0 rgba(0, 0, 0, 0.04),
    inset 0 1px 0 rgba(255, 255, 255, 0.9);

  border: 1px solid rgba(0, 0, 0, 0.099);
  border-right: none;
}

/* ================= 主内容卡片 ================= */
.main-container {
  flex: 1;
  height: 100%;
  margin: 0;
  padding: 0;
  background-color: rgb(248, 248, 248);
  /* 更接近 Apple 白 */
  border-top-right-radius: 12px;
  border-bottom-right-radius: 12px;
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-left: none;
}

/* ================= 内容区域 ================= */
.content-container {
  flex: 1;
  margin: 0;
  padding: 0;
  overflow: auto;
}
</style>
