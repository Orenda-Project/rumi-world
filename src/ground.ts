// The shape of the planet: pure functions, no rendering.
import { Vector3 } from 'three'
import { noise } from './noise.ts'
import { MARKS, PLACES, ROADS } from './places.ts'

export const R = 36
const D = Math.PI / 180
export const dirOf = (th: number, az: number) => new Vector3(Math.sin(th * D) * Math.sin(az * D), Math.cos(th * D), -Math.sin(th * D) * Math.cos(az * D))
export const SITES = [{ id: '', n: dirOf(0, 0) }, ...[...PLACES, ...MARKS].map((p) => ({ id: p.id, n: dirOf(p.th, p.az) }))]
export const siteOf = (id: string) => SITES.find((s) => s.id === id)!.n
const line = (A: Vector3, B: Vector3) => ({ A, B, N: A.clone().cross(B).normalize(), cos: A.dot(B) })
const arcs = ROADS.map(([a, b]) => line(siteOf(a), siteOf(b)))
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export const ang = (a: Vector3, b: Vector3) => Math.acos(Math.min(1, Math.max(-1, a.dot(b)))) * R

export function siteDist(n: Vector3) { let c = -1; for (const s of SITES) c = Math.max(c, n.dot(s.n)); return Math.acos(Math.min(1, c)) * R }
const q = new Vector3()
function arcDist(n: Vector3, a: ReturnType<typeof line>) { const off = n.dot(a.N); if (Math.abs(off) > 0.5) return 99; q.copy(n).addScaledVector(a.N, -off).normalize(); return q.dot(a.A) > a.cos && q.dot(a.B) > a.cos ? Math.abs(Math.asin(off)) * R : Math.min(ang(n, a.A), ang(n, a.B)) }
export function roadDist(n: Vector3) { let d = 99; for (const a of arcs) d = Math.min(d, arcDist(n, a)); return Math.max(0, d + 0.35 * noise(n.x * 16, n.y * 16, n.z * 16)) }

// ---- lands: a centre, and a radius in degrees
export const LAND = { sea: { n: dirOf(112, 232), r: 30 }, snow: { n: dirOf(128, 335), r: 34 }, desert: { n: dirOf(122, 110), r: 31 }, jungle: { n: dirOf(118, 172), r: 20 }, swamp: { n: dirOf(142, 196), r: 13 }, lava: { n: dirOf(163, 60), r: 15 }, forest: { n: dirOf(98, 38), r: 19 }, lake: { n: dirOf(50, 136), r: 9 } }
export type Land = keyof typeof LAND | 'meadow'
export const PEAK = dirOf(64, 46), FALLS = dirOf(72, 134), ISLE = dirOf(114, 224), ISLE2 = dirOf(104, 243), VOLCANO = LAND.lava.n
/** the river leaves the snow and reaches the sea; the stream falls from the cliff into the lake */
export const RIVER = line(dirOf(113, 312), dirOf(112, 256)), STREAM = line(FALLS, LAND.lake.n)
export interface Biome { snow: number; desert: number; jungle: number; swamp: number; lava: number; forest: number; sea: number; lake: number }
export function biome(n: Vector3, out = {} as Biome): Biome {
  const w = noise(n.x * 6 + 4, n.y * 6, n.z * 6) * 4
  for (const k in LAND) { const l = LAND[k as keyof typeof LAND], c = n.dot(l.n); if (c < Math.cos((l.r + 11) * D)) { out[k as keyof Biome] = 0; continue } const d = Math.acos(Math.min(1, c)) / D + (k === 'lake' ? w * 0.3 : w); out[k as keyof Biome] = 1 - ss(l.r - (k === 'lake' ? 4 : 6), l.r + 1, d) }
  return out
}
/** the land that wins at a spot, for plants, animals, weather and the map */
export function landAt(n: Vector3): Land { const b = biome(n); let best: Land = 'meadow', v = 0.5; for (const k in b) if (b[k as keyof Biome] > v) { v = b[k as keyof Biome]; best = k as Land } return best }

const tmp = {} as Biome, ridge = (x: number) => (1 - Math.abs(x)) ** 2
/** ground height above sea level */
export function height(n: Vector3, sd = siteDist(n), rd = roadDist(n), b = biome(n, tmp)) {
  const x = n.x * 1.8, y = n.y * 1.8, z = n.z * 1.8
  const big = noise(x * 1.5 + 3.1, y * 1.5 - 1.7, z * 1.5 + 8.2), mid = noise(x * 3.4, y * 3.4 + 5, z * 3.4), small = noise(x * 8, y * 8, z * 8 + 2)
  let h = 0.85 + big * 1.45 + mid * 0.9 + small * 0.22
  h = h > 1.2 ? 1.2 + (h - 1.2) * 1.35 : h < 0.3 ? 0.3 + (h - 0.3) * 0.45 : h
  const to = (v: number, k: number) => { h += (v - h) * k }
  if (b.desert) to(0.75 + 1.25 * (1 - Math.abs(Math.sin(x * 4.2 + z * 2.4 + mid * 1.6))) ** 1.3 + big * 0.5 + small * 0.08, b.desert)
  if (b.jungle) to(0.8 + mid * 0.7 + Math.max(0, big) * 1.6 + small * 0.25, b.jungle)
  if (b.forest) to(0.9 + mid * 0.8 + small * 0.25 + big * 0.5, b.forest)
  if (b.swamp) to(0.1 + mid * 0.42 + small * 0.2, b.swamp)
  if (b.snow) { const r = ridge(noise(x * 2.3 + 11, y * 2.3, z * 2.3)), r2 = ridge(noise(x * 5.5, y * 5.5 + 7, z * 5.5)); to(1.1 + Math.max(0, r - 0.35) * 9.5 * (0.75 + 0.5 * r2) + small * 0.25, b.snow) }
  // single mountains
  const cone = (c: Vector3, rad: number, top: number, p: number) => { const d = ang(n, c); if (d > rad) return 0; return top * Math.pow(1 - d / rad, p) * (1 + 0.16 * mid + 0.1 * small) }
  h += cone(PEAK, 8.5, 9.5, 1.35)
  const fd = ang(n, FALLS); if (fd < 9) h = Math.max(h, h + (5.2 + mid * 0.5 - h) * (1 - ss(3.1, 5.4, fd)))
  if (b.lava) { const d = ang(n, VOLCANO); to(0.9 + small * 0.35 + mid * 0.3, b.lava); h += cone(VOLCANO, 10, 11, 1.15); if (d < 2.4) h = Math.min(h, 7.2 + Math.max(0, d - 1.5) * 1.6) }
  // water
  if (b.sea) { to(-2.2 + mid * 0.5, b.sea); for (const [c, r] of [[ISLE, 5.2], [ISLE2, 3.4]] as [Vector3, number][]) { const d = ang(n, c); if (d < r + 4) h = Math.max(h, (1 - ss(0, r, d)) * 2.1 + 0.9 - ss(r * 0.45, r + 2.5, d) * 3 + small * 0.2) } }
  if (b.lake) to(-1.3, b.lake)
  const rv = arcDist(n, RIVER); if (rv < 6) to(-0.75, 1 - ss(0.9, 3.6, rv + mid * 0.7)); const st = arcDist(n, STREAM); if (st < 3 && fd > 3.2) to(-0.5, 1 - ss(0.5, 1.9, st))
  const flat = Math.max(1 - ss(3.4, 7, sd), (1 - ss(1.2, 4.2, rd)) * (b.snow > 0.3 ? 0.8 : 0.96) * (rv < 2.4 ? 0 : 1))
  return h + (0.66 + 0.14 * mid - h) * flat
}
