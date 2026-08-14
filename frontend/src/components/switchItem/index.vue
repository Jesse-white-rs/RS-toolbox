<template>
  <div style="margin-bottom: 10px;">
    <el-row class="item">
      <el-col class="item-font" :span="21">
        <app-icon :name="icon" /> {{ title }}
      </el-col>
      <el-col :span="2" v-show="btnVisible">
        <label class="glass-switch">
          <input type="checkbox" v-model="props.switchValue" @change="props.switchValueChange" />
          <span class="switch-track">
            <span class="switch-thumb"></span>
          </span>
        </label>
      </el-col>
      <slot name="content"></slot>
    </el-row>
  </div>
</template>

<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    icon?: string
    title?: string
    btnVisible?: boolean
    switchValue?: boolean
    switchValueChange?: () => void
  }>(),
  {
    icon: "settings",
    title: "",
    btnVisible: true,
    switchValue: false,
    switchValueChange: () => {}
  }
)
</script>

<style scoped>
.item {
  margin: 10px;
  padding: 18px 12px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.22);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    0 4px 10px rgba(0, 0, 0, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.5);
  color: #6a6a6a;
  display: flex;
  align-items: center;
  gap: 8px;
  position: relative;
  overflow: hidden;
  transition:
    background 0.25s ease,
    box-shadow 0.25s ease,
    transform 0.18s ease,
    color 0.25s ease;
}

.item::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(circle at top left,
          rgba(0, 140, 255, 0.25),
          transparent 60%);
  opacity: 0;
  transition: opacity 0.25s ease;
  pointer-events: none;
}

.item:hover {
  color: #ffffff;
  background: linear-gradient(135deg,
          rgba(0, 110, 255, 0.7),
          rgba(0, 170, 255, 0.7));
  transform: translateY(-1px);
  box-shadow:
    0 8px 12px rgba(0, 119, 255, 0.18),
    inset 0 1px 0 rgba(255, 255, 255, 0.35);
}

.item:hover::before {
  opacity: 1;
}

.item-font {
  font-size: 14px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  z-index: 1;
}

.item:hover .item-font .t-icon {
  transform: scale(1.1);
  filter: drop-shadow(0 0 6px rgba(255, 255, 255, 0.5));
}

/* ===================== 自定义玻璃 Switch ===================== */
.glass-switch {
  position: relative;
  display: inline-block;
  width: 38px;
  height: 22px;
  margin-left: 20%;
}

.glass-switch input {
  opacity: 0;
  width: 0;
  height: 0;
}

.switch-track {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.25);
  border-radius: 11px;
  transition: background 0.25s ease;
  backdrop-filter: blur(6px) saturate(1.2);
  -webkit-backdrop-filter: blur(6px) saturate(1.2);
}

.switch-thumb {
  position: absolute;
  top: 1px;
  left: 1px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow:
    0 2px 5px rgba(0, 0, 0, 0.15),
    inset 0 0 2px rgba(255, 255, 255, 0.4);
  transition: all 0.25s ease;
}

/* 打开状态 */
.glass-switch input:checked + .switch-track {
  background: rgba(85, 142, 255, 0.75);
}

.glass-switch input:checked + .switch-track .switch-thumb {
  transform: translateX(16px);
  background: #ffffff;
}
</style>
