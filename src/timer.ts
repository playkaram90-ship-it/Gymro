import { useEffect, useState, useSyncExternalStore } from 'react';
import N from '../modules/gymro-native';
import { getKv, setKv } from './db';
import { cfg, getLive, setLive } from './store';
import { emom, guided, phaseAt, restTimer, tabata, type Phase, type PhaseKind } from './core/logic';
import { t } from './i18n';
/** Der Timer besteht nur aus festen Endzeitpunkten. Der Android-Dienst hält sie, auch wenn die App beendet wird. */
export type TKind = 'rest' | 'guided' | 'tabata' | 'emom' | 'custom' | 'auto';
type P = Phase & { title: string; text: string; i?: number; item?: string; n?: number; next?: string };
export type TState = { kind: TKind; start: number; phases: P[]; len: number; all?: number; next?: string; skipped?: number; [k: string]: unknown };
let S: TState | null = null; const subs = new Set<() => void>(); const bump = () => subs.forEach(f => f());
const read = (s: string | null): TState | null => { try { const x = s ? JSON.parse(s) : null; return x?.phases?.length ? x : null; } catch { return null; } };
export function initTimer() { S = N ? read(N.getTimer()) : read(getKv('timer')); bump(); N?.addListener('onTimer', e => { const n = read(e.state); if (n && S) n.len = Math.max(S.len, ...n.phases.slice(0, 1).map(p => p.end - Date.now())); S = n; bump(); }); }
export const useTimer = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => S, () => S);
export const getTimer = () => S;
/** Zeichnet neu, solange ein Timer oder eine Stoppuhr läuft. */
export function useTick(on: boolean, ms = 200) { const [, set] = useState(0); useEffect(() => { if (!on) return; const i = setInterval(() => set(n => n + 1), ms); return () => clearInterval(i); }, [on, ms]); }
const NAMES: Record<PhaseKind, () => string> = { prep: () => t('tPrep'), work: () => t('tWork'), rest: () => t('tRest') };
function begin(kind: TKind, ph: Phase[], text: string, next?: string) {
  const l = getLive(); if (l?.auto) setLive({ ...l, auto: undefined });
  const start = Date.now(), len = ph[0].end - start, c = cfg();
  const phases = ph.map((p, i) => ({ ...p, title: NAMES[p.kind](), text: kind === 'rest' ? text : `${text}${p.set ? ` · ${p.set}/${ph[ph.length - 1].set}` : ''}`, i }));
  S = { kind, start, phases, len, all: ph.length, next, sound: c.sound, vibrate: c.vibrate, channel: t('timer'), plus: '+15 s', skip: t('skip'), doneTitle: kind === 'rest' ? t('tGo') : t('tDone'), doneText: text, overTitle: t('tOver') };
  if (N) N.startTimer(JSON.stringify(S)); else setKv('timer', JSON.stringify(S)); bump();
}
/** Ganzes Training in einer Kette. Alle Zeiten stehen von Anfang an fest, damit es auch bei gesperrtem Handy weiterläuft. */
export function startAuto(ph: { kind: PhaseKind; s: number; item: string; n: number; text: string }[]) {
  if (!ph.length) return; const start = Date.now(), c = cfg(); let at = start;
  const phases = ph.map((p, i) => ({ kind: p.kind, end: (at += p.s * 1000), title: p.kind === 'work' ? t('autoWork') : NAMES[p.kind](), text: p.text, item: p.item, n: p.n, i }));
  S = { kind: 'auto', start, phases, len: ph[0].s * 1000, all: ph.length, sound: c.sound, vibrate: c.vibrate, channel: t('timer'), plus: '+15 s', skip: t('skip'), doneTitle: t('tDone'), doneText: t('allDone'), overTitle: t('tOver') };
  save();
}
export const startRest = (s: number, text: string) => { if (s > 0) begin('rest', restTimer(Date.now(), s), text, text); else stopTimer(); };
export const startGuided = (sets: number, work: number, rest: number, text: string) => begin('guided', guided(Date.now(), sets, work, rest, cfg().prep), text);
export const startInterval = (k: 'tabata' | 'emom' | 'custom', o: { rounds: number; work: number; rest: number }, text: string) => { const now = Date.now(); begin(k, k === 'tabata' ? tabata(now) : k === 'emom' ? emom(now, o.rounds) : guided(now, o.rounds, o.work, o.rest, cfg().prep), text); };
export function stopTimer() { S = null; N?.stopTimer(); if (!N) setKv('timer', null); bump(); }
export function shift(d: number) {
  if (!S) return; const now = Date.now(), i = phaseAt(S.phases, now).i; if (i >= S.phases.length) { if (d > 0) S = { ...S, start: now, len: d * 1000, phases: [{ ...S.phases[S.phases.length - 1], end: now + d * 1000 }] }; else return; }
  else S = { ...S, phases: S.phases.map((p, k) => (k >= i ? { ...p, end: Math.max(now, p.end + d * 1000) } : p)) };
  S.len = Math.max(S.len, S.phases[Math.min(i, S.phases.length - 1)].end - now); save();
}
export function skipPhase() { if (!S) return; const now = Date.now(), { i, left } = phaseAt(S.phases, now); if (i >= S.phases.length - 1) return stopTimer(); const rest = S.phases.slice(i + 1).map(p => ({ ...p, end: p.end - left })); S = { ...S, start: now, phases: rest, len: rest[0].end - now, skipped: (S.skipped ?? 0) + i + 1 }; save(); }
/** Anhalten: Die Uhr steht, der Stand liegt im Training und übersteht auch einen Neustart. */
export function holdAuto() { const l = getLive(); if (!l?.auto || S?.kind !== 'auto' || phaseAt(S.phases, Date.now()).i >= S.phases.length) return; setLive({ ...l, auto: { ...l.auto, hold: { at: Date.now(), s: S } } }); stopTimer(); }
export function resumeAuto() { const l = getLive(), h = l?.auto?.hold; if (!l?.auto || !h) return; const d = Date.now() - h.at, s = h.s as TState; setLive({ ...l, auto: { ...l.auto, hold: undefined } }); S = { ...s, start: s.start + d, phases: s.phases.map(p => ({ ...p, end: p.end + d })) }; save(); }
function save() { if (N) N.startTimer(JSON.stringify(S)); else setKv('timer', JSON.stringify(S)); bump(); }
/** Länge der laufenden Phase, für die Fläche, die sich leert. */
export const phaseLen = (s: TState, i: number) => (i === 0 ? s.len : s.phases[i].end - s.phases[i - 1].end);
