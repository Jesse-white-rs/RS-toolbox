<template>
  <i class="app-icon" :style="iconStyle">
    <component :is="iconComp" v-if="iconComp" />
  </i>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import * as ElIcons from '@element-plus/icons-vue'

/**
 * 自编辑图标组件，用于替代 TDesign 的 <app-icon>。
 * 内部复用 @element-plus/icons-vue 的图标集合，通过「tdesign 图标名 -> EP 图标名」映射表渲染。
 */
const props = withDefaults(
  defineProps<{
    name?: string
    size?: string | number
    color?: string
  }>(),
  {
    name: '',
    size: '1em',
    color: 'inherit',
  },
)

// tdesign 图标名 -> Element Plus 图标组件名（PascalCase）的特例映射
const specialMap: Record<string, string> = {
  activity: 'DataLine',
  add: 'Plus',
  chart: 'PieChart',
  'chart-pie': 'PieChart',
  'check-circle': 'CircleCheckFilled',
  'chevron-left': 'ArrowLeft',
  'chevron-down': 'ArrowDown',
  'chevron-up': 'ArrowUp',
  'close-circle-filled': 'CircleCloseFilled',
  cpu: 'Cpu',
  file: 'Document',
  'file-excel': 'FileExcel',
  'file-pdf': 'FilePdf',
  'file-unknown': 'Document',
  folder: 'Folder',
  'folder-open': 'FolderOpened',
  'hard-drive': 'Files',
  'help-circle': 'QuestionFilled',
  icon: 'MoreFilled',
  image: 'Picture',
  internet: 'Connection',
  minus: 'Minus',
  pin: 'Place',
  rollback: 'RefreshLeft',
  swap: 'Switch',
  tips: 'WarningFilled',
  filter: 'Filter',
  'filter-1': 'Filter',
}

function toPascal(name: string): string {
  return name
    .split('-')
    .map((s) => (s ? s[0].toUpperCase() + s.slice(1) : ''))
    .join('')
}

const iconComp = computed(() => {
  const name = props.name
  if (!name) return null
  const epName = specialMap[name] || toPascal(name)
  const comp = (ElIcons as Record<string, unknown>)[epName]
  if (comp) return comp
  return (ElIcons as Record<string, unknown>)['MoreFilled'] || null
})

const iconStyle = computed(() => {
  const size = typeof props.size === 'number' ? `${props.size}px` : props.size
  return {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: size,
    color: props.color,
    lineHeight: 1,
  }
})
</script>

<style scoped>
.app-icon {
  display: inline-flex;
  vertical-align: middle;
}
</style>
