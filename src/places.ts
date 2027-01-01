import type { FormName } from './sdf.ts'
export interface Place { id: string; name: string; line: string; form: FormName; color: string; area: string; th: number; az: number; open?: boolean }
// th = degrees away from the landing spot, az = compass direction from it
export const PLACES: Place[] = [
  { id: 'quiet', name: 'The Quiet Class', line: 'Wait, and a silent class starts to talk.', form: 'hourglass', color: '#8fd0ff', area: 'School Street', th: 27, az: 0, open: true },
  { id: 'three', name: 'Three Classes, One Room', line: 'One Rumi, three grades.', form: 'trio', color: '#9fe070', area: 'School Street', th: 55, az: 24, open: true },
  { id: 'calm', name: 'Calm Corner', line: 'Read a feeling, then answer it.', form: 'heart', color: '#ff9fc0', area: 'School Street', th: 52, az: -28, open: true },
  { id: 'mistake', name: 'Mistake Detective', line: 'Find the rule behind a wrong answer.', form: 'magnifier', color: '#ffd36b', area: 'Workshop Lane', th: 46, az: 92, open: true },
  { id: 'better', name: 'Better Than “Good”', line: 'Say something that changes the work.', form: 'pencil', color: '#ffb39a', area: 'Workshop Lane', th: 74, az: 76, open: true },
  { id: 'forty', name: '40 Minutes', line: 'Plan a lesson, then watch it run.', form: 'clock', color: '#ff9fc0', area: 'Workshop Lane', th: 78, az: 108, open: true },
  { id: 'level', name: 'Right Level Camp', line: 'Check, group, teach, check again.', form: 'steps', color: '#ffd36b', area: 'Camp Field', th: 50, az: 182, open: true },
  { id: 'teach', name: 'Teach Rumi', line: 'Rumi does exactly what you explained.', form: 'bulb', color: '#7fe0c0', area: 'Camp Field', th: 80, az: 162, open: true },
  { id: 'exact', name: 'Exactly What You Said', line: 'Every word counts. Every word.', form: 'megaphone', color: '#9fe070', area: 'Camp Field', th: 82, az: 200, open: true },
  { id: 'shape', name: 'Shape of an Idea', line: 'Become the model that opens the path.', form: 'cube', color: '#8fd0ff', area: 'Wild Side', th: 52, az: 268, open: true },
  { id: 'glide', name: 'Read to Glide', line: 'Read aloud and fly.', form: 'wings', color: '#7fe0c0', area: 'Wild Side', th: 84, az: 282, open: true },
]
export const CAVE: Place = { id: 'temple', name: 'Crystal Cave', line: 'Doors that open only for a good question.', form: 'question', color: '#b98aff', area: 'Desert', th: 139, az: 124, open: true }
/** other spots worth a walk. Each has flat ground, a gate to travel through, or both */
export interface Mark { id: string; name: string; th: number; az: number; gate?: boolean }
export const MARKS: Mark[] = [
  { id: 'home', name: 'Landing Ring', th: 10, az: 322, gate: true },
  { id: 'harbour', name: 'Harbour', th: 92, az: 222, gate: true },
  { id: 'oasis', name: 'Oasis', th: 117, az: 104, gate: true },
  { id: 'temple', name: 'Crystal Cave', th: 139, az: 124 },
  { id: 'jungle', name: 'Jungle Camp', th: 113, az: 166, gate: true },
  { id: 'igloo', name: 'Snow Village', th: 112, az: 352, gate: true },
  { id: 'skyport', name: 'Sky Port', th: 101, az: 292, gate: true },
  { id: 'grove', name: 'Mushroom Grove', th: 92, az: 34, gate: true },
  { id: 'nest', name: 'Dragon Rest', th: 149, az: 16, gate: true },
]
export const ROADS: [string, string][] = [['', 'quiet'], ['quiet', 'three'], ['quiet', 'calm'], ['', 'mistake'], ['mistake', 'better'], ['mistake', 'forty'], ['', 'level'], ['level', 'teach'], ['level', 'exact'], ['', 'shape'], ['shape', 'glide'],
  ['exact', 'harbour'], ['forty', 'oasis'], ['oasis', 'temple'], ['teach', 'jungle'], ['three', 'grove'], ['grove', 'igloo'], ['igloo', 'nest'], ['glide', 'skyport']]
