import { cfg, all, setsOf, today, trainings } from './store';
import { recsOf } from './actions';
import { addDays, monday, streak } from './core/logic';
/** Avatar steigt auf: durchgezogene Wochen und Rekorde zählen. Stufe 1 Gürtel, 2 Kreide, 3 Hantel, 4 Strahlen. */
export function level() {
  const l = trainings(), g = cfg().goal, wk = new Map<string, number>(); for (const w of l) wk.set(monday(w.date), (wk.get(monday(w.date)) ?? 0) + 1);
  const weeks = [...wk.values()].filter(n => n >= g).length, recs = l.reduce((a, w) => a + recsOf(w).length, 0), p = weeks * 2 + recs, steps = [4, 12, 26, 50], n = steps.filter(s => p >= s).length;
  return { n, points: p, next: steps[n], weeks, recs };
}
export const BADGES = ['b_first', 'b_ten', 'b_fifty', 'b_streak4', 'b_streak12', 'b_rec10', 'b_early'] as const;
export function badges(): (typeof BADGES)[number][] {
  const l = trainings(), s = streak(l.map(w => w.date), cfg().goal, all('pause'), today()), r = level().recs;
  return BADGES.filter(b => ({ b_first: l.length >= 1, b_ten: l.length >= 10, b_fifty: l.length >= 50, b_streak4: s >= 4, b_streak12: s >= 12, b_rec10: r >= 10, b_early: l.some(w => w.start && new Date(w.start).getHours() < 7) })[b]);
}
void addDays; void setsOf;
