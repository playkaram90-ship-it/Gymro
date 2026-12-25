import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildIndex, unglue } from '../src/core/parse';
import { askKind, matchDay, step, type TalkState } from '../src/core/talk';
import type { Exercise } from '../src/core/types';
const cat = JSON.parse(fs.readFileSync(new URL('../src/core/catalog.json', import.meta.url), 'utf8')) as Exercise[];
const ix = buildIndex(cat), art = (id: string) => cat.find(e => e.id === id)?.art;
const run = (...say: string[]) => { let st: TalkState = { lines: [], last: null, day: 0 }, n = 0, did = ''; for (const s of say) { const r = step(st, s, ix, art, () => String(++n)); st = r.st; did = r.did; } return { did, day: st.day, out: st.lines.map(l => `${l.ex ?? '?' + l.said} ${l.same ? 'same' : `${l.kg ?? '-'} ${l.reps.join(',')}`}`).join('|') }; };
const C: [string[], string][] = [
  [['Also heute hab ich Bankdrücken gemacht 80 Kilo 3 mal 8 und dann Dips mit 20 Kilo zehn neun acht'], 'bench 80 8,8,8|dip 20 10,9,8'],
  [['Bankdrücken', '80 Kilo', '8 8 7'], 'bench 80 8,8,7'],
  [['Bankdrücken erster Satz 80 Kilo 8 zweiter Satz 80 Kilo 7 dritter Satz 75 Kilo 6'], 'bench 80 8,7|bench 75 6'],
  [['Bankdrücken 80 Kilo 8 Wiederholungen', 'dann 85 mal 5', 'und noch 90 mal 3'], 'bench 80 8|bench 85 5|bench 90 3'],
  [['Klimmzüge plus 20 Kilo 887'], 'pullup 20 8,8,7'],
  [['Seitheben 10 Kilo 15 12 10'], 'lateral 10 15,12,10'],
  [['Liegestütze 30 25 20'], 'pushup - 30,25,20'],
  [['Bankdrücken 80 Kilo 8 8 8', 'nein 85 Kilo'], 'bench 85 8,8,8'],
  [['Bankdrücken 80 Kilo 8 8 8', 'nein 8 8 7'], 'bench 80 8,8,7'],
  [['Bankdrücken 80 Kilo 8', 'Dips 20 Kilo 8', 'lösch das'], 'bench 80 8'],
  [['Kniebeuge 8 Wiederholungen mit 100 Kilo', 'Kreuzheben 5 Wiederholungen mit 140'], 'squat 100 8|deadlift 140 5'],
  [['Dips mit 20, 10 9 8'], 'dip 20 10,9,8'],
  [['Bankdrücken wie letztes Mal'], 'bench same'],
  [['Bankdrücken 80 Kilo 8 85 Kilo 6'], 'bench 80 8|bench 85 6'],
  [['bench press 100 kg for 5 reps then squats 3 sets of 8 with 120 kg'], 'bench 100 5|squat 120 8,8,8'],
  [['بنش برس ٨٠ كيلو ٨ ٨ ٧'], 'bench 80 8,8,7'],
  [['Bench press 80 kilo 8 8 7 sonra barfiks 10 9'], 'bench 80 8,8,7|pullup - 10,9'],
  [['Développé couché 80 kilos 3 fois 8'], 'bench 80 8,8,8'],
  [['Press de banca 80 kilos 8 8 7'], 'bench 80 8,8,7'],
];
for (const [say, want] of C) test(say.join(' / '), () => assert.equal(run(...say).out, want));
test('Kurzhantel ist eine andere Übung', () => assert.notEqual(run('Kurzhantel Bankdrücken 30 Kilo 10 10').out, 'bench 30 10,10'));
test('Befehle', () => {
  assert.equal(run('Bankdrücken 80 Kilo 8', 'fertig').did, 'done'); assert.equal(run('speichern').did, 'save'); assert.equal(run('das war\'s').did, 'done');
  assert.equal(run('Gestern Bankdrücken 80 Kilo 8 8').day, 1); assert.equal(run('Gestern Bankdrücken 80 Kilo 8 8').out, 'bench 80 8,8'); assert.equal(run('das war gestern').did, 'day');
  assert.equal(run('Was soll ich heute trainieren?').did, 'ask'); assert.equal(run('wie viel soll ich beim Bankdrücken nehmen').did, 'ask'); assert.equal(run('hallo na').did, 'none');
});
test('Nichts erfinden: fehlende Werte bleiben leer', () => { assert.equal(run('Bankdrücken 80 Kilo').out, 'bench 80 '); assert.equal(run('Bankdrücken 3 mal 8').out, 'bench - 8,8,8'); });
test('Fragen', () => {
  const k = (s: string) => { const r = askKind(s, ix); return `${r.kind} ${r.ex ?? '-'}`; };
  assert.equal(k('Was soll ich heute trainieren?'), 'today -'); assert.equal(k('Was ist mein Rekord beim Bankdrücken?'), 'best bench'); assert.equal(k('Was habe ich letztes Mal bei Dips gemacht'), 'last dip');
  assert.equal(k('Wie viel soll ich bei Kniebeugen nehmen'), 'next squat'); assert.equal(k('Wo komme ich nicht weiter und warum?'), 'stall -'); assert.equal(k('Was fehlt in meinem Plan?'), 'missing -'); assert.equal(k('Wie war mein letzter Monat?'), 'month -'); assert.equal(k('Wie läuft meine Woche'), 'week -'); assert.equal(k('Wie wird das Wetter'), 'null -');
  assert.equal(k('What should I train today?'), 'today -'); assert.equal(k('ماذا أتدرب اليوم؟'), 'today -'); assert.equal(k('Bugün ne çalışmalıyım?'), 'today -'); assert.equal(k("Je travaille quoi aujourd'hui ?"), 'today -'); assert.equal(k('¿Qué entreno hoy?'), 'today -');
});
test('Zusammengeklebte Zahlen', () => { assert.deepEqual(unglue(1098), [10, 9, 8]); assert.deepEqual(unglue(121110), [12, 11, 10]); assert.equal(unglue(500), null); });
test('Tag im Plan', () => { const d = [{ n: 'a', items: [{ ex: 'bench' }, { ex: 'dip' }] }, { n: 'b', items: [{ ex: 'squat' }] }]; assert.equal(matchDay(d, ['bench', 'dip', 'curl'])?.n, 'a'); assert.equal(matchDay(d, ['squat']), undefined); });
