<template>
  <Rpage>
    <template #content>
      <div class="header-container">
        <div class="title-text">RS </div>
        <div class="os-text">Toolbox </div>
      </div>

      <div class="make-card" @click="goToGithub">
        <el-row class="make-member">作者：RS White &ensp;&ensp;QQ：1940449715</el-row>
        <el-row class="make-member">github：https://github.com/Jesse-white-rs/RS-Toolbox</el-row>
        <el-row class="make-member">版本：{{ currentVersion || "—" }}</el-row>
        <el-row class="make-member">"windows电脑的瑞士军刀"&ensp;&ensp;</el-row>
      </div>

      <div class="update-actions">
        <button class="check-btn" type="button" @click.stop="onCheckUpdate">
          检查更新
        </button>
      </div>
    </template>
  </Rpage>
</template>
<script setup lang="ts">
import { onMounted } from "vue";
import Rpage from "../../components/newPage/index.vue";
import { checkUpdate, currentVersion, loadCurrentVersion } from "../../stores/update-store";

const goToGithub = () => {
  if (window.electronAPI && window.electronAPI.openInChrome) {
    window.electronAPI.openInChrome("https://github.com/Jesse-white-rs/RS-Toolbox");
  }
};

const onCheckUpdate = () => {
  checkUpdate();
};

onMounted(() => {
  loadCurrentVersion();
});
</script>
<style scoped>
.make-card {
  margin-top: 10px;
  padding: 18px;
}
.make-member {
  color: rgba(128, 128, 128, 0.483);
  margin-bottom: 3px;
  font-size: small;
}

.header-container {
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  margin-left: -100px;
}

.title-text {
  margin-left: 20px;
  font-weight: bold;
  font-family: 'Lucida Sans', 'Lucida Sans Regular', 'Lucida Grande', 'Lucida Sans Unicode', Geneva, Verdana, sans-serif;
  font-size: xx-large;
}

.os-text {
  font-family: 'Lucida Sans', 'Lucida Sans Regular', 'Lucida Grande', 'Lucida Sans Unicode', Geneva, Verdana, sans-serif;
  font-size: xx-large;
  color: blue;
}

.update-actions {
  padding: 0 18px 18px;
}

.check-btn {
  border: 1px solid rgba(0, 0, 0, 0.12);
  background: rgba(255, 255, 255, 0.7);
  color: #333;
  border-radius: 8px;
  padding: 8px 16px;
  cursor: pointer;
  font-size: 13px;
}

.check-btn:hover {
  background: rgba(59, 130, 246, 0.12);
  border-color: rgba(59, 130, 246, 0.35);
}
</style>
