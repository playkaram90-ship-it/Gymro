// KI in der App. Läuft als Supabase Edge Function, damit der Claude-Schlüssel nie in der App steckt.
// Geheimnisse (Supabase → Edge Functions → Secrets): ANTHROPIC_API_KEY, optional AI_DAILY_LIMIT (Standard 60).
import Anthropic from 'npm:@anthropic-ai/sdk@^1';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { talkBody, talkRead, type TalkIn } from './talk.ts';

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });

Deno.serve(async req => {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  const key = Deno.env.get('ANTHROPIC_API_KEY'); if (!key) return json({ error: 'not_set_up' }, 503);
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: who } = await db.auth.getUser((req.headers.get('authorization') ?? '').replace(/^Bearer /i, '')); if (!who.user) return json({ error: 'login' }, 401);
  const raw = await req.text(); if (raw.length > 100000) return json({ error: 'too_long' }, 413);
  let b: TalkIn; try { b = JSON.parse(raw); } catch { return json({ error: 'json' }, 400); }
  if (!String(b.text ?? '').trim()) return json({ error: 'empty' }, 400);
  const { data: ok, error } = await db.rpc('ai_take', { u: who.user.id, lim: Number(Deno.env.get('AI_DAILY_LIMIT') ?? 60) }); if (error) return json({ error: 'server' }, 500); if (!ok) return json({ error: 'limit' }, 429);
  try {
    const ai = new Anthropic({ apiKey: key, timeout: 55_000, maxRetries: 1 }), ids = new Set((b.exercises ?? []).map(e => e[0]));
    const r = talkRead(await ai.messages.create(talkBody(b)), id => ids.has(id));
    return r ? json(r) : json({ error: 'no_answer' }, 502);
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return json({ error: 'busy' }, 429);
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) return json({ error: 'not_set_up' }, 503);
    if (e instanceof Anthropic.APIError) { console.error('claude', e.status, e.requestID); return json({ error: e.status === 400 && /credit/i.test(e.message) ? 'credit' : 'ai' }, 502); }
    console.error('coach', (e as Error).name); return json({ error: 'no_answer' }, 502);
  }
});
