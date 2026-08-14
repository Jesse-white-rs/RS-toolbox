# RS-Toolbox 工具页约定

## 命名规范
- 工具英文 id：kebab-case，如 `json-format`、`ip-lookup`。
- 组件文件名：PascalCase，如 `JsonFormat.vue`、`IPLookup.vue`。
- 路由 path：`hide-panel/<id>`；路由 name：`hide-panel-<id>`（个别独立页面如 `global-time` 例外）。
- `tools` 数组项的 `id` / `action` 一般等于英文 id；`name` 为中文标题。

## 分类（categories，必须与之一致）
网络 / 翻译 / 时间 / 图像 / 工具 / 生活 / 系统
（定义于 `frontend/src/views/tools/rtool/index.vue` 顶部 `categories` 数组）

## 图标
`icon` 字段使用 `SvgIcon` 名（Lucide）。可用图标见 `rs-toolbox-icon` 技能的 `references/icon-map.md`。
若所需图标不存在，按 icon-map 的「新增 Lucide 图标」步骤添加。

## 完整示例（新增一个 "哈希计算器"）
1) 生成组件：
   `node scaffold-tool.cjs hash-calc 哈希计算器 工具`
   → 生成 `frontend/src/views/tools/rtool/components/HashCalc.vue`
2) 路由 `frontend/src/router/index.ts` 的 `Layout.children` 追加：
   ```ts
   {
     path: 'hide-panel/hash-calc',
     name: 'hide-panel-hash-calc',
     component: () => import('../views/tools/rtool/components/HashCalc.vue'),
     meta: { title: '哈希计算器' }
   }
   ```
3) `frontend/src/views/tools/rtool/index.vue` 的 `const tools: Tool[]` 数组追加：
   ```ts
   { id: 'hash-calc', name: '哈希计算器', icon: 'dashboard', category: '工具', action: 'hash-calc' }
   ```
4) 如需后端：`backend/src/seller_pc_helper_backend.py` 增加路由（端口 1494）。
5) `cd frontend && npm run dev` 验证页面可访问、卡片可见、图标正常。
