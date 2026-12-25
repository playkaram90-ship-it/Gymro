import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, Text, useWindowDimensions, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, FadeOut, ReduceMotion, SlideInDown, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeepAwake } from 'expo-keep-awake';
import N from '../../modules/gymro-native';
import * as A from '../actions';
import { clock, isWork, phaseAt, plates, workSeconds } from '../core/logic';
import type { SetRow } from '../core/types';
import { exName, kgText, ltr, num, repsText, secText, t } from '../i18n';
import { cfg, ex, get, getLive, put, remove, setCfg, setsOf, useStore } from '../store';
import { getTimer, phaseLen, shift, skipPhase, startGuided, startRest, stopTimer, useTick, useTimer } from '../timer';
import { ArtLive, ArtStill, CountUp, RecordArt, Tally } from '../ui/art';
import * as I from '../ui/icons';
import { AutoRun } from './auto';
import { ask, Btn, buzz, Chip, Fade, Field, IconBtn, In, Row, Sheet, SheetBody, Stepper, Tap, toast, Tx } from '../ui/kit';
import { nav, useBack } from '../ui/nav';
import { F, INK, useC } from '../ui/theme';

const Awake = () => { useKeepAwake(); return null; };
export default function Live() {
  useStore(); const C = useC(), ins = useSafeAreaInsets(), { height } = useWindowDimensions(), l = getLive(), timer = useTimer(), small = height < 700;
  const [list, setList] = useState(false), [more, setMore] = useState(false), [edit, setEdit] = useState(false), [rec, setRec] = useState<A.SaveResult['record']>(), [peek, setPeek] = useState(false), [saved, setSaved] = useState(0);
  useBack(() => { if (rec) { setRec(undefined); return true; } nav.pop(); return true; });
  useEffect(() => { setPeek(false); }, [timer?.start]);
  if (!l) return <View style={{ flex: 1 }} />;
  const it = l.items[l.cur], e = it && ex(it.ex);
  const finish = async () => {
    const n = setsOf(l.w).length;
    if (!n) { if (await ask({ title: t('endEmpty'), text: t('endEmptyText'), yes: t('discard') })) { A.discardWorkout(); nav.pop(); } return; }
    if (l.items.some(x => A.doneOf(x) < x.sets) && !(await ask({ title: t('endAsk'), text: t('endAskText'), yes: t('endWorkout'), no: t('keepGoing') }))) return;
    const id = A.finishWorkout(); if (id) nav.replace('summary', { id, fresh: true }); else nav.pop();
  };
  const add = () => nav.push('catalog', { pick: true, onPick: (ids: string[]) => A.addItems(ids) });
  if (!it || !e) return (
    <View style={{ flex: 1, backgroundColor: C.hero, paddingTop: ins.top + 8, paddingBottom: ins.bottom + 16, paddingHorizontal: 18 }}>
      <Row style={{ justifyContent: 'space-between' }}><IconBtn label={t('back')} icon={<I.Down color={INK} size={28} />} onPress={() => nav.pop()} /><Tx v="b" c={INK}>{l.day ?? t('freeWorkout')}</Tx><View style={{ width: 48 }} /></Row>
      <View style={{ flex: 1, justifyContent: 'center', gap: 14 }}><Tx v="h1" c={INK}>{t('emptyLive')}</Tx><Tx c={INK}>{t('emptyLiveText')}</Tx></View>
      <Btn kind="go" size="l" title={t('addEx')} onPress={add} /><Btn kind="text" title={t('discard')} onPress={finish} />
    </View>
  );
  const done = A.doneOf(it), body = e.art === 'body', step = e.step || 1;
  const last = A.lastSession(it.ex), lw = last?.sets.filter(isWork) ?? [], ls = lw[Math.min(done, lw.length - 1)], hasL = done < lw.length;
  const save = (sec?: number, noRest?: boolean) => { const r = A.saveSet(sec, noRest); if (!r) return; buzz(r.record ? 'big' : 'ok'); setSaved(Date.now()); if (r.record) setRec(r.record); };
  const showRest = !!timer && !peek && !rec && !l.auto;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {cfg().awake && <Awake />}
      <View style={{ flex: 1, backgroundColor: C.hero, paddingTop: ins.top + 4, paddingHorizontal: 18, paddingBottom: 8 }}>
        <Row style={{ justifyContent: 'space-between', gap: 4 }}>
          <IconBtn label={t('back')} icon={<I.Down color={INK} size={28} />} onPress={() => nav.pop()} />
          <Tap label={t('allEx')} onPress={() => setList(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 48, paddingHorizontal: 10 }}><Tx v="b" c={INK}>{t('exOf', { a: l.cur + 1, b: l.items.length })}</Tx><I.Down color={INK} size={18} /></Tap>
          <Row style={{ gap: 2 }}><Dur from={l.start} />{l.items.some(x => A.doneOf(x) < x.sets) && <IconBtn label={t('clockOn')} bg={INK} icon={<I.Play color="#ffd21f" fill="#ffd21f" size={18} />} onPress={() => { buzz('big'); A.beginAuto(); toast(t('clockOnDone')); }} />}<IconBtn label={t('more')} icon={<I.More color={INK} size={26} />} onPress={() => setMore(true)} /></Row>
        </Row>
        <Animated.View key={it.id} entering={FadeIn.duration(220)} style={{ flex: 1 }}>
          <Text maxFontSizeMultiplier={1.1} numberOfLines={2} adjustsFontSizeToFit style={{ fontFamily: F.b, fontSize: small ? 32 : 40, lineHeight: small ? 39 : 48, color: INK }}>{exName(e)}</Text>
          {!!(it.why || it.note) && <Tx v="s" c={INK} numberOfLines={2}>{[it.why, it.note].filter(Boolean).join(' · ')}</Tx>}
          <ArtLive art={e.art} v={body ? (e.hold ? 0 : it.reps ?? 0) : it.kg ?? 0} bar={e.bar ?? 20} label={ltr(body ? repsText(it.reps) : kgText(e, it.kg))} />
          {e.hold && <HoldInfo item={it.ex} />}
        </Animated.View>
        <Row style={{ justifyContent: 'space-between', minHeight: 56 }}>
          <Tally key={it.id} done={done} goal={it.sets} label={t('setsDone', { a: done, b: it.sets })} />
          <View style={{ flex: 1, alignItems: 'flex-end' }}><Tx v="b" c={INK} numberOfLines={1}>{l.type === 'w' ? t('warmSet') : l.type === 'd' ? t('dropSet') : done >= it.sets ? t('extraSet') : t('setOf', { a: done + 1, b: it.sets })}</Tx><Tx v="s" c={INK} numberOfLines={1}>{hasL ? `${t('lastTime')} ${ltr(A.setText(e, ls))}` : t('lastNone')}</Tx></View>
        </Row>
      </View>
      <View style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: ins.bottom + 10, gap: small ? 6 : 10 }}>
        {e.hold ? <Hold best={A.bestSet(it.ex)?.sec} onSave={save} prep={cfg().prep} /> : <>
          {!body && <Stepper big={!small} label={t('weight')} value={kgText(e, it.kg)} sub={it.kg == null ? t('kgFirst') : A.kgSub(e)} onStep={d => { const v = Math.round(((it.kg ?? (e.art === 'bar' ? (e.bar ?? 20) - (d > 0 ? step : 0) : 0)) + d * step) * 100) / 100; A.patchItem(l.cur, { kg: e.art === 'belt' ? Math.max(-100, v) : Math.max(0, v) }); }} />}
          <Stepper big={!small} label={t('reps')} value={repsText(it.reps)} sub={`${t('reps')}${it.lo ? `, ${t('goal')} ${it.lo}${it.hi && it.hi !== it.lo ? '–' + it.hi : ''}` : ''}`} onStep={d => A.patchItem(l.cur, { reps: Math.max(1, (it.reps ?? it.lo ?? 1) + (it.reps == null ? 0 : d)) })} />
          <Ghost now={it.reps ?? 0} was={hasL ? ls?.repsMax ?? ls?.reps ?? null : null} same={body || it.kg === ls?.kg} max={Math.max(it.hi ?? 0, ls?.reps ?? 0, it.reps ?? 0) + 1} />
          <Btn testID="done" kind="go" size="l" title={l.type === 'w' ? t('warmDone') : l.type === 'd' ? t('dropDone') : t('setDone')} disabled={!it.reps} onPress={() => save()} />
        </>}
        <Row style={{ gap: 8 }}>
          <Btn size="s" kind={l.type === 'w' ? 'ink' : 'soft'} title={t('warmup')} onPress={() => A.setType(l.type === 'w' ? 'n' : 'w')} style={{ flex: 1 }} />
          <Btn size="s" kind={l.type === 'd' ? 'ink' : 'soft'} title={t('drop')} onPress={() => A.setType(l.type === 'd' ? 'n' : 'd')} style={{ flex: 1 }} />
          <Btn size="s" kind="soft" icon={<I.Mic color={C.ink} size={18} />} title={t('talk')} onPress={() => nav.push('talk', { auto: true })} style={{ flex: 1.2 }} />
        </Row>
      </View>
      {!!timer && peek && <Tap label={t('tRest')} onPress={() => setPeek(false)} style={{ position: 'absolute', top: ins.top + 56, alignSelf: 'center', backgroundColor: INK, borderRadius: 22, paddingHorizontal: 18, minHeight: 44, justifyContent: 'center' }}><MiniClock /></Tap>}
      {showRest && <Rest key={timer.start} onPeek={() => setPeek(true)} onSave={() => save(undefined, true)} saved={saved} />}
      {!!l.auto && !rec && <AutoRun l={l} onRec={setRec} onEnd={finish} onOut={() => nav.pop()} />}
      {rec && <Record r={rec} onClose={() => setRec(undefined)} />}
      <Sheet open={list} onClose={() => setList(false)} title={l.day ?? t('freeWorkout')} full><ExList onClose={() => setList(false)} onAdd={() => { setList(false); add(); }} onEnd={() => { setList(false); setTimeout(finish, 250); }} /></Sheet>
      <Sheet open={more} onClose={() => setMore(false)} title={exName(e)}><SheetBody>
        <Btn kind="soft" icon={<I.Play color={C.ink} size={20} />} title={t('guidedStart')} onPress={() => { setMore(false); startGuided(Math.max(1, it.sets - done), e.hold ? it.sec ?? 30 : e.work ?? workSeconds(it.lo, it.hi), it.rest, exName(e)); }} />
        <Btn kind="soft" icon={<I.Timer color={C.ink} size={20} />} title={t('autoRest')} onPress={() => { setMore(false); nav.push('auto'); }} />
        <Btn kind="soft" icon={<I.Swap color={C.ink} size={20} />} title={t('swapEx')} onPress={() => { setMore(false); nav.push('catalog', { pick: true, single: true, like: it.ex, onPick: (ids: string[]) => A.swapItem(l.cur, ids[0]) }); }} />
        <Btn kind="soft" icon={<I.Go color={C.ink} size={20} />} title={t('skipEx')} onPress={() => { setMore(false); if (l.cur < l.items.length - 1) A.goTo(l.cur + 1); else toast(t('lastEx')); }} />
        <Btn kind={it.ss ? 'ink' : 'soft'} icon={<I.Link color={it.ss ? C.bg : C.ink} size={20} />} title={it.ss ? t('superOff') : t('superOn')} disabled={l.cur >= l.items.length - 1} onPress={() => A.patchItem(l.cur, { ss: !it.ss })} />
        <Btn kind="soft" icon={<I.Edit color={C.ink} size={20} />} title={t('editSets')} disabled={!A.setsIn(it).length} onPress={() => { setMore(false); setTimeout(() => setEdit(true), 260); }} />
        <Btn kind="soft" icon={<I.Chart color={C.ink} size={20} />} title={t('showHistory')} onPress={() => { setMore(false); nav.push('exercise', { id: it.ex }); }} />
        <View style={{ height: 4 }} />
        <Stepper label={t('sets')} value={String(it.sets)} sub={t('sets')} onStep={d => A.patchItem(l.cur, { sets: Math.max(1, it.sets + d) })} />
        <Stepper label={t('tRest')} value={clock(it.rest * 1000)} sub={t('restAfter')} onStep={d => A.patchItem(l.cur, { rest: Math.max(0, it.rest + d * 15) })} />
      </SheetBody></Sheet>
      <EditSets open={edit} onClose={() => setEdit(false)} w={l.w} exId={it.ex} />
    </View>
  );
}
function Dur({ from }: { from: number }) { useTick(true, 5000); return <Tx v="b" c={INK}>{Math.floor((Date.now() - from) / 6e4)} min</Tx>; }
function MiniClock() { const s = useTimer(); useTick(!!s, 250); if (!s) return null; const p = phaseAt(s.phases, Date.now()); return <Tx v="b" c="#ffd21f">{p.over ? '+' + clock(p.over, true) : clock(p.left)}</Tx>; }

/** Geist vom letzten Mal: blasse Linie bis zur alten Zahl, rote bis zur neuen. */
function Ghost({ now, was, max, same }: { now: number; was: number | null; max: number; same: boolean }) {
  const C = useC(), a = useSharedValue(now / max), g = useSharedValue(0);
  useEffect(() => { a.value = withTiming(Math.min(1, now / max), { duration: 220 }); g.value = withTiming(was ? was / max : 0, { duration: 700, easing: Easing.out(Easing.cubic) }); }, [now, was, max]);
  const A1 = useAnimatedStyle(() => ({ transform: [{ scaleX: a.value }] })), G1 = useAnimatedStyle(() => ({ transform: [{ scaleX: g.value }] }));
  const base = { position: 'absolute' as const, left: 0, right: 0, height: 8, borderRadius: 4, transformOrigin: '0% 50%' };
  return <View accessible accessibilityLabel={was ? `${t('lastTime')} ${was}` : t('lastNone')} style={{ height: 8, direction: 'ltr', marginHorizontal: 8 }}><View style={[base, { backgroundColor: C.soft }]} /><Animated.View style={[base, { backgroundColor: C.line }, G1]} /><Animated.View style={[base, { top: 2, height: 4, backgroundColor: same && was != null && now > was ? C.red : C.ink }, A1]} /></View>;
}
function HoldInfo({ item }: { item: string }) { const b = A.bestSet(item)?.sec; return <View style={{ position: 'absolute', left: 0, right: 0, top: '30%', alignItems: 'center' }}><Tx v="s" c={INK}>{t('bestTime')}</Tx><Text allowFontScaling={false} style={{ fontFamily: F.b, fontSize: 76, lineHeight: 92, color: INK }}>{secText(b)}</Text></View>; }
function Hold({ best, onSave, prep }: { best?: number; onSave: (s: number) => void; prep: number }) {
  const C = useC(), [t0, setT] = useState<number | null>(null); useTick(t0 != null, 100); const ms = t0 == null ? 0 : Date.now() - t0, pre = ms < 0;
  const beep = useRef(0); if (t0 != null) { const s = Math.floor(ms / 1000); if (s !== beep.current && (s <= 0 || s === best)) buzz(s === 0 || s === best ? 'big' : 'tap'); beep.current = s; }
  return (
    <View style={{ gap: 8 }}>
      <View style={{ alignItems: 'center', paddingVertical: 6 }}><Text allowFontScaling={false} style={{ fontFamily: F.b, fontSize: 92, lineHeight: 111, color: !pre && best && ms / 1000 > best ? C.red : C.ink, fontVariant: ['tabular-nums'], writingDirection: 'ltr' }}>{t0 == null ? '0:00' : pre ? String(Math.ceil(-ms / 1000)) : clock(ms, true)}</Text><Tx v="s" mut>{t0 == null ? t('holdHint') : pre ? t('tPrep') : best && ms / 1000 > best ? t('newBest') : t('tWork')}</Tx></View>
      <Btn kind="go" size="l" title={t0 == null ? t('start') : pre ? t('cancel') : t('stop')} onPress={() => { if (t0 == null) setT(Date.now() + prep * 1000); else { const s = Math.floor((Date.now() - t0) / 1000); setT(null); if (s > 0) onSave(s); } }} />
    </View>
  );
}

/* Pause: die farbige Fläche leert sich von oben nach unten */
export function Rest({ onPeek, onSave, saved, plain, onDone }: { onPeek?: () => void; onSave?: () => void; saved?: number; plain?: boolean; onDone?: () => void }) {
  const C = useC(), s = useTimer()!, { height } = useWindowDimensions(), ins = useSafeAreaInsets(), y = useSharedValue(0), l = getLive(); useStore(); useTick(true, 200);
  const now = Date.now(), p = s ? phaseAt(s.phases, now) : { i: 0, left: 0, over: 0 }, cur = s?.phases[Math.min(p.i, s.phases.length - 1)], end = cur?.end ?? 0, over = !!s && p.i >= s.phases.length;
  const rest = s?.kind === 'rest', work = !over && cur?.kind === 'work';
  useEffect(() => {
    if (!s || !cur) return; const len = phaseLen(s, Math.min(p.i, s.phases.length - 1)), left = Math.max(0, end - Date.now());
    y.value = Math.min(1, 1 - left / Math.max(1, len)); y.value = withTiming(1, { duration: left, easing: Easing.linear, reduceMotion: ReduceMotion.Never }); return () => cancelAnimation(y);
  }, [end, p.i]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value * height }] })), b = useAnimatedStyle(() => ({ transform: [{ translateY: -y.value * height }] }));
  if (!s || !cur) return null;
  const top = work ? '#cf1b2b' : C.hero, on = work ? '#ffffff' : INK, long = rest && p.over > 60e3;
  const label = over ? (rest ? (long ? t('restLong') : t('restOver')) : t('tDone')) : cur.title, time = over ? (rest ? '+' + clock(p.over, true) : '0:00') : clock(p.left);
  const nxt = l && nav ? A.nextIndex(l) : null, info = rest && l ? (nxt == null ? [t('workout'), t('allDoneShort')] : [`${t('then')} ${exName(ex(l.items[nxt].ex))}`, A.setText(ex(l.items[nxt].ex)!, { ...l.items[nxt], sec: l.items[nxt].sec ?? undefined })]) : [cur.text, ''];
  const Face = ({ c }: { c: string }) => (
    <View style={{ height, alignItems: 'center', justifyContent: 'center', paddingTop: ins.top, paddingBottom: 230, paddingHorizontal: 20 }}>
      <Tx v="b" c={c} style={{ fontSize: 20, lineHeight: 26 }}>{label}</Tx>
      <View style={{ flexDirection: 'row', direction: 'ltr', marginVertical: 10 }}>{[...time].map((x, i) => <Text key={i} allowFontScaling={false} style={{ fontFamily: F.b, fontSize: time.length > 5 ? 120 : time.length > 4 ? 144 : 172, lineHeight: time.length > 5 ? 124 : time.length > 4 ? 150 : 172, width: (x === ':' ? 0.26 : 0.47) * (time.length > 5 ? 120 : time.length > 4 ? 144 : 172), textAlign: 'center', color: c }}>{x}</Text>)}</View>
      <Tx v="p" c={c} center numberOfLines={2} style={{ fontSize: 19, lineHeight: 25 }}>{info[0]}</Tx>{!!info[1] && <Tx v="h2" c={c} center style={{ writingDirection: 'ltr' }}>{info[1]}</Tx>}
    </View>
  );
  const guided = s.kind === 'guided', canSave = guided && !!l && !!onSave && (!saved || saved < (s.phases[p.i - 1]?.end ?? s.start)), setNow = guided && (cur.kind === 'rest' || over);
  return (
    <Animated.View entering={SlideInDown.springify().damping(26).stiffness(260)} exiting={FadeOut.duration(140)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.bg, overflow: 'hidden' }}>
      <Face c={C.ink} />
      <Animated.View importantForAccessibility="no-hide-descendants" style={[{ position: 'absolute', left: 0, right: 0, top: 0, height, overflow: 'hidden', backgroundColor: top }, a]}><Animated.View style={b}><Face c={on} /></Animated.View></Animated.View>
      {!!onPeek && <View style={{ position: 'absolute', top: ins.top + 6, left: 12 }}><IconBtn label={t('back')} bg={C.bg} icon={<I.Down color={C.ink} size={26} />} onPress={onPeek} /></View>}
      <View style={{ position: 'absolute', left: 16, right: 16, bottom: ins.bottom + 14, gap: 10 }}>
        <Row>{([-15, 15] as const).map(d => <Tap key={d} label={`${d} s`} onPress={() => { buzz(); shift(d); }} style={{ minHeight: 64, borderRadius: 18, backgroundColor: C.bg, borderWidth: 2, borderColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Text allowFontScaling={false} style={{ fontFamily: F.b, fontSize: 24, color: C.ink, paddingHorizontal: 40 }}>{d > 0 ? '+15 s' : '−15 s'}</Text></Tap>).map((x, i) => <View key={i} style={{ flex: 1 }}>{x}</View>)}</Row>
        {setNow && canSave && l && !ex(l.items[l.cur]?.ex ?? '')?.hold && <Btn kind="go" size="l" title={`${t('saveSet')}: ${A.setText(ex(l.items[l.cur].ex)!, { ...l.items[l.cur], sec: undefined })}`} onPress={onSave!} />}
        {!(setNow && canSave) && <Btn testID="next" kind="ink" size="l" title={plain || !l ? (over ? t('close') : t('skip')) : rest ? (nxt == null ? t('endWorkout') : nxt !== l.cur ? t('nextEx') : t('nextSet')) : over ? t('close') : t('skip')} onPress={() => { if (over && onDone) return onDone(); if (rest && l) { if (nxt == null) { stopTimer(); const id = A.finishWorkout(); if (id) nav.replace('summary', { id, fresh: true }); } else A.advance(); } else if (over) stopTimer(); else skipPhase(); }} />}
        <Tap label="x" onPress={() => { buzz(); if (rest && l) { A.undoSet(); } else { stopTimer(); onDone?.(); } }} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: C.bg }}><Tx v="b">{rest && l ? t('undoSet') : t('stopTimer')}</Tx></Tap>
      </View>
    </Animated.View>
  );
}
function Record({ r, onClose }: { r: NonNullable<A.SaveResult['record']>; onClose: () => void }) {
  const { width } = useWindowDimensions(), kg = !r.ex.hold && r.ex.art !== 'body', same = kg && r.from === r.to, [ready, setReady] = useState(false);
  useEffect(() => { const a = setTimeout(() => setReady(true), 300), b = setTimeout(onClose, 1950); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  const load = kg ? plates(r.ex.art === 'bar' ? Math.max(0, (r.to - (r.ex.bar ?? 20)) / 2) : r.to) : [[0, '#ffd21f', 80] as [number, string, number]], f = (n: number) => (r.ex.hold ? secText(n) : kg ? kgText(r.ex, n) : n + '×');
  const st = { fontFamily: F.b, fontSize: 96, lineHeight: 116, color: '#fff', textAlign: 'center' as const, writingDirection: 'ltr' as const };
  return (
    <Animated.View entering={FadeIn.duration(90)} exiting={FadeOut.duration(160)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#cf1b2b' }}>
      <Tap label={t('close')} scale={1} onPress={() => ready && onClose()} style={{ height: '100%', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
        <Tx v="h1" c="#fff" center>{t('newRecord')}</Tx><View style={{ height: 14 }} /><RecordArt weight={load.length ? load : [[0, '#ffd21f', 80]]} w={Math.min(340, width - 40)} />
        {same ? <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={st}>{A.setText(r.ex, r.set)}</Text> : <CountUp from={r.from} to={r.to} step={kg ? 0.5 : 1} fmt={f} style={st} />}
        <Tx v="b" c="#fff" center>{exName(r.ex)}{same ? '' : `, ${t('before')} ${ltr(f(r.from))}`}</Tx>
      </Tap>
    </Animated.View>
  );
}
function ExList({ onClose, onAdd, onEnd }: { onClose: () => void; onAdd: () => void; onEnd: () => void }) {
  useStore(); const C = useC(), l = getLive(), [sort, setSort] = useState(false); if (!l) return null;
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
      <Row style={{ paddingHorizontal: 18, paddingBottom: 8 }}><Chip title={t('sort')} on={sort} onPress={() => setSort(!sort)} /></Row>
      {l.items.map((x, i) => { const e = ex(x.ex), d = A.doneOf(x); if (!e) return null; return (
        <In key={x.id} i={i}>
          <View style={{ flexDirection: 'row', alignItems: 'center', borderBottomWidth: x.ss ? 0 : 1, borderColor: C.line, backgroundColor: i === l.cur ? C.soft : undefined, paddingHorizontal: 18 }}>
            <View style={{ flex: 1 }}><Tap label={exName(e)} scale={0.98} onPress={() => { A.goTo(i); onClose(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 }}>
              <View style={{ backgroundColor: C.hero, borderRadius: 14, padding: 5 }}><ArtStill art={e.art} v={e.art === 'body' ? 5 : x.kg ?? 0} bar={e.bar} height={42} /></View>
              <View style={{ flex: 1 }}><Tx v="b">{exName(e)}</Tx><Tx v="s" mut>{t('setsDone', { a: d, b: x.sets })}{x.ss ? ` · ${t('superset')}` : ''}</Tx></View>{d >= x.sets && !sort && <I.Check color={C.green} size={26} strokeWidth={3} />}
            </Tap></View>
            {sort && <><IconBtn label={t('up')} disabled={!i} icon={<I.Up color={C.ink} />} onPress={() => A.moveItem(i, -1)} /><IconBtn label={t('down')} disabled={i === l.items.length - 1} icon={<I.Down color={C.ink} />} onPress={() => A.moveItem(i, 1)} /><IconBtn label={t('remove')} disabled={d > 0} icon={<I.Trash color={C.red} size={20} />} onPress={() => A.dropItem(i)} /></>}
          </View>
        </In>); })}
      <View style={{ padding: 18, gap: 10 }}><Btn title={t('addEx')} icon={<I.Plus color={C.ink} />} onPress={onAdd} /><Btn kind="go" title={t('endWorkout')} onPress={onEnd} /></View>
    </ScrollView>
  );
}
/** Sätze nachträglich ändern oder löschen, auch in alten Trainings. */
export function EditSets({ open, onClose, w, exId }: { open: boolean; onClose: () => void; w: string; exId: string }) {
  useStore(); const C = useC(), e = ex(exId)!, sets = setsOf(w).filter(s => s.ex === exId);
  const ch = (s: SetRow, p: Partial<SetRow>) => put('set', { ...s, ...p });
  return (
    <Sheet open={open} onClose={onClose} title={exName(e)}><SheetBody>
      {sets.map((s, i) => (
        <View key={s.id} style={{ borderBottomWidth: 1, borderColor: C.line, paddingBottom: 12, gap: 8 }}>
          <Row style={{ justifyContent: 'space-between' }}><Tx v="b">{t('setN', { n: i + 1 })}{s.type === 'w' ? ` · ${t('warmup')}` : s.type === 'd' ? ` · ${t('drop')}` : ''}</Tx><IconBtn label={t('remove')} icon={<I.Trash color={C.red} size={20} />} onPress={() => { remove('set', s.id); toast(t('deleted'), [t('undo'), () => put('set', s)]); }} /></Row>
          {e.hold ? <Stepper label={t('tWork')} value={secText(s.sec)} sub={t('seconds')} onStep={d => ch(s, { sec: Math.max(1, (s.sec ?? 0) + d) })} /> : <>{e.art !== 'body' && <Stepper label={t('weight')} value={kgText(e, s.kg)} sub={A.kgSub(e)} onStep={d => ch(s, { kg: Math.round(((s.kg ?? 0) + d * (e.step || 1)) * 100) / 100 })} />}<Stepper label={t('reps')} value={repsText(s.reps, s.repsMax)} sub={t('reps')} onStep={d => ch(s, { reps: Math.max(1, (s.reps ?? 0) + d), repsMax: undefined })} /></>}
        </View>))}
      <Btn kind="ink" title={t('done')} onPress={onClose} />
    </SheetBody></Sheet>
  );
}
