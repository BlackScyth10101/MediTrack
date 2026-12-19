import initSqlJs, { Database as SqlJsDatabase } from 'sql.js';
import fs from 'fs';
import path from 'path';

// HTTP error
export class HttpError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

// Unified transactional connection interface for SQLite.
export interface DbConnection {
  query<T = any>(sql: string, params?: any[]): Promise<[T, any]>;
  execute<T = any>(sql: string, params?: any[]): Promise<[T, any]>;
  release(): void;
}

// Async lock
class AsyncMutex {
  private locked = false;
  private readonly waitQueue: Array<() => void> = [];

  // Acquire lock
  public async lock(): Promise<void> {
    if (!this.locked) {
      this.locked = true;
      return;
    }
    return new Promise<void>((resolve) => {
      this.waitQueue.push(resolve);
    });
  }

  // Release lock
  public unlock(): void {
    const next = this.waitQueue.shift();
    if (next) {
      next();
    } else {
      this.locked = false;
    }
  }
}

// Singleton database manager
export class DatabaseManager {
  private static instance: DatabaseManager | null = null;
  private static instanceCount = 0;
  private sqliteDb: SqlJsDatabase | null = null;
  private sqlitePath: string;
  private initialized = false;
  private inSqliteTransaction = false;
  private readonly initMutex = new AsyncMutex();
  private readonly txMutex = new AsyncMutex();
  private readonly activeConnections = new WeakSet<DbConnection>();

  // Private constructor
  private constructor() {
    DatabaseManager.instanceCount++;
    this.sqlitePath = path.resolve(__dirname, '../../../../database/meditrack.sqlite');
  }

  // Get singleton instance
  public static getInstance(): DatabaseManager {
    if (!DatabaseManager.instance) {
      DatabaseManager.instance = new DatabaseManager();
    }
    return DatabaseManager.instance;
  }

  // Get instance count
  public static getInstanceCount(): number {
    return DatabaseManager.instanceCount;
  }

  // Returns the active database mode ('sqlite').
  public getMode(): 'sqlite' {
    return 'sqlite';
  }

  // Load SQLite file
  public async initialize(): Promise<void> {
    if (this.initialized) return;

    await this.initMutex.lock();
    try {
      if (this.initialized) return;

      const SQL = await initSqlJs();
      const dbDir = path.dirname(this.sqlitePath);
      if (!fs.existsSync(dbDir)) {
        fs.mkdirSync(dbDir, { recursive: true });
      }
      if (fs.existsSync(this.sqlitePath)) {
        const buffer = fs.readFileSync(this.sqlitePath);
        this.sqliteDb = new SQL.Database(buffer);
      } else {
        this.sqliteDb = new SQL.Database();
      }
      this.sqliteDb.run('PRAGMA foreign_keys = ON;');
      this.initialized = true;
    } finally {
      this.initMutex.unlock();
    }
  }

  // Exposes the active sql.js SQLite database instance.
  public getSqliteDb(): SqlJsDatabase {
    if (!this.sqliteDb) {
      throw new Error('SQLite DB is not initialized');
    }
    return this.sqliteDb;
  }

  // Save SQLite to disk
  public persistSqlite(): void {
    if (this.sqliteDb) {
      const data = this.sqliteDb.export();
      fs.writeFileSync(this.sqlitePath, Buffer.from(data));
    }
  }

  // Run SQL query
  public async query<T = any>(sql: string, params: any[] = []): Promise<T> {
    await this.initialize();
    return this.runSqliteQuery<T>(sql, params);
  }

  // Query rows in camelCase
  public async queryCamel<T = any[]>(sql: string, params: any[] = []): Promise<T> {
    const rows = await this.query<any[]>(sql, params);
    return rows.map((row) =>
      Object.fromEntries(
        Object.entries(row).map(([k, v]) => [
          k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()),
          v,
        ])
      )
    ) as unknown as T;
  }

  // Insert row
  public async insert(table: string, data: Record<string, any>): Promise<{ insertId: number; affectedRows: number }> {
    const cols = Object.keys(data);
    const placeholders = cols.map(() => '?').join(', ');
    return this.query(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`, Object.values(data));
  }

  // Fetches rows matching `IN (__IDS__)` in a single batched query
  public async fetchByIds<T = any>(sqlWithPlaceholder: string, ids: number[]): Promise<T[]> {
    return ids.length
      ? this.queryCamel<T[]>(sqlWithPlaceholder.replace('__IDS__', ids.map(() => '?').join(',')), ids)
      : [];
  }

  // Update rows
  public async update(
    table: string,
    data: Record<string, any>,
    where: Record<string, any>
  ): Promise<{ insertId: number; affectedRows: number }> {
    const setClause = Object.keys(data).map((k) => `${k} = ?`).join(', ');
    const whereClause = Object.keys(where).map((k) => `${k} = ?`).join(' AND ');
    return this.query(`UPDATE ${table} SET ${setClause} WHERE ${whereClause}`, [
      ...Object.values(data),
      ...Object.values(where),
    ]);
  }

  // Starts an atomic SQLite transaction serialized via txMutex.
  public async beginAtomicTransaction(): Promise<DbConnection> {
    await this.initialize();

    await this.txMutex.lock();
    try {
      const db = this.getSqliteDb();
      db.run('BEGIN IMMEDIATE TRANSACTION;');
      this.inSqliteTransaction = true;
    } catch (err) {
      this.txMutex.unlock();
      throw err;
    }

    const wrapper: DbConnection = {
      query: async <T = any>(sql: string, params: any[] = []) => {
        const res = this.runSqliteQuery<T>(sql, params);
        return [res, undefined];
      },
      execute: async <T = any>(sql: string, params: any[] = []) => {
        const res = this.runSqliteQuery<T>(sql, params);
        return [res, undefined];
      },
      release: () => {},
    };
    this.activeConnections.add(wrapper);
    return wrapper;
  }

  // Commit transaction
  public async commitTransaction(conn: DbConnection): Promise<void> {
    if (!this.activeConnections.has(conn)) return;
    this.activeConnections.delete(conn);

    const db = this.getSqliteDb();
    try {
      db.run('COMMIT;');
      this.inSqliteTransaction = false;
      this.persistSqlite();
    } finally {
      this.inSqliteTransaction = false;
      this.txMutex.unlock();
    }
  }

  // Rollback transaction
  public async rollbackTransaction(conn: DbConnection): Promise<void> {
    if (!this.activeConnections.has(conn)) return;
    this.activeConnections.delete(conn);

    const db = this.getSqliteDb();
    try {
      db.run('ROLLBACK;');
    } catch {
      // ignore if no active transaction
    } finally {
      this.inSqliteTransaction = false;
      this.txMutex.unlock();
    }
  }

  // Run atomic transaction
  public async withTransaction<T>(fn: (conn: DbConnection) => Promise<T>): Promise<T> {
    const conn = await this.beginAtomicTransaction();
    try {
      const result = await fn(conn);
      await this.commitTransaction(conn);
      return result;
    } catch (err) {
      await this.rollbackTransaction(conn);
      throw err;
    }
  }

  // Executes a SQL statement on sql
  private runSqliteQuery<T = any>(sql: string, params: any[] = []): T {
    const db = this.getSqliteDb();
    const normalizedSql = sql.replace(/CURDATE\(\)/gi, "date('now')");
    const trimmed = normalizedSql.trim().toUpperCase();

    if (trimmed.startsWith('SELECT') || trimmed.startsWith('PRAGMA')) {
      const stmt = db.prepare(normalizedSql);
      stmt.bind(params);
      const rows: any[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      stmt.free();
      return rows as unknown as T;
    }

    const stmt = db.prepare(normalizedSql);
    stmt.run(params);
    stmt.free();

    const lastIdResult = db.exec('SELECT last_insert_rowid() AS id;');
    const insertId = lastIdResult[0]?.values?.[0]?.[0] ?? 0;
    const affectedRows = db.getRowsModified();
    if (!this.inSqliteTransaction) {
      this.persistSqlite();
    }

    return { insertId, affectedRows } as unknown as T;
  }
}
