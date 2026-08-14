# RS-Toolbox 图标映射参考

## 一、两套图标系统对照
| 系统 | 组件文件 | 图标来源 | 主要用途 | 用法 |
|---|---|---|---|---|
| `SvgIcon` | `frontend/src/components/SvgIcon.vue` | Lucide 内联 SVG | 侧边栏、工具卡片、分类 | `<svg-icon name="xxx" />` |
| `AppIcon` | `frontend/src/components/AppIcon.vue` | @element-plus/icons-vue | 工具内部细节图标 | `<app-icon name="xxx" />` |

两个组件都**全局注册**，无需 import。

## 二、SvgIcon 工作机制（易踩坑）
`SvgIcon` 渲染逻辑：
```
const lucide = ALIAS[props.name] || props.name;   // 先查别名
return ICONS[lucide] || '';                        // 再查 SVG 内容
```
- 若只加 `ALIAS` 不加 `ICONS` → 找到 lucide 名但无 SVG 内容 → **渲染空白**。
- 若名字既不在 `ALIAS` 也不在 `ICONS` → 同样空白。
- 因此新增图标**必须同时改 `ALIAS` 和 `ICONS` 两处**。

### 现有可用 SvgIcon 名称（ALIAS 的 key）
star, code, internet, translate, time, palette, tools, smile, computer, mail,
dashboard, book-open, earth, image, download-1, calculator, system-marked,
chart-bar, file-paste, copy, folder, file-excel, file-pdf, file-image, terminal,
server, photo, cloud, api, transform, edit, link, barcode, secured, delete,
sound, money, send, scan, database, search, close, chevron-right, catalog,
history, questionnaire, info-circle, poweroff, settings, home, member, application,
desktop, extension, chat-bubble-help, center-focus-strong, accessibility, root-list,
logout, chevron-up, chevron-down, setting-1, hard-drive

### 新增 Lucide 图标步骤
1. 到 https://lucide.dev/icons 找到目标图标，复制其 SVG 内部的 `<path .../>` 片段。
2. 在 `SvgIcon.vue` 的 `ALIAS` 增加：`'你的名': 'lucide名'`（若名=lucide名也建议显式写）。
3. 在 `ICONS` 增加：`'lucide名': '<path .../>'`，**注意把双引号转义为 `\"`**。
4. 模板使用：`<svg-icon name="你的名" />`。

## 三、AppIcon 工作机制
`AppIcon` 把传入 `name` 通过 `toPascal` 转为 Element Plus 图标组件名（如 `close` → `Close`）。
对于 EP 不存在或命名不一致的名字，在文件顶部**特例映射表**手工指定：
```
'chevron-left': 'ArrowLeft',
'chevron-down': 'ArrowDown',
'chevron-up': 'ArrowUp',
```
- 若漏加特例且 `toPascal(name)` 在 EP 中不存在 → 兜成 `MoreFilled`（三点图标），表现为"图标不对/没了"。
- 新增 EP 图标：在特例表加 `'原名': 'EpIconName'`，并确认 `@element-plus/icons-vue` 有该导出。

## 四、常见错误速查
| 现象 | 原因 | 修复 |
|---|---|---|
| 图标完全空白 | SvgIcon 只加了 ALIAS 没加 ICONS / 名字未注册 | 补齐 ICONS 或换已有名 |
| 显示为三点 | AppIcon 特例表缺该名，被兜底 MoreFilled | 在特例表加映射 |
| 折叠箭头消失 | chevron-down/up 缺失映射（本项目已修复） | 已在 AppIcon 加 ArrowDown/ArrowUp |
