import React, { useEffect, useState } from 'react';
import { AppState, Linking, ScrollView, View } from 'react-native';
import Constants from 'expo-constants';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import N from '../../modules/gymro-native';
import * as A from '../actions';
import * as AI from '../ai';
import * as K from '../cloud';
import { lang, LANGS, phoneLang, t, type Key } from '../i18n';
import { cfg, setCfg, useStore, type Vis } from '../store';
import { Avatar, CLOTH, HAIRS, KINDS, packLook, readLook, SKINS, type Look } from '../ui/figures';
import * as I from '../ui/icons';
import { ask, Btn, buzz, Field, In, Row, Seg, Sheet, SheetBody, Stepper, Tap, toast, Toggle, Tx } from '../ui/kit';
import { nav } from '../ui/nav';
import { useC } from '../ui/theme';
import { Login, ProfileBadges } from './crew';
import { setLang } from './misc';
import { Head } from './progress';

const VIS: (keyof ReturnType<typeof cfg>['vis'])[] = ['workouts', 'records', 'live', 'music'];
const save = (p: Parameters<typeof setCfg>[0]) => { setCfg(p); K.saveProfile().catch(() => {}); };
type Part = 'look' | 'train' | 'ai' | 'connect' | 'account' | 'seen';
/** Kurze Liste statt einer langen Seite. Rechts steht, was gerade eingestellt ist. */
const Line = ({ icon: Ic, title, sub, go, i }: { icon: typeof I.Gear; title: string; sub?: string; go: () => void; i: number }) => { const C = useC(); return <In i={i}><Tap label={title} scale={0.985} onPress={go} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 8, borderBottomWidth: 1, borderColor: C.line }}><View style={{ width: 42, height: 42, borderRadius: 14, backgroundColor: C.hero, alignItems: 'center', justifyContent: 'center' }}><Ic color="#161412" size={21} /></View><View style={{ flex: 1 }}><Tx v="b">{title}</Tx>{!!sub && <Tx v="s" mut numberOfLines={1}>{sub}</Tx>}</View><I.Go color={C.mut} size={20} /></Tap></In>; };
export function SettingsScreen({ part }: { part?: Part }) {
  useStore(); const ins = useSafeAreaInsets(), s = cfg(), cl = K.useCloud(), [pv, setPv] = useState(false), to = (p: Part) => () => nav.push('settings', { part: p });
  if (part) { const P = PARTS[part]; return <View style={{ flex: 1 }}><Head title={t(P[0])} /><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: ins.bottom + 30 }}>{React.createElement(P[1])}</ScrollView></View>; }
  return <View style={{ flex: 1 }}><Head title={t('settings')} /><ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: ins.bottom + 30 }}><ProfileBadges /><View style={{ height: 14 }} />
    <Line i={0} icon={I.Edit} title={t('profile')} sub={t('profileSub')} go={() => nav.push('look')} />
    <Line i={1} icon={I.Mic} title={t('talkAi')} sub={AI.aiReady() ? t('connected') : t('notConnected')} go={to('ai')} />
    <Line i={2} icon={I.Dumbbell} title={t('workout')} sub={`${t('sound')}, ${t('vibrate')}, ${t('prep')}`} go={to('train')} />
    <Line i={3} icon={I.Star} title={t('look')} sub={`${LANGS.find(l => l[0] === lang())![1]} · ${t(s.theme)}`} go={to('look')} />
    <Line i={4} icon={I.Users} title={t('account')} sub={cl.session?.user.email ?? t('signedOut')} go={to('account')} />
    <Line i={5} icon={I.Search} title={t('whoSees')} go={to('seen')} />
    <Line i={6} icon={I.Music} title={t('connect')} sub="Spotify, YouTube Music, Health Connect" go={to('connect')} />
    <Line i={7} icon={I.Copy} title={t('data')} sub={t('dataSub')} go={() => nav.push('data')} />
    <Line i={8} icon={I.Timer} title={t('pauses')} go={() => nav.push('pauses')} />
    <Line i={9} icon={I.Play} title={t('tourTitle')} go={() => { setCfg({ toured: false }); nav.home(); }} />
    <Line i={10} icon={I.Check} title={t('privacy')} go={() => setPv(true)} />
    <Tx v="s" mut center style={{ marginTop: 18 }}>Gymro {Constants.expoConfig?.version}</Tx></ScrollView>
    <Sheet open={pv} onClose={() => setPv(false)} title={t('privacy')} full><SheetBody>{(['p1', 'p2', 'p3', 'p7', 'p4', 'p5', 'p6'] as Key[]).map(k => <Tx key={k}>{t(k)}</Tx>)}</SheetBody></Sheet></View>;
}
function LookPart() { const s = cfg(), [ls, setLs] = useState(false); return <><Tx v="b">{t('language')}</Tx><Btn title={LANGS.find(l => l[0] === lang())![1]} onPress={() => setLs(true)} /><Tx v="b">{t('look')}</Tx><Seg items={[['auto', t('auto')], ['light', t('light')], ['dark', t('dark')]]} value={s.theme} onChange={x => setCfg({ theme: x })} />
  <Sheet open={ls} onClose={() => setLs(false)} title={t('language')}><SheetBody>{[['', `${t('likePhone')} (${LANGS.find(l => l[0] === phoneLang())![1]})`] as const, ...LANGS].map(([l, x]) => <Btn key={l} kind={s.lang === l ? 'ink' : 'soft'} title={x} onPress={() => { setLs(false); setLang(l); }} />)}</SheetBody></Sheet></>; }
function TrainPart() { const s = cfg(); return <><Toggle title={t('guideOn')} sub={t('guideOnText')} on={s.guide} onChange={b => setCfg({ guide: b })} /><Stepper label={t('weekGoal')} value={String(s.goal)} sub={t('weekGoal')} onStep={d => { save({ goal: Math.max(1, Math.min(7, s.goal + d)) }); A.widget(); }} /><Stepper label={t('prep')} value={s.prep + ' s'} sub={t('prep')} onStep={d => setCfg({ prep: Math.max(0, Math.min(20, s.prep + d)) })} /><Toggle title={t('sound')} sub={t('soundText')} on={s.sound} onChange={b => setCfg({ sound: b })} /><Toggle title={t('vibrate')} on={s.vibrate} onChange={b => setCfg({ vibrate: b })} /><Toggle title={t('awake')} on={s.awake} onChange={b => setCfg({ awake: b })} /><Tx v="s" mut>{t('batteryText')}</Tx><Btn size="s" title={t('phoneSettings')} onPress={() => N?.openAppSettings()} /></>; }
function AiPart() {
  const C = useC(), s = cfg(), cl = K.useCloud(), [k, setK] = useState(''), [busy, setBusy] = useState(false), on = AI.hasKey();
  const agree = () => ask({ title: t('talkAi'), text: t('aiConsent'), yes: t('agree') });
  const link = async () => { if (!(await agree())) return; setBusy(true); try { await AI.saveKey(k); setK(''); buzz('big'); toast(t('connected')); } catch (e) { toast(e instanceof K.Oops ? e.message : t('error')); } setBusy(false); };
  return <><View style={{ backgroundColor: C.hero, borderRadius: 24, padding: 18, gap: 6 }}><Tx v="h3" c="#161412">{AI.aiReady() ? t('connected') : t('talkFree')}</Tx><Tx c="#161412">{AI.aiReady() ? t('aiOnText') : t('talkFreeText')}</Tx></View>
    <Toggle title={t('speakUp')} sub={t('speakText')} on={s.speak} onChange={b => setCfg({ speak: b })} />
    <Tx v="h3">{t('aiLink')}</Tx>
    {on ? <Btn kind="danger" title={t('aiUnlink')} onPress={() => AI.dropKey().then(() => toast(t('deleted')))} /> : <><Tx mut>{t('aiLinkText')}</Tx><Btn title={t('aiGet')} icon={<I.Link color={C.ink} size={20} />} onPress={() => Linking.openURL('https://platform.claude.com/settings/keys').catch(() => toast(t('error')))} /><Field label={t('aiKey')} value={k} onChangeText={setK} secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="off" placeholder="sk-ant-…" /><Btn kind="go" busy={busy} disabled={k.trim().length < 20} title={t('aiConnect')} onPress={link} /><Tx v="s" mut>{t('aiKeySafe')}</Tx></>}
    {!!cl.session && !on && <Toggle title={t('aiCrew')} sub={t('aiCrewText')} on={s.ai} onChange={async b => { if (!b) return setCfg({ ai: false }); if (await agree()) setCfg({ ai: true }); }} />}
    {AI.aiReady() && <Toggle title={t('withBody')} sub={t('withBodyText')} on={s.aiBody} onChange={b => setCfg({ aiBody: b })} />}<Tx v="s" mut>{t('aiNote')}</Tx></>;
}
function ConnectPart() {
  const s = cfg(), [mi, setMi] = useState(false), [, tick] = useState(0), mOk = !!N && s.music && N.mediaAllowed(); useEffect(() => { const x = AppState.addEventListener('change', () => tick(n => n + 1)); return () => x.remove(); }, []);
  return <><Toggle title={t('music')} sub={mOk ? t('musicOn') : t('musicText')} on={s.music} onChange={b => { setCfg({ music: b }); if (b && N && !N.mediaAllowed()) setMi(true); }} /><Toggle title="Health Connect" sub={t('healthText')} on={s.health} onChange={async b => { if (!b) { setCfg({ health: false }); return; } if (!N?.healthAvailable()) return toast(t('noHealth')); setCfg({ health: true }); N.healthRequest(); }} />{s.health && <Btn size="s" title={t('healthManage')} onPress={() => N?.healthSettings()} />}
    <Sheet open={mi} onClose={() => setMi(false)} title={t('music')}><SheetBody><Tx>{t('musicWhy')}</Tx><Btn kind="ink" title={t('musicAllow')} onPress={() => N?.openMediaSettings()} /><Tx mut>{t('musicBlocked')}</Tx><Btn title={t('phoneSettings')} onPress={() => N?.openAppSettings()} /></SheetBody></Sheet></>;
}
function AccountPart() {
  const cl = K.useCloud(), [pw, setPw] = useState<string>();
  return <>{cl.session ? <><Tx mut>{cl.session.user.email}</Tx><Tx v="s" mut>{cl.busy ? t('syncing') : cl.online ? t('synced') : t('offline')}</Tx><Row><Btn style={{ flex: 1 }} title={t('syncNow')} onPress={() => K.sync().then(() => toast(t('synced'))).catch(e => toast(e.message))} /><Btn style={{ flex: 1 }} title={t('signOut')} onPress={() => K.logout()} /></Row><Btn kind="text" title={t('changePw')} onPress={() => setPw('')} /></> : <Login />}<Btn kind="text" title={t('serverSet')} onPress={() => nav.push('server')} />
    <Sheet open={pw != null} onClose={() => setPw(undefined)} title={t('changePw')}><SheetBody><Field label={t('password')} value={pw ?? ''} onChangeText={setPw} secureTextEntry autoCapitalize="none" autoComplete="new-password" /><Tx v="s" mut>{t('pwHint')}</Tx><Btn kind="go" disabled={(pw ?? '').length < 8} title={t('save')} onPress={() => K.newPassword(pw!).then(() => { setPw(undefined); toast(t('saved')); }).catch(e => toast(e.message))} /></SheetBody></Sheet></>;
}
function SeenPart() { const s = cfg(); return <><Tx mut>{t('whoText')}</Tx>{VIS.map(v => <View key={v} style={{ gap: 6 }}><Tx v="b">{t(('v_' + v) as Key)}</Tx><Seg<Vis> items={[['none', t('nobody')], ['crew', 'Crew'], ['duel', t('rivals')]]} value={s.vis[v]} onChange={x => save({ vis: { ...s.vis, [v]: x } })} /></View>)}{!!s.pic && <PicCrew />}</>; }
const PARTS: Record<Part, [Key, React.ComponentType]> = { look: ['look', LookPart], train: ['workout', TrainPart], ai: ['talkAi', AiPart], connect: ['connect', ConnectPart], account: ['account', AccountPart], seen: ['whoSees', SeenPart] };
const PicCrew = () => <Toggle title={t('picCrew')} sub={t('picCrewText')} on={cfg().picCrew} onChange={b => save({ picCrew: b })} />;

/** Profil: Name, eigenes Bild oder selbst gebaute Figur. */
export function LookScreen() {
  useStore(); const C = useC(), ins = useSafeAreaInsets(), s = cfg(), [name, setName] = useState(s.name), [mode, setMode] = useState<'pic' | 'fig'>(s.pic ? 'pic' : 'fig'), l = readLook(s.avatar);
  const set = (p: Partial<Look>) => { buzz(); save({ avatar: packLook({ ...l, ...p }), pic: '' }); }, keep = () => { if (name.trim() !== s.name) save({ name: name.trim() }); };
  const pick = async (cam: boolean) => {
    try {
      if (cam && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return toast(t('noPermission'));
      const o: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.9 }, r = await (cam ? ImagePicker.launchCameraAsync(o) : ImagePicker.launchImageLibraryAsync(o)); if (r.canceled) return;
      // Klein rechnen: scharf genug für den Kreis, winzig beim Abgleich. Ortsdaten aus dem Foto fallen dabei weg.
      const a = r.assets[0], q = Math.min(a.width, a.height), img = await ImageManipulator.manipulate(a.uri).crop({ originX: Math.floor((a.width - q) / 2), originY: Math.floor((a.height - q) / 2), width: q, height: q }).resize({ width: 320, height: 320 }).renderAsync(), out = await img.saveAsync({ base64: true, compress: 0.72, format: SaveFormat.JPEG }); if (!out.base64) throw 0;
      save({ pic: 'data:image/jpeg;base64,' + out.base64 }); buzz('ok');
    } catch { toast(t('error')); }
  };
  const Dots = ({ list, k }: { list: string[]; k: 'skin' | 'hair' | 'bg' | 'top' }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{list.map((c, i) => <Tap key={c} label={`${t(('l_' + k) as Key)} ${i + 1}`} selected={!s.pic && l[k] === i} onPress={() => set({ [k]: i })} style={{ width: 48, height: 48, borderRadius: 24, borderWidth: 3, borderColor: l[k] === i ? C.red : 'transparent', padding: 3 }}><View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: c, borderWidth: 1.5, borderColor: C.dark ? '#f6f3ee' : '#161412' }} /></Tap>)}</View>;
  return <View style={{ flex: 1 }}><Head title={t('profile')} /><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 14, paddingBottom: ins.bottom + 30 }}>
    <View style={{ alignItems: 'center' }}><Avatar pic={mode === 'pic' ? s.pic : ''} id={s.avatar} level={0} size={164} /></View>
    <Field label={t('name')} value={name} maxLength={30} onChangeText={setName} onBlur={keep} onEndEditing={keep} />
    <Seg items={[['fig', t('avatar')], ['pic', t('ownPic')]]} value={mode} onChange={setMode} />
    {mode === 'pic' ? <><Btn kind="ink" title={s.pic ? t('picOther') : t('picChoose')} onPress={() => pick(false)} /><Btn title={t('picTake')} onPress={() => pick(true)} />{!!s.pic && <><PicCrew /><Btn kind="danger" title={t('picDrop')} onPress={() => { save({ pic: '' }); setMode('fig'); }} /></>}<Tx v="s" mut>{t('picText')}</Tx></>
      : <><Tx v="b">{t('l_ready')}</Tx><ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 8 }}>{Array.from({ length: 12 }, (_, i) => <Tap key={i} label={`${t('avatar')} ${i + 1}`} selected={s.avatar === i} onPress={() => { buzz(); save({ avatar: i, pic: '' }); }} style={{ padding: 3, borderRadius: 40, borderWidth: 3, borderColor: s.avatar === i ? C.red : 'transparent' }}><Avatar id={i} size={62} /></Tap>)}</ScrollView>
        <Tx v="b">{t('l_kind')}</Tx><ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 8 }}>{KINDS.map((k, i) => <Tap key={k} label={`${t('l_kind')} ${i + 1}`} selected={l.kind === i} onPress={() => set({ kind: i })} style={{ padding: 3, borderRadius: 40, borderWidth: 3, borderColor: l.kind === i ? C.red : 'transparent' }}><Avatar id={packLook({ ...l, kind: i })} size={62} /></Tap>)}</ScrollView>
        <Tx v="b">{t('l_skin')}</Tx><Dots list={SKINS} k="skin" /><Tx v="b">{t('l_hair')}</Tx><Dots list={HAIRS} k="hair" /><Tx v="b">{t('l_top')}</Tx><Dots list={CLOTH} k="top" /><Tx v="b">{t('l_bg')}</Tx><Dots list={CLOTH} k="bg" />
        <Toggle title={t('l_beard')} on={!!l.beard} onChange={b => set({ beard: b ? 1 : 0 })} /><Toggle title={t('l_glasses')} on={!!l.glasses} onChange={b => set({ glasses: b ? 1 : 0 })} /></>}
    <Btn kind="go" size="l" title={t('done')} onPress={() => { keep(); if (mode === 'fig' && s.pic) save({ pic: '' }); nav.pop(); }} /></ScrollView></View>;
}
