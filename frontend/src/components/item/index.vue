<template>
  <div style="margin-bottom: 10px">
    <el-row class="item">
      <div class="item-font"><SvgIcon :name="icon" /> {{ title }}</div>
      <div class="item-btn" v-show="btnVisible">
        <button class="item-action-btn" @click="props.handleClick">
          {{ btnName }}
        </button>
      </div>
      <slot name="content"></slot>
      <SvgIcon class="item-right" v-show="!btnVisible" name="chevron-right" />
    </el-row>
  </div>
</template>
<script setup lang="ts">
import SvgIcon from "../SvgIcon.vue";

const props = withDefaults(
  defineProps<{
    icon?: string;
    title?: string;
    btnVisible?: boolean;
    btnName?: string;
    handleClick?: () => void;
  }>(),
  {
    icon: "settings",
    title: "",
    btnVisible: true,
    btnName: "打开",
    handleClick: () => {},
  },
);
</script>
<style scoped>
.item {
  margin: 10px;
  padding: 10px 14px;
  border-radius: 8px;

  background: #ffffff;
  border: 1px solid #ececec;

  color: #5a5a5a;

  display: flex;
  align-items: center;
  gap: 8px;

  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;
}

.item:hover {
  background: #f7f8fa;
  border-color: #e0e0e0;
  color: #2c2c2c;
}

/* 🧠 标题区域 */
.item-font {
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
}

/* 👉 按钮推到最右 */
.item-btn {
  margin-left: auto;
}

/* 扁平化操作按钮 */
.item-action-btn {
  border: 1px solid #d9d9d9;
  background: #f2f3f5;
  color: #4a4a4a;
  font-size: 13px;
  font-family: 黑体;
  padding: 6px 16px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;
}

.item-action-btn:hover {
  background: #1f6feb;
  border-color: #1f6feb;
  color: #ffffff;
}

.item-action-btn:active {
  background: #1a5fd0;
  border-color: #1a5fd0;
}

.item-right {
  margin-left: auto;
  padding-right: 10px;

  color: #b0b0b0;
  font-size: 16px;
}
</style>
