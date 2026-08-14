<template>
  <TwoPage title="Nginx 配置助手">
    <template #header-action>
      <button class="hd-btn" @click="showLoad = true">
        <svg-icon name="folder" /> 我的配置
      </button>
    </template>

    <div class="nginx-tool">
      <!-- ========== 左列：表单编辑 ========== -->
      <div class="col-form">
        <!-- 输出模式 -->
        <section class="card">
          <div class="card-title">输出模式</div>
          <el-radio-group v-model="model.outputMode" size="small">
            <el-radio-button value="site">站点片段 (conf.d)</el-radio-button>
            <el-radio-button value="full">完整 nginx.conf</el-radio-button>
          </el-radio-group>
          <p class="tip">
            {{ model.outputMode === 'site'
              ? '生成可直接放入 /etc/nginx/conf.d/ 的站点配置，主配置需 include 该目录。'
              : '生成包含 user / events / http 块的完整主配置文件。' }}
          </p>
        </section>

        <!-- 文件信息 -->
        <section class="card">
          <div class="card-title">基本信息</div>
          <div class="field">
            <label>配置文件名</label>
            <el-input v-model="model.fileName" placeholder="如 my-site（导出为 my-site.conf）" size="small" />
          </div>
        </section>

        <!-- Server 管理 -->
        <section class="card">
          <div class="card-title">
            <span>Server 块 ({{ model.servers.length }})</span>
            <button class="mini-btn" @click="addServer">+ 添加</button>
          </div>
          <div class="server-tabs">
            <div
              v-for="(s, i) in model.servers"
              :key="s.id"
              class="server-tab"
              :class="{ active: i === selServerIdx }"
              @click="selServerIdx = i"
            >
              <span class="st-name">:{{ s.listen }} {{ s.serverName }}</span>
              <span
                v-if="model.servers.length > 1"
                class="st-del"
                @click.stop="removeServer(i)"
                title="删除"
              >×</span>
            </div>
          </div>

          <!-- 选中 server 编辑 -->
          <div v-if="curServer" class="server-edit">
            <div class="field-row">
              <div class="field">
                <label>监听端口</label>
                <el-input type="number" v-model.number="curServer.listen" size="small" />
              </div>
              <div class="field">
                <label>server_name</label>
                <el-input v-model="curServer.serverName" placeholder="_ 或 example.com" size="small" />
              </div>
            </div>
            <div class="field-row">
              <div class="field">
                <label>root 根目录</label>
                <el-input v-model="curServer.root" placeholder="留空则不设置" size="small" />
              </div>
              <div class="field">
                <label>index</label>
                <el-input v-model="curServer.index" placeholder="index.html" size="small" />
              </div>
            </div>

            <!-- SSL -->
            <div class="switch-row">
              <el-checkbox v-model="curServer.ssl">启用 HTTPS (SSL)</el-checkbox>
              <el-checkbox v-model="curServer.forceHttps" :disabled="!curServer.ssl">
                HTTP→HTTPS 强制跳转
              </el-checkbox>
            </div>
            <template v-if="curServer.ssl">
              <div class="field-row">
                <div class="field">
                  <label>ssl_certificate</label>
                  <el-input v-model="curServer.sslCert" size="small" />
                </div>
                <div class="field">
                  <label>ssl_certificate_key</label>
                  <el-input v-model="curServer.sslKey" size="small" />
                </div>
              </div>
            </template>

            <!-- 常用开关 -->
            <div class="card-subtitle">通用开关</div>
            <div class="switch-row">
              <el-checkbox v-model="curServer.gzip">开启 gzip</el-checkbox>
              <el-checkbox v-model="curServer.cors">允许跨域 CORS</el-checkbox>
              <el-checkbox v-model="curServer.hideVersion">隐藏版本号</el-checkbox>
            </div>
            <div class="field-row">
              <div class="field">
                <label>client_max_body_size</label>
                <el-input v-model="curServer.clientMaxBodySize" placeholder="10m" size="small" />
              </div>
              <div class="field">
                <label>access_log</label>
                <el-input v-model="curServer.accessLog" placeholder="留空则不设置" size="small" />
              </div>
            </div>
            <div class="field">
              <label>error_log</label>
              <el-input v-model="curServer.errorLog" placeholder="留空则不设置" size="small" />
            </div>
          </div>
        </section>

        <!-- Location 列表 -->
        <section class="card" v-if="curServer">
          <div class="card-title">
            <span>Location 路由 ({{ curServer.locations.length }})</span>
            <button class="mini-btn" @click="addLoc">+ 添加</button>
          </div>

          <div v-if="!curServer.locations.length" class="empty-hint">
            暂无路由，点击「添加」快速配置静态目录 / 反向代理 / SPA 等。
          </div>

          <div
            v-for="(loc, i) in curServer.locations"
            :key="loc.id"
            class="loc-item"
            :class="{ active: i === selLocIdx }"
            @click="selLocIdx = i"
          >
            <div class="loc-head">
              <span class="loc-path">location {{ loc.path }}</span>
              <span class="loc-type" :data-type="loc.type">{{ typeLabel(loc.type) }}</span>
              <span class="loc-ops">
                <button class="op-btn" @click.stop="moveLoc(i, -1)" :disabled="i === 0" title="上移">↑</button>
                <button class="op-btn" @click.stop="moveLoc(i, 1)" :disabled="i === curServer.locations.length - 1" title="下移">↓</button>
                <button class="op-btn del" @click.stop="removeLoc(i)" title="删除">×</button>
              </span>
            </div>

            <div class="loc-body" v-if="i === selLocIdx">
              <div class="field-row">
                <div class="field">
                  <label>匹配路径</label>
                  <el-input v-model="loc.path" size="small" placeholder="/api" />
                </div>
                <div class="field">
                  <label>类型</label>
                  <el-select v-model="loc.type" size="small">
                    <el-option value="static" label="静态目录 (root)" />
                    <el-option value="alias" label="别名目录 (alias)" />
                    <el-option value="proxy" label="反向代理 (proxy_pass)" />
                    <el-option value="try_files" label="兜底重写 (SPA)" />
                    <el-option value="redirect" label="重定向 (return)" />
                  </el-select>
                </div>
              </div>

              <template v-if="loc.type === 'static' || loc.type === 'alias'">
                <div class="field-row">
                  <div class="field">
                    <label>{{ loc.type === 'alias' ? 'alias 路径' : 'root 路径' }}</label>
                    <el-input v-model="loc.root" size="small" />
                  </div>
                  <div class="field">
                    <label>index</label>
                    <el-input v-model="loc.index" size="small" placeholder="index.html" />
                  </div>
                </div>
                <div class="field">
                  <label>expires 缓存 (可选)</label>
                  <el-input v-model="loc.expires" size="small" placeholder="如 30d / 1h，留空不设置" />
                </div>
              </template>

              <template v-else-if="loc.type === 'proxy'">
                <div class="field">
                  <label>proxy_pass</label>
                  <el-input v-model="loc.proxyPass" size="small" placeholder="http://127.0.0.1:8080" />
                </div>
                <el-checkbox v-model="loc.ws">透传 WebSocket (Upgrade 头)</el-checkbox>
              </template>

              <template v-else-if="loc.type === 'try_files'">
                <div class="field">
                  <label>try_files 值</label>
                  <el-input v-model="loc.tryFiles" size="small" placeholder="$uri $uri/ /index.html" />
                </div>
              </template>

              <template v-else-if="loc.type === 'redirect'">
                <div class="field-row">
                  <div class="field">
                    <label>状态码</label>
                    <el-input type="number" v-model.number="loc.redirectCode" size="small" />
                  </div>
                  <div class="field">
                    <label>目标地址</label>
                    <el-input v-model="loc.redirectTarget" size="small" placeholder="https://$host$request_uri" />
                  </div>
                </div>
              </template>

              <div class="field">
                <label>附加指令 (原始，可选)</label>
                <el-input
                  v-model="loc.extra"
                  type="textarea"
                  :autosize="{ minRows: 2, maxRows: 5 }"
                  size="small"
                  placeholder="如 add_header X-Foo bar;"
                />
              </div>
            </div>
          </div>
        </section>

        <!-- Upstream 负载均衡 -->
        <section class="card">
          <div class="card-title">
            <span>Upstream 负载均衡 ({{ model.upstreams.length }})</span>
            <button class="mini-btn" @click="addUpstream">+ 添加</button>
          </div>
          <div v-if="!model.upstreams.length" class="empty-hint">
            无需负载均衡可忽略；用于反向代理指向多台后端。
          </div>
          <div v-for="(u, i) in model.upstreams" :key="u.id" class="up-item">
            <div class="up-head">
              <el-input v-model="u.name" size="small" placeholder="upstream 名称" class="up-name" />
              <el-select v-model="u.strategy" size="small" class="up-strategy">
                <el-option value="round-robin" label="轮询(默认)" />
                <el-option value="ip_hash" label="ip_hash" />
                <el-option value="least_conn" label="least_conn" />
              </el-select>
              <button class="op-btn del" @click="removeUpstream(i)" title="删除">×</button>
            </div>
            <el-input
              v-model="u.servers"
              type="textarea"
              :autosize="{ minRows: 2, maxRows: 5 }"
              size="small"
              placeholder="每行一个后端，如：&#10;127.0.0.1:8080 weight=1;&#10;127.0.0.1:8081 weight=2;"
            />
          </div>
        </section>

        <!-- 片段库 -->
        <section class="card">
          <div class="card-title">片段库（插入到当前 Server 末尾）</div>
          <div class="snippet-list">
            <div v-for="sn in SNIPPETS" :key="sn.id" class="snippet-item">
              <div class="snip-info">
                <span class="snip-name">{{ sn.name }}</span>
                <span class="snip-code">{{ sn.code.split('\n')[0] }}</span>
              </div>
              <button class="mini-btn" @click="insertSnippet(sn)">插入</button>
            </div>
          </div>
          <div class="field" style="margin-top:8px">
            <label>当前 Server 附加指令 (原始)</label>
            <el-input
              v-model="curServerExtra"
              type="textarea"
              :autosize="{ minRows: 2, maxRows: 6 }"
              size="small"
              placeholder="片段会追加到这里"
            />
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
            <button class="act-btn" @click="download" title="下载 .conf 文件">
              <el-icon><Download /></el-icon> 下载
            </button>
          </div>
        </div>

        <!-- 实时预览 -->
        <div v-show="rightTab === 'preview'" class="preview-box">
          <div class="preview-head">
            <div class="win-dots"><i></i><i></i><i></i></div>
            <div class="pv-file">{{ model.fileName || 'nginx' }}.conf</div>
            <div class="pv-live"><span class="live-dot"></span>实时预览</div>
          </div>
          <pre class="conf-preview"><code v-html="highlighted"></code></pre>
        </div>

        <!-- 源码编辑 -->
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

        <!-- 部署辅助 -->
        <div class="deploy">
          <div class="deploy-title">部署辅助</div>
          <div class="deploy-row">
            <el-input v-model="deploy.remoteUser" size="small" placeholder="远程用户 root" />
            <el-input v-model="deploy.remoteHost" size="small" placeholder="远程主机 1.2.3.4" />
            <el-input v-model="deploy.remotePath" size="small" placeholder="/etc/nginx/conf.d" />
          </div>
          <div class="deploy-btns">
            <button class="act-btn" @click="showDeploy = true">
              <el-icon><Monitor /></el-icon> 部署命令
            </button>
            <button class="act-btn" @click="showDocker = true">
              <el-icon><Box /></el-icon> Docker
            </button>
            <button class="act-btn" @click="goSsh">
              <el-icon><Link /></el-icon> 跳转 SSH 终端
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- 底部操作栏 -->
    <div class="tool-footer">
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
          <div class="tpl-icon"><el-icon><component :is="t.icon" /></el-icon></div>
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
        <el-input v-model="saveName" placeholder="如 生产-web" />
      </div>
    </Modal>

    <!-- 部署命令弹窗 -->
    <Modal v-model:visible="showDeploy" title="部署命令（复制后在 SSH 终端执行）" :showFooter="false">
      <pre class="cmd-box">{{ deployCmd }}</pre>
      <button class="act-btn" @click="copyText(deployCmd)">
        <el-icon><CopyDocument /></el-icon> 复制命令
      </button>
    </Modal>

    <!-- Docker 弹窗 -->
    <Modal v-model:visible="showDocker" title="Docker 部署" :showFooter="false">
      <div class="docker-sub">docker run：</div>
      <pre class="cmd-box">{{ dockerRun }}</pre>
      <div class="docker-sub">或 docker-compose.yml：</div>
      <pre class="cmd-box">{{ dockerCompose }}</pre>
      <button class="act-btn" @click="copyText(dockerCompose)">
        <el-icon><CopyDocument /></el-icon> 复制 compose
      </button>
    </Modal>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted } from "vue";
import { useRouter } from "vue-router";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";
import {
  CopyDocument,
  Download,
  Monitor,
  Box,
  Link,
  DocumentAdd,
  Document,
  Files,
  ChromeFilled,
  Switch,
  ArrowRight,
  Histogram,
  Lock,
  Connection,
} from "@element-plus/icons-vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import Modal from "../../../../components/Modal/index.vue";

// ===================== 类型 =====================
type LocType = "static" | "alias" | "proxy" | "try_files" | "redirect";
interface Loc {
  id: string;
  path: string;
  type: LocType;
  root: string;
  index: string;
  expires: string;
  proxyPass: string;
  tryFiles: string;
  redirectCode: number;
  redirectTarget: string;
  ws: boolean;
  extra: string;
}
interface Upstream {
  id: string;
  name: string;
  strategy: string;
  servers: string;
}
interface Server {
  id: string;
  listen: number;
  serverName: string;
  root: string;
  index: string;
  ssl: boolean;
  sslCert: string;
  sslKey: string;
  forceHttps: boolean;
  gzip: boolean;
  clientMaxBodySize: string;
  cors: boolean;
  hideVersion: boolean;
  accessLog: string;
  errorLog: string;
  locations: Loc[];
  extra: string;
}
interface NginxConf {
  outputMode: "site" | "full";
  fileName: string;
  upstreams: Upstream[];
  servers: Server[];
}

// ===================== 工具函数 =====================
let _seq = 0;
const uid = (p = "id") => `${p}_${Date.now().toString(36)}_${_seq++}`;

function defaultLoc(type: LocType = "static"): Loc {
  return {
    id: uid("loc"),
    path: "/",
    type,
    root: "/var/www/html",
    index: "index.html",
    expires: "",
    proxyPass: "http://127.0.0.1:8080",
    tryFiles: "$uri $uri/ /index.html",
    redirectCode: 301,
    redirectTarget: "https://$host$request_uri",
    ws: false,
    extra: "",
  };
}
function defaultServer(o: Partial<Server> = {}): Server {
  return {
    id: uid("srv"),
    listen: 80,
    serverName: "_",
    root: "/var/www/html",
    index: "index.html",
    ssl: false,
    sslCert: "/etc/nginx/ssl/server.crt",
    sslKey: "/etc/nginx/ssl/server.key",
    forceHttps: false,
    gzip: false,
    clientMaxBodySize: "10m",
    cors: false,
    hideVersion: false,
    accessLog: "/var/log/nginx/access.log",
    errorLog: "/var/log/nginx/error.log",
    locations: [],
    extra: "",
    ...o,
  };
}
function mkBase(): NginxConf {
  return { outputMode: "site", fileName: "my-site", upstreams: [], servers: [] };
}

// ===================== 模板 =====================
const TEMPLATES = [
  {
    id: "static",
    name: "静态站点",
    icon: Files,
    desc: "root + index，可选 gzip",
    build(): NginxConf {
      const c = mkBase();
      c.fileName = "static-site";
      c.servers = [defaultServer({ serverName: "example.com", root: "/var/www/html", gzip: true })];
      return c;
    },
  },
  {
    id: "spa",
    name: "Vue/React SPA",
    icon: ChromeFilled,
    desc: "history 路由兜底重写",
    build(): NginxConf {
      const c = mkBase();
      c.fileName = "spa-site";
      const s = defaultServer({ serverName: "example.com", root: "/var/www/html" });
      s.locations = [defaultLoc("try_files")];
      c.servers = [s];
      return c;
    },
  },
  {
    id: "separate",
    name: "前后端分离",
    icon: Switch,
    desc: "静态站 + /api 反向代理",
    build(): NginxConf {
      const c = mkBase();
      c.fileName = "web-app";
      const s = defaultServer({ serverName: "example.com", root: "/var/www/html" });
      const api = defaultLoc("proxy");
      api.path = "/api";
      api.proxyPass = "http://127.0.0.1:8080";
      s.locations = [defaultLoc("static"), api];
      c.servers = [s];
      return c;
    },
  },
  {
    id: "proxy",
    name: "纯反向代理",
    icon: ArrowRight,
    desc: "proxy_pass + 真实 IP 透传",
    build(): NginxConf {
      const c = mkBase();
      c.fileName = "proxy";
      const s = defaultServer({ serverName: "example.com", root: "", index: "" });
      const loc = defaultLoc("proxy");
      loc.path = "/";
      loc.proxyPass = "http://127.0.0.1:8080";
      s.locations = [loc];
      c.servers = [s];
      return c;
    },
  },
  {
    id: "upstream",
    name: "负载均衡",
    icon: Histogram,
    desc: "upstream + 权重/策略",
    build(): NginxConf {
      const c = mkBase();
      c.fileName = "lb-site";
      c.upstreams = [
        { id: uid("up"), name: "backend", strategy: "round-robin", servers: "127.0.0.1:8080 weight=1;\n127.0.0.1:8081 weight=1;" },
      ];
      const s = defaultServer({ serverName: "example.com", root: "", index: "" });
      const loc = defaultLoc("proxy");
      loc.path = "/";
      loc.proxyPass = "http://backend";
      s.locations = [loc];
      c.servers = [s];
      return c;
    },
  },
  {
    id: "https",
    name: "HTTPS 站点",
    icon: Lock,
    desc: "SSL 证书 + HTTP→HTTPS",
    build(): NginxConf {
      const c = mkBase();
      c.fileName = "https-site";
      c.servers = [
        defaultServer({ serverName: "example.com", root: "/var/www/html", ssl: true, forceHttps: true, listen: 443 }),
      ];
      return c;
    },
  },
  {
    id: "ws",
    name: "WebSocket 代理",
    icon: Connection,
    desc: "Upgrade 头透传",
    build(): NginxConf {
      const c = mkBase();
      c.fileName = "ws-proxy";
      const s = defaultServer({ serverName: "example.com", root: "", index: "" });
      const loc = defaultLoc("proxy");
      loc.path = "/ws";
      loc.proxyPass = "http://127.0.0.1:3000";
      loc.ws = true;
      s.locations = [loc];
      c.servers = [s];
      return c;
    },
  },
];

// ===================== 片段库 =====================
const SNIPPETS = [
  { id: "leech", name: "防盗链", code: "# 防盗链\nlocation ~* \\.(gif|jpg|png|swf|flv|mp4)$ {\n    valid_referers none blocked server_names *.example.com;\n    if ($invalid_referer) { return 403; }\n}" },
  { id: "limit", name: "请求限流", code: "# 请求限流（需先在 http 块定义 limit_req_zone）\nlimit_req zone=one burst=10 nodelay;\nlimit_req_status 429;" },
  { id: "cache", name: "静态资源长缓存", code: "# 静态资源长缓存\nexpires 30d;\nadd_header Cache-Control \"public, immutable\";" },
  { id: "ws", name: "WebSocket 升级头", code: "proxy_http_version 1.1;\nproxy_set_header Upgrade $http_upgrade;\nproxy_set_header Connection \"upgrade\";" },
  { id: "deny", name: "禁止敏感目录", code: "location ~ /\\.(git|svn|env) {\n    deny all;\n    return 404;\n}" },
  { id: "errorpage", name: "自定义错误页", code: "error_page 404 /404.html;\nerror_page 500 502 503 504 /50x.html;\nlocation = /50x.html { root /var/www/html; }" },
  { id: "hsts", name: "HSTS", code: "add_header Strict-Transport-Security \"max-age=31536000; includeSubDomains\" always;" },
];

// ===================== 状态 =====================
const model = ref<NginxConf>(TEMPLATES[0].build());
const selServerIdx = ref(0);
const selLocIdx = ref(0);
const rightTab = ref("preview");

const codeText = ref("");
const manualEdit = ref(false);
// 实时预览：始终由表单派生，表单改动即时反映到预览
const previewText = computed(() => generateConf(model.value));
// 源码编辑为独立缓冲：仅在「源码编辑」标签且手动改过时使用
const effectiveText = computed(() =>
  rightTab.value === "code" && manualEdit.value ? codeText.value : previewText.value
);
// 高亮预览（基于实时 previewText）
const highlighted = computed(() =>
  previewText.value.split("\n").map(hlLine).join("\n")
);
watch(rightTab, syncCode);
function syncCode() {
  if (rightTab.value === "code" && !manualEdit.value) codeText.value = previewText.value;
}

const curServer = computed(() => model.value.servers[selServerIdx.value]);
const curServerExtra = computed({
  get: () => (curServer.value ? curServer.value.extra : ""),
  set: (v) => { if (curServer.value) curServer.value.extra = v; },
});

const deploy = ref({ remoteUser: "root", remoteHost: "", remotePath: "/etc/nginx/conf.d" });

// ===================== 生成器 =====================
function pushCors(L: string[]) {
  L.push("    # ===== CORS 跨域支持 =====");
  L.push("    add_header Access-Control-Allow-Origin * always;");
  L.push("    add_header Access-Control-Allow-Methods 'GET, POST, OPTIONS' always;");
  L.push("    add_header Access-Control-Allow-Headers 'DNT,User-Agent,X-Requested-With,If-Modified-Since,Cache-Control,Content-Type,Range,Authorization' always;");
  L.push("    if ($request_method = 'OPTIONS') {");
  L.push("        add_header Access-Control-Max-Age 1728000;");
  L.push("        add_header Content-Type 'text/plain; charset=utf-8';");
  L.push("        return 204;");
  L.push("    }");
}

function genLocation(loc: Loc, L: string[]) {
  L.push(`    location ${loc.path} {`);
  const i = "        ";
  switch (loc.type) {
    case "static":
    case "alias":
      L.push(i + (loc.type === "alias" ? `alias ${loc.root};` : `root ${loc.root};`));
      if (loc.index) L.push(i + `index ${loc.index};`);
      L.push(i + "try_files $uri $uri/ =404;");
      if (loc.expires) L.push(i + `expires ${loc.expires};`);
      break;
    case "try_files":
      L.push(i + `try_files ${loc.tryFiles || "$uri $uri/ /index.html"};`);
      break;
    case "proxy":
      L.push(i + `proxy_pass ${loc.proxyPass || "http://127.0.0.1:8080"};`);
      L.push(i + "proxy_set_header Host $host;");
      L.push(i + "proxy_set_header X-Real-IP $remote_addr;");
      L.push(i + "proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;");
      L.push(i + "proxy_set_header X-Forwarded-Proto $scheme;");
      L.push(i + "proxy_connect_timeout 60s;");
      L.push(i + "proxy_read_timeout 60s;");
      if (loc.ws) {
        L.push(i + "proxy_http_version 1.1;");
        L.push(i + "proxy_set_header Upgrade $http_upgrade;");
        L.push(i + 'proxy_set_header Connection "upgrade";');
      }
      break;
    case "redirect":
      L.push(i + `return ${loc.redirectCode || 301} ${loc.redirectTarget || ""};`);
      break;
  }
  if (loc.extra && loc.extra.trim()) {
    loc.extra.trim().split("\n").forEach((x) => L.push(i + x.replace(/^\s+/, "")));
  }
  L.push("    }");
}

function genServer(s: Server): string[] {
  const L: string[] = [];
  const listenPort = s.ssl ? (s.listen === 80 ? 443 : s.listen) : s.listen;
  L.push("server {");
  L.push(`    listen ${listenPort}${s.ssl ? " ssl" : ""};`);
  L.push(`    server_name ${s.serverName};`);
  if (s.root) L.push(`    root ${s.root};`);
  if (s.index) L.push(`    index ${s.index};`);
  if (s.ssl) {
    L.push(`    ssl_certificate ${s.sslCert};`);
    L.push(`    ssl_certificate_key ${s.sslKey};`);
    L.push("    ssl_protocols TLSv1.2 TLSv1.3;");
    L.push("    ssl_session_cache shared:SSL:10m;");
  }
  if (s.gzip) {
    L.push("    gzip on;");
    L.push("    gzip_comp_level 5;");
    L.push("    gzip_min_length 1k;");
    L.push("    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript image/svg+xml;");
  }
  if (s.clientMaxBodySize) L.push(`    client_max_body_size ${s.clientMaxBodySize};`);
  if (s.hideVersion) L.push("    server_tokens off;");
  if (s.accessLog) L.push(`    access_log ${s.accessLog};`);
  if (s.errorLog) L.push(`    error_log ${s.errorLog};`);
  if (s.cors) pushCors(L);
  for (const loc of s.locations) genLocation(loc, L);
  if (s.extra && s.extra.trim()) {
    s.extra.trim().split("\n").forEach((x) => L.push("    " + x.replace(/^\s+/, "")));
  }
  L.push("}");
  return L;
}

function genUpstream(u: Upstream): string[] {
  const L: string[] = [];
  L.push(`upstream ${u.name} {`);
  if (u.strategy && u.strategy !== "round-robin") L.push(`    ${u.strategy};`);
  u.servers
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean)
    .forEach((s) => L.push(`    ${s.endsWith(";") ? s : s + ";"}`));
  L.push("}");
  return L;
}

function generateConf(c: NginxConf): string {
  const blocks: string[] = [];
  for (const u of c.upstreams) blocks.push(...genUpstream(u), "");
  for (const s of c.servers) {
    if (s.forceHttps && s.ssl) {
      blocks.push("server {");
      blocks.push("    listen 80;");
      blocks.push(`    server_name ${s.serverName};`);
      blocks.push("    return 301 https://$host$request_uri;");
      blocks.push("}");
      blocks.push("");
    }
    blocks.push(...genServer(s));
    blocks.push("");
  }
  const body = blocks.join("\n").replace(/\n+$/, "");
  if (c.outputMode === "full") {
    const inner = body
      .split("\n")
      .map((l) => (l ? "    " + l : l))
      .join("\n");
    const head = [
      "user www www;",
      "worker_processes auto;",
      "pid /run/nginx.pid;",
      "",
      "events {",
      "    worker_connections 1024;",
      "}",
      "",
      "http {",
      "    include /etc/nginx/mime.types;",
      "    default_type application/octet-stream;",
      "    sendfile on;",
      "    keepalive_timeout 65;",
    ];
    const tail = ["}", ""];
    const lines = [...head];
    if (c.servers.some((s) => s.hideVersion)) lines.push("    server_tokens off;");
    lines.push(inner, ...tail);
    return lines.join("\n");
  }
  return body + "\n";
}

// 预览由 previewText 计算属性实时派生，无需手动 regenerate

// ===================== 高亮 =====================
function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
const BLOCK_KW = ["server", "location", "upstream", "http", "events", "if", "map", "geo"];
function hlLine(line: string): string {
  let inS = false,
    inD = false,
    ci = -1;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === "'" && !inD) inS = !inS;
    else if (c === '"' && !inS) inD = !inD;
    else if (c === "#" && !inS && !inD) {
      ci = i;
      break;
    }
  }
  const code = ci >= 0 ? line.slice(0, ci) : line;
  const comment = ci >= 0 ? line.slice(ci) : "";
  let h = escapeHtml(code);
  h = h.replace(/\$([A-Za-z_]\w*)/g, '<span class="ng-var">$$$1</span>');
  h = h.replace(/'[^']*'|"[^"]*"/g, (m) => `<span class="ng-str">${m}</span>`);
  h = h.replace(/^(\s*)(\w[\w-]*)/, (_m, ws, kw) => {
    const cls = BLOCK_KW.includes(kw) ? "ng-block" : "ng-dir";
    return `${ws}<span class="${cls}">${kw}</span>`;
  });
  if (comment) h += `<span class="ng-com">${escapeHtml(comment)}</span>`;
  return h;
}
// ===================== 交互：server / loc / upstream =====================
function addServer() {
  model.value.servers.push(defaultServer({ serverName: "_" }));
  selServerIdx.value = model.value.servers.length - 1;
  selLocIdx.value = 0;
}
function removeServer(i: number) {
  if (model.value.servers.length <= 1) return;
  model.value.servers.splice(i, 1);
  if (selServerIdx.value >= model.value.servers.length)
    selServerIdx.value = model.value.servers.length - 1;
  selLocIdx.value = 0;
}
function addLoc() {
  if (!curServer.value) return;
  curServer.value.locations.push(defaultLoc("static"));
  selLocIdx.value = curServer.value.locations.length - 1;
}
function removeLoc(i: number) {
  if (!curServer.value) return;
  curServer.value.locations.splice(i, 1);
  if (selLocIdx.value >= curServer.value.locations.length) selLocIdx.value = 0;
}
function moveLoc(i: number, dir: number) {
  if (!curServer.value) return;
  const j = i + dir;
  if (j < 0 || j >= curServer.value.locations.length) return;
  const arr = curServer.value.locations;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  selLocIdx.value = j;
}
function addUpstream() {
  model.value.upstreams.push({ id: uid("up"), name: "backend", strategy: "round-robin", servers: "127.0.0.1:8080;" });
}
function removeUpstream(i: number) {
  model.value.upstreams.splice(i, 1);
}
function typeLabel(t: LocType): string {
  return (
    { static: "静态", alias: "别名", proxy: "反代", try_files: "兜底", redirect: "重定向" } as Record<LocType, string>
  )[t];
}
function insertSnippet(sn: { code: string }) {
  if (!curServer.value) return;
  const cur = curServer.value.extra ? curServer.value.extra + "\n" : "";
  curServer.value.extra = cur + sn.code;
  GlassMessage.success("已插入到当前 Server 末尾");
}

// ===================== 模板 / 保存 / 加载 =====================
const showTpl = ref(false);
const showLoad = ref(false);
const showSave = ref(false);
const showDeploy = ref(false);
const showDocker = ref(false);
const saveName = ref("");

function useTemplate(t: (typeof TEMPLATES)[number]) {
  model.value = t.build();
  selServerIdx.value = 0;
  selLocIdx.value = 0;
  manualEdit.value = false;
  syncCode();
  showTpl.value = false;
  GlassMessage.success(`已初始化「${t.name}」模板`);
}

interface SavedConf {
  id: string;
  name: string;
  updatedAt: number;
  data: NginxConf;
}
const STORE_KEY = "nginxConfigs";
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
  saveName.value = model.value.fileName || "";
  showSave.value = true;
}
function confirmSave(): void {
  const name = saveName.value.trim() || model.value.fileName || "未命名配置";
  const list = loadSavedList();
  const idx = list.findIndex((x) => x.name === name);
  const item: SavedConf = { id: idx >= 0 ? list[idx].id : uid("cfg"), name, updatedAt: Date.now(), data: JSON.parse(JSON.stringify(model.value)) };
  if (idx >= 0) list[idx] = item;
  else list.unshift(item);
  localStorage.setItem(STORE_KEY, JSON.stringify(list));
  savedList.value = list;
  showSave.value = false;
  GlassMessage.success(`已保存「${name}」`);
}
function loadSaved(s: SavedConf) {
  model.value = JSON.parse(JSON.stringify(s.data));
  selServerIdx.value = 0;
  selLocIdx.value = 0;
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
function fmtTime(t: number): string {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

// ===================== 导出 / 部署 =====================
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
function download() {
  const fn = (model.value.fileName || "nginx") + ".conf";
  const blob = new Blob([effectiveText.value], { type: "text/plain;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fn;
  a.click();
  URL.revokeObjectURL(a.href);
  GlassMessage.success("已下载 " + fn);
}
function resetFromForm() {
  manualEdit.value = false;
  codeText.value = previewText.value;
  GlassMessage.success("已根据表单重新生成");
}

const deployCmd = computed(() => {
  const fn = model.value.fileName || "site";
  const user = deploy.value.remoteUser || "root";
  const host = deploy.value.remoteHost || "your-host";
  const path = deploy.value.remotePath || "/etc/nginx/conf.d";
  return `# 1. 上传配置到服务器
scp ${fn}.conf ${user}@${host}:${path}/

# 2. 检测配置语法
ssh ${user}@${host} "sudo nginx -t"

# 3. 平滑重载 Nginx
ssh ${user}@${host} "sudo nginx -s reload"`;
});

const dockerRun = computed(() => {
  const fn = model.value.fileName || "site";
  return `docker run -d --name ${fn} -p 80:80 \\\n  -v $PWD/${fn}.conf:/etc/nginx/conf.d/${fn}.conf:ro \\\n  -v $PWD/html:/usr/share/nginx/html:ro \\\n  --restart unless-stopped nginx:stable`;
});
const dockerCompose = computed(() => {
  const fn = model.value.fileName || "site";
  return `version: "3"
services:
  nginx:
    image: nginx:stable
    container_name: ${fn}
    ports:
      - "80:80"
    volumes:
      - ./${fn}.conf:/etc/nginx/conf.d/${fn}.conf:ro
      - ./html:/usr/share/nginx/html:ro
    restart: unless-stopped`;
});

const router = useRouter();
function goSsh() {
  router.push({ name: "ssh-client" });
}

onMounted(() => {
  syncCode();
});
</script>

<style scoped>
.nginx-tool {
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
.card-subtitle {
  font-size: 12px;
  color: #888;
  margin: 10px 0 4px;
  font-weight: 600;
}
.tip {
  font-size: 12px;
  color: #999;
  margin: 6px 0 0;
  line-height: 1.5;
}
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

.switch-row {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: 8px 0;
}

/* server tabs */
.server-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 8px;
}
.server-tab {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 8px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.04);
  font-size: 12px;
  color: #555;
  cursor: pointer;
  max-width: 100%;
}
.server-tab.active { background: #2f6feb; color: #fff; }
.st-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 160px; }
.st-del { font-weight: 700; opacity: 0.6; }
.st-del:hover { opacity: 1; }

.server-edit {
  border-top: 1px dashed rgba(0, 0, 0, 0.08);
  padding-top: 8px;
}

/* location */
.loc-item {
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 10px;
  margin-bottom: 6px;
  overflow: hidden;
  background: rgba(255, 255, 255, 0.5);
}
.loc-item.active { border-color: #2f6feb; }
.loc-head {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 9px;
  cursor: pointer;
}
.loc-path { font-size: 13px; font-weight: 600; color: #333; }
.loc-type {
  font-size: 11px;
  padding: 1px 7px;
  border-radius: 999px;
  background: #eef2ff;
  color: #2f6feb;
}
.loc-ops { margin-left: auto; display: flex; gap: 4px; }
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
.loc-body { padding: 8px 9px; border-top: 1px solid rgba(0, 0, 0, 0.06); }

/* upstream */
.up-item { margin-bottom: 8px; }
.up-head { display: flex; gap: 6px; margin-bottom: 4px; }
.up-name { flex: 1; }
.up-strategy { width: 140px; }

/* snippet */
.snippet-list { display: flex; flex-direction: column; gap: 6px; }
.snippet-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 8px;
  background: rgba(0, 0, 0, 0.03);
}
.snip-info { display: flex; flex-direction: column; min-width: 0; }
.snip-name { font-size: 13px; font-weight: 600; color: #333; }
.snip-code { font-size: 11px; color: #999; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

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
.ng-var { color: #7ee787; }
.ng-str { color: #e6c07b; }

.code-wrap { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.code-area {
  flex: 1;
  min-height: 0;
}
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

/* 部署 */
.deploy {
  margin-top: 8px;
  background: rgba(255, 255, 255, 0.72);
  border-radius: 12px;
  padding: 10px 12px;
}
.deploy-title { font-weight: 600; font-size: 13px; color: #333; margin-bottom: 8px; }
.deploy-row { display: flex; gap: 6px; margin-bottom: 8px; }
.deploy-row .el-input { flex: 1; }
.deploy-btns { display: flex; gap: 6px; flex-wrap: wrap; }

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
.tool-footer .act-btn {
  padding: 8px 18px;
  font-size: 14px;
}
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
.tpl-icon { font-size: 26px; color: #2f6feb; }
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

.cmd-box {
  background: #1e1e2e;
  color: #e4e4e7;
  border-radius: 10px;
  padding: 12px;
  font-family: "JetBrains Mono", Consolas, monospace;
  font-size: 12.5px;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-all;
  margin: 0 0 10px;
}
.docker-sub { font-size: 12px; color: #777; font-weight: 600; margin: 8px 0 4px; }

/* 自定义滚动条：预览区 / 左侧列 / 文本域 */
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
  background: rgba(255, 255, 255, 0.16);
  border-radius: 999px;
}
.conf-preview::-webkit-scrollbar-thumb:hover,
.col-form::-webkit-scrollbar-thumb:hover,
.col-preview::-webkit-scrollbar-thumb:hover,
:deep(textarea)::-webkit-scrollbar-thumb:hover {
  background: rgba(255, 255, 255, 0.3);
}
.conf-preview::-webkit-scrollbar-track,
.col-form::-webkit-scrollbar-track,
.col-preview::-webkit-scrollbar-track,
:deep(textarea)::-webkit-scrollbar-track {
  background: transparent;
}
/* 文本域（含源码编辑器）在浅色卡片上的滚动条配色 */
:deep(textarea) {
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.22) transparent;
}
:deep(textarea)::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.22);
}
:deep(textarea)::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 0, 0, 0.35);
}
</style>
