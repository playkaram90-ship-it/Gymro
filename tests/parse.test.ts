import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildIndex, parseText, wordNum } from '../src/core/parse';
import type { Exercise } from '../src/core/types';
const cat = JSON.parse(fs.readFileSync(new URL('../src/core/catalog.json', import.meta.url), 'utf8')) as Exercise[];
const ix = buildIndex(cat), art = (id: string) => cat.find(e => e.id === id)?.art;
const C: [string, string][] = [
  ['Pull-ups 40 Kilo 6 6 5, Rudern 90 mal 8', 'pullup 40 6,6,5|row 90 8'],
  ['Bankdrücken 100 Kilo mal 4', 'bench 100 4'],
  ['bank drücken 80 kg 8 8 7', 'bench 80 8,8,7'],
  ['Pulli Abs 42,5 Kilo 5 5 4', 'pullup 42.5 5,5,4'],
  ['Tips 35 Killer 6 6 6', 'dip 35 6,6,6'],
  ['Klimmzüge plus zwanzig Kilo acht sieben sechs', 'pullup 20 8,7,6'],
  ['Zeitheben 10 Kilo 15 15 12', 'lateral 10 15,15,12'],
  ['Kniebeuge 3 Sätze 8 Wiederholungen mit 100 Kilo', 'squat 100 8,8,8'],
  ['Kreuzheben 140 x 5', 'deadlift 140 5'],
  ['Bankdrücken 3x8 80kg', 'bench 80 8,8,8'],
  ['Liegestütze 30 25 20', 'pushup - 30,25,20'],
  ['Muskel Ups 5 4 3', 'muscleup - 5,4,3'],
  ['es zett curls 30 kilo zwölf zehn neun', 'curl 30 12,10,9'],
  ['Beinpresse 120 Kilo 14 12 12 und dann Wadenheben 60 Kilo 15 15', 'legpress 120 14,12,12|calf 60 15,15'],
  ['Bankdrücken 80 mal 8, 85 mal 5, 90 mal 3', 'bench 80 8|bench 85 5|bench 90 3'],
  ['Face Pools 25 Kilo 20 20', 'facepull 25 20,20'],
  ['Heute Latzug 70 Kilo 10 10 8 danach Hammercurls 16 Kilo 12 11', 'latpull 70 10,10,8|hammer 16 12,11'],
  ['Schulterdrücken fünfundzwanzig Kilo neun acht acht', 'ohp 25 9,8,8'],
  ['bench press 100 kg 5 5 5, squats 120 kg 3 sets 5', 'bench 100 5,5,5|squat 120 5,5,5'],
  ['T-Bar Rudern 40 Kilo 3 mal 10', 'tbar 40 10,10,10'],
  ['Dips 27,5 kg 6/6/5', 'dip 27.5 6,6,5'],
  ['Barfiks 20 kg 6 5 5', 'pullup 20 6,5,5'],
  ['Bankdrucken 82 komma 5 kilo 6 6', 'bench 82.5 6,6'],
  ['Quatschübung 50 Kilo 5 5', '? 50 5,5'],
];
for (const [t, want] of C) test(t, () => assert.equal(parseText(t, ix, art).map(p => `${p.ex ?? '?'} ${p.kg ?? '-'} ${p.reps.join(',')}`).join('|'), want));
test('Zahlwörter', () => { assert.equal(wordNum('hundertfuenf'), 105); assert.equal(wordNum('zweiundvierzig'), 42); assert.equal(wordNum('hallo'), null); });
