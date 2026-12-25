import React, { useMemo, useState } from 'react';
import { Image, PanResponder, ScrollView, View } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Path, Text as SText } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import { File, Paths, Directory } from 'expo-file-system';
import * as A from '../actions';
import { addDays, csv, day as toDate, diffDays, GROUP, iso, isWork, monday, rough, setsPerMuscle, topSet, type Session } from '../core/logic';
import { bodyFat, fatigue, findings, lean, MOVES, perWeek, spread, type Finding, type Move } from '../core/analyze';
import type { BodyRow, Exercise, Muscle, Workout } from '../core/types';
import { weekReport } from '../core/report';
import { ago, dFull, dLong, dMonth, dShort, exName, kgText, ltr, num, parseNum, repsText, secText, t, dDay, type Key } from '../i18n';
import { all, cfg, ex, focusOf, get, put, remove, sessionsOf, setCfg, setsOf, today, trainings, usedEx, useStore, uuid, workouts } from '../store';
import { ArtLive, CountUp, Disc } from '../ui/art';
import { BodyMap, heat } from '../ui/figures';
import * as I from '../ui/icons';
import { ask, Btn, buzz, Chip, Chips, Field, IconBtn, In, Row, Sec, Seg, Sheet, SheetBody, Tap, toast, Tx } from '../ui/kit';
import { nav } from '../ui/nav';
import { F, INK, STAGE, useC } from '../ui/theme';
import { shareText } from '../share';
import { EditSets } from './live';

export const Head = ({ title, right, bg, fg, children }: { title: string; right?: React.ReactNode; bg?: string; fg?: string; children?: React.ReactNode }) => {
  const C = useC(), ins = useSafeAreaInsets(), f = fg ?? C.ink;
  return <View style={{ backgroundColor: bg ?? C.bg, paddingTop: ins.top + 4, paddingHorizontal: 12, paddingBottom: children ? 20 : 8, ...(bg ? { borderBottomLeftRadius: 32, borderBottomRightRadius: 32 } : {}) }}><Row style={{ minHeight: 52, gap: 4 }}><IconBtn label={t('back')} icon={<I.Back color={f} size={30} />} onPress={() => nav.pop()} /><Tx v="h2" c={f} numberOfLines={2} adjustsFontSizeToFit style={{ flex: 1 }}>{title}</Tx>{right}</Row>{!!children && <View style={{ paddingHorizontal: 6 }}>{children}</View>}</View>;
};
export const Empty = ({ title, text, children }: { title: string; text: string; children?: React.ReactNode }) => { const C = useC(); return <View style={{ backgroundColor: C.soft, borderRadius: 24, padding: 20, gap: 10 }}><Tx v="h3">{title}</Tx><Tx mut>{text}</Tx>{children}</View>; };

type Pt = { d: string; v: number; note?: string };
/** Linie mit Punkten. Antippen zeigt den Wert. */
export function Plot({ pts, fmt, goal, h = 190 }: { pts: Pt[]; fmt: (n: number) => string; goal?: number; h?: number }) {
  const C = useC(), [w, setW] = useState(0), [sel, setSel] = useState<number | null>(null), i = sel != null && sel < pts.length ? sel : pts.length - 1;
  if (!pts.length) return null;
  const vs = pts.map(p => p.v).concat(goal ?? []), lo0 = Math.min(...vs), hi0 = Math.max(...vs), pad = (hi0 - lo0 || Math.max(1, hi0 * 0.1)) * 0.18, lo = lo0 - pad, hi = hi0 + pad, t0 = toDate(pts[0].d).getTime(), span = Math.max(1, toDate(pts[pts.length - 1].d).getTime() - t0);
  const X = (p: Pt) => (pts.length === 1 ? w / 2 : 14 + ((toDate(p.d).getTime() - t0) / span) * (w - 28)), Y = (v: number) => 34 + (1 - (v - lo) / (hi - lo)) * (h - 62), P = pts[i];
  return (
    <View style={{ direction: 'ltr' }}>
      <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height: h }} onStartShouldSetResponder={() => true} onResponderGrant={e => { const x = e.nativeEvent.locationX; let b = 0; pts.forEach((p, k) => { if (Math.abs(X(p) - x) < Math.abs(X(pts[b]) - x)) b = k; }); buzz(); setSel(b); }} accessible accessibilityLabel={`${dShort(P.d)}: ${fmt(P.v)}`}>
        {w > 0 && <Wipe w={w} k={pts.length + pts[0].d + pts[0].v}><Svg width={w} height={h}>
          <Line x1={0} x2={w} y1={h - 24} y2={h - 24} stroke={C.line} strokeWidth={2} />
          {goal != null && <><Line x1={0} x2={w} y1={Y(goal)} y2={Y(goal)} stroke={C.red} strokeWidth={2} strokeDasharray="6 6" /><SText x={w - 2} y={Y(goal) - 6} textAnchor="end" fontFamily={F.s} fontSize={12} fill={C.red}>{t('goal') + ' ' + fmt(goal)}</SText></>}
          {pts.length > 1 && <Path d={pts.map((p, k) => (k ? 'L' : 'M') + X(p) + ' ' + Y(p.v)).join('')} fill="none" stroke={C.blue} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />}
          {pts.map((p, k) => <Circle key={k} cx={X(p)} cy={Y(p.v)} r={k === i ? 8 : pts.length > 30 ? 0 : 5} fill={k === i ? C.blue : C.bg} stroke={C.blue} strokeWidth={3} />)}
          <SText x={2} y={h - 6} fontFamily={F.m} fontSize={13} fill={C.mut}>{dShort(pts[0].d)}</SText>{pts.length > 1 && <SText x={w - 2} y={h - 6} textAnchor="end" fontFamily={F.m} fontSize={13} fill={C.mut}>{dShort(pts[pts.length - 1].d)}</SText>}
          <SText x={Math.max(60, Math.min(w - 60, X(P)))} y={18} textAnchor="middle" fontFamily={F.b} fontSize={20} fill={C.ink}>{`${dShort(P.d)}: ${fmt(P.v)}`}</SText>
        </Svg></Wipe>}
      </View>
    </View>
  );
}
function Wipe({ w, k, children }: { w: number; k: string; children: React.ReactNode }) { const x = useSharedValue(0); React.useEffect(() => { x.value = 0; x.value = withTiming(1, { duration: 750 }); }, [k]); const a = useAnimatedStyle(() => ({ width: Math.max(1, x.value * w) })); return <Animated.View pointerEvents="none" style={[{ overflow: 'hidden' }, a]}><View style={{ width: w }}>{children}</View></Animated.View>; }
const Grow = ({ h, c, i }: { h: number; c: string; i: number }) => { const x = useSharedValue(0); React.useEffect(() => { x.value = withDelay(i * 45, withTiming(1, { duration: 500 })); }, [h]); const a = useAnimatedStyle(() => ({ transform: [{ scaleY: x.value }] })); return <Animated.View style={[{ width: '100%', height: h, borderRadius: 8, backgroundColor: c, transformOrigin: '50% 100%' }, a]} />; };
const Bar = ({ v, c }: { v: number; c: string }) => { const C = useC(), x = useSharedValue(0); React.useEffect(() => { x.value = withTiming(Math.max(0, Math.min(1, v)), { duration: 600 }); }, [v]); const a = useAnimatedStyle(() => ({ transform: [{ scaleX: x.value }] })); return <View style={{ height: 14, borderRadius: 7, backgroundColor: C.soft, overflow: 'hidden', direction: 'ltr' }}><Animated.View style={[{ height: 14, borderRadius: 7, backgroundColor: c, transformOrigin: '0% 50%' }, a]} /></View>; };
const Fact = ({ a, b }: { a: string; b: string }) => <View style={{ flex: 1, minWidth: 96 }}><Tx v="num" numberOfLines={1} adjustsFontSizeToFit style={{ writingDirection: 'ltr' }}>{a}</Tx><Tx v="s" mut>{b}</Tx></View>;

type Tb = 'over' | 'body' | 'hist' | 'me';
export default function Progress() {
  useStore(); const C = useC(), ins = useSafeAreaInsets(), [tab, setTab] = useState<Tb>('over');
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: ins.bottom + 120 }} stickyHeaderIndices={[]}>
      <View style={{ backgroundColor: STAGE.green[0], paddingTop: ins.top + 14, paddingHorizontal: 18, paddingBottom: 20, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, gap: 14 }}><Tx v="h1" c="#fff">{t('progress')}</Tx><Seg<Tb> fg="#fff" bg={INK} value={tab} onChange={setTab} items={[['over', t('exercises')], ['body', t('analysis')], ['hist', t('history')], ['me', t('body')]]} /></View>
      <Animated.View key={tab} entering={FadeIn.duration(200)}>{tab === 'over' ? <Over /> : tab === 'body' ? <Muscles /> : tab === 'hist' ? <History /> : <Me />}</Animated.View>
    </ScrollView>
  );
}
function Over() {
  const C = useC(), used = usedEx(), goals = all('goal'), rep = weekReport(), [n, setN] = useState(12);
  if (!used.length) return <View style={{ padding: 18 }}><Empty title={t('noData')} text={t('noDataText')}><Btn kind="ink" title={t('importData')} onPress={() => nav.push('data')} /></Empty></View>;
  return (
    <>
      <Glance ids={used} />
      <Sec title={t('weekReport')}><Tap label={t('weekReport')} scale={0.985} onPress={() => nav.push('coach')} style={{ backgroundColor: C.soft, borderRadius: 24, padding: 18, gap: 6 }}>{rep.slice(0, 3).map((s, i) => <Tx key={i}>{s}</Tx>)}<Tx v="b" c={C.blue}>{t('more')}</Tx></Tap></Sec>
      {goals.length > 0 && <Sec title={t('goals')}>{goals.map(g => <GoalRow key={g.id} id={g.id} />)}</Sec>}
      <Sec title={t('bests')}>{used.slice(0, n).map((id, i) => { const e = ex(id)!, b = A.bestSet(id), last = A.lastSession(id); return <In key={id} i={i}><Tap label={exName(e)} scale={0.985} onPress={() => nav.push('exercise', { id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}><View style={{ flex: 1 }}><Tx v="b">{exName(e)}</Tx><Tx v="s" mut>{last ? ago(diffDays(last.date, today())) : ''}{A.isStalled(id) ? ` · ${t('stall')}` : ''}</Tx></View><Tx v="num" style={{ writingDirection: 'ltr' }}>{b ? A.setText(e, b) : '–'}</Tx><I.Go color={C.mut} size={20} /></Tap></In>; })}{used.length > n && <Btn title={t('showAll')} onPress={() => setN(999)} />}</Sec>
      <Sec title={t('volume')}><Weeks /></Sec>
      <View style={{ padding: 18, gap: 10 }}><Btn title={t('table')} onPress={() => nav.push('table')} /><Btn title={t('wall')} onPress={() => nav.push('wall')} /><Btn title={t('yearBack')} onPress={() => nav.push('year')} /></View>
    </>
  );
}
/** Eine Übung auf einen Blick: Scheiben, Bestwert, geschätztes Maximum, Kurve und Summen. */
function Glance({ ids }: { ids: string[] }) {
  const C = useC(), [pick, setPick] = useState(ids[0]), id = ids.includes(pick) ? pick : ids[0], e = ex(id)!, body = e.art === 'body', o = A.overview(id), sug = A.suggest(id, e.lo, e.hi), last = A.lastSession(id), lt = last && topSet(e, last.sets), v = o.best ? (e.hold ? o.best.sec : body ? o.best.repsMax ?? o.best.reps : o.best.kg) ?? null : null;
  const val = (n: number) => (e.hold ? secText(n) : body ? `${Math.round(n)}×` : kgText(e, n)), pts = sessionsOf(id).flatMap(s => { const q = topSet(e, s.sets), x = q && (e.hold ? q.sec : body ? q.repsMax ?? q.reps : q.kg); return x == null ? [] : [{ d: s.date, v: x }]; }), K = (n: number) => (n >= 10000 ? `${num(n / 1000, 1)} t` : `${num(Math.round(n))} kg`);
  const F2 = ({ a, b }: { a: string; b: string }) => <View style={{ width: '48%', borderTopWidth: 2, borderColor: INK, paddingTop: 6 }}><Tx v="s" c={INK} numberOfLines={1} adjustsFontSizeToFit>{b}</Tx><Tx v="num" c={INK} numberOfLines={1} adjustsFontSizeToFit style={{ writingDirection: 'ltr' }}>{a}</Tx></View>;
  return (
    <Sec title={t('glance')}>
      <Chips items={ids.slice(0, 14).map(x => [x, exName(ex(x))] as [string, string])} value={id} onChange={setPick} />
      <View style={{ backgroundColor: C.hero, borderRadius: 28, padding: 18, gap: 10 }}>
        <View style={{ height: 170 }}><ArtLive art={e.art} v={body ? Math.min(25, o.best?.reps ?? 5) : v ?? 0} bar={e.bar} label={v == null ? exName(e) : ltr(val(v))} /></View>
        <View><Tx v="b" c={INK} center>{t('best')}</Tx>{v == null ? <Tx v="h1" c={INK} center>–</Tx> : <CountUp key={id} from={0} to={v} step={body || e.hold ? 1 : 0.5} fmt={val} style={{ fontFamily: F.b, fontSize: 72, lineHeight: 86, color: INK, textAlign: 'center', writingDirection: 'ltr' }} />}</View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 }}>
          {!body && !e.hold && <F2 a={o.max ? kgText(e, Math.round(o.max.v)) : '–'} b={t('maxEst')} />}{!body && !e.hold && <F2 a={o.best?.reps == null ? '–' : `${repsText(o.best.reps, o.best.repsMax)}×`} b={t('repsWith')} />}
          <F2 a={lt ? A.setText(e, lt) : '–'} b={last && !last.start ? `${t('lastTime')}, ${dShort(last.date)}` : t('lastTime')} />{!body && !e.hold && <F2 a={sug.kg == null ? '–' : kgText(e, sug.kg)} b={t('nextStep')} />}
        </View>
      </View>
      {pts.length > 0 && <Plot key={id} pts={pts} fmt={val} />}
      <View style={{ backgroundColor: C.soft, borderRadius: 24, padding: 16, gap: 12 }}><Tx v="b">{t('allDoneSum')}</Tx><View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}><Half><Fact a={num(o.n)} b={t('workouts')} /></Half><Half><Fact a={num(o.sets)} b={t('sets')} /></Half>{!e.hold && <Half><Fact a={o.reps == null ? '–' : num(o.reps)} b={t('reps')} /></Half>}{!body && !e.hold && <Half><Fact a={o.kg == null ? '–' : K(o.kg)} b={t('moved')} /></Half>}</View></View>
      <Btn title={t('exDetails')} onPress={() => nav.push('exercise', { id })} />
    </Sec>
  );
}
const Half = ({ children }: { children: React.ReactNode }) => <View style={{ width: '50%', flexDirection: 'row' }}>{children}</View>;
function GoalRow({ id }: { id: string }) {
  const C = useC(), g = get('goal', id)!, e = ex(g.ex); if (!e) return null; const b = A.bestSet(g.ex), v = b ? (e.hold ? b.sec : e.art === 'body' ? b.repsMax ?? b.reps : b.kg) ?? 0 : 0, z = g.kg ?? g.reps ?? 1, f = (n: number) => (e.hold ? secText(n) : e.art === 'body' ? n + '×' : kgText(e, n));
  return <Tap label={exName(e)} scale={0.99} onPress={() => nav.push('exercise', { id: g.ex })} style={{ gap: 6 }}><Row style={{ justifyContent: 'space-between' }}><Tx v="b" style={{ flex: 1 }}>{exName(e)}</Tx><Tx v="b" style={{ writingDirection: 'ltr' }}>{f(v)} / {f(z)}</Tx></Row><Bar v={v / z} c={v >= z ? C.green : C.red} /></Tap>;
}
function Weeks() {
  const C = useC(), a = Array.from({ length: 8 }, (_, i) => addDays(monday(today()), -7 * (7 - i))), n = a.map(m => trainings().filter(w => w.date >= m && w.date < addDays(m, 7)).flatMap(w => setsOf(w.id)).filter(isWork).length), max = Math.max(1, ...n);
  return <View style={{ flexDirection: 'row', gap: 8, height: 150, alignItems: 'flex-end', direction: 'ltr' }}>{a.map((m, i) => <View key={m} style={{ flex: 1, alignItems: 'center', gap: 4 }}><Tx v="s">{n[i] || ''}</Tx><Grow h={Math.max(4, (n[i] / max) * 92)} c={i === 7 ? C.red : C.blue} i={i} /><Tx v="s" mut style={{ fontSize: 12 }}>{dShort(m)}</Tx></View>)}</View>;
}
const MCOL: Record<Move, string> = { push: '#cf1b2b', pull: '#1450c8', legs: '#f7b500', core: '#138a4b' };
const mvName = (m: Move) => (m === 'push' ? t('mvPush') : m === 'pull' ? t('mvPull') : m === 'legs' ? t('g_legs') : t('g_core'));
const say = (f: Finding) => (f.k === 'none' ? t('fNone', { x: f.g.map(g => t(('g_' + g) as Key)).join(', ') }) : f.k === 'low' ? t('fLow', { x: t(('g_' + f.g) as Key), n: num(f.n) }) : f.k === 'pull' ? t('fPull', { a: f.a, b: f.b }) : t('fPush', { a: f.a, b: f.b }));
type Look = '7' | '30' | 'rec';
/** Körperanalyse: Belastung, Erholung, Gleichgewicht. */
function Muscles() {
  const C = useC(), [look, setLook] = useState<Look>('7'), [sel, setSel] = useState<Muscle | null>(null), [back, setBack] = useState(false), now = Date.now(), rec = look === 'rec', tr = trainings();
  const setsFrom = (n: number) => tr.filter(w => w.date > addDays(today(), -n)).flatMap(w => setsOf(w.id)), days = look === '30' ? 30 : 7, sets = setsFrom(days), first = tr.at(-1)?.date, since = first ? diffDays(first, today()) + 1 : 1, weeks = look === '30' ? Math.max(7, Math.min(30, since)) / 7 : 1;
  const raw = setsPerMuscle(sets, ex), week = Object.fromEntries(Object.entries(raw).map(([m, n]) => [m, Math.round((n / weeks) * 10) / 10])) as typeof raw, loads = tr.filter(w => w.date >= addDays(today(), -5)).map(w => ({ at: Math.min(now, w.end ?? w.start ?? toDate(w.date).getTime() + 6 * 36e5), sets: setsPerMuscle(setsOf(w.id), ex) }));
  const mus = (Object.keys(GROUP) as Muscle[]).filter(m => m !== 'neck'), tired = Object.fromEntries(mus.map(m => [m, fatigue(loads, m, now)])) as Record<Muscle, number>, load = rec ? (Object.fromEntries(mus.map(m => [m, tired[m] < 0.1 ? 0 : tired[m] < 0.4 ? 3 : 12])) as typeof raw) : week;
  const tr28 = tr.filter(w => w.date > addDays(today(), -28)), set28 = setsFrom(28), seen = [...tr28.flatMap(w => w.focus ?? []), ...set28.filter(isWork).flatMap(s => ex(s.ex)?.sec ?? []).map(m => GROUP[m])], gaps = tr28.some(w => !setsOf(w.id).some(isWork)), s28 = spread(set28, ex), wk28 = Math.max(7, Math.min(28, since)) / 7, notes = findings(s28, wk28, seen, gaps).slice(0, 4), ups = usedEx().map(id => ({ id, g: A.gain(id, addDays(today(), -90)) })).filter(x => (x.g ?? 0) >= 1).sort((a, b) => b.g! - a.g!)[0];
  const flip = useSharedValue(0), fa = useAnimatedStyle(() => ({ transform: [{ perspective: 900 }, { rotateY: flip.value + 'deg' }] }));
  const turn = () => { buzz(); flip.value = withTiming(90, { duration: 140 }, () => {}); setTimeout(() => { setBack(b => !b); flip.value = -90; flip.value = withTiming(0, { duration: 180 }); }, 150); };
  const lastOf = (m: Muscle) => tr.find(w => setsOf(w.id).some(s => isWork(s) && ex(s.ex)?.main.includes(m)) || (!setsOf(w.id).length && (w.focus ?? []).includes(GROUP[m])))?.date;
  const key: [number, string][] = rec ? [[0, t('recOk')], [3, t('recSoon')], [12, t('recTired')]] : [[0, '0'], [1, '1–4'], [5, '5–9'], [10, '10+']], fit = (m: Muscle) => Math.round((1 - tired[m]) * 100);
  return (
    <>
      <Sec title={t('bodyScan')} right={<Btn size="s" title={back ? t('front') : t('backSide')} onPress={turn} />}>
        <Seg<Look> value={look} onChange={setLook} items={[['7', t('d7')], ['30', t('d30')], ['rec', t('recovery')]]} />
        <View style={{ alignItems: 'center' }}><Animated.View style={fa}><BodyMap back={back} load={load} sel={sel} onSel={m => { buzz(); setSel(m); }} soft={C.soft} line={C.dark ? '#f6f3ee' : INK} skin={C.dark ? '#3b3835' : '#ffffff'} /></Animated.View></View>
        <Row style={{ justifyContent: 'center', flexWrap: 'wrap' }}>{key.map(([n, s]) => <Row key={s} style={{ gap: 5 }}><View style={{ width: 16, height: 16, borderRadius: 4, borderWidth: 1.5, borderColor: C.ink, backgroundColor: heat(n, C.soft) }} /><Tx v="s">{s}</Tx></Row>)}{!rec && <Tx v="s" mut>{t(look === '30' ? 'setsWeek' : 'sets')}</Tx>}</Row>
        <Tx v="s" mut center>{rec ? t('recText') : t('tapMuscle')}</Tx>
      </Sec>
      <Sec title={t('noticed')}>{s28.n < 12 ? <Tx mut>{t('noticedFew')}</Tx> : <View style={{ backgroundColor: C.hero, borderRadius: 24, padding: 18, gap: 10 }}>{ups && <Tx v="b" c={INK}>{t('fUp', { x: exName(ex(ups.id)), n: num(Math.round(ups.g!)) })}</Tx>}{notes.map((f, i) => <Tx key={i} c={INK}>{say(f)}</Tx>)}{!notes.length && !gaps && <Tx c={INK}>{t('fGood')}</Tx>}{gaps && <Tx v="s" c={INK}>{t('fGaps')}</Tx>}</View>}</Sec>
      {s28.n > 0 && <Sec title={t('balance')}><Tx v="s" mut>{t('balanceText')}</Tx>{MOVES.map(m => <View key={m} style={{ gap: 4 }}><Row style={{ justifyContent: 'space-between' }}><Tx v="b">{mvName(m)}</Tx><Tx v="b">{t('nSets', { n: s28.moves[m] })} · {Math.round((s28.moves[m] / s28.n) * 100)} %</Tx></Row><Bar v={s28.moves[m] / s28.n} c={MCOL[m]} /></View>)}</Sec>}
      <Sec title={rec ? t('recovery') : t('perMuscle')}>{[...mus].sort((a, b) => (rec ? tired[b] - tired[a] : (load[b] ?? 0) - (load[a] ?? 0))).map(m => <Tap key={m} label={t(('m_' + m) as Key)} scale={0.99} onPress={() => setSel(m)} style={{ gap: 4, minHeight: 48 }}><Row style={{ justifyContent: 'space-between' }}><Tx v="b">{t(('m_' + m) as Key)}</Tx><Tx v="b">{rec ? `${fit(m)} %` : num(week[m] ?? 0)}</Tx></Row><Bar v={rec ? fit(m) / 100 : (week[m] ?? 0) / 16} c={rec ? (tired[m] < 0.1 ? C.green : tired[m] < 0.4 ? '#f7b500' : C.red) : heat(week[m] ?? 0, C.line)} /></Tap>)}</Sec>
      <Sheet open={!!sel} onClose={() => setSel(null)} title={sel ? t(('m_' + sel) as Key) : ''}><SheetBody>{sel && <><Row><Fact a={num(setsPerMuscle(setsFrom(7), ex)[sel] ?? 0)} b={t('sets7')} /><Fact a={lastOf(sel) ? ago(diffDays(lastOf(sel)!, today())) : '–'} b={t('lastTrained')} /></Row><Fact a={`${fit(sel)} %`} b={t('recEst')} />
        {[...new Set(sets.filter(s => isWork(s) && [...(ex(s.ex)?.main ?? []), ...(ex(s.ex)?.sec ?? [])].includes(sel)).map(s => s.ex))].map(id => <Btn key={id} kind="soft" title={exName(ex(id))} onPress={() => { setSel(null); nav.push('exercise', { id }); }} />)}
        <Btn kind="ink" title={t('findEx')} onPress={() => { const m = sel; setSel(null); nav.push('catalog', { muscle: m }); }} /></>}</SheetBody></Sheet>
    </>
  );
}
function Calendar({ onDay, sel }: { onDay: (d: string) => void; sel?: string }) {
  const C = useC(), [m, setM] = useState(today().slice(0, 7) + '-01'), on = new Set(trainings().map(w => w.date)), off = all('pause'), first = monday(m), days = Array.from({ length: 42 }, (_, i) => addDays(first, i)).filter((d, i, a) => a[i - (i % 7)].slice(0, 7) <= m.slice(0, 7)), go = (n: number) => { const d = toDate(m); d.setMonth(d.getMonth() + n); setM(iso(d)); };
  return (
    <View style={{ gap: 6 }}>
      <Row style={{ justifyContent: 'space-between' }}><IconBtn label={t('back')} icon={<I.Back color={C.ink} />} onPress={() => go(-1)} /><Tx v="h3">{dMonth(m)}</Tx><IconBtn label={t('next')} icon={<I.Go color={C.ink} />} onPress={() => go(1)} /></Row>
      <View style={{ flexDirection: 'row' }}>{days.slice(0, 7).map(d => <Tx key={d} v="s" mut center style={{ flex: 1 }}>{dDay(d)}</Tx>)}</View>
      <Animated.View key={m} entering={FadeIn.duration(180)} style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{days.map(d => { const tr = on.has(d), inM = d.slice(0, 7) === m.slice(0, 7), pz = off.some(p => p.from <= d && p.to >= d); return <View key={d} style={{ width: '14.285%', alignItems: 'center', paddingVertical: 2 }}><Tap label={`${dLong(d)}${tr ? ', ' + t('workout') : ''}`} disabled={!inM} onPress={() => { buzz(); onDay(d); }} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', opacity: inM ? 1 : 0.3, backgroundColor: tr ? C.hero : pz ? C.soft : undefined, borderWidth: sel === d || d === today() ? 2.5 : 0, borderColor: sel === d ? C.red : C.ink }}><Tx v="b" c={tr ? INK : C.ink}>{Number(d.slice(8))}</Tx></Tap></View>; })}</Animated.View>
    </View>
  );
}
const wTitle = (w: Workout) => w.day ?? (focusOf(w).map(g => t(('g_' + g) as Key)).slice(0, 3).join(', ') || t('freeWorkout'));
function History() {
  const C = useC(), [d, setD] = useState<string>(), [n, setN] = useState(15), l = workouts().filter(w => w.kind !== 'start' && (!d || w.date === d));
  return (
    <>
      <Sec title={t('calendar')}><Calendar onDay={x => setD(x === d ? undefined : x)} sel={d} /></Sec>
      <Sec title={d ? dLong(d) : t('workouts')} right={d ? <Btn size="s" title={t('showAll')} onPress={() => setD(undefined)} /> : <Btn size="s" icon={<I.Plus color={C.ink} size={18} />} title={t('add')} onPress={() => nav.push('talk')} />}>
        {!l.length && <Tx mut>{t('nothingHere')}</Tx>}
        {l.slice(0, n).map((w, i) => { const s = setsOf(w.id); return <In key={w.id} i={i}><Tap label={wTitle(w)} scale={0.985} onPress={() => nav.push('summary', { id: w.id })} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line }}><View style={{ flex: 1 }}><Tx v="b">{wTitle(w)}</Tx><Tx v="s" mut>{dLong(w.date)}{w.end && w.start ? ` · ${Math.round((w.end - w.start) / 6e4)} min` : ''}</Tx></View><Tx v="b">{s.length ? t('nSets', { n: s.filter(isWork).length }) : ''}</Tx><I.Go color={C.mut} size={20} /></Tap></In>; })}
        {l.length > n && <Btn title={t('showAll')} onPress={() => setN(9999)} />}
      </Sec>
    </>
  );
}
type MK = 'fat' | 'waist' | 'arm' | 'chest' | 'leg' | 'neck' | 'hip';
const MEAS: [MK, Key, string][] = [['waist', 'waist', 'cm'], ['neck', 'm_neck', 'cm'], ['hip', 'hip', 'cm'], ['chest', 'chestM', 'cm'], ['arm', 'arm', 'cm'], ['leg', 'leg', 'cm'], ['fat', 'fat', '%']];
function Me() {
  const C = useC(), rows = all('body').sort((a, b) => (a.date < b.date ? -1 : 1)), [open, setOpen] = useState(false), [k, setK] = useState<'kg' | MK>('kg'), pts = rows.filter(r => r[k] != null).map(r => ({ d: r.date, v: r[k] as number })), unit = k === 'kg' ? 'kg' : MEAS.find(m => m[0] === k)![2];
  return (
    <>
      <Sec title={t('bodyData')} right={<Btn size="s" kind="ink" title={t('add')} onPress={() => setOpen(true)} />}>
        <Tx v="s" mut>{t('onlyYou')}</Tx><Chips items={[['kg', t('weight')], ...MEAS.map(m => [m[0], t(m[1])] as [typeof k, string])]} value={k} onChange={setK} />
        {pts.length ? <Plot pts={pts} fmt={n => num(n) + ' ' + unit} /> : <Tx mut>{t('nothingHere')}</Tx>}
        {rows.slice().reverse().slice(0, 5).map(r => <Row key={r.id} style={{ borderBottomWidth: 1, borderColor: C.line }}><Tx v="s" mut style={{ width: 70 }}>{dShort(r.date)}</Tx><Tx v="b" style={{ flex: 1 }}>{[r.kg && num(r.kg) + ' kg', ...MEAS.map(m => r[m[0]] && `${t(m[1])} ${num(r[m[0]]!)} ${m[2]}`)].filter(Boolean).join(' · ')}</Tx><IconBtn label={t('remove')} icon={<I.Trash color={C.mut} size={18} />} onPress={() => { remove('body', r.id); toast(t('deleted'), [t('undo'), () => put('body', r)]); }} /></Row>)}
      </Sec>
      <BodyCalc rows={rows} onAdd={() => setOpen(true)} />
      <Photos />
      <BodySheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
/** Körperfett und Magermasse. Gemessen geht vor geschätzt, fehlende Maße werden nicht geraten. */
function BodyCalc({ rows, onAdd }: { rows: BodyRow[]; onAdd: () => void }) {
  const C = useC(), s = cfg(), [h, setH] = useState(s.height ? String(s.height) : ''), at = (k: 'kg' | MK) => [...rows].reverse().find(r => r[k] != null)?.[k], kg = at('kg'), own = at('fat'), est = s.form ? bodyFat(s.form, { height: s.height, waist: at('waist'), neck: at('neck'), hip: at('hip') }) : null, fat = own ?? est;
  const trend = perWeek(rows.filter(r => r.kg && r.date >= addDays(today(), -42)).map(r => ({ t: toDate(r.date).getTime(), v: r.kg! }))), need = [!at('waist') && t('waist'), !at('neck') && t('m_neck'), s.form === 'w' && !at('hip') && t('hip')].filter(Boolean).join(', ');
  return (
    <Sec title={t('bodyCalc')}>
      <View style={{ backgroundColor: C.hero, borderRadius: 24, padding: 18, gap: 14 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 14 }}>{([[fat == null ? '–' : `${num(fat)} %`, `${t('fat')} (${own != null ? t('measured') : t('estS')})`], [fat == null || kg == null ? '–' : `${num(lean(kg, fat))} kg`, `${t('leanMass')} (${t('estS')})`], [kg == null ? '–' : `${num(kg)} kg`, t('weight')], [trend == null ? '–' : `${trend > 0 ? '+' : ''}${num(trend, 2)} kg`, t('perWeek')]] as const).map(([a, b]) => <View key={b} style={{ width: '50%', paddingRight: 8 }}><Tx v="h2" c={INK} style={{ writingDirection: 'ltr' }}>{a}</Tx><Tx v="s" c={INK}>{b}</Tx></View>)}</View></View>
      <Tx v="s" mut>{t('bodyCalcText')}</Tx>
      <Seg value={s.form || '-'} onChange={x => setCfg({ form: x as 'm' | 'w' })} items={[['m', t('formM')], ['w', t('formW')]]} />
      <Field label={`${t('tall')} (cm)`} keyboardType="decimal-pad" value={h} onChangeText={x => { setH(x); const n = parseNum(x); setCfg({ height: n && n >= 120 && n <= 230 ? n : 0 }); }} />
      {!!need && <Btn kind="ink" title={`${t('add')}: ${need}`} onPress={onAdd} />}
    </Sec>
  );
}
function BodySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [v, setV] = useState<Record<string, string>>({}), save = () => { const o: Record<string, number> = {}; for (const [k, s] of Object.entries(v)) { const n = parseNum(s); if (n && n > 0 && n < 400) o[k] = n; } if (Object.keys(o).length) { const old = all('body').find(r => r.date === today()); put('body', { ...(old ?? { id: uuid(), date: today() }), ...o }); toast(t('saved')); } setV({}); onClose(); };
  return <Sheet open={open} onClose={onClose} title={t('bodyData')}><SheetBody><Field label={t('weight') + ' (kg)'} keyboardType="decimal-pad" value={v.kg ?? ''} onChangeText={x => setV({ ...v, kg: x })} />{MEAS.map(m => <Field key={m[0]} label={`${t(m[1])} (${m[2]})`} keyboardType="decimal-pad" value={v[m[0]] ?? ''} onChangeText={x => setV({ ...v, [m[0]]: x })} />)}<Btn kind="go" title={t('save')} onPress={save} /></SheetBody></Sheet>;
}
function Photos() {
  const C = useC(), p = all('photo').sort((a, b) => (a.date < b.date ? -1 : 1)), [a, setA] = useState<string>(), [b, setB] = useState<string>(), A1 = p.find(x => x.id === a) ?? p[0], B1 = p.find(x => x.id === b) ?? p[p.length - 1], [w, setW] = useState(0), x = useSharedValue(0.5);
  const pan = useMemo(() => PanResponder.create({ onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false, onPanResponderMove: e => { x.value = Math.max(0, Math.min(1, e.nativeEvent.locationX / Math.max(1, w))); } }), [w]);
  const clip = useAnimatedStyle(() => ({ width: x.value * w })), knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * w - 2 }] }));
  const add = async (cam: boolean) => {
    try { if (cam) { const q = await ImagePicker.requestCameraPermissionsAsync(); if (!q.granted) return toast(t('noPermission')); }
      const r = await (cam ? ImagePicker.launchCameraAsync({ quality: 0.8 }) : ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 })); if (r.canceled) return;
      const dir = new Directory(Paths.document, 'photos'); if (!dir.exists) dir.create({ intermediates: true }); const id = uuid(), f = new File(dir, id + '.jpg'); await new File(r.assets[0].uri).copy(f); put('photo', { id, date: today(), uri: f.uri }); } catch { toast(t('error')); }
  };
  return (
    <Sec title={t('photos')}><Tx v="s" mut>{t('photosText')}</Tx>
      {p.length > 1 && A1 && B1 && <><View {...pan.panHandlers} onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height: 420, borderRadius: 24, overflow: 'hidden', backgroundColor: C.soft, direction: 'ltr' }}><View pointerEvents="none" style={{ flex: 1 }}><Image source={{ uri: B1.uri }} style={{ width: w, height: 420 }} resizeMode="cover" /><Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' }, clip]}><Image source={{ uri: A1.uri }} style={{ width: w, height: 420 }} resizeMode="cover" /></Animated.View><Animated.View style={[{ position: 'absolute', top: 0, bottom: 0, width: 4, backgroundColor: '#ffd21f' }, knob]} /></View></View><Row style={{ justifyContent: 'space-between' }}><Tx v="b">{dShort(A1.date)}</Tx><Tx v="b">{dShort(B1.date)}</Tx></Row></>}
      {p.length > 0 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{p.map(q => <Tap key={q.id} label={dFull(q.date)} onPress={() => { if (!a || q.date < (B1?.date ?? '')) setA(q.id); else setB(q.id); }} onLongPress={async () => { if (await ask({ title: t('deletePhoto'), yes: t('remove'), danger: true })) { try { new File(q.uri).delete(); } catch {} remove('photo', q.id); } }}><Image source={{ uri: q.uri }} style={{ width: 84, height: 112, borderRadius: 14, borderWidth: q.id === A1?.id || q.id === B1?.id ? 3 : 0, borderColor: C.red }} /></Tap>)}</ScrollView>}
      <Row><Btn style={{ flex: 1 }} title={t('camera')} onPress={() => add(true)} /><Btn style={{ flex: 1 }} title={t('gallery')} onPress={() => add(false)} /></Row>
    </Sec>
  );
}

export function ExerciseScreen({ id }: { id: string }) {
  useStore(); const C = useC(), ins = useSafeAreaInsets(), e = ex(id)!, ss = sessionsOf(id), body = e.art === 'body', [mode, setMode] = useState<'best' | 'max' | 'vol'>('best'), [edit, setEdit] = useState<string>(), [gOpen, setG] = useState(false), goal = all('goal').find(g => g.ex === id), fav = cfg().favs.includes(id);
  const b = A.bestSet(id), sug = A.suggest(id, e.lo, e.hi), bm = ss.map(s => A.maxOf(id, s.sets, s.date)).filter(Boolean).sort((x, y) => y!.v - x!.v)[0];
  const vf = (n: number) => (e.hold ? secText(n) : body ? n + '×' : kgText(e, n)), pts = ss.flatMap(s => { const w = s.sets.filter(isWork), top = topSet(e, w); const v = mode === 'vol' ? w.reduce((a, q) => a + (q.kg ?? 0) * (q.reps ?? 0), 0) || null : mode === 'max' && !body ? A.maxOf(id, w, s.date)?.v ?? null : top ? (e.hold ? top.sec ?? null : body ? top.repsMax ?? top.reps : top.kg) : null; return v == null ? [] : [{ d: s.date, v }]; });
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: ins.bottom + 30 }}>
      <Head title={exName(e)} bg={C.hero} fg={INK} right={<IconBtn label={t('favorite')} icon={<I.Star color={INK} fill={fav ? INK : 'none'} size={25} />} onPress={() => setCfg({ favs: fav ? cfg().favs.filter(x => x !== id) : [...cfg().favs, id] })} />}>
        <View style={{ height: 190 }}><ArtLive art={e.art} v={body ? Math.min(25, b?.reps ?? 5) : b?.kg ?? sug.kg ?? 0} bar={e.bar} label={b ? ltr(A.setText(e, b)) : exName(e)} /></View>
        <Tx v="s" c={INK} center>{t('best')}</Tx><Tx v="h1" c={INK} center style={{ writingDirection: 'ltr' }}>{b ? A.setText(e, b) : '–'}</Tx>
      </Head>
      <Sec title={t('nextStep')}><Row style={{ flexWrap: 'wrap' }}>{!body && <Fact a={sug.kg == null ? '–' : kgText(e, sug.kg)} b={sug.why === 'start' ? t('noStart') : sug.why === 'up' ? t('whyUpS') : sug.why === 'down' ? t('whyDown') : sug.why === 'break' ? t('whyBreak') : t('whySame')} />}{!body && <Fact a={bm ? kgText(e, Math.round(bm.v)) : '–'} b={bm && rough(bm.s.reps) ? t('maxRough') : t('maxEst')} />}<Fact a={`${e.lo ?? '–'}–${e.hi ?? '–'}${e.hold ? ' s' : ''}`} b={t('goalReps')} /></Row>{A.isStalled(id) && <Tx c={C.red}>{t('stallTip')}</Tx>}</Sec>
      {ss.length > 0 && <Sec title={t('history')}>{!e.hold && <Seg value={mode} onChange={setMode} items={body ? [['best', t('best')]] : [['best', t('weight')], ['max', t('estimated')], ['vol', t('volumeKg')]]} />}{pts.length ? <Plot pts={pts} fmt={mode === 'vol' ? n => num(Math.round(n)) + ' kg' : mode === 'max' && !body ? n => kgText(e, Math.round(n)) : vf} goal={mode === 'best' ? goal?.kg ?? goal?.reps : undefined} /> : <Tx mut>{t('nothingHere')}</Tx>}</Sec>}
      <Sec title={t('goal')} right={<Btn size="s" title={goal ? t('edit') : t('setGoal')} onPress={() => setG(true)} />}>{goal ? <GoalRow id={goal.id} /> : <Tx mut>{t('goalText')}</Tx>}</Sec>
      <Sec title={t('muscles')}><Row style={{ justifyContent: 'center', gap: 24 }}>{[false, true].map(k => <BodyMap key={String(k)} back={k} height={230} load={Object.fromEntries([...e.sec.map(m => [m, 1]), ...e.main.map(m => [m, 12])])} soft={C.soft} line={C.dark ? '#f6f3ee' : INK} skin={C.dark ? '#3b3835' : '#fff'} />)}</Row><Tx center>{e.main.map(m => t(('m_' + m) as Key)).join(', ')}{e.sec.length ? ` · ${t('also')} ${e.sec.map(m => t(('m_' + m) as Key)).join(', ')}` : ''}</Tx></Sec>
      {ss.length > 0 && <Sec title={t('allSets')}>{[...ss].reverse().slice(0, 40).map((s, i) => { const w = (s as Session & { id: string }).id; return <Tap key={w} label={dLong(s.date)} scale={0.99} onPress={() => setEdit(w)} style={{ flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.line, alignItems: 'center' }}><Tx v="s" mut style={{ width: 62 }}>{s.start ? t('startVal') : dShort(s.date)}</Tx><Tx v="b" style={{ flex: 1, writingDirection: 'ltr' }}>{s.sets.map(q => (q.type === 'w' ? `(${A.setText(e, q)})` : A.setText(e, q))).join('  ')}</Tx><I.Edit color={C.mut} size={16} /></Tap>; })}</Sec>}
      {e.own && <View style={{ padding: 18 }}><Btn kind="danger" title={t('deleteEx')} onPress={async () => { if (await ask({ title: t('deleteEx'), text: t('deleteExText'), yes: t('remove'), danger: true })) { remove('exercise', id); nav.pop(); } }} /></View>}
      {!!edit && <EditSets open={!!edit} onClose={() => setEdit(undefined)} w={edit} exId={id} />}
      <GoalSheet open={gOpen} onClose={() => setG(false)} e={e} old={goal?.kg ?? goal?.reps} gid={goal?.id} />
    </ScrollView>
  );
}
function GoalSheet({ open, onClose, e, old, gid }: { open: boolean; onClose: () => void; e: Exercise; old?: number; gid?: string }) {
  const [v, setV] = useState(''), body = e.art === 'body';
  return <Sheet open={open} onClose={onClose} title={t('goal')}><SheetBody><Field autoFocus label={e.hold ? t('seconds') : body ? t('reps') : 'kg'} keyboardType="decimal-pad" value={v} placeholder={old ? num(old) : ''} onChangeText={setV} /><Btn kind="go" title={t('save')} onPress={() => { const n = parseNum(v); if (n && n > 0) put('goal', { id: gid ?? uuid(), ex: e.id, ...(body ? { reps: n } : { kg: n }) }); setV(''); onClose(); }} />{gid && <Btn kind="text" title={t('remove')} onPress={() => { remove('goal', gid); onClose(); }} />}</SheetBody></Sheet>;
}
export function TableScreen() {
  useStore(); const C = useC(), ins = useSafeAreaInsets(), [e, setE] = useState<string>(''), [span, setSpan] = useState(30), from = span ? addDays(today(), -span) : '0', [n, setN] = useState(60);
  const rows = workouts().filter(w => w.date >= from).flatMap(w => setsOf(w.id).filter(s => !e || s.ex === e).map(s => ({ w, s })));
  const exp = () => shareText('gymro.csv', csv([[t('date'), t('exercise'), t('setS'), t('type'), 'kg', t('reps'), t('repsTo'), t('seconds'), t('tRest'), t('note')], ...rows.map(({ w, s }) => [w.date, exName(ex(s.ex)), s.nr, s.type === 'w' ? t('warmup') : s.type === 'd' ? t('drop') : '', s.kg == null ? '' : num(s.kg), s.reps, s.repsMax, s.sec, s.rest, s.note])]), 'text/csv');
  return (
    <View style={{ flex: 1 }}><Head title={t('table')} right={<Btn size="s" title="CSV" onPress={exp} />} />
      <View style={{ paddingHorizontal: 18, gap: 8, paddingBottom: 10 }}><Chips items={[[7, t('d7')], [30, t('d30')], [90, t('d90')], [0, t('allTime')]]} value={span} onChange={setSpan} /><Chips items={[['', t('allEx')], ...usedEx().map(id => [id, exName(ex(id))] as [string, string])]} value={e} onChange={setE} /></View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: ins.bottom + 20 }}>{!rows.length && <Tx mut>{t('nothingHere')}</Tx>}{rows.slice(0, n).map(({ w, s }) => { const x = ex(s.ex)!; return <Tap key={s.id} label={exName(x)} scale={0.99} onPress={() => nav.push('summary', { id: w.id })} style={{ flexDirection: 'row', gap: 10, borderBottomWidth: 1, borderColor: C.line, paddingVertical: 9, alignItems: 'center' }}><Tx v="s" mut style={{ width: 52 }}>{dShort(w.date)}</Tx><Tx v="s" style={{ flex: 1 }}>{exName(x)}</Tx><Tx v="b" mut={s.type === 'w'} style={{ writingDirection: 'ltr' }}>{A.setText(x, s)}</Tx></Tap>; })}{rows.length > n && <Btn title={t('showAll')} onPress={() => setN(n + 200)} style={{ marginTop: 12 }} />}</ScrollView></View>
  );
}
/** Scheibenwand: jedes Training hängt eine Scheibe auf. */
export function WallScreen() {
  useStore(); const C = useC(), ins = useSafeAreaInsets(), l = [...trainings()].reverse(), COL: Record<string, string> = { back: '#1450c8', chest: '#cf1b2b', shoulders: '#f7b500', biceps: '#138a4b', triceps: '#ffffff', core: '#9a9a9a', legs: '#161412' }, want = Math.max(cfg().goal * 12, l.length);
  return <View style={{ flex: 1, backgroundColor: C.hero }}><Head title={t('wall')} bg={C.hero} fg={INK} /><ScrollView contentContainerStyle={{ padding: 14, paddingBottom: ins.bottom + 20 }}><Tx c={INK}>{t('wallText', { a: l.length, b: want })}</Tx><View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12 }}>{Array.from({ length: want }, (_, i) => { const w = l[i], g = w && focusOf(w)[0]; return <View key={i} style={{ width: '20%', aspectRatio: 1, padding: 3 }}>{w ? <In i={i % 10} style={{ flex: 1 }}><Svg viewBox="-34 -34 70 72" width="100%" height="100%"><Disc x={0} y={0} r={31} color={COL[g ?? 'core']} label={dShort(w.date)} /></Svg></In> : <Svg viewBox="-34 -34 70 72"><Circle r={30} fill="none" stroke={INK} strokeWidth={2} strokeDasharray="5 6" opacity={0.5} /></Svg>}</View>; })}</View></ScrollView></View>;
}
export function YearScreen() {
  useStore(); const ins = useSafeAreaInsets(), y = today().slice(0, 4), l = trainings().filter(w => w.date.startsWith(y)), sets = l.flatMap(w => setsOf(w.id).filter(isWork)), tons = sets.reduce((a, s) => a + (s.kg ?? 0) * (s.reps ?? 0), 0) / 1000, reps = sets.reduce((a, s) => a + (s.reps ?? 0), 0);
  const bm = new Map<string, number>(); for (const w of l) bm.set(w.date.slice(0, 7), (bm.get(w.date.slice(0, 7)) ?? 0) + 1); const top = [...bm].sort((a, b) => b[1] - a[1])[0], be = new Map<string, number>(); for (const s of sets) be.set(s.ex, (be.get(s.ex) ?? 0) + 1); const fav = [...be].sort((a, b) => b[1] - a[1])[0], recs = l.reduce((a, w) => a + A.recsOf(w).length, 0);
  const facts: [string, string][] = [[String(l.length), t('workouts')], [num(tons, 1) + ' t', t('moved')], [String(reps), t('reps')], [String(recs), t('records')], ...(top ? [[dMonth(top[0] + '-01'), t('topMonth')] as [string, string]] : []), ...(fav ? [[exName(ex(fav[0])), t('favEx')] as [string, string]] : [])];
  return <View style={{ flex: 1, backgroundColor: '#cf1b2b' }}><Head title={t('yearBack')} bg="#cf1b2b" fg="#fff" /><ScrollView contentContainerStyle={{ padding: 24, paddingBottom: ins.bottom + 24, gap: 26 }}><Tx v="h1" c="#ffd21f" style={{ fontSize: 110, lineHeight: 132 }}>{y}</Tx>{facts.map(([a, b], i) => <In key={b} i={i * 2}><Tx v="h1" c="#fff">{a}</Tx><Tx v="b" c="#fff">{b}</Tx></In>)}<Tx v="s" c="#fff">{t('yearNote')}</Tx></ScrollView></View>;
}
void repsText;
