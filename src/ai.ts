import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { talkBody, talkRead, TALK_MODEL, type TalkIn, type TalkOut } from '../supabase/functions/coach/talk';
import { aiServer, me, Oops } from './cloud';
import { aiContext } from './core/report';
import type { Line } from './core/talk';
import { exName, lang, t } from './i18n';
import { cfg, ex, exercises, setCfg, usedEx } from './store';
/* Zwei Wege zur KI: der eigene Schlüssel (liegt nur verschlüsselt auf diesem Handy) oder der gemeinsame Server.
   Der Schlüssel steht nie im Programm, nie in Sicherungen, nie im Abgleich. */
const SLOT = 'gymro.ai'; let key = '';
export async function loadKey() { if (Platform.OS === 'web') return; try { key = (await SecureStore.getItemAsync(SLOT)) ?? ''; } catch { key = ''; } }
export const hasKey = () => !!key;
export async function dropKey() { key = ''; if (Platform.OS !== 'web') await SecureStore.deleteItemAsync(SLOT).catch(() => {}); if (!me()) setCfg({ ai: false }); }
export const aiReady = () => cfg().ai && (!!key || !!me());

async function call(k: string, body: object) {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 45e3); let r: Response;
  // Das offizielle SDK läuft nicht in React Native, deshalb der direkte Aufruf.
  try { r = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal: stop.signal, headers: { 'content-type': 'application/json', 'x-api-key': k, 'anthropic-version': '2026-10-21' }, body: JSON.stringify(body) }); } catch { throw new Oops(t('offline')); } finally { clearTimeout(timer); }
  if (r.ok) return r.json(); let m = ''; try { m = (await r.json())?.error?.message ?? ''; } catch {}
  throw new Oops(t(r.status === 401 || r.status === 403 ? 'aiBadKey' : /credit|billing/i.test(m) ? 'aiCredit' : r.status === 429 ? 'tooMany' : 'aiFail'));
}
/** Schlüssel erst testen, dann speichern. */
export async function saveKey(k: string) {
  k = k.trim(); if (!/^sk-ant-\S{20,}$/.test(k)) throw new Oops(t('aiBadKey')); await call(k, { model: TALK_MODEL, max_tokens: 200, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Antworte nur mit: ok' }] });
  if (Platform.OS !== 'web') await SecureStore.setItemAsync(SLOT, k); key = k; setCfg({ ai: true });
}
const names = () => [...new Set([...usedEx(), ...exercises().filter(e => !e.ext).map(e => e.id), ...exercises().map(e => e.id)])].slice(0, 400).map(id => [id, exName(ex(id))] as [string, string]);
export async function aiTalk(text: string, lines: Line[], history: TalkIn['history'], now?: string): Promise<TalkOut> {
  const b: TalkIn = { text, lang: lang(), exercises: names(), context: aiContext(cfg().aiBody), draft: lines.map(l => ({ exercise_id: l.ex, said: l.said, kg: l.kg, reps: l.reps })), history, now };
  if (!key) return aiServer<TalkOut>(b); const r = talkRead(await call(key, talkBody(b)), id => !!ex(id)); if (!r) throw new Oops(t('aiFail')); return r;
}

