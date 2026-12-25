import React, { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as A from '../actions';
import { addDays, monday, streak } from '../core/logic';
import type { Exercise } from '../core/types';
import { ago, dDay, exName, kgText, ltr, repsText, secText, t } from '../i18n';
import { activePlan, all, cfg, ex, getLive, today, trainings, useStore, weekDates } from '../store';
import { ArtStill, WeekChain } from '../ui/art';
import * as I from '../ui/icons';
import { Btn, buzz, Chip, IconBtn, In, Row, Tap, Tx } from '../ui/kit';
import { nav } from '../ui/nav';
import { INK, useC } from '../ui/theme';
import { cloudDuels, useCloud } from '../cloud';

export const Pic = ({ e, v, size = 46 }: { e: Exercise; v: number | null; size?: number }) => { const C = useC(); return <View style={{ backgroundColor: C.hero, borderRadius: 14, padding: 5, width: size * 1.54 + 10, alignItems: 'center' }}><ArtStill art={e.art} v={e.art === 'body' ? Math.min(v ?? 5, 10) : v ?? 0} bar={e.bar} height={size} /></View>; };
export default function Home() {
  useStore(); const C = useC(), ins = useSafeAreaInsets(), plan = activePlan(), rank = A.ranked(), [pick, setPick] = useState<string | null>(null), live = getLive();
  const dates = weekDates(), goal = cfg().goal, wk = A.planWeek(), best = rank[0], day = plan?.days.find(d => d.id === pick) ?? plan?.days[best?.i ?? 0], r = rank.find(x => plan?.days[x.i]?.id === day?.id), st = streak(trainings().map(w => w.date), goal, all('pause'), today()), off = all('pause').find(p => p.from <= today() && p.to >= today());
  useCloud();
  const go = () => { if (!live) A.startWorkout(day); nav.push('live'); }, items = day ? A.dayItems(day) : [], duels = cloudDuels();
  const why = off ? t('pauseNow', { d: ago(0) }) : !r ? '' : r.offer ? t('offer') : r.since == null ? t('firstTime') : r.i === best?.i ? t('longest', { d: ago(r.since) }) : t('wasOn', { d: ago(r.since) });
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: ins.bottom + 190 }}>
        <View style={{ backgroundColor: C.hero, paddingTop: ins.top, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, paddingBottom: 20, paddingHorizontal: 18, overflow: 'hidden' }}>
          <View style={{ position: 'absolute', zIndex: 2, right: 8, top: ins.top + 4 }}><IconBtn label={t('settings')} icon={<I.Gear color={INK} size={25} />} onPress={() => nav.push('settings')} /></View>
          <View style={{ position: 'absolute', zIndex: 2, left: 8, top: ins.top + 4 }}><IconBtn label={t('timer')} icon={<I.Timer color={INK} size={25} />} onPress={() => nav.push('timer')} /></View>
          <WeekChain done={dates.map(d => (d === today() ? t('todayS') : dDay(d)))} goal={goal} label={t('weekOf', { n: dates.length, g: goal })} />
          <Row style={{ justifyContent: 'space-between', marginTop: 4 }}><Tx v="b" c={INK}>{t('weekOf', { n: dates.length, g: goal })}</Tx>{st > 0 ? <Row style={{ gap: 4 }}><I.Flame color={INK} size={18} /><Tx v="b" c={INK}>{t('weeksRow', { n: st })}</Tx></Row> : wk ? <Tx v="b" c={INK}>{t('planWeek', { a: wk.w, b: wk.of })}</Tx> : null}</Row>
          {wk?.light && <Tx v="s" c={INK}>{t('lightWeek')}</Tx>}{wk?.test && <Tx v="s" c={INK}>{t('testWeek')}</Tx>}
          <Animated.View key={live ? 'l' : day?.id} entering={FadeIn.duration(260)}>
            <Tx v="h1" c={INK} numberOfLines={2} adjustsFontSizeToFit style={{ fontSize: 58, lineHeight: 70, marginTop: 12 }}>{live ? live.day ?? t('freeWorkout') : day?.name ?? t('noPlan')}</Tx>
            {(live || why || !day) && <Tx c={INK} style={{ marginTop: 6 }}>{live ? t('running') : day ? why : t('noPlanText')}</Tx>}
          </Animated.View>
          {!live && !!plan && plan.days.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -18, marginTop: 16 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 8 }}>{rank.map(x => { const d = plan.days[x.i]; return <Chip key={d.id} dark={INK} title={d.name} on={d.id === day?.id} onPress={() => setPick(d.id)} />; })}</ScrollView>}
        </View>
        {duels.length > 0 && <Tap label={t('duels')} onPress={() => nav.tab('duel')} style={{ margin: 16, marginBottom: 0, borderRadius: 20, backgroundColor: '#cf1b2b', padding: 16, flexDirection: 'row', gap: 12, alignItems: 'center' }}><I.Swords color="#fff" /><Tx v="b" c="#fff" style={{ flex: 1 }}>{t('duelsOn', { n: duels.length })}</Tx><I.Go color="#fff" /></Tap>}
        {!live && items.map((x, i) => { const e = ex(x.ex); if (!e) return null; const s = A.suggest(x.ex, x.lo, x.hi, x.kg), b = A.bestSet(x.ex), l = s.last?.sets.find(q => q.type !== 'w'); return (
          <In key={day!.id + x.id} i={i}><Tap label={exName(e)} scale={0.985} onPress={() => nav.push('exercise', { id: x.ex })} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingHorizontal: 18, borderBottomWidth: 1, borderColor: C.line }}>
            <Pic e={e} v={e.art === 'body' ? x.hi ?? 5 : s.kg} />
            <View style={{ flex: 1 }}><Tx v="b">{exName(e)}</Tx><Tx v="s" mut>{x.sets} × {x.lo ?? '–'}{x.hi && x.hi !== x.lo ? '–' + x.hi : ''}{e.hold ? ' s' : ''}{x.ss ? ` · ${t('superset')}` : ''}</Tx>
              {s.why === 'up' ? <Tx v="s" c={C.red}>{A.whyText(x.ex, s)}</Tx> : l ? <Tx v="s" mut numberOfLines={1}>{t('lastTime')} {ltr(A.setText(e, l))}{b && b.id !== l.id ? ` · ${t('best')} ${ltr(A.setText(e, b))}` : ''}</Tx> : null}</View>
            <Tx v="num" style={{ writingDirection: 'ltr' }}>{e.hold ? secText(s.sec) : e.art === 'body' ? `${repsText(s.reps(0))}×` : kgText(e, s.kg)}</Tx>
          </Tap></In>); })}
        <View style={{ padding: 18, gap: 10 }}>
          {!plan && <><Btn kind="ink" title={t('getPlan')} onPress={() => nav.push('templates')} /><Btn title={t('importData')} onPress={() => nav.push('data')} /></>}
          {!live && !!plan && <Btn kind="line" title={t('freeWorkout')} icon={<I.Plus color={C.ink} size={20} />} onPress={() => { A.startWorkout(); nav.push('live'); }} />}
        </View>
      </ScrollView>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom: ins.bottom + 92, flexDirection: 'row', gap: 8 }}><Btn testID="start" kind="go" size="l" title={live ? t('resume') : plan ? t('startWorkout') : t('freeWorkout')} onPress={go} style={{ flex: 1, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 8 }} />{(live ? live.items.length > 0 : items.length > 0) && <Tap testID="auto" label={t('auto2')} onPress={() => { buzz(); if (live?.auto) nav.push('live'); else nav.push('auto', { day: day?.id }); }} style={{ width: 76, height: 68, borderRadius: 20, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', gap: 2, elevation: 8, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 14, shadowOffset: { width: 0, height: 6 } }}><I.Timer color={C.bg} size={24} strokeWidth={2.4} /><Tx v="s" c={C.bg} numberOfLines={1} maxFontSizeMultiplier={1} style={{ fontFamily: 'Barlow_600SemiBold', fontSize: 13, lineHeight: 17 }}>{t('auto2')}</Tx></Tap>}</View>
    </View>
  );
}
void addDays; void monday;
