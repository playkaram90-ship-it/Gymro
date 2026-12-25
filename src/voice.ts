import { PermissionsAndroid, Platform } from 'react-native';
import { getLocales } from 'expo-localization';
import N from '../modules/gymro-native';
import { lang } from './i18n';
/** Zuhören und vorlesen. Die Spracherkennung macht das Handy, die App bekommt nur den Text. */
export type VoiceEvent = { type: 'part' | 'final' | 'level' | 'error' | 'spoken'; text?: string; level?: number };
const TAG: Record<string, string> = { de: 'de-DE', en: 'en-US', tr: 'tr-TR', ar: 'ar-SA', fr: 'fr-FR', es: 'es-ES' };
const tag = () => { const l = getLocales().find(x => x.languageCode === lang()); return l?.regionCode ? `${lang()}-${l.regionCode}` : TAG[lang()]; };
const subs = new Set<(e: VoiceEvent) => void>(), emit = (e: VoiceEvent) => subs.forEach(f => f(e)); let wired = false, web: any = null;
export function onVoice(f: (e: VoiceEvent) => void) { if (!wired && N) { wired = true; N.addListener('onVoice', emit); } subs.add(f); return () => { subs.delete(f); }; }
const Web = () => (Platform.OS === 'web' ? (globalThis as any).SpeechRecognition ?? (globalThis as any).webkitSpeechRecognition : undefined);
export const canListen = () => (N ? N.voiceAvailable() : !!Web());
export async function micAllowed() { if (Platform.OS !== 'android') return true; return (await PermissionsAndroid.request('android.permission.RECORD_AUDIO')) === 'granted'; }
export function listen() {
  if (N) return N.voiceStart(tag()); const W = Web(); if (!W) return emit({ type: 'error', text: 'none' }); web?.abort?.(); const r = (web = new W()); r.lang = tag(); r.interimResults = true;
  r.onresult = (e: any) => { const x = e.results[e.results.length - 1]; emit({ type: x.isFinal ? 'final' : 'part', text: x[0].transcript }); }; r.onerror = (e: any) => emit({ type: 'error', text: e.error === 'no-speech' ? 'silence' : 'fail' }); r.start();
}
/** true: das bisher Gehörte noch auswerten. */
export function quiet(finish = false) { if (N) return finish ? N.voiceFinish() : N.voiceStop(); if (web) { if (finish) web.stop?.(); else { web.onresult = web.onerror = null; web.abort?.(); web = null; } } }
export function speak(s: string) { if (N) N.voiceSpeak(s, tag()); else setTimeout(() => emit({ type: 'spoken' }), 50); }
