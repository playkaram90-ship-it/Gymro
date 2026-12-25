import { useColorScheme } from 'react-native';
import { cfg, useStore } from '../store';
export const F = { r: 'Barlow_400Regular', m: 'Barlow_500Medium', s: 'Barlow_600SemiBold', c: 'BarlowCondensed_600SemiBold', b: 'BarlowCondensed_700Bold' };
export const INK = '#161412';
const light = { dark: false, bg: '#ffffff', soft: '#f3f1ed', ink: INK, mut: '#5d5852', line: '#d9d5cf', hero: '#ffd21f', red: '#cf1b2b', onRed: '#ffffff', blue: '#1450c8', green: '#0f7a41' };
const dark: typeof light = { dark: true, bg: '#161514', soft: '#23211f', ink: '#f6f3ee', mut: '#b5aea5', line: '#3b3835', hero: '#f0c000', red: '#ff6b70', onRed: INK, blue: '#7fa8ff', green: '#5ecb8c' };
export type Colors = typeof light;
export function useDark() { useStore(); const s = useColorScheme(), t = cfg().theme; return t === 'auto' ? s === 'dark' : t === 'dark'; }
export const useC = (): Colors => (useDark() ? dark : light);
/** Bühnenfarben aus den Wettkampfscheiben: Hintergrund und Schrift darauf. */
export const STAGE = { yellow: ['', INK], blue: ['#1450c8', '#ffffff'], red: ['#cf1b2b', '#ffffff'], green: ['#0f7a41', '#ffffff'], black: ['#161412', '#ffffff'] } as const;
