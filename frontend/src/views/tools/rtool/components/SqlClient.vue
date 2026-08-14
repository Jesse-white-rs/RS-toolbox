<template>
  <TwoPage title="数据库工具">
    <div class="sql-client">
    <!-- 左侧：连接 + 库表树 -->
    <aside class="sc-sidebar glass-card">
      <div class="side-head">
        <span class="side-title">数据库连接</span>
        <div class="side-actions">
          <button class="mini-btn" title="新建连接" @click="openCreate">＋</button>
          <button class="mini-btn" title="刷新列表" @click="loadConnections">↻</button>
        </div>
      </div>

      <!-- 连接列表 -->
      <div class="conn-list">
        <div
          v-for="c in connections"
          :key="c.id"
          class="conn-item"
          :class="{ active: c.id === selectedConnId }"
          @click="selectConnection(c)"
        >
          <span class="conn-badge" :class="'badge-' + c.type">{{ typeShort(c.type) }}</span>
          <div class="conn-main">
            <div class="conn-name">{{ c.name }}</div>
            <div class="conn-sub">{{ connSub(c) }}</div>
          </div>
          <div class="conn-ops" @click.stop>
            <button class="icon-btn" title="编辑" @click="openEdit(c)">✎</button>
            <button class="icon-btn danger" title="删除" @click="askDelete(c)">✕</button>
          </div>
        </div>
        <div v-if="!connections.length" class="conn-empty">
          <p>还没有连接</p>
          <p class="tip">点击右上角 ＋ 添加</p>
        </div>
      </div>

      <!-- 库表树 -->
      <div class="tree-wrap" v-if="selectedConnId">
        <div class="tree-search">
          <input v-model="treeFilter" class="tree-search-input" placeholder="过滤库/表..." />
        </div>
        <el-tree
          ref="treeRef"
          :key="treeKey"
          class="db-tree"
          :load="loadNode"
          lazy
          node-key="key"
          :props="treeProps"
          :expand-on-click-node="false"
          :filter-node-method="filterNode"
          @node-click="onNodeClick"
        >
          <template #default="{ data }">
            <span class="tree-node" @dblclick.stop="onNodeDblClick(data)">
              <span class="tn-badge" :class="'tn-' + data.nodeType">{{ nodeBadge(data) }}</span>
              <span class="tn-label">{{ data.label }}</span>
            </span>
          </template>
        </el-tree>
      </div>
    </aside>

    <!-- 右侧：查询 / 数据 -->
    <section class="sc-main">
      <template v-if="!selectedConnId">
        <div class="placeholder">
          <div class="ph-icon">DB</div>
          <p>请先在左侧选择或新建一个数据库连接</p>
        </div>
      </template>

      <template v-else>
        <el-tabs v-model="activeTab" class="sc-tabs">
          <!-- 查询 -->
          <el-tab-pane label="查询" name="query">
            <div class="query-pane">
              <div class="editor-bar">
                <span class="ctx-info">
                  {{ selectedName }} · {{ currentDatabase || "（未选择库）" }}
                </span>
                <div class="bar-actions">
                  <button class="run-btn" @click="runQuery" :disabled="queryLoading">
                    运行 <span class="kbd">Ctrl+↵</span>
                  </button>
                  <button class="ghost-btn" @click="formatSql" :disabled="queryLoading">格式化</button>
                  <button class="ghost-btn" @click="clearEditor">清空</button>
                  <button class="ghost-btn" @click="sqlModalVisible = true">常用 SQL</button>
                </div>
              </div>
              <div class="editor-wrap">
                <textarea
                  ref="editorRef"
                  v-model="sqlText"
                  class="sql-editor"
                  spellcheck="false"
                  placeholder="输入 SQL 语句，例如：&#10;SELECT * FROM users LIMIT 100;"
                  @keydown="onEditorKey"
                  @input="onEditorInput"
                  @click="onEditorInput"
                  @keyup="onEditorKeyUp"
                  @blur="suggest.visible = false"
                ></textarea>
                <div
                  v-if="suggest.visible"
                  class="suggest-pop"
                  :style="{ top: suggest.top + 'px', left: suggest.left + 'px' }"
                >
                  <div
                    v-for="(item, idx) in suggest.items"
                    :key="item.kind + ':' + item.label"
                    class="suggest-item"
                    :class="{ active: idx === suggest.active }"
                    @mousedown.prevent="applySuggestion(idx)"
                    @mousemove="suggest.active = idx"
                  >
                    <span class="si-badge" :class="'si-' + item.kind">{{ badgeText(item.kind) }}</span>
                    <span class="si-label">{{ item.label }}</span>
                  </div>
                </div>
              </div>

              <div class="result-area">
                <div class="result-bar" v-if="queryResult">
                  <template v-if="queryResult.isSelect">
                    <span>行数：{{ queryResult.rowCount }}</span>
                    <span v-if="queryResult.hasMore" class="warn">（已截断，更多请用 LIMIT）</span>
                    <span>耗时：{{ queryResult.elapsedMs }} ms</span>
                  </template>
                  <template v-else>
                    <span>执行成功，影响 {{ queryResult.affected ?? 0 }} 行</span>
                    <span>耗时：{{ queryResult.elapsedMs }} ms</span>
                  </template>
                </div>

                <div v-if="queryError" class="result-err">{{ queryError }}</div>

                <div v-if="queryResult && queryResult.isSelect" class="grid-wrap" v-loading="queryLoading">
                  <el-table :data="queryTableData" border height="100%" size="small" empty-text="无数据">
                    <el-table-column
                      v-for="col in queryColumns"
                      :key="col.prop"
                      :prop="col.prop"
                      :label="col.label"
                      min-width="120"
                      show-overflow-tooltip
                    />
                  </el-table>
                </div>
                <div v-else-if="queryLoading" class="grid-loading">执行中...</div>
                <div v-else class="grid-empty">查询结果将在此处显示</div>
              </div>
            </div>
          </el-tab-pane>

          <!-- 数据 -->
          <el-tab-pane label="数据" name="data">
            <div class="data-pane" v-if="activeTable">
              <div class="data-head">
                <span class="data-title">
                  {{ activeTable.database }} · <b>{{ activeTable.name }}</b>
                  <span v-if="tableIsView" class="tag-view">视图（只读）</span>
                </span>
                <span class="data-meta" v-if="tableResult">共 {{ tableResult.total }} 行</span>
              </div>

              <div class="data-toolbar" v-if="!tableIsView">
                <button class="ghost-btn" @click="openAdd" :disabled="tableLoading || !columnsMeta.length">新增行</button>
                <button class="ghost-btn" @click="loadTableData" :disabled="tableLoading">刷新</button>
                <button class="ghost-btn" @click="exportCsv">导出 CSV</button>
                <button class="ghost-btn" @click="exportSql">导出 SQL</button>
                <button class="ghost-btn" @click="openImport" :disabled="tableLoading || !columnsMeta.length">导入 CSV</button>
                <button class="ghost-btn" @click="openSqlImport" :disabled="tableLoading">导入 SQL</button>
              </div>
              <div class="data-toolbar" v-else>
                <button class="ghost-btn" @click="loadTableData" :disabled="tableLoading">刷新</button>
                <button class="ghost-btn" @click="exportCsv">导出 CSV</button>
                <button class="ghost-btn" @click="exportSql">导出 SQL</button>
                <button class="ghost-btn" @click="openSqlImport" :disabled="tableLoading">导入 SQL</button>
              </div>

              <div class="grid-wrap" v-loading="tableLoading">
                <el-table
                  :data="tableTableData"
                  border
                  height="100%"
                  size="small"
                  empty-text="无数据"
                  @sort-change="onSortChange"
                >
                  <el-table-column
                    v-if="!tableIsView"
                    label="操作"
                    width="116"
                    fixed
                  >
                    <template #default="{ row }">
                      <div class="row-ops">
                        <button class="op-btn" @click="openRowEdit(row)">编辑</button>
                        <button class="op-btn danger" @click="askDeleteRow(row)">删除</button>
                      </div>
                    </template>
                  </el-table-column>
                  <el-table-column
                    v-for="col in tableColumns"
                    :key="col.prop"
                    :prop="col.prop"
                    :label="col.label"
                    min-width="130"
                    show-overflow-tooltip
                    sortable="custom"
                  />
                </el-table>
              </div>
              <div class="pager" v-if="tableResult">
                <el-pagination
                  layout="total, prev, pager, next"
                  :total="tableResult.total"
                  :current-page="tablePage"
                  :page-size="tablePageSize"
                  @current-change="onPageChange"
                  small
                  background
                />
              </div>
            </div>
            <div v-else class="placeholder small">
              <p>双击左侧的表/视图打开数据</p>
            </div>
          </el-tab-pane>

          <!-- 结构 -->
          <el-tab-pane label="结构" name="structure">
            <div class="struct-pane" v-if="activeTable">
              <div class="data-toolbar">
                <button class="ghost-btn" @click="copyDdl" :disabled="structureLoading">复制建表 SQL</button>
              </div>
              <div class="grid-wrap" v-loading="structureLoading">
                <el-table :data="structureRows" border height="100%" size="small" empty-text="无字段">
                  <el-table-column prop="name" label="字段" min-width="150" show-overflow-tooltip />
                  <el-table-column prop="type" label="类型" min-width="150" show-overflow-tooltip />
                  <el-table-column label="可空" width="72" align="center">
                    <template #default="{ row }">{{ row.nullable ? "是" : "否" }}</template>
                  </el-table-column>
                  <el-table-column label="主键" width="72" align="center">
                    <template #default="{ row }">{{ row.primaryKey ? "是" : "" }}</template>
                  </el-table-column>
                  <el-table-column prop="default" label="默认值" min-width="130" show-overflow-tooltip />
                </el-table>
              </div>
            </div>
            <div v-else class="placeholder small">
              <p>请先打开一个表</p>
            </div>
          </el-tab-pane>
        </el-tabs>
      </template>
    </section>

    <!-- 连接管理弹窗 -->
    <ConnectionDialog
      v-model:visible="dialogVisible"
      :connection="dialogConn"
      :drivers="drivers"
      @saved="onConnSaved"
    />

    <!-- 删除确认弹窗 -->
    <Modal
      :visible="confirmVisible"
      title="删除连接"
      :show-footer="true"
      @update:visible="(v: boolean) => (confirmVisible = v)"
    >
      <p class="confirm-text">
        确认删除连接「<b>{{ confirmTarget?.name }}</b>」？删除后不可恢复。
      </p>
      <template #footer>
        <div class="confirm-footer">
          <button class="cd-btn" @click="confirmVisible = false">取消</button>
          <button class="cd-btn cd-danger" @click="doDelete">删除</button>
        </div>
      </template>
    </Modal>

    <!-- 行编辑/新增弹窗 -->
    <RowEditModal
      v-model:visible="editVisible"
      :mode="editMode"
      :conn-id="selectedConnId || ''"
      :database="activeTable?.database || ''"
      :table-name="activeTable?.name || ''"
      :columns="columnsMeta"
      :pk="editPk"
      :row="editRow"
      @saved="onRowSaved"
    />

    <!-- CSV 导入弹窗 -->
    <ImportModal
      v-model:visible="importVisible"
      :conn-id="selectedConnId || ''"
      :database="activeTable?.database || ''"
      :table-name="activeTable?.name || ''"
      :columns="columnsMeta"
      @imported="onImported"
    />

    <!-- SQL 导入弹窗 -->
    <SqlFileModal
      v-model:visible="sqlImportVisible"
      :conn-id="selectedConnId || ''"
      :database="activeTable?.database || ''"
      @imported="onSqlImported"
    />

    <!-- 常用 SQL 弹窗 -->
    <Modal v-model:visible="sqlModalVisible" title="常用 SQL" customClass="cmd-modal" :showFooter="false">
      <div class="cmd-toolbar">
        <div class="cmd-tabs">
          <button class="cmd-tab" :class="{ active: sqlTab === 'all' }" @click="sqlTab = 'all'">全部</button>
          <button class="cmd-tab" :class="{ active: sqlTab === 'fav' }" @click="sqlTab = 'fav'">
            <span class="ico" v-html="ICONS.star"></span> 收藏夹
          </button>
        </div>
        <input class="cmd-search" v-model="sqlSearch" placeholder="搜索 SQL…" />
        <button class="btn btn-sm sql-add-btn" @click="showSqlAddForm = !showSqlAddForm">
          <span class="ico" v-html="ICONS.plus"></span> 添加
        </button>
      </div>

      <div v-if="showSqlAddForm" class="cmd-add">
        <input class="f-input" v-model="sqlAddForm.cat" placeholder="分类，如 自定义" />
        <input class="f-input" v-model="sqlAddForm.name" placeholder="名称" />
        <textarea class="f-input f-textarea" v-model="sqlAddForm.sql" placeholder="SQL 内容" rows="3"></textarea>
        <button class="btn btn-primary btn-sm" @click="addUserSql">保存 SQL</button>
      </div>

      <div class="cmd-cats">
        <button class="cat-chip" :class="{ active: sqlCat === '' }" @click="sqlCat = ''">全部</button>
        <button
          v-for="c in allSqlCats"
          :key="c"
          class="cat-chip"
          :class="{ active: sqlCat === c }"
          @click="sqlCat = sqlCat === c ? '' : c"
        >{{ c }}</button>
      </div>

      <div class="cmd-list">
        <div v-for="s in filteredSqls" :key="s.id" class="cmd-card">
          <div class="cmd-head">
            <span class="cmd-name">{{ s.name }}</span>
            <span class="cmd-cat">{{ s.cat }}</span>
          </div>
          <pre class="cmd-code">{{ s.sql }}</pre>
          <div class="cmd-ops">
            <button class="mini-btn" :class="{ fav: isSqlFav(s.id) }" @click="toggleSqlFav(s.id)" :title="isSqlFav(s.id) ? '取消收藏' : '收藏'">
              <span class="ico" v-html="ICONS.star"></span>
            </button>
            <button class="mini-btn" @click="copySql(s.sql)" title="复制">
              <span class="ico" v-html="ICONS.copy"></span> 复制
            </button>
            <button class="mini-btn" @click="insertSql(s.sql)" title="插入到编辑器">
              <span class="ico" v-html="ICONS.send"></span> 插入
            </button>
          </div>
        </div>
        <div v-if="!filteredSqls.length" class="cmd-empty">没有匹配的 SQL</div>
      </div>
    </Modal>


    <!-- 行删除确认弹窗 -->
    <Modal
      :visible="rowConfirmVisible"
      title="删除行"
      :show-footer="true"
      @update:visible="(v: boolean) => (rowConfirmVisible = v)"
    >
      <p class="confirm-text">确认删除该行数据？此操作不可撤销。</p>
      <template #footer>
        <div class="confirm-footer">
          <button class="cd-btn" @click="rowConfirmVisible = false">取消</button>
          <button class="cd-btn cd-danger" @click="doDeleteRow">删除</button>
        </div>
      </template>
    </Modal>
    </div>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref, computed, reactive, watch, onMounted, nextTick } from "vue";
import Modal from "../../../../components/Modal/index.vue";
import GlassMessage from "../../../../components/GlassMessage/glassMessage";
import dbApi, { DbConnection } from "../../../../api/services/db-api";
import ConnectionDialog from "./ConnectionDialog.vue";
import RowEditModal from "./RowEditModal.vue";
import ImportModal from "./ImportModal.vue";
import SqlFileModal from "./SqlFileModal.vue";
import TwoPage from "../../../../components/twoPage/index.vue";

// ===================== 状态 =====================
const connections = ref<DbConnection[]>([]);
const selectedConnId = ref<string | null>(null);
const selectedName = ref("");
const currentDbType = computed(() => {
  const c = connections.value.find((x) => x.id === selectedConnId.value);
  return c?.type || "sqlite";
});
const currentDatabase = ref("");
const drivers = ref<Record<string, boolean>>({});

const activeTab = ref<"query" | "data" | "structure">("query");

// 编辑器
const sqlText = ref("SELECT 1;");
const queryLoading = ref(false);
const queryError = ref("");
interface QueryResult {
  isSelect: boolean;
  columns?: string[];
  rows?: any[][];
  rowCount?: number;
  hasMore?: boolean;
  elapsedMs?: number;
  affected?: number;
}
const queryResult = ref<QueryResult | null>(null);
const editorRef = ref<HTMLTextAreaElement | null>(null);

// 模式联想所需的库/表/字段缓存（由树懒加载填充，亦按当前库预取）
const dbObjectsCache = ref<Record<string, { name: string; type: string }[]>>({});
const tableColumnsCache = ref<Record<string, Record<string, string[]>>>({});

// SQL 自动联想弹窗状态
interface SuggestItem {
  label: string;
  kind: "kw" | "table" | "view" | "col";
  insert: string;
}
const suggest = reactive({
  visible: false,
  top: 0,
  left: 0,
  active: 0,
  items: [] as SuggestItem[],
  replaceStart: 0,
  replaceEnd: 0,
});

// 当前库切换时预取对象列表，保证未展开树也能联想
watch(
  () => [selectedConnId.value, currentDatabase.value],
  async () => {
    const cid = selectedConnId.value;
    const db = currentDatabase.value;
    if (!cid || !db || dbObjectsCache.value[db]) return;
    try {
      dbObjectsCache.value[db] = await dbApi.listObjects(cid, db);
    } catch {
      /* 忽略：未展开时不强制预取 */
    }
  }
);

function badgeText(kind: string): string {
  return kind === "kw" ? "关" : kind === "table" ? "表" : kind === "view" ? "视" : "字";
}

// 在缓存中查找某表的字段（优先当前库）
function findTableColumns(tableName: string): string[] | null {
  const db = currentDatabase.value;
  if (db && tableColumnsCache.value[db]?.[tableName]) {
    return tableColumnsCache.value[db][tableName];
  }
  for (const dbName in tableColumnsCache.value) {
    if (tableColumnsCache.value[dbName]?.[tableName]) {
      return tableColumnsCache.value[dbName][tableName];
    }
  }
  return null;
}

// 计算光标处的单词上下文
function getWordContext() {
  const el = editorRef.value;
  if (!el) return null;
  const pos = el.selectionStart;
  const text = el.value.slice(0, pos);
  const prefixMatch = text.match(/\b([A-Za-z_][\w]*)\.([A-Za-z_][\w]*)$/);
  if (prefixMatch) {
    return {
      hasWord: true,
      table: prefixMatch[1],
      partial: prefixMatch[2],
      start: pos - prefixMatch[2].length,
      end: pos,
    };
  }
  const wordMatch = text.match(/([A-Za-z_][\w]*)$/);
  if (wordMatch) {
    return {
      hasWord: true,
      table: null as string | null,
      partial: wordMatch[1],
      start: pos - wordMatch[1].length,
      end: pos,
    };
  }
  return { hasWord: false, table: null, partial: "", start: pos, end: pos };
}

// 计算 textarea 中光标的像素坐标（镜像 div 法）
function getCaretCoordinates(el: HTMLTextAreaElement, position: number) {
  const div = document.createElement("div");
  const style = window.getComputedStyle(el);
  const props = [
    "boxSizing", "width", "height", "overflowX", "overflowY",
    "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth",
    "paddingTop", "paddingRight", "paddingBottom", "paddingLeft",
    "fontStyle", "fontVariant", "fontWeight", "fontStretch",
    "fontSize", "lineHeight", "fontFamily", "textAlign",
    "textTransform", "textIndent", "letterSpacing", "wordSpacing", "tabSize",
  ];
  props.forEach((p) => {
    // @ts-ignore
    div.style[p] = style[p];
  });
  div.style.position = "absolute";
  div.style.visibility = "hidden";
  div.style.whiteSpace = "pre-wrap";
  div.style.wordWrap = "break-word";
  div.style.top = "0";
  div.style.left = "0";
  div.textContent = el.value.substring(0, position);
  const span = document.createElement("span");
  span.textContent = el.value.substring(position) || ".";
  div.appendChild(span);
  document.body.appendChild(div);
  const coords = {
    top: span.offsetTop + parseInt(style.borderTopWidth || "0", 10) - el.scrollTop,
    left: span.offsetLeft + parseInt(style.borderLeftWidth || "0", 10) - el.scrollLeft,
    height: parseInt(style.lineHeight || "18", 10) || 18,
  };
  document.body.removeChild(div);
  return coords;
}

function updateSuggestions(force = false) {
  const el = editorRef.value;
  if (!el) return;
  const ctx: any = getWordContext();
  if (!ctx || (!ctx.hasWord && !force)) {
    suggest.visible = false;
    return;
  }
  const partial = (ctx.partial || "").toLowerCase();
  let items: SuggestItem[] = [];

  if (ctx.table) {
    const cols = findTableColumns(ctx.table);
    if (cols) {
      items = cols
        .filter((c) => c.toLowerCase().includes(partial))
        .map((c) => ({ label: c, kind: "col" as const, insert: c }));
    }
  } else {
    const db = currentDatabase.value;
    const objs = db ? dbObjectsCache.value[db] || [] : [];
    const tables = objs
      .filter((o) => o.type !== "view")
      .map((o) => ({ label: o.name, kind: "table" as const, insert: o.name }));
    const views = objs
      .filter((o) => o.type === "view")
      .map((o) => ({ label: o.name, kind: "view" as const, insert: o.name }));
    const kws = KEYWORDS.map((k) => ({ label: k, kind: "kw" as const, insert: k }));
    const activeCols = activeTable.value
      ? tableColumnsCache.value[activeTable.value.database]?.[activeTable.value.name] || []
      : [];
    const cols = activeCols.map((c) => ({ label: c, kind: "col" as const, insert: c }));
    const all = [...tables, ...views, ...kws, ...cols];
    const seen = new Set<string>();
    for (const it of all) {
      const key = it.kind + ":" + it.label;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!partial || it.label.toLowerCase().includes(partial)) items.push(it);
    }
  }

  if (!items.length) {
    suggest.visible = false;
    return;
  }
  items = items.slice(0, 12);
  suggest.items = items;
  suggest.active = 0;
  suggest.replaceStart = ctx.start;
  suggest.replaceEnd = ctx.end;
  const coords = getCaretCoordinates(el, ctx.end);
  suggest.top = coords.top + coords.height + 4;
  suggest.left = coords.left + 2;
  suggest.visible = true;
}

function applySuggestion(idx: number) {
  const el = editorRef.value;
  if (!el) return;
  const item = suggest.items[idx];
  if (!item) return;
  const before = el.value.slice(0, suggest.replaceStart);
  const after = el.value.slice(suggest.replaceEnd);
  const insertText = item.insert;
  sqlText.value = before + insertText + after;
  const caret = suggest.replaceStart + insertText.length;
  nextTick(() => {
    el.focus();
    el.setSelectionRange(caret, caret);
    suggest.visible = false;
  });
}

function onEditorInput() {
  updateSuggestions();
}

function onEditorKeyUp(e: KeyboardEvent) {
  if (e.ctrlKey && e.key === " ") {
    e.preventDefault();
    updateSuggestions(true);
  }
}


// 数据网格
interface TableResult {
  columns: string[];
  rows: any[][];
  total: number;
  page: number;
  pageSize: number;
}
const activeTable = ref<{ database: string; name: string } | null>(null);
const tableResult = ref<TableResult | null>(null);
const tableLoading = ref(false);
const tablePage = ref(1);
const tablePageSize = ref(100);
const tableSort = ref<{ prop: string; order: "ASC" | "DESC" } | null>(null);

// 表结构 / 编辑状态
const tableIsView = ref(false);
const pkCols = ref<string[]>([]);
const columnsMeta = ref<
  { name: string; type: string; nullable: boolean; default: any; primaryKey: boolean }[]
>([]);
const structureLoading = ref(false);

// 行编辑 / 导入弹窗
const editVisible = ref(false);
const editMode = ref<"add" | "edit">("add");
const editPk = ref<{ name: string; value: any }[]>([]);
const editRow = ref<Record<string, any> | undefined>(undefined);
const importVisible = ref(false);
const sqlImportVisible = ref(false);


// 行删除确认
const rowConfirmVisible = ref(false);
const rowConfirmTarget = ref<Record<string, any> | null>(null);

// 树
const treeRef = ref<any>(null);
const treeKey = ref(0);
const treeFilter = ref("");
const treeProps = { label: "label", isLeaf: "leaf" };

// 弹窗
const dialogVisible = ref(false);
const dialogConn = ref<DbConnection | null>(null);

// 删除确认弹窗
const confirmVisible = ref(false);
const confirmTarget = ref<DbConnection | null>(null);

// ===================== 初始化 =====================
onMounted(async () => {
  await Promise.all([loadConnections(), loadDrivers()]);
});

async function loadDrivers() {
  try {
    drivers.value = await dbApi.drivers();
  } catch {
    /* ignore */
  }
}

async function loadConnections() {
  try {
    connections.value = await dbApi.listConnections();
    // 若当前选中的连接已不存在，重置
    if (selectedConnId.value && !connections.value.find((c) => c.id === selectedConnId.value)) {
      selectConnection(null as any);
    }
  } catch (e: any) {
    GlassMessage.error(e?.message || "加载连接失败");
  }
}

// ===================== 连接选择 =====================
function connSub(c: DbConnection): string {
  if (c.type === "sqlite") return c.path || "SQLite";
  return `${c.user || ""}@${c.host}:${c.port || ""}`;
}
function typeShort(t: string): string {
  return { sqlite: "SQL", mysql: "My", postgresql: "Pg", sqlserver: "MS", oracle: "Ora" }[t] || t;
}

async function selectConnection(c: DbConnection | null) {
  if (!c || !c.id) {
    selectedConnId.value = null;
    selectedName.value = "";
    currentDatabase.value = "";
    treeKey.value++;
    return;
  }
  selectedConnId.value = c.id;
  selectedName.value = c.name;
  treeKey.value++; // 重置树
  // 自动选中第一个库，便于查询直接运行
  try {
    const dbs = await dbApi.listDatabases(c.id);
    currentDatabase.value = dbs[0]?.name || "";
  } catch {
    currentDatabase.value = "";
  }
}

async function openCreate() {
  dialogConn.value = null;
  dialogVisible.value = true;
}
function openEdit(c: DbConnection) {
  dialogConn.value = c;
  dialogVisible.value = true;
}
async function askDelete(c: DbConnection) {
  confirmTarget.value = c;
  confirmVisible.value = true;
}
async function doDelete() {
  const c = confirmTarget.value;
  confirmVisible.value = false;
  if (!c) return;
  try {
    await dbApi.deleteConnection(c.id!);
    GlassMessage.success("已删除");
    if (selectedConnId.value === c.id) selectConnection(null);
    await loadConnections();
  } catch (e: any) {
    GlassMessage.error(e?.message || "删除失败");
  }
}
async function onConnSaved() {
  await loadConnections();
}

// ===================== 库表树（懒加载） =====================
async function loadNode(node: any, resolve: (nodes: any[]) => void) {
  if (node.level === 0) {
    if (!selectedConnId.value) return resolve([]);
    try {
      const dbs = await dbApi.listDatabases(selectedConnId.value);
      resolve(
        dbs.map((d) => ({
          key: `db:${d.name}`,
          label: d.name,
          nodeType: "database",
          name: d.name,
          database: d.name,
          leaf: false,
        }))
      );
    } catch (e: any) {
      GlassMessage.error(e?.message || "加载数据库失败");
      resolve([]);
    }
    return;
  }
  const d = node.data;
  try {
    if (d.nodeType === "database") {
      const objs = await dbApi.listObjects(selectedConnId.value!, d.database);
      dbObjectsCache.value[d.database] = objs;
      resolve(
        objs.map((o) => ({
          key: `obj:${d.database}/${o.name}`,
          label: o.type === "view" ? `${o.name}  (视图)` : o.name,
          nodeType: o.type,
          name: o.name,
          database: d.database,
          leaf: false,
        }))
      );
    } else if (d.nodeType === "table" || d.nodeType === "view") {
      const cols = await dbApi.listColumns(selectedConnId.value!, d.database, d.name);
      if (!tableColumnsCache.value[d.database]) tableColumnsCache.value[d.database] = {};
      tableColumnsCache.value[d.database][d.name] = cols.map((c) => c.name);
      resolve(
        cols.map((c) => ({
          key: `col:${d.database}/${d.name}/${c.name}`,
          label: c.type ? `${c.name} · ${c.type}` : c.name,
          nodeType: "column",
          name: c.name,
          leaf: true,
        }))
      );
    } else {
      resolve([]);
    }
  } catch (e: any) {
    GlassMessage.error(e?.message || "加载失败");
    resolve([]);
  }
}

function onNodeClick(data: any) {
  if (data.nodeType === "database") {
    currentDatabase.value = data.database;
  } else if (data.nodeType === "table" || data.nodeType === "view") {
    currentDatabase.value = data.database;
  }
}
function onNodeDblClick(data: any) {
  if (data.nodeType === "table" || data.nodeType === "view") {
    openTable(data.database, data.name, data.nodeType);
  }
}

function nodeBadge(data: any): string {
  if (data.nodeType === "database") return "DB";
  if (data.nodeType === "table") return "T";
  if (data.nodeType === "view") return "V";
  return "·";
}

watch(treeFilter, (v) => {
  treeRef.value?.filter(v);
});
function filterNode(value: string, data: any) {
  if (!value) return true;
  return (data.label || "").toLowerCase().includes(value.toLowerCase());
}

// ===================== 查询 =====================
const queryTableData = computed(() => {
  const r = queryResult.value;
  if (!r || !r.isSelect || !r.columns) return [];
  return (r.rows || []).map((row) => {
    const o: any = {};
    r.columns!.forEach((c, i) => (o[c] = row[i]));
    return o;
  });
});
const queryColumns = computed(() =>
  (queryResult.value?.columns || []).map((c) => ({ prop: c, label: c }))
);

function onEditorKey(e: KeyboardEvent) {
  if (suggest.visible) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      suggest.active = (suggest.active + 1) % suggest.items.length;
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      suggest.active = (suggest.active - 1 + suggest.items.length) % suggest.items.length;
      return;
    }
    if (e.key === "Enter" && !(e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      applySuggestion(suggest.active);
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      applySuggestion(suggest.active);
      return;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      suggest.visible = false;
      return;
    }
  }
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    runQuery();
  }
}

async function runQuery() {
  if (!selectedConnId.value) {
    GlassMessage.warning("请先选择连接");
    return;
  }
  if (!sqlText.value.trim()) {
    GlassMessage.warning("请输入 SQL");
    return;
  }
  queryLoading.value = true;
  queryError.value = "";
  try {
    const res = await dbApi.execute({
      connId: selectedConnId.value,
      database: currentDatabase.value,
      sql: sqlText.value,
      limit: 200,
    });
    queryResult.value = res;
    if (!res.isSelect) {
      GlassMessage.success(`执行成功，影响 ${res.affected ?? 0} 行`);
    }
  } catch (e: any) {
    queryError.value = e?.message || "执行失败";
    queryResult.value = null;
  } finally {
    queryLoading.value = false;
  }
}

const KEYWORDS = [
  "SELECT", "FROM", "WHERE", "AND", "OR", "INSERT", "INTO", "VALUES", "UPDATE",
  "SET", "DELETE", "CREATE", "TABLE", "ALTER", "DROP", "JOIN", "LEFT", "RIGHT",
  "INNER", "ON", "AS", "ORDER", "BY", "GROUP", "HAVING", "LIMIT", "OFFSET",
  "UNION", "ALL", "DISTINCT", "CASE", "WHEN", "THEN", "ELSE", "END", "NULL",
  "IS", "NOT", "IN", "LIKE", "BETWEEN", "EXISTS",
];
function formatSql() {
  let s = (sqlText.value || "").trim();
  if (!s) return;
  KEYWORDS.forEach((k) => {
    s = s.replace(new RegExp("\\b" + k + "\\b", "gi"), k);
  });
  const clauses = [
    "SELECT ", "FROM ", "WHERE ", "AND ", "OR ", "ORDER BY ", "GROUP BY ",
    "LEFT JOIN ", "RIGHT JOIN ", "INNER JOIN ", "JOIN ", "HAVING ", "LIMIT ",
    "OFFSET ", "UNION ", "SET ", "VALUES (", "INSERT INTO ",
  ];
  clauses.forEach((c) => {
    s = s.replace(new RegExp("\\b" + c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "\n" + c);
  });
  s = s.replace(/\n{2,}/g, "\n").trim();
  const lines = s.split("\n");
  const out: string[] = [];
  let indent = 0;
  lines.forEach((line) => {
    const t = line.trim();
    if (!t) return;
    if (/^(FROM|WHERE|ORDER BY|GROUP BY|HAVING|LIMIT|OFFSET|UNION|LEFT JOIN|RIGHT JOIN|INNER JOIN|JOIN)\b/i.test(t)) indent = 1;
    if (/^(SELECT|INSERT INTO|UPDATE|DELETE FROM|SET)\b/i.test(t)) indent = 0;
    if (/^(AND|OR)\b/i.test(t)) indent = 2;
    out.push("  ".repeat(indent) + t);
  });
  sqlText.value = out.join("\n");
}
function clearEditor() {
  sqlText.value = "";
  queryResult.value = null;
  queryError.value = "";
}

// ===================== 数据网格 =====================
const tableTableData = computed(() => {
  const r = tableResult.value;
  if (!r) return [];
  return r.rows.map((row) => {
    const o: any = {};
    r.columns.forEach((c, i) => (o[c] = row[i]));
    return o;
  });
});
const tableColumns = computed(() =>
  (tableResult.value?.columns || []).map((c) => ({ prop: c, label: c }))
);

async function openTable(database: string, name: string, type?: string) {
  activeTable.value = { database, name };
  activeTab.value = "data";
  tableIsView.value = type === "view";
  tablePage.value = 1;
  tableSort.value = null;
  pkCols.value = [];
  columnsMeta.value = [];
  await nextTick();
  await loadTableData();
  // 并行加载主键与字段元数据（仅表需要编辑能力）
  if (!tableIsView.value && selectedConnId.value) {
    Promise.all([
      dbApi.primaryKey(selectedConnId.value, database, name).catch(() => []),
      dbApi.listColumns(selectedConnId.value, database, name).catch(() => []),
    ]).then(([pk, cols]) => {
      pkCols.value = pk || [];
      columnsMeta.value = cols || [];
      if (!pkCols.value.length) {
        GlassMessage.warning("未检测到主键，行编辑/删除将不可用");
      }
    });
  } else if (selectedConnId.value) {
    dbApi.listColumns(selectedConnId.value, database, name).catch(() => []).then((c) => {
      columnsMeta.value = c || [];
    });
  }
}

async function loadTableData() {
  if (!activeTable.value || !selectedConnId.value) return;
  tableLoading.value = true;
  try {
    const res = await dbApi.readTable({
      connId: selectedConnId.value,
      database: activeTable.value.database,
      table: activeTable.value.name,
      page: tablePage.value,
      pageSize: tablePageSize.value,
      orderBy: tableSort.value?.prop,
      order: tableSort.value?.order,
    });
    tableResult.value = res;
  } catch (e: any) {
    GlassMessage.error(e?.message || "读取表数据失败");
  } finally {
    tableLoading.value = false;
  }
}

function onPageChange(p: number) {
  tablePage.value = p;
  loadTableData();
}
function onSortChange({ prop, order }: { prop: string; order: string | null }) {
  if (!order) {
    tableSort.value = null;
  } else {
    tableSort.value = { prop, order: order === "descending" ? "DESC" : "ASC" };
  }
  loadTableData();
}

// ===================== 表结构 + CRUD =====================
const structureRows = computed(() => columnsMeta.value);

function getPkPairs(row: Record<string, any>): { name: string; value: any }[] {
  return pkCols.value.map((name) => ({ name, value: row ? row[name] : null }));
}

function openAdd() {
  if (!activeTable.value || !selectedConnId.value) return;
  if (tableIsView.value) {
    GlassMessage.warning("视图不支持直接编辑");
    return;
  }
  if (!columnsMeta.value.length) {
    GlassMessage.warning("字段元数据未加载，请稍候");
    return;
  }
  editMode.value = "add";
  editPk.value = [];
  editRow.value = undefined;
  editVisible.value = true;
}

function openRowEdit(row: Record<string, any>) {
  if (!activeTable.value || !selectedConnId.value) return;
  if (!pkCols.value.length) {
    GlassMessage.warning("未检测到主键，无法编辑（可在编辑器中写 UPDATE）");
    return;
  }
  editMode.value = "edit";
  editPk.value = getPkPairs(row);
  editRow.value = row;
  editVisible.value = true;
}

async function onRowSaved() {
  editVisible.value = false;
  GlassMessage.success("操作成功");
  await loadTableData();
}

function askDeleteRow(row: Record<string, any>) {
  if (!pkCols.value.length) {
    GlassMessage.warning("未检测到主键，无法删除（可在编辑器中写 DELETE）");
    return;
  }
  rowConfirmTarget.value = row;
  rowConfirmVisible.value = true;
}
async function doDeleteRow() {
  const row = rowConfirmTarget.value;
  rowConfirmVisible.value = false;
  if (!row || !activeTable.value || !selectedConnId.value) return;
  try {
    const res = await dbApi.deleteRow({
      connId: selectedConnId.value,
      database: activeTable.value.database,
      table: activeTable.value.name,
      pk: getPkPairs(row),
    });
    GlassMessage.success(`已删除 ${res.affected} 行`);
    await loadTableData();
  } catch (e: any) {
    GlassMessage.error(e?.message || "删除失败");
  }
}

function openImport() {
  if (!activeTable.value || !selectedConnId.value || tableIsView.value) {
    GlassMessage.warning("视图不支持导入");
    return;
  }
  if (!columnsMeta.value.length) {
    GlassMessage.warning("字段元数据未加载，请稍候");
    return;
  }
  importVisible.value = true;
}
async function onImported() {
  importVisible.value = false;
  GlassMessage.success("导入完成");
  await loadTableData();
}

function openSqlImport() {
  if (!selectedConnId.value) {
    GlassMessage.warning("请先选择连接");
    return;
  }
  sqlImportVisible.value = true;
}
async function onSqlImported() {
  sqlImportVisible.value = false;
  GlassMessage.success("SQL 执行完成");
  if (activeTable.value) await loadTableData();
}

// ===================== 常用 SQL 弹窗 =====================
const ICONS: Record<string, string> = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
  star: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><polygon points="12 2 15.1 8.6 22 9.3 17 14 18.2 21 12 17.3 5.8 21 7 14 2 9.3 8.9 8.6"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
};

interface SqlTpl {
  id: string;
  cat: string;
  name: string;
  sql: string;
}

const BUILTIN_SQL: SqlTpl[] = [
  { id: "b1", cat: "查询", name: "查询全部（限制条数）", sql: "SELECT * FROM table_name LIMIT 100;" },
  { id: "b2", cat: "查询", name: "条件查询", sql: "SELECT * FROM table_name\nWHERE column = 'value'\nORDER BY id DESC\nLIMIT 100;" },
  { id: "b3", cat: "查询", name: "模糊查询", sql: "SELECT * FROM table_name\nWHERE column LIKE '%keyword%';" },
  { id: "b4", cat: "查询", name: "分组统计", sql: "SELECT column, COUNT(*) AS cnt\nFROM table_name\nGROUP BY column\nORDER BY cnt DESC;" },
  { id: "b5", cat: "查询", name: "多表连接", sql: "SELECT a.*, b.name\nFROM table_a a\nJOIN table_b b ON a.id = b.a_id\nWHERE a.status = 1;" },
  { id: "b6", cat: "查询", name: "分页查询", sql: "SELECT * FROM table_name\nORDER BY id\nLIMIT 20 OFFSET 0;" },
  { id: "b7", cat: "写入", name: "插入单行", sql: "INSERT INTO table_name (col1, col2)\nVALUES ('v1', 'v2');" },
  { id: "b8", cat: "写入", name: "批量插入", sql: "INSERT INTO table_name (col1, col2) VALUES\n  ('v1', 'v2'),\n  ('v3', 'v4');" },
  { id: "b9", cat: "写入", name: "更新", sql: "UPDATE table_name\nSET col1 = 'new'\nWHERE id = 1;" },
  { id: "b10", cat: "写入", name: "删除", sql: "DELETE FROM table_name\nWHERE id = 1;" },
  { id: "b11", cat: "结构", name: "创建表", sql: "CREATE TABLE table_name (\n  id INTEGER PRIMARY KEY AUTO_INCREMENT,\n  name VARCHAR(100) NOT NULL,\n  created_at DATETIME DEFAULT CURRENT_TIMESTAMP\n);" },
  { id: "b12", cat: "结构", name: "新增字段", sql: "ALTER TABLE table_name\nADD COLUMN col_name VARCHAR(50);" },
  { id: "b13", cat: "结构", name: "创建索引", sql: "CREATE INDEX idx_name ON table_name (col_name);" },
  { id: "b14", cat: "结构", name: "查看字段", sql: "DESCRIBE table_name;" },
  { id: "b15", cat: "结构", name: "删除字段", sql: "ALTER TABLE table_name\nDROP COLUMN col_name;" },
  { id: "b16", cat: "结构", name: "修改字段类型", sql: "ALTER TABLE table_name\nMODIFY COLUMN col_name VARCHAR(200) NOT NULL;" },
  { id: "b17", cat: "结构", name: "重命名字段", sql: "ALTER TABLE table_name\nCHANGE old_col new_col VARCHAR(100);" },
  { id: "b18", cat: "结构", name: "删除表", sql: "DROP TABLE IF EXISTS table_name;" },
  { id: "b19", cat: "结构", name: "重命名表", sql: "RENAME TABLE old_name TO new_name;" },
  { id: "b20", cat: "结构", name: "创建唯一索引", sql: "CREATE UNIQUE INDEX idx_unique ON table_name (col_name);" },
  { id: "b21", cat: "结构", name: "删除索引", sql: "DROP INDEX idx_name ON table_name;" },
  { id: "b22", cat: "约束", name: "添加主键", sql: "ALTER TABLE table_name\nADD PRIMARY KEY (id);" },
  { id: "b23", cat: "约束", name: "添加外键", sql: "ALTER TABLE table_name\nADD CONSTRAINT fk_name\nFOREIGN KEY (col_id) REFERENCES other_table(id);" },
  { id: "b24", cat: "约束", name: "添加唯一约束", sql: "ALTER TABLE table_name\nADD CONSTRAINT uk_name UNIQUE (col_name);" },
  { id: "b25", cat: "约束", name: "添加检查约束", sql: "ALTER TABLE table_name\nADD CONSTRAINT chk_name CHECK (age >= 0);" },
  { id: "b26", cat: "约束", name: "删除约束", sql: "ALTER TABLE table_name\nDROP CONSTRAINT constraint_name;" },
  { id: "b27", cat: "视图", name: "创建视图", sql: "CREATE VIEW view_name AS\nSELECT id, name\nFROM table_name\nWHERE status = 1;" },
  { id: "b28", cat: "视图", name: "修改视图", sql: "CREATE OR REPLACE VIEW view_name AS\nSELECT id, name, created_at\nFROM table_name\nWHERE status = 1;" },
  { id: "b29", cat: "视图", name: "删除视图", sql: "DROP VIEW IF EXISTS view_name;" },
  { id: "b30", cat: "存储过程", name: "创建存储过程", sql: "DELIMITER //\nCREATE PROCEDURE proc_name(IN p_id INT)\nBEGIN\n  SELECT * FROM table_name\n  WHERE id = p_id;\nEND //\nDELIMITER ;" },
  { id: "b31", cat: "存储过程", name: "调用存储过程", sql: "CALL proc_name(1);" },
  { id: "b32", cat: "存储过程", name: "带变量的过程", sql: "DELIMITER //\nCREATE PROCEDURE proc_stat(IN p_status INT)\nBEGIN\n  DECLARE cnt INT DEFAULT 0;\n  SELECT COUNT(*) INTO cnt FROM table_name\n  WHERE status = p_status;\n  SELECT cnt AS total;\nEND //\nDELIMITER ;" },
  { id: "b33", cat: "存储过程", name: "删除存储过程", sql: "DROP PROCEDURE IF EXISTS proc_name;" },
  { id: "b34", cat: "触发器", name: "创建插入前触发器", sql: "DELIMITER //\nCREATE TRIGGER trg_before_insert\nBEFORE INSERT ON table_name\nFOR EACH ROW\nBEGIN\n  SET NEW.created_at = NOW();\nEND //\nDELIMITER ;" },
  { id: "b35", cat: "触发器", name: "创建更新后触发器", sql: "DELIMITER //\nCREATE TRIGGER trg_after_update\nAFTER UPDATE ON table_name\nFOR EACH ROW\nBEGIN\n  INSERT INTO log_table (tbl, op, op_time)\n  VALUES ('table_name', 'update', NOW());\nEND //\nDELIMITER ;" },
  { id: "b36", cat: "触发器", name: "删除触发器", sql: "DROP TRIGGER IF EXISTS trg_name;" },
  { id: "b37", cat: "函数", name: "创建函数", sql: "DELIMITER //\nCREATE FUNCTION fn_full_name(p_id INT)\nRETURNS VARCHAR(200)\nDETERMINISTIC\nBEGIN\n  DECLARE r VARCHAR(200);\n  SELECT CONCAT(first_name, ' ', last_name)\n  INTO r FROM users WHERE id = p_id;\n  RETURN r;\nEND //\nDELIMITER ;" },
  { id: "b38", cat: "函数", name: "删除函数", sql: "DROP FUNCTION IF EXISTS fn_name;" },
  { id: "b39", cat: "事件", name: "创建定时事件", sql: "CREATE EVENT evt_daily\nON SCHEDULE EVERY 1 DAY\nSTARTS CURRENT_TIMESTAMP\nDO\n  DELETE FROM log_table WHERE created_at < DATE_SUB(NOW(), INTERVAL 30 DAY);" },
  { id: "b40", cat: "事件", name: "删除事件", sql: "DROP EVENT IF EXISTS evt_name;" },
  { id: "b41", cat: "事务", name: "事务控制", sql: "START TRANSACTION;\n  UPDATE accounts SET balance = balance - 100 WHERE id = 1;\n  UPDATE accounts SET balance = balance + 100 WHERE id = 2;\nCOMMIT;\n-- ROLLBACK;  -- 出错时回滚" },
  { id: "b42", cat: "高级查询", name: "CASE WHEN 条件", sql: "SELECT id, name,\n  CASE\n    WHEN age < 18 THEN '未成年'\n    WHEN age < 60 THEN '成年'\n    ELSE '老年'\n  END AS age_level\nFROM table_name;" },
  { id: "b43", cat: "高级查询", name: "窗口函数排名", sql: "SELECT id, name, score,\n  ROW_NUMBER() OVER (ORDER BY score DESC) AS rn,\n  RANK() OVER (ORDER BY score DESC) AS rk\nFROM table_name;" },
  { id: "b44", cat: "高级查询", name: "分组Top N", sql: "SELECT * FROM (\n  SELECT *, ROW_NUMBER() OVER (\n    PARTITION BY category ORDER BY price DESC\n  ) AS rn FROM products\n) t\nWHERE rn <= 3;" },
  { id: "b45", cat: "高级查询", name: "子查询 EXISTS", sql: "SELECT * FROM table_a a\nWHERE EXISTS (\n  SELECT 1 FROM table_b b\n  WHERE b.a_id = a.id\n);" },
  { id: "b46", cat: "高级查询", name: "公用表表达式 CTE", sql: "WITH cte AS (\n  SELECT category, AVG(price) AS avg_price\n  FROM products GROUP BY category\n)\nSELECT * FROM cte WHERE avg_price > 100;" },
  { id: "b47", cat: "高级查询", name: "自连接", sql: "SELECT a.name, b.name AS manager\nFROM employees a\nLEFT JOIN employees b ON a.manager_id = b.id;" },
  { id: "b48", cat: "数据库", name: "创建数据库", sql: "CREATE DATABASE db_name\nCHARACTER SET utf8mb4\nCOLLATE utf8mb4_unicode_ci;" },
  { id: "b49", cat: "数据库", name: "删除数据库", sql: "DROP DATABASE IF EXISTS db_name;" },
  { id: "b50", cat: "数据库", name: "查看所有表", sql: "SHOW TABLES;" },
  { id: "b51", cat: "数据库", name: "查看建表语句", sql: "SHOW CREATE TABLE table_name;" },
  { id: "b52", cat: "数据库", name: "查看进程/状态", sql: "SHOW PROCESSLIST;\n-- SHOW TABLE STATUS;   -- 表状态" },
];

const sqlModalVisible = ref(false);
const sqlTab = ref<"all" | "fav">("all");
const sqlSearch = ref("");
const sqlCat = ref("");
const showSqlAddForm = ref(false);
const sqlAddForm = ref({ cat: "", name: "", sql: "" });

const favSqls = ref<string[]>([]);
const userSqls = ref<SqlTpl[]>([]);

function loadSqlStore() {
  try {
    const f = localStorage.getItem("sqlFavSqls");
    if (f) favSqls.value = JSON.parse(f);
  } catch (e) { /* ignore */ }
  try {
    const u = localStorage.getItem("sqlUserSqls");
    if (u) userSqls.value = JSON.parse(u);
  } catch (e) { /* ignore */ }
}
function persistSqlFav() {
  try { localStorage.setItem("sqlFavSqls", JSON.stringify(favSqls.value)); } catch (e) { /* ignore */ }
}
function isSqlFav(id: string) {
  return favSqls.value.includes(id);
}
function toggleSqlFav(id: string) {
  const s = new Set(favSqls.value);
  if (s.has(id)) s.delete(id);
  else s.add(id);
  favSqls.value = Array.from(s);
  persistSqlFav();
}
function addUserSql() {
  if (!sqlAddForm.value.cat || !sqlAddForm.value.name || !sqlAddForm.value.sql) {
    GlassMessage.warning("请填写分类/名称/SQL");
    return;
  }
  const id = "u-" + Date.now();
  userSqls.value = [
    ...userSqls.value,
    { id, cat: sqlAddForm.value.cat, name: sqlAddForm.value.name, sql: sqlAddForm.value.sql },
  ];
  try { localStorage.setItem("sqlUserSqls", JSON.stringify(userSqls.value)); } catch (e) { /* ignore */ }
  sqlAddForm.value = { cat: "", name: "", sql: "" };
  showSqlAddForm.value = false;
  GlassMessage.success("已添加 SQL");
}

const allSqlCats = computed(() => {
  const set = new Set<string>();
  for (const c of BUILTIN_SQL) set.add(c.cat);
  for (const c of userSqls.value) set.add(c.cat);
  return Array.from(set);
});

const filteredSqls = computed(() => {
  const all = [...BUILTIN_SQL, ...userSqls.value];
  const q = sqlSearch.value.trim().toLowerCase();
  return all.filter((c) => {
    if (sqlTab.value === "fav" && !isSqlFav(c.id)) return false;
    if (sqlCat.value && c.cat !== sqlCat.value) return false;
    if (q && !(c.name.toLowerCase().includes(q) || c.sql.toLowerCase().includes(q))) return false;
    return true;
  });
});

function copySql(sql: string) {
  navigator.clipboard?.writeText(sql).then(
    () => GlassMessage.success("已复制 SQL"),
    () => GlassMessage.error("复制失败")
  );
}

function insertSql(sql: string) {
  const el = editorRef.value;
  if (el) {
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const before = sqlText.value.slice(0, start);
    const after = sqlText.value.slice(end);
    sqlText.value = before + sql + after;
    const caret = start + sql.length;
    nextTick(() => {
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  } else {
    sqlText.value += (sqlText.value && !sqlText.value.endsWith("\n") ? "\n" : "") + sql;
  }
  sqlModalVisible.value = false;
  GlassMessage.success("已插入到编辑器");
}

onMounted(() => {
  loadSqlStore();
});


async function copyDdl() {
  if (!activeTable.value || !selectedConnId.value) return;
  structureLoading.value = true;
  try {
    const res = await dbApi.ddl(
      selectedConnId.value,
      activeTable.value.database,
      activeTable.value.name
    );
    await navigator.clipboard.writeText(res.ddl);
    GlassMessage.success("建表 SQL 已复制");
  } catch (e: any) {
    GlassMessage.error(e?.message || "获取建表语句失败");
  } finally {
    structureLoading.value = false;
  }
}

function exportCsv() {
  if (!tableResult.value) {
    GlassMessage.warning("暂无可导出的数据");
    return;
  }
  const cols = tableResult.value.columns;
  const rows = tableTableData.value;
  const esc = (v: any) => {
    if (v === null || v === undefined) return "";
    const s = String(v);
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  const lines = [cols.join(",")];
  for (const r of rows) {
    lines.push(cols.map((c) => esc(r[c])).join(","));
  }
  const blob = new Blob(["\ufeff" + lines.join("\n")], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${activeTable.value?.name || "export"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  GlassMessage.success("已导出当前页数据");
}

// 按方言引用标识符
function qiIdent(name: string): string {
  const t = currentDbType.value;
  const n = String(name);
  if (t === "mysql") return "`" + n.replace(/`/g, "``") + "`";
  if (t === "sqlserver") return "[" + n.replace(/]/g, "") + "]";
  return '"' + n.replace(/"/g, '""') + '"';
}
// 格式化 SQL 字面值（NULL / 数值 / 布尔 / 字符串）
function sqlLiteral(v: any): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "number") return Number.isFinite(v) ? String(v) : "NULL";
  if (typeof v === "boolean") return v ? "1" : "0";
  const s = v instanceof Date ? v.toISOString() : String(v);
  return "'" + s.replace(/'/g, "''") + "'";
}

function exportSql() {
  if (!tableResult.value || !activeTable.value) {
    GlassMessage.warning("暂无可导出的数据");
    return;
  }
  const cols = tableResult.value.columns;
  const rows = tableTableData.value;
  const qTable = qiIdent(activeTable.value.name);
  const qCols = cols.map((c) => qiIdent(c)).join(", ");
  const lines: string[] = [];
  for (const r of rows) {
    const vals = cols.map((c) => sqlLiteral(r[c])).join(", ");
    lines.push(`INSERT INTO ${qTable} (${qCols}) VALUES (${vals});`);
  }
  if (!lines.length) {
    GlassMessage.warning("当前页没有数据可导出");
    return;
  }
  const blob = new Blob([lines.join("\n")], { type: "text/sql;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${activeTable.value.name}.sql`;
  a.click();
  URL.revokeObjectURL(url);
  GlassMessage.success(`已导出 ${lines.length} 条 INSERT 语句`);
}
</script>

<style scoped>
.sql-client {
  display: flex;
  height: 100%;
  width: 100%;
  gap: 12px;
  padding: 12px;
  box-sizing: border-box;
}

/* 玻璃卡片 */
.glass-card {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 18px;
  box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.75), 0 8px 32px rgba(0, 0, 0, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.85);
}

/* 侧边栏 */
.sc-sidebar {
  width: 290px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  padding: 12px;
  overflow: hidden;
}
.side-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.side-title {
  font-size: 14px;
  font-weight: 650;
  color: #1d1d1f;
}
.side-actions {
  display: flex;
  gap: 4px;
}
.mini-btn {
  width: 26px;
  height: 26px;
  border: none;
  border-radius: 7px;
  background: rgba(120, 120, 128, 0.12);
  color: #007aff;
  cursor: pointer;
  font-size: 14px;
  transition: all 0.18s;
}
.mini-btn:hover {
  background: rgba(0, 122, 255, 0.18);
}

.conn-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-height: 38%;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 122, 255, 0.35) transparent;
}
.conn-list::-webkit-scrollbar {
  width: 8px;
}
.conn-list::-webkit-scrollbar-track {
  background: transparent;
  border-radius: 8px;
}
.conn-list::-webkit-scrollbar-thumb {
  background: rgba(0, 122, 255, 0.32);
  border-radius: 8px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.conn-list::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 122, 255, 0.55);
  background-clip: content-box;
}
.conn-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 8px;
  border-radius: 11px;
  background: rgba(118, 118, 128, 0.07);
  cursor: pointer;
  transition: all 0.18s;
}
.conn-item:hover {
  background: rgba(118, 118, 128, 0.13);
}
.conn-item.active {
  background: rgba(0, 122, 255, 0.14);
  box-shadow: inset 0 0 0 1px rgba(0, 122, 255, 0.4);
}
.conn-badge {
  flex-shrink: 0;
  width: 34px;
  height: 34px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
  font-weight: 700;
  color: #fff;
}
.badge-sqlite { background: #007aff; }
.badge-mysql { background: #00758f; }
.badge-postgresql { background: #336791; }
.badge-sqlserver { background: #cc2927; }
.badge-oracle { background: #f29111; }
.conn-main {
  flex: 1;
  min-width: 0;
}
.conn-name {
  font-size: 13px;
  font-weight: 600;
  color: #1d1d1f;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.conn-sub {
  font-size: 11px;
  color: rgba(60, 60, 67, 0.5);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.conn-ops {
  display: flex;
  gap: 2px;
  opacity: 0;
  transition: opacity 0.15s;
}
.conn-item:hover .conn-ops {
  opacity: 1;
}
.icon-btn {
  width: 24px;
  height: 24px;
  border: none;
  border-radius: 6px;
  background: rgba(120, 120, 128, 0.14);
  color: #555;
  cursor: pointer;
  font-size: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.icon-btn:hover { background: rgba(120, 120, 128, 0.24); }
.icon-btn.danger:hover { background: rgba(255, 59, 48, 0.18); color: #ff3b30; }
.conn-empty {
  text-align: center;
  color: rgba(60, 60, 67, 0.4);
  font-size: 12px;
  padding: 14px 0;
}
.conn-empty .tip { font-size: 11px; color: rgba(60, 60, 67, 0.3); }

/* 树 */
.tree-wrap {
  margin-top: 8px;
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border-top: 1px solid rgba(120, 120, 128, 0.15);
  padding-top: 8px;
}
.tree-search {
  margin-bottom: 6px;
}
.tree-search-input {
  width: 100%;
  box-sizing: border-box;
  padding: 6px 10px;
  border: none;
  border-radius: 9px;
  background: rgba(118, 118, 128, 0.1);
  font-size: 12px;
  outline: none;
  color: #1d1d1f;
}
.tree-search-input:focus {
  box-shadow: 0 0 0 2px rgba(0, 122, 255, 0.2);
}
.db-tree {
  flex: 1;
  overflow-y: auto;
  background: transparent;
}
.tree-node {
  display: flex;
  align-items: center;
  gap: 6px;
}
.tn-badge {
  flex-shrink: 0;
  width: 18px;
  height: 18px;
  border-radius: 5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  font-weight: 700;
  color: #fff;
}
.tn-database { background: #007aff; }
.tn-table { background: #007aff; }
.tn-view { background: #34c759; }
.tn-column { background: rgba(120, 120, 128, 0.5); }
.tn-label {
  font-size: 12.5px;
  color: #1d1d1f;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* 主区域 */
.sc-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  border-radius: 18px;
  box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.75), 0 8px 32px rgba(0, 0, 0, 0.06),
    inset 0 1px 0 rgba(255, 255, 255, 0.85);
  overflow: hidden;
}
.sc-tabs {
  display: flex;
  flex-direction: column;
  height: 100%;
}
.sc-tabs :deep(.el-tabs__header) {
  margin: 0;
  padding: 8px 12px 0 12px;
}
.sc-tabs :deep(.el-tabs__content) {
  flex: 1;
  overflow: hidden;
}
.sc-tabs :deep(.el-tab-pane) {
  height: 100%;
}

.query-pane,
.data-pane {
  height: 100%;
  display: flex;
  flex-direction: column;
  padding: 10px 12px;
  box-sizing: border-box;
}

/* 编辑器 */
.editor-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.ctx-info {
  font-size: 12px;
  color: rgba(60, 60, 67, 0.6);
  font-weight: 500;
}
.bar-actions {
  display: flex;
  gap: 8px;
}
.run-btn {
  border: none;
  border-radius: 10px;
  padding: 7px 14px;
  background: linear-gradient(135deg, #007aff, #4da3ff);
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 6px;
}
.run-btn:disabled { opacity: 0.6; cursor: default; }
.kbd {
  font-size: 10px;
  background: rgba(255, 255, 255, 0.25);
  padding: 1px 5px;
  border-radius: 5px;
}
.ghost-btn {
  border: none;
  border-radius: 10px;
  padding: 7px 12px;
  background: rgba(120, 120, 128, 0.12);
  color: #444;
  font-size: 12.5px;
  cursor: pointer;
}
.ghost-btn:hover { background: rgba(120, 120, 128, 0.2); }

.sql-editor {
  flex-shrink: 0;
  height: 180px;
  resize: none;
  padding: 12px;
  border: none;
  border-radius: 13px;
  background: rgba(118, 118, 128, 0.08);
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  font-size: 13px;
  line-height: 1.6;
  outline: none;
  color: #1d1d1f;
}
.sql-editor:focus {
  box-shadow: 0 0 0 3px rgba(0, 122, 255, 0.12);
}

/* SQL 自动联想弹窗 */
.editor-wrap {
  position: relative;
}
.suggest-pop {
  position: absolute;
  z-index: 60;
  min-width: 210px;
  max-height: 240px;
  overflow-y: auto;
  background: #fff;
  border: 1px solid rgba(0, 0, 0, 0.08);
  border-radius: 10px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.16);
  padding: 4px;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 122, 255, 0.35) transparent;
}
.suggest-pop::-webkit-scrollbar {
  width: 8px;
}
.suggest-pop::-webkit-scrollbar-track {
  background: transparent;
  border-radius: 8px;
}
.suggest-pop::-webkit-scrollbar-thumb {
  background: rgba(0, 122, 255, 0.28);
  border-radius: 8px;
  border: 2px solid #fff;
}
.suggest-pop::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 122, 255, 0.5);
}
.suggest-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 5px 9px;
  border-radius: 7px;
  cursor: pointer;
  font-size: 13px;
  color: #1d1d1f;
}
.suggest-item.active {
  background: rgba(0, 122, 255, 0.14);
}
.si-badge {
  flex: 0 0 auto;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  border-radius: 5px;
  color: #fff;
}
.si-kw { background: #5856d6; }
.si-table { background: #007aff; }
.si-view { background: #34c759; }
.si-col { background: #ff9500; }
.si-label {
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
}

/* 常用 SQL 弹窗（仿常用命令） */
:deep(.cmd-modal) {
  max-width: 760px;
}
:deep(.cmd-modal) .modal-content {
  min-width: 0;
  max-height: 70vh;
}
.btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  border-radius: 9px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  background: #fff;
  color: #444;
  font-size: 13px;
  cursor: pointer;
}
.btn-sm {
  padding: 5px 10px;
  font-size: 12px;
}
.btn-primary {
  background: #007aff;
  border-color: #007aff;
  color: #fff;
}
.btn-primary:hover {
  background: #0066d6;
}
.sql-add-btn {
  color: #007aff;
  border-color: rgba(0, 122, 255, 0.35);
}
.cmd-toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}
.cmd-tabs {
  display: flex;
  gap: 4px;
  background: rgba(0, 122, 255, 0.08);
  border-radius: 10px;
  padding: 3px;
}
.cmd-tab {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 5px 12px;
  border: none;
  background: transparent;
  color: #666;
  font-size: 13px;
  border-radius: 8px;
  cursor: pointer;
}
.cmd-tab.active {
  background: #fff;
  color: #007aff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
}
.cmd-tab .ico {
  width: 13px;
  height: 13px;
  color: #f0b429;
}
.cmd-search {
  flex: 1;
  min-width: 120px;
  padding: 7px 12px;
  border-radius: 10px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  font-size: 13px;
  outline: none;
  background: #fff;
}
.cmd-search:focus {
  border-color: #007aff;
}
.cmd-add {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  margin-bottom: 10px;
  background: rgba(0, 122, 255, 0.06);
  border-radius: 10px;
}
.f-input {
  padding: 7px 11px;
  border-radius: 9px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  font-size: 13px;
  outline: none;
  background: #fff;
  font-family: inherit;
}
.f-input:focus {
  border-color: #007aff;
}
.f-textarea {
  resize: vertical;
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
}
.cmd-cats {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}
.cat-chip {
  padding: 4px 12px;
  border-radius: 999px;
  border: 1px solid rgba(0, 0, 0, 0.1);
  background: #fff;
  font-size: 12px;
  color: #555;
  cursor: pointer;
}
.cat-chip.active {
  background: #007aff;
  color: #fff;
  border-color: #007aff;
}
.cmd-list {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  max-height: 56vh;
  overflow-y: auto;
  padding-right: 4px;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 122, 255, 0.35) transparent;
}
.cmd-list::-webkit-scrollbar {
  width: 8px;
}
.cmd-list::-webkit-scrollbar-track {
  background: transparent;
}
.cmd-list::-webkit-scrollbar-thumb {
  background: rgba(0, 122, 255, 0.32);
  border-radius: 6px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.cmd-list::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 122, 255, 0.55);
  background-clip: content-box;
}
.cmd-card {
  background: rgba(255, 255, 255, 0.7);
  border: 1px solid rgba(0, 0, 0, 0.06);
  border-radius: 12px;
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.cmd-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}
.cmd-name {
  font-size: 13px;
  font-weight: 600;
  color: #1d1d1f;
}
.cmd-cat {
  font-size: 11px;
  color: #007aff;
  background: rgba(0, 122, 255, 0.1);
  padding: 1px 8px;
  border-radius: 999px;
  flex-shrink: 0;
}
.cmd-code {
  margin: 0;
  font-family: Consolas, "Courier New", monospace;
  font-size: 12px;
  color: #2d2d2d;
  background: #f5f6f8;
  border-radius: 8px;
  padding: 8px 10px;
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 90px;
  overflow-y: auto;
  scrollbar-width: thin;
  scrollbar-color: rgba(0, 0, 0, 0.22) transparent;
}
.cmd-code::-webkit-scrollbar {
  width: 7px;
  height: 7px;
}
.cmd-code::-webkit-scrollbar-track {
  background: transparent;
}
.cmd-code::-webkit-scrollbar-thumb {
  background: rgba(0, 0, 0, 0.18);
  border-radius: 6px;
  border: 2px solid transparent;
  background-clip: content-box;
}
.cmd-code::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 0, 0, 0.34);
  background-clip: content-box;
}
.cmd-ops {
  display: flex;
  gap: 6px;
}
.cmd-ops .mini-btn {
  flex: 1 1 auto;
  justify-content: center;
  width: auto;
}
.mini-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  border-radius: 8px;
  border: 1px solid rgba(0, 0, 0, 0.08);
  background: #fff;
  color: #555;
  font-size: 12px;
  cursor: pointer;
  white-space: nowrap;
}
.mini-btn:hover {
  background: rgba(0, 122, 255, 0.1);
  color: #007aff;
}
.mini-btn .ico {
  width: 13px;
  height: 13px;
}
.mini-btn.fav {
  color: #f0b429;
  border-color: rgba(240, 180, 41, 0.4);
}
.mini-btn.fav .ico {
  color: #f0b429;
}
.cmd-empty {
  grid-column: 1 / -1;
  text-align: center;
  color: #999;
  padding: 30px 0;
  font-size: 13px;
}

/* 结果区 */
.result-area {
  flex: 1;
  display: flex;
  flex-direction: column;
  margin-top: 10px;
  min-height: 0;
}
.result-bar {
  display: flex;
  gap: 14px;
  font-size: 12px;
  color: rgba(60, 60, 67, 0.6);
  padding: 4px 2px;
}
.result-bar .warn { color: #ff9500; }
.result-err {
  margin: 6px 0;
  padding: 8px 11px;
  border-radius: 9px;
  font-size: 12px;
  color: #d70015;
  background: rgba(255, 59, 48, 0.09);
  white-space: pre-wrap;
  word-break: break-word;
}
.grid-wrap {
  flex: 1;
  min-height: 0;
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid rgba(120, 120, 128, 0.18);
}
.grid-loading,
.grid-empty {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(60, 60, 67, 0.35);
  font-size: 13px;
}

/* 数据面板 */
.data-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
}
.data-title { font-size: 13px; color: rgba(60, 60, 67, 0.7); }
.data-title b { color: #1d1d1f; }
.tag-view {
  margin-left: 6px;
  font-size: 10px;
  font-weight: 600;
  color: #34c759;
  background: rgba(52, 199, 89, 0.14);
  border-radius: 5px;
  padding: 1px 6px;
  vertical-align: middle;
}
.data-meta { font-size: 12px; color: rgba(60, 60, 67, 0.5); }
.data-toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}
.row-ops {
  display: flex;
  gap: 4px;
}
.op-btn {
  border: none;
  border-radius: 6px;
  padding: 3px 9px;
  font-size: 12px;
  cursor: pointer;
  background: rgba(0, 122, 255, 0.12);
  color: #007aff;
  transition: all 0.15s;
}
.op-btn:hover { background: rgba(0, 122, 255, 0.22); }
.op-btn.danger {
  background: rgba(255, 59, 48, 0.1);
  color: #ff3b30;
}
.op-btn.danger:hover { background: rgba(255, 59, 48, 0.2); }
.pager {
  flex-shrink: 0;
  display: flex;
  justify-content: flex-end;
  padding-top: 8px;
}

/* 占位 */
.placeholder {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: rgba(60, 60, 67, 0.4);
  gap: 10px;
  padding: 10px;
}
.placeholder.small { font-size: 13px; }
.ph-icon { font-size: 40px; opacity: 0.5; }

/* 删除确认弹窗 */
.confirm-text {
  font-size: 13.5px;
  color: #1d1d1f;
  line-height: 1.7;
  padding: 4px 2px;
}
.confirm-text b { color: #ff3b30; }
.confirm-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 0 4px;
}
.cd-btn {
  border: none;
  border-radius: 9px;
  padding: 8px 16px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  background: rgba(120, 120, 128, 0.14);
  color: #444;
  transition: all 0.18s;
}
.cd-btn:hover { background: rgba(120, 120, 128, 0.24); }
.cd-danger {
  background: rgba(255, 59, 48, 0.12);
  color: #ff3b30;
}
.cd-danger:hover { background: rgba(255, 59, 48, 0.2); }
</style>
