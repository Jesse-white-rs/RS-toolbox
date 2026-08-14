/*
 * 数据库管理工具 - 后端接口封装
 * 约定（与 sshClient 一致）：后端成功返回 { code: 0, data, message }，失败返回 { code: 1, message }
 * 使用原生 fetch 直接请求本地后端（127.0.0.1:1494），绕过 axios 拦截器
 */
const API_BASE = "http://127.0.0.1:1494";

async function req<T = any>(path: string, options?: RequestInit): Promise<T> {
  const resp = await fetch(`${API_BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  let json: any = {};
  try {
    json = await resp.json();
  } catch {
    json = {};
  }
  if (json.code === 0) {
    return json.data as T;
  }
  if (json.code === undefined) {
    // 部分接口无 code 字段，原样返回
    return json as T;
  }
  throw new Error(json.message || "请求失败");
}

export interface DbConnection {
  id?: string;
  name: string;
  type: "sqlite" | "mysql" | "postgresql" | "sqlserver" | "oracle";
  host?: string;
  port?: number;
  user?: string;
  password?: string;
  database?: string;
  path?: string; // sqlite 文件路径
  serviceName?: string; // oracle service name
  updatedAt?: number;
}

export const dbApi = {
  /** 各数据库驱动是否已安装 */
  drivers: () => req<Record<string, boolean>>("/api/db/drivers"),

  /** 已保存的连接列表 */
  listConnections: () => req<DbConnection[]>("/api/db/connections"),

  /** 保存（新增/更新）连接 */
  saveConnection: (c: DbConnection) =>
    req<DbConnection>("/api/db/connection", {
      method: "POST",
      body: JSON.stringify(c),
    }),

  /** 删除连接 */
  deleteConnection: (id: string) =>
    req(`/api/db/connection/${encodeURIComponent(id)}`, { method: "DELETE" }),

  /** 测试连接（接受完整配置或未保存 id） */
  test: (payload: { id?: string } & Partial<DbConnection>) =>
    req<{ ok: boolean; message: string }>("/api/db/test", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  /** 列出数据库 */
  listDatabases: (connId: string) =>
    req<{ name: string }[]>(
      `/api/db/databases?connId=${encodeURIComponent(connId)}`
    ),

  /** 列出表/视图 */
  listObjects: (connId: string, database: string) =>
    req<{ name: string; type: "table" | "view" }[]>(
      `/api/db/objects?connId=${encodeURIComponent(connId)}&database=${encodeURIComponent(
        database
      )}`
    ),

  /** 列出字段 */
  listColumns: (connId: string, database: string, object: string) =>
    req<
      { name: string; type: string; nullable: boolean; default: any; primaryKey: boolean }[]
    >(
      `/api/db/columns?connId=${encodeURIComponent(connId)}&database=${encodeURIComponent(
        database
      )}&object=${encodeURIComponent(object)}`
    ),

  /** 执行 SQL（只读工具阶段，支持任意语句） */
  execute: (payload: {
    connId: string;
    database?: string;
    sql: string;
    limit?: number;
    offset?: number;
  }) =>
    req<{
      isSelect: boolean;
      columns?: string[];
      rows?: any[][];
      rowCount?: number;
      hasMore?: boolean;
      elapsedMs?: number;
      affected?: number;
    }>("/api/db/execute", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  /** 分页读取表数据 */
  readTable: (params: {
    connId: string;
    database: string;
    table: string;
    page?: number;
    pageSize?: number;
    orderBy?: string;
    order?: string;
  }) => {
    const q = new URLSearchParams();
    q.set("connId", params.connId);
    q.set("database", params.database);
    q.set("table", params.table);
    if (params.page) q.set("page", String(params.page));
    if (params.pageSize) q.set("pageSize", String(params.pageSize));
    if (params.orderBy) q.set("orderBy", params.orderBy);
    if (params.order) q.set("order", params.order);
    return req<{
      columns: string[];
      rows: any[][];
      total: number;
      page: number;
      pageSize: number;
    }>(`/api/db/table-data?${q.toString()}`);
  },

  /** 获取主键列名列表 */
  primaryKey: (connId: string, database: string, table: string) =>
    req<string[]>(
      `/api/db/primary-key?connId=${encodeURIComponent(connId)}&database=${encodeURIComponent(
        database
      )}&table=${encodeURIComponent(table)}`
    ),

  /** 新增或更新一行 */
  saveRow: (payload: {
    connId: string;
    database?: string;
    table: string;
    mode: "insert" | "update";
    columns: { name: string; type: string }[];
    values: Record<string, any>;
    pk: { name: string; value: any }[];
  }) =>
    req<{ affected: number }>("/api/db/save-row", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  /** 按主键删除一行 */
  deleteRow: (payload: {
    connId: string;
    database?: string;
    table: string;
    pk: { name: string; value: any }[];
  }) =>
    req<{ affected: number }>("/api/db/delete-row", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  /** 批量导入行 */
  importRows: (payload: {
    connId: string;
    database?: string;
    table: string;
    columns: { name: string; type: string }[];
    rows: Record<string, any>[];
  }) =>
    req<{ inserted: number }>("/api/db/import-rows", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  /** 生成建表 SQL */
  ddl: (connId: string, database: string, table: string) =>
    req<{ ddl: string }>(
      `/api/db/ddl?connId=${encodeURIComponent(connId)}&database=${encodeURIComponent(
        database
      )}&table=${encodeURIComponent(table)}`
    ),

  /** 执行 SQL 脚本（含多条语句，导入 .sql 文件用） */
  runSql: (payload: { connId: string; database?: string; sql: string }) =>
    req<{ statements: number }>("/api/db/run-sql", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export default dbApi;
