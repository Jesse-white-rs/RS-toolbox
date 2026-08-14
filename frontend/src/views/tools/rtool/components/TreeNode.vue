<template>
  <div class="tree-node" :style="{ paddingLeft: depth * 18 + 'px' }">
    <span class="node-key" @click="expanded = !expanded" v-if="isObject">
      <span class="arrow" :class="{ expanded }">▶</span> {{ keyName }}:
      <span class="node-type">{{ typeLabel }}</span>
    </span>
    <span class="node-key" v-else>
      {{ keyName }}: <span class="node-value" :class="valueType">{{ displayValue }}</span>
    </span>
    <div v-if="isObject && expanded" class="node-children">
      <TreeNode
        v-for="(val, key) in data"
        :key="key"
        :data="val"
        :key-name="String(key)"
        :depth="depth + 1"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'

const props = defineProps<{
  data: any
  keyName: string
  depth: number
}>()

const expanded = ref(props.depth < 2)

const isObject = computed(() => props.data !== null && typeof props.data === 'object')

const displayValue = computed(() => {
  if (props.data === null) return 'null'
  if (props.data === undefined) return 'undefined'
  return JSON.stringify(props.data)
})

const typeLabel = computed(() => {
  if (Array.isArray(props.data)) return 'Array[' + props.data.length + ']'
  return 'Object{' + Object.keys(props.data).length + '}'
})

const valueType = computed(() => {
  if (props.data === null) return 'null'
  const t = typeof props.data
  return t === 'number' ? 'number' : t === 'boolean' ? 'boolean' : t === 'string' ? 'string' : ''
})
</script>

<style scoped>
.tree-node { font-size: 13px; line-height: 2; }
.node-key { cursor: default; font-weight: 500; color: #6c5ce7; }
.arrow { display: inline-block; font-size: 10px; transition: transform 0.2s; margin-right: 4px; color: #b2bec3; cursor: pointer; }
.arrow.expanded { transform: rotate(90deg); }
.node-type { font-size: 11px; color: #b2bec3; font-weight: 400; }
.node-value.string { color: #00b894; }
.node-value.number { color: #e17055; }
.node-value.boolean { color: #0984e3; }
.node-value.null { color: #b2bec3; font-style: italic; }
</style>
