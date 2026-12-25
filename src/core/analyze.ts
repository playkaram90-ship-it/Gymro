import { GROUP, GROUPS, isWork } from './logic';
import type { Exercise, Group, Muscle, SetRow } from './types';
/* Körperanalyse. Alles hier ist gerechnet und heißt in der App „geschätzt“, wenn es nicht gemessen ist. */
type Find = (id: string) => Exercise | undefined;

/** Erholung: Ein Training belastet den Muskel, das klingt gleichmäßig ab. Große Muskeln brauchen 72, kleine 48 Stunden. Ab 8 Sätzen volle Belastung. */
const BIG: Muscle[] = ['chest', 'lats', 'upback', 'lowback', 'glutes', 'quads', 'hams'];
export const recoverHours = (m: Muscle) => (BIG.includes(m) ? 72 : 48);
export type Load = { at: number; sets: Partial<Record<Muscle, number>> };
export function fatigue(loads: Load[], m: Muscle, now: number): number {
  let f = 0; for (const l of loads) { const n = l.sets[m]; if (n) f += Math.min(1, n / 8) * Math.max(0, 1 - Math.max(0, now - l.at) / (recoverHours(m) * 36e5)); }
  return Math.min(1, f);
}

/** Jeder Satz zählt einmal, nach seinem ersten Hauptmuskel. Die hintere Schulter gehört zum Ziehen. */
export type Move = 'push' | 'pull' | 'legs' | 'core';
export const MOVES: Move[] = ['push', 'pull', 'legs', 'core'];
export function moveOf(m: Muscle): Move { const g = GROUP[m]; return g === 'legs' ? 'legs' : g === 'core' ? 'core' : m === 'rear' || g === 'back' || g === 'biceps' ? 'pull' : 'push'; }
export function spread(sets: SetRow[], ex: Find) {
  const moves: Record<Move, number> = { push: 0, pull: 0, legs: 0, core: 0 }, groups = Object.fromEntries(GROUPS.map(g => [g, 0])) as Record<Group, number>; let n = 0;
  for (const s of sets) { const m = isWork(s) ? ex(s.ex)?.main[0] : undefined; if (!m) continue; moves[moveOf(m)]++; groups[GROUP[m]]++; n++; }
  return { moves, groups, n };
}
export type Finding = { k: 'none'; g: Group[] } | { k: 'low'; g: Group; n: number } | { k: 'push' | 'pull'; a: number; b: number };
/** Was auffällt. Unter 12 Sätzen gibt es zu wenig Daten für eine Aussage.
 * seen: Muskeln, die auch ohne Satz oder nur nebenbei dran waren. gaps: Es gibt Trainings ohne eingetragene Sätze, dann wären Vergleiche falsch. */
export function findings(s: ReturnType<typeof spread>, weeks: number, seen: Group[] = [], gaps = false): Finding[] {
  if (s.n < 12) return []; const o: Finding[] = [], { push: a, pull: b } = s.moves;
  const none = GROUPS.filter(g => !s.groups[g] && !seen.includes(g)); if (none.length) o.push({ k: 'none', g: none }); if (gaps) return o;
  if (a > b * 1.5 && a - b >= 6) o.push({ k: 'push', a, b }); else if (b > a * 1.5 && b - a >= 6) o.push({ k: 'pull', a, b });
  for (const g of GROUPS) { const n = s.groups[g] / weeks; if (s.groups[g] && n < 4) o.push({ k: 'low', g, n: Math.round(n * 10) / 10 }); }
  return o;
}

/** Summen einer Übung. Fehlende Werte bleiben draußen und werden nicht als 0 gezählt. */
export function totals(sets: SetRow[]) {
  const w = sets.filter(isWork), r = w.filter(s => s.reps != null), k = w.filter(s => s.reps != null && s.kg != null);
  return { sets: w.length, reps: r.length ? r.reduce((a, s) => a + s.reps!, 0) : null, kg: k.length ? k.reduce((a, s) => a + Math.max(0, s.kg!) * s.reps!, 0) : null };
}

/** Körperfett aus Umfängen (US-Navy-Formel, cm). Nur eine Schätzung, oft 3 bis 4 Punkte daneben. */
export function bodyFat(form: 'm' | 'w', b: { height?: number; waist?: number; neck?: number; hip?: number }): number | null {
  const { height: h, waist: w, neck: n, hip } = b; if (!h || !w || !n || h < 120 || h > 230 || (form === 'w' && !hip)) return null;
  const x = form === 'w' ? w + hip! - n : w - n; if (x <= 0) return null; const l = Math.log10;
  const v = form === 'w' ? 495 / (1.29579 - 0.35004 * l(x) + 0.221 * l(h)) - 450 : 495 / (1.0324 - 0.19077 * l(x) + 0.15456 * l(h)) - 450;
  return v >= 2 && v <= 60 ? Math.round(v * 10) / 10 : null;
}
export const lean = (kg: number, fat: number) => Math.round(kg * (1 - fat / 100) * 10) / 10;

/** Veränderung pro Woche als gerade Linie durch alle Messungen. Braucht 3 Werte über mindestens 10 Tage. */
export function perWeek(p: { t: number; v: number }[]): number | null {
  if (p.length < 3) return null; const d = p.map(x => x.t / 864e5); if (Math.max(...d) - Math.min(...d) < 10) return null;
  const mt = d.reduce((a, b) => a + b, 0) / d.length, mv = p.reduce((a, b) => a + b.v, 0) / p.length; let a = 0, b = 0; p.forEach((x, i) => { a += (d[i] - mt) * (x.v - mv); b += (d[i] - mt) ** 2; });
  return Math.round((a / b) * 7 * 100) / 100;
}
