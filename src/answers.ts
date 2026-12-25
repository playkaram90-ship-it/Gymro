import { bestSet, isStalled, lastSession, ranked, setText, suggest, whyText } from './actions';
import type { Index } from './core/parse';
import { addDays, diffDays, GROUP, GROUPS, isWork } from './core/logic';
import { weekReport } from './core/report';
import { askKind, type Line } from './core/talk';
import { ago, exName, kgText, ltr, repsText, secText, t, type Key } from './i18n';
import { activePlan, ex, getLive, lastByGroup, setsOf, today, trainings, usedEx } from './store';
/** Antworten aus den eigenen Daten, ohne Internet. null: Das kann nur eine KI beantworten. */
export function answer(text: string, ix: Index, cur?: string | null): string | null {
  const { kind, ex: said } = askKind(text, ix), id = said ?? (/\b(hier|jetzt|here|now)\b/i.test(text) ? cur ?? null : null), e = id ? ex(id) : undefined, name = e ? exName(e) : '';
  if (e && id) {
    const last = lastSession(id), b = bestSet(id); if (!last && !b) return t('ansNever', { x: name });
    if (kind === 'best') return b ? t('ansBest', { x: name, v: ltr(setText(e, b)) }) : t('ansNever', { x: name });
    if (kind === 'last' && last) return t('ansLast', { x: name, d: ago(diffDays(last.date, today())), v: ltr(last.sets.filter(isWork).map(s => setText(e, s)).join(', ')) });
    const s = suggest(id, e.lo, e.hi), v = e.hold ? secText(s.sec) : e.art === 'body' ? `${repsText(s.reps(0))}×` : `${kgText(e, s.kg)} × ${repsText(s.reps(0))}`; return `${t('ansNext', { x: name, v: ltr(v) })} ${whyText(id, s) ?? ''}`.trim();
  }
  const l = trainings(), lb = lastByGroup(), g = (x: string) => t(('g_' + x) as Key);
  if (kind === 'today') {
    const live = getLive(); if (live) return t('ansRunning'); const p = activePlan(), r = ranked()[0], d = r && p?.days[r.i]; if (d) return `${t('ansToday', { d: d.name })} ${r.since == null ? t('firstTime') : t('longest', { d: ago(r.since) })}`;
    if (!l.length) return t('noDataText'); const old = [...GROUPS].sort((a, b) => ((lb[a] ?? '') < (lb[b] ?? '') ? -1 : 1)).slice(0, 2); return t('ansGroups', { l: old.map(g).join(', ') });
  }
  if (kind === 'week') return weekReport().slice(0, 4).join(' ');
  if (kind === 'month') { const m = l.filter(w => w.date > addDays(today(), -30)), n = m.flatMap(w => setsOf(w.id)).filter(isWork).length, days = new Set(m.map(w => w.date)).size; return m.length ? t('ansMonth', { n: days, s: n }) : t('noDataText'); }
  if (kind === 'stall') { const st = usedEx().slice(0, 15).filter(isStalled).slice(0, 4); return st.length ? `${t('rStall', { l: st.map(i => exName(ex(i))).join(', ') })} ${t('ansStallTip')}` : t('ansNoStall'); }
  if (kind === 'missing') { const p = activePlan(), has = new Set(p?.days.flatMap(d => d.items.flatMap(i => ex(i.ex)?.main ?? [])) ?? []); if (!p) return null; const hg = new Set([...has].map(m => GROUP[m])), miss = GROUPS.filter(x => !hg.has(x)); return miss.length ? t('ansMissing', { l: miss.map(g).join(', ') }) : t('ansComplete'); }
  return null;
}
/** „Wie letztes Mal“ mit den echten Werten füllen. Ohne letztes Mal bleibt es leer. */
export function fillSame(lines: Line[], id: () => string): Line[] {
  return lines.flatMap(l => {
    if (!l.same) return [l]; const e = l.ex ? ex(l.ex) : undefined, s = l.ex ? lastSession(l.ex)?.sets.filter(isWork) ?? [] : [], o: Line[] = [];
    for (const x of s) { const r = e?.hold ? x.sec : x.reps, p = o[o.length - 1]; if (p && p.kg === x.kg) p.reps.push(...(r ? [r] : [])); else o.push({ id: o.length ? id() : l.id, ex: l.ex, said: l.said, kg: x.kg, reps: r ? [r] : [] }); }
    return o.length ? o : [{ ...l, same: false }];
  });
}
