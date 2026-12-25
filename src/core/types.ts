export type Art = 'bar' | 'belt' | 'side' | 'db' | 'stack' | 'body';
export type Muscle = 'chest' | 'lats' | 'upback' | 'traps' | 'lowback' | 'front' | 'side' | 'rear' | 'biceps' | 'triceps' | 'forearms' | 'abs' | 'obliques' | 'glutes' | 'quads' | 'hams' | 'calves' | 'adduct' | 'neck';
export type Group = 'back' | 'chest' | 'shoulders' | 'biceps' | 'triceps' | 'core' | 'legs';
/** hold: zählt Sekunden statt Wiederholungen. bar: Gewicht der leeren Stange. */
export type Exercise = { id: string; art: Art; main: Muscle[]; sec: Muscle[]; lo: number | null; hi: number | null; step: number; rest: number; work?: number; hold?: boolean; bar?: number; names: string[]; ext?: boolean; own?: boolean };
export type SetType = 'n' | 'w' | 'd';
export type Row = { id: string; upd: number; del?: boolean };
export type Workout = Row & { date: string; start?: number; end?: number; dayId?: string; day?: string; note?: string; focus?: Group[]; kind?: 'start'; imp?: boolean };
export type SetRow = Row & { w: string; ex: string; nr: number; type: SetType; kg: number | null; reps: number | null; repsMax?: number; sec?: number; rest?: number; at?: number; note?: string };
export type BodyRow = Row & { date: string; kg?: number; fat?: number; waist?: number; arm?: number; chest?: number; leg?: number; neck?: number; hip?: number };
export type Goal = Row & { ex: string; kg?: number; reps?: number };
export type PlanItem = { id: string; ex: string; sets: number; lo: number | null; hi: number | null; kg?: number | null; rest: number; note?: string; ss?: boolean };
export type PlanDay = { id: string; name: string; items: PlanItem[] };
export type Plan = Row & { name: string; start: string; weeks: number; deload?: number; test?: number; days: PlanDay[]; active?: boolean };
export type Pause = Row & { from: string; to: string; why: string };
export type Photo = Row & { date: string; uri: string };
export type CustomEx = Row & { name: string; art: Art; main: Muscle[]; sec: Muscle[]; lo: number; hi: number; step: number; rest: number; hold?: boolean };
