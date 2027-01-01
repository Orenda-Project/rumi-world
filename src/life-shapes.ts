// The animals' bodies, built from Kit parts. Feet at y = 0, faces +z. Legs, wings, heads and tails are bent in the vertex shader.
import * as THREE from 'three'
import { Kit, lathe } from './build.ts'

const NAVY = '#17244a', WHITE = '#ffffff', PINK = '#ff9fc0'
type V = [number, number, number]
/** how a part moves: [type, phase, pivotA, pivotB]. 1 leg, 2 wing, 3 head, 4 tail */
type Limb = [number, number, number, number]
const still: Limb = [0, 0, 0, 0]

/** how round things are: animals are small on screen, and a phone gets fewer triangles still */
let lod = 1
const round = (seg: number) => Math.max(5, Math.round(seg * lod))

class Body {
  k = new Kit(); limb = still; glow = 0
  add(g: THREE.BufferGeometry, c: string, pos: V = [0, 0, 0], scale: number | V = 1, rot: V = [0, 0, 0], top?: string) {
    this.k.add(g, c, pos, rot, scale, top); const p = this.k.parts[this.k.parts.length - 1], n = p.attributes.position.count, a = new Float32Array(n * 4), w = new Float32Array(n).fill(this.glow)
    for (let i = 0; i < n; i++) a.set(this.limb, i * 4)
    p.setAttribute('aLimb', new THREE.BufferAttribute(a, 4)); p.setAttribute('aGlow', new THREE.BufferAttribute(w, 1)); return this
  }
  ball(c: string, pos: V, s: number | V, rot: V = [0, 0, 0], top?: string, seg = 10) { const n = round(seg); return this.add(new THREE.SphereGeometry(1, n, Math.ceil(n * 0.7)), c, pos, s, rot, top) }
  cone(c: string, pos: V, r: number, h: number, rot: V = [0, 0, 0], flat = 1, top?: string) { return this.add(new THREE.ConeGeometry(r, h, round(9)), c, pos, [1, 1, flat], rot, top) }
  tube(c: string, pos: V, r: number, len: number, rot: V = [0, 0, 0], top?: string) { return this.add(new THREE.CapsuleGeometry(r, len, lod < 0.7 ? 2 : 3, round(8)), c, pos, 1, rot, top) }
  move(limb: Limb, f: () => void) { const was = this.limb; this.limb = limb; f(); this.limb = was; return this }
  /** two big round eyes looking forward, a little apart */
  eyes(x: number, y: number, z: number, r: number) {
    for (const s of [-1, 1]) this.ball(WHITE, [s * x, y, z], r, [0, 0, 0], undefined, 10).ball(NAVY, [s * x * 1.03, y, z + r * 0.52], r * 0.66, [0, 0, 0], undefined, 10).ball(WHITE, [s * x * 1.03 - r * 0.2, y + r * 0.26, z + r * 1.12], r * 0.22, [0, 0, 0], undefined, 6)
    return this
  }
  /** legs with round feet, hanging from hip height */
  legs(c: string, x: number, z: number, hip: number, r: number, foot = c, two = false) {
    for (const [sx, sz, ph] of two ? [[1, 0, 0], [-1, 0, Math.PI]] : [[1, 1, 0], [-1, 1, Math.PI], [1, -1, Math.PI], [-1, -1, 0]])
      this.move([1, ph, hip, sz * z], () => { this.tube(c, [sx * x, hip / 2 + r * 0.3, sz * z], r, Math.max(0.01, hip - r * 1.6)); this.ball(foot, [sx * x, r * 0.75, sz * z + r * 0.35], [r * 1.2, r * 0.75, r * 1.45], [0, 0, 0], undefined, 8) })
    return this
  }
  done() { return this.k.geometry() }
}
const b = () => new Body()

/** four-legged friends share one build: a bean body, a big head and whatever makes them them */
function beast(o: { body: V; at: number; color: string; top?: string; head: number; hy: number; hz: number; leg: number; lr: number; legC?: string; foot?: string; eye: number; face?: (m: Body, hy: number, hz: number, r: number) => void; extra?: (m: Body) => void }) {
  const m = b(), [w, h, d] = o.body, pivot: Limb = [3, 0, o.hy - o.head * 0.6, o.hz - o.head * 0.8]
  m.ball(o.color, [0, o.at, 0], [w, h, d], [0, 0, 0], o.top, 16)
  m.legs(o.legC ?? o.color, w * 0.62, d * 0.55, o.leg, o.lr, o.foot)
  m.move(pivot, () => { m.ball(o.color, [0, o.hy, o.hz], o.head, [0, 0, 0], o.top, 16); m.eyes(o.head * 0.42, o.hy + o.head * 0.14, o.hz + o.head * 0.78, o.eye); o.face?.(m, o.hy, o.hz, o.head) })
  o.extra?.(m)
  return m.done()
}
const nose = (c: string, muzzle: string, out = 0.86) => (m: Body, y: number, z: number, r: number) => { m.ball(muzzle, [0, y - r * 0.3, z + r * 0.74], [r * 0.46, r * 0.34, r * 0.4]); m.ball(c, [0, y - r * 0.17, z + r * (out + 0.26)], r * 0.14) }
const ears = (m: Body, c: string, inner: string, x: number, y: number, z: number, r: number, h: number, tilt = 0.3) => { for (const s of [-1, 1]) m.cone(c, [s * x, y, z], r, h, [0, 0, -s * tilt], 0.55).cone(inner, [s * (x + Math.sin(tilt) * 0.005), y - h * 0.04, z + r * 0.34], r * 0.55, h * 0.7, [0, 0, -s * tilt], 0.4) }

function fox(color: string, chest: string, tip: string, ear: number) {
  return beast({ body: [0.17, 0.17, 0.27], at: 0.29, color, head: 0.19, hy: 0.52, hz: 0.24, leg: 0.24, lr: 0.05, legC: color, foot: tip === WHITE ? NAVY : '#d8e6ff', eye: 0.062,
    face: (m, y, z, r) => { m.ball(chest, [0, y - r * 0.34, z + r * 0.55], [r * 0.78, r * 0.52, r * 0.62]); m.cone(chest, [0, y - r * 0.24, z + r * 1.12], r * 0.33, r * 0.75, [Math.PI / 2, 0, 0]); m.ball(NAVY, [0, y - r * 0.22, z + r * 1.5], r * 0.14); ears(m, color, PINK, r * 0.62, y + r * (0.7 + ear * 0.9), z - r * 0.1, r * (0.4 + ear * 0.35), r * (0.9 + ear * 1.6), 0.35 + ear * 0.3) },
    extra: (m) => { m.ball(chest, [0, 0.27, 0.17], [0.13, 0.13, 0.11]); m.move([4, 0, 0, -0.24], () => { m.ball(color, [0, 0.38, -0.4], [0.12, 0.12, 0.23], [0.6, 0, 0]); m.ball(tip, [0, 0.5, -0.56], [0.085, 0.085, 0.12], [0.6, 0, 0]) }) } })
}

export function shapes(hi = true) {
  lod = hi ? 0.85 : 0.65
  const g: Record<string, THREE.BufferGeometry> = {}
  g.rabbit = beast({ body: [0.17, 0.17, 0.2], at: 0.21, color: '#f4eefc', top: WHITE, head: 0.17, hy: 0.42, hz: 0.14, leg: 0.12, lr: 0.05, eye: 0.058,
    face: (m, y, z, r) => { nose('#ff6f91', WHITE)(m, y, z, r); for (const s of [-1, 1]) { m.ball('#f4eefc', [s * 0.07, y + 0.27, z - 0.04], [0.052, 0.17, 0.035], [-0.2, 0, -s * 0.22]); m.ball(PINK, [s * 0.071, y + 0.27, z - 0.012], [0.028, 0.125, 0.018], [-0.2, 0, -s * 0.22]); m.ball(PINK, [s * 0.11, y - 0.06, z + 0.12], [0.035, 0.022, 0.02]) } },
    extra: (m) => { m.ball(WHITE, [0, 0.27, -0.22], 0.075) } })
  g.cow = beast({ body: [0.34, 0.33, 0.48], at: 0.6, color: '#fbfdff', head: 0.27, hy: 0.93, hz: 0.52, leg: 0.4, lr: 0.085, foot: NAVY, eye: 0.075,
    face: (m, y, z, r) => { m.ball('#ffb3c6', [0, y - r * 0.4, z + r * 0.72], [r * 0.7, r * 0.46, r * 0.46]); for (const s of [-1, 1]) { m.ball('#c2527a', [s * r * 0.25, y - r * 0.38, z + r * 1.16], r * 0.075); m.cone('#ffd76a', [s * r * 0.55, y + r * 0.98, z], r * 0.16, r * 0.55, [0, 0, -s * 0.5]); m.ball('#fbfdff', [s * r * 1.08, y + r * 0.4, z - r * 0.1], [r * 0.42, r * 0.2, r * 0.14], [0, 0, s * 0.35]) } m.ball(NAVY, [r * 0.5, y + r * 0.5, z + r * 0.35], [r * 0.45, r * 0.4, r * 0.45]) },
    extra: (m) => { for (const [x, y, z, r] of [[0.25, 0.75, 0.05, 0.16], [-0.27, 0.62, -0.18, 0.19], [0.18, 0.72, -0.3, 0.14], [-0.2, 0.8, 0.2, 0.12]]) m.ball(NAVY, [x, y, z], [r, r * 0.8, r]); m.ball(PINK, [0, 0.32, -0.08], [0.15, 0.09, 0.16]); m.move([4, 0, 0, -0.45], () => { m.tube(NAVY, [0, 0.56, -0.52], 0.025, 0.28, [0.35, 0, 0]); m.ball(NAVY, [0, 0.39, -0.58], 0.06) }) } })
  g.sheep = (() => { const m = b(), face = '#5b5a8f'
    m.ball('#fdfaff', [0, 0.46, 0], [0.24, 0.22, 0.3]); for (let i = 0; i < 16; i++) { const y = 1 - (2 * i + 1) / 16, r = Math.sqrt(1 - y * y), a = i * 2.4; m.ball('#f1ecff', [Math.cos(a) * r * 0.22, 0.47 + y * 0.19, Math.sin(a) * r * 0.28], 0.115, [0, 0, 0], WHITE, 8) }
    m.legs(face, 0.14, 0.17, 0.27, 0.048, NAVY)
    m.move([3, 0, 0.52, 0.24], () => { m.ball(face, [0, 0.62, 0.35], [0.14, 0.16, 0.14]); m.eyes(0.065, 0.65, 0.45, 0.05); m.ball(PINK, [0, 0.555, 0.485], [0.035, 0.022, 0.02]); for (const s of [-1, 1]) m.ball(face, [s * 0.18, 0.66, 0.33], [0.085, 0.038, 0.05], [0, 0, s * 0.4]); m.ball(WHITE, [0, 0.77, 0.33], [0.11, 0.075, 0.1]) })
    return m.done() })()
  g.deer = beast({ body: [0.21, 0.23, 0.38], at: 0.68, color: '#ff9866', top: '#ffb27a', head: 0.2, hy: 1.13, hz: 0.42, leg: 0.55, lr: 0.05, foot: NAVY, eye: 0.066,
    face: (m, y, z, r) => { m.ball('#fff1dc', [0, y - r * 0.34, z + r * 0.72], [r * 0.5, r * 0.4, r * 0.55]); m.ball(NAVY, [0, y - r * 0.24, z + r * 1.27], r * 0.16); ears(m, '#ff9866', PINK, r * 0.92, y + r * 0.62, z - r * 0.15, r * 0.34, r * 0.9, 0.95)
      for (const s of [-1, 1]) { m.tube('#ffd45e', [s * 0.09, y + 0.28, z - 0.04], 0.022, 0.2, [0, 0, -s * 0.35]); m.tube('#ffd45e', [s * 0.17, y + 0.33, z - 0.04], 0.018, 0.09, [0, 0, -s * 1.15]); m.tube('#ffd45e', [s * 0.09, y + 0.37, z - 0.04], 0.018, 0.08, [0, 0, s * 0.5]) } },
    extra: (m) => { m.tube('#ff9866', [0, 0.9, 0.31], 0.105, 0.22, [0.5, 0, 0], '#ffb27a'); m.ball('#fff1dc', [0, 0.57, 0.02], [0.17, 0.13, 0.32]); m.ball('#fff1dc', [0, 0.75, -0.38], [0.08, 0.1, 0.05]); for (const [x, z] of [[0.11, -0.14], [-0.09, -0.05], [0.07, 0.06], [-0.12, -0.24]]) m.ball('#fff6d8', [x, 0.885 - Math.abs(x) * 0.35, z], 0.032) } })
  g.stardeer = (() => { const m = b(); m.glow = 0.85
    const body = '#8fe9ff', tip = '#f4ffff'
    m.ball(body, [0, 0.72, 0], [0.22, 0.24, 0.4], [0, 0, 0], tip, 16); m.legs(body, 0.13, 0.21, 0.58, 0.046, tip); m.tube(body, [0, 0.95, 0.32], 0.1, 0.26, [0.45, 0, 0], tip)
    m.move([3, 0, 1.08, 0.3], () => { m.ball(body, [0, 1.21, 0.45], 0.2, [0, 0, 0], tip, 16); m.glow = 0; m.eyes(0.085, 1.24, 0.6, 0.066); m.glow = 1.5; ears(m, tip, body, 0.19, 1.34, 0.42, 0.065, 0.18, 0.95)
      for (const s of [-1, 1]) { m.tube('#fff3a0', [s * 0.11, 1.52, 0.4], 0.022, 0.3, [0, 0, -s * 0.4]); m.tube('#fff3a0', [s * 0.24, 1.56, 0.4], 0.018, 0.15, [0, 0, -s * 1.2]); m.tube('#fff3a0', [s * 0.12, 1.68, 0.4], 0.017, 0.12, [0, 0, s * 0.45]); m.add(new THREE.OctahedronGeometry(0.07), '#fff9c8', [s * 0.18, 1.74, 0.4]); m.add(new THREE.OctahedronGeometry(0.055), '#fff9c8', [s * 0.35, 1.6, 0.4]) } m.add(new THREE.OctahedronGeometry(0.06), '#fff9c8', [0, 1.44, 0.6]) })
    m.glow = 1.2; for (const [x, z] of [[0.13, -0.18], [-0.11, -0.05], [0.06, 0.1], [-0.13, -0.26]]) m.add(new THREE.OctahedronGeometry(0.045), '#fff9c8', [x, 0.95 - Math.abs(x) * 0.35, z]); m.ball(tip, [0, 0.8, -0.41], [0.08, 0.11, 0.06])
    return m.done() })()
  g.fox = fox('#ff8a1f', '#fff6e8', WHITE, 0)
  g.snowfox = fox('#eef5ff', WHITE, '#a9d4ff', 0)
  g.fennec = fox('#ffe3a1', '#fffaf0', '#ffb347', 1)
  g.tiger = beast({ body: [0.31, 0.29, 0.5], at: 0.5, color: '#ff9322', top: '#ffb13b', head: 0.31, hy: 0.78, hz: 0.56, leg: 0.3, lr: 0.105, foot: '#fff3e0', eye: 0.082,
    face: (m, y, z, r) => { m.ball('#fff6e8', [0, y - r * 0.34, z + r * 0.72], [r * 0.55, r * 0.38, r * 0.38]); m.ball('#ff6f91', [0, y - r * 0.18, z + r * 1.08], [r * 0.16, r * 0.11, r * 0.1]); for (const s of [-1, 1]) { m.ball('#ff9322', [s * r * 0.72, y + r * 0.76, z - r * 0.1], [r * 0.3, r * 0.3, r * 0.16]); m.ball(PINK, [s * r * 0.72, y + r * 0.74, z + r * 0.04], [r * 0.16, r * 0.16, r * 0.08]); m.ball(NAVY, [s * r * 0.9, y + r * 0.05, z + r * 0.35], [r * 0.16, r * 0.06, r * 0.34], [0, s * 0.9, 0]); m.ball(NAVY, [s * r * 0.86, y - r * 0.22, z + r * 0.38], [r * 0.15, r * 0.05, r * 0.3], [0, s * 0.9, 0]) } for (const [x, h] of [[0, 0.3], [-0.24, 0.2], [0.24, 0.2]]) m.ball(NAVY, [x * r * 1.4, y + r * (0.82 - h * 0.15), z + r * 0.52], [r * 0.07, r * h, r * 0.1], [-0.6, 0, -x]) },
    extra: (m) => { for (const z of [-0.28, -0.08, 0.12]) for (const s of [-1, 1]) m.ball(NAVY, [s * 0.2, 0.7, z], [0.15, 0.022, 0.045], [0, 0, -s * 0.72]); m.move([4, 0, 0, -0.46], () => { m.tube('#ff9322', [0, 0.6, -0.68], 0.06, 0.4, [1.15, 0, 0]); m.ball(NAVY, [0, 0.7, -0.9], 0.075) }) } })
  g.camel = (() => { const m = b(), c = '#ffc94f', t = '#ffe08a'
    m.ball(c, [0, 0.92, 0], [0.28, 0.27, 0.46], [0, 0, 0], t); for (const z of [0.17, -0.2]) m.ball(c, [0, 1.17, z], [0.17, 0.23, 0.17], [0, 0, 0], t)
    m.legs(c, 0.17, 0.27, 0.78, 0.062, '#e8913c'); m.ball('#ff6f61', [0, 1.14, -0.015], [0.27, 0.07, 0.14]); for (const s of [-1, 1]) m.ball('#2fb3c8', [s * 0.27, 0.98, -0.015], [0.04, 0.18, 0.15])
    m.move([3, 0, 0.95, 0.35], () => { m.tube(c, [0, 1.18, 0.54], 0.085, 0.42, [0.62, 0, 0], t); m.ball(c, [0, 1.47, 0.74], [0.16, 0.16, 0.2], [0, 0, 0], t); m.ball(t, [0, 1.41, 0.91], [0.105, 0.09, 0.12]); m.eyes(0.08, 1.53, 0.85, 0.06); for (const s of [-1, 1]) { m.ball(c, [s * 0.13, 1.61, 0.68], [0.045, 0.075, 0.03], [0, 0, -s * 0.5]); m.ball('#c2527a', [s * 0.04, 1.44, 1.02], 0.018) } })
    m.move([4, 0, 0, -0.42], () => { m.tube(c, [0, 0.8, -0.5], 0.025, 0.3, [0.3, 0, 0]); m.ball('#e8913c', [0, 0.62, -0.55], 0.055) })
    return m.done() })()
  g.chicken = (() => { const m = b()
    m.ball('#f3f0ff', [0, 0.25, -0.01], [0.15, 0.15, 0.18], [0, 0, 0], WHITE); m.cone('#dcd6ff', [0, 0.36, -0.19], 0.09, 0.18, [-0.7, 0, 0], 0.5); for (const s of [-1, 1]) m.move([2, s, s * 0.12, 0.3], () => { m.ball('#e4dfff', [s * 0.145, 0.26, -0.02], [0.035, 0.09, 0.13]) })
    m.legs('#ffb020', 0.065, 0, 0.14, 0.022, '#ffb020', true)
    m.move([3, 0, 0.32, 0.08], () => { m.ball(WHITE, [0, 0.43, 0.13], 0.11); m.eyes(0.05, 0.455, 0.215, 0.034); m.cone('#ffb020', [0, 0.41, 0.26], 0.035, 0.08, [Math.PI / 2, 0, 0]); for (const [z, y] of [[0.17, 0.545], [0.12, 0.56], [0.07, 0.54]]) m.ball('#ff4f6a', [0, y, z], [0.022, 0.04, 0.035]); m.ball('#ff4f6a', [0, 0.35, 0.22], [0.022, 0.038, 0.02]) })
    return m.done() })()
  g.chick = (() => { const m = b(); m.ball('#ffd93d', [0, 0.17, 0], [0.12, 0.115, 0.13], [0, 0, 0], '#fff07a'); m.legs('#ff9a1f', 0.05, 0, 0.07, 0.017, '#ff9a1f', true)
    m.move([3, 0, 0.22, 0.05], () => { m.ball('#ffe04a', [0, 0.3, 0.07], 0.095, [0, 0, 0], '#fff59a'); m.eyes(0.042, 0.32, 0.14, 0.031); m.cone('#ff9a1f', [0, 0.28, 0.18], 0.028, 0.055, [Math.PI / 2, 0, 0]) }); for (const s of [-1, 1]) m.move([2, s, s * 0.09, 0.19], () => { m.ball('#ffc81f', [s * 0.115, 0.18, -0.01], [0.03, 0.055, 0.075]) }); return m.done() })()
  g.penguin = (() => { const m = b(), c = '#27407f'
    m.ball(c, [0, 0.38, 0], [0.22, 0.32, 0.2], [0, 0, 0], '#3a5cab', 16); m.ball(WHITE, [0, 0.34, 0.07], [0.17, 0.26, 0.155], [0, 0, 0], undefined, 14)
    m.ball(c, [0, 0.72, 0.01], 0.18, [0, 0, 0], '#3a5cab', 16); for (const s of [-1, 1]) m.ball(WHITE, [s * 0.065, 0.74, 0.11], [0.085, 0.095, 0.08]); m.eyes(0.068, 0.755, 0.165, 0.047); m.cone('#ff9a1f', [0, 0.675, 0.23], 0.048, 0.11, [Math.PI / 2, 0, 0])
    for (const s of [-1, 1]) m.move([2, s, s * 0.17, 0.52], () => { m.ball(c, [s * 0.235, 0.38, 0], [0.04, 0.17, 0.08], [0, 0, s * 0.28]) })
    m.legs('#ff9a1f', 0.09, 0, 0.1, 0.045, '#ff9a1f', true); m.ball('#ffd93d', [0, 0.57, 0.14], [0.1, 0.035, 0.05]); return m.done() })()
  g.seal = (() => { const m = b(), c = '#a9c4ee', t = '#dbe9ff'
    m.ball(c, [0, 0.19, -0.08], [0.2, 0.18, 0.36], [-0.12, 0, 0], t, 13); m.ball(c, [0, 0.31, 0.14], [0.18, 0.2, 0.18], [0, 0, 0], t); for (const s of [-1, 1]) { m.move([2, s, s * 0.14, 0.2], () => { m.ball('#8fabdc', [s * 0.23, 0.11, 0.1], [0.14, 0.035, 0.085], [0, -s * 0.4, -s * 0.25]) }); m.ball('#8fabdc', [s * 0.1, 0.06, -0.46], [0.09, 0.03, 0.13], [0, s * 0.5, 0]) }
    m.move([3, 0, 0.36, 0.1], () => { m.ball(c, [0, 0.49, 0.2], 0.17, [0, 0, 0], t, 13); m.eyes(0.072, 0.52, 0.32, 0.055); m.ball(t, [0, 0.445, 0.33], [0.095, 0.062, 0.07]); m.ball(NAVY, [0, 0.475, 0.4], 0.028); for (const s of [-1, 1]) for (const y of [0.445, 0.42]) m.tube('#5b6fa8', [s * 0.13, y, 0.36], 0.005, 0.1, [0, 0, Math.PI / 2 - s * (y - 0.432) * 8]) }); return m.done() })()
  g.owl = (() => { const m = b(), c = '#8a63d2', t = '#b69aff'
    m.ball(c, [0, 0.27, 0], [0.18, 0.22, 0.16], [0, 0, 0], t); m.ball('#f1e6ff', [0, 0.23, 0.08], [0.13, 0.16, 0.1]); for (let i = 0; i < 5; i++) m.ball(c, [(i - 2) * 0.045, 0.25 - (i % 2) * 0.06, 0.175], 0.014)
    m.move([3, 0, 0.42, 0], () => { m.ball(c, [0, 0.54, 0.02], [0.2, 0.17, 0.16], [0, 0, 0], t); for (const s of [-1, 1]) { m.ball('#fff2c9', [s * 0.085, 0.55, 0.12], [0.095, 0.095, 0.06]); m.cone(c, [s * 0.14, 0.7, 0.01], 0.05, 0.13, [0, 0, -s * 0.55]) } m.eyes(0.083, 0.555, 0.16, 0.064); m.cone('#ffb020', [0, 0.49, 0.2], 0.03, 0.08, [Math.PI * 0.75, 0, 0]) })
    for (const s of [-1, 1]) m.move([2, s, s * 0.15, 0.36], () => { m.ball('#6f4cc0', [s * 0.19, 0.26, -0.01], [0.045, 0.16, 0.11], [0, 0, s * 0.2]) }); m.legs('#ffb020', 0.07, 0, 0.08, 0.028, '#ffb020', true); return m.done() })()
  const birdy = (body: string, belly: string, wing: string, tip: string, beak: string, long = 0) => { const m = b()
    m.ball(body, [0, 0.17, 0], [0.11, 0.11, 0.14]); m.ball(belly, [0, 0.145, 0.045], [0.085, 0.08, 0.1]); m.ball(body, [0, 0.31, 0.07], 0.095); m.eyes(0.043, 0.33, 0.14, 0.032); m.cone(beak, [0, 0.29, 0.18 + long * 0.005], 0.032 + long * 0.012, 0.08 + long * 0.02, [Math.PI / 2 + long * 0.7, 0, 0])
    m.cone(wing, [0, 0.16 - long * 0.07, -0.17 - long * 0.08], 0.055, 0.15 + long * 0.22, [-Math.PI / 2 - long * 0.45, 0, 0], 0.35, tip)
    for (const s of [-1, 1]) m.move([2, s, s * 0.08, 0.2], () => { m.ball(wing, [s * 0.18, 0.2, -0.015], [0.12, 0.022, 0.085]); m.ball(tip, [s * 0.29, 0.2, -0.04], [0.075, 0.016, 0.055]) })
    m.legs('#ff9a1f', 0.045, 0, 0.08, 0.014, '#ff9a1f', true); return m.done() }
  g.bird = birdy('#3f9dff', '#fff0c9', '#2b78e4', '#8fd0ff', '#ffb020')
  g.parrot = birdy('#ff3b55', '#ffd93d', '#1fb6a8', '#2f7bff', '#ffc933', 1)
  g.butterfly = (() => { const m = b(); m.tube(NAVY, [0, 0, 0], 0.016, 0.1, [Math.PI / 2, 0, 0]); m.ball(NAVY, [0, 0.01, 0.08], 0.028); for (const s of [-1, 1]) { m.tube(NAVY, [s * 0.025, 0.06, 0.11], 0.004, 0.08, [0.6, 0, -s * 0.4]); m.move([2, s, 0, 0], () => { m.ball(WHITE, [s * 0.1, 0.005, 0.045], [0.1, 0.008, 0.078], [0, -s * 0.35, 0]); m.ball(WHITE, [s * 0.075, 0, -0.06], [0.07, 0.008, 0.062], [0, s * 0.4, 0]); m.ball(NAVY, [s * 0.125, 0.014, 0.055], [0.028, 0.004, 0.022]) }) } return m.done() })()
  g.bee = (() => { const m = b(); m.ball('#ffd21f', [0, 0, 0], [0.065, 0.062, 0.085]); for (const z of [-0.02, -0.055]) m.add(new THREE.TorusGeometry(z < -0.04 ? 0.05 : 0.063, 0.012, 5, 14), NAVY, [0, 0, z]); m.ball('#ffe04a', [0, 0.012, 0.085], 0.05); m.eyes(0.024, 0.022, 0.122, 0.019); for (const s of [-1, 1]) m.move([2, s, s * 0.02, 0.05], () => { m.ball('#e6f8ff', [s * 0.07, 0.075, -0.005], [0.06, 0.008, 0.038], [0, 0, s * 0.35]) }); return m.done() })()
  g.dragonfly = (() => { const m = b(); m.tube('#16c7b8', [0, 0, -0.09], 0.018, 0.22, [Math.PI / 2, 0, 0], '#7dffe9'); m.ball('#1f8fe0', [0, 0.005, 0.07], [0.045, 0.04, 0.055]); m.eyes(0.03, 0.02, 0.11, 0.028); for (const s of [-1, 1]) m.move([2, s, s * 0.02, 0.02], () => { m.ball('#d5f6ff', [s * 0.15, 0.025, 0.04], [0.14, 0.006, 0.033]); m.ball('#c2d8ff', [s * 0.13, 0.022, -0.035], [0.12, 0.006, 0.03]) }); return m.done() })()
  g.firefly = (() => { const m = b(); m.glow = 3; m.ball('#f4ff7a', [0, 0, 0], 0.038, [0, 0, 0], undefined, 7); m.glow = 0.5; for (const s of [-1, 1]) m.move([2, s, 0, 0], () => { m.ball('#e8fbff', [s * 0.038, 0.022, 0], [0.032, 0.005, 0.018]) }); return m.done() })()
  g.monkey = (() => { const m = b(), c = '#8c6fe0', t = '#a98fff', skin = '#ffd0b5'
    m.ball(c, [0, 0.27, 0], [0.14, 0.17, 0.12], [0, 0, 0], t); m.ball(skin, [0, 0.25, 0.07], [0.09, 0.11, 0.07])
    m.move([3, 0, 0.4, 0], () => { m.ball(c, [0, 0.53, 0.02], 0.17, [0, 0, 0], t, 13); m.ball(skin, [0, 0.51, 0.1], [0.125, 0.12, 0.09]); m.eyes(0.055, 0.545, 0.17, 0.043); m.ball(skin, [0, 0.46, 0.18], [0.075, 0.05, 0.05]); m.ball(NAVY, [0, 0.475, 0.235], 0.016); for (const s of [-1, 1]) { m.ball(c, [s * 0.18, 0.55, 0], [0.065, 0.07, 0.035]); m.ball(PINK, [s * 0.185, 0.55, 0.025], [0.04, 0.045, 0.02]) } })
    for (const s of [-1, 1]) m.move([1, s > 0 ? 0 : Math.PI, 0.36, 0], () => { m.tube(c, [s * 0.17, 0.25, 0.03], 0.035, 0.2, [-0.25, 0, s * 0.4]); m.ball(skin, [s * 0.22, 0.12, 0.07], 0.045) }); m.legs(c, 0.085, 0, 0.14, 0.045, skin, true)
    m.move([4, 0, 0, -0.08], () => { m.add(new THREE.TorusGeometry(0.15, 0.025, 6, 16, 4.6), c, [0, 0.35, -0.25], 1, [0, Math.PI / 2, -0.9]) }); return m.done() })()
  g.frog = (() => { const m = b(), c = '#37c85a', t = '#8cee6a'
    m.ball(c, [0, 0.13, 0], [0.16, 0.11, 0.16], [0, 0, 0], t); m.ball('#e9ffb8', [0, 0.1, 0.075], [0.12, 0.075, 0.1]); for (const s of [-1, 1]) { m.ball(c, [s * 0.082, 0.235, 0.07], 0.062); m.ball(c, [s * 0.16, 0.08, -0.05], [0.06, 0.07, 0.11], [0, s * 0.4, 0]); m.ball(t, [s * 0.19, 0.022, 0.07], [0.055, 0.022, 0.085]); m.ball(t, [s * 0.07, 0.022, 0.14], [0.04, 0.022, 0.055]); m.ball(PINK, [s * 0.11, 0.14, 0.13], [0.028, 0.018, 0.015]) }
    m.eyes(0.085, 0.255, 0.1, 0.046); m.add(new THREE.TorusGeometry(0.055, 0.008, 4, 12, Math.PI), '#1c6b45', [0, 0.14, 0.162], 1, [0, 0, Math.PI]); return m.done() })()
  g.croc = (() => { const m = b(), c = '#2fa56a', t = '#66d98a'
    m.ball(c, [0, 0.02, -0.25], [0.22, 0.14, 0.55], [0, 0, 0], t, 13); for (let i = 0; i < 6; i++) m.cone(t, [0, 0.16 - i * 0.008, 0.02 - i * 0.14], 0.05, 0.09)
    m.ball(c, [0, 0.04, 0.42], [0.14, 0.07, 0.3], [0, 0, 0], t); m.move([3, 0, 0.1, 0.2], () => { m.ball(c, [0, 0.13, 0.43], [0.15, 0.075, 0.31], [0, 0, 0], t, 13); for (const s of [-1, 1]) { m.ball(c, [s * 0.09, 0.22, 0.26], 0.085, [0, 0, 0], t); m.ball(c, [s * 0.045, 0.2, 0.68], 0.035); for (let i = 0; i < 4; i++) m.cone(WHITE, [s * (0.12 - i * 0.012), 0.065, 0.42 + i * 0.08], 0.018, 0.045, [Math.PI, 0, 0]) } m.eyes(0.095, 0.25, 0.31, 0.055) }); return m.done() })()
  g.turtle = (() => { const m = b(), skin = '#8fe08a'
    m.ball('#1fa58f', [0, 0.17, -0.02], [0.24, 0.15, 0.27], [0, 0, 0], '#4fd6a8', 16); m.ball('#ffe9a0', [0, 0.11, -0.02], [0.25, 0.06, 0.28]); for (const [x, z] of [[0, -0.02], [0.13, 0.08], [-0.13, 0.08], [0.12, -0.15], [-0.12, -0.15]]) m.ball('#b9f27a', [x, 0.305 - (x * x + z * z) * 1.4, z], [0.055, 0.022, 0.06])
    m.move([3, 0, 0.14, 0.2], () => { m.ball(skin, [0, 0.22, 0.32], 0.11); m.eyes(0.052, 0.25, 0.4, 0.038) }); for (const [sx, sz, ph] of [[1, 1, 0], [-1, 1, Math.PI], [1, -1, Math.PI], [-1, -1, 0]]) m.move([1, ph, 0.12, sz * 0.16], () => { m.ball(skin, [sx * 0.24, 0.055, sz * 0.18], [0.11, 0.035, 0.065], [0, -sx * sz * 0.5, 0]) }); return m.done() })()
  g.crab = (() => { const m = b(), c = '#ff4d5e', t = '#ff8a6a'
    m.ball(c, [0, 0.13, 0], [0.16, 0.09, 0.12], [0, 0, 0], t); for (const s of [-1, 1]) { m.tube(c, [s * 0.05, 0.23, 0.06], 0.016, 0.07); m.ball(c, [s * 0.18, 0.19, 0.1], [0.065, 0.06, 0.05], [0, 0, 0], t); m.cone(t, [s * 0.205, 0.255, 0.1], 0.028, 0.085, [0, 0, -s * 0.35]); m.cone(t, [s * 0.15, 0.25, 0.1], 0.022, 0.07, [0, 0, s * 0.25]); for (let i = 0; i < 3; i++) m.move([1, i * 2 + (s > 0 ? 0 : 1), 0.12, -0.06 + i * 0.05], () => { m.tube(c, [s * 0.18, 0.07, -0.06 + i * 0.05], 0.018, 0.1, [0, 0, s * 0.9]) }) }
    m.eyes(0.052, 0.3, 0.06, 0.038); return m.done() })()
  g.lizard = (() => { const m = b(), c = '#12b9a6', t = '#6ff0c0'
    m.ball(c, [0, 0.07, 0], [0.07, 0.055, 0.14], [0, 0, 0], t); m.move([3, 0, 0.07, 0.1], () => { m.ball(c, [0, 0.1, 0.17], [0.07, 0.055, 0.085], [0, 0, 0], t); m.eyes(0.038, 0.135, 0.215, 0.028) }); m.move([4, 0, 0, -0.11], () => { m.cone(c, [0, 0.055, -0.26], 0.045, 0.3, [-Math.PI / 2, 0, 0]) }); for (const s of [-1, 1]) m.ball('#ffd93d', [s * 0.025, 0.125, -0.01], 0.018)
    for (const [sx, sz, ph] of [[1, 1, 0], [-1, 1, Math.PI], [1, -1, Math.PI], [-1, -1, 0]]) m.move([1, ph, 0.06, sz * 0.08], () => { m.ball(t, [sx * 0.095, 0.022, sz * 0.09], [0.05, 0.018, 0.025], [0, sx * sz * 0.5, 0]) }); return m.done() })()
  g.salamander = (() => { const m = b(), c = '#ff4a7a', t = '#ff7a4a'
    m.ball(c, [0, 0.085, 0], [0.085, 0.07, 0.17], [0, 0, 0], t); m.move([3, 0, 0.09, 0.12], () => { m.ball(c, [0, 0.12, 0.2], [0.095, 0.075, 0.095], [0, 0, 0], t); m.eyes(0.048, 0.17, 0.245, 0.036) }); m.move([4, 0, 0, -0.14], () => { m.cone(t, [0, 0.07, -0.31], 0.055, 0.32, [-Math.PI / 2, 0, 0]) })
    for (const [sx, sz, ph] of [[1, 1, 0], [-1, 1, Math.PI], [1, -1, Math.PI], [-1, -1, 0]]) m.move([1, ph, 0.07, sz * 0.09], () => { m.ball(c, [sx * 0.11, 0.025, sz * 0.1], [0.055, 0.022, 0.032], [0, sx * sz * 0.5, 0]) }); m.glow = 2; for (const [x, z] of [[0.035, 0.07], [-0.04, 0.0], [0.03, -0.08], [-0.02, 0.13]]) m.ball('#ffe45a', [x, 0.148, z], [0.028, 0.012, 0.032], [0, 0, 0], undefined, 7); return m.done() })()
  g.fish = (() => { const m = b(); m.ball(WHITE, [0, 0, 0], [0.07, 0.12, 0.17]); m.ball(NAVY, [0, 0, -0.02], [0.073, 0.115, 0.022]); m.eyes(0.04, 0.025, 0.11, 0.034); m.move([4, 0, 0, -0.14], () => { m.cone(WHITE, [0, 0, -0.22], 0.1, 0.13, [Math.PI / 2, 0, 0], 0.18) }); m.cone(WHITE, [0, 0.13, -0.02], 0.045, 0.09, [-0.5, 0, 0], 0.25); return m.done() })()
  g.dolphin = (() => { const m = b(), c = '#3fb2e8', t = '#8fe0ff'
    m.ball(c, [0, 0, 0], [0.23, 0.24, 0.6], [0, 0, 0], t, 18); m.ball('#eafaff', [0, -0.08, 0.08], [0.18, 0.17, 0.48]); m.ball(c, [0, 0.07, 0.43], [0.2, 0.2, 0.22], [0, 0, 0], t); m.tube(c, [0, -0.01, 0.69], 0.06, 0.16, [Math.PI / 2, 0, 0], t); m.eyes(0.13, 0.11, 0.54, 0.052)
    m.cone(c, [0, 0.31, -0.08], 0.13, 0.28, [-0.6, 0, 0], 0.25); for (const s of [-1, 1]) { m.ball(c, [s * 0.25, -0.1, 0.16], [0.17, 0.03, 0.09], [0, s * 0.5, -s * 0.4]); m.move([4, 0, 0, -0.45], () => { m.ball(c, [s * 0.14, 0, -0.68], [0.17, 0.03, 0.09], [0, s * 0.45, 0]) }) } return m.done() })()
  g.whale = (() => { const m = b(), c = '#3667d6', t = '#5f9bff'
    m.ball(c, [0, 0, 0.2], [1.05, 0.85, 1.75], [0, 0, 0], t, 26); m.ball('#d5ecff', [0, -0.28, 0.42], [0.95, 0.65, 1.5], [0, 0, 0], undefined, 20); m.ball(c, [0, 0.02, -1.55], [0.42, 0.36, 0.95], [0.08, 0, 0], t)
    for (const s of [-1, 1]) { m.ball(c, [s * 0.5, 0.18, -2.5], [0.62, 0.09, 0.3], [0, s * 0.5, s * 0.15]); m.ball(c, [s * 1.08, -0.3, 0.35], [0.55, 0.08, 0.24], [0, s * 0.5, -s * 0.35]); m.ball(WHITE, [s * 0.74, 0.28, 1.54], 0.2); m.ball(NAVY, [s * 0.8, 0.29, 1.69], 0.125); m.ball(WHITE, [s * 0.76, 0.35, 1.8], 0.042); m.ball(PINK, [s * 0.86, 0.02, 1.46], [0.06, 0.08, 0.13]) }
    m.ball(NAVY, [0, 0.83, 0.75], [0.1, 0.04, 0.07]); m.add(new THREE.TorusGeometry(0.62, 0.028, 5, 24, 2.2), '#22448f', [0, 0.06, 1.71], [1, 0.5, 1], [0, 0, Math.PI + 0.47]); return m.done() })()
  g.pet = (() => { const m = b(), c = '#5fe6c4', t = '#c4fff0'
    m.ball(c, [0, 0.24, 0], [0.22, 0.2, 0.21], [0, 0, 0], t, 18); m.eyes(0.082, 0.29, 0.16, 0.07); for (const s of [-1, 1]) { m.ball(PINK, [s * 0.14, 0.2, 0.165], [0.035, 0.022, 0.018]); m.cone(c, [s * 0.14, 0.47, -0.02], 0.065, 0.18, [0, 0, -s * 0.55], 0.6, '#ffd93d'); m.move([2, s, s * 0.2, 0.24], () => { m.ball(t, [s * 0.235, 0.22, -0.02], [0.05, 0.08, 0.065]) }) }
    m.ball('#ffb020', [0, 0.23, 0.22], [0.035, 0.022, 0.03]); m.legs('#ffb020', 0.085, 0.02, 0.09, 0.035, '#ffb020', true); m.tube(c, [0, 0.47, 0], 0.012, 0.07, [0, 0, 0.3]); m.glow = 1; m.ball('#fff59a', [-0.02, 0.54, 0], 0.035); return m.done() })()
  g.dragonling = beast({ body: [0.16, 0.17, 0.2], at: 0.25, color: '#b06cff', top: '#d3a8ff', head: 0.18, hy: 0.52, hz: 0.14, leg: 0.15, lr: 0.05, foot: '#ffd45e', eye: 0.062,
    face: (m, y, z, r) => { m.ball('#d9b8ff', [0, y - r * 0.3, z + r * 0.78], [r * 0.5, r * 0.34, r * 0.42]); for (const s of [-1, 1]) { m.ball(NAVY, [s * r * 0.16, y - r * 0.2, z + r * 1.18], r * 0.06); m.cone('#ffd45e', [s * r * 0.5, y + r * 0.98, z - r * 0.2], r * 0.17, r * 0.65, [-0.45, 0, -s * 0.35]); m.ball(PINK, [s * r * 0.62, y - r * 0.28, z + r * 0.68], [r * 0.16, r * 0.1, r * 0.08]) } },
    extra: (m) => { m.ball('#ffe9a8', [0, 0.23, 0.08], [0.11, 0.13, 0.13]); for (const s of [-1, 1]) m.move([2, s, s * 0.11, 0.34], () => { m.cone('#ff8fc7', [s * 0.27, 0.42, -0.06], 0.11, 0.32, [0, 0, -s * 1.25], 0.16, '#ffd0e8'); m.cone('#ff8fc7', [s * 0.23, 0.35, -0.1], 0.07, 0.22, [0, 0, -s * 1.9], 0.16) })
      m.move([4, 0, 0, -0.16], () => { m.cone('#b06cff', [0, 0.23, -0.34], 0.08, 0.36, [-Math.PI / 2 + 0.25, 0, 0]); m.cone('#ffd45e', [0, 0.29, -0.52], 0.06, 0.11, [-1.2, 0, 0], 0.3) }); for (const [y, z] of [[0.43, -0.07], [0.37, -0.17]]) m.cone('#ffd45e', [0, y, z], 0.04, 0.09, [-0.5, 0, 0], 0.4) } })
  g.dragonhead = (() => { const m = b(), c = '#27d6b4', t = '#9dffe4'; m.glow = 0.25
    m.ball(c, [0, 0, 0], [0.34, 0.31, 0.38], [0, 0, 0], t, 16); m.ball(t, [0, -0.08, 0.34], [0.24, 0.17, 0.22]); m.eyes(0.15, 0.1, 0.26, 0.11)
    for (const s of [-1, 1]) { m.ball(NAVY, [s * 0.08, -0.03, 0.55], 0.028); m.tube('#ffd45e', [s * 0.17, 0.37, -0.12], 0.035, 0.3, [-0.6, 0, -s * 0.4]); m.tube('#ffd45e', [s * 0.25, 0.45, -0.14], 0.022, 0.1, [0, 0, -s * 1.1]); m.tube('#ff8fc7', [s * 0.3, -0.1, 0.4], 0.016, 0.34, [0.3, 0, -s * 1.2]); m.ball(PINK, [s * 0.27, -0.06, 0.24], [0.04, 0.05, 0.07]) }
    for (const [y, z] of [[0.33, -0.08], [0.24, -0.27], [0.09, -0.38]]) m.cone('#ff8fc7', [0, y, z], 0.09, 0.2, [-0.9, 0, 0], 0.4, '#ffd45e'); return m.done() })()
  g.dragontail = (() => { const m = b(), c = '#27d6b4', t = '#9dffe4'; m.glow = 0.25
    m.ball(c, [0, 0, 0], [0.24, 0.23, 0.36], [0, 0, 0], t, 12); m.ball('#ffe9a8', [0, -0.1, 0], [0.17, 0.14, 0.31]); m.cone('#ff8fc7', [0, 0.27, -0.06], 0.09, 0.22, [-0.6, 0, 0], 0.35, '#ffd45e')
    for (const s of [-1, 1]) m.move([2, s, s * 0.18, 0], () => { m.ball('#ffd45e', [s * 0.34, -0.03, -0.03], [0.17, 0.018, 0.08], [0, s * 0.5, 0]) }); return m.done() })()
  g.ember = (() => { const m = b(); m.glow = 1.6; m.add(new THREE.OctahedronGeometry(0.06), '#ffd45e', [0, 0, 0], 1, [0, 0, 0], '#ff7fb0'); return m.done() })()
  // ---- things
  g.egg = (() => { const m = b(), egg = () => lathe([[0, 0], [0.17, 0.035], [0.25, 0.18], [0.22, 0.38], [0.12, 0.52], [0, 0.57]], 20)
    m.add(egg(), '#fff2d8', [0, 0.04, 0], 1, [0, 0, 0], '#ffffff'); for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 0.14 + (i % 4) * 0.095, r = y < 0.2 ? 0.235 : y < 0.35 ? 0.24 : 0.19; m.ball(['#5fe6c4', '#ff9fc0', '#8fd0ff'][i % 3], [Math.cos(a) * r, y + 0.04, Math.sin(a) * r], 0.045, [0, 0, 0], undefined, 8) }
    for (let i = 0; i < 14; i++) { const a = i * 0.449; m.ball(i % 2 ? '#ffd45e' : '#ffe79a', [Math.cos(a) * 0.29, 0.05, Math.sin(a) * 0.29], [0.12, 0.05, 0.06], [0, -a + 1.4, 0], undefined, 7) } return m.done() })()
  const nest = (eggs: boolean) => { const m = b(); for (let i = 0; i < 16; i++) { const a = i * 0.393; m.ball(i % 2 ? '#ffc93d' : '#ffe27a', [Math.cos(a) * 0.23, 0.07 + (i % 3) * 0.012, Math.sin(a) * 0.23], [0.13, 0.055, 0.055], [0, -a + 1.4, (i % 3) * 0.12 - 0.12], undefined, 7) } m.ball('#ffd45e', [0, 0.04, 0], [0.22, 0.04, 0.22]); if (eggs) for (const [x, z] of [[0.07, 0.02], [-0.07, 0.04], [0, -0.08]]) m.ball('#bfe9ff', [x, 0.14, z], [0.065, 0.085, 0.065], [0, 0, x * 2], '#ffffff'); return m.done() }
  g.nest = nest(false); g.eggs = nest(true)
  g.burrow = (() => { const m = b(); m.ball('#6fcf6a', [0, -0.04, -0.14], [0.42, 0.24, 0.36], [0, 0, 0], '#a5ea7c'); m.ball('#1b2350', [0, 0.06, 0.16], [0.19, 0.17, 0.08]); m.add(new THREE.TorusGeometry(0.2, 0.045, 6, 16, Math.PI), '#c9d6ea', [0, 0.04, 0.2]); for (const [x, c] of [[-0.3, '#ff9fc0'], [0.32, '#ffffff'], [0.2, '#ffd93d']] as const) m.ball(c, [x, 0.13, 0.1], 0.04, [0, 0, 0], undefined, 6); return m.done() })()
  g.perch = (() => { const m = b(); m.add(new THREE.CylinderGeometry(0.09, 0.13, 1.1, 9), '#4d6fa8', [0, 0.55, 0], 1, [0, 0, 0], '#8fb6d8'); m.add(new THREE.CylinderGeometry(0.34, 0.26, 0.12, 14), '#ffb347', [0, 1.13, 0], 1, [0, 0, 0], '#ffd97a'); for (let i = 0; i < 5; i++) { const a = i * 1.26; m.ball('#23b35f', [Math.cos(a) * 0.36, 1.05, Math.sin(a) * 0.36], [0.2, 0.035, 0.09], [0, -a, -0.45], '#8be06a') } return m.done() })()
  g.post = (() => { const m = b(); for (const x of [-0.5, 0.5]) { m.tube('#fff3df', [x, 0.27, 0], 0.055, 0.44); m.ball('#ff7f6b', [x, 0.56, 0], 0.075) } for (const y of [0.2, 0.4]) m.add(new THREE.BoxGeometry(1, 0.07, 0.045), '#ffffff', [0, y, 0]); return m.done() })()
  g.bloom = (() => { const m = b(); for (let k = 0; k < 5; k++) { const a = k * 2.4, r = k ? 0.24 : 0, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.2 + (k % 3) * 0.07; m.tube('#3f9a5a', [x, h / 2, z], 0.012, h); for (let i = 0; i < 6; i++) m.ball(['#ffd93d', '#ff7fb0', '#b9a6ff'][k % 3], [x + Math.cos(i * 1.05) * 0.065, h + 0.01, z + Math.sin(i * 1.05) * 0.065], [0.055, 0.022, 0.055], [0, 0, 0], undefined, 6); m.ball('#ff9a1f', [x, h + 0.035, z], 0.035, [0, 0, 0], undefined, 6) } return m.done() })()
  g.drop = (() => { const m = b(); m.glow = 0.5; m.ball('#d5f1ff', [0, 0, 0], 0.1, [0, 0, 0], undefined, 6); return m.done() })()
  g.z = (() => { const m = b(); m.glow = 1; for (const [y, w, r] of [[0.075, 0.15, 0], [-0.075, 0.15, 0], [0, 0.19, 0.78]]) m.add(new THREE.BoxGeometry(w, 0.035, 0.02), '#dff3ff', [0, y, 0], 1, [0, 0, r]); return m.done() })()
  g.print = (() => { const m = b(); m.glow = 2; for (const [x, z] of [[-0.035, 0], [0.035, 0]]) m.ball('#9ff4ff', [x, 0, z], [0.03, 0.008, 0.06], [0, 0, 0], undefined, 6); for (let i = 0; i < 3; i++) m.add(new THREE.OctahedronGeometry(0.022), '#fff9c8', [Math.cos(i * 2.1) * 0.13, 0.03 + i * 0.02, Math.sin(i * 2.1) * 0.13]); return m.done() })()
  g.beam = (() => { const m = b(); m.glow = 1.6; for (let i = 0; i < 22; i++) { const a = i * 2.4, y = i * 0.22; m.add(new THREE.OctahedronGeometry(0.075 - i * 0.0022), i % 2 ? '#fff9c8' : '#9ff4ff', [Math.cos(a) * 0.35, y, Math.sin(a) * 0.35]) } return m.done() })()
  g.hut = (() => { const m = b(); m.add(new THREE.BoxGeometry(1.1, 0.8, 0.9), '#ff6f61', [0, 0.4, 0], 1, [0, 0, 0], '#ff9a7d'); for (const s of [-1, 1]) m.add(new THREE.BoxGeometry(0.78, 0.09, 1.08), '#3f7fd6', [s * 0.29, 1.03, 0], 1, [0, 0, -s * 0.66], '#7fb6ff'); m.add(new THREE.CylinderGeometry(0.01, 0.62, 0.42, 4), '#fff3df', [0, 0.96, 0], [1, 1, 0.9], [0, Math.PI / 4, 0]); m.add(new THREE.CircleGeometry(0.24, 16), '#17244a', [0, 0.26, 0.456]); m.add(new THREE.TorusGeometry(0.24, 0.035, 6, 18), '#fff3df', [0, 0.26, 0.46]); for (let i = 0; i < 7; i++) m.ball(i % 2 ? '#ffd45e' : '#ffe79a', [(i - 3) * 0.17, 0.05, 0.55 + (i % 3) * 0.08], [0.16, 0.05, 0.08], [0, i, 0], undefined, 7); return m.done() })()
  return g
}
