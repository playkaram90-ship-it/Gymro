// Nur zum Ansehen der Oberfläche im Browser.
export type Raw = { kind: string; id: string; data: string; upd: number };
type D = Raw & { dirty: number };
const read = (): Record<string, D> => JSON.parse(localStorage.getItem('docs') ?? '{}');
const write = (m: Record<string, D>) => localStorage.setItem('docs', JSON.stringify(m));
export const loadDocs = (): Raw[] => Object.values(read());
export const putDocs = (rows: Raw[], dirty = 1) => { const m = read(); for (const r of rows) m[r.kind + '/' + r.id] = { ...r, dirty }; write(m); };
export const dirtyDocs = (n: number): Raw[] => Object.values(read()).filter(d => d.dirty).slice(0, n);
export const cleanDocs = (rows: Raw[]) => { const m = read(); for (const r of rows) { const d = m[r.kind + '/' + r.id]; if (d?.upd === r.upd) d.dirty = 0; } write(m); };
export const allDirty = () => { const m = read(); for (const d of Object.values(m)) d.dirty = 1; write(m); };
export const getKv = (k: string) => localStorage.getItem('kv.' + k);
export const setKv = (k: string, v: string | null) => (v == null ? localStorage.removeItem('kv.' + k) : localStorage.setItem('kv.' + k, v));
export const wipe = () => localStorage.clear();
