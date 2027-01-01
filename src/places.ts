import type { FormName } from './sdf.ts'
export interface Place { id: string; name: string; line: string; form: FormName; color: string; area: string; th: number; az: number; open?: boolean }
// th = degrees away from the landing spot, az = compass direction from it
export const PLACES: Place[] = [
  { id: 'quiet', name: 'The Quiet Class', line: 'Wait, and a silent class starts to talk.', form: 'hourglass', color: '#8fd0ff', area: 'School Street', th: 27, az: 0, open: true },
  { id: 'three', name: 'Three Classes, One Room', line: 'One Rumi, three grades.', form: 'trio', color: '#9fe070', area: 'School Street', th: 55, az: 24 },
  { id: 'calm', name: 'Calm Corner', line: 'Read a feeling, then answer it.', form: 'heart', color: '#ff9fc0', area: 'School Street', th: 52, az: -28, open: true },
  { id: 'mistake', name: 'Mistake Detective', line: 'Find the rule behind a wrong answer.', form: 'magnifier', color: '#ffd36b', area: 'Workshop Lane', th: 46, az: 92, open: true },
  { id: 'better', name: 'Better Than “Good”', line: 'Say something that changes the work.', form: 'pencil', color: '#ffb39a', area: 'Workshop Lane', th: 74, az: 76, open: true },
  { id: 'forty', name: '40 Minutes', line: 'Plan a lesson, then watch it run.', form: 'clock', color: '#ff9fc0', area: 'Workshop Lane', th: 78, az: 108 },
  { id: 'level', name: 'Right Level Camp', line: 'Check, group, teach, check again.', form: 'steps', color: '#ffd36b', area: 'Camp Field', th: 50, az: 182 },
  { id: 'teach', name: 'Teach Rumi', line: 'Rumi does exactly what you explained.', form: 'bulb', color: '#7fe0c0', area: 'Camp Field', th: 80, az: 162 },
  { id: 'exact', name: 'Exactly What You Said', line: 'Every word counts. Every word.', form: 'megaphone', color: '#9fe070', area: 'Camp Field', th: 82, az: 200, open: true },
  { id: 'shape', name: 'Shape of an Idea', line: 'Become the model that opens the path.', form: 'cube', color: '#8fd0ff', area: 'Wild Side', th: 52, az: 268 },
  { id: 'glide', name: 'Read to Glide', line: 'Read aloud and fly.', form: 'wings', color: '#7fe0c0', area: 'Wild Side', th: 84, az: 282 },
]
export const ROADS: [string, string][] = [['', 'quiet'], ['quiet', 'three'], ['quiet', 'calm'], ['', 'mistake'], ['mistake', 'better'], ['mistake', 'forty'], ['', 'level'], ['level', 'teach'], ['level', 'exact'], ['', 'shape'], ['shape', 'glide']]
