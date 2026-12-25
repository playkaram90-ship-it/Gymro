import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
const A = '00000000-0000-0000-0000-00000000000a', B = '00000000-0000-0000-0000-00000000000b', X = '00000000-0000-0000-0000-0000000000ee';
const db = new PGlite(); let crew = '', code = '';
const as = async <T = any>(u: string | null, q: string, p: unknown[] = []): Promise<T[]> => db.transaction(async t => { await t.query(`select set_config('request.uid', $1, true)`, [u ?? '']); await t.exec(`set local role ${u ? 'authenticated' : 'anon'}`); return (await t.query<T>(q, p)).rows; });
const row = (kind: string, id: string, data: object, upd = Date.now()) => ({ kind, id, data: { id, upd, ...data }, upd });
const push = (u: string, r: object[]) => as(u, 'select push_rows($1::jsonb) n', [JSON.stringify(r)]).then(x => x[0].n);
const no = (p: Promise<unknown>) => assert.rejects(p);
const D = (n: number) => { const d = new Date(Date.now() + n * 864e5); return d.toISOString().slice(0, 10); };
const training = (id: string, date: string, ex: string, kg: number | null, reps: number, extra = {}) => { const e = Date.now(); return [row('workout', id, { date, start: e - 36e5, end: e, note: 'geheim', ...extra }), ...[1, 2, 3].map(i => row('set', id + i, { w: id, ex, type: 'n', kg, reps }))]; };
before(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth; create table auth.users (id uuid primary key); create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$; grant usage on schema auth, public to anon, authenticated, service_role; grant execute on function auth.uid() to anon, authenticated;`);
  await db.exec(fs.readFileSync(new URL('../supabase/migrations/0001_gymro.sql', import.meta.url), 'utf8')); await db.exec(fs.readFileSync(new URL('../supabase/migrations/0002_bild.sql', import.meta.url), 'utf8'));
  for (const [u, n] of [[A, 'Ada'], [B, 'Ben'], [X, 'Fremd']]) { await db.query('insert into auth.users values ($1)', [u]); await as(u, 'insert into profiles (id, name, goal) values ($1, $2, 2)', [u, n]); }
  const c = (await as(A, `select * from new_crew('Montag')`))[0]; crew = c.id; code = c.code;
});
test('Einladung: Code, Leerzeichen und Kleinschreibung egal, falscher Code geht nicht', async () => {
  assert.match(code, /^[A-Z2-9]{8}$/); assert.equal((await as(B, 'select join_crew($1) k', ['WRONG123']))[0].k, null);
  assert.equal((await as(B, 'select join_crew($1) k', [code.slice(0, 4).toLowerCase() + '-' + code.slice(4)]))[0].k, crew);
  assert.equal((await as(B, 'select * from crew_members')).length, 2); assert.equal((await as(X, 'select * from crews')).length, 0);
});
test('Körpergewicht, Trainings und Notizen sieht nur der Besitzer', async () => {
  await push(A, [row('body', 'g', { date: D(-30), kg: 80 }), ...training('t1', D(0), 'bench', 100, 5, { recs: ['t11'] })]);
  await push(B, [row('body', 'g', { date: D(-30), kg: 60 }), ...training('t1', D(0), 'bench', 90, 5)]);
  assert.equal((await as(A, 'select * from rows')).length, 5); for (const u of [B, X]) assert.equal((await as(u, 'select * from rows where user_id = $1', [A])).length, 0);
  await no(as(null, 'select * from rows')); await no(as(null, 'select * from profiles')); await no(as(B, `select weight_at($1, current_date)`, [A])); await no(as(B, 'select * from v_sets')); await no(as(B, `select best_value($1,'bench','bar','strength',null,current_date)`, [A]));
  await no(as(B, `insert into rows (user_id, kind, id, data, upd) values ($1,'body','x','{}',1)`, [A])); await no(as(B, `update rows set upd = 1`));
  const f = await as(B, 'select * from feed where user_id = $1', [A]); assert.equal(f.length, 2); assert.ok(!JSON.stringify(f).includes('geheim')); assert.equal((await as(X, 'select * from feed')).length, 0);
});
test('Freigaben gelten sofort', async () => {
  await as(A, `update profiles set vis = '{"workouts":"none","records":"duel","live":"none","music":"none"}' where id = $1`, [A]); assert.equal((await as(B, 'select * from feed where user_id = $1', [A])).length, 0);
  assert.equal((await as(B, 'select * from ranking($1, 7)', [crew])).some((r: any) => r.user_id === A), false);
  await as(A, `update profiles set vis = '{"workouts":"crew","records":"crew","live":"crew","music":"none"}' where id = $1`, [A]);
  await as(A, `select set_live(now(), 'Bankdrücken', 'Lied', 'Band', 'Spotify')`); const l = await as(B, 'select * from live_now()'); assert.equal(l.length, 1); assert.equal(l[0].title, null, 'Musik ist nicht freigegeben'); await no(as(B, 'select title from live_status')); assert.equal((await as(X, 'select * from live_now()')).length, 0);
  await no(as(B, `update profiles set name = 'x' where id = $1`, [A]).then(async () => { assert.notEqual((await as(A, 'select name from profiles where id = $1', [A]))[0].name, 'Ada'); }));
});
test('Abgleich: zwei Handys offline, nichts geht verloren, der jüngere Stand gewinnt', async () => {
  const now = Date.now(); await push(A, [row('goal', 'z1', { kg: 1 }, now - 1000)]); await push(A, [row('goal', 'z2', { kg: 2 }, now - 900)]); await push(A, [row('goal', 'z1', { kg: 9 }, now - 500)]); await push(A, [row('goal', 'z1', { kg: 3 }, now - 700)]);
  const g = await as(A, `select id, (data->>'kg')::int kg from rows where kind = 'goal' order by id`); assert.deepEqual(g, [{ id: 'z1', kg: 9 }, { id: 'z2', kg: 2 }]);
});
const duel = async (k: string, ex: string | null, art: string | null) => { const d = (await as(A, 'select new_duel($1,$2,$3,$4,$5,$6,$7,$8,false,$9::jsonb) d', [crew, k, ex, ex, art, D(-1), D(20), 'Shake', JSON.stringify([{ id: B, team: 0 }])]))[0].d; await as(B, 'select answer_duel($1, true)', [d]); await as(A, 'select duel_refresh($1)', [d]); return { d, p: Object.fromEntries((await as(B, 'select user_id, points, place from duel_players where duel_id = $1', [d])).map((r: any) => [r.user_id === A ? 'A' : 'B', r])) as any }; };
test('Kraftduell: im Verhältnis zum Körpergewicht, und das Verhältnis bleibt geheim', async () => {
  const { d, p } = await duel('strength', 'bench', 'bar'); assert.equal(p.B.place, 1); assert.equal(p.A.place, 2); assert.equal(Number(p.B.points), 2); await no(as(B, 'select start_value from duel_players where duel_id = $1', [d])); await no(as(X, 'select duel_refresh($1)', [d])); assert.equal((await as(X, 'select * from duels')).length, 0); await no(as(B, 'update duel_players set points = 99'));
});
test('Fortschritt: Prozent seit Start', async () => { await push(A, training('alt', D(-10), 'row', 100, 5)); await push(A, training('neu', D(0), 'row', 110, 5)); await push(B, training('nb', D(0), 'row', 50, 5)); const { p } = await duel('progress', 'row', 'stack'); assert.equal(Number(p.A.points), 10); assert.equal(Number(p.B.points), 0); });
test('Wiederholungen und Durchzieher', async () => {
  await push(B, training('kl', D(0), 'pullbw', null, 17)); const r = await duel('reps', 'pullbw', 'body'); assert.equal(Number(r.p.B.points), 17); assert.equal(r.p.A.points, null);
  const c = await duel('consistency', null, null); assert.ok(Number(c.p.B.points) <= 100); assert.ok(Number(c.p.B.points) > 0);
});
test('Reaktionen nur auf Sichtbares, Konto löschen räumt alles weg', async () => {
  const f = (await as(B, `select id from feed where user_id = $1 and kind = 'record'`, [A]))[0].id; await as(B, `insert into reactions (feed_id, type) values ($1, 'strong')`, [f]); await no(as(X, `insert into reactions (feed_id, type) values ($1, 'strong')`, [f])); await no(as(B, `insert into reactions (feed_id, type) values ($1, 'strong')`, [f]));
  await as(A, 'select delete_me()'); assert.equal((await db.query('select 1 from rows where user_id = $1', [A])).rows.length, 0); assert.equal((await db.query('select 1 from feed where user_id = $1', [A])).rows.length, 0);
});
test('KI-Limit nur über den Server', async () => { await no(as(B, 'select ai_take($1, 2)', [B])); const q = async () => (await db.query<{ ok: boolean }>('select ai_take($1, 2) ok', [B])).rows[0].ok; assert.deepEqual([await q(), await q(), await q()], [true, true, false]); });
