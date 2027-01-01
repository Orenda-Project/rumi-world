// The shape of the planet: pure functions, no rendering.
import { Vector3 } from 'three'
import { noise } from './noise.ts'
import { PLACES, ROADS } from './places.ts'

export const R = 20
const D = Math.PI / 180
export const dirOf = (th: number, az: number) => new Vector3(Math.sin(th * D) * Math.sin(az * D), Math.cos(th * D), -Math.sin(th * D) * Math.cos(az * D))
export const SITES = [{ id: '', n: dirOf(0, 0) }, ...PLACES.map((p) => ({ id: p.id, n: dirOf(p.th, p.az) }))]
const arcs = ROADS.map(([a, b]) => { const A = SITES.find((s) => s.id === a)!.n, B = SITES.find((s) => s.id === b)!.n; return { A, B, N: A.clone().cross(B).normalize(), cos: A.dot(B) } })
const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const ang = (a: Vector3, b: Vector3) => Math.acos(Math.min(1, Math.max(-1, a.dot(b)))) * R

export function siteDist(n: Vector3) { let d = 99; for (const s of SITES) d = Math.min(d, ang(n, s.n)); return d }
const q = new Vector3()
export function roadDist(n: Vector3) {
  let d = 99
  for (const a of arcs) {
    const off = n.dot(a.N); q.copy(n).addScaledVector(a.N, -off).normalize()
    d = Math.min(d, q.dot(a.A) > a.cos && q.dot(a.B) > a.cos ? Math.abs(Math.asin(off)) * R : Math.min(ang(n, a.A), ang(n, a.B)))
  }
  return Math.max(0, d + 0.35 * noise(n.x * 9, n.y * 9, n.z * 9))
}
/** ground height above sea level */
export function height(n: Vector3, sd = siteDist(n), rd = roadDist(n)) {
  const big = noise(n.x * 1.5 + 3.1, n.y * 1.5 - 1.7, n.z * 1.5 + 8.2), mid = noise(n.x * 3.4, n.y * 3.4 + 5, n.z * 3.4), small = noise(n.x * 8, n.y * 8, n.z * 8 + 2)
  let h = 0.55 + big * 1.7 + mid * 0.95 + small * 0.22
  h = h > 1.1 ? 1.1 + (h - 1.1) * 1.35 : h
  const flat = Math.max(1 - ss(3.4, 7, sd), (1 - ss(1.2, 4.2, rd)) * 0.96)
  return h + (0.62 + 0.14 * mid - h) * flat
}
