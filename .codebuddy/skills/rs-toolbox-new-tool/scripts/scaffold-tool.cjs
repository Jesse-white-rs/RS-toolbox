#!/usr/bin/env node
/**
 * RS-Toolbox 新增工具页脚手架
 * 用法: node scaffold-tool.cjs <id-kebab> <中文标题> <分类>
 * 例:   node scaffold-tool.cjs hash-calc 哈希计算器 工具
 */
const fs = require('fs');
const path = require('path');

const [, , name, title, category] = process.argv;
if (!name || !title || !category) {
  console.error('用法: node scaffold-tool.cjs <id-kebab> <中文标题> <分类>');
  console.error('例:   node scaffold-tool.cjs hash-calc 哈希计算器 工具');
  process.exit(1);
}

// kebab-case -> PascalCase
const toPascal = (s) =>
  s
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join('');

const Comp = toPascal(name);

// 模板（与 assets/tool-template.vue 一致，脚本内联以保证独立可用）
const tpl = `<template>
  <div class="tool-${name}">
    <el-card shadow="never">
      <template #header>
        <span class="tool-title">{{ title }}</span>
      </template>

      <!-- TODO: 在此实现 "${title}" 的工具逻辑 -->
      <p class="tool-placeholder">这是「${title}」工具的初始骨架，请补充业务逻辑。</p>
    </el-card>
  </div>
</template>

<script lang="ts" setup>
const title = '${title}'
</script>

<style scoped>
.tool-${name} {
  padding: 12px;
}
.tool-title {
  font-weight: 600;
}
.tool-placeholder {
  color: #999;
}
</style>
`;

// 输出目录：项目根/frontend/src/views/tools/rtool/components
// 脚本位于 .codebuddy/skills/rs-toolbox-new-tool/scripts/
const outDir = path.resolve(__dirname, '..', '..', '..', '..', 'frontend', 'src', 'views', 'tools', 'rtool', 'components');
fs.mkdirSync(outDir, { recursive: true });

const outFile = path.join(outDir, `${Comp}.vue`);
if (fs.existsSync(outFile)) {
  console.error(`已存在: ${outFile}，已中止以免覆盖。`);
  process.exit(1);
}
fs.writeFileSync(outFile, tpl, 'utf8');

console.log(`已生成组件: ${outFile}`);
console.log('\n还需手动完成以下两处改动：');
console.log('1) frontend/src/router/index.ts 的 Layout.children 追加路由：');
console.log(`   { path: 'hide-panel/${name}', name: 'hide-panel-${name}', component: () => import('../views/tools/rtool/components/${Comp}.vue'), meta: { title: '${title}' } }`);
console.log('2) frontend/src/views/tools/rtool/index.vue 的 const tools: Tool[] 数组追加卡片：');
console.log(`   { id: '${name}', name: '${title}', icon: '<svg-icon-name>', category: '${category}', action: '${name}' }`);
console.log('\n提示: icon 必须是 SvgIcon 已注册的 Lucide 图标名（见 rs-toolbox-icon 技能）。');
