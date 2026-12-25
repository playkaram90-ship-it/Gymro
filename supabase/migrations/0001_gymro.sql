-- Gymro: Konten, Abgleich, Crews, Duelle. Läuft auf Supabase (Postgres mit auth.users).
-- Grundsatz: Alle Trainingsdaten liegen in "rows" und gehören nur dem Besitzer.
-- Freunde sehen nur das, was der Server daraus nach den Einstellungen des Besitzers freigibt.
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '' check (char_length(name) <= 40),
  avatar int not null default 0, level int not null default 0, goal int not null default 3 check (goal between 1 and 7),
  pic text check (char_length(pic) < 60000 and pic like 'data:image/jpeg;base64,%'), -- nur gefüllt, wenn der Nutzer sein Bild für die Crew freigibt
  fav text check (char_length(fav) <= 80), vis jsonb not null default '{"workouts":"crew","records":"crew","live":"none","music":"none"}',
  created_at timestamptz not null default now());

create sequence row_rev;
create table rows (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('workout','set','body','goal','plan','pause','exercise')),
  id text not null check (char_length(id) <= 80), data jsonb not null check (pg_column_size(data) < 200000),
  upd bigint not null, rev bigint not null default nextval('row_rev'), primary key (user_id, kind, id));
create index rows_rev on rows (user_id, rev);
create index rows_sets on rows (user_id, (data->>'w')) where kind = 'set';

create table crews (id uuid primary key default gen_random_uuid(), name text not null check (char_length(name) between 1 and 40), code text not null unique, owner uuid not null references auth.users on delete cascade, created_at timestamptz not null default now());
create table crew_members (crew_id uuid not null references crews on delete cascade, user_id uuid not null references auth.users on delete cascade, joined_at timestamptz not null default now(), primary key (crew_id, user_id));
create index on crew_members (user_id);
create table join_tries (user_id uuid not null, at timestamptz not null default now());

create table duels (
  id uuid primary key default gen_random_uuid(), crew_id uuid not null references crews on delete cascade, creator uuid not null references auth.users on delete cascade,
  kind text not null check (kind in ('strength','progress','consistency','reps')), ex text, ex_name text check (char_length(ex_name) <= 80), art text check (art in ('bar','belt','side','db','stack','body')),
  starts date not null, ends date not null, stake text check (char_length(stake) <= 140), challenge boolean not null default false, created_at timestamptz not null default now(),
  check (ends > starts and ends <= starts + 366), check (kind = 'consistency' or ex is not null), check (kind <> 'strength' or art <> 'body'));
create table duel_players (duel_id uuid not null references duels on delete cascade, user_id uuid not null references auth.users on delete cascade, team int not null default 0 check (team between 0 and 2), accepted boolean not null default false, start_value numeric, points numeric, place int, confirmed_by uuid[] not null default '{}', primary key (duel_id, user_id));
create index on duel_players (user_id);

create table feed (id text primary key, user_id uuid not null references auth.users on delete cascade, kind text not null check (kind in ('workout','record')), data jsonb not null, at timestamptz not null default now());
create index on feed (user_id, at desc);
create table reactions (id uuid primary key default gen_random_uuid(), feed_id text not null references feed on delete cascade, user_id uuid not null default auth.uid() references auth.users on delete cascade, type text not null check (type in ('strong','fire','clap','comment')), text text check (char_length(text) <= 200), at timestamptz not null default now(), check ((type = 'comment') = (text is not null)));
create unique index one_reaction on reactions (feed_id, user_id, type) where type <> 'comment';
create table live_status (user_id uuid primary key default auth.uid() references auth.users on delete cascade, since timestamptz not null, ex text check (char_length(ex) <= 80), title text check (char_length(title) <= 200), artist text check (char_length(artist) <= 200), app text check (char_length(app) <= 80), until timestamptz not null check (until < now() + interval '6 hours'));
create table ai_usage (user_id uuid not null references auth.users on delete cascade, day date not null, n int not null default 0, primary key (user_id, day));

-- Hilfen. security definer, damit die Regeln sich nicht gegenseitig aufrufen.
create function same_crew(o uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from crew_members a join crew_members b using (crew_id) where a.user_id = auth.uid() and b.user_id = o) $$;
create function in_crew(c uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from crew_members where crew_id = c and user_id = auth.uid()) $$;
create function in_duel_with(o uuid) returns boolean language sql stable security definer set search_path = public as $$ select exists (select 1 from duel_players a join duel_players b using (duel_id) join duels d on d.id = a.duel_id where a.user_id = auth.uid() and b.user_id = o and a.accepted and b.accepted and d.ends >= current_date) $$;
create function may_see(o uuid, what text) returns boolean language sql stable security definer set search_path = public as $$
  select o = auth.uid() or coalesce((select case vis->>what when 'crew' then same_crew(o) when 'duel' then in_duel_with(o) and same_crew(o) else false end from profiles where id = o), false) $$;

alter table profiles enable row level security; alter table rows enable row level security; alter table crews enable row level security; alter table crew_members enable row level security;
alter table duels enable row level security; alter table duel_players enable row level security; alter table feed enable row level security; alter table reactions enable row level security;
alter table live_status enable row level security; alter table ai_usage enable row level security; alter table join_tries enable row level security;

create policy p_read on profiles for select to authenticated using (id = auth.uid() or same_crew(id));
create policy p_new on profiles for insert to authenticated with check (id = auth.uid());
create policy p_edit on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy r_own on rows for select to authenticated using (user_id = auth.uid());
create policy c_read on crews for select to authenticated using (in_crew(id));
create policy m_read on crew_members for select to authenticated using (in_crew(crew_id));
create policy m_leave on crew_members for delete to authenticated using (user_id = auth.uid());
create policy d_read on duels for select to authenticated using (in_crew(crew_id));
create policy dp_read on duel_players for select to authenticated using (exists (select 1 from duels d where d.id = duel_id and in_crew(d.crew_id)));
create policy f_read on feed for select to authenticated using (may_see(user_id, case kind when 'record' then 'records' else 'workouts' end));
create policy x_read on reactions for select to authenticated using (exists (select 1 from feed f where f.id = feed_id) and (user_id = auth.uid() or same_crew(user_id)));
create policy x_new on reactions for insert to authenticated with check (user_id = auth.uid() and exists (select 1 from feed f where f.id = feed_id));
create policy x_del on reactions for delete to authenticated using (user_id = auth.uid());
create policy l_read on live_status for select to authenticated using (until > now() and may_see(user_id, 'live'));
create policy l_del on live_status for delete to authenticated using (user_id = auth.uid());

revoke all on all tables in schema public from anon, authenticated;
grant select on profiles, rows, crews, crew_members, duels, feed, reactions to authenticated;
grant insert (id, name, avatar, level, goal, fav, vis, pic), update (name, avatar, level, goal, fav, vis, pic) on profiles to authenticated;
-- Startwert und Rohwert bleiben auf dem Server: daraus ließe sich das Körpergewicht zurückrechnen.
grant select (duel_id, user_id, team, accepted, points, place, confirmed_by) on duel_players to authenticated;
-- Musik läuft nur über live_now(), weil sie eine eigene Freigabe hat.
grant select (user_id, since, ex, until), delete on live_status to authenticated;
grant insert (feed_id, type, text), delete on reactions to authenticated;
grant delete on crew_members to authenticated;

-- Rechnen: Epley wie in der App (src/core/logic.ts)
create function e1rm(art text, kg numeric, reps int, bw numeric) returns numeric language sql immutable as $$
  select case when art = 'body' or kg is null or reps is null or reps < 1 or reps > 15 then null when reps = 1 then kg
    when art = 'belt' then case when bw is null then null else (kg + bw) * (1 + reps / 30.0) - bw end else kg * (1 + reps / 30.0) end $$;
create function num(j jsonb, k text) returns numeric language sql immutable as $$ select case when jsonb_typeof(j->k) = 'number' then (j->>k)::numeric end $$;
create function weight_at(u uuid, d date) returns numeric language sql stable security definer set search_path = public as $$
  select num(data,'kg') from rows where user_id = u and kind = 'body' and not coalesce((data->>'del')::boolean, false) and num(data,'kg') between 25 and 350
  order by (data->>'date' <= d::text) desc, case when data->>'date' <= d::text then data->>'date' end desc nulls last, data->>'date' asc limit 1 $$;
create view v_sets as select s.user_id, s.data->>'ex' ex, num(s.data,'kg') kg, num(s.data,'reps')::int reps, coalesce(num(s.data,'repsMax'), num(s.data,'reps'))::int reps_max, num(s.data,'sec')::int sec, (w.data->>'date')::date d, w.id w, coalesce(w.data->>'kind','') wkind
  from rows s join rows w on w.user_id = s.user_id and w.kind = 'workout' and w.id = s.data->>'w' and not coalesce((w.data->>'del')::boolean, false)
  where s.kind = 'set' and not coalesce((s.data->>'del')::boolean, false) and coalesce(s.data->>'type','n') <> 'w' and w.data->>'date' ~ '^\d{4}-\d\d-\d\d$';
revoke all on v_sets from anon, authenticated;

create function best_value(u uuid, x text, a text, k text, f date, t date) returns numeric language sql stable security definer set search_path = public as $$
  select max(case when k = 'reps' or a = 'body' then coalesce(reps, sec) when k = 'strength' and a = 'belt' then (e1rm(a, kg, reps, weight_at(u, d)) + weight_at(u, d)) / nullif(weight_at(u, d), 0)
    when k = 'strength' then e1rm(a, kg, reps, null) / nullif(weight_at(u, d), 0) when a = 'belt' then e1rm(a, kg, reps, weight_at(u, d)) + weight_at(u, d) else e1rm(a, kg, reps, null) end)
  from v_sets where user_id = u and ex = x and (f is null or d >= f) and d <= t $$;
create function trained(u uuid, f date, t date) returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from rows w where user_id = u and kind = 'workout' and not coalesce((data->>'del')::boolean, false) and coalesce(data->>'kind','') <> 'start' and data->>'date' between f::text and t::text
    and ((select count(*) from v_sets s where s.user_id = u and s.w = w.id) >= 3 or num(data,'end') - num(data,'start') >= 1200000) $$;
-- Durchzieher: Durchschnitt der Wochen, höchstens 100 %. Auszeiten zählen anteilig.
create function keep_up(u uuid, f date, t date) returns numeric language plpgsql stable security definer set search_path = public as $$
declare wk date := f; e date; g int; need numeric; free int; total numeric := 0; n int := 0; begin
  select goal into g from profiles where id = u; g := coalesce(g, 3);
  while wk <= t loop e := least(wk + 6, t);
    select count(*) into free from generate_series(wk, e, interval '1 day') x where exists (select 1 from rows where user_id = u and kind = 'pause' and not coalesce((data->>'del')::boolean, false) and x::date::text between data->>'from' and data->>'to');
    need := ceil(g * ((e - wk + 1) - free) / 7.0); if need > 0 then total := total + least(trained(u, wk, e), need) / need; n := n + 1; end if; wk := wk + 7; end loop;
  return case when n = 0 then null else round(100 * total / n, 1) end; end $$;

create function duel_refresh(d uuid) returns void language plpgsql security definer set search_path = public as $$
declare x duels; p record; v numeric; s numeric; t date; begin
  select * into x from duels where id = d; if x.id is null then return; end if;
  if auth.uid() is not null and not in_crew(x.crew_id) then raise exception 'forbidden'; end if;
  if current_date < x.starts then return; end if; t := least(current_date, x.ends);
  for p in select * from duel_players where duel_id = d and accepted loop
    if x.kind = 'consistency' then v := keep_up(p.user_id, x.starts, t);
    elsif x.kind = 'progress' then
      s := coalesce(p.start_value, best_value(p.user_id, x.ex, x.art, 'progress', null, x.starts - 1), (select best_value(p.user_id, x.ex, x.art, 'progress', x.starts, min(z.d)) from v_sets z where z.user_id = p.user_id and z.ex = x.ex and z.d >= x.starts));
      if s is not null and p.start_value is null then update duel_players set start_value = s where duel_id = d and user_id = p.user_id; end if;
      v := best_value(p.user_id, x.ex, x.art, 'progress', x.starts, t); v := case when s > 0 and v is not null then round(greatest(0, (v - s) / s * 100), 1) end;
    elsif x.kind = 'reps' then v := best_value(p.user_id, x.ex, x.art, 'reps', x.starts, t);
    else v := best_value(p.user_id, x.ex, x.art, 'strength', x.starts, t); end if;
    update duel_players set start_value = case when x.kind = 'strength' then v else start_value end, points = case when x.kind = 'strength' then null else v end where duel_id = d and user_id = p.user_id;
  end loop;
  -- Kraft: nur Platzpunkte, nie das Verhältnis selbst
  if x.kind = 'strength' then update duel_players q set points = r.p from (select user_id, 1 + count(*) filter (where start_value is not null) over () - rank() over (order by start_value desc nulls last) p, start_value sv from duel_players where duel_id = d and accepted) r where q.duel_id = d and q.user_id = r.user_id and r.sv is not null; end if;
  update duel_players q set place = r.k from (select user_id, points pt, rank() over (order by points desc nulls last) k from duel_players where duel_id = d and accepted) r where q.duel_id = d and q.user_id = r.user_id; end $$;

-- Abgleich: der jüngere Stand gewinnt, Zeile für Zeile. Danach Feed und Duelle nachziehen.
create function push_rows(items jsonb) returns int language plpgsql security definer set search_path = public as $$
declare u uuid := auth.uid(); i jsonb; n int := 0; ws text[] := '{}'; w text; r record; begin
  if u is null then raise exception 'login'; end if; if jsonb_array_length(items) > 500 then raise exception 'too many'; end if;
  for i in select * from jsonb_array_elements(items) loop
    insert into rows as o (user_id, kind, id, data, upd) values (u, i->>'kind', i->>'id', i->'data', least((i->>'upd')::bigint, (extract(epoch from now()) * 1000)::bigint + 300000))
      on conflict (user_id, kind, id) do update set data = excluded.data, upd = excluded.upd, rev = nextval('row_rev') where o.upd < excluded.upd;
    if found then n := n + 1; if i->>'kind' = 'workout' then ws := ws || (i->>'id'); elsif i->>'kind' = 'set' then ws := ws || (i->'data'->>'w'); end if; end if; end loop;
  for w in select distinct x from unnest(ws) x where x is not null loop perform publish(u, w); end loop;
  return n; end $$;
-- Ins Feed kommt nur: Tag, Dauer, Anzahl Sätze, Übungen. Keine Notizen, keine Kilos ohne Rekord, kein Körpergewicht. Importierte alte Trainings bleiben draußen.
create function publish(u uuid, w text) returns void language plpgsql security definer set search_path = public as $$
declare x jsonb; n int; r text; s jsonb; begin
  select data into x from rows where user_id = u and kind = 'workout' and id = w;
  if x is null or coalesce((x->>'del')::boolean, false) or num(x,'end') is null or coalesce((x->>'imp')::boolean, false) then delete from feed where user_id = u and (id = u || '/' || w or data->>'w' = w); return; end if;
  select count(*) into n from v_sets where user_id = u and v_sets.w = publish.w; if n = 0 then return; end if;
  insert into feed (id, user_id, kind, data, at) values (u || '/' || w, u, 'workout', jsonb_build_object('w', w, 'date', x->>'date', 'day', left(x->>'day', 60), 'min', round((num(x,'end') - num(x,'start')) / 60000), 'sets', n, 'ex', (select jsonb_agg(distinct ex) from v_sets where user_id = u and v_sets.w = publish.w)), to_timestamp(num(x,'end') / 1000))
    on conflict (id) do update set data = excluded.data;
  delete from feed where user_id = u and kind = 'record' and data->>'w' = w and not (coalesce(x->'recs','[]') ? (data->>'set'));
  for r in select jsonb_array_elements_text(coalesce(x->'recs','[]')) limit 20 loop select data into s from rows where user_id = u and kind = 'set' and id = r and not coalesce((data->>'del')::boolean, false);
    if s is not null then insert into feed (id, user_id, kind, data, at) values (u || '/' || r, u, 'record', jsonb_build_object('w', w, 'set', r, 'date', x->>'date', 'ex', s->>'ex', 'kg', s->'kg', 'reps', s->'reps', 'sec', s->'sec'), to_timestamp(num(x,'end') / 1000)) on conflict (id) do update set data = excluded.data; end if; end loop; end $$;

create function new_crew(title text) returns crews language plpgsql security definer set search_path = public as $$
declare c crews; begin if auth.uid() is null then raise exception 'login'; end if; if (select count(*) from crews where owner = auth.uid()) >= 10 then raise exception 'limit'; end if;
  insert into crews (name, owner, code) values (trim(title), auth.uid(), (select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + (get_byte(b, i) % 31), 1), '') from (select uuid_send(gen_random_uuid()) b) z, generate_series(8, 15) i)) returning * into c;
  insert into crew_members values (c.id, auth.uid()); return c; end $$;
create function join_crew(c text) returns uuid language plpgsql security definer set search_path = public as $$
declare k uuid; begin if auth.uid() is null then raise exception 'login'; end if;
  if (select count(*) from join_tries where user_id = auth.uid() and at > now() - interval '1 hour') >= 15 then raise exception 'slow'; end if; insert into join_tries (user_id) values (auth.uid());
  select id into k from crews where code = upper(regexp_replace(c, '[^A-Za-z0-9]', '', 'g')); if k is null then return null; end if;
  if (select count(*) from crew_members where crew_id = k) >= 50 then raise exception 'full'; end if; insert into crew_members values (k, auth.uid()) on conflict do nothing; return k; end $$;
create function drop_crew(c uuid) returns void language sql security definer set search_path = public as $$ delete from crews where id = c and owner = auth.uid() $$;

create function new_duel(c uuid, k text, x text, xn text, a text, f date, t date, st text, ch boolean, players jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare d uuid; p jsonb; begin if not in_crew(c) then raise exception 'forbidden'; end if; if f < current_date - 1 then raise exception 'past'; end if;
  insert into duels (crew_id, creator, kind, ex, ex_name, art, starts, ends, stake, challenge) values (c, auth.uid(), k, x, left(xn, 80), a, f, t, left(st, 140), coalesce(ch, false)) returning id into d;
  if ch then insert into duel_players (duel_id, user_id, accepted) select d, user_id, user_id = auth.uid() from crew_members where crew_id = c;
  else for p in select * from jsonb_array_elements(players) loop if exists (select 1 from crew_members where crew_id = c and user_id = (p->>'id')::uuid) then insert into duel_players (duel_id, user_id, team, accepted) values (d, (p->>'id')::uuid, coalesce((p->>'team')::int, 0), (p->>'id')::uuid = auth.uid()) on conflict do nothing; end if; end loop;
    insert into duel_players (duel_id, user_id, accepted) values (d, auth.uid(), true) on conflict do nothing; end if;
  if (select count(*) from duel_players where duel_id = d) < 2 then raise exception 'alone'; end if; return d; end $$;
create function answer_duel(d uuid, yes boolean) returns void language plpgsql security definer set search_path = public as $$ begin if yes then update duel_players set accepted = true where duel_id = d and user_id = auth.uid() and (select ends >= current_date from duels where id = d); else delete from duel_players where duel_id = d and user_id = auth.uid() and not accepted; end if; end $$;
create function drop_duel(d uuid) returns void language sql security definer set search_path = public as $$ delete from duels where id = d and creator = auth.uid() $$;
create function confirm_player(d uuid, o uuid) returns void language sql security definer set search_path = public as $$ update duel_players set confirmed_by = array_append(confirmed_by, auth.uid()) where duel_id = d and user_id = o and o <> auth.uid() and not auth.uid() = any (confirmed_by) and exists (select 1 from duel_players me where me.duel_id = d and me.user_id = auth.uid() and me.accepted) $$;

create function set_live(s timestamptz, x text, mt text, ma text, mp text) returns void language plpgsql security definer set search_path = public as $$
declare v jsonb; begin select vis into v from profiles where id = auth.uid(); if v is null or v->>'live' = 'none' then delete from live_status where user_id = auth.uid(); return; end if; if coalesce(v->>'music','none') = 'none' then mt := null; ma := null; mp := null; end if;
  insert into live_status values (auth.uid(), s, left(x, 80), left(mt, 200), left(ma, 200), left(mp, 80), now() + interval '20 minutes') on conflict (user_id) do update set since = excluded.since, ex = excluded.ex, title = excluded.title, artist = excluded.artist, app = excluded.app, until = excluded.until; end $$;
create function live_now() returns table (user_id uuid, since timestamptz, ex text, title text, artist text, app text) language sql stable security definer set search_path = public as $$
  select l.user_id, l.since, l.ex, case when m then l.title end, case when m then l.artist end, case when m then l.app end from (select z.*, may_see(z.user_id, 'music') m from live_status z where z.until > now() and may_see(z.user_id, 'live')) l $$;
create function ranking(c uuid, days int) returns table (user_id uuid, n int, pct numeric) language sql stable security definer set search_path = public as $$
  select m.user_id, trained(m.user_id, current_date - (case when days <= 0 then 3650 else days end - 1), current_date), case when days <= 0 then null else keep_up(m.user_id, current_date - (days - 1), current_date) end
  from crew_members m join profiles p on p.id = m.user_id where m.crew_id = c and in_crew(c) and (m.user_id = auth.uid() or p.vis->>'workouts' = 'crew') $$;
create function ai_take(u uuid, lim int) returns boolean language plpgsql security definer set search_path = public as $$ declare k int; begin insert into ai_usage values (u, current_date, 1) on conflict (user_id, day) do update set n = ai_usage.n + 1 returning n into k; return k <= lim; end $$;
create function delete_me() returns void language sql security definer set search_path = public as $$ delete from auth.users where id = auth.uid() $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function same_crew(uuid), in_crew(uuid), in_duel_with(uuid), may_see(uuid, text), duel_refresh(uuid), push_rows(jsonb), new_crew(text), join_crew(text), drop_crew(uuid), new_duel(uuid, text, text, text, text, date, date, text, boolean, jsonb), answer_duel(uuid, boolean), drop_duel(uuid), confirm_player(uuid, uuid), set_live(timestamptz, text, text, text, text), live_now(), ranking(uuid, int), delete_me() to authenticated;
grant execute on function ai_take(uuid, int) to service_role;
