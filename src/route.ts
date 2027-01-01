// When and where the rides go: pure numbers, shared by everybody through the clock.
import * as THREE from 'three'
import { LAND, R, dirOf, siteOf } from './ground.ts'

const sm = THREE.MathUtils.smoothstep
/** waits at the stop for `rest` seconds, then goes once around; k = how far, up = how high (0 at the stop) */
export function loop(t: number, whole: number, rest: number) { const x = ((t % whole) + whole) % whole; if (x < rest) return { k: 0, up: 0, rest: rest - x }; const p = (x - rest) / (whole - rest), e = p < 0.12 ? (p * p) / 0.24 : p > 0.88 ? 0.88 - (1 - p) ** 2 / 0.24 : p - 0.06; return { k: e / 0.88, up: Math.min(sm(p, 0.02, 0.14), 1 - sm(p, 0.86, 0.98)), rest: 0 } }

/** out from the pier, around the treasure island, past the lighthouse and home */
export const PIER = siteOf('harbour').clone().applyAxisAngle(siteOf('harbour').clone().cross(LAND.sea.n).normalize(), 9.3 / R)
const TOUR = new THREE.CatmullRomCurve3([PIER, dirOf(99, 236), dirOf(95, 246), dirOf(102, 255), dirOf(112, 250), dirOf(122, 244), dirOf(127, 230), dirOf(122, 212), dirOf(112, 209), dirOf(105, 215)].map((n) => n.clone().multiplyScalar(R)), true)
export const tour = (k: number, out = new THREE.Vector3()) => TOUR.getPointAt(((k % 1) + 1) % 1, out).normalize()
