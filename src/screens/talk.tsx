import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, PermissionsAndroid, Platform, ScrollView, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as A from '../actions';
import { aiReady, aiTalk } from '../ai';
import { answer, fillSame } from '../answers';
import type { Change } from '../cloud';
import { addDays } from '../core/logic';
import { buildIndex } from '../core/parse';
import { matchDay, step, type Line, type TalkState } from '../core/talk';
import { getKv, setKv } from '../db';
import { dLong, exName, kgText, ltr, secText, t, type Key } from '../i18n';
import { activePlan, all, cfg, ex, exercises, getLive, put, saveDay, setCfg, setsOf, today, usedEx, useStore, uuid } from '../store';
import * as I from '../ui/icons';
import { Btn, buzz, Field, IconBtn, In, Row, Sheet, SheetBody, Stepper, Tap, toast, Tx } from '../ui/kit';
import { nav } from '../ui/nav';
import { INK, useC } from '../ui/theme';
import { canListen, listen, micAllowed, onVoice, quiet, speak } from '../voice';
import { Head } from './progress';

type Msg = { me: boolean; text: string; ch?: Change[] };
type Phase = 'idle' | 'listen' | 'think' | 'speak';
const vals = (l: Line) => { const e = l.ex ? ex(l.ex) : undefined, r = l.reps.length ? l.reps.map(n => (e?.hold ? secText(n) : n)).join('  ') : '–'; return e?.art === 'body' || (e?.art === 'belt' && l.kg == null) ? r : `${kgText(e ?? { art: 'bar' }, l.kg)} · ${r}`; };
const short = (l: Line[]) => l.map(x => `${x.ex ? exName(ex(x.ex)) : x.said} ${ltr(vals(x).replace(/ {2}/g, ', '))}`).join('. ');

/** Mit der App reden. Sie versteht, zeigt sofort was sie eintragen will, und speichert nach einem Tipp. */
export function TalkScreen({ to, auto }: { to?: string; auto?: boolean }) {
  useStore(); const C = useC(), ins = useSafeAreaInsets(), live = getLive(), target = to ?? live?.w, cur = !to && live ? (live.auto ? A.autoEx(live) : live.items[live.cur]?.ex) : undefined, ix = useMemo(() => buildIndex(exercises(), usedEx()), []);
  const slot = target ?? 'neu', [st, setSt] = useState<TalkState>(() => { try { const x = JSON.parse(getKv('talk') ?? ''); if (x.slot === slot && x.on === today() && x.st.lines.length) return x.st; } catch {} return { lines: [], last: cur ?? null, day: 0 }; });
  const [chat, setChat] = useState<Msg[]>([]), [phase, setPhase_] = useState<Phase>('idle'), [part, setPart] = useState(''), [text, setText] = useState(''), [edit, setEdit] = useState<string>(), [alone, setAlone] = useState(false), level = useSharedValue(0), sc = useRef<any>(null);
  // Die Zuhör-Schleife läuft außerhalb von React, deshalb immer der neueste Stand über Refs
  const S = useRef(st), H = useRef<Msg[]>([]), P = useRef<Phase>('idle'), loop = useRef(false), still = useRef(0), gone = useRef(false);
  const setPhase = (p: Phase) => { P.current = p; setPhase_(p); }, change = (n: TalkState) => { S.current = n; setSt(n); setKv('talk', n.lines.length ? JSON.stringify({ slot, on: today(), st: n }) : null); }, add = (m: Msg) => { H.current = [...H.current, m]; setChat(H.current); setTimeout(() => sc.current?.scrollToEnd(), 80); };
  const art = (i: string) => ex(i)?.art, date = addDays(today(), -st.day), ok = st.lines.filter(l => l.ex && (l.reps.length || l.kg != null));
  const day = matchDay(activePlan()?.days ?? [], ok.map(l => l.ex!)), same = !target ? all('workout').filter(w => w.date === date && w.kind !== 'start').at(-1) : undefined, joins = same && !alone ? same : undefined;

  const again = () => { if (gone.current) return; if (loop.current) { setPart(''); setPhase('listen'); listen(); } else setPhase('idle'); };
  const say = (s: string, ch?: Change[]) => { if (gone.current) return; add({ me: false, text: s, ch }); if (cfg().speak && loop.current) { setPhase('speak'); speak(s); } else again(); };
  const stop = () => { loop.current = false; quiet(); setPart(''); setPhase('idle'); level.value = withTiming(0); };
  const start = async () => {
    if (!canListen()) return toast(t('noVoice')); if (!(await micAllowed())) return toast(t('micNo')); if (gone.current) return; buzz('ok'); loop.current = true; still.current = 0; setPart(''); setPhase('listen'); listen();
  };
  const handle = async (raw: string) => {
    const s = raw.trim(); if (!s) return again(); add({ me: true, text: s }); setPhase('think'); const before = S.current, r = step(before, s, ix, art, uuid);
    if (r.did === 'save') { if (before.lines.length) { loop.current = false; return save(); } return say(t('talkNothing')); }
    if (r.did === 'done') { loop.current = false; return say(before.lines.length ? t('talkCheck') : t('talkBye')); }
    if (r.did === 'undo') { change(r.st); return say(t('talkUndone')); }
    if (aiReady()) try {
      const a = await aiTalk(s, before.lines, H.current.slice(0, -1).map(m => ({ me: m.me, text: m.text })), cur ? exName(ex(cur)) : undefined); if (gone.current) return;
      const lines = a.items.map((x, i): Line => ({ id: before.lines[i]?.id ?? uuid(), ex: x.exercise_id, said: x.said, kg: x.kg, reps: x.reps }));
      change({ lines, last: lines.at(-1)?.ex ?? before.last, day: a.days_ago || before.day }); if (a.save && lines.some(l => l.ex)) { loop.current = false; add({ me: false, text: a.say }); return save(); } return say(a.say, a.changes);
    } catch (e) { toast((e as Error).message); }
    // Ohne KI: alles direkt auf dem Handy
    if (r.did === 'ask') return say(answer(s, ix, before.last ?? cur) ?? t('talkNoAi'));
    if (r.did === 'none') return say(t('talkHuh'));
    const n = { ...r.st, lines: fillSame(r.st.lines, uuid) }; change(n);
    if (r.did === 'name') return say(t('talkName', { x: exName(ex(n.last ?? '')) })); if (r.did === 'day') return say(t('talkDay', { d: dLong(addDays(today(), -n.day)) }));
    const fresh = n.lines.filter(l => !before.lines.some(b => b.id === l.id && vals(b) === vals(l) && b.ex === l.ex)), who = fresh.find(l => !l.ex), hole = fresh.find(l => l.ex && !l.reps.length);
    say(who ? t('talkWho', { x: who.said }) : hole ? t('talkReps', { x: exName(ex(hole.ex!)) }) : `${r.did === 'fix' ? t('talkFixed') : t('talkGot')} ${short(fresh)}`);
  };
  const hear = useRef(handle); hear.current = handle;
  useEffect(() => {
    const off = onVoice(e => {
      if (e.type === 'level') level.value = withTiming(e.level ?? 0, { duration: 90 }); else if (e.type === 'part') setPart(e.text ?? ''); else if (e.type === 'spoken') { if (P.current === 'speak') again(); }
      else if (e.type === 'final') { if (P.current !== 'listen') return; still.current = 0; setPart(''); hear.current(e.text ?? ''); }
      else if (P.current === 'listen') { if (e.text === 'silence' && loop.current && ++still.current < 2) return again(); stop(); if (e.text === 'network') toast(t('voiceNet')); else if (e.text === 'language') toast(t('voiceLang')); else if (e.text === 'permission') toast(t('micNo')); else if (e.text !== 'silence' && e.text !== 'stopped') toast(t('voiceFail')); }
    });
    if (auto) (async () => { if (Platform.OS !== 'android' || (await PermissionsAndroid.check('android.permission.RECORD_AUDIO'))) start(); })();
    return () => { gone.current = true; off(); quiet(); };
  }, []);

  function save() {
    let lines = S.current.lines.filter(l => l.ex && (l.reps.length || l.kg != null)); if (!lines.length) { setPhase('idle'); return toast(t('talkNothing')); } quiet(); loop.current = false; const now = Date.now(), one = lines[0], l = getLive();
    if (!to && l?.auto) lines = lines.map(x => ({ ...x, reps: x.reps.filter(r => !A.sayAuto(x.ex!, x.kg, r)) })).filter(x => x.reps.length); // geführt: hakt die Sätze im Ablauf ab
    if (!lines.length) { /* alles schon eingetragen */ }
    else if (!to && l && !l.auto && lines.length === 1 && one.reps.length === 1 && one.ex === cur && !ex(cur!)?.hold) { A.patchItem(l.cur, { kg: one.kg ?? l.items[l.cur].kg, reps: one.reps[0] }); A.saveSet(); } // ein Satz im Training: wie der große Knopf, mit Pause und Rekord
    else {
      let w = target ?? joins?.id; if (!w) { w = uuid(); put('workout', { id: w, date, end: now, dayId: day?.id, day: day?.name }); }
      let nr = setsOf(w).length; put('set', ...lines.flatMap(x => { const e = ex(x.ex!)!; return (x.reps.length ? x.reps : [null]).map(r => ({ id: uuid(), w: w!, ex: x.ex!, type: 'n' as const, kg: e.art === 'body' ? null : x.kg, nr: ++nr, reps: e.hold ? null : r, ...(e.hold && r ? { sec: r } : {}) })); }));
      if (!to && l) A.addItems([...new Set(lines.map(x => x.ex!))].filter(i => !l.items.some(q => q.ex === i)));
      else if (!to) { change({ lines: [], last: null, day: 0 }); A.widget(); buzz('big'); toast(t('saved')); return nav.replace('summary', { id: w }); }
    }
    change({ lines: [], last: null, day: 0 }); buzz('big'); toast(t('saved')); nav.pop();
  }
  const ch = (id: string, p: Partial<Line>) => change({ ...S.current, lines: S.current.lines.map(l => (l.id === id ? { ...l, ...p } : l)) });
  const apply = (c: Change) => { const p = activePlan(), d = p?.days.find(x => x.name === c.day), id = [...usedEx(), ...exercises().map(e => e.id)].find(i => exName(ex(i)) === c.exercise); if (!p || !d || !id) return toast(t('cantApply')); const v = { sets: c.sets, lo: c.reps_min, hi: c.reps_max }, has = d.items.some(i => i.ex === id); saveDay(p, { ...d, items: has ? d.items.map(i => (i.ex === id ? { ...i, ...v } : i)) : [...d.items, { ...A.blankItem(id), ...v }] }); toast(t('planChanged')); };
  const send = (s: string) => { setText(''); if (phase === 'listen') quiet(); handle(s); }, E = st.lines.find(l => l.id === edit), Ee = E?.ex ? ex(E.ex) : undefined, empty = !chat.length && !st.lines.length;
  return <View style={{ flex: 1 }}><Head title={t('talk')} right={<><Tap label={`${t('talkAi')}: ${aiReady() ? t('withAi') : t('noAi')}`} onPress={() => nav.push('settings', { part: 'ai' })} style={{ minHeight: 40, borderRadius: 20, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: aiReady() ? C.green : C.soft }}><Tx v="s" c={aiReady() ? '#fff' : C.ink}>{aiReady() ? t('withAi') : t('noAi')}</Tx></Tap><IconBtn label={`${t('speakUp')}: ${cfg().speak ? t('on') : t('off')}`} icon={cfg().speak ? <I.Volume color={C.ink} size={25} /> : <I.Mute color={C.mut} size={25} />} onPress={() => { setCfg({ speak: !cfg().speak }); toast(cfg().speak ? t('speakOn') : t('speakOff')); }} /></>} />
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView ref={sc} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 12, flexGrow: 1 }}>
        {empty && <View style={{ gap: 12 }}><View style={{ backgroundColor: C.hero, borderRadius: 28, padding: 20, gap: 10 }}><Tx v="h2" c={INK}>{t('talkHi')}</Tx><Tx c={INK}>{t('talkHiText')}</Tx>{(['talkEx1', 'talkEx2'] as Key[]).map(k => <Row key={k} style={{ alignItems: 'flex-start' }}><I.Mic color={INK} size={18} /><Tx v="b" c={INK} style={{ flex: 1 }}>{t(k)}</Tx></Row>)}</View>
          <Tx v="b" style={{ marginTop: 6 }}>{t('talkOrAsk')}</Tx><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(['q1', 'q2', 'q4', 'q3'] as Key[]).map(k => <Tap key={k} label={t(k)} onPress={() => { buzz(); send(t(k)); }} style={{ minHeight: 48, borderRadius: 24, backgroundColor: C.soft, paddingHorizontal: 16, paddingVertical: 8, justifyContent: 'center' }}><Tx v="b">{t(k)}</Tx></Tap>)}</View><Tx v="s" mut>{t('voiceNote')}</Tx></View>}
        {chat.map((m, i) => <Animated.View entering={FadeIn} key={i} style={{ alignSelf: m.me ? 'flex-end' : 'flex-start', maxWidth: '88%', backgroundColor: m.me ? C.ink : C.soft, borderRadius: 22, paddingHorizontal: 15, paddingVertical: 11, gap: 10 }}><Tx selectable c={m.me ? C.bg : C.ink}>{m.text}</Tx>{m.ch?.map((x, k) => <View key={k} style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 10, gap: 6 }}><Tx v="b">{x.day}: {x.exercise}, {x.sets} × {x.reps_min}–{x.reps_max}</Tx><Tx v="s" mut>{x.reason}</Tx><Btn size="s" kind="ink" title={t('apply')} onPress={() => apply(x)} /></View>)}</Animated.View>)}
        {!!part && <Animated.View entering={FadeIn} exiting={FadeOut} style={{ alignSelf: 'flex-end', maxWidth: '88%', borderWidth: 2, borderColor: C.line, borderRadius: 22, paddingHorizontal: 15, paddingVertical: 9 }}><Tx mut>{part}</Tx></Animated.View>}
        {st.lines.length > 0 && <Animated.View layout={LinearTransition.springify().damping(20)} style={{ backgroundColor: C.hero, borderRadius: 28, padding: 16, gap: 4, marginTop: 4 }}><Row style={{ justifyContent: 'space-between' }}><Tx v="h3" c={INK} style={{ flex: 1 }}>{t('talkDraft')}</Tx>{!target && <Tap label={t('date')} onPress={() => setEdit('day')} style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 2, borderColor: INK, justifyContent: 'center' }}><Tx v="b" c={INK}>{st.day === 0 ? t('today') : st.day === 1 ? t('yesterday') : dLong(date)}</Tx></Tap>}</Row>
          {st.lines.map((l, i) => <In key={l.id} i={i}><Tap label={`${l.ex ? exName(ex(l.ex)) : l.said} ${vals(l)}`} scale={0.985} onPress={() => (l.ex ? setEdit(l.id) : nav.push('catalog', { pick: true, single: true, onPick: (x: string[]) => ch(l.id, { ex: x[0] }) }))} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderColor: 'rgba(22,20,18,.18)' }}><View style={{ flex: 1 }}><Tx v="b" c={l.ex ? INK : '#a80f1e'}>{l.ex ? exName(ex(l.ex)) : t('whichEx', { x: l.said })}</Tx><Tx v="num" c={INK} style={{ writingDirection: 'ltr' }}>{ltr(vals(l))}</Tx></View><I.Edit color={INK} size={17} /></Tap></In>)}
          {!target && (joins ? <Tap label={t('talkNew')} onPress={() => setAlone(true)} style={{ minHeight: 44, justifyContent: 'center' }}><Tx v="s" c={INK}>{t('talkJoins', { d: joins.day ?? t('freeWorkout') })} <Tx v="s" c={INK} style={{ textDecorationLine: 'underline' }}>{t('talkNew')}</Tx></Tx></Tap> : day ? <Tx v="s" c={INK}>{t('talkAs', { d: day.name })}</Tx> : null)}
          <Btn kind={C.dark ? 'ink' : 'go'} size="l" testID="tsave" disabled={!ok.length} title={t('save')} onPress={save} style={{ marginTop: 8 }} /></Animated.View>}
      </ScrollView>
      <View style={{ paddingHorizontal: 14, paddingTop: 8, paddingBottom: ins.bottom + 12, borderTopWidth: 1, borderColor: C.line, backgroundColor: C.bg }}><Row>
        <View style={{ flex: 1 }}>{phase === 'idle' ? <Field value={text} onChangeText={setText} placeholder={t('talkType')} maxLength={1500} returnKeyType="send" onSubmitEditing={() => text.trim() && send(text)} accessibilityLabel={t('talkType')} style={{ borderRadius: 26 }} /> : <View accessibilityLiveRegion="polite" style={{ minHeight: 52, justifyContent: 'center', paddingHorizontal: 6 }}><Tx v="b">{phase === 'listen' ? t('listening') : phase === 'think' ? t('thinking') : t('speaking')}</Tx><Tx v="s" mut numberOfLines={1}>{phase === 'listen' ? t('listenHint') : ' '}</Tx></View>}</View>
        {phase === 'idle' && text.trim() ? <Round label={t('talkSend')} onPress={() => send(text)} bg={C.ink}><I.Send color={C.bg} size={28} strokeWidth={2.6} /></Round> : <Mic phase={phase} level={level} onPress={() => (phase === 'idle' ? start() : phase === 'listen' ? (part ? quiet(true) : stop()) : phase === 'speak' ? (quiet(), again()) : undefined)} />}
      </Row></View>
    </KeyboardAvoidingView>
    <Sheet open={!!E} onClose={() => setEdit(undefined)} title={Ee ? exName(Ee) : ''}><SheetBody>{E && <><Btn size="s" kind="soft" icon={<I.Swap color={C.ink} size={18} />} title={t('swapEx')} onPress={() => { const id = E.id; setEdit(undefined); nav.push('catalog', { pick: true, single: true, onPick: (x: string[]) => ch(id, { ex: x[0] }) }); }} />
      {Ee?.art !== 'body' && <Stepper label={t('weight')} value={E.kg == null ? '–' : kgText(Ee ?? { art: 'bar' }, E.kg)} sub={Ee ? A.kgSub(Ee) : t('weight')} onStep={d => ch(E.id, { kg: Math.round(((E.kg ?? 0) + d * (Ee?.step || 2.5)) * 100) / 100 })} />}
      <RepsField key={E.id} label={Ee?.hold ? t('secPer') : t('repsPer')} reps={E.reps} onChange={reps => ch(E.id, { reps })} /><Btn kind="ink" title={t('done')} onPress={() => setEdit(undefined)} /><Btn kind="danger" title={t('remove')} onPress={() => { const id = E.id; setEdit(undefined); change({ ...S.current, lines: S.current.lines.filter(l => l.id !== id) }); }} /></>}</SheetBody></Sheet>
    <Sheet open={edit === 'day'} onClose={() => setEdit(undefined)} title={t('date')}><SheetBody><Stepper label={t('date')} value={st.day === 0 ? t('today') : st.day === 1 ? t('yesterday') : dLong(date)} sub={t('date')} onStep={x => { setAlone(false); change({ ...S.current, day: Math.max(0, Math.min(365, S.current.day - x)) }); }} /><Btn kind="ink" title={t('done')} onPress={() => setEdit(undefined)} /></SheetBody></Sheet>
  </View>;
}
function RepsField({ label, reps, onChange }: { label: string; reps: number[]; onChange: (r: number[]) => void }) { const [s, setS] = useState(reps.join(' ')); return <Field label={label} keyboardType="numbers-and-punctuation" value={s} onChangeText={x => { setS(x); onChange((x.match(/\d+/g) ?? []).map(Number).filter(n => n > 0 && n < 5000).slice(0, 30)); }} />; }
const Round = ({ label, onPress, bg, children }: { label: string; onPress: () => void; bg: string; children: React.ReactNode }) => <Tap label={label} onPress={onPress} scale={0.9} style={{ width: 68, height: 68, borderRadius: 34, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>{children}</Tap>;
/** Der Ring wächst mit der Lautstärke, damit man sieht: Es hört mich. */
function Mic({ phase, level, onPress }: { phase: Phase; level: SharedValue<number>; onPress: () => void }) {
  const C = useC(), on = useSharedValue(0), hot = phase === 'listen'; useEffect(() => { on.value = withSpring(hot ? 1 : 0, { damping: 14, stiffness: 180 }); }, [hot]);
  const a = useAnimatedStyle(() => ({ opacity: on.value * 0.28, transform: [{ scale: 1 + on.value * (0.12 + level.value * 0.5) }] })), b = useAnimatedStyle(() => ({ opacity: on.value * 0.4, transform: [{ scale: 1 + on.value * (0.05 + level.value * 0.24) }] })), ring = { position: 'absolute' as const, left: 0, top: 0, width: 68, height: 68, borderRadius: 34, backgroundColor: C.red };
  return <View><Animated.View pointerEvents="none" style={[ring, a]} /><Animated.View pointerEvents="none" style={[ring, b]} /><Round label={t(hot ? 'stopTalk' : 'startTalk')} onPress={onPress} bg={phase === 'think' ? C.soft : C.red}>{phase === 'think' ? <ActivityIndicator color={C.ink} /> : hot ? <I.Stop color={C.onRed} fill={C.onRed} size={24} /> : <I.Mic color={C.onRed} size={31} strokeWidth={2.4} />}</Round></View>;
}
