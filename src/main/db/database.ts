import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js'
import { applyMigrations, seedInitialData } from './migrations'

const require = createRequire(import.meta.url)

let sqlJsPromise: Promise<SqlJsStatic> | null = null

async function getSqlJs(): Promise<SqlJsStatic> {
  if (!sqlJsPromise) {
    sqlJsPromise = (async () => {
      const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm')
      const wasmBinary = fs.readFileSync(wasmPath)
      return initSqlJs({ wasmBinary })
    })()
  }
  return sqlJsPromise
}

export class LumiDatabase {
  private db: Database
  private filePath: string | null
  private saveTimer: NodeJS.Timeout | null = null

  constructor(db: Database, filePath: string | null = null) {
    this.db = db
    this.filePath = filePath
    this.db.run('PRAGMA foreign_keys = ON;')
  }

  static async open(filePath: string | null = null, seedIfNew = true): Promise<LumiDatabase> {
    const SQL = await getSqlJs()
    let db: Database
    let isNew = true

    if (filePath && fs.existsSync(filePath)) {
      const buffer = fs.readFileSync(filePath)
      db = new SQL.Database(new Uint8Array(buffer))
      isNew = false
    } else {
      db = new SQL.Database()
    }

    const instance = new LumiDatabase(db, filePath)
    const migrated = applyMigrations(instance)

    if ((isNew || migrated) && seedIfNew) {
      const row = instance.queryOne<{ count: number }>('SELECT COUNT(*) as count FROM projects')
      if (!row || row.count === 0) {
        seedInitialData(instance)
      }
    }

    if (filePath) {
      instance.saveNow()
    }
    return instance
  }

  queryAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T[] {
    const stmt = this.db.prepare(sql)
    try {
      stmt.bind(params as (string | number | null | Uint8Array)[])
      const rows: T[] = []
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T)
      }
      return rows
    } finally {
      stmt.free()
    }
  }

  queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): T | null {
    const rows = this.queryAll<T>(sql, params)
    return rows.length > 0 ? rows[0] : null
  }

  run(sql: string, params: unknown[] = []): void {
    this.db.run(sql, params as (string | number | null | Uint8Array)[])
    this.scheduleSave()
  }

  exec(sql: string): void {
    this.db.exec(sql)
    this.scheduleSave()
  }

  transaction<T>(fn: () => T): T {
    this.db.run('BEGIN TRANSACTION;')
    try {
      const result = fn()
      this.db.run('COMMIT;')
      this.scheduleSave()
      return result
    } catch (err) {
      this.db.run('ROLLBACK;')
      throw err
    }
  }

  scheduleSave(): void {
    if (!this.filePath) return
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
    }
    this.saveTimer = setTimeout(() => {
      this.saveNow()
    }, 150)
  }

  saveNow(): void {
    if (!this.filePath) return
    if (this.saveTimer) {
      clearTimeout(this.saveTimer)
      this.saveTimer = null
    }
    const dir = path.dirname(this.filePath)
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true })
    }
    const data = this.db.export()
    const tempPath = `${this.filePath}.tmp`
    fs.writeFileSync(tempPath, Buffer.from(data))
    fs.renameSync(tempPath, this.filePath)
  }

  close(): void {
    this.saveNow()
    this.db.close()
  }
}
