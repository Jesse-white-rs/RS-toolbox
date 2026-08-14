<template>
  <TwoPage title="磁盘空间分析">
    <div class="du-wrap">
      <!-- 工具栏 -->
      <div class="du-toolbar">
        <div class="path-row">
          <input
            v-model="inputPath"
            class="path-input"
            placeholder="选择磁盘或输入文件夹路径，如 C:\ 或 F:\Projects"
            spellcheck="false"
            @keydown.enter="startScan(inputPath.trim())"
          />
          <button class="tool-btn primary" :disabled="scanning || !inputPath.trim()" @click="startScan(inputPath.trim())">
            {{ scanning ? "扫描中" : "开始扫描" }}
          </button>
          <button v-if="scanning" class="tool-btn" @click="stopScan">停止</button>
        </div>

        <!-- 磁盘快捷选择 -->
        <div class="drive-row" v-if="drives.length">
          <button
            v-for="d in drives"
            :key="d.mount"
            class="drive-chip"
            :class="{ active: inputPath === d.mount }"
            @click="selectDrive(d)"
          >
            <span class="dc-letter">{{ d.mount.replace(/\\$/, "") }}</span>
            <span class="dc-bar"><span class="dc-fill" :style="{ width: d.percent + '%' }"></span></span>
            <span class="dc-info">{{ d.used }}G / {{ d.total }}G</span>
          </button>
        </div>

        <!-- 进度 -->
        <div class="progress-row" v-if="scanning || progress.percent === 100">
          <div class="prog-bar"><span class="prog-fill" :style="{ width: progress.percent + '%' }"></span></div>
          <span class="prog-text">
            {{ progress.percent === 100 ? "扫描完成" : "已扫描 " + progress.scanned + " 个文件夹" + (progress.total ? " / 共 " + progress.total : "") }}
            <template v-if="progress.current"> · {{ shortPath(progress.current) }}</template>
          </span>
        </div>
      </div>

      <!-- 空状态 -->
      <div v-if="!rootPath && !scanning" class="du-empty">
        <SvgIcon name="hard-drive" :size="42" class="empty-icon" />
        <p>选择一个磁盘或文件夹开始扫描</p>
        <span class="empty-tip">扫描将统计每个子文件夹的大小，类似 WizTree</span>
      </div>

      <!-- 结果区 -->
      <div v-if="rootPath" class="du-result">
        <!-- 面包屑 -->
        <div class="breadcrumb">
          <button class="nav-btn" :disabled="!canGoUp || scanning" @click="goUp">‹ 上一级</button>
          <button class="nav-btn" :disabled="scanning" @click="refreshLevel">刷新当前层</button>
          <span class="crumb root" @click="currentPath = rootPath">此电脑</span>
          <template v-for="(p, i) in pathChain" :key="p.path">
            <span class="sep">›</span>
            <span class="crumb" :class="{ current: i === pathChain.length - 1 }" @click="currentPath = p.path">{{ p.name }}</span>
          </template>
          <span class="root-size">共 {{ formatSize(currentSize) }}</span>
        </div>

        <!-- 树图 treemap -->
        <div class="panel">
          <div class="panel-title">
            空间分布（树图）
            <span class="pt-hint">点击方块进入文件夹</span>
          </div>
          <div class="treemap" ref="treemapRef">
            <div
              v-for="b in treemapBlocks"
              :key="b.item.path"
              class="tm-block"
              :style="blockStyle(b)"
              :title="b.item.name + '  ' + formatSize(b.item.size) + '  (' + pct(b.item.size) + '%)'"
              @click="b.item.isDir ? drillInto(b.item) : openFile(b.item.path)"
            >
              <span v-if="b.w > 46 && b.h > 22" class="tm-label">{{ b.item.name }}</span>
              <span v-if="b.w > 46 && b.h > 34" class="tm-size">{{ formatSize(b.item.size) }}</span>
            </div>
            <div v-if="!treemapBlocks.length" class="tm-empty">该文件夹下没有可显示的内容</div>
          </div>
        </div>

        <!-- 条形列表 -->
        <div class="panel">
          <div class="panel-title">
            文件夹与文件（按大小排序）
            <span class="pt-actions">
              <label class="sel-all">
                <input type="checkbox" :checked="allSelected" @change="toggleSelectAll" /> 全选
              </label>
              <button class="tool-btn sm danger" :disabled="!selected.size" @click="confirmDelete">删除选中 ({{ selected.size }})</button>
            </span>
          </div>

          <div class="bar-list">
            <div
              v-for="item in currentDisplayChildren"
              :key="item.path"
              class="bar-row"
              :class="{ selected: selected.has(item.path) }"
              @click="selected.has(item.path) ? selected.delete(item.path) : selected.add(item.path)"
            >
              <input type="checkbox" class="row-check" :checked="selected.has(item.path)" @click.stop @change="onRowCheck(item, $event)" />
              <div class="row-main" @dblclick="item.isDir && drillInto(item)">
                <div class="row-name">
                  <SvgIcon :name="item.isDir ? 'folder' : 'file'" :size="15" class="row-ico" />
                  <span class="rn-text" :title="item.name">{{ item.name }}</span>
                </div>
                <div class="row-bar">
                  <span class="row-fill" :style="{ width: pct(item.size) + '%', background: colorFor(item.path) }"></span>
                </div>
                <div class="row-size">{{ formatSize(item.size) }}</div>
                <div class="row-pct">{{ pct(item.size) }}%</div>
                <div class="row-ops" @click.stop>
                  <button class="mini-btn" v-if="item.isDir" @click="drillInto(item)">进入</button>
                  <button class="mini-btn" @click="openFile(item.path)">打开</button>
                  <button class="mini-btn del" @click="deleteOne(item.path)">删除</button>
                </div>
              </div>
            </div>
            <div v-if="!currentDisplayChildren.length" class="bar-empty">此文件夹为空</div>
          </div>
        </div>
      </div>

      <div style="height: 30px"></div>
    </div>

    <!-- 删除确认 -->
    <Modal v-model:visible="showDeleteModal" title="确认删除">
      <div class="del-confirm">
        <p>即将删除 <b>{{ pendingDelete.length }}</b> 项，释放约 <b>{{ formatSize(pendingDeleteSize) }}</b> 空间：</p>
        <ul class="del-list">
          <li v-for="p in pendingDelete.slice(0, 50)" :key="p">{{ shortPath(p) }}</li>
          <li v-if="pendingDelete.length > 50">…等共 {{ pendingDelete.length }} 项</li>
        </ul>
        <p class="del-warn">⚠ 此操作不可恢复，请确认无误。</p>
      </div>
      <template #footer>
        <button class="tool-btn" @click="showDeleteModal = false">取消</button>
        <button class="tool-btn danger" :disabled="deleting" @click="doDelete">确认删除</button>
      </template>
    </Modal>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onMounted, onUnmounted, nextTick, watch } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import Modal from "../../../../components/Modal/index.vue";
import SvgIcon from "../../../../components/SvgIcon.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";
import apiClient from "../../../../api/index";

const API_BASE = "http://127.0.0.1:1494";

interface Drive { mount: string; fstype: string; total: number; used: number; free: number; percent: number }
interface RawNode { path: string; parent: string | null; size: number; depth: number; name: string }
interface TreeNode extends RawNode { children: TreeNode[]; isDir: true }
interface FileItem { name: string; path: string; isDir: false; size: number }
interface FileDisplay extends FileItem { parent: string; depth: number }
type DisplayItem = TreeNode | FileDisplay;

// ============ 状态 ============
const drives = ref<Drive[]>([]);
const inputPath = ref("");
const scanning = ref(false);
const progress = reactive({ scanned: 0, total: 0, current: "", percent: 0 });

const nodes = ref<Record<string, RawNode>>({});
const tree = ref<Record<string, TreeNode>>({});
const rootPath = ref("");
const currentPath = ref("");

const currentFiles = ref<FileItem[]>([]);
const selected = ref<Set<string>>(new Set());
const showDeleteModal = ref(false);
const deleting = ref(false);
const pendingDelete = ref<string[]>([]);

const treemapRef = ref<HTMLElement | null>(null);
const containerSize = reactive({ w: 0, h: 0 });

let es: EventSource | null = null;
let ro: ResizeObserver | null = null;
let restorePath = ""; // 扫描完成后恢复到该路径（用于刷新）

// ============ 计算属性 ============
const currentNode = computed<TreeNode | null>(() => tree.value[currentPath.value] || null);
const currentSize = computed(() => currentNode.value?.size || 0);

const currentDisplayChildren = computed<DisplayItem[]>(() => {
  const dirs = currentNode.value?.children || [];
  const files: DisplayItem[] = currentFiles.value
    .filter((f) => !f.isDir)
    .map((f) => ({
      name: f.name,
      path: f.path,
      isDir: false,
      size: f.size,
      parent: currentPath.value,
      depth: (currentNode.value?.depth ?? 0) + 1,
    }));
  return [...dirs, ...files].sort((a, b) => b.size - a.size);
});

const pathChain = computed(() => {
  const chain: { name: string; path: string }[] = [];
  let p = currentPath.value;
  while (p && p !== rootPath.value) {
    chain.unshift({ name: p.split(/[\\/]/).pop() || p, path: p });
    const node = tree.value[p];
    p = node?.parent || "";
  }
  return chain;
});

const canGoUp = computed(() => !!currentPath.value && currentPath.value !== rootPath.value);

const allSelected = computed(
  () => currentDisplayChildren.value.length > 0 && currentDisplayChildren.value.every((c) => selected.value.has(c.path))
);

// 树图方块（squarified treemap）
const treemapBlocks = computed(() => {
  if (!containerSize.w || !containerSize.h) return [];
  const items = currentDisplayChildren.value
    .filter((c) => c.size > 0)
    .slice(0, 80) // 树图最多渲染前 80 大项，避免过于细碎
    .map((c) => ({ item: c, value: Math.max(c.size, 1) }));
  if (!items.length) return [];
  return squarify(items, { x: 0, y: 0, w: containerSize.w, h: containerSize.h });
});

// ============ 方法 ============
function formatSize(bytes: number): string {
  if (!bytes || bytes < 0) return "0 B";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + " MB";
  if (bytes < 1024 ** 4) return (bytes / 1024 / 1024 / 1024).toFixed(1) + " GB";
  return (bytes / 1024 ** 4).toFixed(2) + " TB";
}
function shortPath(p: string): string {
  return p.length > 60 ? "…" + p.slice(-57) : p;
}
function pct(size: number): number {
  const total = currentSize.value || 1;
  return Math.min(100, Math.round((size / total) * 1000) / 10);
}

const TREE_COLORS = ["#5b8def", "#34c759", "#ff9f0a", "#ff375f", "#af52de", "#00c7be", "#ff6482", "#64d2ff", "#bf5af2", "#ffd60a"];
function colorFor(path: string): string {
  let h = 0;
  for (let i = 0; i < path.length; i++) h = (h * 31 + path.charCodeAt(i)) >>> 0;
  return TREE_COLORS[h % TREE_COLORS.length];
}
function blockStyle(b: { item: DisplayItem; x: number; y: number; w: number; h: number }) {
  return {
    left: b.x + "px",
    top: b.y + "px",
    width: Math.max(0, b.w - 2) + "px",
    height: Math.max(0, b.h - 2) + "px",
    background: colorFor(b.item.path),
  };
}

// ---------- 磁盘 ----------
async function loadDrives() {
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/drives`);
    if (resp.data.success) drives.value = resp.data.data;
  } catch {
    /* 忽略 */
  }
}
function selectDrive(d: Drive) {
  inputPath.value = d.mount;
  startScan(d.mount);
}

// ---------- 扫描（SSE，全量） ----------
function resetScan() {
  nodes.value = {};
  tree.value = {};
  rootPath.value = "";
  currentPath.value = "";
  currentFiles.value = [];
  selected.value = new Set();
}
function startScan(path: string) {
  if (scanning.value || !path) return;
  // 刷新时保留当前所在路径，扫描结束后恢复
  restorePath = path === rootPath.value && currentPath.value ? currentPath.value : "";
  resetScan();
  scanning.value = true;
  progress.scanned = 0;
  progress.total = 0;
  progress.current = "";
  progress.percent = 0;

  const url = `${API_BASE}/api/disk-usage/scan?path=${encodeURIComponent(path)}`;
  es = new EventSource(url);
  es.onmessage = (ev) => {
    try {
      handleMsg(JSON.parse(ev.data));
    } catch {
      /* 忽略 */
    }
  };
  es.onerror = () => {
    if (scanning.value) scanning.value = false;
    es?.close();
    es = null;
  };
}
function stopScan() {
  es?.close();
  es = null;
  scanning.value = false;
}
function handleMsg(msg: any) {
  if (msg.type === "node") {
    nodes.value[msg.path] = { path: msg.path, parent: msg.parent, size: msg.size, depth: msg.depth, name: msg.name };
  } else if (msg.type === "progress") {
    progress.scanned = msg.scanned;
    progress.current = msg.current;
    // 全量扫描为单遍，无总数，不显示百分比
  } else if (msg.type === "done") {
    buildTree();
    rootPath.value = msg.root;
    progress.percent = 100;
    scanning.value = false;
    es?.close();
    es = null;
    // 恢复到刷新前的路径（若存在），否则回到根
    currentPath.value = restorePath && tree.value[restorePath] ? restorePath : msg.root;
    loadCurrentFiles();
  } else if (msg.type === "error") {
    GlassMessage.error(msg.message || "扫描出错");
    scanning.value = false;
  }
}
function buildTree() {
  const t: Record<string, TreeNode> = {};
  for (const k in nodes.value) {
    const n = nodes.value[k];
    t[k] = { ...n, children: [], isDir: true };
  }
  for (const k in t) {
    const n = t[k];
    if (n.parent && t[n.parent]) t[n.parent].children.push(n);
  }
  for (const k in t) t[k].children.sort((a, b) => b.size - a.size);
  tree.value = t;
}

// 加载当前文件夹下的文件（目录已在扫描树中，这里只补充文件用于展示）
async function loadCurrentFiles() {
  if (!currentPath.value) return;
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/list`, { params: { path: currentPath.value } });
    if (resp.data.success) {
      currentFiles.value = (resp.data.data as any[])
        .filter((f) => !f.isDir)
        .map((f) => ({ name: f.name, path: f.path, isDir: false, size: f.size }));
    }
  } catch {
    /* 忽略 */
  }
}

// 进入文件夹（整树已就绪，直接导航）
function drillInto(item: DisplayItem) {
  if (!item.isDir) return;
  currentPath.value = item.path;
  selected.value = new Set();
  loadCurrentFiles();
}
// 返回上一级
function goUp() {
  const node = tree.value[currentPath.value];
  if (!node) return;
  currentPath.value = node.parent || rootPath.value;
  selected.value = new Set();
  loadCurrentFiles();
}
// 刷新当前层（重新全量扫描并恢复到当前位置）
function refreshLevel() {
  if (!rootPath.value) return;
  startScan(rootPath.value);
}

// ---------- 删除 ----------
function onRowCheck(item: DisplayItem, e: Event) {
  const checked = (e.target as HTMLInputElement).checked;
  if (checked) selected.value.add(item.path);
  else selected.value.delete(item.path);
  selected.value = new Set(selected.value);
}
function toggleSelectAll(e: Event) {
  const checked = (e.target as HTMLInputElement).checked;
  const next = new Set<string>();
  if (checked) currentDisplayChildren.value.forEach((c) => next.add(c.path));
  selected.value = next;
}
function deleteOne(path: string) {
  pendingDelete.value = [path];
  showDeleteModal.value = true;
}
function confirmDelete() {
  if (!selected.value.size) return;
  pendingDelete.value = Array.from(selected.value);
  showDeleteModal.value = true;
}
const pendingDeleteSize = computed(() => {
  let s = 0;
  for (const p of pendingDelete.value) {
    const n = tree.value[p];
    if (n) s += n.size;
    else {
      const f = currentFiles.value.find((x) => x.path === p);
      if (f) s += f.size;
    }
  }
  return s;
});
async function doDelete() {
  const paths = pendingDelete.value;
  if (!paths.length) return;
  deleting.value = true;
  try {
    const resp = await apiClient.post(`${API_BASE}/api/file-browser/delete`, { paths });
    if (resp.data.success) {
      applyDeleteLocal(paths);
      GlassMessage.success(`已删除 ${paths.length} 项`);
    } else {
      GlassMessage.error("删除失败");
    }
  } catch (e: any) {
    GlassMessage.error("删除请求失败：" + (e?.message || e));
  } finally {
    deleting.value = false;
    showDeleteModal.value = false;
    selected.value = new Set();
  }
}
// 删除后在本地增量更新树（避免重新扫描）
function applyDeleteLocal(paths: string[]) {
  for (const path of paths) {
    const node = tree.value[path];
    if (node) {
      // 从祖先累加值中减去
      let p = node.parent;
      while (p && tree.value[p]) {
        tree.value[p].size -= node.size;
        p = tree.value[p].parent || "";
      }
      // 从父节点 children 移除
      if (node.parent && tree.value[node.parent]) {
        tree.value[node.parent].children = tree.value[node.parent].children.filter((c) => c.path !== path);
      }
      removeSubtree(path);
    } else {
      // 文件：仅从当前文件列表移除
      currentFiles.value = currentFiles.value.filter((f) => f.path !== path);
    }
  }
}
function removeSubtree(path: string) {
  const node = tree.value[path];
  if (!node) return;
  for (const c of node.children) removeSubtree(c.path);
  delete tree.value[path];
  delete nodes.value[path];
}

function openFile(path: string) {
  apiClient.get(`${API_BASE}/api/file-browser/open`, { params: { path } });
}

// ---------- treemap 算法（squarified） ----------
interface Rect { x: number; y: number; w: number; h: number }
function squarify(
  items: { item: DisplayItem; value: number }[],
  rect: Rect
): { item: DisplayItem; x: number; y: number; w: number; h: number }[] {
  const result: { item: DisplayItem; x: number; y: number; w: number; h: number }[] = [];
  let { x, y, w, h } = rect;
  const total = items.reduce((s, it) => s + it.value, 0) || 1;

  const worst = (row: { value: number }[], length: number): number => {
    if (!row.length) return Infinity;
    let sum = 0;
    let max = -Infinity;
    let min = Infinity;
    for (const r of row) {
      sum += r.value;
      if (r.value > max) max = r.value;
      if (r.value < min) min = r.value;
    }
    const s2 = sum * sum;
    const l2 = length * length;
    return Math.max((l2 * max) / s2, s2 / (l2 * min));
  };

  const layoutRow = (row: { item: DisplayItem; value: number }[]) => {
    const sum = row.reduce((s, r) => s + r.value, 0);
    if (w >= h) {
      const rw = (sum / total) * w;
      let yy = y;
      for (const r of row) {
        const rh = (r.value / sum) * h;
        result.push({ item: r.item, x, y: yy, w: rw, h: rh });
        yy += rh;
      }
      x += rw;
      w -= rw;
    } else {
      const rh = (sum / total) * h;
      let xx = x;
      for (const r of row) {
        const rwi = (r.value / sum) * w;
        result.push({ item: r.item, x: xx, y, w: rwi, h: rh });
        xx += rwi;
      }
      y += rh;
      h -= rh;
    }
  };

  let row: { item: DisplayItem; value: number }[] = [];
  let i = 0;
  while (i < items.length) {
    const item = items[i];
    const length = Math.min(w, h);
    const newRow = row.concat(item);
    if (row.length === 0 || worst(row, length) >= worst(newRow, length)) {
      row = newRow;
      i++;
    } else {
      layoutRow(row);
      row = [];
    }
  }
  if (row.length) layoutRow(row);
  return result;
}

// 树图容器尺寸测量
function measureContainer() {
  if (treemapRef.value) {
    containerSize.w = treemapRef.value.clientWidth;
    containerSize.h = treemapRef.value.clientHeight;
  }
}

watch(currentPath, () => measureContainer());

onMounted(() => {
  loadDrives();
  nextTick(() => {
    measureContainer();
    if (treemapRef.value && "ResizeObserver" in window) {
      ro = new ResizeObserver(() => measureContainer());
      ro.observe(treemapRef.value);
    }
  });
});
onUnmounted(() => {
  es?.close();
  ro?.disconnect();
});
</script>

<style scoped>
.du-wrap { padding: 4px 2px; }

/* 工具栏 */
.du-toolbar {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 12px;
  margin-bottom: 12px;
}
.path-row { display: flex; gap: 8px; align-items: center; }
.path-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: rgba(120, 120, 128, 0.08);
  border-radius: 10px;
  padding: 9px 12px;
  font-size: 13px;
  color: #1d1d1f;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}
.path-input:focus { box-shadow: 0 0 0 2px rgba(0, 122, 255, 0.2); }

.drive-row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.drive-chip {
  display: flex;
  align-items: center;
  gap: 8px;
  border: none;
  background: rgba(120, 120, 128, 0.08);
  border-radius: 10px;
  padding: 6px 10px;
  cursor: pointer;
  font-size: 12px;
  color: #555;
  transition: all 0.18s;
}
.drive-chip:hover { background: rgba(0, 122, 255, 0.12); color: #007aff; }
.drive-chip.active { background: rgba(0, 122, 255, 0.16); color: #007aff; font-weight: 600; }
.dc-letter { font-weight: 700; font-family: ui-monospace, monospace; }
.dc-bar { width: 60px; height: 6px; border-radius: 999px; background: rgba(0, 0, 0, 0.1); overflow: hidden; }
.dc-fill { display: block; height: 100%; background: linear-gradient(90deg, #34c759, #ff9f0a, #ff375f); }
.dc-info { color: #888; font-size: 11px; }

.progress-row { display: flex; align-items: center; gap: 10px; margin-top: 10px; }
.prog-bar { flex: 1; height: 6px; border-radius: 999px; background: rgba(0, 0, 0, 0.08); overflow: hidden; }
.prog-fill { display: block; height: 100%; background: linear-gradient(90deg, #4da3ff, #007aff); transition: width 0.25s; }
.prog-text { font-size: 12px; color: #888; white-space: nowrap; max-width: 45%; overflow: hidden; text-overflow: ellipsis; }

/* 按钮 */
.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 9px 16px;
  border: none;
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.6);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  color: #555;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  white-space: nowrap;
}
.tool-btn.primary { background: linear-gradient(135deg, #4da3ff, #007aff); color: #fff; box-shadow: 0 2px 8px rgba(0, 122, 255, 0.25); }
.tool-btn.sm { padding: 5px 10px; font-size: 12px; border-radius: 10px; }
.tool-btn.danger { background: rgba(255, 59, 48, 0.12); color: #ff3b30; }
.tool-btn:disabled { opacity: 0.55; cursor: not-allowed; }
.tool-btn:active:not(:disabled) { transform: scale(0.96); }

/* 空状态 */
.du-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 60px 0;
  color: #bbb;
  gap: 6px;
}
.du-empty .empty-icon { color: rgba(60, 60, 67, 0.18); }
.du-empty p { color: #999; font-size: 14px; }
.du-empty .empty-tip { font-size: 12px; color: #ccc; }

/* 结果区 */
.du-result { display: flex; flex-direction: column; gap: 12px; }
.breadcrumb {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  font-size: 12.5px;
  color: #666;
  padding: 2px 4px;
}
.nav-btn {
  border: none;
  background: rgba(120, 120, 128, 0.1);
  color: #555;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 9px;
  cursor: pointer;
  transition: all 0.18s;
  white-space: nowrap;
}
.nav-btn:hover:not(:disabled) { background: rgba(0, 122, 255, 0.12); color: #007aff; }
.nav-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.crumb { cursor: pointer; color: #007aff; }
.crumb:hover { text-decoration: underline; }
.crumb.current { color: #1d1d1f; font-weight: 600; cursor: default; text-decoration: none; }
.crumb.root { color: #555; }
.sep { color: #bbb; }
.root-size { margin-left: auto; color: #999; }

.panel {
  background: rgba(255, 255, 255, 0.5);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 16px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 12px;
}
.panel-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 13px;
  font-weight: 600;
  color: #1d1d1f;
  margin-bottom: 10px;
}
.pt-hint { font-weight: 400; font-size: 11px; color: #aaa; }
.pt-actions { display: flex; align-items: center; gap: 10px; font-weight: 400; }
.sel-all { display: flex; align-items: center; gap: 4px; font-size: 12px; color: #666; cursor: pointer; }

/* treemap */
.treemap {
  position: relative;
  width: 100%;
  height: 320px;
  border-radius: 10px;
  overflow: hidden;
  background: rgba(0, 0, 0, 0.03);
}
.tm-block {
  position: absolute;
  border-radius: 4px;
  overflow: hidden;
  cursor: pointer;
  padding: 4px 6px;
  box-sizing: border-box;
  color: #fff;
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  transition: filter 0.15s, transform 0.05s;
}
.tm-block:hover { filter: brightness(1.08); }
.tm-label { font-size: 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35); }
.tm-size { font-size: 11px; opacity: 0.92; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.35); }
.tm-empty { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; color: #bbb; font-size: 13px; }

/* 条形列表 */
.bar-list { display: flex; flex-direction: column; gap: 2px; }
.bar-row { border-radius: 10px; transition: background 0.15s; }
.bar-row:hover { background: rgba(0, 122, 255, 0.05); }
.bar-row.selected { background: rgba(255, 59, 48, 0.08); }
.row-check { margin: 0 8px 0 4px; align-self: center; }
.row-main {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 6px;
  cursor: pointer;
}
.row-name { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; }
.row-ico { color: #ffb340; flex-shrink: 0; }
.row-name .rn-text { font-size: 13px; color: #1d1d1f; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.row-bar { width: 28%; min-width: 80px; height: 8px; border-radius: 999px; background: rgba(0, 0, 0, 0.08); overflow: hidden; flex-shrink: 0; }
.row-fill { display: block; height: 100%; border-radius: 999px; transition: width 0.3s; }
.row-size { width: 84px; text-align: right; font-size: 12.5px; color: #444; flex-shrink: 0; font-family: ui-monospace, monospace; }
.row-pct { width: 56px; text-align: right; font-size: 12.5px; color: #007aff; font-weight: 600; flex-shrink: 0; }
.row-ops { display: flex; gap: 6px; flex-shrink: 0; }
.mini-btn {
  border: none;
  background: rgba(120, 120, 128, 0.1);
  color: #555;
  font-size: 12px;
  padding: 5px 10px;
  border-radius: 9px;
  cursor: pointer;
  transition: all 0.18s;
}
.mini-btn:hover { background: rgba(0, 122, 255, 0.12); color: #007aff; }
.mini-btn.del:hover { background: rgba(255, 59, 48, 0.12); color: #ff3b30; }
.bar-empty { padding: 24px; text-align: center; color: #bbb; font-size: 13px; }

/* 删除确认 */
.del-confirm { font-size: 13px; color: #333; }
.del-confirm p { margin: 0 0 8px; }
.del-list { max-height: 180px; overflow: auto; margin: 0 0 8px; padding-left: 18px; font-size: 12px; color: #555; }
.del-list li { margin-bottom: 2px; word-break: break-all; }
.del-warn { color: #ff3b30; font-size: 12px; }
</style>
