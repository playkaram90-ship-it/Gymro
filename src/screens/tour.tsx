import React, { useEffect, useState } from 'react';
import { I18nManager, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';
import Svg, { Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { activePlan, setCfg } from '../store';
import { Btn, buzz, Row, Tap, Tx } from '../ui/kit';
import { nav, useBack, type Tab } from '../ui/nav';
import { useC } from '../ui/theme';

/** Kurze Einführung: Jeder Schritt zeigt auf den echten Knopf. Überspringen geht immer. */
type Hole = { x: number; y: number; w: number; h: number; r: number };
export function Tour() {
  const C = useC(), ins = useSafeAreaInsets(), [i, setI] = useState(0), [box, setBox] = useState({ W: 0, H: 0 }), { W, H } = box, plan = !!activePlan()?.days.length;
  const low = H - ins.bottom - 76, cell = (W - 98 - 10) / 5, flip = (h: Hole): Hole => (I18nManager.isRTL ? { ...h, x: W - h.x - h.w } : h);
  const tab = (k: number): Hole => ({ x: 17 + k * cell, y: low, w: cell, h: 66, r: 30 });
  const steps: { title: string; text: string; tab: Tab; hole: Hole }[] = [
    { title: t('tourStart'), text: t('tourStartT'), tab: 'home', hole: flip({ x: 16, y: H - ins.bottom - 160, w: W - 32 - (plan ? 84 : 0), h: 68, r: 20 }) },
    ...(plan ? [{ title: t('tourAuto'), text: t('tourAutoT'), tab: 'home' as Tab, hole: flip({ x: W - 92, y: H - ins.bottom - 160, w: 76, h: 68, r: 20 }) }] : []),
    { title: t('tourTalk'), text: t('tourTalkT'), tab: 'home', hole: { x: W - 78, y: low, w: 66, h: 66, r: 33 } },
    { title: t('tourProgress'), text: t('tourProgressT'), tab: 'progress', hole: tab(1) },
    { title: t('tourCrew'), text: t('tourCrewT'), tab: 'crew', hole: tab(2) },
    { title: t('tourDuel'), text: t('tourDuelT'), tab: 'duel', hole: tab(3) },
    { title: t('tourPlan'), text: t('tourPlanT'), tab: 'plan', hole: tab(4) },
    { title: t('tourMe'), text: t('tourMeT'), tab: 'home', hole: flip({ x: W - 56, y: ins.top + 4, w: 48, h: 48, r: 24 }) },
  ];
  const s = steps[Math.min(i, steps.length - 1)], last = i >= steps.length - 1, end = () => { nav.tab('home'); setCfg({ toured: true }); };
  useEffect(() => { nav.tab(s.tab); }, [i]); useBack(() => { if (i) setI(i - 1); else end(); return true; });
  const p = 6, x = s.hole.x - p, y = s.hole.y - p, w = s.hole.w + 2 * p, h = s.hole.h + 2 * p, r = Math.min(s.hole.r + p, h / 2, w / 2), up = y > H / 2;
  return (
    <View onLayout={e => setBox({ W: e.nativeEvent.layout.width, H: e.nativeEvent.layout.height })} onStartShouldSetResponder={() => true} style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}>
      {W > 0 && <>
        <Animated.View key={i} entering={FadeIn.duration(220)} style={{ position: 'absolute', left: 0, top: 0 }}><Svg width={W} height={H}>
          <Path fillRule="evenodd" fill="#0e0c0b" fillOpacity={0.74} d={`M0 0H${W}V${H}H0Z M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`} />
          <Rect x={x} y={y} width={w} height={h} rx={r} fill="none" stroke="#ffd21f" strokeWidth={3} /></Svg></Animated.View>
        <Animated.View key={'c' + i} entering={FadeInDown.springify().damping(20).stiffness(230)} style={[{ position: 'absolute', left: 16, right: 16, backgroundColor: C.bg, borderRadius: 26, padding: 18, gap: 8 }, up ? { bottom: H - y + 14 } : { top: y + h + 14 }]}>
          <Tx v="s" mut>{t('tourOf', { a: i + 1, b: steps.length })}</Tx><Tx v="h2">{s.title}</Tx><Tx>{s.text}</Tx>
          <Row style={{ justifyContent: 'space-between', marginTop: 6 }}>{last ? <View /> : <Tap testID="tourSkip" label={t('tourSkip')} onPress={end} style={{ minHeight: 52, justifyContent: 'center', paddingHorizontal: 4 }}><Tx v="b" mut>{t('tourSkip')}</Tx></Tap>}<Btn testID="tourNext" kind="ink" title={last ? t('letsGo') : t('tourNext')} onPress={() => { buzz(); if (last) end(); else setI(i + 1); }} style={{ minWidth: 140 }} /></Row>
        </Animated.View></>}
    </View>
  );
}
