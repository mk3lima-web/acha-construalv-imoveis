import { DatabaseSync } from 'node:sqlite';
import type { DB, Statement } from './app';
export function sqliteAdapter(sqlite: DatabaseSync): DB {
  class Query implements Statement {
    constructor(private sql: string, private args: any[] = []) {}
    bind(...args: any[]) { return new Query(this.sql, args); }
    async first<T>() { return (sqlite.prepare(this.sql).get(...this.args) || null) as T | null; }
    async all<T>() { return { results: sqlite.prepare(this.sql).all(...this.args) as T[] }; }
    async raw() { return sqlite.prepare(this.sql).all(...this.args).map(row => Object.values(row)); }
    execute() { const r = sqlite.prepare(this.sql).run(...this.args); return { meta: { changes: Number(r.changes) } }; }
    async run() { return this.execute(); }
  }
  return { prepare: sql => new Query(sql), batch: async statements => { sqlite.exec('BEGIN'); try { const r = []; for (const s of statements) r.push((s as Query).execute()); sqlite.exec('COMMIT'); return r; } catch (e) { sqlite.exec('ROLLBACK'); throw e; } } };
}
