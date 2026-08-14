---
name: rs-toolbox-icon
description: 处理 RS-Toolbox 的图标相关需求。当用户要求"加图标、图标不显示/空白、图标用哪个、新增图标、图标规范"时使用。
---

# RS-Toolbox 图标系统

项目有**两套独立图标组件**，混用或漏注册都会导致图标不显示（最常表现为"图标没了/空白"）。

## 两套系统
1. **`SvgIcon`**（`frontend/src/components/SvgIcon.vue`）
   - 基于 Lucide 内联 SVG，**用于侧边栏、工具卡片、分类等 UI**。
   - 用法：`<svg-icon name="xxx" />` 或 `<SvgIcon name="xxx" />`。
2. **`AppIcon`**（`frontend/src/components/AppIcon.vue`）
   - 基于 `@element-plus/icons-vue`，**用于工具内部细节图标**。
   - 用法：`<app-icon name="xxx" />`。
   - 名称经 `toPascal` 映射 EP 图标名；缺失的特例在文件顶部特例表补充（如 `chevron-down → ArrowDown`）。

## 图标不显示的自查
- 空白/无渲染 → 名称未在两套系统的映射表中注册，或 `SvgIcon` 只加了 ALIAS 没加 ICONS。
- 显示成错误的三点图标（MoreFilled）→ `AppIcon` 特例表缺失该名，被兜底。

## 新增图标
### 新增 Lucide 图标（SvgIcon，UI 用）
1. 在 `ALIAS` 增加 `别名: 'lucide名'`（若别名=lucide 名可省，但建议显式声明）。
2. **必须**在 `ICONS` 增加 `'lucide名': '<svg paths>'`（从 lucide.dev 复制 inner SVG，注意转义双引号）。
3. 漏掉任一步都会渲染空白。

### 新增 EP 图标（AppIcon，工具内用）
1. 在 `AppIcon.vue` 顶部特例表增加 `'原名': 'EpIconName'`。
2. 确认 `@element-plus/icons-vue` 存在该导出。

## 资源
- `references/icon-map.md`：两套系统对照表、现有可用图标清单、新增步骤与常见错误。
