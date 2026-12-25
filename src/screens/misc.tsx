import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Linking as RNLinking, PermissionsAndroid, Platform, ScrollView, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import { captureRef } from 'react-native-view-shot';
import Constants from 'expo-constants';
import { reloadAppAsync } from 'expo';
import N from '../../modules/gymro-native';
import * as A from '../actions';
import { dropKey } from '../ai';
import * as K from '../cloud';
import { clock, diffDays, isWork, phaseAt, plates, setsPerMuscle, workSeconds } from '../core/logic';
import { weekReport } from '../core/report';
import type { Workout } from '../core/types';
import { applyRtl } from '../rtl';
import { ago, dFull, dLong, exName, kgText, lang, LANGS, ltr, num, phoneLang, repsText, secText, t, type Key } from '../i18n';
import { activePlan, all, cfg, ex, exercises, exportJson, focusOf, get, getLive, importJson, put, remove, saveDay, setCfg, setsOf, today, usedEx, useStore, uuid, wipeAll, type ImportResult, type Vis } from '../store';
import { shareImage, shareMsg, shareText } from '../share';
import { startInterval, stopTimer, useTimer } from '../timer';
import { RecordArt } from '../ui/art';
import { Avatar, BodyMap } from '../ui/figures';
import * as I from '../ui/icons';
import { ask, Btn, buzz, Chips, Field, IconBtn, In, Row, Sec, Seg, Sheet, SheetBody, Stepper, Tap, toast, Toggle, Tx } from '../ui/kit';
import { nav } from '../ui/nav';
import { INK, STAGE, useC } from '../ui/theme';
import { Login, ProfileBadges } from './crew';
import { EditSets, Rest } from './live';
import { Head } from './progress';

/* Zusammenfassung und altes Training */
export function Summary({ id, fresh }: { id: string; fresh?: boolean }) {
  useStore(); const C = useC(), ins = useSafeAreaInsets(), w = get('workout', id), [edit, setEdit] = useState<string>(), [card, setCard] = useState<string>(), [note, setNote] = useState(w?.note ?? ''); if (!w || w.del) return null;
  const sets = setsOf(id), recs = A.recsOf(w), exs = [...new Set(sets.map(s => s.ex))], load = setsPerMuscle(sets, ex), bg = fresh ? C.hero : C.bg, fg = fresh ? INK : C.ink, r = A.avgRest(w), tons = sets.filter(isWork).reduce((a, s) => a + (s.kg ?? 0) * (s.reps ?? 0), 0);
  const facts: [string, string][] = [[w.end && w.start ? Math.round((w.end - w.start) / 6e4) + ' min' : '–', t('duration')], [String(sets.filter(isWork).length), t('sets')], [String(recs.length), t('records')], [r ? clock(r * 1000) : '–', t('avgRest')]];
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: ins.bottom + 24 }}>
      <Head title={fresh ? t('wellDone') : dLong(w.date)} bg={bg} fg={fg} right={<IconBtn label={t('remove')} icon={<I.Trash color={fg} size={22} />} onPress={async () => { if (await ask({ title: t('deleteWorkout'), text: t('deleteWorkoutText'), yes: t('remove'), danger: true })) { for (const s of sets) remove('set', s.id); remove('workout', id); nav.pop(); toast(t('deleted'), [t('undo'), () => { put('workout', w); put('set', ...sets); }]); } }} />}>
        <Tx v="h1" c={fg}>{w.day ?? t('freeWorkout')}</Tx><View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 12, rowGap: 12 }}>{facts.map(([a, b], i) => <In key={b} i={i} style={{ width: '50%' }}><Tx v="h2" c={fg}>{a}</Tx><Tx v="s" c={fg}>{b}</Tx></In>)}</View>
      </Head>
      {recs.length > 0 && <Sec title={t('records')}>{sets.filter(s => recs.includes(s.id)).map((s, i) => <In key={s.id} i={i + 3}><Tap label={exName(ex(s.ex))} onPress={() => setCard(s.id)} style={{ backgroundColor: '#cf1b2b', borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ flex: 1 }}><Tx v="b" c="#fff">{exName(ex(s.ex))}</Tx><Tx v="h2" c="#fff" style={{ writingDirection: 'ltr' }}>{A.setText(ex(s.ex)!, s)}</Tx></View><I.Share color="#fff" /></Tap></In>)}</Sec>}
      {sets.length > 0 && <Sec title={t('muscles')}><Row style={{ justifyContent: 'center', gap: 24 }}>{[false, true].map(k => <BodyMap key={String(k)} back={k} height={220} load={Object.fromEntries(Object.entries(load).map(([m, n]) => [m, (n ?? 0) * 2]))} soft={C.soft} line={C.dark ? '#f6f3ee' : INK} skin={C.dark ? '#3b3835' : '#fff'} />)}</Row></Sec>}
      <Sec title={t('sets')} right={<Btn size="s" title={t('add')} onPress={() => nav.push('talk', { to: id })} />}>{!exs.length && <Tx mut>{focusOf(w).length ? t('onlyFocus', { l: focusOf(w).map(g => t(('g_' + g) as Key)).join(', ') }) : t('nothingHere')}</Tx>}{exs.map(e => <Tap key={e} label={exName(ex(e))} scale={0.99} onPress={() => setEdit(e)} style={{ borderBottomWidth: 1, borderColor: C.line, paddingVertical: 8 }}><Row><Tx v="b" style={{ flex: 1 }}>{exName(ex(e))}</Tx><I.Edit color={C.mut} size={16} /></Row><Tx mut style={{ writingDirection: 'ltr' }}>{sets.filter(s => s.ex === e).map(s => (s.type === 'w' ? `(${A.setText(ex(e)!, s)})` : A.setText(ex(e)!, s))).join('   ')}</Tx></Tap>)}{tons > 0 && <Tx v="s" mut>{t('volumeKg')}: {num(Math.round(tons))} kg</Tx>}</Sec>
      <Sec title={t('note')}><Field multiline value={note} maxLength={500} onChangeText={setNote} onEndEditing={() => put('workout', { ...get('workout', id)!, note: note.trim() || undefined })} onBlur={() => put('workout', { ...get('workout', id)!, note: note.trim() || undefined })} placeholder={t('noteHint')} /></Sec>
      <View style={{ padding: 18 }}><Btn kind={fresh ? 'go' : 'ink'} size="l" title={t('done')} onPress={() => { if (note !== (w.note ?? '')) put('workout', { ...w, note: note.trim() || undefined }); if (fresh) { nav.home(); K.saveProfile().catch(() => {}); } else nav.pop(); }} /></View>
      {!!edit && <EditSets open onClose={() => setEdit(undefined)} w={id} exId={edit} />}{!!card && <RecordCard w={w} set={card} onClose={() => setCard(undefined)} />}
    </ScrollView>
  );
}
/** Hochformat 9:16 zum Teilen. */
function RecordCard({ w, set, onClose }: { w: Workout; set: string; onClose: () => void }) {
  const ref = useRef<any>(null), s = setsOf(w.id).find(x => x.id === set)!, e = ex(s.ex)!, load = s.kg ? plates(e.art === 'bar' ? Math.max(0, (s.kg - (e.bar ?? 20)) / 2) : s.kg) : [], C = useC();
  return <Sheet open onClose={onClose} title={t('recordCard')}><SheetBody><View style={{ alignItems: 'center' }}><View ref={ref} collapsable={false} style={{ width: 252, height: 448, backgroundColor: '#ffd21f', padding: 18, justifyContent: 'space-between', overflow: 'hidden' }}><Tx v="h2" c={INK} allowFontScaling={false}>{t('newRecord')}</Tx><RecordArt weight={load.length ? load : [[0, '#cf1b2b', 80]]} w={216} /><View><Tx v="h1" c={INK} allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ writingDirection: 'ltr', fontSize: 50, lineHeight: 60 }}>{A.setText(e, s)}</Tx><Tx v="b" c={INK} allowFontScaling={false}>{exName(e)}</Tx><Tx v="s" c={INK} allowFontScaling={false}>{cfg().name ? cfg().name + ' · ' : ''}{dFull(w.date)} · Gymro</Tx></View></View></View><Btn kind="go" icon={<I.Share color={C.onRed} />} title={t('share')} onPress={async () => { try { await shareImage(await captureRef(ref, { format: 'png', width: 1080, height: 1920 })); } catch { toast(t('error')); } }} /></SheetBody></Sheet>;
}

/* Deine Woche */
export function CoachScreen() {
  useStore(); const C = useC(), ins = useSafeAreaInsets(), [h, setH] = useState<Awaited<ReturnType<NonNullable<typeof N>['healthRead']>>>(), rep = weekReport();
  useEffect(() => { if (cfg().health) N?.healthRead().then(setH).catch(() => {}); }, []);
  return <View style={{ flex: 1 }}><Head title={t('weekReport')} /><ScrollView contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: ins.bottom + 24 }}>
    <View style={{ backgroundColor: C.hero, borderRadius: 28, padding: 20, gap: 10 }}>{rep.map((s, i) => <In key={s} i={i}><Row style={{ alignItems: 'flex-start' }}><View style={{ width: 6, height: 20, borderRadius: 3, backgroundColor: INK, transform: [{ rotate: '6deg' }], marginTop: 1 }} /><Tx c={INK} style={{ flex: 1 }}>{s}</Tx></Row></In>)}<Tx v="s" c={INK}>{t('offlineCalc')}</Tx></View>
    {!!h?.sleepHours && <View style={{ backgroundColor: C.soft, borderRadius: 24, padding: 18 }}><Tx v="b">{t('sleptN', { n: num(h.sleepHours, 1) })}</Tx>{h.sleepHours < 6 && <Tx>{t('sleepTip')}</Tx>}{!!h.restingPulse && <Tx v="s" mut>{t('pulse')}: {h.restingPulse}</Tx>}</View>}
    <Btn kind="ink" icon={<I.Mic color={C.bg} size={22} />} title={t('talkAsk')} onPress={() => nav.push('talk')} /></ScrollView></View>;
}

/* Freie Timer */
export function TimerScreen() {
  const C = useC(), ins = useSafeAreaInsets(), s = useTimer(), [k, setK] = useState<'tabata' | 'emom' | 'custom'>('tabata'), [work, setWork] = useState(40), [rest, setRest] = useState(20), [rounds, setRounds] = useState(8), run = !!s && s.kind !== 'rest' && s.kind !== 'guided', ph = k === 'tabata' ? [8, 20, 10] : k === 'emom' ? [rounds, 60, 0] : [rounds, work, rest];
  return <View style={{ flex: 1 }}><Head title={t('timer')} /><ScrollView contentContainerStyle={{ padding: 18, gap: 16, paddingBottom: ins.bottom + 24 }}><Seg items={[['tabata', 'Tabata'], ['emom', 'EMOM'], ['custom', t('own')]]} value={k} onChange={setK} /><Tx mut>{t(k === 'tabata' ? 'tabataText' : k === 'emom' ? 'emomText' : 'customText')}</Tx>
    {k === 'custom' && <><Stepper big label={t('tWork')} value={clock(work * 1000)} sub={t('tWork')} onStep={d => setWork(Math.max(5, work + d * 5))} /><Stepper big label={t('tRest')} value={clock(rest * 1000)} sub={t('tRest')} onStep={d => setRest(Math.max(0, rest + d * 5))} /></>}{k !== 'tabata' && <Stepper big label={t('rounds')} value={String(rounds)} sub={k === 'emom' ? t('minutes') : t('rounds')} onStep={d => setRounds(Math.max(1, Math.min(60, rounds + d)))} />}
    <Tx v="h1" center>{clock((ph[0] * (ph[1] + ph[2]) - ph[2]) * 1000)}</Tx><Tx mut center>{t('total')}</Tx><Btn testID="tstart" kind="go" size="l" title={t('start')} onPress={() => startInterval(k, { rounds, work, rest }, k === 'custom' ? t('timer') : k === 'tabata' ? 'Tabata' : 'EMOM')} /></ScrollView>{run && <Rest key={s.start} plain onDone={stopTimer} />}</View>;
}

/* Daten: Import, Export, Löschen */
export function DataScreen() {
  useStore(); const C = useC(), ins = useSafeAreaInsets(), [res, setRes] = useState<ImportResult>(), cl = K.useCloud();
  const pick = async () => { try { const r = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', 'application/octet-stream', '*/*'], multiple: true, copyToCacheDirectory: true }); if (r.canceled) return; const sum: ImportResult = { workouts: 0, starts: 0, sets: 0, plan: false, skipped: 0 }; for (const a of r.assets) { const x = importJson(Platform.OS === 'web' ? await (await fetch(a.uri)).text() : await new File(a.uri).text()); sum.workouts += x.workouts; sum.starts += x.starts; sum.sets += x.sets; sum.plan ||= x.plan; sum.skipped += x.skipped; if (x.missing?.length) sum.missing = [...(sum.missing ?? []), ...x.missing]; } setRes(sum); buzz('big'); A.widget(); } catch { toast(t('badFile')); } };
  return <View style={{ flex: 1 }}><Head title={t('data')} /><ScrollView contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: ins.bottom + 24 }}><Tx v="h2">{t('importData')}</Tx><Tx mut>{t('importText')}</Tx><Btn testID="import" kind="ink" title={t('chooseFile')} onPress={pick} />{res && <In><View style={{ backgroundColor: C.hero, borderRadius: 24, padding: 18, gap: 4 }}><Tx v="h3" c={INK}>{t('importDone')}</Tx><Tx c={INK}>{t('importRes', { w: res.workouts, s: res.sets })}</Tx>{res.starts > 0 && <Tx c={INK}>{t('importStart', { n: res.starts })}</Tx>}{res.plan && <Tx c={INK}>{t('importPlan')}</Tx>}{res.skipped > 0 && <Tx c={INK}>{t('importSkip', { n: res.skipped })}{res.missing ? ` (${res.missing.join(', ')})` : ''}</Tx>}</View></In>}
    <Tx v="h2">{t('exportData')}</Tx><Tx mut>{t('exportText')}</Tx><Btn title={t('backup')} onPress={() => shareText(`gymro-${today()}.json`, exportJson(), 'application/json').catch(() => toast(t('error')))} /><Btn title={t('table') + ' (CSV)'} onPress={() => nav.push('table')} />
    <Tx v="h2">{t('deleteAll')}</Tx><Tx mut>{t('deleteText')}</Tx>{cl.session && <Btn kind="danger" title={t('deleteAccount')} onPress={async () => { if (await ask({ title: t('deleteAccount'), text: t('deleteAccountText'), yes: t('remove'), danger: true })) try { await K.deleteAccount(); toast(t('deleted')); } catch (e) { toast((e as Error).message); } }} />}<Btn kind="danger" title={t('deletePhone')} onPress={async () => { if (await ask({ title: t('deletePhone'), text: t('deletePhoneText'), yes: t('remove'), danger: true })) { stopTimer(); await K.logout().catch(() => {}); for (const p of all('photo')) try { new File(p.uri).delete(); } catch {} await dropKey(); wipeAll(); nav.tab('home'); } }} /></ScrollView></View>;
}
export function ServerScreen() {
  const C = useC(), ins = useSafeAreaInsets(), s = K.server(), [url, setUrl] = useState(cfg().url || s.url), [key, setKey] = useState(cfg().key || s.key);
  return <View style={{ flex: 1 }}><Head title={t('serverSet')} /><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: ins.bottom + 24 }}><Tx mut>{t('serverText')}</Tx><Field label={t('serverUrl')} value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://….supabase.co" /><Field label={t('serverKey')} value={key} onChangeText={setKey} autoCapitalize="none" autoCorrect={false} multiline />{K.secretKey(key.trim()) && <Tx c={C.red}>{t('secretKey')}</Tx>}<Btn kind="go" disabled={K.secretKey(key.trim()) || (!!url.trim() && !/^https:\/\/.+/.test(url.trim()))} title={t('save')} onPress={() => { setCfg({ url: url.trim(), key: key.trim() }); K.initCloud(); toast(t('saved')); nav.pop(); }} /></ScrollView></View>;
}
export async function setLang(l: string) { const before = lang(); setCfg({ lang: l }); try { N?.setAppLocale(l); } catch {} A.widget(); if (applyRtl() && before !== lang()) setTimeout(() => reloadAppAsync().catch(() => {}), 250); }

export async function askNotify() { if (Platform.OS === 'android' && Number(Platform.Version) >= 33) await PermissionsAndroid.request('android.permission.POST_NOTIFICATIONS').catch(() => {}); }
/** Zwei kurze Schritte, danach geht es direkt los. */
export function Onboarding() {
  useStore(); const ins = useSafeAreaInsets(), s = cfg(), [i, setI] = useState(0), [name, setName] = useState(s.name), end = (to?: string) => { setCfg({ onboarded: true, name: name.trim() }); askNotify(); nav.home(); if (to) nav.push(to); };
  return <View style={{ flex: 1, backgroundColor: '#ffd21f', paddingTop: ins.top + 20, paddingBottom: ins.bottom + 16, paddingHorizontal: 20 }}>
    <Animated.View key={i} entering={FadeIn.duration(260)} style={{ flex: 1 }}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16, flexGrow: 1, justifyContent: 'center' }}>{i === 0 ? <><RecordArt weight={[[25, '#1450c8', 92], [20, '#138a4b', 82], [10, '#ffffff', 60], [5, '#161412', 46]]} w={300} /><Tx v="h1" c={INK} style={{ fontSize: 72, lineHeight: 87 }}>Gymro</Tx><Tx c={INK} style={{ fontSize: 20, lineHeight: 27 }}>{t('hello')}</Tx><Chips dark={INK} wrap items={LANGS.map(l => [l[0], l[1]] as [string, string])} value={lang()} onChange={setLang} /></>
      : <><Tx v="h1" c={INK}>{t('aboutYou')}</Tx><Field label="" placeholder={t('yourName')} value={name} maxLength={30} onChangeText={setName} style={{ backgroundColor: '#fff', color: INK, borderColor: INK }} /><Tx v="b" c={INK}>{t('howOften')}</Tx><Chips dark={INK} wrap items={[2, 3, 4, 5, 6].map(n => [n, `${n}×`] as [number, string])} value={s.goal} onChange={n => setCfg({ goal: n })} /><Row style={{ justifyContent: 'space-between' }}><Tx v="b" c={INK}>{t('avatar')}</Tx><Tap label={t('lookOwn')} onPress={() => nav.push('look')} style={{ minHeight: 48, justifyContent: 'center' }}><Tx v="b" c={INK} style={{ textDecorationLine: 'underline' }}>{t('lookOwn')}</Tx></Tap></Row><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{Array.from({ length: 12 }, (_, k) => <Tap key={k} label={`${t('avatar')} ${k + 1}`} selected={s.avatar === k} onPress={() => { buzz(); setCfg({ avatar: k }); }} style={{ borderRadius: 46, borderWidth: 4, borderColor: s.avatar === k ? INK : 'transparent' }}><Avatar id={k} size={76} /></Tap>)}</ScrollView></>}</ScrollView></Animated.View>
    <View style={{ gap: 10 }}>{i === 0 ? <Btn testID="ob" kind="go" size="l" title={t('letsGo')} onPress={() => setI(1)} style={{ backgroundColor: '#cf1b2b', borderColor: '#cf1b2b' }} /> : <><Btn testID="ob" kind="go" size="l" title={t('getPlan')} onPress={() => end('templates')} style={{ backgroundColor: '#cf1b2b', borderColor: '#cf1b2b' }} /><Tap label={t('importData')} onPress={() => end('data')} style={{ minHeight: 52, borderRadius: 16, borderWidth: 2, borderColor: INK, alignItems: 'center', justifyContent: 'center' }}><Tx v="b" c={INK}>{t('importData')}</Tx></Tap><Row style={{ justifyContent: 'space-between' }}><Tap label={t('noPlanYet')} onPress={() => end()} style={{ minHeight: 48, justifyContent: 'center' }}><Tx v="b" c={INK}>{t('noPlanYet')}</Tx></Tap><Tap label={t('signIn')} onPress={() => { end(); nav.push('settings', { part: 'account' }); }} style={{ minHeight: 48, justifyContent: 'center' }}><Tx v="b" c={INK} style={{ textDecorationLine: 'underline' }}>{t('signIn')}</Tx></Tap></Row></>}</View></View>;
}
void ago; void diffDays; void phaseAt; void workSeconds; void ltr; void secText; void repsText; void RNLinking; void STAGE; void get;
