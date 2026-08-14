<template>
  <TwoPage title="Markdown编辑器">
    <div class="tool-container">
      <div class="mode-switch">
        <button :class="{ active: mode === 'edit' }" @click="mode = 'edit'">
          编辑
        </button>
        <button
          :class="{ active: mode === 'preview' }"
          @click="mode = 'preview'"
        >
          预览
        </button>
        <button :class="{ active: mode === 'split' }" @click="mode = 'split'">
          分屏
        </button>
      </div>

      <div class="editor-area" :class="mode">
        <div class="edit-panel" v-show="mode !== 'preview'">
          <div class="toolbar">
            <button @click="insertMarkdown('**', '**')" title="粗体">
              <b>B</b>
            </button>
            <button @click="insertMarkdown('*', '*')" title="斜体">
              <i>I</i>
            </button>
            <button @click="insertMarkdown('~~', '~~')" title="删除线">
              <s>S</s>
            </button>
            <button @click="insertMarkdown('\n# ', '')" title="标题">H1</button>
            <button @click="insertMarkdown('\n## ', '')" title="二级标题">
              H2
            </button>
            <button @click="insertMarkdown('\n- ', '')" title="列表">≡</button>
            <button @click="insertMarkdown('\n1. ', '')" title="有序列表">
              1.
            </button>
            <button @click="insertMarkdown('`', '`')" title="行内代码">
              <code>&lt;/&gt;</code>
            </button>
            <button
              @click="insertMarkdown('\n```\n', '\n```\n')"
              title="代码块"
            >
              ◻
            </button>
            <button @click="insertMarkdown('[', '](url)')" title="链接">
              🔗
            </button>
            <button @click="insertMarkdown('\n> ', '')" title="引用">❝</button>
            <button @click="insertMarkdown('\n---\n', '')" title="分割线">
              —
            </button>
          </div>
          <textarea
            v-model="mdText"
            placeholder="在此输入 Markdown..."
            class="md-textarea"
          ></textarea>
        </div>
        <div
          class="preview-panel"
          v-show="mode !== 'edit'"
          v-html="renderedHTML"
        ></div>
      </div>

      <div class="actions">
        <button class="btn-action" @click="openFile">打开文件</button>
        <button class="btn-action" @click="saveFile">保存</button>
        <button class="btn-action" @click="copyHTML">复制 HTML</button>
        <button class="btn-action" @click="mdText = ''">清空</button>
        <button class="btn-action" @click="loadSample">加载示例</button>
        <input
          ref="fileInputRef"
          type="file"
          accept=".md,.markdown,.txt"
          style="display: none"
          @change="onFileChange"
        />
      </div>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

const mode = ref<"edit" | "preview" | "split">("split");
const mdText = ref(`# 欢迎使用 Markdown 编辑器

## 功能特性
- **实时预览** - 所见即所得
- *多模式切换* - 编辑/预览/分屏
- ~~错误示例~~ 正确示例

### 代码示例
\`\`\`javascript
const hello = () => {
  console.log("Hello, Markdown!")
}
\`\`\`

> 这是一段引用文字

---

[点击访问 Vue 官网](https://vuejs.org)

| 功能 | 状态 |
|------|------|
| 标题 | ✅ |
| 列表 | ✅ |
| 表格 | ✅ |
`);

// Simple markdown to HTML renderer
const renderedHTML = computed(() => parseMarkdown(mdText.value));

const parseMarkdown = (md: string): string => {
  let html = md
    // Escape HTML
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    // Code blocks
    .replace(
      /```(\w*)\n([\s\S]*?)```/g,
      '<pre><code class="language-$1">$2</code></pre>'
    )
    // Inline code
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    // Bold
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    // Italic
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    // Strikethrough
    .replace(/~~([^~]+)~~/g, "<del>$1</del>")
    // Images
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />')
    // Links
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
    // HR
    .replace(/^---$/gm, "<hr>")
    // Blockquote
    .replace(/^&gt; (.+)$/gm, "<blockquote>$1</blockquote>")
    // H6-H1
    .replace(/^###### (.+)$/gm, "<h6>$1</h6>")
    .replace(/^##### (.+)$/gm, "<h5>$1</h5>")
    .replace(/^#### (.+)$/gm, "<h4>$1</h4>")
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    // Unordered list
    .replace(/^- (.+)$/gm, "<li>$1</li>")
    // Ordered list
    .replace(/^\d+\. (.+)$/gm, "<li>$1</li>");

  // Wrap consecutive <li> in <ul>/<ol>
  html = html.replace(/((?:<li>.*<\/li>\n?)+)/g, "<ul>$1</ul>");

  // Tables
  html = html.replace(/<table>/g, '<table class="md-table">');

  return html;
};

const insertMarkdown = (before: string, after: string) => {
  const ta = document.querySelector(".md-textarea") as HTMLTextAreaElement;
  if (!ta) return;
  const start = ta.selectionStart;
  const end = ta.selectionEnd;
  const selected = mdText.value.substring(start, end);
  mdText.value =
    mdText.value.substring(0, start) +
    before +
    selected +
    after +
    mdText.value.substring(end);
  setTimeout(() => {
    ta.focus();
    ta.setSelectionRange(
      start + before.length,
      start + before.length + selected.length
    );
  }, 0);
};

const copyHTML = async () => {
  try {
    await navigator.clipboard.writeText(renderedHTML.value);
  } catch {}
};

const loadSample = () => {
  mdText.value = `# Markdown 快速入门

## 基本语法
**粗体文字** 和 *斜体文字*

1. 第一项
2. 第二项
3. 第三项

- 无序列表项
- 另一个列表项

> 引用名言：Stay hungry, stay foolish.`;
};

// ---------- 打开 / 保存文件 ----------
const fileInputRef = ref<HTMLInputElement | null>(null);
const currentFile = ref<{ name: string; path?: string } | null>(null);

const openFile = () => {
  // 优先使用 Electron 原生文件选择对话框
  const api = window.electronAPI as any;
  if (api?.selectFile) {
    doOpenWithElectron();
  } else {
    fileInputRef.value?.click();
  }
};

async function doOpenWithElectron() {
  try {
    const p = await window.electronAPI.selectFile({});
    if (!p) return;
    const blob = await window.electronAPI.readFileAsBlob(p);
    let text = "";
    try {
      text = await (blob as any).text();
    } catch {
      text = new TextDecoder().decode(blob as any);
    }
    mdText.value = text;
    currentFile.value = {
      name: (p.split(/[\\/]/).pop() as string) || "未命名.md",
      path: p,
    };
  } catch {
    // 失败回退到浏览器原生 <input type=file>
    fileInputRef.value?.click();
  }
}

async function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  mdText.value = await file.text();
  currentFile.value = { name: file.name };
  input.value = "";
}

const saveFile = () => {
  const base = currentFile.value?.name || "未命名.md";
  const name = /\.(md|markdown|txt)$/i.test(base) ? base : base + ".md";
  const blob = new Blob([mdText.value], {
    type: "text/markdown;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

</script>

<style scoped>
.tool-container {
  max-width: 100%;
  margin: 0 auto;
  padding: 10px 0;
}
.mode-switch {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  background: #f1f3f5;
  border-radius: 10px;
  padding: 4px;
}
.mode-switch button {
  flex: 1;
  padding: 8px 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: #636e72;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.2s;
}
.mode-switch button.active {
  background: #fff;
  color: #2d3436;
  font-weight: 600;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.1);
}

.editor-area {
  display: flex;
  gap: 12px;
  height: 58vh;
}
.editor-area.edit .edit-panel {
  flex: 1;
}
.editor-area.preview .preview-panel {
  flex: 1;
}
.editor-area.split .edit-panel,
.editor-area.split .preview-panel {
  flex: 1;
  min-width: 0;
}

.edit-panel {
  display: flex;
  flex-direction: column;
}
.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 8px;
  background: #f8f9fa;
  border-radius: 10px 10px 0 0;
  border: 1px solid #e9ecef;
  border-bottom: none;
}
.toolbar button {
  padding: 4px 10px;
  border: 1px solid #dee2e6;
  border-radius: 6px;
  background: #fff;
  font-size: 12px;
  cursor: pointer;
  color: #495057;
  transition: all 0.15s;
}
.toolbar button:hover {
  background: #e9ecef;
  border-color: #adb5bd;
}

.md-textarea {
  flex: 1;
  padding: 14px;
  border: 1px solid #e9ecef;
  border-radius: 0 0 10px 10px;
  font-family: "Courier New", monospace;
  font-size: 14px;
  line-height: 1.6;
  resize: vertical;
  outline: none;
  transition: border-color 0.2s;
  min-height: 200px;
}
.md-textarea:focus {
  border-color: #6c5ce7;
}

.preview-panel {
  padding: 16px;
  background: #fff;
  border-radius: 10px;
  border: 1px solid #e9ecef;
  overflow-y: auto;
  font-size: 14px;
  line-height: 1.8;
  color: #2c3e50;
}
.preview-panel :deep(h1) {
  font-size: 1.8em;
  border-bottom: 2px solid #ecf0f1;
  padding-bottom: 8px;
}
.preview-panel :deep(h2) {
  font-size: 1.4em;
  border-bottom: 1px solid #ecf0f1;
  padding-bottom: 6px;
}
.preview-panel :deep(h3) {
  font-size: 1.15em;
}
.preview-panel :deep(code) {
  background: #f1f3f5;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 0.9em;
}
.preview-panel :deep(pre) {
  background: #1e1e2e;
  color: #00ff88;
  padding: 14px;
  border-radius: 8px;
  overflow-x: auto;
}
.preview-panel :deep(pre code) {
  background: transparent;
  padding: 0;
  color: inherit;
}
.preview-panel :deep(blockquote) {
  border-left: 4px solid #6c5ce7;
  padding-left: 14px;
  color: #636e72;
  margin: 8px 0;
}
.preview-panel :deep(hr) {
  border: none;
  border-top: 1px solid #ecf0f1;
}
.preview-panel :deep(a) {
  color: #6c5ce7;
}
.preview-panel :deep(ul),
.preview-panel :deep(ol) {
  padding-left: 20px;
}
.preview-panel :deep(img) {
  max-width: 100%;
}

/* 美化滚动条（编辑框 + 预览区） */
.md-textarea,
.preview-panel {
  scrollbar-width: thin;
  scrollbar-color: rgba(108, 92, 231, 0.35) transparent;
}
.md-textarea::-webkit-scrollbar,
.preview-panel::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
.md-textarea::-webkit-scrollbar-track,
.preview-panel::-webkit-scrollbar-track {
  background: transparent;
  margin: 4px 0;
}
.md-textarea::-webkit-scrollbar-thumb,
.preview-panel::-webkit-scrollbar-thumb {
  background: rgba(108, 92, 231, 0.3);
  border-radius: 8px;
  transition: background 0.2s;
}
.md-textarea::-webkit-scrollbar-thumb:hover,
.preview-panel::-webkit-scrollbar-thumb:hover {
  background: rgba(108, 92, 231, 0.55);
}
.md-textarea::-webkit-scrollbar-corner {
  background: transparent;
}

.actions {
  display: flex;
  gap: 10px;
  margin-top: 14px;
}
.btn-action {
  flex: 1;
  padding: 10px;
  border: 1px solid #dfe6e9;
  border-radius: 10px;
  background: #f8f9fa;
  color: #636e72;
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}
.btn-action:hover {
  border-color: #6c5ce7;
  color: #6c5ce7;
}
</style>
