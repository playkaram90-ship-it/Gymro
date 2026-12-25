import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeInUp, interpolate, runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { cfg } from '../store';
import { lang } from '../i18n';
import { F, INK, useC } from './theme';

export const SPRING = { damping: 17, stiffness: 240, mass: 0.7 };
export const buzz = (k: 'tap' | 'ok' | 'big' = 'tap') => { if (!cfg().vibrate) return; const h = k === 'tap' ? Haptics.selectionAsync() : k === 'ok' ? Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium) : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success); h.catch(() => {}); };

type V = 'h1' | 'h2' | 'h3' | 'num' | 'b' | 'p' | 's';
const TS: Record<V, TextStyle & { lineHeight: number }> = {
  h1: { fontFamily: F.b, fontSize: 52, lineHeight: 63 }, h2: { fontFamily: F.b, fontSize: 32, lineHeight: 39 }, h3: { fontFamily: F.b, fontSize: 24, lineHeight: 29 },
  num: { fontFamily: F.b, fontSize: 28, lineHeight: 34 }, b: { fontFamily: F.s, fontSize: 16, lineHeight: 21 }, p: { fontFamily: F.r, fontSize: 16, lineHeight: 22 }, s: { fontFamily: F.m, fontSize: 14, lineHeight: 19 },
};
export function Tx({ v = 'p', c, mut, center, style, ...p }: TextProps & { v?: V; c?: string; mut?: boolean; center?: boolean }) {
  const C = useC(), ar = lang() === 'ar' ? { lineHeight: Math.round(((StyleSheet.flatten(style)?.lineHeight as number) ?? TS[v].lineHeight) * 1.25) } : null; // arabische Schrift ist höher
  return <Text maxFontSizeMultiplier={v[0] === 'h' || v === 'num' ? 1.1 : 1.35} {...p} style={[TS[v], { color: c ?? (mut ? C.mut : C.ink) }, center && { textAlign: 'center' }, style, ar]} />;
}

/** Knopf mit federndem Druck auf dem UI-Thread. */
export function Tap({ onPress, onLongPress, style, children, disabled, label, selected, role = 'button', scale = 0.96, hit, checked, testID }: { onPress?: () => void; onLongPress?: () => void; style?: StyleProp<ViewStyle>; children: React.ReactNode; disabled?: boolean; label?: string; selected?: boolean; role?: 'button' | 'tab' | 'switch' | 'radio'; scale?: number; hit?: number; checked?: boolean; testID?: string }) {
  const s = useSharedValue(1), a = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] })), out: Record<string, unknown> = {}, inn: Record<string, unknown> = {};
  // Was die Lage im Elternteil bestimmt, gehört an die Tippfläche, der Rest an den sichtbaren Knopf.
  for (const [k, v] of Object.entries(StyleSheet.flatten(style) ?? {})) (/^(flex|flexGrow|flexShrink|flexBasis|width|maxWidth|alignSelf|margin.*|position|left|right|top|bottom|zIndex)$/.test(k) || (k === 'height' && v === '100%') ? out : inn)[k] = v;
  if (out.flex || out.height) inn.flexGrow = 1;
  return (
    <Pressable style={out} testID={testID} accessibilityRole={role} accessibilityLabel={label} accessibilityState={{ selected, disabled, checked }} hitSlop={hit} disabled={disabled} onPress={onPress} onLongPress={onLongPress}
      onPressIn={() => { s.value = withTiming(scale, { duration: 70 }); }} onPressOut={() => { s.value = withSpring(1, SPRING); }}>
      <Animated.View style={[inn, disabled && { opacity: 0.4 }, a]}>{children}</Animated.View>
    </Pressable>
  );
}
export function Btn({ title, onPress, kind = 'line', size = 'm', disabled, icon, style, busy, testID }: { title: string; onPress: () => void; kind?: 'go' | 'ink' | 'line' | 'soft' | 'text' | 'danger'; size?: 'm' | 'l' | 's'; disabled?: boolean; icon?: React.ReactNode; style?: StyleProp<ViewStyle>; busy?: boolean; testID?: string }) {
  const C = useC();
  const [bg, fg, bd] = { go: [C.red, C.onRed, C.red], ink: [C.ink, C.bg, C.ink], line: ['transparent', C.ink, C.ink], soft: [C.soft, C.ink, C.soft], text: ['transparent', C.ink, 'transparent'], danger: ['transparent', C.red, C.red] }[kind];
  return (
    <Tap testID={testID} label={title} onPress={() => { buzz(size === 'l' ? 'ok' : 'tap'); onPress(); }} disabled={disabled || busy} style={[{ minHeight: size === 'l' ? 68 : size === 's' ? 44 : 52, borderRadius: size === 'l' ? 20 : 16, backgroundColor: bg, borderWidth: 2, borderColor: bd, paddingHorizontal: size === 's' ? 10 : 16, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : icon}
      <Text maxFontSizeMultiplier={1.2} numberOfLines={size === 's' && style ? 1 : 2} adjustsFontSizeToFit={size !== 'm'} style={{ flexShrink: 1, textAlign: 'center', color: fg, fontFamily: size === 'l' ? F.b : F.s, fontSize: size === 'l' ? 28 : 16, lineHeight: (size === 'l' ? 34 : 20) * (lang() === 'ar' ? 1.25 : 1) }}>{title}</Text>
    </Tap>
  );
}
export function IconBtn({ icon, label, onPress, bg, size = 48, disabled }: { icon: React.ReactNode; label: string; onPress: () => void; bg?: string; size?: number; disabled?: boolean }) {
  return <Tap label={label} disabled={disabled} onPress={() => { buzz(); onPress(); }} scale={0.88} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>{icon}</Tap>;
}
export function Chip({ title, on, onPress, dark }: { title: string; on?: boolean; onPress: () => void; dark?: string }) {
  const C = useC(), fg = dark ?? C.ink, inv = dark ? (dark === INK ? C.hero : INK) : C.bg;
  return <Tap role="button" selected={!!on} label={title} onPress={() => { buzz(); onPress(); }} style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 24, borderWidth: 2, borderColor: fg, backgroundColor: on ? fg : 'transparent', justifyContent: 'center' }}><Tx v="b" c={on ? inv : fg}>{title}</Tx></Tap>;
}
export function Chips<T extends string | number>({ items, value, onChange, dark, wrap }: { items: [T, string][]; value: T | undefined; onChange: (v: T) => void; dark?: string; wrap?: boolean }) {
  const c = items.map(([v, s]) => <Chip key={String(v)} title={s} on={v === value} onPress={() => onChange(v)} dark={dark} />);
  return wrap ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{c}</View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -18, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 18 }}>{c}</ScrollView>;
}
/** Umschalter mit gleitendem Feld. */
export function Seg<T extends string>({ items, value, onChange, fg, bg }: { items: [T, string][]; value: T; onChange: (v: T) => void; fg?: string; bg?: string }) {
  const C = useC(), n = items.length, [w, setW] = useState(0), i = Math.max(0, items.findIndex(x => x[0] === value)), x = useSharedValue(i), one = w ? (w - 8) / n : 0, near = useSharedValue(i), held = useSharedValue(0), [hot, setHot] = useState<number | null>(null);
  useEffect(() => { near.value = i; x.value = withSpring(i, SPRING); }, [i]);
  const a = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * one }, { scale: 1 + held.value * 0.05 }] }));
  const f = fg ?? C.ink, b = bg ?? C.bg, over = (k: number) => { buzz(); setHot(k); }, last = useRef({ items, value, onChange, i }); last.current = { items, value, onChange, i };
  const end = (k: number, ok: boolean) => { const l = last.current; setHot(null); if (!ok) { near.value = l.i; x.value = withSpring(l.i, SPRING); } else if (l.items[k][0] !== l.value) l.onChange(l.items[k][0]); };
  const pan = useMemo(() => Gesture.Pan().activeOffsetX([-10, 10]).failOffsetY([-14, 14]).onStart(() => { held.value = withSpring(1, SPRING); })
    .onUpdate(e => { x.value = Math.max(0, Math.min(n - 1, (e.x - 4) / Math.max(1, one) - 0.5)); const k = Math.round(x.value); if (k !== near.value) { near.value = k; runOnJS(over)(k); } })
    .onFinalize((_e, ok) => { held.value = withSpring(0, SPRING); x.value = withSpring(near.value, SPRING); runOnJS(end)(near.value, ok); }), [one, n]);
  const sel = hot ?? i;
  return (
    <GestureDetector gesture={pan}><View collapsable={false} onLayout={e => setW(e.nativeEvent.layout.width)} style={{ direction: 'ltr', flexDirection: 'row', backgroundColor: fg ? 'rgba(0,0,0,.18)' : C.soft, borderRadius: 18, padding: 4 }}>
      {one > 0 && <Animated.View style={[{ position: 'absolute', top: 4, left: 4, width: one, bottom: 4, borderRadius: 14, backgroundColor: f }, a]} />}
      {items.map(([v, s], k) => <Pressable key={v} accessibilityRole="tab" accessibilityState={{ selected: v === value }} onPress={() => { buzz(); onChange(v); }} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 }}><Tx v="b" numberOfLines={1} adjustsFontSizeToFit c={k === sel ? b : f} style={{ fontSize: 15 }}>{s}</Tx></Pressable>)}
    </View></GestureDetector>
  );
}
export function Toggle({ title, sub, on, onChange }: { title: string; sub?: string; on: boolean; onChange: (b: boolean) => void }) {
  const C = useC(), x = useSharedValue(on ? 1 : 0);
  useEffect(() => { x.value = withSpring(on ? 1 : 0, SPRING); }, [on]);
  const k = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * 24 }] }));
  return (
    <Tap role="switch" checked={on} label={title} scale={0.99} onPress={() => { buzz(); onChange(!on); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 8 }}>
      <View style={{ flex: 1 }}><Tx v="b">{title}</Tx>{!!sub && <Tx v="s" mut>{sub}</Tx>}</View>
      <View style={{ direction: 'ltr', width: 58, height: 34, borderRadius: 17, padding: 3, backgroundColor: on ? C.ink : C.line }}><Animated.View style={[{ width: 28, height: 28, borderRadius: 14, backgroundColor: on ? C.hero : C.bg }, k]} /></View>
    </Tap>
  );
}
export function Field({ label, style, ...p }: TextInputProps & { label?: string }) {
  const C = useC();
  return (
    <View style={{ gap: 4 }}>
      {!!label && <Tx v="s" mut>{label}</Tx>}
      <TextInput accessibilityLabel={label ?? p.placeholder} placeholderTextColor={C.mut} maxFontSizeMultiplier={1.3} selectionColor={C.red} {...p} style={[{ minHeight: 52, borderRadius: 14, borderWidth: 2, borderColor: C.line, paddingHorizontal: 14, paddingVertical: 10, color: C.ink, backgroundColor: C.soft, fontFamily: F.m, fontSize: 17 }, style]} />
    </View>
  );
}
/** Plus-Minus-Reihe. Gedrückt halten zählt weiter. */
export function Stepper({ value, sub, onStep, label, big, on }: { value: string; sub: string; onStep: (d: 1 | -1) => void; label: string; big?: boolean; on?: boolean }) {
  const C = useC(), h = big ? 66 : 52, rep = React.useRef<ReturnType<typeof setInterval> | null>(null), fn = React.useRef(onStep); fn.current = onStep;
  const stop = () => { if (rep.current) { clearInterval(rep.current); rep.current = null; } };
  useEffect(() => stop, []);
  const B = (d: 1 | -1) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${d > 0 ? '+' : '−'}`} onPress={() => { buzz(); fn.current(d); }} delayLongPress={350} onLongPress={() => { stop(); rep.current = setInterval(() => { buzz(); fn.current(d); }, 110); }} onPressOut={stop}
      style={({ pressed }) => ({ width: big ? 74 : 56, height: h, borderRadius: 18, backgroundColor: pressed ? C.line : on ? C.bg : C.soft, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.93 : 1 }] })}>
      <Text allowFontScaling={false} style={{ fontFamily: F.b, fontSize: big ? 42 : 32, lineHeight: big ? 51 : 39, color: C.ink }}>{d > 0 ? '+' : '−'}</Text>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {B(-1)}
      <View style={{ flex: 1, alignItems: 'center' }}><Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ writingDirection: 'ltr', fontFamily: F.b, fontSize: big ? 58 : 32, lineHeight: big ? 70 : 39, color: C.ink }}>{value}</Text><Tx v="s" mut numberOfLines={1} adjustsFontSizeToFit>{sub}</Tx></View>
      {B(1)}
    </View>
  );
}
/** Blatt von unten, lässt sich wegziehen. */
export function Sheet({ open, onClose, title, children, full }: { open: boolean; onClose: () => void; title?: string; children: React.ReactNode; full?: boolean }) {
  const C = useC(), [show, setShow] = useState(open), { height } = useWindowDimensions(), y = useSharedValue(height), ins = useSafeAreaInsets(), calm = useReducedMotion();
  useEffect(() => { if (open) { setShow(true); y.value = withSpring(0, { damping: 26, stiffness: 260, mass: 0.8 }); } else if (show) y.value = withTiming(height, { duration: calm ? 1 : 200, easing: Easing.in(Easing.quad) }, d => { if (d) runOnJS(setShow)(false); }); }, [open]);
  const drag = Gesture.Pan().onUpdate(e => { y.value = Math.max(0, e.translationY); }).onEnd(e => { if (e.translationY > 120 || e.velocityY > 900) runOnJS(onClose)(); else y.value = withSpring(0, SPRING); });
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] })), b = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [0, height], [0.55, 0], 'clamp') }));
  if (!show) return null;
  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent visible onRequestClose={onClose} animationType="none">
      <GestureHandlerRootView style={{ flex: 1 }}>
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, b]}><Pressable accessibilityLabel="×" style={{ flex: 1 }} onPress={onClose} /></Animated.View>
        <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }} pointerEvents="box-none">
          <Animated.View style={[{ backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: height - ins.top - 24, ...(full ? { height: height - ins.top - 24 } : {}), paddingBottom: ins.bottom + 12 }, a]}>
            <GestureDetector gesture={drag}><View style={{ paddingTop: 10, paddingHorizontal: 18, paddingBottom: 10 }}><View style={{ alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: C.line, marginBottom: 12 }} />{!!title && <Tx v="h2">{title}</Tx>}</View></GestureDetector>
            {children}
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}
export const SheetBody = ({ children }: { children: React.ReactNode }) => <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 16, gap: 12 }}>{children}</ScrollView>;
export const Row = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 10 }, style]}>{children}</View>;
export const Sec = ({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) => <View style={{ paddingHorizontal: 18, paddingTop: 26, gap: 12 }}><Row style={{ justifyContent: 'space-between' }}><Tx v="h2" style={{ flex: 1 }}>{title}</Tx>{right}</Row>{children}</View>;
/** Kommt gestaffelt herein. */
export const In = ({ i = 0, children, style }: { i?: number; children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <Animated.View entering={FadeInDown.delay(Math.min(i, 9) * 38).springify().damping(20).stiffness(230)} style={style}>{children}</Animated.View>;
export const Fade = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <Animated.View entering={FadeIn.duration(180)} style={style}>{children}</Animated.View>;

/* Meldungen und Rückfragen */
type Ask = { title: string; text?: string; yes?: string; no?: string; danger?: boolean; done: (b: boolean) => void };
let push: (m: { msg?: string; undo?: [string, () => void]; ask?: Ask }) => void = () => {};
export const toast = (msg: string, undo?: [string, () => void]) => push({ msg, undo });
export const ask = (a: Omit<Ask, 'done'>) => new Promise<boolean>(done => push({ ask: { ...a, done } }));
export function Overlay({ yes, no }: { yes: string; no: string }) {
  const C = useC(), ins = useSafeAreaInsets(), [m, setM] = useState<{ msg: string; undo?: [string, () => void] } | null>(null), [q, setQ] = useState<Ask | null>(null), [open, setOpen] = useState(false), tm = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  push = x => { if (x.ask) { setQ(x.ask); setOpen(true); } else { setM({ msg: x.msg!, undo: x.undo }); clearTimeout(tm.current); tm.current = setTimeout(() => setM(null), x.undo ? 5000 : 3200); } };
  const end = (b: boolean) => { setOpen(false); q?.done(b); };
  return (
    <>
      {m && <Animated.View key={m.msg} entering={FadeInUp.springify().damping(18)} accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, top: ins.top + 10, zIndex: 99, elevation: 20, backgroundColor: C.ink, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Tx v="b" c={C.bg} style={{ flex: 1 }}>{m.msg}</Tx>{m.undo && <Tap hit={12} label={m.undo[0]} onPress={() => { m.undo![1](); setM(null); }}><Tx v="b" c={C.dark ? '#7a5c00' : C.hero}>{m.undo[0]}</Tx></Tap>}</Animated.View>}
      <Sheet open={open} onClose={() => end(false)} title={q?.title}>{q && <View style={{ paddingHorizontal: 18, gap: 10 }}>{!!q.text && <Tx mut style={{ marginBottom: 6 }}>{q.text}</Tx>}<Btn kind={q.danger ? 'go' : 'ink'} title={q.yes ?? yes} onPress={() => end(true)} /><Btn kind="text" title={q.no ?? no} onPress={() => end(false)} /></View>}</Sheet>
    </>
  );
}
