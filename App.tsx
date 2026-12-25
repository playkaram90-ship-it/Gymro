import React, { Activity, useEffect, useState } from 'react';
import { Platform, StatusBar as Bar, Text, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn, useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import * as Font from 'expo-font';
import * as Linking from 'expo-linking';
import { cfg, ex, getLive, load, useStore } from './src/store';
import { initTimer, useTick, useTimer } from './src/timer';
import { finishLogin, pulse, startCloud } from './src/cloud';
import { exName, t, type Key } from './src/i18n';
import { applyRtl } from './src/rtl';
import { clock, phaseAt } from './src/core/logic';
import { widget } from './src/actions';
import { nav, Stack, useNav, type Tab } from './src/ui/nav';
import { Btn, buzz, Overlay, SPRING, Tap, Tx } from './src/ui/kit';
import { useC } from './src/ui/theme';
import * as I from './src/ui/icons';
import Home from './src/screens/home';
import Live from './src/screens/live';
import Progress, { ExerciseScreen, TableScreen, WallScreen, YearScreen } from './src/screens/progress';
import PlanTab, { CatalogScreen, DayScreen, PausesScreen, TemplatesScreen } from './src/screens/plan';
import { CrewTab, DuelTab, LocalDuel, NewDuel } from './src/screens/crew';
import { CoachScreen, DataScreen, EnterScreen, Onboarding, ServerScreen, SettingsScreen, Summary, TimerScreen } from './src/screens/misc';

SplashScreen.preventAutoHideAsync().catch(() => {}); SplashScreen.setOptions({ duration: 250, fade: true });
const SCREENS = { live: Live, summary: Summary, exercise: ExerciseScreen, table: TableScreen, wall: WallScreen, year: YearScreen, catalog: CatalogScreen, day: DayScreen, templates: TemplatesScreen, pauses: PausesScreen, enter: EnterScreen, coach: CoachScreen, timer: TimerScreen, data: DataScreen, server: ServerScreen, settings: SettingsScreen, newduel: NewDuel, local: LocalDuel, onboarding: Onboarding };
const TABS: [Tab, Key, typeof I.Dumbbell][] = [['home', 'today', I.Dumbbell], ['progress', 'progress', I.Chart], ['crew', 'crew', I.Users], ['duel', 'duel', I.Swords], ['plan', 'plan', I.ListTodo]];
const VIEWS: Record<Tab, React.ComponentType> = { home: Home, progress: Progress, crew: CrewTab, duel: DuelTab, plan: PlanTab };

/** Schwebende Leiste mit federndem Feld. */
function TabBar() {
  const C = useC(), ins = useSafeAreaInsets(), { tab } = useNav(), [w, setW] = useState(0), i = TABS.findIndex(x => x[0] === tab), x = useSharedValue(i), one = w ? (w - 12) / 5 : 0;
  useEffect(() => { x.value = withSpring(i, { damping: 16, stiffness: 210, mass: 0.7 }); }, [i]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * one }] }));
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, bottom: ins.bottom + 10, direction: 'ltr' }}>
      <LiveBar />
      <View accessibilityRole="tablist" onLayout={e => setW(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', backgroundColor: C.dark ? '#2b2926' : '#ffffff', borderRadius: 36, padding: 6, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 12 }}>
        {one > 0 && <Animated.View style={[{ position: 'absolute', left: 6, top: 6, bottom: 6, width: one, borderRadius: 30, backgroundColor: C.hero }, a]} />}
        {TABS.map(([k, s, Ic]) => <View key={k} style={{ flex: 1 }}><Tap role="tab" label={t(s)} selected={tab === k} scale={0.9} onPress={() => { buzz(); nav.tab(k); }} style={{ height: 58, alignItems: 'center', justifyContent: 'center', gap: 2 }}><Ic color={tab === k ? '#161412' : C.mut} size={24} strokeWidth={2.4} /><Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: 'Barlow_600SemiBold', fontSize: 12, color: tab === k ? '#161412' : C.mut, paddingHorizontal: 2 }}>{t(s)}</Text></Tap></View>)}
      </View>
    </View>
  );
}
/** Läuft ein Training im Hintergrund, bleibt es auf jedem Reiter einen Tipp entfernt. */
function LiveBar() {
  useStore(); const C = useC(), l = getLive(), s = useTimer(), { tab } = useNav(); useTick(!!l && !!s, 500); if (!l || tab === 'home') return null; const p = s ? phaseAt(s.phases, Date.now()) : null;
  return <Animated.View entering={FadeIn}><Tap label={t('resume')} onPress={() => nav.push('live')} style={{ backgroundColor: C.red, borderRadius: 28, marginBottom: 8, minHeight: 56, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', gap: 10 }}><I.Dumbbell color={C.onRed} size={22} /><Tx v="b" c={C.onRed} numberOfLines={1} style={{ flex: 1 }}>{l.items[l.cur] ? exName(ex(l.items[l.cur].ex)) : t('running')}</Tx>{p && <Tx v="h3" c={C.onRed}>{p.over ? '+' + clock(p.over, true) : clock(p.left)}</Tx>}</Tap></Animated.View>;
}
function Main() {
  useStore(); const C = useC(), { tab, stack } = useNav(), [seen, setSeen] = useState<Tab[]>(['home']), top = stack.filter(s => !s.out).at(-1)?.name;
  useEffect(() => { if (!seen.includes(tab)) setSeen([...seen, tab]); }, [tab]);
  useEffect(() => { SystemUI.setBackgroundColorAsync(C.bg).catch(() => {}); }, [C.bg]);
  useEffect(() => { pulse().catch(() => {}); }, [getLive()?.w, getLive()?.cur]);
  const lightBar = (top ? ['local', 'newduel', 'year'].includes(top) : ['crew', 'duel', 'progress'].includes(tab) || (tab === 'plan' && !C.dark)) || (C.dark && (top ? ['settings', 'day', 'catalog', 'templates', 'pauses', 'enter', 'coach', 'timer', 'data', 'server', 'table'].includes(top) : false));
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}><Bar barStyle={lightBar ? 'light-content' : 'dark-content'} />
      <Stack screens={SCREENS}><View style={{ flex: 1, backgroundColor: C.bg }}>{TABS.map(([k]) => { if (!seen.includes(k) && k !== tab) return null; const V = VIEWS[k]; return <Activity key={k} mode={k === tab ? 'visible' : 'hidden'}><View style={{ flex: 1, ...(k === tab ? {} : { display: 'none' }) }}><V /></View></Activity>; })}<TabBar /></View></Stack>
      <Overlay yes={t('yes')} no={t('cancel')} /></View>
  );
}
class Guard extends React.Component<{ children: React.ReactNode }, { bad: boolean }> { state = { bad: false }; static getDerivedStateFromError() { return { bad: true }; } componentDidCatch(e: Error) { if (__DEV__) console.error(e); } render() { return this.state.bad ? <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 14, backgroundColor: '#ffd21f' }}><Tx v="h1" c="#161412">{t('oops')}</Tx><Tx c="#161412">{t('oopsText')}</Tx><Btn kind="go" title={t('retry')} onPress={() => { nav.home(); this.setState({ bad: false }); }} /></View> : this.props.children; } }

let booted = false;
function boot() { if (booted) return; booted = true; load(); applyRtl(); initTimer(); if (!cfg().onboarded) nav.push('onboarding'); startCloud(); widget(); }
export default function App() {
  boot(); const [ready, setReady] = useState(Platform.OS !== 'web'), url = Linking.useURL(); void useWindowDimensions;
  useEffect(() => { if (Platform.OS === 'web') Font.loadAsync({ Barlow_400Regular: require('./assets/fonts/Barlow_400Regular.ttf'), Barlow_500Medium: require('./assets/fonts/Barlow_500Medium.ttf'), Barlow_600SemiBold: require('./assets/fonts/Barlow_600SemiBold.ttf'), BarlowCondensed_600SemiBold: require('./assets/fonts/BarlowCondensed_600SemiBold.ttf'), BarlowCondensed_700Bold: require('./assets/fonts/BarlowCondensed_700Bold.ttf') }).then(() => setReady(true)); }, []);
  useEffect(() => { if (url?.startsWith('gymro://login')) finishLogin(url).catch(() => {}); }, [url]);
  useEffect(() => { if (ready) SplashScreen.hideAsync().catch(() => {}); }, [ready]);
  if (!ready) return null;
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><Guard><Main /></Guard></SafeAreaProvider></GestureHandlerRootView>;
}
