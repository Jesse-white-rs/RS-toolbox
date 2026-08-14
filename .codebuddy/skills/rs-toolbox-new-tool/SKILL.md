---
name: rs-toolbox-new-tool
description: 为 RS-Toolbox 新增一个运维工具页/功能组件。当用户要求"加一个工具、新建 XX 工具、新增功能页面、加个 XX 小工具"时使用。
---

# 新增工具页（RS-Toolbox）

RS-Toolbox 的工具页分散在多处，新增一个工具必须协同改动 **三处**。本技能提供脚手架脚本与约定，避免遗漏。

## 何时使用
- 用户要求新增任意工具/组件（如"加个 JSON 格式化"、"新建 XX 工具"）。
- 在 `rtool` 工具集中添加卡片入口。

## 工具页三处改动
1. **组件文件**：`frontend/src/views/tools/rtool/components/<Comp>.vue`
   - 命名：文件名 PascalCase，与工具英文 id 对应。
2. **路由**：`frontend/src/router/index.ts` 的 `Layout.children` 中追加一项：
   ```ts
   {
     path: 'hide-panel/<id>',
     name: 'hide-panel-<id>',
     component: () => import('../views/tools/rtool/components/<Comp>.vue'),
     meta: { title: '<中文标题>' }
   }
   ```
3. **工具卡片数组**：`frontend/src/views/tools/rtool/index.vue` 的 `const tools: Tool[]`（约第186行）追加一项：
   ```ts
   { id: '<id>', name: '<中文标题>', icon: '<svg-icon-name>', category: '<分类>', action: '<id>' }
   ```
   - `icon` 必须是 `SvgIcon` 已注册的 Lucide 图标名（见 rs-toolbox-icon 技能 / references/icon-map.md）。
   - `category` 必须与顶部 `categories` 数组的 `value` 对齐（如 网络/翻译/时间/图像/工具/生活/系统）。

## 执行步骤
1. 向用户确认：英文 id（kebab-case）、中文标题、所属分类、图标名。
2. 直接调用脚手架脚本生成组件骨架：
   ```powershell
   node .codebuddy/skills/rs-toolbox-new-tool/scripts/scaffold-tool.cjs <id> <中文标题> <分类>
   ```
   脚本会基于 `assets/tool-template.vue` 生成 `components/<Comp>.vue`，并在控制台打印还需手动完成的路由/数组改动清单。
3. 用编辑工具（replace_in_file）在 `router/index.ts` 追加路由项；在 `rtool/index.vue` 的 `tools` 数组追加卡片项。
4. 若工具需要后端接口，按后端约定在 `backend/src/seller_pc_helper_backend.py` 注册 Flask 路由（端口 1494）。
5. 运行 `npm run dev`（frontend）验证页面可访问、卡片可见、图标正常。

## 资源
- `scripts/scaffold-tool.cjs`：生成 PascalCase 组件骨架并校验重名。
- `assets/tool-template.vue`：标准工具页样板（el-card 布局 + scoped 样式）。
- `references/conventions.md`：命名规范、分类清单、图标命名对照、完整改动示例。
