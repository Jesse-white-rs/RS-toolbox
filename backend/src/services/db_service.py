"""
多数据库统一服务层：
- 支持 SQLite / MySQL / PostgreSQL / SQL Server / Oracle
- 驱动采用延迟导入：未安装驱动的库在 available_drivers() 中标记为不可用，调用时报友好错误，不崩溃
- 每个操作打开一次连接、用完即关（无状态），满足「连接 + 树 + 只读查询 + 编辑器」首批需求
- 仅实现只读/查询类能力；写操作（CRUD/导入导出）为后续批次
"""
import time
import re
import datetime
import decimal

from services.db_conn_store import get_by_id

DRIVERS = ("sqlite", "mysql", "postgresql", "sqlserver", "oracle")

# 安全标识符正则（仅允许简单标识符，其余一律转义引用）
_SAFE_IDENT = re.compile(r"^[A-Za-z_][A-Za-z0-9_$]*$")


# ===================== 驱动可用性 =====================
def _import_driver(t: str):
    if t == "sqlite":
        import sqlite3
        return sqlite3
    if t == "mysql":
        import pymysql
        return pymysql
    if t == "postgresql":
        import psycopg2
        return psycopg2
    if t == "sqlserver":
        import pyodbc
        return pyodbc
    if t == "oracle":
        import oracledb
        return oracledb
    raise Exception(f"不支持的数据库类型: {t}")


def available_drivers() -> dict:
    res = {}
    for t in DRIVERS:
        try:
            _import_driver(t)
            res[t] = True
        except Exception:
            res[t] = False
    return res


# ===================== 标识符引用 =====================
def _qi(t: str, name: str) -> str:
    """转义并引用标识符（表名/列名），防止注入。"""
    name = str(name)
    if _SAFE_IDENT.match(name):
        return name
    if t == "mysql":
        return "`" + name.replace("`", "``") + "`"
    if t == "sqlserver":
        return "[" + name.replace("]", "") + "]"
    # sqlite / postgresql / oracle
    return '"' + name.replace('"', '""') + '"'


# ===================== 建立连接 =====================
def _mssql_driver_name(pyodbc) -> str:
    try:
        names = list(pyodbc.drivers())
        for cand in (
            "ODBC Driver 18 for SQL Server",
            "ODBC Driver 17 for SQL Server",
            "ODBC Driver 13 for SQL Server",
            "SQL Server",
        ):
            if cand in names:
                return cand
    except Exception:
        pass
    return "ODBC Driver 17 for SQL Server"


def connect(cfg: dict, database: str = None):
    """按配置建立并返回一个原生连接对象（调用方负责关闭）。"""
    t = cfg.get("type")
    drv = _import_driver(t)
    db = database or cfg.get("database") or ""

    if t == "sqlite":
        path = cfg.get("path") or cfg.get("database") or ""
        if not path:
            raise Exception("SQLite 需要指定数据库文件路径")
        return drv.connect(path, timeout=15)

    if t == "mysql":
        return drv.connect(
            host=cfg.get("host"),
            port=int(cfg.get("port") or 3306),
            user=cfg.get("user"),
            password=cfg.get("password", ""),
            database=db or None,
            charset="utf8mb4",
            connect_timeout=15,
        )

    if t == "postgresql":
        return drv.connect(
            host=cfg.get("host"),
            port=int(cfg.get("port") or 5432),
            user=cfg.get("user"),
            password=cfg.get("password", ""),
            dbname=db or "postgres",
            connect_timeout=15,
        )

    if t == "sqlserver":
        drv_name = _mssql_driver_name(drv)
        conn_str = (
            f"DRIVER={{{drv_name}}};"
            f"SERVER={cfg.get('host')},{int(cfg.get('port') or 1433)};"
            f"UID={cfg.get('user')};PWD={cfg.get('password', '')};"
        )
        if db:
            conn_str += f"DATABASE={db};"
        return drv.connect(conn_str, timeout=15)

    if t == "oracle":
        host = cfg.get("host")
        port = int(cfg.get("port") or 1521)
        service = cfg.get("serviceName") or cfg.get("database") or db
        if service:
            dsn = f"{host}:{port}/{service}"
        elif db:
            dsn = f"{host}:{port}/{db}"
        else:
            dsn = f"{host}:{port}"
        return drv.connect(user=cfg.get("user"), password=cfg.get("password", ""), dsn=dsn)

    raise Exception(f"不支持的数据库类型: {t}")


def _with_conn(cfg: dict, database: str, fn):
    conn = connect(cfg, database)
    try:
        return fn(conn)
    finally:
        try:
            conn.close()
        except Exception:
            pass


# ===================== 连接测试 =====================
def test_connection(cfg: dict) -> dict:
    def fn(conn):
        cur = conn.cursor()
        cur.execute("SELECT 1")
        cur.fetchone()
        return {"ok": True, "message": "连接成功"}

    return _with_conn(cfg, None, fn)


# ===================== 库 / 表 / 字段 元数据 =====================
def list_databases(cfg: dict) -> list:
    t = cfg.get("type")
    if t == "sqlite":
        return [{"name": cfg.get("path") or cfg.get("database") or "main"}]

    def fn(conn):
        cur = conn.cursor()
        if t == "mysql":
            cur.execute("SHOW DATABASES")
        elif t == "postgresql":
            cur.execute(
                "SELECT datname FROM pg_database WHERE NOT datistemplate ORDER BY datname"
            )
        elif t == "sqlserver":
            cur.execute(
                "SELECT name FROM sys.databases WHERE database_id > 4 ORDER BY name"
            )
        elif t == "oracle":
            cur.execute("SELECT username FROM all_users ORDER BY username")
        else:
            raise Exception("不支持的数据库类型")
        return [{"name": r[0]} for r in cur.fetchall()]

    return _with_conn(cfg, None, fn)


def list_objects(cfg: dict, database: str) -> list:
    t = cfg.get("type")

    def fn(conn):
        cur = conn.cursor()
        if t == "sqlite":
            cur.execute(
                "SELECT name, type FROM sqlite_master "
                "WHERE type IN ('table','view') AND name NOT LIKE 'sqlite_%' ORDER BY name"
            )
            return [
                {"name": r[0], "type": "view" if r[1] == "view" else "table"}
                for r in cur.fetchall()
            ]
        if t == "mysql":
            cur.execute(
                "SELECT table_name, table_type FROM information_schema.tables "
                "WHERE table_schema=%s ORDER BY table_name",
                (database,),
            )
        elif t == "postgresql":
            # 连到指定库后，列出非系统模式下的表/视图
            cur.execute(
                "SELECT table_name, table_type FROM information_schema.tables "
                "WHERE table_schema NOT IN ('information_schema','pg_catalog','pg_toast') "
                "ORDER BY table_schema, table_name"
            )
        elif t == "sqlserver":
            cur.execute(
                "SELECT table_name, table_type FROM information_schema.tables "
                "WHERE table_schema='dbo' ORDER BY table_name"
            )
        elif t == "oracle":
            cur.execute(
                "SELECT table_name, 'TABLE' FROM all_tables WHERE owner=:sch "
                "UNION ALL SELECT view_name, 'VIEW' FROM all_views WHERE owner=:sch "
                "ORDER BY 1",
                {"sch": database},
            )
        else:
            raise Exception("不支持的数据库类型")
        return [
            {"name": r[0], "type": "view" if "VIEW" in str(r[1]).upper() else "table"}
            for r in cur.fetchall()
        ]

    return _with_conn(cfg, database, fn)


def list_columns(cfg: dict, database: str, obj: str) -> list:
    t = cfg.get("type")

    def fn(conn):
        cur = conn.cursor()
        if t == "sqlite":
            cur.execute(f"PRAGMA table_info({_qi('sqlite', obj)})")
            return [
                {
                    "name": r[1],
                    "type": r[2] or "",
                    "nullable": not r[3],
                    "default": r[4],
                    "primaryKey": bool(r[5]),
                }
                for r in cur.fetchall()
            ]
        if t == "mysql":
            cur.execute(
                "SELECT column_name, column_type, is_nullable, column_default, column_key "
                "FROM information_schema.columns WHERE table_schema=%s AND table_name=%s "
                "ORDER BY ordinal_position",
                (database, obj),
            )
        elif t == "postgresql":
            cur.execute(
                "SELECT column_name, data_type, is_nullable, column_default "
                "FROM information_schema.columns WHERE table_schema=%s AND table_name=%s "
                "ORDER BY ordinal_position",
                (database, obj),
            )
        elif t == "sqlserver":
            cur.execute(
                "SELECT column_name, data_type, is_nullable, column_default "
                "FROM information_schema.columns WHERE table_schema='dbo' AND table_name=? "
                "ORDER BY ordinal_position",
                (obj,),
            )
        elif t == "oracle":
            cur.execute(
                "SELECT column_name, data_type, nullable, data_default "
                "FROM user_tab_columns WHERE table_name=:tn ORDER BY column_id",
                {"tn": obj},
            )
        else:
            raise Exception("不支持的数据库类型")
        return [
            {
                "name": r[0],
                "type": r[1] or "",
                "nullable": str(r[2]).upper() == "YES" if t != "oracle" else str(r[2]).upper() == "Y",
                "default": r[3],
                "primaryKey": (t == "mysql" and str(r[4]).upper() == "PRI"),
            }
            for r in cur.fetchall()
        ]

    return _with_conn(cfg, database, fn)


# ===================== 值序列化（保证 JSON 可序列化） =====================
def _serialize(v):
    if v is None:
        return None
    if isinstance(v, (bytes, bytearray)):
        if len(v) > 256:
            return f"<blob {len(v)} bytes>"
        return "0x" + v.hex()
    if isinstance(v, (datetime.datetime, datetime.date, datetime.time)):
        return v.isoformat()
    if isinstance(v, decimal.Decimal):
        return str(v)
    if isinstance(v, (list, tuple)):
        return [_serialize(x) for x in v]
    if isinstance(v, dict):
        return {k: _serialize(x) for k, x in v.items()}
    return v


def _is_select(sql: str) -> bool:
    s = sql.strip()
    if not s:
        return False
    # 去除前导注释/C style
    s = re.sub(r"--.*?(\n|$)", " ", s)
    s = re.sub(r"/\*.*?\*/", " ", s, flags=re.S)
    s = s.strip()
    return bool(re.match(r"(?i)^\s*(select|with|show|explain|describe|desc|pragma)\b", s))


# ===================== SQL 执行 =====================
def execute_sql(cfg: dict, database: str, sql: str, limit: int = 200, offset: int = 0) -> dict:
    limit = max(1, min(int(limit), 2000))
    offset = max(0, int(offset))

    def fn(conn):
        cur = conn.cursor()
        t0 = time.time()
        cur.execute(sql)
        is_select = _is_select(sql)
        if is_select:
            rows = []
            while len(rows) < limit + 1:
                r = cur.fetchone()
                if r is None:
                    break
                rows.append(r)
            has_more = len(rows) > limit
            if has_more:
                rows = rows[:limit]
            columns = [d[0] for d in (cur.description or [])]
            elapsed = int((time.time() - t0) * 1000)
            return {
                "isSelect": True,
                "columns": columns,
                "rows": [_serialize(list(r)) for r in rows],
                "rowCount": len(rows),
                "hasMore": has_more,
                "elapsedMs": elapsed,
            }
        else:
            affected = cur.rowcount
            try:
                conn.commit()
            except Exception:
                pass
            elapsed = int((time.time() - t0) * 1000)
            return {
                "isSelect": False,
                "affected": affected if affected and affected >= 0 else 0,
                "elapsedMs": elapsed,
            }

    return _with_conn(cfg, database, fn)


# ===================== 表数据分页读取 =====================
def read_table(
    cfg: dict,
    database: str,
    table: str,
    page: int = 1,
    page_size: int = 100,
    order_by: str = None,
    order: str = "ASC",
) -> dict:
    t = cfg.get("type")
    page = max(1, int(page))
    page_size = max(1, min(int(page_size), 2000))
    offset = (page - 1) * page_size
    qn = _qi(t, table)

    order_sql = ""
    if order_by:
        order_sql = f" ORDER BY {_qi(t, order_by)} " + (
            "DESC" if str(order).upper() == "DESC" else "ASC"
        )

    base = f"SELECT * FROM {qn}"

    def fn(conn):
        cur = conn.cursor()
        # 总数
        cur.execute(f"SELECT COUNT(*) FROM {qn}")
        total = cur.fetchone()[0] or 0

        # 分页 SQL（按方言）
        if t in ("mysql", "postgresql", "sqlite"):
            page_sql = base + order_sql + f" LIMIT {page_size} OFFSET {offset}"
        elif t == "sqlserver":
            eff_order = order_sql or " ORDER BY (SELECT 0)"
            page_sql = base + eff_order + f" OFFSET {offset} ROWS FETCH NEXT {page_size} ROWS ONLY"
        elif t == "oracle":
            eff_order = order_sql or " ORDER BY 1"
            page_sql = (
                f"SELECT * FROM (SELECT a.*, ROWNUM rn FROM ({base}{eff_order}) a "
                f"WHERE ROWNUM <= {offset + page_size}) WHERE rn > {offset}"
            )
        else:
            raise Exception("不支持的数据库类型")

        cur.execute(page_sql)
        columns = [d[0] for d in (cur.description or [])]
        rows = []
        while len(rows) < page_size:
            r = cur.fetchone()
            if r is None:
                break
            rows.append(r)
        return {
            "columns": columns,
            "rows": [_serialize(list(r)) for r in rows],
            "total": int(total),
            "page": page,
            "pageSize": page_size,
        }

    return _with_conn(cfg, database, fn)


# ===================== 写操作（CRUD / 导入导出） =====================
_NUM_RE = re.compile(r"(int|decimal|numeric|number|float|double|real|money|serial|bigint|smallint|tinyint|bit)", re.I)
_BOOL_RE = re.compile(r"(bool|boolean)", re.I)


def _ph(t: str, i: int) -> str:
    if t == "oracle":
        return f":p{i}"
    if t == "sqlserver":
        return "?"
    return "%s"


def _exec(cur, t: str, sql: str, params: list):
    if t == "oracle":
        cur.execute(sql, {f"p{i}": v for i, v in enumerate(params)})
    else:
        cur.execute(sql, params)


def _cast_value(col_type: str, raw):
    """把前端传来的原始值按列类型转换；空字符串 / null 一律视为 NULL。"""
    if raw is None:
        return None
    if isinstance(raw, str) and raw.strip() == "":
        return None
    if _BOOL_RE.search(col_type or ""):
        s = str(raw).strip().lower()
        if s in ("1", "true", "t", "yes", "y"):
            return True
        if s in ("0", "false", "f", "no", "n"):
            return False
        return raw
    if _NUM_RE.search(col_type or ""):
        s = str(raw).strip()
        try:
            if re.search(r"[.\eE]", s):
                return float(s)
            return int(s)
        except Exception:
            return raw
    return raw


def _qualified(t: str, conn, database: str, table: str) -> str:
    """按方言拼出带模式前缀的表名（Oracle 用当前用户，无需前缀）。"""
    if t == "postgresql":
        cur = conn.cursor()
        cur.execute(
            "SELECT table_schema FROM information_schema.tables "
            "WHERE table_name=%s AND table_schema NOT IN "
            "('information_schema','pg_catalog','pg_toast') "
            "ORDER BY (table_schema='public') DESC, table_schema LIMIT 1",
            (table,),
        )
        row = cur.fetchone()
        sch = row[0] if row else "public"
        return _qi("postgresql", sch) + "." + _qi("postgresql", table)
    if t == "mysql":
        return (_qi("mysql", database) + "." if database else "") + _qi("mysql", table)
    if t == "sqlserver":
        return "[dbo]." + _qi("sqlserver", table)
    return _qi(t, table)  # sqlite / oracle


def get_primary_key(cfg: dict, database: str, table: str) -> list:
    """返回主键列名列表（可能为空）。"""
    t = cfg.get("type")

    def fn(conn):
        cur = conn.cursor()
        if t == "sqlite":
            cur.execute(f"PRAGMA table_info({_qi('sqlite', table)})")
            return [r[1] for r in cur.fetchall() if r[5]]
        if t == "mysql":
            cur.execute(
                "SELECT column_name FROM information_schema.columns "
                "WHERE table_schema=%s AND table_name=%s AND column_key='PRI' ORDER BY ordinal_position",
                (database, table),
            )
        elif t == "postgresql":
            sch = database  # pg 这里 database 仅作占位，真实 schema 由下方解析
            cur.execute(
                "SELECT table_schema FROM information_schema.tables "
                "WHERE table_name=%s AND table_schema NOT IN "
                "('information_schema','pg_catalog','pg_toast') "
                "ORDER BY (table_schema='public') DESC, table_schema LIMIT 1",
                (table,),
            )
            r0 = cur.fetchone()
            sch = r0[0] if r0 else "public"
            cur.execute(
                "SELECT a.attname FROM pg_index i "
                "JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=ANY(i.indkey) "
                "WHERE i.indisprimary AND i.indrelid = ("
                "SELECT c.oid FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace "
                "WHERE c.relname=%s AND n.nspname=%s)",
                (table, sch),
            )
        elif t == "sqlserver":
            cur.execute(
                "SELECT c.name FROM sys.indexes i "
                "JOIN sys.index_columns ic ON i.object_id=ic.object_id AND i.index_id=ic.index_id "
                "JOIN sys.columns c ON ic.object_id=c.object_id AND ic.column_id=c.column_id "
                "JOIN sys.tables tb ON i.object_id=tb.object_id "
                "JOIN sys.schemas s ON tb.schema_id=s.schema_id "
                "WHERE i.is_primary_key=1 AND tb.name=? AND s.name='dbo' "
                "ORDER BY ic.key_ordinal",
                (table,),
            )
        elif t == "oracle":
            cur.execute(
                "SELECT cc.column_name FROM user_constraints uc "
                "JOIN user_cons_columns cc ON uc.constraint_name=cc.constraint_name "
                "WHERE uc.constraint_type='P' AND uc.table_name=:tn ORDER BY cc.position",
                {"tn": table},
            )
        else:
            raise Exception("不支持的数据库类型")
        return [r[0] for r in cur.fetchall()]

    return _with_conn(cfg, database, fn)


def save_row(
    cfg: dict,
    database: str,
    table: str,
    mode: str,
    columns: list,
    values: dict,
    pk: list,
) -> int:
    """新增或更新一行。mode='insert' 走 INSERT；否则按 pk 做 UPDATE。"""
    t = cfg.get("type")
    type_of = {c["name"]: (c.get("type") or "") for c in columns}
    pk_names = [p["name"] for p in (pk or [])]

    def fn(conn):
        qtable = _qualified(t, conn, database, table)
        cur = conn.cursor()
        if mode == "insert":
            cols = [c["name"] for c in columns]
            place = [_ph(t, i) for i in range(len(cols))]
            params = [_cast_value(type_of.get(c, ""), values.get(c)) for c in cols]
            sql = (
                f"INSERT INTO {qtable} ("
                + ", ".join(_qi(t, c) for c in cols)
                + ") VALUES ("
                + ", ".join(place)
                + ")"
            )
            _exec(cur, t, sql, params)
        else:
            idx = 0
            sets, params = [], []
            for c in columns:
                if c["name"] in pk_names:
                    continue
                sets.append(f"{_qi(t, c['name'])} = {_ph(t, idx)}")
                params.append(_cast_value(type_of.get(c["name"], ""), values.get(c["name"])))
                idx += 1
            wheres = []
            for p in pk or []:
                wheres.append(f"{_qi(t, p['name'])} = {_ph(t, idx)}")
                params.append(_cast_value(type_of.get(p["name"], ""), p["value"]))
                idx += 1
            if not wheres:
                raise Exception("缺少主键，无法定位要更新的行")
            sql = f"UPDATE {qtable} SET {', '.join(sets)} WHERE {' AND '.join(wheres)}"
            _exec(cur, t, sql, params)
        try:
            conn.commit()
        except Exception:
            pass
        return cur.rowcount if cur.rowcount and cur.rowcount >= 0 else 1

    return _with_conn(cfg, database, fn)


def delete_row(cfg: dict, database: str, table: str, pk: list) -> int:
    """按主键删除一行。"""
    t = cfg.get("type")

    def fn(conn):
        qtable = _qualified(t, conn, database, table)
        cur = conn.cursor()
        cols_meta = list_columns(cfg, database, table)
        type_of = {c["name"]: (c.get("type") or "") for c in cols_meta}
        wheres, params = [], []
        for i, p in enumerate(pk or []):
            wheres.append(f"{_qi(t, p['name'])} = {_ph(t, i)}")
            params.append(_cast_value(type_of.get(p["name"], ""), p["value"]))
        if not wheres:
            raise Exception("缺少主键，无法删除")
        sql = f"DELETE FROM {qtable} WHERE {' AND '.join(wheres)}"
        _exec(cur, t, sql, params)
        try:
            conn.commit()
        except Exception:
            pass
        return cur.rowcount if cur.rowcount and cur.rowcount >= 0 else 1

    return _with_conn(cfg, database, fn)


def import_rows(cfg: dict, database: str, table: str, columns: list, rows: list) -> int:
    """批量插入多行（rows 为列名->值的字典列表）。"""
    t = cfg.get("type")
    type_of = {c["name"]: (c.get("type") or "") for c in columns}
    cols = [c["name"] for c in columns]

    def fn(conn):
        qtable = _qualified(t, conn, database, table)
        cur = conn.cursor()
        n = 0
        for r in rows:
            place = [_ph(t, i) for i in range(len(cols))]
            params = [_cast_value(type_of.get(c, ""), r.get(c)) for c in cols]
            sql = (
                f"INSERT INTO {qtable} ("
                + ", ".join(_qi(t, c) for c in cols)
                + ") VALUES ("
                + ", ".join(place)
                + ")"
            )
            _exec(cur, t, sql, params)
            n += 1
        try:
            conn.commit()
        except Exception:
            pass
        return n

    return _with_conn(cfg, database, fn)


def _split_sql(sql: str) -> list:
    """将 SQL 脚本拆分为多条语句，尊重单/双引号、反引号、行注释(--/#)与块注释。"""
    statements = []
    buf = []
    i = 0
    n = len(sql)
    in_s = in_d = in_b = in_line = in_block = False
    while i < n:
        ch = sql[i]
        nxt = sql[i + 1] if i + 1 < n else ""
        if in_block:
            if ch == "*" and nxt == "/":
                in_block = False
                i += 2
                continue
            i += 1
            continue
        if in_line:
            if ch == "\n":
                in_line = False
            i += 1
            continue
        if in_s:
            buf.append(ch)
            if ch == "'":
                if nxt == "'":
                    buf.append(nxt)
                    i += 2
                    continue
                in_s = False
            i += 1
            continue
        if in_d:
            buf.append(ch)
            if ch == '"':
                in_d = False
            i += 1
            continue
        if in_b:
            buf.append(ch)
            if ch == "`":
                in_b = False
            i += 1
            continue
        # 引号/注释之外
        if ch == "-" and nxt == "-":
            in_line = True
            i += 2
            continue
        if ch == "#":
            in_line = True
            i += 1
            continue
        if ch == "/" and nxt == "*":
            in_block = True
            i += 2
            continue
        if ch == "'":
            in_s = True
            buf.append(ch)
            i += 1
            continue
        if ch == '"':
            in_d = True
            buf.append(ch)
            i += 1
            continue
        if ch == "`":
            in_b = True
            buf.append(ch)
            i += 1
            continue
        if ch == ";":
            s = "".join(buf).strip()
            if s:
                statements.append(s)
            buf = []
            i += 1
            continue
        buf.append(ch)
        i += 1
    last = "".join(buf).strip()
    if last:
        statements.append(last)
    return statements


def run_script(cfg: dict, database: str, sql: str) -> int:
    """顺序执行 SQL 脚本中的多条语句（自动按方言提交），返回执行语句数。"""
    stmts = _split_sql(sql or "")
    if not stmts:
        return 0

    def fn(conn):
        cur = conn.cursor()
        executed = 0
        for stmt in stmts:
            cur.execute(stmt)
            executed += 1
        try:
            conn.commit()
        except Exception:
            pass
        return executed

    return _with_conn(cfg, database, fn)


def generate_ddl(cfg: dict, database: str, table: str) -> str:
    """根据列元数据生成建表 SQL（代表性语句，便于复制与导出结构）。"""
    cols = list_columns(cfg, database, table)
    pk = get_primary_key(cfg, database, table)
    # 正式拼装
    segs = []
    for c in cols:
        seg = f"  {_qi(cfg.get('type'), c['name'])} {c['type'] or 'TEXT'}"
        if not c.get("nullable") and c["name"] not in pk:
            seg += " NOT NULL"
        if c.get("default") is not None:
            dv = c["default"]
            if isinstance(dv, str) and not re.match(r"^(null|nextval|getdate|now|current_)", dv, re.I):
                dv = "'" + dv.replace("'", "''") + "'"
            seg += f" DEFAULT {dv}"
        segs.append(seg)
    if pk:
        pk_cols = ", ".join(_qi(cfg.get("type"), p) for p in pk)
        segs.append(f"  PRIMARY KEY ({pk_cols})")
    qname = _qi(cfg.get("type"), table)
    return f"CREATE TABLE {qname} (\n" + ",\n".join(segs) + "\n);"
