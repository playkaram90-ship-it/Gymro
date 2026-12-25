import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoPlan } from '../src/core/logic';
const k = (o: ReturnType<typeof autoPlan>) => o.map(x => `${x.kind[0]}${x.s}:${x.item}.${x.n}`).join(' ');
test('16 Sätze: jeder Satz einmal, am Ende keine Pause', () => { const o = autoPlan([1, 2, 3, 4].map(() => ({ sets: 4, done: 0, work: 30, rest: 180 })), 5); assert.equal(o.filter(x => x.kind === 'work').length, 16); assert.equal(o.filter(x => x.kind === 'rest').length, 15); assert.equal(o.at(-1)!.kind, 'work'); assert.equal(o.reduce((a, x) => a + x.s, 0), 5 + 16 * 30 + 15 * 180); });
test('Pause zeigt den nächsten Satz, gemachte Sätze fallen weg', () => assert.equal(k(autoPlan([{ sets: 2, done: 1, work: 30, rest: 90 }, { sets: 1, done: 0, work: 40, rest: 60 }], 5)), 'p5:0.2 w30:0.2 r90:1.1 w40:1.1'));
test('Supersatz wechselt ohne Pause, ungleiche Satzzahl', () => assert.equal(k(autoPlan([{ sets: 2, done: 0, work: 30, rest: 90, ss: true }, { sets: 1, done: 0, work: 40, rest: 60 }], 0)), 'w30:0.1 p5:1.1 w40:1.1 r60:0.2 w30:0.2'));
test('Alles fertig: nichts zu tun', () => assert.deepEqual(autoPlan([{ sets: 2, done: 2, work: 30, rest: 90 }], 5), []));
test('Pause 0 wird zum kurzen Umbau', () => assert.equal(k(autoPlan([{ sets: 2, done: 0, work: 20, rest: 0 }], 0)), 'w20:0.1 p5:0.2 w20:0.2'));
