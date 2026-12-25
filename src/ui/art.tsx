import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect, Text as SText } from 'react-native-svg';
import type { Art as ArtKind } from '../core/types';
import { plates, type Plate } from '../core/logic';
import { num } from '../i18n';
import { F, INK } from './theme';

/* Die Zeichnungen aus dem Prototyp. Bewegte Scheiben sind eigene Ebenen, damit alles auf dem UI-Thread läuft. */
export const tc = (c: string) => (c === '#ffffff' || c === '#f7b500' || c === '#9a9a9a' || c === '#ffd21f' ? INK : '#ffffff');
const W = 400, H = 260;

export function Disc({ x, y, r, color, label, hub = '#ffd21f' }: { x: number; y: number; r: number; color: string; label: string; hub?: string }) {
  return (
    <G>
      <Circle cx={x + 5} cy={y + 6} r={r} fill={INK} opacity={0.22} />
      <Circle cx={x} cy={y} r={r} fill={color} stroke={INK} strokeWidth={3} />
      <Circle cx={x} cy={y} r={r * 0.72} fill="none" stroke={tc(color)} opacity={0.35} strokeWidth={2} />
      <Circle cx={x} cy={y} r={r * 0.16} fill={hub} stroke={INK} strokeWidth={3} />
      <SText x={x} y={y + r * 0.58} textAnchor="middle" fontSize={Math.max(r * 0.34, 12)} fontFamily={F.b} fill={tc(color)}>{label}</SText>
    </G>
  );
}
export function Links({ to, x = 200 }: { to: number; x?: number }) {
  const o = []; for (let y = -14, i = 0; y < to; y += 17, i++) o.push(<Ellipse key={i} cx={x} cy={y + 9} rx={i % 2 ? 4 : 9} ry={12} fill="none" stroke={INK} strokeWidth={5} />);
  return <>{o}</>;
}
function BarPlate({ p, w }: { p: Plate; w: number }) {
  const h = p[2] * 2;
  return <Svg width="100%" height="100%" viewBox={`-2 -2 ${w + 4} ${h + 4}`}><Rect x={0} y={0} width={w} height={h} rx={5} fill={p[1]} stroke={INK} strokeWidth={3} /><G transform={`translate(${w / 2 + 5} ${h / 2}) rotate(-90)`}><SText textAnchor="middle" fontSize={15} fontFamily={F.b} fill={tc(p[1])}>{num(p[0])}</SText></G></Svg>;
}
type Piece = { key: string; x: number; y: number; w: number; h: number; dx: number; el: React.ReactNode };
function pieces(art: ArtKind, v: number, bar: number): Piece[] {
  if (art === 'bar') {
    let x = 118; const o: Piece[] = [];
    plates(Math.max(0, (v - bar) / 2)).slice(0, 6).forEach((p, i) => { const w = p[0] >= 10 ? 23 : 15; x -= w + 2; [x, W - x - w].forEach((X, s) => o.push({ key: `${i}/${p[0]}/${s}`, x: X - 2, y: 130 - p[2] - 2, w: w + 4, h: p[2] * 2 + 4, dx: s ? 70 : -70, el: <BarPlate p={p} w={w} /> })); });
    return o;
  }
  if (art === 'belt' || art === 'side') {
    const ps = plates(Math.abs(v)).slice(0, 5), R = ps.map(p => p[2] * 0.88), f = Math.min(1, 384 / (R.reduce((a, r) => a + 2 * r, 0) || 1)); let x = 200 - (R.reduce((a, r) => a + 2 * r, 0) * f) / 2;
    return ps.map((p, i) => { const r = R[i] * f, b = { key: `${i}/${p[0]}`, x: x - 2, y: 166 - r - 2, w: 2 * r + 10, h: 2 * r + 10, dx: 80, el: <Svg width="100%" height="100%" viewBox={`${-r - 2} ${-r - 2} ${2 * r + 10} ${2 * r + 10}`}><Disc x={0} y={0} r={r} color={p[1]} label={num(p[0])} /></Svg> }; x += 2 * r; return b; });
  }
  return [];
}
function Base({ art, v, bar, n }: { art: ArtKind; v: number; bar: number; n: number }) {
  if (art === 'bar') return <><Rect x={6} y={126} width={388} height={9} rx={4} fill="#77716a" stroke={INK} strokeWidth={2} /><Rect x={6} y={129} width={388} height={2} fill="#fff" opacity={0.6} /></>;
  if (art === 'belt') return <><Links to={n === 1 ? 110 : 88} />{!n && <Circle cx={200} cy={118} r={14} fill="none" stroke={INK} strokeWidth={6} />}</>;
  if (art === 'side') return n ? null : <Circle cx={200} cy={166} r={60} fill="none" stroke={INK} strokeWidth={3} strokeDasharray="7 7" />;
  if (art === 'db') return (
    <><Rect x={130} y={116} width={140} height={28} rx={10} fill="#8c857d" stroke={INK} strokeWidth={3} />
      {Array.from({ length: 12 }, (_, i) => <Path key={i} d={`M${150 + i * 9} 118v24`} stroke={INK} opacity={0.45} strokeWidth={2} />)}
      {[84, 316].map(x => <G key={x}><Path d={`M${x - 48} 82l18-22h60l18 22v96l-18 22h-60l-18-22z`} fill={INK} /><Path d={`M${x - 48} 82l18-22h60l18 22z`} fill="#4a4641" /><SText x={x} y={148} textAnchor="middle" fontSize={v >= 100 || !Number.isInteger(v) ? 38 : 50} fontFamily={F.b} fill="#ffd21f">{num(v)}</SText></G>)}</>
  );
  if (art === 'stack') {
    const c = 12, max = Math.max(60, Math.ceil(v / 60) * 60), on = v > 0 ? Math.max(1, Math.round((v / max) * c)) : 0;
    return <><Path d="M120 6v250M280 6v250" stroke="#77716a" strokeWidth={8} /><Path d="M200 0v26" stroke={INK} strokeWidth={5} />{Array.from({ length: c }, (_, i) => <Rect key={i} x={104} y={24 + i * 19} width={192} height={17} rx={3} fill={i < on ? INK : '#fff'} stroke={INK} strokeWidth={2} />)}</>;
  }
  return <>{Array.from({ length: Math.min(Math.max(0, v), 25) }, (_, i) => { const g = Math.floor(i / 5), k = i % 5, x = 34 + g * 72 + (v <= 10 ? 100 : 0), y = 84; return k < 4 ? <Path key={i} d={`M${x + k * 13} ${y}l-3 88`} stroke={INK} strokeWidth={7} strokeLinecap="round" /> : <Path key={i} d={`M${x - 12} ${y + 70}l66-52`} stroke="#cf1b2b" strokeWidth={7} strokeLinecap="round" />; })}</>;
}
/** Kleine unbewegte Fassung für Listen. */
export const ArtStill = React.memo(function ArtStill({ art, v, bar = 20, height = 46, width }: { art: ArtKind; v: number; bar?: number; height?: number; width?: number }) {
  const ps = pieces(art, v, bar), n = ps.length;
  return (
    <Svg height={height} width={width ?? (height * W) / H} viewBox={`0 0 ${W} ${H}`}>
      <Base art={art} v={v} bar={bar} n={n} />
      {art === 'bar' ? <>{plates(Math.max(0, (v - bar) / 2)).slice(0, 6).reduce<{ x: number; o: React.ReactNode[] }>((a, p, i) => { const w = p[0] >= 10 ? 23 : 15, x = a.x - w - 2; for (const X of [x, W - x - w]) a.o.push(<Rect key={i + '/' + X} x={X} y={130 - p[2]} width={w} height={p[2] * 2} rx={5} fill={p[1]} stroke={INK} strokeWidth={3} />); return { x, o: a.o }; }, { x: 118, o: [] }).o}{[120, 268].map(x => <Rect key={x} x={x} y={114} width={12} height={33} rx={3} fill={INK} />)}</>
        : n > 0 && (() => { const q = plates(Math.abs(v)).slice(0, 5); return ps.map((p, i) => <Disc key={p.key} x={p.x + 2 + (p.w - 10) / 2} y={166} r={(p.w - 10) / 2} color={q[i][1]} label={num(q[i][0])} />); })()}
    </Svg>
  );
});
function Slide({ s, p, enter, leave }: { s: number; p: Piece; enter: boolean; leave?: boolean }) {
  const calm = useReducedMotion(), v = useSharedValue(enter && !leave ? 0 : 1);
  useEffect(() => { v.value = leave ? withTiming(0, { duration: calm ? 100 : 220, easing: Easing.in(Easing.quad) }) : calm ? withTiming(1, { duration: 120 }) : withSpring(1, { damping: 11, stiffness: 190, mass: 0.7 }); }, []);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 1.6), transform: calm ? [] : [{ translateX: (1 - v.value) * p.dx * s }] }));
  return <Animated.View style={[{ position: 'absolute', left: p.x * s, top: p.y * s, width: p.w * s, height: p.h * s }, a]}>{p.el}</Animated.View>;
}
/** Große bewegte Fassung. Füllt den Platz, den sie bekommt. */
export function ArtLive({ art, v, bar = 20, label }: { art: ArtKind; v: number; bar?: number; label: string }) {
  const [box, setBox] = useState({ w: 0, h: 0 }), s = Math.min(box.w / W, box.h / H), now = useMemo(() => pieces(art, v, bar), [art, v, bar]);
  const prev = useRef<Piece[] | null>(null), first = useRef(true), [ghost, setGhost] = useState<Piece[]>([]), sw = useSharedValue(0), calm = useReducedMotion(), pin = useSharedValue(0);
  const max = Math.max(60, Math.ceil(v / 60) * 60), on = v > 0 ? Math.max(1, Math.round((v / max) * 12)) : 0;
  useEffect(() => { pin.value = first.current || calm ? on : withSpring(on, { damping: 13, stiffness: 200 }); }, [on]);
  useEffect(() => {
    const old = prev.current; prev.current = now;
    if (old && old !== now) {
      const g = old.filter(o => !now.some(n => n.key === o.key)); setGhost(g);
      if (art === 'belt' && !calm) sw.value = withSequence(withTiming(3.2, { duration: 220 }), withTiming(-2.2, { duration: 330 }), withTiming(1.1, { duration: 320 }), withTiming(0, { duration: 300 }));
      const t = setTimeout(() => setGhost([]), 260); return () => clearTimeout(t);
    }
    first.current = false;
  }, [now]);
  const swing = useAnimatedStyle(() => ({ transform: [{ rotate: sw.value + 'deg' }] })), pinA = useAnimatedStyle(() => ({ transform: [{ translateY: (14 + pin.value * 19) * s }] }));
  const fresh = !first.current;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ flex: 1, alignItems: 'center', justifyContent: 'center', direction: 'ltr' }} onLayout={(e: LayoutChangeEvent) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
      {s > 0 && (
        <Animated.View style={[{ width: W * s, height: H * s, transformOrigin: '50% 0%' }, swing]}>
          <Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${W} ${H}`}><Base art={art} v={v} bar={bar} n={now.length} /></Svg>
          {ghost.map(p => <Slide key={'g' + p.key} s={s} p={p} enter={false} leave />)}
          {now.map(p => <Slide key={p.key} s={s} p={p} enter={fresh} />)}
          {art === 'bar' && [120, 268].map(x => <View key={x} style={{ position: 'absolute', left: x * s, top: 114 * s, width: 12 * s, height: 33 * s, borderRadius: 3 * s, backgroundColor: INK }} />)}
          {art === 'stack' && on > 0 && <Animated.View style={[{ position: 'absolute', left: 284 * s, top: -13 * s, width: 66 * s, height: 26 * s }, pinA]}><Svg width="100%" height="100%" viewBox="0 0 66 26"><Path d="M2 13h42" stroke="#cf1b2b" strokeWidth={7} /><Circle cx={52} cy={13} r={11} fill="#cf1b2b" stroke={INK} strokeWidth={3} /></Svg></Animated.View>}
        </Animated.View>
      )}
    </View>
  );
}

/* Kreidestriche für fertige Sätze */
function Stroke({ i, fresh, color }: { i: number; fresh: boolean; color: string }) {
  const v = useSharedValue(fresh ? 0 : 1); useEffect(() => { v.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.quad) }); }, []);
  const a = useAnimatedStyle(() => ({ transform: [{ rotate: '4deg' }, { scaleY: v.value }] }));
  return <Animated.View style={[{ position: 'absolute', left: 6 + i * 17, top: 3, width: 7, height: 44, borderRadius: 4, backgroundColor: color, transformOrigin: '50% 0%' }, a]} />;
}
export function Tally({ done, goal, color = INK, label }: { done: number; goal: number; color?: string; label: string }) {
  const start = useRef(done), n = Math.max(done, goal), many = Math.min(n, 12);
  return (
    <View accessible accessibilityLabel={label} style={{ direction: 'ltr', width: many * 17 + 8, height: 50 }}>
      {Array.from({ length: many }, (_, i) => <View key={i} style={{ position: 'absolute', left: 6 + i * 17, top: 3, width: 7, height: 44, borderRadius: 4, backgroundColor: color, opacity: 0.16, transform: [{ rotate: '4deg' }] }} />)}
      {Array.from({ length: Math.min(done, 12) }, (_, i) => <Stroke key={i} i={i} fresh={i >= start.current} color={color} />)}
    </View>
  );
}

/* Rekord: Scheiben fallen, Kreide staubt, die Zahl zählt hoch */
function Fall({ i, y, p, s }: { i: number; y: number; p: Plate; s: number }) {
  const v = useSharedValue(-360), c = p[1] === '#cf1b2b' ? '#ffd21f' : p[1];
  useEffect(() => { v.value = withDelay(i * 120, withSequence(withTiming(0, { duration: 330, easing: Easing.in(Easing.quad) }), withTiming(-9, { duration: 60 }), withTiming(0, { duration: 70 }))); }, []);
  const a = useAnimatedStyle(() => ({ transform: [{ translateY: v.value * s }] }));
  return <Animated.View style={[{ position: 'absolute', left: (200 - p[2] * 1.5) * s, top: y * s, width: p[2] * 3 * s, height: 29 * s, borderRadius: 7 * s, backgroundColor: c, borderWidth: 3, borderColor: INK, alignItems: 'center', justifyContent: 'center' }, a]}><Text allowFontScaling={false} style={{ fontFamily: F.b, fontSize: 18 * s, lineHeight: 21 * s, color: tc(c) }}>{p[0] ? num(p[0]) : ''}</Text></Animated.View>;
}
function Dust({ i, s }: { i: number; s: number }) {
  const v = useSharedValue(0), side = i % 2 ? 1 : -1, far = 60 + i * 22;
  useEffect(() => { v.value = withDelay(330 + (i % 3) * 90, withTiming(1, { duration: 800, easing: Easing.out(Easing.cubic) })); }, []);
  const a = useAnimatedStyle(() => ({ opacity: v.value ? (1 - v.value) * 0.85 : 0, transform: [{ translateX: side * far * v.value * s }, { translateY: -(12 + i * 5) * v.value * s }, { scale: 0.4 + v.value * 1.5 }] }));
  return <Animated.View style={[{ position: 'absolute', left: 178 * s, top: 214 * s, width: 44 * s, height: 26 * s, borderRadius: 20 * s, backgroundColor: '#fff' }, a]} />;
}
export function RecordArt({ weight, w = 330 }: { weight: Plate[]; w?: number }) {
  const s = w / W, calm = useReducedMotion(), ps = weight.slice(0, 6);
  return (
    <View style={{ width: w, height: 270 * s, direction: 'ltr' }}>
      {!calm && Array.from({ length: 8 }, (_, i) => <Dust key={i} i={i} s={s} />)}
      <View style={{ position: 'absolute', left: 10 * s, right: 10 * s, top: 236 * s, height: 8 * s, borderRadius: 4 * s, backgroundColor: INK }} />
      {ps.map((p, i) => <Fall key={i} i={i} y={236 - 31 * (i + 1)} p={p} s={s} />)}
    </View>
  );
}
export function CountUp({ from, to, step, fmt, style, ms = 850 }: { from: number; to: number; step: number; fmt: (n: number) => string; style: object; ms?: number }) {
  const calm = useReducedMotion(), [n, setN] = useState(calm ? to : from);
  useEffect(() => { if (calm) { setN(to); return; } let id = 0; const t0 = Date.now(), f = () => { const t = Math.min(1, (Date.now() - t0) / ms), e = 1 - (1 - t) ** 3; setN(t === 1 ? to : Math.round((from + (to - from) * e) / step) * step); if (t < 1) id = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(id); }, [from, to]);
  return <Text allowFontScaling={false} numberOfLines={1} adjustsFontSizeToFit style={style}>{fmt(n)}</Text>;
}

/* Wochenziel: Scheiben an der Kette */
const WEEK = ['#cf1b2b', '#1450c8', '#f7b500', '#138a4b', '#ffffff', '#161412', '#9a9a9a'];
export function WeekChain({ done, goal, label }: { done: string[]; goal: number; label: string }) {
  const n = Math.min(7, Math.max(goal, done.length, 1)), r = Math.min(47, 190 / n), d = Math.min(98.7, (W - 2 * r - 8) / Math.max(1, n - 1)), x0 = 200 - (d * (n - 1)) / 2, [w, setW] = useState(0), s = w / W;
  return (
    <View accessible accessibilityLabel={label} onLayout={e => setW(e.nativeEvent.layout.width)} style={{ direction: 'ltr', height: s * 186 || 150 }}>
      {s > 0 && <><Svg style={StyleSheet.absoluteFill} viewBox={`0 0 ${W} 186`}><Links to={130 - r - 2} />{n > 1 && <Path d={`M${x0} 130H${x0 + d * (n - 1)}`} stroke={INK} strokeWidth={5} />}{Array.from({ length: n }, (_, i) => <Circle key={i} cx={x0 + i * d} cy={130} r={r - 1} fill={i < goal ? '#00000010' : 'none'} stroke={INK} strokeWidth={3} strokeDasharray="7 7" />)}</Svg>
        {done.slice(0, 7).map((t, i) => <Drop key={i + t} i={i} style={{ position: 'absolute', left: (x0 + i * d - r - 2) * s, top: (130 - r - 2) * s, width: (2 * r + 10) * s, height: (2 * r + 10) * s }}><Svg width="100%" height="100%" viewBox={`${-r - 2} ${-r - 2} ${2 * r + 10} ${2 * r + 10}`}><Disc x={0} y={0} r={r} color={WEEK[i]} label={t} /></Svg></Drop>)}</>}
    </View>
  );
}
function Drop({ i, children, style }: { i: number; children: React.ReactNode; style: object }) {
  const v = useSharedValue(0), calm = useReducedMotion(); useEffect(() => { v.value = withDelay(120 + i * 90, calm ? withTiming(1) : withSpring(1, { damping: 9, stiffness: 170, mass: 0.7 })); }, []);
  const a = useAnimatedStyle(() => ({ opacity: Math.min(1, v.value * 2), transform: [{ scale: 0.4 + 0.6 * v.value }, { rotate: (1 - v.value) * -80 + 'deg' }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/** Zwei Kurzhanteln drücken gegeneinander, die stärkere schiebt. share: Anteil links, 0 bis 1. */
export function Push({ share, a, b, height = 120 }: { share: number; a: string; b: string; height?: number }) {
  const [w, setW] = useState(0), v = useSharedValue(0.5), j = useSharedValue(0), calm = useReducedMotion(), size = height * 1.06;
  useEffect(() => { v.value = calm ? share : withDelay(250, withSpring(0.5 + (share - 0.5) * 0.9, { damping: 9, stiffness: 45, mass: 1.4 })); if (!calm) j.value = withDelay(100, withSequence(...Array.from({ length: 8 }, (_, i) => withTiming(i % 2 ? 2.5 : -2.5, { duration: 55 })), withTiming(0, { duration: 60 }))); }, [share]);
  const l = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, Math.min(w, v.value * w)) - size + 4 }, { translateY: j.value }] })), r = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(0, Math.min(w, v.value * w)) - 4 }, { translateY: -j.value }] }));
  const f = useAnimatedStyle(() => ({ transform: [{ translateX: v.value * w - w }] }));
  const Bell = ({ c, t }: { c: string; t: string }) => <Svg width={size} height={height} viewBox="0 -22 150 142"><Rect x={40} y={50} width={70} height={20} rx={7} fill="#8c857d" stroke={INK} strokeWidth={3} />{[4, 98].map(x => <G key={x}><Path d={`M${x} 32l10-14h28l10 14v56l-10 14h-28l-10-14z`} fill={c} stroke={INK} strokeWidth={3} /></G>)}<SText x={75} y={4} fontFamily={F.b} fontSize={22} textAnchor="middle" fill="#fff">{t}</SText></Svg>;
  return (
    <View onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height, overflow: 'hidden', direction: 'ltr' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 8, borderRadius: 4, backgroundColor: 'rgba(0,0,0,.35)', overflow: 'hidden' }}><Animated.View style={[{ height: 8, width: '100%', backgroundColor: '#ffd21f' }, f]} /></View>
      {w > 0 && <><Animated.View style={[{ position: 'absolute' }, l]}><Bell c="#ffd21f" t={a} /></Animated.View><Animated.View style={[{ position: 'absolute' }, r]}><Bell c="#1450c8" t={b} /></Animated.View></>}
    </View>
  );
}
