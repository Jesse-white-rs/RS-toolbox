<template>
  <TwoPage title="文件批量重命名">
    <div class="explorer-wrap">
      <!-- 地址栏 -->
      <div class="addr-bar">
        <button class="nav-btn" @click="goUp" :disabled="!currentPath" title="返回上级">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M15 18l-6-6 6-6"/>
          </svg>
        </button>
        <button class="nav-btn" @click="goHome" title="回到磁盘列表">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
            <polyline points="9 22 9 12 15 12 15 22"/>
          </svg>
        </button>
        <div class="addr-input-wrap">
          <input
            v-model="inputPath"
            class="addr-input"
            placeholder="输入路径后回车..."
            @keydown.enter="navigateTo(inputPath)"
            spellcheck="false"
          />
        </div>
        <button class="nav-btn go-btn" @click="navigateTo(inputPath)" title="前往">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M5 12h14"/>
            <path d="M12 5l7 7-7 7"/>
          </svg>
        </button>
      </div>

      <!-- 面包屑 -->
      <div class="breadcrumb" v-if="currentPath">
        <span class="crumb" @click="navigateTo(d.mount)" v-for="d in pathParts" :key="d.mount">
          {{ d.label }}
        </span>
      </div>

      <!-- 主体 -->
      <div class="explorer-body">
        <!-- 左侧磁盘列表 -->
        <div class="drive-panel">
          <div class="panel-title">磁盘</div>
          <div
            v-for="d in drives"
            :key="d.mount"
            class="drive-item"
            :class="{ active: currentPath === d.mount }"
            @click="navigateTo(d.mount)"
          >
            <div class="drive-icon">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                <line x1="22" y1="12" x2="2" y2="12"/>
                <path d="M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z"/>
                <line x1="6" y1="16" x2="6.01" y2="16"/>
                <line x1="10" y1="16" x2="10.01" y2="16"/>
              </svg>
            </div>
            <div class="drive-info">
              <span class="drive-letter">{{ d.mount }}</span>
              <div class="drive-bar">
                <div class="drive-bar-fill" :style="{ width: d.percent + '%' }"></div>
              </div>
              <span class="drive-size">{{ d.used }}G / {{ d.total }}G</span>
            </div>
          </div>
          <div v-if="!drives.length" class="drive-empty">加载中...</div>
        </div>

        <!-- 右侧文件列表 -->
        <div class="file-panel">
          <!-- 加载中 -->
          <div v-if="loading" class="file-loading">
            <div class="spinner"></div>
            <span>加载中...</span>
          </div>

          <!-- 空状态 -->
          <div v-else-if="!files.length" class="file-empty">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="rgba(60,60,67,0.12)" stroke-width="1.3">
              <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/>
            </svg>
            <span>此文件夹为空</span>
          </div>

          <!-- 文件网格 -->
          <div v-else class="file-grid" ref="fileGridRef">
            <div
              v-for="f in files"
              :key="f.path"
              class="file-item"
              :class="{ selected: selectedFiles.has(f.path), 'is-image': f.isImage }"
              :data-path="f.path"
              @click="toggleSelect(f)"
              @dblclick="f.isDir ? navigateTo(f.path) : openFile(f)"
            >
              <!-- 图片缩略图 -->
              <div v-if="f.isImage" class="file-thumb">
                <img v-if="thumbnails[f.path]" :src="thumbnails[f.path]" :alt="f.name" />
                <div v-else class="thumb-loading">
                  <div class="thumb-spinner"></div>
                </div>
              </div>
              <!-- 文件夹/文件图标 -->
              <div v-if="!f.isImage" class="file-icon" :class="{ 'dir-icon': f.isDir }">
                <svg v-if="f.isDir" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"/>
                </svg>
                <svg v-else width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M13 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V9z"/>
                  <polyline points="13 2 13 9 20 9"/>
                </svg>
              </div>
              <div class="file-name" :title="f.name">{{ f.name }}</div>
              <div class="file-meta" v-if="!f.isDir">{{ formatSize(f.size) }}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- 底部工具栏 -->
      <div class="bottom-bar">
        <div class="bottom-left">
          <button class="tool-btn select-all-btn" @click="selectAll" v-if="files.length">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <polyline points="9 11 12 14 22 4"/>
              <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11"/>
            </svg>
            {{ selectedFiles.size === files.length && files.length > 0 ? '取消全选' : '全选' }}
          </button>
          <span class="sel-count" v-if="selectedFiles.size > 0">已选 {{ selectedFiles.size }} 项</span>
        </div>
        <div class="bottom-actions" v-if="selectedFiles.size > 0">
          <button class="tool-btn" @click="openPreview" :disabled="!hasImageSelected">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
              <circle cx="8.5" cy="8.5" r="1.5"/>
              <polyline points="21 15 16 10 5 21"/>
            </svg>
            预览
          </button>
          <button class="tool-btn" @click="showRenameModal = true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M17 3a2.828 2.828 0 114 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>
            </svg>
            重命名
          </button>
          <button class="tool-btn delete-btn" @click="showDeleteModal = true">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/>
              <line x1="10" y1="11" x2="10" y2="17"/>
              <line x1="14" y1="11" x2="14" y2="17"/>
            </svg>
            删除
          </button>
          <button class="tool-btn deselect-btn" @click="selectedFiles.clear()">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
            取消
          </button>
        </div>
      </div>
    </div>

    <!-- 图片预览弹窗 -->
    <Modal
      v-model:visible="previewVisible"
      title="图片预览"
      :showFooter="false"
      customClass="preview-modal"
    >
      <div class="preview-body">
        <div v-if="previewLoading" class="preview-loading">
          <div class="spinner"></div>
          <span>加载中...</span>
        </div>
        <template v-else>
          <button class="preview-nav prev" @click="prevImage" v-if="previewImages.length > 1">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M15 18l-6-6 6-6"/></svg>
          </button>
          <img :src="previewImages[previewIndex]" class="preview-img" />
          <button class="preview-nav next" @click="nextImage" v-if="previewImages.length > 1">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>
          </button>
          <div class="preview-counter" v-if="previewImages.length > 1">{{ previewIndex + 1 }} / {{ previewImages.length }}</div>
        </template>
      </div>
    </Modal>

    <!-- 批量重命名弹窗 -->
    <Modal
      v-model:visible="showRenameModal"
      title="文件批量重命名"
      :showFooter="true"
      confirmText="执行重命名"
      cancelText="取消"
      @confirm="doRename"
      @cancel="showRenameModal = false"
      :loading="renaming"
    >
      <div class="rename-form">
        <div class="rename-mode-row">
          <label class="rename-label">命名模式</label>
          <div class="rename-modes">
            <button :class="['mode-btn', { active: renameMode === 'prefix' }]" @click="renameMode = 'prefix'">前缀</button>
            <button :class="['mode-btn', { active: renameMode === 'suffix' }]" @click="renameMode = 'suffix'">后缀</button>
            <button :class="['mode-btn', { active: renameMode === 'replace' }]" @click="renameMode = 'replace'">查找替换</button>
            <button :class="['mode-btn', { active: renameMode === 'sequence' }]" @click="renameMode = 'sequence'">序号</button>
            <button :class="['mode-btn', { active: renameMode === 'case' }]" @click="renameMode = 'case'">大小写</button>
            <button :class="['mode-btn', { active: renameMode === 'delete' }]" @click="renameMode = 'delete'">删除字符</button>
            <button :class="['mode-btn', { active: renameMode === 'insert' }]" @click="renameMode = 'insert'">插入文本</button>
          </div>
        </div>

        <div class="rename-inputs">
          <!-- 前缀 -->
          <div v-if="renameMode === 'prefix'" class="rename-field">
            <label>前缀内容</label>
            <input v-model="renameText" class="rename-input" placeholder="要添加的前缀..." />
          </div>

          <!-- 后缀 -->
          <div v-if="renameMode === 'suffix'" class="rename-field">
            <label>后缀内容</label>
            <input v-model="renameText" class="rename-input" placeholder="要添加的后缀（扩展名前）..." />
          </div>

          <!-- 查找替换 -->
          <div v-if="renameMode === 'replace'">
            <div class="rename-fields-row">
              <div class="rename-field">
                <label>查找</label>
                <input v-model="renameFind" class="rename-input" placeholder="要替换的文本" />
              </div>
              <div class="rename-field">
                <label>替换为</label>
                <input v-model="renameReplace" class="rename-input" placeholder="替换后的文本" />
              </div>
            </div>
            <div class="rename-checkbox-row">
              <label class="rename-checkbox">
                <input type="checkbox" v-model="renameRegex" />
                <span>使用正则表达式</span>
              </label>
            </div>
          </div>

          <!-- 序号命名 -->
          <div v-if="renameMode === 'sequence'">
            <div class="rename-field">
              <label>名称模板（用 # 表示序号位置，留空则纯序号）</label>
              <input v-model="renameText" class="rename-input" placeholder="如：图片_#" />
            </div>
            <div class="rename-fields-row">
              <div class="rename-field">
                <label>起始号</label>
                <input v-model.number="renameStart" class="rename-input" type="number" min="0" />
              </div>
              <div class="rename-field">
                <label>步长</label>
                <input v-model.number="renameStep" class="rename-input" type="number" min="1" />
              </div>
            </div>
            <div class="rename-hint">序号位数自动根据数量决定，如 1~9 显示为 1,2...9；1~100 显示为 001,002...100</div>
          </div>

          <!-- 大小写 -->
          <div v-if="renameMode === 'case'">
            <label class="rename-label">转换方式</label>
            <div class="rename-modes">
              <button :class="['mode-btn', { active: renameCase === 'upper' }]" @click="renameCase = 'upper'">全大写 ABC</button>
              <button :class="['mode-btn', { active: renameCase === 'lower' }]" @click="renameCase = 'lower'">全小写 abc</button>
              <button :class="['mode-btn', { active: renameCase === 'capitalize' }]" @click="renameCase = 'capitalize'">首字母大写 Abc</button>
              <button :class="['mode-btn', { active: renameCase === 'invert' }]" @click="renameCase = 'invert'">反转大小写 aBc</button>
            </div>
          </div>

          <!-- 删除字符 -->
          <div v-if="renameMode === 'delete'">
            <div class="rename-fields-row">
              <div class="rename-field">
                <label>起始位置（从 0 开始）</label>
                <input v-model.number="renameDeleteStart" class="rename-input" type="number" min="0" />
              </div>
              <div class="rename-field">
                <label>结束位置（负数表示从末尾倒数）</label>
                <input v-model.number="renameDeleteEnd" class="rename-input" type="number" />
              </div>
            </div>
            <div class="rename-hint">如：删除前3个字符 → 起始 0，结束 3；删除后2个字符 → 起始 -2，结束 0</div>
          </div>

          <!-- 插入文本 -->
          <div v-if="renameMode === 'insert'">
            <div class="rename-fields-row">
              <div class="rename-field">
                <label>插入内容</label>
                <input v-model="renameText" class="rename-input" placeholder="要插入的文本" />
              </div>
              <div class="rename-field small">
                <label>插入位置</label>
                <input v-model.number="renameInsertPos" class="rename-input" type="number" min="0" />
              </div>
            </div>
            <div class="rename-hint">从第几个字符后插入（从 0 开始计数）</div>
          </div>
        </div>

        <!-- 预览 -->
        <div class="rename-preview" v-if="renamePreviewList.length">
          <div class="preview-title">重命名预览（{{ renamePreviewList.length }} 项）</div>
          <div class="preview-list">
            <div v-for="(r, i) in renamePreviewList" :key="i" class="preview-item">
              <span class="old-name">{{ r.old }}</span>
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#999" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"/><path d="M12 5l7 7-7 7"/></svg>
              <span class="new-name" :class="{ conflict: r.conflict }">{{ r.newName }}</span>
            </div>
          </div>
        </div>
      </div>
    </Modal>

    <!-- 删除确认弹窗 -->
    <Modal
      v-model:visible="showDeleteModal"
      title="确认删除"
      :showFooter="true"
      confirmText="删除"
      cancelText="取消"
      @confirm="doDelete"
      @cancel="showDeleteModal = false"
      :loading="deleting"
    >
      <div class="delete-confirm-content">
        <p>确定要删除选中的 <strong>{{ selectedFiles.size }}</strong> 个项目吗？</p>
        <p class="delete-warning">此操作不可撤销</p>
      </div>
    </Modal>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, reactive, onMounted, onUnmounted, nextTick } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";
import Modal from "../../../../components/Modal/index.vue";
import apiClient from "../../../../api/index";

const API_BASE = "http://127.0.0.1:1494";

// ==================== 状态 ====================
interface Drive {
  mount: string;
  fstype: string;
  total: number;
  used: number;
  free: number;
  percent: number;
}

interface FileItem {
  name: string;
  path: string;
  isDir: boolean;
  size: number;
  modified: number;
  ext: string;
  isImage: boolean;
}

const drives = ref<Drive[]>([]);
const files = ref<FileItem[]>([]);
const currentPath = ref("");
const inputPath = ref("");
const loading = ref(false);
const selectedFiles = reactive(new Set<string>());
const thumbnails = ref<Record<string, string>>({});
const fileGridRef = ref<HTMLElement | null>(null);
let thumbnailObserver: IntersectionObserver | null = null;

// 预览
const previewVisible = ref(false);
const previewImages = ref<string[]>([]);
const previewIndex = ref(0);
const previewLoading = ref(false);

// 重命名
const showRenameModal = ref(false);
type RenameMode = "prefix" | "suffix" | "replace" | "sequence" | "case" | "delete" | "insert";
const renameMode = ref<RenameMode>("prefix");
const renameText = ref("");
const renameFind = ref("");
const renameReplace = ref("");
const renameStart = ref(1);
const renameStep = ref(1);
const renameCase = ref<"upper" | "lower" | "capitalize" | "invert">("upper");
const renameDeleteStart = ref(0);
const renameDeleteEnd = ref(0);
const renameInsertPos = ref(0);
const renameRegex = ref(false);
const renaming = ref(false);

// 删除
const showDeleteModal = ref(false);
const deleting = ref(false);

// ==================== 计算属性 ====================
const hasImageSelected = computed(() => {
  for (const p of selectedFiles) {
    const f = files.value.find((x) => x.path === p);
    if (f?.isImage) return true;
  }
  return false;
});

const pathParts = computed(() => {
  if (!currentPath.value) return [];
  const parts = currentPath.value.replace(/\\/g, "/").split("/").filter(Boolean);
  const result: { mount: string; label: string }[] = [];
  let acc = "";
  for (let i = 0; i < parts.length; i++) {
    acc += (i === 0 ? "" : "/") + parts[i];
    result.push({ mount: acc, label: parts[i] + (i === 0 && acc.endsWith(":") ? "\\" : "") });
  }
  return result;
});

const renamePreviewList = computed(() => {
  const selected = files.value.filter((f) => selectedFiles.has(f.path));
  if (!selected.length) return [];

  const maxNum = renameStart.value + (selected.length - 1) * renameStep.value;
  const numDigits = String(maxNum).length;

  return selected.map((f) => {
    const ext = f.isDir ? "" : "." + f.name.split(".").pop();
    const base = f.isDir ? f.name : f.name.slice(0, f.name.length - ext.length);
    let newName = base;
    const idx = selected.indexOf(f);
    const num = renameStart.value + idx * renameStep.value;

    if (renameMode.value === "prefix") {
      newName = (renameText.value || "") + base;
    } else if (renameMode.value === "suffix") {
      newName = base + (renameText.value || "");
    } else if (renameMode.value === "replace") {
      if (renameRegex.value && renameFind.value) {
        try {
          const re = new RegExp(renameFind.value, "g");
          newName = base.replace(re, renameReplace.value || "");
        } catch {
          newName = base;
        }
      } else {
        newName = base.replaceAll(renameFind.value || "", renameReplace.value || "");
      }
    } else if (renameMode.value === "sequence") {
      const numStr = String(num).padStart(numDigits, "0");
      newName = renameText.value ? renameText.value.replace(/#/g, numStr) : numStr;
    } else if (renameMode.value === "case") {
      if (renameCase.value === "upper") newName = base.toUpperCase();
      else if (renameCase.value === "lower") newName = base.toLowerCase();
      else if (renameCase.value === "capitalize") newName = base.replace(/\b\w/g, (c) => c.toUpperCase());
      else if (renameCase.value === "invert") newName = base.split("").map((c) => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join("");
    } else if (renameMode.value === "delete") {
      const start = Math.max(0, renameDeleteStart.value);
      const end = renameDeleteEnd.value > 0 ? renameDeleteEnd.value : base.length + renameDeleteEnd.value;
      newName = base.slice(0, start) + base.slice(end);
    } else if (renameMode.value === "insert") {
      const pos = Math.min(renameInsertPos.value, base.length);
      newName = base.slice(0, pos) + (renameText.value || "") + base.slice(pos);
    }

    return {
      old: f.name,
      newName: newName + ext,
      conflict: false,
    };
  });
});

// ==================== 方法 ====================
async function loadDrives() {
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/drives`);
    if (resp.data.success) drives.value = resp.data.data;
  } catch (e) {
    console.error("加载磁盘失败:", e);
  }
}

async function navigateTo(path: string) {
  if (!path) return;
  loading.value = true;
  selectedFiles.clear();
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/list`, {
      params: { path },
    });
    if (resp.data.success) {
      files.value = resp.data.data;
      currentPath.value = resp.data.path || path;
      inputPath.value = currentPath.value;
      setupThumbnailObserver();
    } else {
      files.value = [];
    }
  } catch (e) {
    console.error("加载目录失败:", e);
    files.value = [];
  } finally {
    loading.value = false;
  }
}

function goUp() {
  if (!currentPath.value) return;
  const parent = currentPath.value.replace(/[\\\/][^\\\/]+$/, "");
  if (parent && parent !== currentPath.value) {
    navigateTo(parent);
  } else {
    goHome();
  }
}

function goHome() {
  currentPath.value = "";
  inputPath.value = "";
  files.value = [];
  selectedFiles.clear();
  loadDrives();
}

function toggleSelect(f: FileItem) {
  if (selectedFiles.has(f.path)) {
    selectedFiles.delete(f.path);
  } else {
    selectedFiles.add(f.path);
  }
}

function selectAll() {
  if (selectedFiles.size === files.value.length) {
    selectedFiles.clear();
  } else {
    files.value.forEach((f) => selectedFiles.add(f.path));
  }
}

async function doDelete() {
  const paths = Array.from(selectedFiles);
  if (!paths.length) return;

  deleting.value = true;
  try {
    const resp = await apiClient.post(`${API_BASE}/api/file-browser/delete`, { paths });
    if (resp.data.success) {
      showDeleteModal.value = false;
      selectedFiles.clear();
      await navigateTo(currentPath.value);
    }
  } catch (e) {
    console.error("删除失败:", e);
  } finally {
    deleting.value = false;
  }
}

async function loadThumbnail(path: string) {
  if (thumbnails.value[path]) return;
  try {
    const resp = await apiClient.get(`${API_BASE}/api/file-browser/thumbnail`, {
      params: { path },
    });
    if (resp.data.success) {
      thumbnails.value[path] = resp.data.data;
    }
  } catch {
    // skip
  }
}

function setupThumbnailObserver() {
  thumbnailObserver?.disconnect();
  thumbnailObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          const el = entry.target as HTMLElement;
          const path = el.dataset.path;
          if (path) loadThumbnail(path);
          thumbnailObserver?.unobserve(el);
        }
      }
    },
    { root: null, rootMargin: "200px", threshold: 0 }
  );
  nextTick(() => {
    if (!fileGridRef.value) return;
    const items = fileGridRef.value.querySelectorAll<HTMLElement>(".file-item.is-image");
    items.forEach((el) => thumbnailObserver?.observe(el));
  });
}

function openFile(f: FileItem) {
  apiClient.get(`${API_BASE}/api/file-browser/open`, { params: { path: f.path } });
}

// 预览
async function openPreview() {
  const images = files.value
    .filter((f) => selectedFiles.has(f.path) && f.isImage)
    .map((f) => f.path);

  if (!images.length) return;

  previewVisible.value = true;
  previewLoading.value = true;
  try {
    const results = await Promise.all(
      images.map(async (p) => {
        const resp = await apiClient.get(`${API_BASE}/api/file-browser/preview`, {
          params: { path: p },
        });
        return resp.data.data as string;
      })
    );
    previewImages.value = results;
    previewIndex.value = 0;
  } catch (e) {
    console.error("加载预览图片失败:", e);
  } finally {
    previewLoading.value = false;
  }
}

function prevImage() {
  previewIndex.value = (previewIndex.value - 1 + previewImages.value.length) % previewImages.value.length;
}

function nextImage() {
  previewIndex.value = (previewIndex.value + 1) % previewImages.value.length;
}

// 批量重命名
async function doRename() {
  const selected = files.value.filter((f) => selectedFiles.has(f.path));
  if (!selected.length) return;

  const maxNum = renameStart.value + (selected.length - 1) * renameStep.value;
  const numDigits = String(maxNum).length;

  const renames = selected.map((f) => {
    const ext = f.isDir ? "" : "." + f.name.split(".").pop();
    const base = f.isDir ? f.name : f.name.slice(0, f.name.length - ext.length);
    let newName = base;
    const idx = selected.indexOf(f);
    const num = renameStart.value + idx * renameStep.value;

    if (renameMode.value === "prefix") {
      newName = (renameText.value || "") + base;
    } else if (renameMode.value === "suffix") {
      newName = base + (renameText.value || "");
    } else if (renameMode.value === "replace") {
      if (renameRegex.value && renameFind.value) {
        try {
          const re = new RegExp(renameFind.value, "g");
          newName = base.replace(re, renameReplace.value || "");
        } catch {
          newName = base;
        }
      } else {
        newName = base.replaceAll(renameFind.value || "", renameReplace.value || "");
      }
    } else if (renameMode.value === "sequence") {
      const numStr = String(num).padStart(numDigits, "0");
      newName = renameText.value ? renameText.value.replace(/#/g, numStr) : numStr;
    } else if (renameMode.value === "case") {
      if (renameCase.value === "upper") newName = base.toUpperCase();
      else if (renameCase.value === "lower") newName = base.toLowerCase();
      else if (renameCase.value === "capitalize") newName = base.replace(/\b\w/g, (c) => c.toUpperCase());
      else if (renameCase.value === "invert") newName = base.split("").map((c) => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join("");
    } else if (renameMode.value === "delete") {
      const start = Math.max(0, renameDeleteStart.value);
      const end = renameDeleteEnd.value > 0 ? renameDeleteEnd.value : base.length + renameDeleteEnd.value;
      newName = base.slice(0, start) + base.slice(end);
    } else if (renameMode.value === "insert") {
      const pos = Math.min(renameInsertPos.value, base.length);
      newName = base.slice(0, pos) + (renameText.value || "") + base.slice(pos);
    }

    return { oldPath: f.path, newName: newName + ext };
  });

  renaming.value = true;
  try {
    const resp = await apiClient.post(`${API_BASE}/api/file-browser/rename`, { renames });
    if (resp.data.success) {
      showRenameModal.value = false;
      selectedFiles.clear();
      renameText.value = "";
      renameFind.value = "";
      renameReplace.value = "";
      await navigateTo(currentPath.value);
    }
  } catch (e) {
    console.error("重命名失败:", e);
  } finally {
    renaming.value = false;
  }
}

function formatSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + " MB";
  return (bytes / (1024 * 1024 * 1024)).toFixed(1) + " GB";
}

// ==================== 初始化 ====================
onMounted(() => {
  loadDrives();
});

onUnmounted(() => {
  thumbnailObserver?.disconnect();
  thumbnailObserver = null;
});
</script>

<style scoped>
.explorer-wrap {
  display: flex;
  flex-direction: column;
  gap: 8px;
  height: calc(90vh - 80px);
}

/* 地址栏 */
.addr-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 14px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
}
.nav-btn {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  border: none;
  background: transparent;
  color: #666;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s;
  flex-shrink: 0;
}
.nav-btn:hover:not(:disabled) {
  background: rgba(0, 0, 0, 0.06);
  color: #333;
}
.nav-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}
.go-btn {
  background: rgba(0, 122, 255, 0.08);
  color: #007aff;
}
.go-btn:hover {
  background: rgba(0, 122, 255, 0.15) !important;
}
.addr-input-wrap {
  flex: 1;
}
.addr-input {
  width: 100%;
  border: none;
  outline: none;
  background: transparent;
  font-size: 13px;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  color: #1d1d1f;
  padding: 6px 8px;
}
.addr-input::placeholder {
  color: rgba(60, 60, 67, 0.25);
}

/* 面包屑 */
.breadcrumb {
  display: flex;
  align-items: center;
  gap: 2px;
  padding: 0 4px;
  font-size: 12px;
  color: #999;
  overflow-x: auto;
  white-space: nowrap;
}
.breadcrumb::-webkit-scrollbar { display: none; }
.crumb {
  cursor: pointer;
  padding: 2px 6px;
  border-radius: 6px;
  transition: all 0.15s;
}
.crumb:hover {
  background: rgba(0, 122, 255, 0.08);
  color: #007aff;
}
.crumb:not(:last-child)::after {
  content: " / ";
  color: #ccc;
  margin-left: 2px;
}

/* 主体 */
.explorer-body {
  flex: 1;
  display: flex;
  gap: 8px;
  min-height: 0;
}

/* 磁盘面板 */
.drive-panel {
  width: 180px;
  flex-shrink: 0;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 14px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(180, 180, 180, 0.35) transparent;
}
.drive-panel::-webkit-scrollbar { width: 8px; }
.drive-panel::-webkit-scrollbar-track { background: transparent; border-radius: 3px; }
.drive-panel::-webkit-scrollbar-thumb {
  background: rgba(180, 180, 180, 0.35);
  border-radius: 3px;
}
.drive-panel::-webkit-scrollbar-thumb:hover {
  background: rgba(150, 150, 150, 0.55);
}
.panel-title {
  font-size: 11px;
  font-weight: 650;
  color: rgba(60, 60, 67, 0.3);
  text-transform: uppercase;
  letter-spacing: 0.4px;
  padding: 0 4px 4px;
}
.drive-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.15s;
}
.drive-item:hover {
  background: rgba(0, 122, 255, 0.06);
}
.drive-item.active {
  background: rgba(0, 122, 255, 0.1);
  box-shadow: inset 0 1px 3px rgba(0, 122, 255, 0.1);
}
.drive-icon {
  color: #6c5ce7;
  flex-shrink: 0;
}
.drive-info {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}
.drive-letter {
  font-size: 13px;
  font-weight: 600;
  color: #1d1d1f;
}
.drive-bar {
  width: 100%;
  height: 4px;
  border-radius: 2px;
  background: rgba(118, 118, 128, 0.1);
  overflow: hidden;
}
.drive-bar-fill {
  height: 100%;
  border-radius: 2px;
  background: linear-gradient(90deg, #6c5ce7, #a29bfe);
  transition: width 0.3s;
}
.drive-size {
  font-size: 10px;
  color: #999;
}
.drive-empty {
  font-size: 12px;
  color: #bbb;
  text-align: center;
  padding: 20px 0;
}

/* 文件面板 */
.file-panel {
  flex: 1;
  min-width: 0;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 14px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
  padding: 10px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(180, 180, 180, 0.35) transparent;
}
.file-panel::-webkit-scrollbar { width: 10px; }
.file-panel::-webkit-scrollbar-track { background: transparent; border-radius: 3px; }
.file-panel::-webkit-scrollbar-thumb {
  background: rgba(180, 180, 180, 0.35);
  border-radius: 3px;
}
.file-panel::-webkit-scrollbar-thumb:hover {
  background: rgba(150, 150, 150, 0.55);
}

.file-loading,
.file-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: 100%;
  color: #bbb;
  font-size: 13px;
}
.spinner {
  width: 22px;
  height: 22px;
  border: 2.5px solid rgba(0, 122, 255, 0.15);
  border-top-color: #007aff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

.file-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(100px, 1fr));
  gap: 8px;
}
.file-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 12px 6px 10px;
  border-radius: 12px;
  cursor: pointer;
  transition: all 0.2s;
  border: 1.5px solid transparent;
}
.file-item:hover {
  background: rgba(0, 122, 255, 0.04);
}
.file-item.selected {
  background: rgba(0, 122, 255, 0.08);
  border-color: rgba(0, 122, 255, 0.25);
}
.file-icon {
  color: #8e8e93;
}
.dir-icon {
  color: #007aff;
}
.file-thumb {
  width: 48px;
  height: 48px;
  border-radius: 8px;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.03);
}
.file-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.thumb-loading {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(0, 0, 0, 0.03);
}
.thumb-spinner {
  width: 16px;
  height: 16px;
  border: 2px solid rgba(0, 122, 255, 0.15);
  border-top-color: #007aff;
  border-radius: 50%;
  animation: spin 0.7s linear infinite;
}
.file-name {
  font-size: 12px;
  color: #1d1d1f;
  text-align: center;
  width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  line-height: 1.3;
}
.file-meta {
  font-size: 10px;
  color: #bbb;
}

/* 图片预览 */
.preview-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
}
.preview-box {
  position: relative;
  max-width: 90vw;
  max-height: 90vh;
  display: flex;
  align-items: center;
  justify-content: center;
}
.preview-img {
  max-width: 85vw;
  max-height: 85vh;
  object-fit: contain;
  border-radius: 8px;
}
.preview-close {
  position: absolute;
  top: -36px;
  right: 0;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.15);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}
.preview-close:hover {
  background: rgba(255, 255, 255, 0.3);
  transform: scale(1.1);
}
.preview-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: none;
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}
.preview-nav:hover {
  background: rgba(255, 255, 255, 0.25);
}
.prev { left: -50px; }
.next { right: -50px; }
.preview-counter {
  position: absolute;
  bottom: -30px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 13px;
  color: rgba(255, 255, 255, 0.7);
}
.preview-enter-active { transition: all 0.25s ease; }
.preview-leave-active { transition: all 0.2s ease; }
.preview-enter-from, .preview-leave-to { opacity: 0; }
.preview-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: none;
  background: rgba(0, 0, 0, 0.06);
  color: #333;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
}
.preview-nav:hover {
  background: rgba(0, 0, 0, 0.12);
}
.prev { left: 10px; }
.next { right: 10px; }

/* 删除确认 */
.delete-confirm-content {
  padding: 10px 0;
}
.delete-confirm-content p {
  margin: 0 0 8px;
  font-size: 14px;
  color: #333;
}
.delete-warning {
  color: #ff3b30;
  font-size: 12px !important;
}

/* 底部工具栏 */
.bottom-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 14px;
  background: rgba(255, 255, 255, 0.65);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 14px;
  border: 0.5px solid rgba(255, 255, 255, 0.7);
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.05), inset 0 1px 0 rgba(255, 255, 255, 0.8);
}
.bottom-left {
  display: flex;
  align-items: center;
  gap: 10px;
}
.sel-count {
  font-size: 12px;
  color: #666;
  font-weight: 500;
}
.bottom-actions {
  display: flex;
  gap: 8px;
}
.tool-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border-radius: 10px;
  border: none;
  background: rgba(0, 122, 255, 0.08);
  color: #007aff;
  font-size: 12px;
  font-weight: 550;
  cursor: pointer;
  transition: all 0.15s;
}
.tool-btn:hover:not(:disabled) {
  background: rgba(0, 122, 255, 0.15);
}
.tool-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.tool-btn:active:not(:disabled) {
  transform: scale(0.95);
}
.deselect-btn {
  background: rgba(255, 59, 48, 0.06);
  color: #ff3b30;
}
.deselect-btn:hover {
  background: rgba(255, 59, 48, 0.12) !important;
}
.delete-btn {
  background: rgba(255, 59, 48, 0.06);
  color: #ff3b30;
}
.delete-btn:hover {
  background: rgba(255, 59, 48, 0.12) !important;
}
.select-all-btn {
  background: rgba(52, 199, 89, 0.06);
  color: #34c759;
}
.select-all-btn:hover {
  background: rgba(52, 199, 89, 0.12) !important;
}

/* 重命名弹窗 */
.rename-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 4px 0;
}
.rename-label {
  font-size: 12px;
  font-weight: 600;
  color: #888;
  margin-bottom: 6px;
  display: block;
}
.rename-modes {
  display: flex;
  gap: 6px;
  flex-wrap: nowrap;
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: 2px;
}
.rename-modes::-webkit-scrollbar { display: none; }
.mode-btn {
  padding: 6px 12px;
  border-radius: 8px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: rgba(255, 255, 255, 0.7);
  font-size: 12px;
  color: #666;
  cursor: pointer;
  transition: all 0.15s;
  white-space: nowrap;
  flex-shrink: 0;
}
.mode-btn:hover {
  border-color: rgba(0, 122, 255, 0.2);
}
.mode-btn.active {
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
  border-color: rgba(0, 122, 255, 0.3);
}
.rename-inputs {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.rename-fields-row {
  display: flex;
  gap: 10px;
}
.rename-field {
  flex: 1;
}
.rename-field.small {
  flex: 0 0 80px;
}
.rename-field label {
  display: block;
  font-size: 11px;
  color: #999;
  margin-bottom: 4px;
}
.rename-input {
  width: 100%;
  padding: 8px 12px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 8px;
  font-size: 13px;
  outline: none;
  background: rgba(255, 255, 255, 0.7);
  box-sizing: border-box;
  transition: all 0.15s;
}
.rename-input:focus {
  border-color: rgba(0, 122, 255, 0.3);
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.08);
}
.rename-checkbox-row {
  margin-top: 8px;
}
.rename-checkbox {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #666;
  cursor: pointer;
}
.rename-checkbox input[type="checkbox"] {
  width: 14px;
  height: 14px;
  accent-color: #007aff;
}
.rename-hint {
  font-size: 11px;
  color: #999;
  margin-top: 6px;
  line-height: 1.5;
}
.rename-preview {
  background: rgba(0, 0, 0, 0.02);
  border-radius: 10px;
  padding: 10px;
}
.preview-title {
  font-size: 11px;
  font-weight: 600;
  color: #999;
  margin-bottom: 8px;
}
.preview-list {
  max-height: 200px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
  scrollbar-width: thin;
  scrollbar-color: rgba(180, 180, 180, 0.35) transparent;
}
.preview-list::-webkit-scrollbar { width: 6px; }
.preview-list::-webkit-scrollbar-track { background: transparent; border-radius: 3px; }
.preview-list::-webkit-scrollbar-thumb {
  background: rgba(180, 180, 180, 0.35);
  border-radius: 3px;
}
.preview-list::-webkit-scrollbar-thumb:hover {
  background: rgba(150, 150, 150, 0.55);
}
.preview-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  padding: 4px 6px;
  border-radius: 6px;
}
.old-name {
  color: #666;
  text-decoration: line-through;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}
.new-name {
  color: #007aff;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}
.new-name.conflict {
  color: #ff3b30;
}
</style>

<style>
.preview-modal {
  max-width: 90vw;
  max-height: 90vh;
}
.preview-modal .modal-content {
  max-height: 75vh;
  min-width: auto;
  padding: 0;
}
.preview-body {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}
.preview-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  color: #888;
  font-size: 13px;
  min-height: 200px;
}
.preview-img {
  max-width: 80vw;
  max-height: 70vh;
  object-fit: contain;
  border-radius: 8px;
  display: block;
}
.preview-nav {
  position: absolute;
  top: 50%;
  transform: translateY(-50%);
  width: 36px;
  height: 36px;
  border-radius: 50%;
  border: none;
  background: rgba(0, 0, 0, 0.06);
  color: #333;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s;
  z-index: 1;
}
.preview-nav:hover {
  background: rgba(0, 0, 0, 0.12);
}
.preview-nav.prev {
  left: 10px;
}
.preview-nav.next {
  right: 10px;
}
.preview-counter {
  position: absolute;
  bottom: 8px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 12px;
  color: #999;
  background: rgba(255, 255, 255, 0.8);
  padding: 2px 10px;
  border-radius: 10px;
}
</style>
