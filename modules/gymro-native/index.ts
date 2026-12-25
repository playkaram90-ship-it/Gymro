import { requireOptionalNativeModule } from 'expo-modules-core';
export type TimerJson = { start: number; phases: { kind: string; title: string; text: string; end: number }[]; [k: string]: unknown };
type N = {
  startTimer(s: string): boolean; stopTimer(): void; plusTimer(): void; skipTimer(): void; getTimer(): string | null;
  setWidget(top: string, title: string, sub: string): void;
  mediaAllowed(): boolean; nowPlaying(): { title: string; artist: string; app: string } | null; openMediaSettings(): void; openAppSettings(): void;
  healthAvailable(): boolean; healthGranted(): Promise<string[]>; healthRead(): Promise<{ sleepHours?: number; weightKg?: number; weightDate?: string; steps?: number; restingPulse?: number }>; healthRequest(): void; healthSettings(): void;
  setAppLocale(tag: string): void;
  voiceAvailable(): boolean; voiceStart(tag: string): void; voiceFinish(): void; voiceStop(): void; voiceSpeak(s: string, tag: string): void;
  addListener(e: 'onVoice', cb: (e: { type: 'part' | 'final' | 'level' | 'error' | 'spoken'; text?: string; level?: number }) => void): { remove(): void };
  addListener(e: 'onTimer', cb: (e: { state: string | null }) => void): { remove(): void };
};
// Im Browser (nur zum Testen der Oberfläche) gibt es das Modul nicht.
export default requireOptionalNativeModule<N>('GymroNative');
