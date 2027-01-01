// How each shape moves. Pure numbers and one small step function, so it can be tested without a screen.
import type { FormName } from './sdf.ts'
export interface Go { run: number; swim: number; jump: number; leap: number; g: number; fall: number; flap?: number; air?: number }
/** run and swim in units a second; jump from land, leap from water; g = gravity, fall = fastest fall; flap = lift of one wing beat; air = speed in the air */
const BLOB: Go = { run: 6, swim: 3.4, jump: 7, leap: 5, g: 17, fall: 24 }
const MOVES: Partial<Record<FormName, Go>> = {
  kangaroo: { run: 8.2, swim: 2.6, jump: 14.5, leap: 8, g: 20, fall: 24 },
  bird: { run: 4.2, swim: 3, jump: 6, leap: 6, g: 9, fall: 2.6, flap: 5.4, air: 9.5 },
  fish: { run: 2.4, swim: 11, jump: 4.5, leap: 11, g: 17, fall: 24 },
  wings: { run: 5, swim: 3, jump: 9, leap: 7, g: 13, fall: 1.5, air: 10 },
  hourglass: { ...BLOB, run: 0, swim: 0, jump: 0, leap: 0 },
  steps: { ...BLOB, run: 3, jump: 5 }, trio: { ...BLOB, run: 6.6 }, cube: { ...BLOB, run: 4.4, jump: 8, g: 26 },
}
export const TOP = 19 // how high a bird can go above the ground
export const go = (f: FormName | null) => (f && MOVES[f]) || BLOB
/** one step of vertical speed in the air */
export function airStep(m: Go, vy: number, dt: number) { return Math.max(-m.fall, vy - m.g * dt) }
/** a wing beat, weaker near the top of the sky */
export function flap(m: Go, vy: number, above: number) { return m.flap ? Math.max(vy, m.flap * Math.max(0, Math.min(1, (TOP - above) / 4))) : vy }
/** slower uphill; `rise` = units up for each unit forward */
export const uphill = (rise: number, f: FormName | null) => (f === 'kangaroo' ? Math.max(0.5, 1.1 - rise * 0.25) : Math.min(1, Math.max(0.14, 1.2 - rise * 0.5)))
