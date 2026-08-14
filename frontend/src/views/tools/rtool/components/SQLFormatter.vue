<template>
  <TwoPage title="SQL 格式化器">
    <template #left>
      <div class="sql-left">
        <div class="glass-card">
          <div class="card-topbar">
            <span class="card-label">输入</span>
            <div class="top-actions">
              <button
                class="icon-btn paste-btn"
                @click="pasteFromClipboard"
                title="粘贴"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <rect x="9" y="9" width="13" height="13" rx="2" />
                  <path
                    d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"
                  />
                </svg>
              </button>
              <button
                class="icon-btn clear-btn"
                v-if="input"
                @click="
                  input = '';
                  output = '';
                  stats = '';
                "
                title="清空"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>
          </div>

          <!-- 操作按钮（分段风格） -->
          <div
            class="seg-ctrl"
            :style="{ '--idx': lastAction === 'compress' ? 1 : 0 }"
          >
            <button
              :class="{ on: lastAction !== 'compress' || !lastAction }"
              @click="format"
            >
              格式化
            </button>
            <button
              :class="{ on: lastAction === 'compress' }"
              @click="compress"
            >
              压缩
            </button>
            <span class="seg-pill"></span>
          </div>

          <textarea
            v-model="input"
            class="sql-area"
            placeholder="输入 SQL 语句...&#10;例如: SELECT id,name FROM users WHERE age&gt;18 ORDER BY id DESC LIMIT 10"
            spellcheck="false"
          ></textarea>

          <Transition name="err-slide">
            <div class="error-bar" v-if="error">{{ error }}</div>
          </Transition>

          <div class="area-footer" v-if="input">{{ input.length }} 字符</div>
        </div>
      </div>
    </template>

    <template #right>
      <div class="sql-right">
        <div class="glass-card result-card">
          <div class="card-topbar">
            <span class="card-label">输出</span>
            <button
              v-if="output"
              class="icon-btn copy-btn"
              @click="copyOutput"
              title="复制结果"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
              >
                <rect x="9" y="9" width="13" height="13" rx="2" />
                <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
              </svg>
            </button>
          </div>
          <textarea
            readonly
            :value="output"
            class="sql-area output-area"
            placeholder="-- 结果将显示在这里 --"
          ></textarea>

          <!-- 统计信息 -->
          <div class="stats-bar" v-if="stats">
            <div class="stat-item">
              <svg
                width="13"
                height="13"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#6c5ce7"
                stroke-width="2"
              >
                <path
                  d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"
                />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
              {{ stats }}
            </div>
          </div>

          <!-- 空状态 -->
          <div v-if="!output && !error" class="empty-state">
            <svg
              width="40"
              height="40"
              viewBox="0 0 24 24"
              fill="none"
              stroke="rgba(60,60,67,0.15)"
              stroke-width="1.5"
            >
              <ellipse cx="12" cy="5" rx="9" ry="3" />
              <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
              <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
            </svg>
            <p>输入 SQL 后<br />点击「格式化」或「压缩」</p>
          </div>

          <!-- 说明条 -->
          <div class="info-chip">自动大写关键字 · 支持缩进与多行格式化</div>
        </div>
      </div>
    </template>
  </TwoPage>
</template>

<script setup lang="ts">
import { ref } from "vue";
import TwoPage from "../../../../components/twoPage/index.vue";

const input = ref("");
const output = ref("");
const error = ref("");
const stats = ref("");
const lastAction = ref("");

const keywords = [
  "SELECT",
  "FROM",
  "WHERE",
  "AND",
  "OR",
  "INSERT",
  "INTO",
  "VALUES",
  "UPDATE",
  "SET",
  "DELETE",
  "CREATE",
  "TABLE",
  "ALTER",
  "DROP",
  "INDEX",
  "JOIN",
  "LEFT",
  "RIGHT",
  "INNER",
  "OUTER",
  "ON",
  "AS",
  "ORDER",
  "BY",
  "GROUP",
  "HAVING",
  "LIMIT",
  "OFFSET",
  "UNION",
  "ALL",
  "DISTINCT",
  "CASE",
  "WHEN",
  "THEN",
  "ELSE",
  "END",
  "NULL",
  "IS",
  "NOT",
  "IN",
  "LIKE",
  "BETWEEN",
  "EXISTS",
];

function simpleFormat(sql: string): string {
  sql = sql.trim();
  if (!sql) return "";
  keywords.forEach((k) => {
    const re = new RegExp("\\b" + k + "\\b", "gi");
    sql = sql.replace(re, k);
  });
  const clauses = [
    "SELECT ",
    "FROM ",
    "WHERE ",
    "AND ",
    "OR ",
    "ORDER BY ",
    "GROUP BY ",
    "LEFT JOIN ",
    "RIGHT JOIN ",
    "INNER JOIN ",
    "OUTER JOIN ",
    "JOIN ",
    "HAVING ",
    "LIMIT ",
    "OFFSET ",
    "UNION ",
    "SET ",
    "VALUES (",
    "INSERT INTO ",
  ];
  clauses.forEach((c) => {
    const re = new RegExp(
      "\\b" + c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "gi"
    );
    sql = sql.replace(re, "\n" + c);
  });
  sql = sql.replace(/\n{2,}/g, "\n").trim();
  const lines = sql.split("\n");
  const result: string[] = [];
  let indent = 0;
  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    if (
      /^(FROM|WHERE|ORDER BY|GROUP BY|HAVING|LIMIT|OFFSET|UNION|LEFT JOIN|RIGHT JOIN|INNER JOIN|OUTER JOIN|JOIN)\b/i.test(
        trimmed
      )
    )
      indent = 1;
    if (/^(SELECT|INSERT INTO|UPDATE|DELETE FROM|SET)\b/i.test(trimmed))
      indent = 0;
    if (/^(AND|OR)\b/i.test(trimmed)) indent = 2;
    result.push("  ".repeat(indent) + trimmed);
  });
  return result.join("\n");
}

const format = () => {
  error.value = "";
  lastAction.value = "format";
  try {
    output.value = simpleFormat(input.value);
    const lines = output.value.split("\n");
    stats.value = `${lines.length} 行 | ${output.value.length} 字符`;
  } catch (e: any) {
    error.value = "格式化错误: " + e.message;
  }
};

const compress = () => {
  error.value = "";
  lastAction.value = "compress";
  output.value = input.value
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\s*,\s*/g, ", ")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")");
  stats.value = `${output.value.length} 字符`;
};

const copyOutput = () => {
  if (output.value) navigator.clipboard.writeText(output.value);
};

const pasteFromClipboard = async () => {
  try {
    const t = await navigator.clipboard.readText();
    if (t) input.value = t;
  } catch {}
};
</script>

<style scoped>
.sql-left,
.sql-right {
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 75vh;
}
.result-card {
  flex: 1;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

/* ====== 液态玻璃卡片 ====== */
.glass-card {
  background: rgba(255, 255, 255, 0.55);
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border-radius: 18px;
  padding: 16px;
  box-shadow: 0 0 0 0.5px rgba(255, 255, 255, 0.75),
    0 8px 32px rgba(0, 0, 0, 0.06), inset 0 1px 0 rgba(255, 255, 255, 0.85);
  transition: box-shadow 0.3s;
  display: flex;
  flex-direction: column;
  flex: 1;
}
.glass-card:focus-within {
  box-shadow: 0 0 0 0.5px rgba(108, 92, 231, 0.45),
    0 12px 40px rgba(108, 92, 231, 0.1), inset 0 1px 0 rgba(255, 255, 255, 0.85);
}

.card-topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.card-label {
  font-size: 11.5px;
  font-weight: 650;
  color: rgba(60, 60, 67, 0.5);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}
.top-actions {
  display: flex;
  gap: 4px;
}

.icon-btn {
  width: 30px;
  height: 30px;
  border: none;
  border-radius: 8px;
  background: rgba(120, 120, 128, 0.1);
  color: #6c5ce7;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.18s;
}
.icon-btn:hover {
  transform: scale(1.06);
}
.copy-btn {
  color: #007aff;
  background: rgba(0, 122, 255, 0.09);
}
.copy-btn:hover {
  background: rgba(0, 122, 255, 0.16);
}
.paste-btn {
  color: #34c759;
  background: rgba(52, 199, 89, 0.09);
}
.paste-btn:hover {
  background: rgba(52, 199, 89, 0.16);
}
.clear-btn {
  color: #ff3b30;
  background: rgba(255, 59, 48, 0.08);
}
.clear-btn:hover {
  background: rgba(255, 59, 48, 0.15);
}

/* 分段控制器 */
.seg-ctrl {
  position: relative;
  display: flex;
  background: rgba(120, 120, 128, 0.12);
  border-radius: 11px;
  padding: 3px;
  margin-bottom: 10px;
  gap: 1px;
}
.seg-ctrl button {
  position: relative;
  z-index: 1;
  flex: 1;
  padding: 7px 0;
  border: none;
  border-radius: 8px;
  background: transparent;
  color: rgba(60, 60, 67, 0.55);
  font-size: 12.5px;
  font-weight: 550;
  cursor: pointer;
  transition: color 0.25s;
}
.seg-ctrl button.on {
  color: #1d1d1f;
  font-weight: 650;
}
.seg-pill {
  position: absolute;
  top: 3px;
  left: 3px;
  width: calc(50% - 2px);
  height: calc(100% - 6px);
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 1.5px 4px rgba(0, 0, 0, 0.1), 0 0.5px 1.5px rgba(0, 0, 0, 0.08);
  transition: transform 0.35s cubic-bezier(0.34, 1.4, 0.64, 1);
  transform: translateX(calc(var(--idx) * 100%));
}

/* 文本区域 */
.sql-area {
  flex: 1;
  min-height: 180px;
  padding: 12px;
  border: none;
  border-radius: 13px;
  background: rgba(118, 118, 128, 0.08);
  font-family: "SF Mono", "Menlo", "Consolas", monospace;
  font-size: 12.5px;
  line-height: 1.65;
  resize: none;
  outline: none;
  color: #1d1d1f;
  transition: all 0.25s;
}
.sql-area::placeholder {
  color: rgba(60, 60, 67, 0.26);
}
.sql-area:focus {
  background: rgba(118, 118, 128, 0.14);
  box-shadow: 0 0 0 3px rgba(108, 92, 231, 0.12);
}
.output-area {
  background: rgba(245, 245, 247, 0.6);
  color: #333;
  cursor: default;
}

.area-footer {
  margin-top: 6px;
  font-size: 11px;
  color: rgba(60, 60, 67, 0.35);
  padding: 0 2px;
}

/* 错误条 */
.error-bar {
  margin-top: 8px;
  padding: 7px 11px;
  border-radius: 9px;
  font-size: 11.5px;
  color: #d70015;
  background: rgba(255, 59, 48, 0.09);
  animation: errIn 0.25s ease-out;
}
@keyframes errIn {
  from {
    opacity: 0;
    transform: translateY(-4px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
.err-slide-enter-active {
  transition: all 0.2s ease-out;
}
.err-slide-leave-active {
  transition: all 0.15s ease-in;
}
.err-slide-enter-from {
  opacity: 0;
  transform: translateY(-4px);
}
.err-slide-leave-to {
  opacity: 0;
}

/* 统计 */
.stats-bar {
  margin-top: 10px;
  display: flex;
  gap: 12px;
}
.stat-item {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: rgba(60, 60, 67, 0.5);
  font-weight: 500;
}

/* 空状态 */
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 50px 0;
  gap: 12px;
  flex: 1;
}
.empty-state p {
  text-align: center;
  font-size: 13px;
  color: rgba(60, 60, 67, 0.35);
  line-height: 1.6;
  margin: 0;
}

/* 信息药丸 */
.info-chip {
  text-align: center;
  font-size: 11.5px;
  color: rgba(60, 60, 67, 0.35);
  background: rgba(118, 118, 128, 0.06);
  border-radius: 20px;
  padding: 4px 14px;
}
</style>
