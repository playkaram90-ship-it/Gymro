import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as L from '../src/core/logic';
import type { Exercise, SetRow, PlanDay } from '../src/core/types';
const cat = JSON.parse(fs.readFileSync(new URL('../src/core/catalog.json', import.meta.url), 'utf8')) as Exercise[];
const ex = (id: string) => cat.find(e => e.id === id)!;
let n = 0; const S = (o: Partial<SetRow>): SetRow => ({ id: 's' + n++, upd: 0, w: 'w', ex: 'bench', nr: 1, type: 'n', kg: null, reps: null, ...o });
const ses = (date: string, ...s: [number | null, number | null][]) => ({ date, sets: s.map(([kg, reps]) => S({ kg, reps })) });

test('Maximum: Beispiele aus TECHNIK.md', () => {
  assert.equal(Math.round(L.e1rm('belt', 40, 5, 75)!), 59);
  assert.equal(Math.round(L.e1rm('bar', 100, 4)!), 113);
  assert.equal(L.e1rm('bar', 100, 1), 100);
  assert.equal(L.e1rm('bar', 100, 16), null);
  assert.equal(L.e1rm('bar', null, 5), null);
  assert.equal(L.e1rm('belt', 40, 5, null), null, 'ohne Körpergewicht kein Wert');
  assert.equal(L.rough(10), true); assert.equal(L.rough(9), false);
});
test('Wiederholungen lesen', () => {
  assert.deepEqual(L.parseReps('5–7'), { reps: 5, max: 7 });
  assert.deepEqual(L.parseReps(''), { reps: null });
  assert.deepEqual(L.parseReps('12'), { reps: 12 });
});
test('Körpergewicht vom Datum', () => {
  const w = [{ id: 'a', upd: 0, date: '2026-01-10', kg: 70 }, { id: 'b', upd: 0, date: '2026-02-10', kg: 72 }];
  assert.equal(L.weightAt(w, '2026-02-01'), 70); assert.equal(L.weightAt(w, '2026-03-01'), 72); assert.equal(L.weightAt(w, '2025-01-01'), 70); assert.equal(L.weightAt([], '2026-01-01'), null);
});
test('Nächster Schritt', () => {
  const b = ex('bench'), go = (s: L.Session[], today = '2026-01-20') => L.nextStep(b, s, 5, 8, today);
  assert.deepEqual(go([]), { kg: null, why: 'start' });
  assert.equal(L.nextStep(b, [], 5, 8, '2026-01-20', 85).kg, 85);
  assert.equal(go([ses('2026-01-15', [80, 8], [80, 8], [80, 8])]).kg, 82.5);
  assert.equal(go([ses('2026-01-15', [80, 8], [80, 7])]).why, 'same');
  assert.equal(go([ses('2026-01-15', [80, null])]).why, 'note');
  const d = go([ses('2026-01-10', [80, 4], [80, 3]), ses('2026-01-15', [80, 4], [80, 4])]); assert.equal(d.why, 'down'); assert.ok(d.kg! >= 72 && d.kg! <= 76);
  assert.equal(go([ses('2026-01-15', [80, 4])]).why, 'same', 'einmal drunter reicht nicht');
  assert.equal(go([ses('2026-01-01', [80, 8])]).why, 'break');
  assert.equal(go([ses('2026-01-10', [80, 8])]).why, 'up', 'genau 10 Tage ist noch keine lange Pause');
});
test('Rekord', () => {
  const b = ex('bench'), old = [S({ kg: 100, reps: 4 })];
  assert.equal(L.isRecord(b, S({ kg: 102.5, reps: 1 }), old), true);
  assert.equal(L.isRecord(b, S({ kg: 100, reps: 5 }), old), true);
  assert.equal(L.isRecord(b, S({ kg: 100, reps: 4 }), old), false);
  assert.equal(L.isRecord(b, S({ kg: 120, reps: 5, type: 'w' }), old), false);
  assert.equal(L.isRecord(b, S({ kg: 60, reps: 5 }), []), false, 'erstes Mal');
  assert.equal(L.isRecord(ex('pullbw'), S({ reps: 29 }), [S({ reps: 28 })]), true);
  assert.equal(L.isRecord(ex('lsit'), S({ sec: 20 }), [S({ sec: 25 })]), false);
});
test('Scheiben', () => { assert.deepEqual(L.plates(42).map(p => p[0]), [25, 15, 2]); assert.deepEqual(L.plates(40).map(p => p[0]), [25, 15]); assert.deepEqual(L.plates(0), []); });
test('Sätze pro Muskel: Neben zählt halb, Aufwärmen nicht', () => {
  const m = L.setsPerMuscle([S({}), S({}), S({ type: 'w' })], id => ex(id)); assert.equal(m.chest, 2); assert.equal(m.triceps, 1);
});
test('Zählt als Training', () => {
  const w = { id: 'w', upd: 0, date: '2026-01-01' };
  assert.equal(L.counts(w, [S({}), S({})]), false); assert.equal(L.counts(w, [S({}), S({}), S({})]), true);
  assert.equal(L.counts({ ...w, start: 0.5, end: 21 * 60e3 }, []), true); assert.equal(L.counts({ ...w, kind: 'start' }, [S({}), S({}), S({})]), false);
});
test('Serie und Auszeit', () => {
  const d = ['2026-01-05', '2026-01-07', '2026-01-12', '2026-01-14', '2026-01-26', '2026-01-28'];
  assert.equal(L.streak(d, 2, [], '2026-01-29'), 1);
  assert.equal(L.streak(d, 2, [{ id: 'p', upd: 0, from: '2026-01-19', to: '2026-01-25', why: '' }], '2026-01-29'), 3);
  assert.equal(L.streak(d.slice(0, 4), 2, [], '2026-01-20'), 2, 'laufende Woche bricht nicht');
});
test('Heute: am längsten her zuerst, nie Trainiertes nur als Angebot', () => {
  const day = (id: string, ...e: string[]): PlanDay => ({ id, name: id, items: e.map((x, i) => ({ id: id + i, ex: x, sets: 3, lo: 5, hi: 8, rest: 60 })) });
  const r = L.rankDays([day('legs', 'squat', 'legpress'), day('push', 'bench', 'incline'), day('pull', 'pullup', 'row')], { chest: '2026-01-08', back: '2026-01-05' }, {}, id => ex(id), '2026-01-10');
  assert.deepEqual(r.map(x => x.i), [2, 1, 0]); assert.equal(r[2].offer, true); assert.equal(r[0].since, 5);
});
test('Duelle', () => {
  assert.equal(L.keepUp(5, 3), 1); assert.ok(Math.abs(L.keepUp(2, 3) - 0.667) < 0.01); assert.equal(L.strengthRatio('bar', 150, 75), 2); assert.equal(L.strengthRatio('belt', 75, 75), 2); assert.equal(L.progressPct(100, 110), 10);
});
test('Timer rechnet mit Zeitpunkten', () => {
  const g = L.guided(0, 3, 40, 180); assert.equal(g.length, 6); assert.equal(g[g.length - 1].end, (5 + 40 * 3 + 180 * 2) * 1000);
  assert.deepEqual(L.phaseAt(g, 5000), { i: 1, left: 40000, over: 0 }); assert.equal(L.phaseAt(g, 1e9).i, 6);
  assert.equal(L.tabata(0).length, 16); assert.equal(L.emom(0, 10).length, 11); assert.equal(L.clock(179001), '3:00'); assert.equal(L.clock(179001, true), '2:59');
});
test('CSV', () => { assert.equal(L.csvCell('a;b'), '"a;b"'); assert.equal(L.csvCell('=1+1'), "'=1+1"); assert.equal(L.csvCell(-5), '-5'); assert.equal(L.csvCell(null), ''); });
test('Stillstand', () => { const s = (v: number[]) => v.map((k, i) => ses('2026-01-' + (10 + i), [k, 5])); assert.equal(L.stalled(ex('bench'), s([80, 80, 80, 80, 80]), () => 75), true); assert.equal(L.stalled(ex('bench'), s([80, 80, 80, 80, 85]), () => 75), false); });
test('Import mit erfundenem Beispiel', () => {
  const r = L.importTracker({ sessions: { start: { date: '2026-01-01', kind: 'start', sets: [{ ex: 'bench', kg: 60, r: '4–6', n: '' }] }, a: { date: '2026-01-02', focus: ['Brust'], sets: [{ ex: 'bench', kg: 50, r: '5–7', n: '2–3' }, { ex: 'row', kg: null, r: '', n: '2' }, { ex: 'gibtsnicht', kg: 1 }] } }, weights: { x: { date: '2026-01-01', kg: 80 } } }, id => cat.some(e => e.id === id), 1);
  assert.equal(r.workouts.length, 2); assert.equal(r.sets.length, 5); assert.equal(r.skipped, 1);
  const s = r.sets.filter(x => x.w === 'imp-a'); assert.deepEqual([s[0].reps, s[0].repsMax, s[0].kg], [5, 7, 50]); assert.equal(s[2].kg, null); assert.equal(s[2].reps, null);
});
test('Katalog: Kennungen eindeutig, sechs Namen, gültige Muskeln', () => {
  assert.equal(new Set(cat.map(e => e.id)).size, cat.length);
  for (const e of cat) { assert.ok(e.names.length === (e.ext ? 1 : 6) && e.names.every(Boolean), e.id); assert.ok(e.main.length && [...e.main, ...e.sec].every(m => m in L.GROUP), e.id + e.main); }
});
