import * as SQLite from 'expo-sqlite';
/** Eine Zeile pro Eintrag. Jede Änderung ist sofort auf der Platte, bevor die Oberfläche weitergeht. */
const db = SQLite.openDatabaseSync('gymro.db');
db.execSync(`PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;
CREATE TABLE IF NOT EXISTS docs (kind TEXT NOT NULL, id TEXT NOT NULL, data TEXT NOT NULL, upd INTEGER NOT NULL, dirty INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (kind, id));
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);`);
export type Raw = { kind: string; id: string; data: string; upd: number };
export const loadDocs = () => db.getAllSync<Raw>('SELECT kind, id, data, upd FROM docs');
export const putDocs = (rows: Raw[], dirty = 1) => db.withTransactionSync(() => { for (const r of rows) db.runSync('INSERT OR REPLACE INTO docs (kind, id, data, upd, dirty) VALUES (?, ?, ?, ?, ?)', r.kind, r.id, r.data, r.upd, dirty); });
export const dirtyDocs = (n: number) => db.getAllSync<Raw>('SELECT kind, id, data, upd FROM docs WHERE dirty = 1 LIMIT ?', n);
export const cleanDocs = (rows: Raw[]) => db.withTransactionSync(() => { for (const r of rows) db.runSync('UPDATE docs SET dirty = 0 WHERE kind = ? AND id = ? AND upd = ?', r.kind, r.id, r.upd); });
export const allDirty = () => db.runSync('UPDATE docs SET dirty = 1');
export const getKv = (k: string) => db.getFirstSync<{ v: string }>('SELECT v FROM kv WHERE k = ?', k)?.v ?? null;
export const setKv = (k: string, v: string | null) => { if (v == null) db.runSync('DELETE FROM kv WHERE k = ?', k); else db.runSync('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)', k, v); };
export const wipe = () => db.execSync('DELETE FROM docs; DELETE FROM kv;');
