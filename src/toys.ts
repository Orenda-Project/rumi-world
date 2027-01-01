// Things the wind plays with: kites on pegs that anybody can take for a walk, and the whirlwind of the desert that throws you up.
import * as THREE from 'three'
import { Kit, rbox } from './build.ts'
import { LAND, R, dirOf } from './ground.ts'
import { paint } from './paint.ts'
import { time } from './slime.ts'

const PEGS = [dirOf(9, 62), dirOf(13, 250), dirOf(38, 200), dirOf(84, 222), dirOf(66, 84)], HUES = [['#ff6f61', '#ffd36b'], ['#5fb8ff', '#ffffff'], ['#a98bff', '#ffc2e0'], ['#ffc64a', '#ff7fa8'], ['#4fd6b0', '#fff3c4']]
interface Kite { n: THREE.Vector3; g: THREE.Group; tail: THREE.Mesh[]; string: THREE.Line; base: THREE.Vector3; at: THREE.Vector3 }
export class Toys extends THREE.Group {
  kites: Kite[] = []; mine = -1; whirl = new THREE.Group(); whirlN = new THREE.Vector3(); private rings: THREE.Mesh[] = []; private v = new THREE.Vector3(); private w = new THREE.Vector3(); private e = new THREE.Vector3(); private m = new THREE.Matrix4()
  constructor(private ground: (n: THREE.Vector3) => number) {
    super()
    PEGS.forEach((n, i) => {
      const [A, B] = HUES[i], g = new THREE.Group(), k = new Kit(), tri = (p: number[][], c: string) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); q.computeVertexNormals(); k.add(q, c) }, T = [0, 0.95, 0], L = [-0.72, 0.2, 0], O = [0.72, 0.2, 0], D = [0, -0.95, 0], M = [0, 0.2, 0.14]
      tri([...[T, L, M], ...[O, M, D]], A); tri([...[T, M, O], ...[L, D, M]], B); for (const s of [-1, 1]) k.add(new THREE.SphereGeometry(0.085, 10, 8), '#001f3f', [s * 0.2, 0.3, 0.13]); k.add(new THREE.TorusGeometry(0.2, 0.028, 6, 16, Math.PI * 0.7), '#001f3f', [0, 0.22, 0.13], [0, 0, -Math.PI * 0.85])
      const mesh = new THREE.Mesh(k.geometry(), paint({ double: true, lit: 0.5 })); g.add(mesh); const tail = [0, 1, 2, 3].map((j) => { const t = new THREE.Mesh(new Kit().add(new THREE.ConeGeometry(0.12, 0.26, 4), j % 2 ? A : B, [-0.13, 0, 0], [0, 0, -1.57]).add(new THREE.ConeGeometry(0.12, 0.26, 4), j % 2 ? A : B, [0.13, 0, 0], [0, 0, 1.57]).geometry(), paint({ double: true, lit: 0.5 })); this.add(t); return t })
      const string = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(39), 3)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 })); string.frustumCulled = false
      const peg = new THREE.Mesh(new Kit().add(rbox(0.16, 0.7, 0.16, 0.05), '#ffffff', [0, 0.3, 0]).add(new THREE.SphereGeometry(0.15, 12, 10), A, [0, 0.72, 0]).geometry(), paint({})); peg.castShadow = true; peg.position.copy(n).multiplyScalar(ground(n)); peg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n)
      this.add(g, string, peg); this.kites.push({ n, g, tail, string, base: new THREE.Vector3(), at: n.clone().multiplyScalar(R + 8) })
    })
    for (let i = 0; i < 7; i++) { const f = i / 6, r = new THREE.Mesh(new THREE.TorusGeometry(0.35 + f * f * 1.7, 0.1 + f * 0.13, 6, 26, Math.PI * 1.55), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffe2a0').lerp(new THREE.Color('#ffb98a'), f), transparent: true, opacity: 0.62 - f * 0.25, depthWrite: false })); r.rotation.x = Math.PI / 2; const h = new THREE.Group(); h.add(r); h.position.y = 0.25 + f * 4.6; this.whirl.add(h); this.rings.push(h as unknown as THREE.Mesh) } this.add(this.whirl)
  }
  /** `hand` is where the player's string starts; `t` the shared clock */
  tick(dt: number, t: number, hand: THREE.Vector3, head: THREE.Vector3, eye: THREE.Vector3) {
    const T = time.value, v = this.v, w = this.w
    this.kites.forEach((k, i) => {
      if (this.mine === i) k.base.copy(hand); else k.base.copy(k.n).multiplyScalar(this.ground(k.n) + 0.72); const near = k.base.distanceTo(eye) < 60 && k.base.dot(eye) > 0; k.g.visible = k.string.visible = near; k.tail.forEach((m) => (m.visible = near)); if (!near) return
      v.copy(k.base).normalize(); w.set(0.3, 1, 0.2).cross(v).normalize(); const s = T * 0.7 + i * 2.1, own = this.mine === i; if (own) w.copy(head) /* in front, where the player can see it */; const goal = this.e.copy(k.base).addScaledVector(v, (own ? 3.1 : 5.6) + (own ? 0.4 : 0.8) * Math.sin(s * 1.3)).addScaledVector(w, (own ? 4.2 : 3.2) + Math.sin(s * 0.7) * 0.6).addScaledVector(w.clone().cross(v), 1.7 * Math.sin(s)); if (k.at.distanceTo(goal) > 15) k.at.copy(goal); else k.at.lerp(goal, 1 - Math.exp(-dt * 2.2))
      k.g.position.copy(k.at); this.m.lookAt(this.mine === i ? eye : k.base, k.at, v); k.g.quaternion.setFromRotationMatrix(this.m); k.g.rotateZ(0.3 * Math.cos(s)); const end = w.set(0, -0.95, 0).applyQuaternion(k.g.quaternion).add(k.at).clone(), wind = new THREE.Vector3(0.3, 1, 0.2).cross(v).normalize()
      k.tail.forEach((m, j) => { m.position.copy(end).addScaledVector(v, -0.34 * (j + 0.6)).addScaledVector(wind, 0.16 * (j + 1) + 0.14 * (j + 1) * Math.sin(T * 4 - j)); m.quaternion.copy(k.g.quaternion) })
      const p = k.string.geometry.attributes.position as THREE.BufferAttribute; for (let j = 0; j < 13; j++) { const f = j / 12; w.copy(k.base).lerp(k.at, f).addScaledVector(v, -0.9 * Math.sin(f * Math.PI)); p.setXYZ(j, w.x, w.y, w.z) } p.needsUpdate = true
    })
    const c = LAND.desert.n; v.set(0, 1, 0).cross(c).normalize(); w.copy(c).cross(v); this.whirlN.copy(c).addScaledVector(v, 0.2 * Math.sin(t * 0.043) + 0.05 * Math.sin(t * 0.31)).addScaledVector(w, 0.2 * Math.cos(t * 0.031) + 0.05 * Math.cos(t * 0.27)).normalize()
    this.whirl.position.copy(this.whirlN).multiplyScalar(this.ground(this.whirlN)); this.whirl.quaternion.setFromUnitVectors(v.set(0, 1, 0), this.whirlN); this.whirl.visible = this.whirl.position.distanceTo(eye) < 70; if (this.whirl.visible) this.rings.forEach((r, i) => { r.rotation.y = -T * (9 - i * 0.7); r.position.x = Math.sin(T * 2.2 - i * 0.6) * 0.09 * i; r.position.z = Math.cos(T * 2.2 - i * 0.6) * 0.09 * i })
  }
  /** the peg beside this spot */
  peg(n: THREE.Vector3) { const i = this.kites.findIndex((k) => k.n.distanceTo(n) * R < 2.2); return i }
}
