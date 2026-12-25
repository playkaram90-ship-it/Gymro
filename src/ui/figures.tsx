import React from 'react';
import { Image, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';
import type { Muscle } from '../core/types';
import { INK } from './theme';

/* Körperkarte: klare Flächen mit schwarzer Kontur. Eine Hälfte gezeichnet, die andere gespiegelt. Mitte bei x = 0. */
type Shape = [Muscle | null, string];
const BODY = 'M0 6C13 6 18 17 17 29C16 40 11 46 10 49L11 58C24 63 38 63 45 72C53 83 54 100 57 118C60 134 67 150 70 168C73 176 75 184 72 190C68 194 64 188 62 180C56 164 49 150 45 134C43 122 41 112 39 104C38 120 35 136 34 150C35 162 40 176 41 192C42 214 37 236 35 254C37 270 36 290 31 308C29 320 28 328 30 336L36 344C34 348 22 348 18 345C15 334 17 322 16 310C12 292 14 274 14 258C10 236 6 214 0 196Z';
const FRONT: Shape[] = [
  ['neck', 'M2 48H9L10 58L2 62Z'], ['traps', 'M12 59L30 64L16 67L8 65Z'],
  ['front', 'M30 66C39 66 46 74 48 86C44 92 39 90 35 84C31 78 29 72 30 66Z'], ['side', 'M41 68C49 74 53 86 53 98C50 98 48 94 47 88C46 80 44 74 41 68Z'],
  ['chest', 'M2 68C14 66 26 68 32 78C37 88 36 98 28 102C18 105 8 102 2 97Z'],
  ['biceps', 'M41 93C46 94 51 98 53 106C55 114 55 122 52 128C47 124 43 112 41 93Z'], ['forearms', 'M46 131C51 132 55 128 57 126C61 138 66 152 68 166L62 170C55 158 49 146 46 131Z'],
  ['abs', 'M2 102C8 106 14 107 18 106C19 122 18 140 14 156C11 168 6 180 2 186Z'], ['obliques', 'M21 106C27 105 33 103 36 98C37 114 33 132 31 150C27 160 20 166 16 168C21 148 23 126 21 106Z'],
  ['quads', 'M34 160C39 176 40 196 38 214C36 230 32 242 26 248C19 244 16 228 13 210C10 196 14 178 34 160Z'], ['adduct', 'M4 190C10 186 14 180 17 178C11 192 10 204 13 218C15 230 16 240 16 246C12 230 7 210 4 190Z'],
  ['calves', 'M18 264C23 260 31 260 34 264C35 280 32 296 27 310L20 310C15 296 15 280 18 264Z'],
];
const BACK: Shape[] = [
  ['neck', 'M2 46H9L9 56L2 58Z'], ['traps', 'M2 58L12 59L31 65C22 72 12 86 2 112Z'],
  ['rear', 'M32 66C42 67 48 74 50 86C44 88 37 84 32 78Z'], ['side', 'M44 69C50 74 54 86 54 97L51 90C50 82 48 75 44 69Z'],
  ['upback', 'M29 71C31 78 35 84 38 88C34 94 26 98 14 98C18 88 22 78 29 71Z'], ['lats', 'M11 101C22 102 33 98 38 92C38 108 34 124 29 138C22 134 14 126 5 116C6 110 8 106 11 101Z'],
  ['triceps', 'M42 91C47 91 51 94 53 102C56 112 56 122 53 130C47 124 43 110 42 91Z'], ['forearms', 'M47 132C52 132 56 129 57 127C61 138 66 152 68 166L62 170C55 158 50 146 47 132Z'],
  ['lowback', 'M2 118C10 128 20 136 28 142C28 148 22 154 14 156L2 158Z'], ['obliques', 'M31 140L34 130C34 140 34 146 36 154C32 152 30 148 31 140Z'],
  ['glutes', 'M2 162C14 158 28 156 35 162C41 174 40 188 33 196C22 202 10 200 2 192Z'], ['hams', 'M9 204C19 206 31 204 38 198C40 214 37 234 32 250C27 254 20 254 16 250C12 236 10 220 9 204Z'],
  ['calves', 'M16 262C22 258 31 258 34 264C37 280 33 294 28 304C24 308 21 306 19 302C14 290 13 276 16 262Z'],
];
export const heat = (n: number, soft: string) => (n <= 0 ? soft : n < 5 ? '#ffd21f' : n < 10 ? '#f28c1b' : '#cf1b2b');
export function BodyMap({ back, load, sel, onSel, soft, line, skin, height = 380 }: { back?: boolean; load: Partial<Record<Muscle, number>>; sel?: Muscle | null; onSel?: (m: Muscle) => void; soft: string; line: string; skin: string; height?: number }) {
  const half = (k: string) => <><Path d={BODY} fill={skin} stroke={line} strokeWidth={3} strokeLinejoin="round" />{(back ? BACK : FRONT).map(([m, d], i) => <Path key={k + i} d={d} fill={heat(m ? load[m] ?? 0 : 0, soft)} stroke={line} strokeWidth={m && sel === m ? 4 : 1.8} strokeLinejoin="round" onPress={m && onSel ? () => onSel(m) : undefined} />)}</>;
  return (
    <Svg height={height} width={(height * 164) / 352} viewBox="-82 0 164 352">
      <G>{half('r')}</G><G transform="scale(-1 1)">{half('l')}</G>
      <Path d="M0 7.5V194" stroke={skin} strokeWidth={4} /><Path d={back ? 'M0 60V158' : 'M0 68V186'} stroke={line} strokeWidth={1.8} />
      {!back && <G stroke={line} strokeWidth={1.6} fill="none"><Path d="M-15 120H15M-15 135H15M-13 150H13" /></G>}
    </Svg>
  );
}

/* Zwölf Figuren im Stil der Scheiben. Mit jeder Stufe kommt etwas dazu. */
/* Eigene Figur: alle Teile in einer Zahl, damit Freunde sie ohne neue Tabelle sehen. */
export const KINDS = ['short', 'fade', 'curls', 'bald', 'cap', 'long', 'tail', 'bun', 'braids', 'scarf'] as const;
export const SKINS = ['#f3cfb3', '#e8b98f', '#e0ac7e', '#d79c6c', '#c68a5c', '#8d5836', '#7a4a2c', '#5b3620'], HAIRS = ['#17110e', '#3a2417', '#6b3f22', '#a34a1f', '#d9a441', '#9a9a9a', '#cf1b2b', '#1450c8'], CLOTH = ['#ffd21f', '#cf1b2b', '#1450c8', '#138a4b', '#161412', '#ffffff', '#f28c1b'];
export type Look = { skin: number; hair: number; bg: number; top: number; kind: number; beard: number; glasses: number };
const PARTS: [keyof Look, number][] = [['skin', 8], ['hair', 8], ['bg', 7], ['top', 7], ['kind', 10], ['beard', 2], ['glasses', 2]];
export const packLook = (l: Look) => PARTS.reduceRight((n, [k, m]) => n * m + (((l[k] % m) + m) % m), 0) + 100;
export function readLook(id: number): Look {
  if (id >= 100) { let n = id - 100; return Object.fromEntries(PARTS.map(([k, m]) => { const v = n % m; n = Math.floor(n / m); return [k, v]; })) as Look; }
  const a = AVATARS[((id % 12) + 12) % 12], at = (l: readonly string[], c: string) => Math.max(0, l.indexOf(c)); return { skin: at(SKINS, a.skin), hair: at(HAIRS, a.hair), bg: at(CLOTH, a.bg), top: at(CLOTH, a.top), kind: at(KINDS, a.kind), beard: a.beard ? 1 : 0, glasses: a.glasses ? 1 : 0 };
}
const fromLook = (l: Look): A => ({ skin: SKINS[l.skin], hair: HAIRS[l.hair], bg: CLOTH[l.bg], top: CLOTH[l.top], kind: KINDS[l.kind], beard: !!l.beard, glasses: !!l.glasses });
type A = { skin: string; hair: string; bg: string; top: string; kind: 'short' | 'fade' | 'bun' | 'long' | 'scarf' | 'curls' | 'bald' | 'tail' | 'braids' | 'cap'; beard?: boolean; glasses?: boolean };
export const AVATARS: A[] = [
  { skin: '#e0ac7e', hair: '#241a15', bg: '#ffd21f', top: '#1450c8', kind: 'fade', beard: true }, { skin: '#f3cfb3', hair: '#6b3f22', bg: '#138a4b', top: '#ffffff', kind: 'tail' }, { skin: '#c68a5c', hair: '#1450c8', bg: '#ffffff', top: '#cf1b2b', kind: 'scarf' },
  { skin: '#7a4a2c', hair: '#17110e', bg: '#cf1b2b', top: '#ffd21f', kind: 'curls' }, { skin: '#8d5836', hair: '#17110e', bg: '#1450c8', top: '#ffffff', kind: 'braids' }, { skin: '#f3cfb3', hair: '#d9a441', bg: '#161412', top: '#138a4b', kind: 'short' },
  { skin: '#e8b98f', hair: '#17110e', bg: '#f7b500', top: '#cf1b2b', kind: 'bun' }, { skin: '#5b3620', hair: '#17110e', bg: '#138a4b', top: '#161412', kind: 'bald', beard: true }, { skin: '#e8b98f', hair: '#161412', bg: '#cf1b2b', top: '#ffffff', kind: 'scarf', glasses: true },
  { skin: '#d79c6c', hair: '#3a2417', bg: '#1450c8', top: '#ffd21f', kind: 'long' }, { skin: '#f3cfb3', hair: '#a34a1f', bg: '#9a9a9a', top: '#1450c8', kind: 'short', beard: true, glasses: true }, { skin: '#c68a5c', hair: '#17110e', bg: '#ffd21f', top: '#138a4b', kind: 'cap' },
];
export function Avatar({ id, size = 56, level = 0, pic }: { id: number; size?: number; level?: number; pic?: string | null }) {
  const a = id >= 100 ? fromLook(readLook(id)) : AVATARS[((id % 12) + 12) % 12], s = { stroke: INK, strokeWidth: 3, strokeLinejoin: 'round' as const };
  if (pic) return <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: Math.max(1.5, size * 0.03), borderColor: INK, overflow: 'hidden', backgroundColor: a.bg }}><Image source={{ uri: pic }} style={{ flex: 1 }} /></View>;
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx={50} cy={50} r={48} fill={a.bg} {...s} />
      {level >= 4 && <G stroke={a.bg === '#161412' ? '#ffd21f' : INK} strokeWidth={2.5} opacity={0.55}>{Array.from({ length: 12 }, (_, i) => <Path key={i} d="M50 6V15" transform={`rotate(${i * 30} 50 50)`} />)}</G>}
      {a.kind === 'long' && <Path d="M26 40C24 14 76 14 74 40L78 72H22Z" fill={a.hair} {...s} />}
      {a.kind === 'tail' && <Path d="M70 24C88 26 86 52 78 60C80 46 76 38 68 34Z" fill={a.hair} {...s} />}
      {a.kind === 'braids' && <><Path d="M26 36L20 72L29 74L33 40Z" fill={a.hair} {...s} /><Path d="M74 36L80 72L71 74L67 40Z" fill={a.hair} {...s} /></>}
      {a.kind === 'bun' && <Circle cx={50} cy={13} r={10} fill={a.hair} {...s} />}
      <Path d="M13 82C18 68 34 68 42 66H58C66 68 82 68 87 82C78 93 64 98 50 98C36 98 22 93 13 82Z" fill={a.top} {...s} />
      <Path d="M42 56V68C46 74 54 74 58 68V56Z" fill={a.skin} {...s} />
      {a.kind === 'scarf' ? <><Path d="M22 80C22 66 26 60 25 44C25 14 75 14 75 44C74 60 78 66 78 80C66 88 34 88 22 80Z" fill={a.hair} {...s} /><Ellipse cx={50} cy={42} rx={18} ry={21} fill={a.skin} {...s} /></> : <><Ellipse cx={50} cy={40} rx={21} ry={24} fill={a.skin} {...s} />
        {(a.kind === 'short' || a.kind === 'tail' || a.kind === 'bun' || a.kind === 'long' || a.kind === 'braids') && <Path d="M28 38C26 12 74 12 72 38C66 28 58 25 50 26C42 25 34 28 28 38Z" fill={a.hair} {...s} />}
        {a.kind === 'fade' && <Path d="M30 30C30 12 70 12 70 30C62 24 38 24 30 30Z" fill={a.hair} {...s} />}
        {a.kind === 'curls' && <G fill={a.hair} {...s}>{[[31, 28], [38, 19], [50, 15], [62, 19], [69, 28]].map(([x, y]) => <Circle key={x} cx={x} cy={y} r={9} />)}</G>}
        {a.kind === 'cap' && <><Path d="M28 32C28 10 72 10 72 32Z" fill="#cf1b2b" {...s} /><Path d="M50 32H84C82 26 74 24 70 25Z" fill="#cf1b2b" {...s} /></>}</>}
      {a.beard && <Path d="M30 46C32 66 42 68 50 68C58 68 68 66 70 46C64 54 58 51 50 51C42 51 36 54 30 46Z" fill={a.hair} {...s} strokeWidth={2} />}
      <Circle cx={42} cy={40} r={2.8} fill={INK} /><Circle cx={58} cy={40} r={2.8} fill={INK} />
      {a.glasses && <G fill="none" stroke={INK} strokeWidth={2.5}><Circle cx={42} cy={40} r={7} /><Circle cx={58} cy={40} r={7} /><Path d="M49 40H51" /></G>}
      <Path d={a.beard ? 'M44 57H56' : 'M43 52C47 56 53 56 57 52'} stroke={a.beard ? a.skin : INK} strokeWidth={3} fill="none" strokeLinecap="round" />
      {level >= 1 && <G><Rect x={22} y={87} width={56} height={7} rx={2} fill={level >= 3 ? '#ffd21f' : level >= 2 ? '#cf1b2b' : '#8c5a2b'} {...s} strokeWidth={2.5} /><Rect x={45} y={85} width={10} height={11} rx={2} fill="#d9d5cf" {...s} strokeWidth={2.5} /></G>}
      {level >= 2 && <G fill="#fff" opacity={0.85}><Circle cx={20} cy={74} r={3} /><Circle cx={15} cy={68} r={2} /><Circle cx={81} cy={73} r={3} /><Circle cx={86} cy={67} r={2} /></G>}
      {level >= 3 && <G {...s} strokeWidth={2.5}><Rect x={70} y={76} width={22} height={5} fill="#8c857d" /><Rect x={67} y={70} width={7} height={17} rx={2} fill={INK} /><Rect x={88} y={70} width={7} height={17} rx={2} fill={INK} /></G>}
    </Svg>
  );
}
