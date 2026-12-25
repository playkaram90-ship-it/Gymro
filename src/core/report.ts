import { bestSet, bwAt, isStalled, lastSession, maxOf, recsOf, setText, suggest, avgRest } from '../actions';
import { exName, kgText, num, t, type Key } from '../i18n';
import { activePlan, cfg, ex, focusOf, lastByGroup, sessionsOf, setsOf, today, trainings, usedEx } from '../store';
import { addDays, diffDays, GROUPS, isWork, monday } from './logic';
/** Wochenbericht ohne Internet. Jeder Satz kommt aus einer Rechnung. */
export function weekReport(): string[] {
  const a = monday(today()), l = trainings(), wk = l.filter(w => w.date >= a), prev = l.filter(w => w.date >= addDays(a, -7) && w.date < a), n = (x: typeof l) => x.flatMap(w => setsOf(w.id)).filter(isWork).length, o: string[] = [];
  if (!l.length) return [t('noDataText')];
  o.push(t('rWeek', { n: wk.length, g: cfg().goal, s: n(wk) })); const p = n(prev); if (p && wk.length) o.push(n(wk) >= p ? t('rMore', { n: n(wk) - p }) : t('rLess', { n: p - n(wk) }));
  const rec = wk.flatMap(w => setsOf(w.id).filter(s => recsOf(w).includes(s.id))); if (rec.length) o.push(t('rRecords', { l: [...new Map(rec.map(s => [s.ex, s])).values()].slice(0, 3).map(s => `${exName(ex(s.ex))} ${setText(ex(s.ex)!, s)}`).join(', ') }));
  const lb = lastByGroup(), miss = GROUPS.filter(g => lb[g] && diffDays(lb[g]!, today()) > 7 && diffDays(lb[g]!, today()) <= 28); if (miss.length) o.push(t('rMissing', { l: miss.map(g => t(('g_' + g) as Key)).join(', ') }));
  const up = usedEx().slice(0, 15).map(id => ({ id, s: suggest(id, ex(id)!.lo, ex(id)!.hi) })).filter(x => x.s.why === 'up').slice(0, 3); if (up.length) o.push(t('rUp', { l: up.map(x => `${exName(ex(x.id))} ${kgText(ex(x.id)!, x.s.kg)}`).join(', ') }));
  const st = usedEx().slice(0, 12).filter(isStalled).slice(0, 2); if (st.length) o.push(t('rStall', { l: st.map(id => exName(ex(id))).join(', ') }));
  const legs = lb.legs; if (!legs || diffDays(legs, today()) > 28) o.push(t('rLegs'));
  const ar = wk.map(avgRest).filter(Boolean) as number[]; if (ar.length) o.push(t('rRest', { m: num(ar.reduce((x, y) => x + y, 0) / ar.length / 60, 1) }));
  return o;
}
/** Knappe Zusammenfassung für die KI. Keine Namen von Freunden, keine Fotos. Körpergewicht nur mit Zustimmung. */
export function aiContext(withBody: boolean) {
  const l = trainings().slice(0, 24), bw = bwAt();
  return {
    today: today(), weekGoal: cfg().goal, ...(withBody && bw ? { bodyweightKg: bw } : {}),
    plan: activePlan()?.days.map(d => ({ day: d.name, exercises: d.items.map(i => `${exName(ex(i.ex))} ${i.sets}x${i.lo}-${i.hi}`) })),
    workouts: l.map(w => ({ date: w.date, focus: focusOf(w), sets: [...new Set(setsOf(w.id).map(s => s.ex))].map(id => `${exName(ex(id))}: ${setsOf(w.id).filter(s => s.ex === id && isWork(s)).map(s => setText(ex(id)!, s)).join(', ')}`) })),
    bests: usedEx().slice(0, 25).map(id => { const e = ex(id)!, b = bestSet(id), m = sessionsOf(id).map(s => maxOf(id, s.sets, s.date)?.v ?? 0).sort((x, y) => y - x)[0]; return { exercise: exName(e), best: b ? setText(e, b) : null, ...(m && (withBody || e.art !== 'belt') ? { estimatedMaxKg: Math.round(m) } : {}), last: lastSession(id)?.date, stalled: isStalled(id) }; }),
    report: weekReport(),
  };
}
