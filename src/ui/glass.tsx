import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { GlassTarget, GlassView } from '../../modules/gymro-native/glass';
import { buzz, Tap } from './kit';
import { INK, useC } from './theme';
/* Glas: Was dahinter liegt, wird echt weichgezeichnet (ab Android 12). Ältere Handys zeigen eine ruhige, fast deckende Fläche. */
/** content liegt hinter dem Glas, children ist das Glas selbst. */
export const GlassStage = ({ content, children }: { content: React.ReactNode; children: React.ReactNode }) => <><GlassTarget style={{ flex: 1 }}>{content}</GlassTarget>{children}</>;
const OLD = Platform.OS === 'android' && Number(Platform.Version) < 31;
export function Glass({ r, style, children }: { r: number; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  const C = useC(), fill = { position: 'absolute' as const, left: 0, right: 0, top: 0, bottom: 0, borderRadius: r };
  return (
    <View style={[{ borderRadius: r, boxShadow: `0px 6px 22px rgba(0,0,0,${C.dark ? 0.5 : 0.2}), 0px 0px 1px rgba(0,0,0,${C.dark ? 0.6 : 0.35})` }, style]}>
      <View style={[fill, { overflow: 'hidden' }]}>
        {!OLD && <GlassView radius={r} style={fill} />}
        <View style={[fill, { backgroundColor: C.dark ? `rgba(34,31,29,${OLD ? 0.96 : 0.62})` : `rgba(255,255,255,${OLD ? 0.97 : 0.62})` }]} />
        {/* Lichtkante: oben hell, unten kaum */}
        <View style={[fill, { borderWidth: 1.2, borderColor: C.dark ? 'rgba(255,255,255,.14)' : 'rgba(255,255,255,.9)', borderTopColor: C.dark ? 'rgba(255,255,255,.34)' : '#ffffff', borderBottomColor: C.dark ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.10)' }]} />
      </View>
      {children}
    </View>
  );
}
type Item = { k: string; title: string; Icon: React.ComponentType<{ color: string; size: number; strokeWidth: number }> };
const Cell = React.memo(function Cell({ it, i, x, on, held, pick }: { it: Item; i: number; x: SharedValue<number>; on: boolean; held: SharedValue<number>; pick: (i: number) => void }) {
  const C = useC(), c = on ? INK : C.dark ? '#f1ece5' : '#3f3a35';
  // Unter der Linse wird das Symbol größer
  const a = useAnimatedStyle(() => { const n = Math.max(0, 1 - Math.abs(x.value - i)); return { transform: [{ scale: 1 + n * (0.04 + held.value * 0.14) }] }; });
  return <View style={{ flex: 1 }}><Tap role="tab" label={it.title} selected={on} scale={0.94} onPress={() => pick(i)} style={{ height: 56 }}><Animated.View style={[{ height: 56, alignItems: 'center', justifyContent: 'center', gap: 2 }, a]}><it.Icon color={c} size={23} strokeWidth={2.4} /><Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: 'Barlow_600SemiBold', fontSize: 11.5, lineHeight: 15, color: c, paddingHorizontal: 1 }}>{it.title}</Text></Animated.View></Tap></View>;
});
/** Leiste mit Glas-Linse. Tippen, oder den Finger drauflegen und zur Seite ziehen. */
export function GlassBar({ items, value, onChange }: { items: Item[]; value: string; onChange: (k: string) => void }) {
  const C = useC(), n = items.length, i = Math.max(0, items.findIndex(x => x.k === value)), [w, setW] = useState(0), one = w ? (w - 10) / n : 0, x = useSharedValue(i), held = useSharedValue(0), v = useSharedValue(0), near = useSharedValue(i), calm = useReducedMotion();
  const [hot, setHot] = useState<number | null>(null), drag = useRef(0), tap = (k: number) => { if (Date.now() - drag.current > 300) go(k); }, go = (k: number) => { setHot(null); buzz(); if (items[k].k !== value) onChange(items[k].k); };
  useEffect(() => { near.value = i; x.value = calm ? i : withSpring(i, { damping: 17, stiffness: 230, mass: 0.7 }); }, [i, calm]);
  // Die Geste bleibt beim Neuzeichnen dieselbe, sonst bricht das Ziehen ab
  const over = (k: number) => { buzz(); setHot(k); }, end = useRef(go); end.current = go; const fin = (k: number) => { drag.current = Date.now(); end.current(k); };
  const pan = useMemo(() => Gesture.Pan().activeOffsetX([-8, 8]).failOffsetY([-28, 28]).onStart(() => { held.value = withSpring(1, { damping: 15, stiffness: 260 }); })
    .onUpdate(e => { x.value = Math.max(-0.12, Math.min(n - 0.88, (e.x - 5) / Math.max(1, one) - 0.5)); v.value = Math.min(1, Math.abs(e.velocityX) / 1600); const k = Math.max(0, Math.min(n - 1, Math.round(x.value))); if (k !== near.value) { near.value = k; runOnJS(over)(k); } })
    .onFinalize((_e, ok) => { held.value = withSpring(0, { damping: 14, stiffness: 220 }); v.value = withSpring(0); if (ok) { x.value = withSpring(near.value, { damping: 16, stiffness: 230, mass: 0.7 }); runOnJS(fin)(near.value); } }), [one, n]);
  // Beim Ziehen hebt sich die Linse über den Rand und zieht sich in Bewegungsrichtung lang
  const lens = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * one }, { scaleX: 1 + held.value * 0.1 + v.value * 0.16 }, { scaleY: 1 + held.value * 0.13 - v.value * 0.08 }] }));
  const sel = hot ?? i;
  return (
    <GestureDetector gesture={pan}><View accessibilityRole="tablist" collapsable={false} style={{ flex: 1, direction: 'ltr' }}><Glass r={33} style={{ padding: 5 }}>
      <View onLayout={e => setW(e.nativeEvent.layout.width + 10)} style={{ flexDirection: 'row' }}>
        {one > 0 && <Animated.View style={[{ position: 'absolute', left: 0, top: 0, bottom: 0, width: one, borderRadius: 28, backgroundColor: C.dark ? 'rgba(240,192,0,.94)' : 'rgba(255,210,31,.92)', borderWidth: 1.2, borderColor: 'rgba(255,255,255,.35)', borderTopColor: 'rgba(255,255,255,.85)', borderBottomColor: 'rgba(120,80,0,.18)' }, lens]} />}
        {items.map((it, k) => <Cell key={it.k} it={it} i={k} x={x} on={sel === k} held={held} pick={tap} />)}
      </View></Glass></View></GestureDetector>
  );
}
