/** Fertige Pläne ohne persönliche Gewichte: Übung, Sätze, von, bis, Pause. */
type I = [string, number, number, number, number?];
export const TEMPLATES: { id: string; days: [string, I[]][] }[] = [
  { id: 'wide', days: [
    ['d_upA', [['pullup', 4, 4, 6], ['dip', 4, 4, 6], ['bench', 3, 5, 8], ['row', 4, 6, 10], ['lateral', 3, 12, 20], ['curl', 3, 8, 12], ['facepull', 2, 15, 20]]],
    ['d_legs', [['squat', 4, 5, 8], ['rdl', 3, 8, 10], ['legpress', 3, 10, 15], ['legcurl', 3, 10, 15], ['calf', 3, 10, 15], ['hanglr', 3, 10, 15]]],
    ['d_upB', [['widepull', 4, 8, 12], ['incline', 4, 8, 12], ['tbar', 3, 6, 10], ['butterfly', 3, 12, 15], ['ohtri', 3, 10, 15], ['hammer', 3, 10, 12]]],
    ['d_shoulder', [['hspu', 4, 3, 8], ['ohp', 3, 6, 10], ['lateral', 4, 12, 20], ['revfly', 3, 12, 20], ['triceps', 3, 10, 15], ['lsit', 3, 15, 30]]]] },
  { id: 'cali', days: [
    ['d_pull', [['pullbw', 4, 6, 12], ['tuckfl', 4, 8, 20], ['ausrow', 3, 8, 15], ['chinup', 3, 6, 10], ['hanglr', 3, 8, 15]]],
    ['d_push', [['handstand', 4, 20, 60], ['dipbw', 4, 8, 15], ['ppush', 3, 5, 12], ['pike', 3, 8, 15], ['lsit', 3, 15, 30]]],
    ['d_legs', [['pistol', 4, 3, 10], ['nordic', 3, 3, 8], ['walklunge', 3, 10, 20], ['bwcalf', 3, 15, 30], ['hollow', 3, 20, 60]]]] },
  { id: 'ppl', days: [
    ['d_push', [['bench', 4, 5, 8], ['ohp', 3, 6, 10], ['incline', 3, 8, 12], ['lateral', 3, 12, 20], ['triceps', 3, 10, 15]]],
    ['d_pull', [['deadlift', 3, 3, 6], ['latpull', 4, 8, 12], ['cablerow', 3, 10, 12], ['facepull', 3, 15, 20], ['dbcurl', 3, 8, 12]]],
    ['d_legs', [['squat', 4, 5, 8], ['legpress', 3, 10, 15], ['rdl', 3, 8, 10], ['legcurl', 3, 10, 15], ['calf', 4, 10, 15]]]] },
  { id: 'full', days: [
    ['d_fullA', [['squat', 3, 6, 10], ['chestpress', 3, 8, 12], ['cablerow', 3, 10, 12], ['dblateral', 2, 12, 20], ['plank', 3, 30, 60]]],
    ['d_fullB', [['rdl', 3, 8, 10], ['latpull', 3, 8, 12], ['ohp', 3, 8, 12], ['legpress', 2, 10, 15], ['hangknee', 3, 10, 20]]]] },
];
