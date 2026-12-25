import { AppState, Platform } from 'react-native';
import { createClient, type SupabaseClient, type Session } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { useSyncExternalStore } from 'react';
import N from '../modules/gymro-native';
import { SERVER } from './config';
import { cfg, ex, exercises, getLive, merge, setCfg, setDirtyHook, today, usedEx } from './store';
import { allDirty, cleanDocs, dirtyDocs, getKv, setKv } from './db';
import { exName, lang, t, type Key } from './i18n';
import { aiContext } from './core/report';
import { level } from './badges';

export type Profile = { id: string; name: string; avatar: number; level: number; fav: string | null; goal: number; pic?: string | null };
export type FeedItem = { id: string; user_id: string; kind: 'workout' | 'record'; at: string; data: { date: string; day?: string; min?: number; sets?: number; ex?: string[] | string; kg?: number | null; reps?: number | null; sec?: number | null }; reactions: { id: string; user_id: string; type: string; text: string | null }[] };
export type Player = { user_id: string; team: number; accepted: boolean; points: number | null; place: number | null; confirmed_by: string[] };
export type Duel = { id: string; crew_id: string; creator: string; kind: 'strength' | 'progress' | 'consistency' | 'reps'; ex: string | null; ex_name: string | null; starts: string; ends: string; stake: string | null; challenge: boolean; duel_players: Player[] };
export type LiveRow = { user_id: string; since: string; ex: string | null; title: string | null; artist: string | null; app: string | null };
type C = { session: Session | null; google: boolean; ready: boolean; busy: boolean; online: boolean; last?: number; crews: { id: string; name: string; code: string; owner: string }[]; members: { crew_id: string; user_id: string }[]; people: Record<string, Profile>; feed: FeedItem[]; duels: Duel[]; live: LiveRow[] };
const EMPTY: Omit<C, 'ready' | 'google'> = { session: null, busy: false, online: true, crews: [], members: [], people: {}, feed: [], duels: [], live: [] };
let c: C = { ...EMPTY, google: false, ready: false }, sb: SupabaseClient | null = null, made = '';
const subs = new Set<() => void>(); const set = (p: Partial<C>) => { c = { ...c, ...p }; subs.forEach(f => f()); };
export const useCloud = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => c, () => c);
export const getCloud = () => c;
export const me = () => c.session?.user.id;
export const cloudDuels = () => (c.session ? c.duels.filter(d => d.ends >= today() && d.duel_players.some(p => p.user_id === me())) : []);

/* Anmeldung verschlüsselt speichern. Android-Schlüsselspeicher erlaubt 2 KB pro Eintrag, deshalb in Stücken. */
const N_ = 1800, store = Platform.OS === 'web' ? undefined : {
  getItem: async (k: string) => { const n = Number(await SecureStore.getItemAsync(k + '.n')); if (!n) return null; let s = ''; for (let i = 0; i < n; i++) s += (await SecureStore.getItemAsync(`${k}.${i}`)) ?? ''; return s; },
  setItem: async (k: string, v: string) => { const n = Math.ceil(v.length / N_); for (let i = 0; i < n; i++) await SecureStore.setItemAsync(`${k}.${i}`, v.slice(i * N_, (i + 1) * N_)); await SecureStore.setItemAsync(k + '.n', String(n)); },
  removeItem: async (k: string) => { const n = Number(await SecureStore.getItemAsync(k + '.n')); for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(`${k}.${i}`); await SecureStore.deleteItemAsync(k + '.n'); },
};
export const server = () => ({ url: (cfg().url || SERVER.url).replace(/\/+$/, ''), key: cfg().key || SERVER.key });
export const hasServer = () => /^https:\/\/[^/]+/.test(server().url) && server().key.length > 20;
/** Schutz: Der geheime Server-Schlüssel darf nie in der App landen. */
export const secretKey = (k: string) => { if (/^sb_secret_/.test(k)) return true; try { return JSON.parse(globalThis.atob(k.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).role === 'service_role'; } catch { return false; } };
let timer: ReturnType<typeof setTimeout> | undefined;
export function initCloud() {
  const s = server(), id = s.url + s.key; if (id === made && sb) return; made = id; sb?.auth.stopAutoRefresh(); sb = null; if (!hasServer()) return set({ ...EMPTY, google: false, ready: true });
  sb = createClient(s.url, s.key, { auth: { storage: store, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, flowType: 'pkce' } }); const mine = sb;
  askGoogle();
  sb.auth.onAuthStateChange((_e, session) => { if (mine !== sb) return; const was = me(); set({ session, ready: true }); if (session && session.user.id !== was) setTimeout(() => { firstSync().catch(() => {}); }, 0); if (!session && was) set({ ...EMPTY }); });
}
/** Die Google-Taste erscheint erst, wenn Google auf dem Server eingeschaltet ist. */
export function askGoogle() { const s = server(), id = made; fetch(s.url + '/auth/v1/settings', { headers: { apikey: s.key } }).then(r => r.json()).then(j => { if (id === made) set({ google: !!j?.external?.google }); }).catch(() => {}); }
let started = false;
export function startCloud() { initCloud(); if (started) return; started = true; setDirtyHook(() => { clearTimeout(timer); timer = setTimeout(() => sync().catch(() => {}), 4000); }); AppState.addEventListener('change', s => { if (s === 'active') { sb?.auth.startAutoRefresh(); sync().catch(() => {}); } else sb?.auth.stopAutoRefresh(); }); setInterval(() => { pulse().catch(() => {}); }, 60e3); }

export class Oops extends Error {}
const fail = (e: unknown): never => { const m = String((e as Error)?.message ?? e); throw new Oops(/network|fetch|timeout|abort/i.test(m) ? t('offline') : /invalid login/i.test(m) ? t('badLogin') : /already registered/i.test(m) ? t('hasAccount') : /not confirmed/i.test(m) ? t('confirmMail') : /password/i.test(m) ? t('badPassword') : /provider is not enabled/i.test(m) ? t('googleOff') : /slow/.test(m) ? t('tooMany') : t('error')); };
const must = <T,>(r: { data: T; error: unknown }): T => { if (r.error) fail(r.error); return r.data; };
export async function google() {
  if (!sb) return; const redirectTo = Linking.createURL('login', { scheme: 'gymro' });
  try { const { data, error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } } }); if (error) throw error; const r = await WebBrowser.openAuthSessionAsync(data.url!, redirectTo); if (r.type === 'success') await finishLogin(r.url); } catch (e) { fail(e); }
}
/** Rückweg aus dem Browser. Auch falls Android die App dazwischen neu gestartet hat. */
export async function finishLogin(url: string) { const code = Linking.parse(url).queryParams?.code; if (!sb || typeof code !== 'string') return; const { error } = await sb.auth.exchangeCodeForSession(code); if (error && !(await sb.auth.getSession()).data.session) fail(error); }
export async function mail(email: string, password: string, isNew: boolean) { if (!sb) return; const r = isNew ? await sb.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: 'gymro://login' } }) : await sb.auth.signInWithPassword({ email: email.trim(), password }); if (r.error) fail(r.error); if (isNew && !r.data.session) throw new Oops(t('confirmMail')); }
export async function resetPassword(email: string) { if (!sb) return; const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: 'gymro://login' }); if (error) fail(error); }
export async function newPassword(password: string) { if (!sb) return; const { error } = await sb.auth.updateUser({ password }); if (error) fail(error); }
export async function logout() { try { if (sb && me()) await sb.from('live_status').delete().eq('user_id', me()!); } catch {} await sb?.auth.signOut({ scope: 'local' }); setKv('rev', null); }
export async function deleteAccount() { if (!sb) return; must(await sb.rpc('delete_me')); await sb.auth.signOut({ scope: 'local' }); setKv('rev', null); setKv('uid', null); }

async function firstSync() {
  const id = me(); if (!id || !sb) return; if (getKv('uid') !== id) { setKv('uid', id); setKv('rev', '0'); allDirty(); }
  const g = c.session!.user.user_metadata as { full_name?: string; name?: string }; const old = (await sb.from('profiles').select('*').eq('id', id).maybeSingle()).data;
  if (old) setCfg({ name: cfg().name || old.name, ...(cfg().name ? {} : { avatar: old.avatar, ...(old.pic && !cfg().pic ? { pic: old.pic, picCrew: true } : {}), goal: old.goal, vis: { ...cfg().vis, ...old.vis } }) }); else if (!cfg().name) setCfg({ name: (g.full_name ?? g.name ?? '').split(' ')[0].slice(0, 40) });
  await saveProfile(); await sync();
}
export async function saveProfile() { const id = me(); if (!sb || !id) return; const s = cfg(), row = { name: s.name, avatar: s.avatar, level: level().n, goal: s.goal, fav: usedEx()[0] ? exName(ex(usedEx()[0])).slice(0, 80) : null, vis: s.vis, pic: s.pic && s.picCrew ? s.pic : null }; const u = await sb.from('profiles').update(row).eq('id', id).select('id'); if (!u.error && !u.data.length) await sb.from('profiles').insert({ id, ...row }); }
let running: Promise<void> | null = null, again = false;
export function sync(): Promise<void> { if (!sb || !me()) return Promise.resolve(); if (running) { again = true; return running; } running = (async () => { set({ busy: true }); try { do { again = false; await up(); await down(); } while (again); await refresh(); set({ online: true, last: Date.now() }); } catch (e) { set({ online: false }); throw e; } finally { set({ busy: false }); running = null; } })(); return running; }
async function up() { for (;;) { const r = dirtyDocs(200); if (!r.length) return; must(await sb!.rpc('push_rows', { items: r.map(x => ({ kind: x.kind, id: x.id, data: JSON.parse(x.data), upd: x.upd })) })); cleanDocs(r); } }
async function down() { for (;;) { const rev = Number(getKv('rev') ?? 0), r = must(await sb!.from('rows').select('kind,id,data,upd,rev').gt('rev', rev).order('rev').limit(500)) ?? []; if (!r.length) return; merge(r.map(x => ({ kind: x.kind, id: x.id, data: x.data, upd: Number(x.upd) }))); setKv('rev', String(r[r.length - 1].rev)); if (r.length < 500) return; } }
export async function refresh() {
  if (!sb || !me()) return; const mine = cloudDuels(); await Promise.all(mine.map(d => sb!.rpc('duel_refresh', { d: d.id })));
  const [crews, members, people, feed, duels, live] = await Promise.all([sb.from('crews').select('id,name,code,owner').order('created_at'), sb.from('crew_members').select('crew_id,user_id'), sb.from('profiles').select('id,name,avatar,level,fav,goal,pic'), sb.from('feed').select('id,user_id,kind,at,data,reactions(id,user_id,type,text)').order('at', { ascending: false }).limit(60), sb.from('duels').select('id,crew_id,creator,kind,ex,ex_name,starts,ends,stake,challenge,duel_players(user_id,team,accepted,points,place,confirmed_by)').order('ends', { ascending: false }).limit(40), sb.rpc('live_now')]);
  set({ crews: must(crews) ?? [], members: must(members) ?? [], people: Object.fromEntries((must(people) ?? []).map(p => [p.id, p])), feed: (must(feed) ?? []) as unknown as FeedItem[], duels: (must(duels) ?? []) as unknown as Duel[], live: (must(live) ?? []) as LiveRow[] });
}
const act = async (f: () => PromiseLike<{ data: any; error: unknown }>) => { if (!sb) throw new Oops(t('error')); let r; try { r = await f(); } catch (e) { return fail(e); } const d = must(r); await refresh().catch(() => {}); return d; };
export const newCrew = (title: string) => act(() => sb!.rpc('new_crew', { title }));
export const joinCrew = async (code: string) => { const k = await act(() => sb!.rpc('join_crew', { c: code })); if (!k) throw new Oops(t('badCode')); return k; };
export const leaveCrew = (id: string) => act(() => sb!.from('crew_members').delete().eq('crew_id', id).eq('user_id', me()!));
export const dropCrew = (id: string) => act(() => sb!.rpc('drop_crew', { c: id }));
export const newDuel = (d: { crew: string; kind: string; ex?: string; from: string; to: string; stake: string; challenge: boolean; players: { id: string; team: number }[] }) => { const e = d.ex ? ex(d.ex) : undefined; return act(() => sb!.rpc('new_duel', { c: d.crew, k: d.kind, x: d.ex ?? null, xn: e ? exName(e) : null, a: e?.art ?? null, f: d.from, t: d.to, st: d.stake, ch: d.challenge, players: d.players })); };
export const answerDuel = (d: string, yes: boolean) => act(async () => { const r = await sb!.rpc('answer_duel', { d, yes }); if (!r.error && yes) await sb!.rpc('duel_refresh', { d }); return r; });
export const dropDuel = (d: string) => act(() => sb!.rpc('drop_duel', { d }));
export const confirmPlayer = (d: string, o: string) => act(() => sb!.rpc('confirm_player', { d, o }));
export const react = (f: FeedItem, type: string, text?: string) => { const old = type !== 'comment' && f.reactions.find(r => r.user_id === me() && r.type === type); return act(() => (old ? sb!.from('reactions').delete().eq('id', old.id) : sb!.from('reactions').insert({ feed_id: f.id, type, ...(text ? { text } : {}) }))); };
export const ranking = async (crew: string, days: number): Promise<{ user_id: string; n: number; pct: number | null }[]> => (sb ? must(await sb.rpc('ranking', { c: crew, days })) ?? [] : []);
/** Nur während des Trainings und nur, wenn freigegeben. Danach sofort löschen. */
let sent = false;
export async function pulse() {
  if (!sb || !me()) return; const l = getLive(), on = !!l && cfg().vis.live !== 'none' && AppState.currentState !== 'unknown';
  if (!on) { if (sent) { sent = false; await sb.from('live_status').delete().eq('user_id', me()!); } return; }
  let m: { title: string; artist: string; app: string } | null = null; if (cfg().music && cfg().vis.music !== 'none') try { m = N?.nowPlaying() ?? null; } catch {}
  sent = true; await sb.rpc('set_live', { s: new Date(l!.start).toISOString(), x: l!.items[l!.cur] ? exName(ex(l!.items[l!.cur].ex)) : null, mt: m?.title ?? null, ma: m?.artist ?? null, mp: m?.app ?? null });
}
/* KI über den gemeinsamen Server */
export type Change = { day: string; exercise: string; sets: number; reps_min: number; reps_max: number; reason: string };
export async function aiServer<T>(body: object): Promise<T> { if (!sb) throw new Oops(t('error')); const { data, error } = await sb.functions.invoke('coach', { body: body as Record<string, unknown> }); if (error) { let k = ''; try { k = (await (error as { context?: Response }).context?.json())?.error ?? ''; } catch {} const m: Record<string, Key> = { limit: 'aiLimit', not_set_up: 'aiOff', key: 'aiOff', credit: 'aiCredit', busy: 'tooMany' }; throw new Oops(t(m[k] ?? (k ? 'aiFail' : 'offline'))); } return data as T; }
