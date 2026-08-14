<template>
  <div class="tool-__NAME__">
    <el-card shadow="never">
      <template #header>
        <span class="tool-title">{{ title }}</span>
      </template>

      <!-- TODO: 在此实现 "__TITLE__" 的工具逻辑 -->
      <p class="tool-placeholder">这是「__TITLE__」工具的初始骨架，请补充业务逻辑。</p>
    </el-card>
  </div>
</template>

<script lang="ts" setup>
const title = '__TITLE__'
</script>

<style scoped>
.tool-__NAME__ {
  padding: 12px;
}
.tool-title {
  font-weight: 600;
}
.tool-placeholder {
  color: #999;
}
</style>
