import { test } from 'node:test';
import assert from 'node:assert/strict';
import { talkBody, talkRead } from '../supabase/functions/coach/talk';
const out = (o: object) => ({ stop_reason: 'end_turn', content: [{ type: 'thinking' }, { type: 'text', text: JSON.stringify(o) }] }), known = (i: string) => i === 'bench';
test('KI-Antwort wird geprüft: Unbekanntes und Unmögliches fällt weg', () => {
  const r = talkRead(out({ say: 'Ok', save: false, days_ago: -3, items: [{ exercise_id: 'bench', said: 'Bank', kg: 80, reps: [8, 0, 7.5, 7] }, { exercise_id: 'erfunden', said: 'X', kg: 99999, reps: [] }], changes: [{ day: 'A', exercise: 'B', sets: 99, reps_min: 1, reps_max: 2, reason: '' }] }), known)!;
  assert.deepEqual(r.items, [{ exercise_id: 'bench', said: 'Bank', kg: 80, reps: [8, 7] }, { exercise_id: null, said: 'X', kg: null, reps: [] }]); assert.equal(r.days_ago, 0); assert.equal(r.changes.length, 0);
});
test('Abgebrochen, abgelehnt oder kaputt: keine Antwort', () => { assert.equal(talkRead({ ...out({ say: '', items: [] }), stop_reason: 'refusal' }, known), null); assert.equal(talkRead({ stop_reason: 'end_turn', content: [{ type: 'text', text: '{"say' }] }, known), null); });
test('Anfrage beginnt mit der Person und trägt den Entwurf', () => { const b = talkBody({ text: 'nein 85', lang: 'de', exercises: [['bench', 'Bankdrücken']], context: {}, draft: [{ exercise_id: 'bench', said: 'Bank', kg: 80, reps: [8] }], history: [{ me: false, text: 'Hi' }, { me: true, text: 'Bank 80 mal 8' }, { me: false, text: 'Notiert' }] }); assert.deepEqual(b.messages.map(m => m.role), ['user', 'assistant', 'user']); assert.match(b.messages[2].content, /"kg":80/); });
