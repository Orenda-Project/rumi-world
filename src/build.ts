// small modelling helpers: everything merges into few draw calls with vertex colours
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { noise } from './noise.ts'

export class Kit {
  parts: THREE.BufferGeometry[] = []
  add(g: THREE.BufferGeometry, color: THREE.ColorRepresentation, pos: number[] = [0, 0, 0], rot: number[] = [0, 0, 0], scale: number | number[] = 1, top?: THREE.ColorRepresentation) {
    g = g.index ? g.toNonIndexed() : g.clone(); const s = Array.isArray(scale) ? scale : [scale, scale, scale]
    const c = new THREE.Color(color), t = top ? new THREE.Color(top) : c, p = g.attributes.position; g.computeBoundingBox()
    const y0 = g.boundingBox!.min.y, yr = g.boundingBox!.max.y - y0 || 1, col = new Float32Array(p.count * 3), k = new THREE.Color()
    for (let i = 0; i < p.count; i++) { k.copy(c).lerp(t, (p.getY(i) - y0) / yr); k.toArray(col, i * 3) }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.deleteAttribute('uv')
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot as [number, number, number]))), new THREE.Vector3(...s)))
    this.parts.push(g); return this
  }
  geometry() { return mergeGeometries(this.parts, false)! }
}
export const lathe = (pts: number[][], seg = 40, a0 = 0, a1 = Math.PI * 2) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg, a0, a1)
export const rbox = (w: number, h: number, d: number, r = 0.08) => { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, Math.PI * 2); const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(d - r, 0.01), bevelEnabled: true, bevelSize: r * 0.5, bevelThickness: r * 0.5, bevelSegments: Math.max(w, h) > 1.6 ? 2 : 1, curveSegments: Math.max(w, h) > 1.6 ? 5 : 2 }); g.translate(0, 0, -d / 2 + r / 2); return g }
export const archShape = (w: number, h: number) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI); return s }
export const arch = (w: number, h: number, d = 0.1) => new THREE.ExtrudeGeometry(archShape(w, h), { depth: d, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 14 })
/** soft lumpy ball for leaves, clouds and rocks */
export function puff(r: number, detail = 3, lump = 0.18, seed = 0, sy = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail), p = g.attributes.position, v = new THREE.Vector3(), n = new Float32Array(p.count * 3)
  const at = (o: THREE.Vector3) => { const k = o.clone().normalize(); return k.multiplyScalar(r * (1 + lump * noise(k.x * 2.3 + seed, k.y * 2.3, k.z * 2.3) + lump * 0.4 * noise(k.x * 5 + seed, k.y * 5, k.z * 5))) }
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const a = at(v); p.setXYZ(i, a.x, a.y * sy, a.z); a.normalize().toArray(n, i * 3) }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g
}
