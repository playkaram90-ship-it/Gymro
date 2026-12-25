import React, { useEffect, useSyncExternalStore } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View, I18nManager } from 'react-native';
import Animated, { Easing, interpolate, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useC } from './theme';
export type Tab = 'home' | 'progress' | 'crew' | 'duel' | 'plan';
export type Page = { key: number; name: string; p?: Record<string, unknown>; out?: boolean };
let tab: Tab = 'home', stack: Page[] = [], n = 0, snap: { tab: Tab; stack: Page[] } = { tab, stack };
const subs = new Set<() => void>(), bump = () => { snap = { tab, stack }; subs.forEach(f => f()); };
const inst = { top: () => stack.filter(s => !s.out).at(-1) };
export const nav = {
  tab: (x: Tab) => { tab = x; stack = stack.map(s => ({ ...s, out: true })); bump(); },
  push: (name: string, p?: Record<string, unknown>) => { if (inst.top()?.name === name && JSON.stringify(inst.top()?.p) === JSON.stringify(p)) return; stack = [...stack, { key: ++n, name, p }]; bump(); },
  replace: (name: string, p?: Record<string, unknown>) => { const t = inst.top(); stack = [...stack.map(s => (s === t ? { ...s, out: true } : s)), { key: ++n, name, p }]; bump(); },
  pop: () => { const t = inst.top(); if (!t) return false; stack = stack.map(s => (s === t ? { ...s, out: true } : s)); bump(); return true; },
  has: (name: string) => stack.some(s => !s.out && s.name === name),
  home: () => { stack = stack.map(s => ({ ...s, out: true })); bump(); },
  gone: (key: number) => { stack = stack.filter(s => s.key !== key); bump(); },
};
export const useNav = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => snap, () => snap);
/** Bildschirme können Zurück selbst abfangen, z. B. um ein Feld zu schließen. */
export function useBack(f: () => boolean, on = true) { const r = React.useRef(f); r.current = f; useEffect(() => { if (!on) return; const s = BackHandler.addEventListener('hardwareBackPress', () => r.current()); return () => s.remove(); }, [on]); }
const UP = ['live', 'timer', 'summary', 'onboarding', 'local'];
export function Stack({ screens, children }: { screens: Record<string, React.ComponentType<any>>; children: React.ReactNode }) {
  const { stack } = useNav(), open = stack.filter(s => !s.out), push = useSharedValue(0), { width } = useWindowDimensions(), calm = useReducedMotion();
  const side = open.length > 0 && !UP.includes(open[0].name);
  useEffect(() => { push.value = calm ? 0 : withSpring(side ? 1 : 0, { damping: 28, stiffness: 240 }); }, [side]);
  useBack(() => nav.pop());
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: -push.value * width * 0.22 * (I18nManager.isRTL ? -1 : 1) }] }));
  return (
    <View style={{ flex: 1, overflow: 'hidden' }}>
      <Animated.View style={[{ flex: 1 }, a]} importantForAccessibility={open.length ? 'no-hide-descendants' : 'auto'}>{children}</Animated.View>
      {stack.map(s => { const S = screens[s.name]; return <Card key={s.key} page={s} top={s === open.at(-1)}>{S ? <S {...s.p} /> : null}</Card>; })}
    </View>
  );
}
const Card = React.memo(function Card({ page, top, children }: { page: Page; top: boolean; children: React.ReactNode }) {
  const C = useC(), { width, height } = useWindowDimensions(), up = UP.includes(page.name), v = useSharedValue(0), calm = useReducedMotion(), dir = I18nManager.isRTL ? -1 : 1;
  useEffect(() => {
    if (page.out) v.value = withTiming(0, { duration: calm ? 80 : 230, easing: Easing.bezier(0.4, 0, 0.8, 0.4) }, () => runOnJS(nav.gone)(page.key));
    else v.value = calm ? withTiming(1, { duration: 120 }) : withSpring(1, { damping: 30, stiffness: 270, mass: 0.9, overshootClamping: true });
  }, [page.out]);
  const a = useAnimatedStyle(() => (calm ? { opacity: v.value } : { transform: [up ? { translateY: (1 - v.value) * height } : { translateX: (1 - v.value) * width * dir }] }));
  const sh = useAnimatedStyle(() => ({ opacity: interpolate(v.value, [0, 1], [0, 0.35]) }));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={page.out ? 'none' : 'auto'} importantForAccessibility={top ? 'auto' : 'no-hide-descendants'}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, sh]} />
      <Animated.View style={[{ flex: 1, backgroundColor: C.bg }, a]}>{children}</Animated.View>
    </View>
  );
});
