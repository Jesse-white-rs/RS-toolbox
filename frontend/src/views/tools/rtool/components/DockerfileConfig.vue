<template>
  <TwoPage title="Dockerfile 配置助手">
    <template #header-action>
      <button class="hd-btn" @click="showLoad = true">
        <svg-icon name="folder" /> 我的配置
      </button>
      <input
        ref="fileInputRef"
        type="file"
        accept="Dockerfile,.dockerfile,.txt,text/plain"
        style="display: none"
        @change="onFileImport"
      />
    </template>

    <div class="df-tool">
      <!-- ========== 左列：指令编辑 ========== -->
      <div class="col-form">
        <section class="card">
          <div class="card-title">
            <span>Dockerfile 指令 ({{ model.length }})</span>
            <el-select v-model="addType" size="small" class="add-select" placeholder="添加指令">
              <el-option v-for="t in ADDABLE" :key="t.type" :value="t.type" :label="t.label" />
            </el-select>
          </div>
          <button class="mini-btn add-btn" @click="addInst">+ 添加指令</button>

          <div v-if="!model.length" class="empty-hint">
            还没有指令。选择上方类型后点「添加」，或从底部「导入文件」载入已有 Dockerfile。
          </div>

          <div
            v-for="(ins, i) in model"
            :key="ins.id"
            class="inst-item"
            :class="{ active: i === selIdx }"
          >
            <div class="inst-head" @click="selIdx = i">
              <span class="inst-type" :data-type="ins.type">{{ ins.type }}</span>
              <span class="inst-summary">{{ instSummary(ins) }}</span>
              <span class="inst-ops">
                <button class="op-btn" @click.stop="moveInst(i, -1)" :disabled="i === 0" title="上移">↑</button>
                <button class="op-btn" @click.stop="moveInst(i, 1)" :disabled="i === model.length - 1" title="下移">↓</button>
                <button class="op-btn del" @click.stop="removeInst(i)" title="删除">×</button>
              </span>
            </div>

            <div class="inst-body" v-if="i === selIdx">
              <!-- FROM -->
              <template v-if="ins.type === 'FROM'">
                <div class="field-row">
                  <div class="field"><label>基础镜像 (image:tag)</label><el-input v-model="ins.fromImage" size="small" placeholder="node:18-alpine" /></div>
                  <div class="field"><label>构建阶段名 (AS)</label><el-input v-model="ins.fromStage" size="small" placeholder="builder（可选）" /></div>
                </div>
                <div class="field"><label>--platform（可选）</label><el-input v-model="ins.fromPlatform" size="small" placeholder="linux/amd64" /></div>
              </template>
              <!-- ARG -->
              <template v-else-if="ins.type === 'ARG'">
                <div class="field-row">
                  <div class="field"><label>变量名</label><el-input v-model="ins.argName" size="small" placeholder="VERSION" /></div>
                  <div class="field"><label>默认值（可选）</label><el-input v-model="ins.argDefault" size="small" placeholder="1.0.0" /></div>
                </div>
              </template>
              <!-- ENV -->
              <template v-else-if="ins.type === 'ENV'">
                <div class="field-row">
                  <div class="field"><label>变量名</label><el-input v-model="ins.envName" size="small" placeholder="NODE_ENV" /></div>
                  <div class="field"><label>值</label><el-input v-model="ins.envValue" size="small" placeholder="production" /></div>
                </div>
              </template>
              <!-- WORKDIR -->
              <template v-else-if="ins.type === 'WORKDIR'">
                <div class="field"><label>工作目录</label><el-input v-model="ins.workdir" size="small" placeholder="/app" /></div>
              </template>
              <!-- COPY / ADD -->
              <template v-else-if="ins.type === 'COPY' || ins.type === 'ADD'">
                <div class="field-row">
                  <div class="field"><label>源 (src)</label><el-input v-model="ins.copySrc" size="small" placeholder="./dist" /></div>
                  <div class="field"><label>目标 (dest)</label><el-input v-model="ins.copyDest" size="small" placeholder="/app/dist" /></div>
                </div>
                <div class="field-row">
                  <div class="field"><label>--from（多阶段，可选）</label><el-input v-model="ins.copyFrom" size="small" placeholder="builder" /></div>
                  <div class="field"><label>--chown（可选）</label><el-input v-model="ins.copyChown" size="small" placeholder="node:node" /></div>
                </div>
              </template>
              <!-- RUN -->
              <template v-else-if="ins.type === 'RUN'">
                <div class="field"><label>命令（shell 形式）</label><el-input v-model="ins.runValue" type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" size="small" placeholder="npm ci && npm run build" /></div>
              </template>
              <!-- EXPOSE -->
              <template v-else-if="ins.type === 'EXPOSE'">
                <div class="field"><label>端口（空格分隔）</label><el-input v-model="ins.exposePorts" size="small" placeholder="80 443" /></div>
              </template>
              <!-- LABEL -->
              <template v-else-if="ins.type === 'LABEL'">
                <div class="field-row">
                  <div class="field"><label>键</label><el-input v-model="ins.labelName" size="small" placeholder="maintainer" /></div>
                  <div class="field"><label>值</label><el-input v-model="ins.labelValue" size="small" placeholder="you@example.com" /></div>
                </div>
              </template>
              <!-- VOLUME -->
              <template v-else-if="ins.type === 'VOLUME'">
                <div class="field"><label>挂载点（空格分隔）</label><el-input v-model="ins.volumePaths" size="small" placeholder="/data /logs" /></div>
              </template>
              <!-- USER -->
              <template v-else-if="ins.type === 'USER'">
                <div class="field"><label>运行用户</label><el-input v-model="ins.user" size="small" placeholder="node" /></div>
              </template>
              <!-- HEALTHCHECK -->
              <template v-else-if="ins.type === 'HEALTHCHECK'">
                <div class="field"><label>检测命令 (CMD 后内容)</label><el-input v-model="ins.hcCmd" size="small" placeholder="curl -f http://localhost/ || exit 1" /></div>
                <div class="field-row">
                  <div class="field"><label>--interval</label><el-input v-model="ins.hcInterval" size="small" placeholder="30s" /></div>
                  <div class="field"><label>--timeout</label><el-input v-model="ins.hcTimeout" size="small" placeholder="3s" /></div>
                </div>
                <div class="field-row">
                  <div class="field"><label>--start-period</label><el-input v-model="ins.hcStartPeriod" size="small" placeholder="5s" /></div>
                  <div class="field"><label>--retries</label><el-input v-model="ins.hcRetries" size="small" placeholder="3" /></div>
                </div>
              </template>
              <!-- CMD / ENTRYPOINT -->
              <template v-else-if="ins.type === 'CMD' || ins.type === 'ENTRYPOINT'">
                <div class="field"><label>命令（shell 形式）</label><el-input v-model="ins.cmdValue" type="textarea" :autosize="{ minRows: 2, maxRows: 6 }" size="small" placeholder="node server.js" /></div>
              </template>
              <!-- COMMENT -->
              <template v-else-if="ins.type === 'COMMENT'">
                <div class="field"><label>注释内容</label><el-input v-model="ins.comment" type="textarea" :autosize="{ minRows: 1, maxRows: 4 }" size="small" placeholder="构建阶段" /></div>
              </template>
              <!-- RAW -->
              <template v-else>
                <div class="field"><label>原始行</label><el-input v-model="ins.raw" type="textarea" :autosize="{ minRows: 1, maxRows: 6 }" size="small" /></div>
              </template>
            </div>
          </div>
        </section>
      </div>

      <!-- ========== 右列：预览 / 源码 / 导出 ========== -->
      <div class="col-preview">
        <div class="preview-bar">
          <el-tabs v-model="rightTab" size="small" style="flex:1">
            <el-tab-pane label="实时预览" name="preview" />
            <el-tab-pane label="源码编辑" name="code" />
          </el-tabs>
          <div class="preview-actions">
            <button class="act-btn" @click="copyText(effectiveText)" title="复制全部">
              <el-icon><CopyDocument /></el-icon> 复制
            </button>
            <button class="act-btn" @click="exportFile" title="导出 Dockerfile">
              <el-icon><Download /></el-icon> 导出
            </button>
          </div>
        </div>

        <div v-show="rightTab === 'preview'" class="preview-box">
          <div class="preview-head">
            <div class="win-dots"><i></i><i></i><i></i></div>
            <div class="pv-file">Dockerfile</div>
            <div class="pv-live"><span class="live-dot"></span>实时预览</div>
          </div>
          <pre class="conf-preview"><code v-html="highlighted"></code></pre>
        </div>

        <div v-show="rightTab === 'code'" class="code-wrap">
          <el-input
            v-model="codeText"
            type="textarea"
            class="code-area"
            @focus="manualEdit = true"
          />
          <div class="code-tip">
            <span>手动编辑源码；返回「实时预览」仍可跟随表单。</span>
            <button class="link-btn" @click="resetFromForm">↺ 重新从表单生成</button>
            <span v-if="manualEdit" class="manual-tag">已手动编辑</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部操作栏 -->
    <div class="tool-footer">
      <button class="act-btn" @click="triggerImport">
        <el-icon><Upload /></el-icon> 导入文件
      </button>
      <button class="act-btn" @click="showTpl = true">
        <el-icon><DocumentAdd /></el-icon> 新建（选择模板）
      </button>
      <button class="act-btn primary" @click="openSave">
        <el-icon><Document /></el-icon> 保存当前配置
      </button>
    </div>

    <!-- 模板选择弹窗 -->
    <Modal v-model:visible="showTpl" title="选择初始化模板" :showFooter="false">
      <div class="tpl-grid">
        <div v-for="t in TEMPLATES" :key="t.id" class="tpl-card" @click="useTemplate(t)">
          <div class="tpl-name">{{ t.name }}</div>
          <div class="tpl-desc">{{ t.desc }}</div>
        </div>
      </div>
    </Modal>

    <!-- 我的配置 -->
    <Modal v-model:visible="showLoad" title="我的配置（本地保存）" :showFooter="false">
      <div v-if="!savedList.length" class="empty-hint">还没有保存的配置，点击底部「保存」即可。</div>
      <div v-else class="saved-list">
        <div v-for="s in savedList" :key="s.id" class="saved-item">
          <div class="saved-info">
            <span class="saved-name">{{ s.name }}</span>
            <span class="saved-time">{{ fmtTime(s.updatedAt) }}</span>
          </div>
          <div class="saved-ops">
            <button class="mini-btn" @click="loadSaved(s)">加载</button>
            <button class="mini-btn del" @click="deleteSaved(s)">删除</button>
          </div>
        </div>
      </div>
    </Modal>

    <!-- 保存弹窗 -->
    <Modal
      v-model:visible="showSave"
      title="保存当前配置"
      show-footer
      confirm-text="保存"
      @confirm="confirmSave"
      @close="saveName = ''"
    >
      <div class="field">
        <label>配置名称</label>
        <el-input v-model="saveName" placeholder="如 生产-web 镜像" />
      </div>
    </Modal>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import {
  CopyDocument,
  Download,
  DocumentAdd,
  Document,
  Upload,
} from "@element-plus/icons-vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import Modal from "../../../../components/Modal/index.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";

// ===================== 类型 =====================
type InstType =
  | "FROM"
  | "ARG"
  | "ENV"
  | "WORKDIR"
  | "COPY"
  | "ADD"
  | "RUN"
  | "EXPOSE"
  | "LABEL"
  | "VOLUME"
  | "USER"
  | "HEALTHCHECK"
  | "CMD"
  | "ENTRYPOINT"
  | "COMMENT"
  | "RAW";

interface Inst {
  id: string;
  type: InstType;
  fromImage?: string;
  fromPlatform?: string;
  fromStage?: string;
  argName?: string;
  argDefault?: string;
  envName?: string;
  envValue?: string;
  workdir?: string;
  copySrc?: string;
  copyDest?: string;
  copyFrom?: string;
  copyChown?: string;
  runValue?: string;
  exposePorts?: string;
  labelName?: string;
  labelValue?: string;
  volumePaths?: string;
  user?: string;
  hcCmd?: string;
  hcInterval?: string;
  hcTimeout?: string;
  hcStartPeriod?: string;
  hcRetries?: string;
  cmdValue?: string;
  comment?: string;
  raw?: string;
}

// ===================== 工具函数 =====================
let _seq = 0;
const uid = (p = "id") => `${p}_${Date.now().toString(36)}_${_seq++}`;

function mkInst(type: InstType): Inst {
  return { id: uid("inst"), type };
}

function defaultModel(): Inst[] {
  return [
    { id: uid("inst"), type: "FROM", fromImage: "node:18-alpine" },
  ];
}

// ===================== 可添加指令 =====================
const ADDABLE = [
  { type: "FROM" as InstType, label: "FROM 基础镜像" },
  { type: "ARG" as InstType, label: "ARG 构建参数" },
  { type: "ENV" as InstType, label: "ENV 环境变量" },
  { type: "WORKDIR" as InstType, label: "WORKDIR 工作目录" },
  { type: "COPY" as InstType, label: "COPY 复制文件" },
  { type: "ADD" as InstType, label: "ADD 添加文件" },
  { type: "RUN" as InstType, label: "RUN 执行命令" },
  { type: "EXPOSE" as InstType, label: "EXPOSE 暴露端口" },
  { type: "LABEL" as InstType, label: "LABEL 元数据" },
  { type: "VOLUME" as InstType, label: "VOLUME 挂载点" },
  { type: "USER" as InstType, label: "USER 运行用户" },
  { type: "HEALTHCHECK" as InstType, label: "HEALTHCHECK 健康检查" },
  { type: "CMD" as InstType, label: "CMD 启动命令" },
  { type: "ENTRYPOINT" as InstType, label: "ENTRYPOINT 入口" },
  { type: "COMMENT" as InstType, label: "# 注释" },
  { type: "RAW" as InstType, label: "原始行" },
];

// ===================== 模板 =====================
const TEMPLATES = [
  {
    id: "node",
    name: "Node.js 服务",
    desc: "npm ci 安装 + 构建 + 启动",
    build(): Inst[] {
      return [
        mk("FROM", { fromImage: "node:18-alpine", fromStage: "build" }),
        mk("WORKDIR", { workdir: "/app" }),
        mk("COPY", { copySrc: "package*.json", copyDest: "./" }),
        mk("RUN", { runValue: "npm ci" }),
        mk("COPY", { copySrc: ".", copyDest: "." }),
        mk("RUN", { runValue: "npm run build" }),
        mk("FROM", { fromImage: "node:18-alpine" }),
        mk("WORKDIR", { workdir: "/app" }),
        mk("COPY", { copySrc: "--from=build /app/dist", copyDest: "/app/dist" }),
        mk("EXPOSE", { exposePorts: "3000" }),
        mk("CMD", { cmdValue: "node server.js" }),
      ];
    },
  },
  {
    id: "python",
    name: "Python 服务",
    desc: "pip 安装依赖 + 启动",
    build(): Inst[] {
      return [
        mk("FROM", { fromImage: "python:3.11-slim" }),
        mk("WORKDIR", { workdir: "/app" }),
        mk("COPY", { copySrc: "requirements.txt", copyDest: "./" }),
        mk("RUN", { runValue: "pip install --no-cache-dir -r requirements.txt" }),
        mk("COPY", { copySrc: ".", copyDest: "." }),
        mk("EXPOSE", { exposePorts: "8000" }),
        mk("CMD", { cmdValue: "uvicorn main:app --host 0.0.0.0 --port 8000" }),
      ];
    },
  },
  {
    id: "nginx",
    name: "Nginx 静态",
    desc: "放入前端构建产物",
    build(): Inst[] {
      return [
        mk("FROM", { fromImage: "nginx:stable-alpine" }),
        mk("COPY", { copySrc: "./dist", copyDest: "/usr/share/nginx/html" }),
        mk("EXPOSE", { exposePorts: "80" }),
        mk("CMD", { cmdValue: "nginx -g 'daemon off;'" }),
      ];
    },
  },
  {
    id: "go",
    name: "Go 多阶段",
    desc: "编译后极简运行",
    build(): Inst[] {
      return [
        mk("FROM", { fromImage: "golang:1.21-alpine", fromStage: "build" }),
        mk("WORKDIR", { workdir: "/src" }),
        mk("COPY", { copySrc: "go.mod go.sum", copyDest: "./" }),
        mk("RUN", { runValue: "go mod download" }),
        mk("COPY", { copySrc: ".", copyDest: "." }),
        mk("RUN", { runValue: "CGO_ENABLED=0 go build -o app ." }),
        mk("FROM", { fromImage: "alpine:latest" }),
        mk("WORKDIR", { workdir: "/" }),
        mk("COPY", { copySrc: "--from=build /src/app", copyDest: "/app" }),
        mk("EXPOSE", { exposePorts: "8080" }),
        mk("CMD", { cmdValue: "/app" }),
      ];
    },
  },
  {
    id: "java",
    name: "Java 多阶段",
    desc: "Maven 构建 + JRE 运行",
    build(): Inst[] {
      return [
        mk("FROM", { fromImage: "maven:3.9-eclipse-temurin-17", fromStage: "build" }),
        mk("WORKDIR", { workdir: "/workspace" }),
        mk("COPY", { copySrc: "pom.xml", copyDest: "./" }),
        mk("RUN", { runValue: "mvn -B dependency:go-offline" }),
        mk("COPY", { copySrc: ".", copyDest: "." }),
        mk("RUN", { runValue: "mvn -B package -DskipTests" }),
        mk("FROM", { fromImage: "eclipse-temurin:17-jre" }),
        mk("WORKDIR", { workdir: "/app" }),
        mk("COPY", { copySrc: "--from=build /workspace/target/*.jar", copyDest: "app.jar" }),
        mk("EXPOSE", { exposePorts: "8080" }),
        mk("ENTRYPOINT", { cmdValue: "java -jar app.jar" }),
      ];
    },
  },
  {
    id: "base",
    name: "通用基础",
    desc: "ubuntu + 安装 + 运行",
    build(): Inst[] {
      return [
        mk("FROM", { fromImage: "ubuntu:22.04" }),
        mk("ENV", { envName: "DEBIAN_FRONTEND", envValue: "noninteractive" }),
        mk("WORKDIR", { workdir: "/app" }),
        mk("COPY", { copySrc: ".", copyDest: "." }),
        mk("RUN", { runValue: "apt-get update && apt-get install -y curl && rm -rf /var/lib/apt/lists/*" }),
        mk("CMD", { cmdValue: "/bin/bash" }),
      ];
    },
  },
];

function mk(type: InstType, fields: Partial<Inst> = {}): Inst {
  return { id: uid("inst"), type, ...fields };
}

// ===================== 状态 =====================
const model = ref<Inst[]>(defaultModel());
const selIdx = ref(0);
const addType = ref<InstType>("RUN");
const rightTab = ref("preview");
const codeText = ref("");
const manualEdit = ref(false);

const previewText = computed(() => generateDockerfile(model.value));
const effectiveText = computed(() =>
  rightTab.value === "code" && manualEdit.value ? codeText.value : previewText.value
);
const highlighted = computed(() => previewText.value.split("\n").map(hlLine).join("\n"));

watch(rightTab, syncCode);
function syncCode() {
  if (rightTab.value === "code" && !manualEdit.value) codeText.value = previewText.value;
}

// ===================== 生成器 =====================
function generateDockerfile(insts: Inst[]): string {
  const lines: string[] = [];
  for (const ins of insts) {
    const block = genInst(ins);
    if (block) lines.push(...block, "");
  }
  return lines.join("\n").replace(/\n+$/, "") + "\n";
}

function genInst(ins: Inst): string[] {
  switch (ins.type) {
    case "FROM": {
      if (!ins.fromImage) return [];
      const parts: string[] = [];
      if (ins.fromPlatform) parts.push(`--platform=${ins.fromPlatform}`);
      let img = ins.fromImage;
      if (ins.fromStage) img += ` AS ${ins.fromStage}`;
      return [`FROM ${[...parts, img].join(" ")}`];
    }
    case "ARG": {
      if (!ins.argName) return [];
      return [ins.argDefault ? `ARG ${ins.argName}=${ins.argDefault}` : `ARG ${ins.argName}`];
    }
    case "ENV": {
      if (!ins.envName) return [];
      return [`ENV ${ins.envName}=${ins.envValue ?? ""}`];
    }
    case "WORKDIR":
      return ins.workdir ? [`WORKDIR ${ins.workdir}`] : [];
    case "COPY":
    case "ADD": {
      if (!ins.copySrc) return [];
      const flags: string[] = [];
      if (ins.copyFrom) flags.push(`--from=${ins.copyFrom}`);
      if (ins.copyChown) flags.push(`--chown=${ins.copyChown}`);
      const f = flags.length ? flags.join(" ") + " " : "";
      return [`${ins.type} ${f}${ins.copySrc} ${ins.copyDest ?? ""}`.trim()];
    }
    case "RUN":
      return ins.runValue && ins.runValue.trim() ? [`RUN ${ins.runValue.trim()}`] : [];
    case "EXPOSE":
      return ins.exposePorts ? [`EXPOSE ${ins.exposePorts}`] : [];
    case "LABEL": {
      if (!ins.labelName) return [];
      return [`LABEL ${ins.labelName}="${ins.labelValue ?? ""}"`];
    }
    case "VOLUME":
      return ins.volumePaths ? [`VOLUME ${ins.volumePaths}`] : [];
    case "USER":
      return ins.user ? [`USER ${ins.user}`] : [];
    case "HEALTHCHECK": {
      if (!ins.hcCmd) return [];
      const flags: string[] = [];
      if (ins.hcInterval) flags.push(`--interval=${ins.hcInterval}`);
      if (ins.hcTimeout) flags.push(`--timeout=${ins.hcTimeout}`);
      if (ins.hcStartPeriod) flags.push(`--start-period=${ins.hcStartPeriod}`);
      if (ins.hcRetries) flags.push(`--retries=${ins.hcRetries}`);
      const f = flags.length ? flags.join(" ") + " " : "";
      return [`HEALTHCHECK ${f}CMD ${ins.hcCmd}`];
    }
    case "CMD":
    case "ENTRYPOINT":
      return ins.cmdValue && ins.cmdValue.trim() ? [`${ins.type} ${ins.cmdValue.trim()}`] : [];
    case "COMMENT":
      return ins.comment ? [`# ${ins.comment}`] : [];
    case "RAW":
      return ins.raw && ins.raw.trim() ? [ins.raw.trim()] : [];
    default:
      return [];
  }
}

// ===================== 高亮 =====================
function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
const DIR_KW = [
  "FROM", "ARG", "ENV", "WORKDIR", "COPY", "ADD", "RUN", "EXPOSE", "LABEL",
  "VOLUME", "USER", "HEALTHCHECK", "CMD", "ENTRYPOINT", "ONBUILD", "SHELL",
  "STOPSIGNAL", "MAINTAINER",
];
function hlLine(line: string): string {
  let inS = false, inD = false, ci = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === "'" && !inD) inS = !inS;
    else if (c === '"' && !inS) inD = !inD;
    else if (c === "#" && !inS && !inD && (i === 0 || line[i - 1] === " " || line[i - 1] === "\t")) {
      ci = i;
      break;
    }
  }
  const code = ci >= 0 ? line.slice(0, ci) : line;
  const comment = ci >= 0 ? line.slice(ci) : "";
  let h = escapeHtml(code);
  h = h.replace(/'[^']*'|"[^"]*"/g, (m) => `<span class="ng-str">${m}</span>`);
  h = h.replace(/^(\s*)([A-Z][A-Z_]*)/, (_m, ws, kw) => {
    const cls = DIR_KW.includes(kw) ? "ng-block" : "ng-dir";
    return `${ws}<span class="${cls}">${kw}</span>`;
  });
  if (comment) h += `<span class="ng-com">${escapeHtml(comment)}</span>`;
  return h;
}

// ===================== 交互 =====================
function addInst() {
  model.value.push(mkInst(addType.value));
  selIdx.value = model.value.length - 1;
}
function removeInst(i: number) {
  model.value.splice(i, 1);
  if (selIdx.value >= model.value.length) selIdx.value = Math.max(0, model.value.length - 1);
}
function moveInst(i: number, dir: number) {
  const j = i + dir;
  if (j < 0 || j >= model.value.length) return;
  const arr = model.value;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  selIdx.value = j;
}
function instSummary(ins: Inst): string {
  switch (ins.type) {
    case "FROM": return ins.fromImage || "—";
    case "ARG": return ins.argName || "—";
    case "ENV": return ins.envName ? `${ins.envName}=${ins.envValue ?? ""}` : "—";
    case "WORKDIR": return ins.workdir || "—";
    case "COPY":
    case "ADD": return `${ins.copySrc || "?"} → ${ins.copyDest || "?"}`;
    case "RUN": return (ins.runValue || "—").split("\n")[0].slice(0, 40);
    case "EXPOSE": return ins.exposePorts || "—";
    case "LABEL": return ins.labelName ? `${ins.labelName}=${ins.labelValue ?? ""}` : "—";
    case "VOLUME": return ins.volumePaths || "—";
    case "USER": return ins.user || "—";
    case "HEALTHCHECK": return (ins.hcCmd || "—").slice(0, 40);
    case "CMD":
    case "ENTRYPOINT": return (ins.cmdValue || "—").split("\n")[0].slice(0, 40);
    case "COMMENT": return ins.comment || "—";
    case "RAW": return (ins.raw || "—").split("\n")[0].slice(0, 40);
    default: return "—";
  }
}

// ===================== 模板 / 保存 / 加载 =====================
const showTpl = ref(false);
const showLoad = ref(false);
const showSave = ref(false);
const saveName = ref("");

function useTemplate(t: (typeof TEMPLATES)[number]) {
  model.value = t.build();
  selIdx.value = 0;
  manualEdit.value = false;
  syncCode();
  showTpl.value = false;
  GlassMessage.success(`已初始化「${t.name}」模板`);
}

interface SavedConf {
  id: string;
  name: string;
  updatedAt: number;
  data: Inst[];
}
const STORE_KEY = "dockerConfigs";
const savedList = ref<SavedConf[]>(loadSavedList());
function loadSavedList(): SavedConf[] {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
function openSave() {
  saveName.value = "";
  showSave.value = true;
}
function confirmSave(): void {
  const name = saveName.value.trim() || "未命名配置";
  const list = loadSavedList();
  const idx = list.findIndex((x) => x.name === name);
  const item: SavedConf = {
    id: idx >= 0 ? list[idx].id : uid("cfg"),
    name,
    updatedAt: Date.now(),
    data: JSON.parse(JSON.stringify(model.value)),
  };
  if (idx >= 0) list[idx] = item;
  else list.unshift(item);
  localStorage.setItem(STORE_KEY, JSON.stringify(list));
  savedList.value = list;
  showSave.value = false;
  GlassMessage.success(`已保存「${name}」`);
}
function loadSaved(s: SavedConf) {
  model.value = JSON.parse(JSON.stringify(s.data));
  selIdx.value = 0;
  manualEdit.value = false;
  syncCode();
  showLoad.value = false;
  GlassMessage.success(`已加载「${s.name}」`);
}
function deleteSaved(s: SavedConf) {
  const list = loadSavedList().filter((x) => x.id !== s.id);
  localStorage.setItem(STORE_KEY, JSON.stringify(list));
  savedList.value = list;
}

// ===================== 导入 / 导出 =====================
const fileInputRef = ref<HTMLInputElement | null>(null);
function triggerImport() {
  fileInputRef.value?.click();
}
function onFileImport(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    const text = String(reader.result || "");
    const insts = parseDockerfile(text);
    if (!insts.length) {
      GlassMessage.error("未能解析出任何指令");
    } else {
      model.value = insts;
      selIdx.value = 0;
      manualEdit.value = false;
      syncCode();
      GlassMessage.success(`已导入 ${insts.length} 条指令`);
    }
  };
  reader.onerror = () => GlassMessage.error("文件读取失败");
  reader.readAsText(file);
  input.value = "";
}

// 解析 Dockerfile 文本为指令数组（保留顺序，未知行存为 RAW）
function parseDockerfile(text: string): Inst[] {
  const out: Inst[] = [];
  const rawLines = text.split(/\r?\n/);
  // 1) 合并反斜杠续行
  const logical: string[] = [];
  let buf = "";
  for (const line of rawLines) {
    if (buf) {
      buf += " " + line.replace(/^\s+/, "");
      if (!line.trim().endsWith("\\")) {
        logical.push(buf.replace(/\s+\\$/, ""));
        buf = "";
      }
    } else if (line.trim().endsWith("\\")) {
      buf = line.replace(/\s+\\$/, "");
    } else {
      logical.push(line);
    }
  }
  if (buf) logical.push(buf);

  for (let raw of logical) {
    const line = raw.trim();
    if (!line) continue;
    // 注释
    if (line.startsWith("#")) {
      out.push(mk("COMMENT", { comment: line.slice(1).trim() }));
      continue;
    }
    const m = line.match(/^((?:ONBUILD\s+)?[A-Z][A-Z_]*)\s+(.*)$/);
    if (!m) {
      out.push(mk("RAW", { raw: line }));
      continue;
    }
    const dir = m[1];
    const rest = m[2];
    switch (dir) {
      case "FROM": {
        const pm = rest.match(/--platform=(\S+)\s+(.*)/);
        const body = pm ? pm[2] : rest;
        const sm = body.match(/^(\S+?)(?:\s+AS\s+(\S+))?$/);
        out.push(mk("FROM", {
          fromPlatform: pm ? pm[1] : "",
          fromImage: sm ? sm[1] : body,
          fromStage: sm && sm[2] ? sm[2] : "",
        }));
        break;
      }
      case "ARG": {
        const eq = rest.split("=");
        out.push(mk("ARG", {
          argName: eq[0].trim(),
          argDefault: eq.length > 1 ? eq.slice(1).join("=").trim() : "",
        }));
        break;
      }
      case "ENV": {
        const eq = rest.split("=");
        out.push(mk("ENV", {
          envName: eq[0].trim(),
          envValue: eq.length > 1 ? eq.slice(1).join("=").trim() : "",
        }));
        break;
      }
      case "WORKDIR":
        out.push(mk("WORKDIR", { workdir: rest.trim() }));
        break;
      case "COPY":
      case "ADD": {
        const fm = rest.match(/(--from=\S+\s+)?(--chown=\S+\s+)?(.*)/);
        const tail = fm ? fm[3].trim() : rest.trim();
        const parts = tail.split(/\s+/);
        const src = parts.slice(0, -1).join(" ");
        const dest = parts[parts.length - 1] || "";
        out.push(mk(dir, {
          copyFrom: fm && fm[1] ? fm[1].replace("--from=", "").trim() : "",
          copyChown: fm && fm[2] ? fm[2].replace("--chown=", "").trim() : "",
          copySrc: src,
          copyDest: dest,
        }));
        break;
      }
      case "RUN":
        out.push(mk("RUN", { runValue: rest.trim() }));
        break;
      case "EXPOSE":
        out.push(mk("EXPOSE", { exposePorts: rest.trim() }));
        break;
      case "LABEL": {
        const eq = rest.split("=");
        out.push(mk("LABEL", {
          labelName: eq[0].trim(),
          labelValue: eq.length > 1 ? eq.slice(1).join("=").replace(/^"|"$/g, "").trim() : "",
        }));
        break;
      }
      case "VOLUME":
        out.push(mk("VOLUME", { volumePaths: rest.trim() }));
        break;
      case "USER":
        out.push(mk("USER", { user: rest.trim() }));
        break;
      case "HEALTHCHECK": {
        const ins = mk("HEALTHCHECK");
        const im = rest.match(/--interval=(\S+)\s*/);
        const tm = rest.match(/--timeout=(\S+)\s*/);
        const spm = rest.match(/--start-period=(\S+)\s*/);
        const rm = rest.match(/--retries=(\S+)\s*/);
        ins.hcInterval = im ? im[1] : "";
        ins.hcTimeout = tm ? tm[1] : "";
        ins.hcStartPeriod = spm ? spm[1] : "";
        ins.hcRetries = rm ? rm[1] : "";
        ins.hcCmd = rest.replace(/--interval=\S+\s*|--timeout=\S+\s*|--start-period=\S+\s*|--retries=\S+\s*/, "").replace(/^CMD\s+/, "").trim();
        out.push(ins);
        break;
      }
      case "CMD":
      case "ENTRYPOINT":
        out.push(mk(dir, { cmdValue: rest.trim() }));
        break;
      default:
        out.push(mk("RAW", { raw: line }));
    }
  }
  return out;
}

function exportFile() {
  const blob = new Blob([effectiveText.value], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "Dockerfile";
  a.click();
  URL.revokeObjectURL(a.href);
  GlassMessage.success("已导出 Dockerfile");
}

function resetFromForm() {
  manualEdit.value = false;
  codeText.value = previewText.value;
  GlassMessage.success("已根据表单重新生成");
}

function copyText(t: string) {
  const run = () => GlassMessage.success("已复制到剪贴板");
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(t).then(run).catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
  function fallbackCopy() {
    const ta = document.createElement("textarea");
    ta.value = t;
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      run();
    } catch {
      GlassMessage.error("复制失败");
    }
    ta.remove();
  }
}

function fmtTime(t: number): string {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

onMounted(() => {
  syncCode();
});
</script>

<style scoped>
.df-tool {
  display: flex;
  gap: 8px;
  height: 100%;
  margin-top: 10px;
}
.col-form {
  flex: 1;
  min-width: 0;
  overflow-y: auto;
  padding-right: 4px;
}
.col-preview {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  height: 100%;
}

/* 顶部按钮 */
.hd-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 999px;
  border: none;
  cursor: pointer;
  background: rgba(255, 255, 255, 0.8);
  color: #555;
  font-size: 13px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
  transition: all 0.2s;
}
.hd-btn:hover { background: #fff; }
.hd-btn :deep(.el-icon) { font-size: 15px; }
.hd-btn + .hd-btn { margin-left: 6px; }

/* 卡片 */
.card {
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(10px);
  border-radius: 14px;
  padding: 12px;
  margin-bottom: 8px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.05);
}
.card-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-weight: 600;
  font-size: 14px;
  color: #333;
  margin-bottom: 8px;
}
.add-select { width: 150px; }
.add-btn { margin-bottom: 10px; }
.empty-hint {
  font-size: 12px;
  color: #aaa;
  padding: 8px 0;
  line-height: 1.5;
}

/* 表单字段 */
.field { margin-bottom: 8px; }
.field > label,
.field-row .field > label {
  display: block;
  font-size: 12px;
  color: #777;
  margin-bottom: 3px;
}
.field-row {
  display: flex;
  gap: 8px;
}
.field-row .field { flex: 1; min-width: 0; }

/* 指令项 */
.inst-item {
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 10px;
  margin-bottom: 6px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.5);
}
.inst-item.active { border-color: #2f6feb; }
.inst-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  cursor: pointer;
}
.inst-type {
  font-size: 11px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: #eef2ff;
  color: #2f6feb;
  letter-spacing: 0.3px;
  flex-shrink: 0;
}
.inst-summary {
  flex: 1;
  font-size: 12px;
  color: #555;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.inst-ops { display: flex; gap: 4px; }
.op-btn {
  width: 22px;
  height: 22px;
  border: none;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.06);
  color: #555;
  cursor: pointer;
  font-size: 13px;
  line-height: 1;
}
.op-btn:hover { background: rgba(0, 0, 0, 0.12); }
.op-btn.del { color: #d2522a; }
.op-btn:disabled { opacity: 0.3; cursor: not-allowed; }
.inst-body { padding: 8px 9px; border-top: 1px solid rgba(0, 0, 0, 0.06); }

.mini-btn {
  border: none;
  background: #2f6feb;
  color: #fff;
  font-size: 12px;
  padding: 3px 10px;
  border-radius: 999px;
  cursor: pointer;
}
.mini-btn:hover { background: #2560d0; }
.mini-btn.del { background: #d2522a; }
.mini-btn.del:hover { background: #b8431f; }

/* 预览区 */
.preview-bar {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 6px;
}
.preview-actions { display: flex; gap: 6px; }
.act-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: none;
  background: rgba(255, 255, 255, 0.85);
  color: #444;
  font-size: 13px;
  padding: 6px 12px;
  border-radius: 999px;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08);
  white-space: nowrap;
}
.act-btn:hover { background: #fff; }
.act-btn :deep(.el-icon) { font-size: 15px; }

.preview-box {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-radius: 14px;
  overflow: hidden;
  background: #1e1e2e;
  box-shadow: 0 10px 30px rgba(20, 20, 40, 0.28);
  border: 1px solid rgba(255, 255, 255, 0.07);
}
.preview-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  background: linear-gradient(180deg, #2a2a3e, #232334);
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}
.win-dots { display: flex; gap: 6px; }
.win-dots i { width: 11px; height: 11px; border-radius: 50%; display: inline-block; }
.win-dots i:nth-child(1) { background: #ff5f57; }
.win-dots i:nth-child(2) { background: #febc2e; }
.win-dots i:nth-child(3) { background: #28c840; }
.pv-file {
  flex: 1;
  font-size: 12px;
  color: #b9b9c9;
  font-family: "JetBrains Mono", Consolas, monospace;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.pv-live { display: flex; align-items: center; gap: 5px; font-size: 11px; color: #6cd08a; }
.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #28c840;
  animation: live-pulse 1.6s infinite;
}
@keyframes live-pulse {
  0% { box-shadow: 0 0 0 0 rgba(40, 200, 64, 0.5); }
  70% { box-shadow: 0 0 0 6px rgba(40, 200, 64, 0); }
  100% { box-shadow: 0 0 0 0 rgba(40, 200, 64, 0); }
}
.conf-preview {
  flex: 1;
  min-height: 0;
  overflow: auto;
  margin: 0;
  padding: 14px 16px;
  background: #1e1e2e;
  color: #e4e4e7;
  font-family: "JetBrains Mono", "Fira Code", Consolas, monospace;
  font-size: 13px;
  line-height: 1.65;
  white-space: pre;
}
.ng-com { color: #7c8495; font-style: italic; }
.ng-dir { color: #82aaff; font-weight: 600; }
.ng-block { color: #f7a76c; font-weight: 700; }
.ng-str { color: #e6c07b; }

.code-wrap { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.code-area { flex: 1; min-height: 0; }
.code-area :deep(textarea) {
  height: 100% !important;
  font-family: "JetBrains Mono", "Fira Code", Consolas, monospace;
  font-size: 13px;
  line-height: 1.6;
}
.code-tip {
  font-size: 12px;
  color: #888;
  padding: 6px 2px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.link-btn {
  border: none;
  background: none;
  color: #2f6feb;
  cursor: pointer;
  font-size: 12px;
  padding: 0;
}
.manual-tag {
  background: #fff3cd;
  color: #a06a00;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
}

/* 底部操作栏 */
.tool-footer {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 10px;
  padding: 10px 4px;
  padding-bottom: 30px;
  background: rgba(255, 255, 255, 0.234);
  backdrop-filter: blur(10px);
  border-top: 1px solid rgba(0, 0, 0, 0.06);
}
.tool-footer .act-btn { padding: 8px 18px; font-size: 14px; }
.act-btn.primary { background: #2f6feb; color: #fff; }
.act-btn.primary:hover { background: #2560d0; }

/* 弹窗 */
.tpl-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}
.tpl-card {
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 12px;
  padding: 14px 10px;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s;
  background: rgba(255, 255, 255, 0.6);
}
.tpl-card:hover { border-color: #2f6feb; transform: translateY(-2px); box-shadow: 0 6px 16px rgba(47, 111, 235, 0.18); }
.tpl-name { font-weight: 600; font-size: 14px; margin-top: 6px; color: #333; }
.tpl-desc { font-size: 11px; color: #999; margin-top: 3px; line-height: 1.4; }

.saved-list { display: flex; flex-direction: column; gap: 8px; }
.saved-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(0, 0, 0, 0.03);
}
.saved-info { display: flex; flex-direction: column; }
.saved-name { font-weight: 600; font-size: 13px; color: #333; }
.saved-time { font-size: 11px; color: #999; }
.saved-ops { display: flex; gap: 6px; }

/* 自定义滚动条 */
.conf-preview,
.col-form,
.col-preview {
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.18) transparent;
}
.conf-preview::-webkit-scrollbar,
.col-form::-webkit-scrollbar,
.col-preview::-webkit-scrollbar,
:deep(textarea)::-webkit-scrollbar {
  width: 9px;
  height: 9px;
}
.conf-preview::-webkit-scrollbar-thumb,
.col-form::-webkit-scrollbar-thumb,
.col-preview::-webkit-scrollbar-thumb,
:deep(textarea)::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.22);
  border-radius: 999px;
}
</style>
