<template>
  <page>
    <template v-slot:content>
      <div class="apps-wrap">
        <!-- 顶部工具栏 -->
        <div class="toolbar">
          <div class="toolbar-title">应用书签</div>
          <div class="toolbar-actions">
            <button class="tb-btn" @click="openAddBookmark">+ 新建书签</button>
            <button class="tb-btn" @click="openAddCategory">+ 新建分类</button>
            <button class="tb-btn" @click="triggerImport">导入 HTML</button>
            <button class="tb-btn" @click="exportHtml">导出 HTML</button>
            <button class="tb-btn tb-btn-ghost" @click="confirmReset">
              重置
            </button>
          </div>
        </div>

        <!-- 搜索结果面板（高斯模糊，悬浮于搜索框之上） -->
        <Transition name="result-card" appear>
          <div class="result-card" v-if="search && search.trim()">
            <div class="result-card-inner">
              <div class="result-card-header">
                <p style="margin: 0 5px; font-family: 黑体; font-weight: bold">
                  搜索结果
                </p>
                <button class="close-btn" @click="closeResultCard">
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                    <path
                      d="M1 1L11 11M1 11L11 1"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                    />
                  </svg>
                </button>
              </div>
              <div class="result-card-content">
                <el-row v-if="searchResult.length" justify="start">
                  <el-col
                    :xs="12"
                    :sm="12"
                    :md="12"
                    :lg="12"
                    v-for="item in searchResult"
                    :key="item.b.id"
                  >
                    <div class="app-item">
                      <AppIconButton
                        :label="item.b.title"
                        :desc="item.b.url"
                        :onClick="() => openInChrome(item.b.url)"
                      >
                      </AppIconButton>
                    </div>
                  </el-col>
                </el-row>
                <div v-else class="no-result">未找到相关应用</div>
              </div>
            </div>
          </div>
        </Transition>

        <!-- 搜索框（始终悬浮在底部） -->
        <div class="search-box">
          <input
            type="text"
            v-model="search"
            class="input"
            placeholder="搜索书签"
          />
        </div>

        <!-- 分类列表 -->
        <el-scrollbar class="custom-scrollbar">
          <div v-for="cat in categories" :key="cat.id" class="cat-block">
            <div class="cat-header">
              <span class="cat-name">{{ cat.name }}</span>
              <span class="cat-tools">
                <button
                  class="cat-tool"
                  title="重命名分类"
                  @click="renameCategory(cat)"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M4 20h4L18.5 9.5a2.121 2.121 0 0 0-3-3L5 17v3z"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                    <path
                      d="M13.5 6.5l3 3"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                    />
                  </svg>
                </button>
                <button
                  class="cat-tool"
                  title="删除分类"
                  @click="deleteCategory(cat)"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M4 7h16"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                    />
                    <path
                      d="M9 7V4h6v3"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                    <path
                      d="M6 7l1 13h10l1-13"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                      stroke-linejoin="round"
                    />
                    <path
                      d="M10 11v6M14 11v6"
                      stroke="currentColor"
                      stroke-width="2"
                      stroke-linecap="round"
                    />
                  </svg>
                </button>
              </span>
            </div>
            <el-row :gutter="15">
              <el-col
                :xs="12"
                :sm="8"
                :md="6"
                :lg="6"
                v-for="b in cat.bookmarks"
                :key="b.id"
              >
                <div class="app-item bookmark-cell">
                  <AppIconButton
                    :label="b.title"
                    :desc="b.url"
                    :onClick="() => openInChrome(b.url)"
                  >
                  </AppIconButton>
                  <div class="cell-actions">
                    <button
                      class="cell-btn"
                      title="编辑"
                      @click="openEditBookmark(cat, b)"
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                      >
                        <path
                          d="M4 20h4L18.5 9.5a2.121 2.121 0 0 0-3-3L5 17v3z"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                        <path
                          d="M13.5 6.5l3 3"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                        />
                      </svg>
                    </button>
                    <button
                      class="cell-btn cell-btn-danger"
                      title="删除"
                      @click="deleteBookmark(cat, b)"
                    >
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                      >
                        <path
                          d="M4 7h16"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                        />
                        <path
                          d="M9 7V4h6v3"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                        <path
                          d="M6 7l1 13h10l1-13"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                          stroke-linejoin="round"
                        />
                        <path
                          d="M10 11v6M14 11v6"
                          stroke="currentColor"
                          stroke-width="2"
                          stroke-linecap="round"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              </el-col>
            </el-row>
          </div>

          <div v-if="!categories.length" class="empty-tip">
            暂无分类，点击右上角「新建分类」开始添加书签。
          </div>
        </el-scrollbar>
      </div>

      <!-- 书签编辑/新增弹窗 -->
      <Modal
        v-model:visible="bookmarkDialog.visible"
        :title="bookmarkDialog.isEdit ? '编辑书签' : '新建书签'"
        :show-footer="true"
        confirm-text="保存"
        cancel-text="取消"
        @confirm="saveBookmark"
        @cancel="bookmarkDialog.visible = false"
      >
        <div class="form-row">
          <label class="form-label">名称</label>
          <input
            v-model="bookmarkDialog.form.title"
            class="form-input"
            placeholder="例如：ChatGPT"
          />
        </div>
        <div class="form-row">
          <label class="form-label">链接</label>
          <input
            v-model="bookmarkDialog.form.url"
            class="form-input"
            placeholder="https://..."
          />
        </div>
        <div class="form-row">
          <label class="form-label">图标</label>
          <input
            v-model="bookmarkDialog.form.icon"
            class="form-input"
            placeholder="emoji，如 🔗"
          />
        </div>
        <div class="form-row">
          <label class="form-label">分类</label>
          <select v-model="bookmarkDialog.form.categoryId" class="form-input">
            <option v-for="c in categories" :key="c.id" :value="c.id">
              {{ c.name }}
            </option>
          </select>
        </div>
      </Modal>

      <!-- 分类新增/重命名弹窗 -->
      <Modal
        v-model:visible="categoryDialog.visible"
        :title="categoryDialog.isEdit ? '重命名分类' : '新建分类'"
        :show-footer="true"
        confirm-text="确定"
        cancel-text="取消"
        @confirm="saveCategory"
        @cancel="categoryDialog.visible = false"
      >
        <div class="form-row">
          <input
            v-model="categoryDialog.name"
            class="form-input"
            placeholder="分类名称"
          />
        </div>
      </Modal>

      <!-- 重置确认弹窗 -->
      <Modal
        v-model:visible="resetDialog"
        title="重置确认"
        :show-footer="true"
        confirm-text="重置"
        cancel-text="取消"
        @confirm="doReset"
        @cancel="resetDialog = false"
      >
        <div class="confirm-text">
          将清空所有自定义书签并恢复内置默认书签，确定吗？
        </div>
      </Modal>

      <!-- 书签删除确认弹窗 -->
      <Modal
        v-model:visible="deleteBookmarkDialog"
        title="删除确认"
        :show-footer="true"
        confirm-text="删除"
        cancel-text="取消"
        @confirm="confirmDeleteBookmark"
        @cancel="deleteBookmarkDialog = false"
      >
        <div class="confirm-text">
          确定删除书签「{{ pendingBookmark?.b.title }}」吗？
        </div>
      </Modal>

      <!-- 分类删除确认弹窗 -->
      <Modal
        v-model:visible="deleteCategoryDialog"
        title="删除确认"
        :show-footer="true"
        confirm-text="删除"
        cancel-text="取消"
        @confirm="confirmDeleteCategory"
        @cancel="deleteCategoryDialog = false"
      >
        <div class="confirm-text">
          删除分类「{{ pendingCategory?.name }}」将同时删除其中的
          {{ pendingCategory?.bookmarks.length }} 个书签，确定吗？
        </div>
      </Modal>

      <!-- 导入方式弹窗 -->
      <Modal
        v-model:visible="importDialog"
        title="导入方式"
        :show-footer="false"
        @cancel="importDialog = false"
      >
        <div class="confirm-text">
          成功解析 {{ importedData.length }} 个分类 / 共
          {{ importedData.reduce((s, c) => s + c.bookmarks.length, 0) }}
          个书签。选择合并到现有书签还是替换全部？
        </div>
        <template #footer>
          <div class="import-footer">
            <button class="import-btn import-btn-cancel" @click="importDialog = false">
              取消
            </button>
            <button class="import-btn" @click="replaceImport">替换全部</button>
            <button class="import-btn import-btn-primary" @click="mergeImport">
              合并
            </button>
          </div>
        </template>
      </Modal>

      <!-- 隐藏的文件选择器 -->
      <input
        ref="fileInput"
        type="file"
        accept=".html,.htm"
        style="display: none"
        @change="onFileSelected"
      />
    </template>
  </page>
</template>

<script setup lang="ts">
import page from "../../components/newPage/index.vue";
import { ref, watch } from "vue";
import { recordButtonClick } from "../../api/services/dashboard-api";
import AppIconButton from "../../components/AppIconButton/index.vue";
import Modal from "../../components/Modal/index.vue";
import GlassMessage from "../../components/GlassMessage/glassMessage";
import {
  loadCategories,
  saveCategories,
  resetCategories,
  parseBookmarkHtml,
  buildBookmarkHtml,
  uid,
  type Category,
  type Bookmark,
} from "./bookmarks";

// ============ 状态 ============
const categories = ref<Category[]>(loadCategories());

function persist() {
  saveCategories(categories.value);
}

// 便捷：根据 id 找分类
function findCat(id: string): Category | undefined {
  return categories.value.find((c) => c.id === id);
}

// ============ 打开链接 ============
const openInChrome = async (url: string) => {
  window.electronAPI.openInChrome(url);
  await recordButtonClick("openInChrome");
};

// ============ 删除确认 ============
const deleteBookmarkDialog = ref(false);
const deleteCategoryDialog = ref(false);
const pendingBookmark = ref<{ cat: Category; b: Bookmark } | null>(null);
const pendingCategory = ref<Category | null>(null);

// ============ 搜索 ============
const search = ref("");
const searchResult = ref<{ cat: Category; b: Bookmark }[]>([]);

function doSearch() {
  const kw = search.value.trim().toLowerCase();
  if (!kw) {
    searchResult.value = [];
    return;
  }
  const res: { cat: Category; b: Bookmark }[] = [];
  for (const cat of categories.value) {
    for (const b of cat.bookmarks) {
      if (
        b.title.toLowerCase().includes(kw) ||
        b.url.toLowerCase().includes(kw)
      ) {
        res.push({ cat, b });
      }
    }
  }
  searchResult.value = res;
}

const closeResultCard = () => {
  search.value = "";
  searchResult.value = [];
};

watch(search, () => doSearch());

// ============ 书签弹窗 ============
const bookmarkDialog = ref({
  visible: false,
  isEdit: false,
  editCatId: "",
  editId: "",
  form: {
    title: "",
    url: "",
    icon: "🔗",
    categoryId: "",
  },
});

function resetBookmarkForm() {
  bookmarkDialog.value.form = {
    title: "",
    url: "",
    icon: "🔗",
    categoryId: categories.value[0]?.id || "",
  };
}

function openAddBookmark() {
  if (!categories.value.length) {
    GlassMessage.warning("请先创建分类");
    return;
  }
  bookmarkDialog.value.isEdit = false;
  bookmarkDialog.value.editCatId = "";
  bookmarkDialog.value.editId = "";
  resetBookmarkForm();
  bookmarkDialog.value.visible = true;
}

function openEditBookmark(cat: Category, b: Bookmark) {
  bookmarkDialog.value.isEdit = true;
  bookmarkDialog.value.editCatId = cat.id;
  bookmarkDialog.value.editId = b.id;
  bookmarkDialog.value.form = {
    title: b.title,
    url: b.url,
    icon: b.icon || "🔗",
    categoryId: cat.id,
  };
  bookmarkDialog.value.visible = true;
}

function saveBookmark() {
  const f = bookmarkDialog.value.form;
  if (!f.title.trim() || !f.url.trim()) {
    GlassMessage.warning("名称和链接不能为空");
    return;
  }
  if (!f.url.trim().startsWith("http")) {
    GlassMessage.warning("链接需以 http(s):// 开头");
    return;
  }

  if (bookmarkDialog.value.isEdit) {
    // 若更换了分类，先从原分类移除
    const oldCat = findCat(bookmarkDialog.value.editCatId);
    const target = findCat(f.categoryId);
    if (!target) return;
    if (oldCat && oldCat.id !== target.id) {
      oldCat.bookmarks = oldCat.bookmarks.filter(
        (x) => x.id !== bookmarkDialog.value.editId,
      );
      target.bookmarks.push({
        id: bookmarkDialog.value.editId,
        title: f.title.trim(),
        url: f.url.trim(),
        icon: f.icon.trim() || "🔗",
      });
    } else if (oldCat) {
      const item = oldCat.bookmarks.find(
        (x) => x.id === bookmarkDialog.value.editId,
      );
      if (item) {
        item.title = f.title.trim();
        item.url = f.url.trim();
        item.icon = f.icon.trim() || "🔗";
      }
    }
  } else {
    const target = findCat(f.categoryId);
    if (!target) {
      GlassMessage.warning("请选择分类");
      return;
    }
    target.bookmarks.push({
      id: uid(),
      title: f.title.trim(),
      url: f.url.trim(),
      icon: f.icon.trim() || "🔗",
    });
  }
  persist();
  bookmarkDialog.value.visible = false;
  GlassMessage.success("已保存");
}

function deleteBookmark(cat: Category, b: Bookmark) {
  pendingBookmark.value = { cat, b };
  deleteBookmarkDialog.value = true;
}

function confirmDeleteBookmark() {
  const item = pendingBookmark.value;
  if (!item) return;
  item.cat.bookmarks = item.cat.bookmarks.filter((x) => x.id !== item.b.id);
  persist();
  deleteBookmarkDialog.value = false;
  pendingBookmark.value = null;
  GlassMessage.success("已删除");
}

// ============ 分类弹窗 ============
const categoryDialog = ref({
  visible: false,
  isEdit: false,
  editId: "",
  name: "",
});

function openAddCategory() {
  categoryDialog.value.isEdit = false;
  categoryDialog.value.editId = "";
  categoryDialog.value.name = "";
  categoryDialog.value.visible = true;
}

function renameCategory(cat: Category) {
  categoryDialog.value.isEdit = true;
  categoryDialog.value.editId = cat.id;
  categoryDialog.value.name = cat.name;
  categoryDialog.value.visible = true;
}

function saveCategory() {
  const name = categoryDialog.value.name.trim();
  if (!name) {
    GlassMessage.warning("分类名称不能为空");
    return;
  }
  if (categoryDialog.value.isEdit) {
    const cat = findCat(categoryDialog.value.editId);
    if (cat) cat.name = name;
  } else {
    categories.value.push({ id: uid(), name, bookmarks: [] });
  }
  persist();
  categoryDialog.value.visible = false;
  GlassMessage.success("已保存");
}

function deleteCategory(cat: Category) {
  pendingCategory.value = cat;
  deleteCategoryDialog.value = true;
}

function confirmDeleteCategory() {
  const cat = pendingCategory.value;
  if (!cat) return;
  categories.value = categories.value.filter((c) => c.id !== cat.id);
  persist();
  deleteCategoryDialog.value = false;
  pendingCategory.value = null;
  GlassMessage.success("已删除");
}

// ============ 导入 / 导出 ============
const fileInput = ref<HTMLInputElement | null>(null);
const importDialog = ref(false);
const importedData = ref<Category[]>([]);

function triggerImport() {
  fileInput.value?.click();
}

function onFileSelected(e: Event) {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const html = String(reader.result || "");
      const imported = parseBookmarkHtml(html);
      if (!imported.length) {
        GlassMessage.warning("未从文件中解析到书签");
        return;
      }
      importedData.value = imported;
      importDialog.value = true;
    } catch (err) {
      console.error(err);
      GlassMessage.error("解析失败，请确认是浏览器导出的书签 HTML 文件");
    }
  };
  reader.readAsText(file, "UTF-8");
  input.value = "";
}

// 合并导入：同名分类追加，否则新建
function mergeImport() {
  for (const imp of importedData.value) {
    const exist = categories.value.find((c) => c.name === imp.name);
    if (exist) {
      exist.bookmarks.push(...imp.bookmarks);
    } else {
      categories.value.push(imp);
    }
  }
  persist();
  importDialog.value = false;
  GlassMessage.success("已合并导入");
}

// 替换全部导入
function replaceImport() {
  categories.value = importedData.value;
  persist();
  importDialog.value = false;
  GlassMessage.success("已替换导入");
}

function exportHtml() {
  if (!categories.value.length) {
    GlassMessage.warning("暂无书签可导出");
    return;
  }
  const html = buildBookmarkHtml(categories.value);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "RS-toolbox-书签.html";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  GlassMessage.success("已导出");
}

// ============ 重置 ============
const resetDialog = ref(false);

function confirmReset() {
  resetDialog.value = true;
}

function doReset() {
  categories.value = resetCategories();
  resetDialog.value = false;
  GlassMessage.success("已重置为默认书签");
}
</script>

<style scoped>
.apps-wrap {
  padding: 0 16px 90px;
}

/* 工具栏 */
.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 4px 10px;
  flex-wrap: wrap;
}
.toolbar-title {
  font-family: 黑体;
  font-size: 18px;
  font-weight: bold;
  color: #2b2b2b;
}
.toolbar-actions {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.tb-btn {
  border: 1px solid #d9d9d9;
  background: #f2f3f5;
  color: #4a4a4a;
  font-size: 13px;
  font-family: 黑体;
  padding: 7px 14px;
  border-radius: 6px;
  cursor: pointer;
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    color 0.2s ease;
}
.tb-btn:hover {
  background: #1f6feb;
  border-color: #1f6feb;
  color: #fff;
}
.tb-btn:active {
  background: #1a5fd0;
}
.tb-btn-ghost {
  background: transparent;
}
.tb-btn-ghost:hover {
  background: #dc3545;
  border-color: #dc3545;
}

/* Modal 内扁平表单 */
.form-row {
  display: flex;
  align-items: center;
  margin-bottom: 14px;
}
.form-label {
  width: 48px;
  flex-shrink: 0;
  font-size: 14px;
  color: #4a4a4a;
  font-family: 黑体;
}
.form-input {
  flex: 1;
  height: 38px;
  padding: 0 12px;
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  font-size: 14px;
  outline: none;
  background: #ffffff;
  color: #2b2b2b;
  box-sizing: border-box;
  transition: border-color 0.2s ease;
}
.form-input:focus {
  border-color: #1f6feb;
}

/* 搜索框：悬浮在底部（仅覆盖内容区，避让侧边栏） */
.search-box {
  position: absolute;
  min-height: 50px;
  bottom: 10px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  background: rgba(255, 255, 255, 0);
  backdrop-filter: blur(10px);
  border-radius: 16px;
  padding: 4px 5px;
  box-shadow:
    0 8px 22px rgba(52, 52, 52, 0.188),
    inset 0 1px 0 rgba(255, 255, 255, 0.6);
  border: 1px solid rgba(255, 255, 255, 0.2);
}
.search-box .input {
  pointer-events: auto;
  width: 100%;
}
.input {
  height: 46px;
  background: #ffffff00;
  border: 1px solid #e0e0e000;
  border-radius: 12px;
  padding: 4px 8px;
  font-size: 15px;
  outline: none;
  box-sizing: border-box;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0);
  transition:
    border-color 0.2s ease,
    box-shadow 0.2s ease;
}
.input:focus {
  border-color: #1f6feb;
  box-shadow: 0 6px 22px rgba(31, 111, 235, 0.18);
}

/* 分类块 */
.cat-block {
  margin-bottom: 10px;
}
.cat-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 6px 6px;
}
.cat-name {
  font-family: 黑体;
  font-size: 15px;
  font-weight: 600;
  color: #333;
}
.cat-tools {
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.2s ease;
}
.cat-block:hover .cat-tools {
  opacity: 1;
}
.cat-tool {
  border: none;
  background: transparent;
  cursor: pointer;
  font-size: 14px;
  padding: 2px 4px;
  border-radius: 4px;
}
.cat-tool:hover {
  background: #f0f0f0;
}

/* 书签单元格 */
.bookmark-cell {
  position: relative;
}
.cell-actions {
  position: absolute;
  top: 6px;
  right: 14px;
  display: flex;
  gap: 4px;
  opacity: 0;
  transition: opacity 0.2s ease;
  z-index: 3;
}
.bookmark-cell:hover .cell-actions {
  opacity: 1;
}
.cell-btn {
  width: 24px;
  height: 24px;
  border: 1px solid #e0e0e0;
  background: #ffffff;
  border-radius: 5px;
  cursor: pointer;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}
.cell-btn:hover {
  background: #f2f3f5;
}
.cell-btn-danger:hover {
  background: #ffeaea;
  border-color: #ffc9c9;
}

.empty-tip {
  text-align: center;
  color: #aaa;
  padding: 40px 0;
  font-size: 14px;
}

/* Modal 确认文案 */
.confirm-text {
  font-size: 14px;
  color: #4a4a4a;
  line-height: 1.6;
}

.import-footer {
  display: flex;
  width: 100%;
  height: 56px;
}

.import-btn {
  flex: 1;
  border: none;
  background: transparent;
  font-size: 17px;
  font-weight: 600;
  color: #007aff;
  cursor: pointer;
  transition: background 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.import-btn:active {
  background: rgba(0, 122, 255, 0.1);
}

.import-btn + .import-btn {
  border-left: 0.5px solid rgba(60, 60, 67, 0.127);
}

.import-btn-primary {
  color: #007aff;
}

.import-btn-cancel {
  color: #8e8e93;
}

.app-item {
  margin-bottom: 2vh;
}
.el-row {
  margin-bottom: 1vh;
}

/* 搜索结果卡片（高斯模糊玻璃面板，居中于常规流） */
.result-card {
  position: absolute;
  z-index: 1001;
  width: 94%;
  margin: 0 auto 16px;
  background: rgba(124, 124, 124, 0);
  border-radius: 16px;
  height: 300px;
  display: flex;
  flex-direction: column;
  transition-duration: 0.5s;
}
.result-card > * {
  width: 100%;
}
.result-card-inner {
  width: 100%;

  height: 100%;
  display: flex;
  flex-direction: column;
  border-radius: 16px;

  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px) saturate(180%);
  -webkit-backdrop-filter: blur(20px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.6);
  box-shadow:
    0 16px 40px rgba(0, 0, 0, 0.18),
    inset 0 1px 0 rgba(255, 255, 255, 0.7);
  overflow: hidden;
}
.result-card-header {
  flex-shrink: 0;
  padding: 18px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  position: relative;
  border-bottom: solid 1px rgba(0, 0, 0, 0.08);
}
.result-card-header p {
  color: #333;
}
.close-btn {
  position: absolute;
  top: 16px;
  right: 20px;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.7);
  border: 1px solid rgba(0, 0, 0, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  color: #555;
  transition: all 0.2s ease;
}
.close-btn:hover {
  background: rgba(255, 255, 255, 0.95);
  color: #111;
}
.result-card-content {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}
.result-card-content::-webkit-scrollbar {
  width: 14px;
}
.result-card-content::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.18);
  border-radius: 8px;
}
.no-result {
  text-align: center;
  color: #888;
  font-size: 16px;
  padding: 32px 0 24px 0;
}

.custom-scrollbar {
  padding: 0;
}
.custom-scrollbar :deep(.el-scrollbar__thumb) {
  border-radius: 8px;
  background-color: rgba(0, 0, 0, 0.2);
}

/* 搜索结果卡片动画（灵动弹性） */
.result-card-enter-active {
  transition:

    transform 0.42s cubic-bezier(0.34, 1.56, 0.64, 1);
}
.result-card-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s cubic-bezier(0.4, 0, 0.2, 1);
}
.result-card-enter-from {
  opacity: 0;
  transform: translateY(18px) scale(0.94);
}
.result-card-enter-to {
  opacity: 1;
  transform: translateY(0) scale(1);
}
.result-card-leave-from {
  opacity: 1;
  transform: translateY(0) scale(1);
}
.result-card-leave-to {
  opacity: 0;
  transform: translateY(10px) scale(0.97);
}
</style>
