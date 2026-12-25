import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, ReduceMotion, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as A from '../actions';
import { autoPlan, clock, phaseAt } from '../core/logic';
import { exName, kgText, ltr, repsText, secText, t } from '../i18n';
import { activePlan, cfg, ex, getLive, setCfg, useStore, type Live } from '../store';
import { holdAuto, phaseLen, resumeAuto, shift, skipPhase, useTick, useTimer, type TState } from '../timer';
import { ArtStill } from '../ui/art';
import * as I from '../ui/icons';
import { ask, Btn, buzz, IconBtn, In, Row, Stepper, Tap, toast, Toggle, Tx } from '../ui/kit';
import { nav } from '../ui/nav';
import { F, INK, useC } from '../ui/theme';
import { speak } from '../voice';
import { Head } from './progress';

const sayTime = (s: number) => (s === 60 ? t('oneMin') : s % 60 === 0 ? t('nMin', { n: s / 60 }) : t('nSec', { n: s }));
const short = (s: number) => (s < 60 ? `${s} s` : clock(s * 1000));

/** Vor dem Start: Zeiten ansehen oder selbst einstellen. */
export function AutoScreen({ day: id }: { day?: string }) {
  useStore(); const C = useC(), ins = useSafeAreaInsets(), l = getLive(), day = activePlan()?.days.find(d => d.id === id), [open, setOpen] = useState<string | null>(null), s = cfg();
  const items = l ? l.items.map(x => ({ ...x, done: A.doneOf(x) })) : day ? A.dayItems(day).filter(x => ex(x.ex)).map(x => ({ ...x, sec: null as number | null, done: 0 })) : [];
  const times = items.map(x => A.tempo(x.ex, x.lo, x.hi, x.rest, x.sec)), steps = autoPlan(items.map((x, i) => ({ sets: x.sets, done: x.done, work: times[i][0], rest: times[i][1], ss: x.ss })), s.prep);
  const n = steps.filter(x => x.kind === 'work').length, min = Math.round(steps.reduce((a, x) => a + x.s, 0) / 60), own = items.some(x => s.tempo[x.ex]);
  const set = (ids: string[], w?: number, r?: number) => { const next = { ...s.tempo }; items.forEach((x, i) => { if (ids.includes(x.ex)) next[x.ex] = [w ?? times[i][0], r ?? times[i][1]]; }); setCfg({ tempo: next }); };
  const Two = ({ ids, w, r }: { ids: string[]; w: number; r: number }) => <View style={{ gap: 8, paddingBottom: 12 }}><Stepper label={t('autoWork')} value={short(w)} sub={t('autoWork')} onStep={d => set(ids, Math.max(5, Math.min(300, w + d * 5)))} /><Stepper label={t('tRest')} value={short(r)} sub={t('tRest')} onStep={d => set(ids, undefined, Math.max(0, Math.min(900, r + d * 15)))} /></View>;
  const went = useRef(false), go = () => { if (went.current) return; went.current = true; if (!l) A.startWorkout(day); A.beginAuto(); buzz('big'); if (l && nav.has('live')) nav.pop(); else nav.replace('live'); };
  const Line = ({ k, title, sub, children }: { k: string; title: string; sub: string; children: React.ReactNode }) => <View style={{ borderBottomWidth: 1, borderColor: C.line }}><Tap label={title} scale={0.985} onPress={() => setOpen(open === k ? null : k)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 8 }}><View style={{ flex: 1 }}><Tx v="b">{title}</Tx><Tx v="s" mut>{sub}</Tx></View>{open === k ? <I.Up color={C.mut} size={20} /> : <I.Down color={C.mut} size={20} />}</Tap>{open === k && children}</View>;
  return (
    <View style={{ flex: 1 }}><Head title={t('autoTitle')} />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: ins.bottom + 110 }}>
        <In><View style={{ backgroundColor: C.hero, borderRadius: 24, padding: 18, gap: 4, marginBottom: 8 }}><Tx v="h2" c={INK}>{l?.day ?? day?.name ?? t('freeWorkout')}</Tx><Tx v="b" c={INK}>{t('autoSum', { n, m: min })}</Tx><Tx v="s" c={INK}>{t('autoText')}</Tx></View></In>
        <Toggle title={t('guideOn')} sub={t('guideOnText')} on={s.guide} onChange={b => setCfg({ guide: b })} />
        <Toggle title={t('autoSay')} sub={t('autoSayText')} on={s.say} onChange={b => setCfg({ say: b })} />
        <Row style={{ justifyContent: 'space-between', marginTop: 14, minHeight: 48 }}><Tx v="h3">{t('autoTimes')}</Tx>{own ? <Btn size="s" kind="soft" title={t('autoReset')} onPress={() => { const x = { ...s.tempo }; items.forEach(i => delete x[i.ex]); setCfg({ tempo: x }); }} /> : <Tx v="s" mut>{t('autoByApp')}</Tx>}</Row>
        {items.length > 1 && Line({ k: 'all', title: t('autoAll'), sub: t('autoAllText'), children: Two({ ids: items.map(x => x.ex), w: times[0][0], r: times[0][1] }) })}
        {items.map((x, i) => <React.Fragment key={x.id}>{Line({ k: x.id, title: exName(ex(x.ex)), sub: `${x.sets} × ${short(times[i][0])} · ${t('tRest')} ${short(times[i][1])}`, children: Two({ ids: [x.ex], w: times[i][0], r: times[i][1] }) })}</React.Fragment>)}
      </ScrollView>
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: ins.bottom + 14 }}><Btn testID="autogo" kind="go" size="l" disabled={!n} title={t('start')} onPress={go} /></View>
    </View>
  );
}

let said = '';
/** Läuft: Übung, Ausführung, Pause, eins nach dem anderen. In der Pause wird der Satz bestätigt. */
export function AutoRun({ l, onRec, onEnd, onOut }: { l: Live; onRec: (r: A.SaveResult['record']) => void; onEnd: () => void; onOut: () => void }) {
  const C = useC(), run = useTimer(), ins = useSafeAreaInsets(), { height } = useWindowDimensions(), y = useSharedValue(0); useTick(!!run, 200);
  const auto = l.auto!, held = auto.hold, s = (held?.s as TState | undefined) ?? run, now = held?.at ?? Date.now(), p = s ? phaseAt(s.phases, now) : null, over = !s || !p || p.i >= s.phases.length, cur = over ? null : s!.phases[p!.i], at = over ? Infinity : cur!.i ?? 0, work = cur?.kind === 'work', end = cur?.end ?? 0;
  const open = auto.plan.filter(w => w.i < at && !auto.ok.includes(w.i)), it = l.items.find(x => x.id === cur?.item), e = it && ex(it.ex), small = height - ins.top - ins.bottom < 720;
  useEffect(() => {
    if (!s || !cur) return; const len = phaseLen(s, p!.i), left = Math.max(0, end - (held?.at ?? Date.now())); y.value = Math.min(1, 1 - left / Math.max(1, len)); if (held) return; y.value = withTiming(1, { duration: left, easing: Easing.linear, reduceMotion: ReduceMotion.Never });
    const k = l.w + auto.plan.length + ':' + at; let h: ReturnType<typeof setTimeout> | undefined;
    if (cfg().say && !nav.has('talk') && said !== k && e && left > len - 3000) { said = k; const x = exName(e); h = setTimeout(() => speak(cur.kind === 'work' ? t('sayWork', { x, s: sayTime(Math.round(len / 1000)) }) : cur.kind === 'rest' ? t('sayRest', { x, s: sayTime(Math.round(len / 1000)) }) : t('sayPrep', { x })), 700); }
    return () => { cancelAnimation(y); clearTimeout(h); };
  }, [end, at, !!held]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * height }] })), b = useAnimatedStyle(() => ({ transform: [{ translateY: -y.value * height }] }));
  const save = (w: (typeof open)[number], v?: Vals) => { const r = A.saveAuto(w.i, v); buzz(r?.record ? 'big' : 'ok'); if (r?.record) onRec(r.record); };
  const all = () => { for (const w of open) { const i = l.items.find(x => x.id === w.item); if (i) A.saveAuto(w.i, start(getLive()!, w)); } buzz('ok'); };
  const stop = async () => { if (await ask({ title: t('autoStop'), text: t('autoStopText'), yes: t('autoStop'), no: t('keepGoing') })) A.endAuto(); };
  const card = !work && open.length > 0, foot = card ? 430 : 200, time = over ? '' : clock(p!.left), size = card && small ? 88 : card || small ? 118 : 156, left = auto.plan.filter(w => w.i >= at && !auto.ok.includes(w.i)).length, min = over ? 0 : Math.max(1, Math.round((s!.phases[s!.phases.length - 1].end - now) / 6e4)), later = !!it && A.canLater(l, it.id), pic = !!e && !card && height >= 700 && e.art !== 'body' && it!.kg != null;
  const goal = e && it ? ltr(it.kg == null && !e.hold && e.art !== 'body' ? `${repsText(it.reps)}×` : A.setText(e, { ...it, sec: e.hold ? auto.plan.find(w => w.item === it.id && w.n === cur!.n)?.s : undefined })) : '';
  const Face = ({ c }: { c: string }) => (
    <View style={{ height, alignItems: 'center', justifyContent: 'center', paddingTop: ins.top + 60, paddingBottom: foot + ins.bottom, paddingHorizontal: 20 }}>
      {(!card || height - ins.top - ins.bottom - 60 - foot > 185) && <Tx v="b" c={c} style={{ fontSize: 20, lineHeight: 26 }}>{over ? t('allDone') : held ? t('heldNow') : cur!.title}</Tx>}
      {!over && <View style={{ flexDirection: 'row', direction: 'ltr', marginVertical: 4 }}>{[...time].map((x, i) => <Text key={i} allowFontScaling={false} style={{ fontFamily: F.b, fontSize: size, lineHeight: size * 1.2, width: (x === ':' ? 0.26 : 0.47) * size, textAlign: 'center', color: c }}>{x}</Text>)}</View>}
      {!!e && <><Tx v="h2" c={c} center numberOfLines={2}>{work ? exName(e) : `${t('then')} ${exName(e)}`}</Tx><Tx v="b" c={c} center>{`${t('setOf', { a: cur!.n ?? 1, b: it!.sets })} · ${goal}`}</Tx>{pic && <View style={{ marginTop: 18 }}><ArtStill art={e.art} v={it!.kg!} bar={e.bar} height={small ? 80 : 112} /></View>}</>}
    </View>
  );
  return (
    <Animated.View entering={FadeIn.duration(200)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.bg, overflow: 'hidden' }}>
      <Face c={C.ink} />
      {!over && <Animated.View importantForAccessibility="no-hide-descendants" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height, overflow: 'hidden', backgroundColor: work ? '#cf1b2b' : C.hero }, a]}><Animated.View style={b}><Face c={work ? '#ffffff' : INK} /></Animated.View></Animated.View>}
      <Row style={{ position: 'absolute', top: ins.top + 6, left: 12, right: 12, justifyContent: 'space-between' }}><IconBtn label={t('back')} bg={C.bg} icon={<I.Down color={C.ink} size={26} />} onPress={onOut} />{left > 0 && <View style={{ backgroundColor: C.bg, borderRadius: 24, minHeight: 40, paddingHorizontal: 16, justifyContent: 'center' }}><Tx v="b">{t('autoLeft', { n: left })} · {t('nMin', { n: min })}</Tx></View>}<IconBtn label={t('autoStop')} bg={C.bg} icon={<I.X color={C.ink} size={24} />} onPress={stop} /></Row>
      <View style={{ position: 'absolute', left: 14, right: 14, bottom: ins.bottom + 12, gap: 8 }}>
        {card && <Confirm key={open[0].i} l={l} w={open[0]} more={open.length - 1} onSave={v => save(open[0], v)} />}
        {over ? <>{open.length > 1 && <Btn kind="line" title={t('autoSaveAll', { n: open.length })} onPress={all} />}<Btn testID="autoend" kind={open.length ? 'soft' : 'go'} size={open.length ? 'm' : 'l'} title={t('endWorkout')} onPress={onEnd} /></>
          : held ? <Btn testID="autoresume" kind="go" size="l" title={t('keepGoing')} icon={<I.Play color={C.onRed} fill={C.onRed} size={20} />} onPress={() => { buzz('ok'); resumeAuto(); }} />
          : <><Row style={{ gap: 8 }}><Btn testID="autohold" size="s" title={t('holdOn')} onPress={() => { buzz(); holdAuto(); }} style={{ flex: 1, backgroundColor: C.bg }} />{later && <Btn testID="autolater" size="s" title={t('busyLater')} onPress={() => { buzz(); toast(t('busyDone', { x: exName(e!) })); A.laterAuto(it!.id); }} style={{ flex: 1.7, backgroundColor: C.bg }} />}</Row><Row style={{ gap: 8 }}>{([-15, 15] as const).map(d => <Btn key={d} kind="line" title={d > 0 ? '+15 s' : '−15 s'} onPress={() => shift(d)} style={{ flex: 1, minHeight: 64, backgroundColor: C.bg }} />)}<Btn testID="autonext" kind="ink" title={work ? t('setDone') : cur!.kind === 'prep' ? t('start') : t('nextSet')} onPress={skipPhase} style={{ flex: 1.7, minHeight: 64 }} /></Row></>}
      </View>
    </Animated.View>
  );
}
type Vals = { kg: number | null; reps: number | null; sec: number };
const start = (l: Live, w: { item: string; s: number }): Vals => { const i = l.items.find(x => x.id === w.item); return { kg: i?.kg ?? null, reps: i?.reps ?? i?.lo ?? null, sec: w.s }; };
/** Ein Tipp, wenn alles wie vorgesehen war. Sonst vorher anpassen. */
function Confirm({ l, w, more, onSave }: { l: Live; w: { i: number; item: string; n: number; s: number }; more: number; onSave: (v?: Vals) => void }) {
  const C = useC(), it = l.items.find(x => x.id === w.item), e = it && ex(it.ex), [v, setV] = useState(() => start(l, w)); if (!it || !e) return null; const body = e.art === 'body', st = e.step || 1;
  const Mini = ({ label, val, on }: { label: string; val: string; on: (d: 1 | -1) => void }) => <View style={{ flex: 1, flexDirection: 'row', direction: 'ltr', alignItems: 'center', backgroundColor: C.soft, borderRadius: 16 }}><Tap label={`${label} −`} onPress={() => { buzz(); on(-1); }} style={{ width: 48, height: 60, alignItems: 'center', justifyContent: 'center' }}><Tx v="h2">−</Tx></Tap><View style={{ flex: 1, alignItems: 'center' }}><Tx v="num" numberOfLines={1} adjustsFontSizeToFit>{val}</Tx></View><Tap label={`${label} +`} onPress={() => { buzz(); on(1); }} style={{ width: 48, height: 60, alignItems: 'center', justifyContent: 'center' }}><Tx v="h2">+</Tx></Tap></View>;
  return (
    <View style={{ backgroundColor: C.bg, borderRadius: 24, borderWidth: 1, borderColor: C.line, padding: 12, gap: 8 }}>
      <Row style={{ justifyContent: 'space-between' }}><View style={{ flex: 1 }}><Tx v="b" numberOfLines={1}>{exName(e)}</Tx><Tx v="s" mut numberOfLines={1}>{`${t('setOf', { a: w.n, b: it.sets })}${more ? ` · ${t('autoMore', { n: more })}` : ''}`}</Tx></View><Btn size="s" kind="text" title={t('autoLeave')} onPress={() => onSave()} /><IconBtn label={t('talk')} bg={C.soft} icon={<I.Mic color={C.ink} size={22} />} onPress={() => nav.push('talk', { auto: true })} /></Row>
      <Row style={{ gap: 8 }}>
        {!body && !e.hold && Mini({ label: t('weight'), val: v.kg == null ? '– kg' : kgText(e, v.kg), on: d => { const k = Math.round(((v.kg ?? (e.art === 'bar' ? (e.bar ?? 20) - (d > 0 ? st : 0) : 0)) + d * st) * 100) / 100; setV({ ...v, kg: e.art === 'belt' ? Math.max(-100, k) : Math.max(0, k) }); } })}
        {e.hold ? Mini({ label: t('autoWork'), val: secText(v.sec), on: d => setV({ ...v, sec: Math.max(1, v.sec + d * 5) }) }) : Mini({ label: t('reps'), val: `${repsText(v.reps)}×`, on: d => setV({ ...v, reps: Math.max(1, (v.reps ?? 0) + d) }) })}
      </Row>
      <Btn testID="autosave" kind="go" size="l" title={t('saveSet')} disabled={e.hold ? !v.sec : !v.reps} onPress={() => onSave(v)} />
    </View>
  );
}
