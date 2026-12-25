import { getLocales } from 'expo-localization';
import { I18nManager } from 'react-native';
import T from './core/texts.json';
import { cfg } from './store';
import { day } from './core/logic';
import type { Exercise } from './core/types';
export const LANGS = [['de', 'Deutsch'], ['en', 'English'], ['tr', 'Türkçe'], ['ar', 'العربية'], ['fr', 'Français'], ['es', 'Español']] as const;
const IDS = LANGS.map(l => l[0]) as string[];
export const phoneLang = () => { for (const l of getLocales()) if (l.languageCode && IDS.includes(l.languageCode)) return l.languageCode; return 'en'; };
export const lang = () => cfg().lang || phoneLang();
export type Key = keyof typeof T;
export function t(k: Key, v?: Record<string, string | number>): string {
  const one = v && (v.n === 1 || v.n === '1') ? (T as Record<string, string[]>)[k + '1'] : undefined, row = one ?? (T[k] as string[] | undefined); let s = row ? row[IDS.indexOf(lang())] ?? row[1] : String(k);
  if (v) for (const [a, b] of Object.entries(v)) s = s.split('{' + a + '}').join(String(b));
  return s;
}
export const exName = (e?: Exercise) => (e ? e.names[e.names.length > 1 ? IDS.indexOf(lang()) : 0] : '?');
/** Zahlen immer mit lateinischen Ziffern, wie sie auf den Scheiben stehen. */
const loc = () => (lang() === 'ar' ? 'ar-u-nu-latn' : lang());
const comma = () => !['en', 'ar'].includes(lang());
export const num = (n: number, dec = 2) => { const s = String(Math.round(n * 10 ** dec) / 10 ** dec); return comma() ? s.replace('.', ',') : s; };
export const parseNum = (s: string) => { const n = parseFloat(s.replace(',', '.')); return isFinite(n) ? n : null; };
const fmt = (o: Intl.DateTimeFormatOptions) => (d: string) => { try { return new Intl.DateTimeFormat(loc(), o).format(day(d)); } catch { return d; } };
export const dShort = (d: string) => fmt({ day: 'numeric', month: 'numeric' })(d);
export const dLong = (d: string) => fmt({ weekday: 'short', day: 'numeric', month: 'long' })(d);
export const dFull = (d: string) => fmt({ day: 'numeric', month: 'long', year: 'numeric' })(d);
export const dMonth = (d: string) => fmt({ month: 'long', year: 'numeric' })(d);
export const dDay = (d: string) => fmt({ weekday: 'short' })(d).replace('.', '');
export const kgText = (e: Pick<Exercise, 'art'>, kg: number | null) => (kg == null ? '–' : (e.art === 'belt' && kg >= 0 ? '+' : '') + num(kg) + ' kg');
export const repsText = (r: number | null, max?: number | null) => (r == null ? '–' : max ? `${r}–${max}` : String(r));
export const secText = (s: number | null | undefined) => (s == null ? '–' : s < 60 ? s + ' s' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'));
export const ago = (n: number) => (n <= 0 ? t('today') : n === 1 ? t('yesterday') : t('daysAgo', { n }));
/** Hängt Weltgewicht und Zahlen in arabischem Text links nach rechts zusammen. */
export const ltr = (s: string) => (I18nManager.isRTL || lang() === 'ar' ? '\u2066' + s + '\u2069' : s);
