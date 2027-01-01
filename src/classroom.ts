import * as THREE from 'three'
import { buzz, sound } from './audio.ts'
import { Kit, arch, lathe, puff, rbox } from './build.ts'
import { Goo } from './goo.ts'
import { paint } from './paint.ts'
import { DRIFT, LANTERN, LESSONS, MOVES, PUPILS, ZIP, handsUp, thinkTimes, thinkingAfter, type Move, type Round } from './rounds.ts'
import { Slime, slimeMaterial, time } from './slime.ts'
import { ui } from './ui.ts'

const COLS = ['#ffd36b', '#9fe070', '#ff9fc0', '#7fe0c0', '#ffb39a', '#b9a6ff', '#8fd0ff', '#ffd36b', '#7fe0c0', '#ff9fc0', '#9fe070', '#ffb39a']
const armGeo = (() => { const p: number[][] = [[0.0, 0]]; for (let i = 0; i <= 14; i++) { const t = i / 14; p.push([0.2 - 0.07 * t + 0.055 * Math.exp(-((t - 0.9) ** 2) * 60), t * 0.95]) } for (let i = 1; i <= 6; i++) { const a = (i / 6) * Math.PI * 0.5; p.push([0.17 * Math.cos(a), 0.95 + 0.17 * Math.sin(a)]) } return lathe(p, 18) })()

class Pupil {
  s: Slime; arm: THREE.Mesh; bubble: THREE.Sprite; home = new THREE.Vector3(); think = 0; up = false; glow = 0; upT = 0; private a = 0; private av = 0; private b = 0; asleep = 1; eager = 0
  constructor(public i: number, scene: THREE.Scene) {
    this.s = new Slime({ color: COLS[i], gain: 1.35 }); this.s.scale.setScalar(0.62 + (i % 3) * 0.035); scene.add(this.s)
    this.arm = new THREE.Mesh(armGeo, slimeMaterial({ color: COLS[i] }, null)); this.arm.castShadow = true; this.arm.position.set(0.56, 0.95, 0); this.arm.rotation.z = -0.3; this.s.add(this.arm)
    const k = new Kit() // small things that make each one somebody
    if (i % 4 === 1) k.add(lathe([[0.62, 0], [0.6, 0.12], [0.46, 0.36], [0, 0.46]], 24), '#ff6f61', [0, 1.42, 0], [0, 0, 0], 1, '#ff9a7d').add(puff(0.12, 2, 0.1), '#ffffff', [0, 1.92, 0])
    if (i % 4 === 2) k.add(puff(0.17, 2, 0.1, 0, 0.75), '#ff5f86', [0.42, 1.6, 0.16]).add(puff(0.17, 2, 0.1, 0, 0.75), '#ff5f86', [0.12, 1.74, 0.16]).add(puff(0.09, 2, 0), '#ffffff', [0.27, 1.69, 0.22])
    if (i % 4 === 3) for (const x of [-0.24, 0.24]) k.add(new THREE.TorusGeometry(0.19, 0.03, 8, 24), '#ffc64a', [x, 1.08, 0.79])
    if (i === ZIP) k.add(new THREE.ConeGeometry(0.1, 0.4, 10), '#ffb020', [0, 1.86, 0], [0, 0, 0.12]).add(new THREE.ConeGeometry(0.08, 0.32, 10), '#ffb020', [0.17, 1.8, 0], [0, 0, -0.5]).add(new THREE.ConeGeometry(0.08, 0.3, 10), '#ffb020', [-0.17, 1.8, 0], [0, 0, 0.6])
    if (k.parts.length) { const m = new THREE.Mesh(k.geometry(), paint({ grain: 0 })); m.castShadow = true; this.s.mesh.add(m) }
    this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex()[0], depthTest: false, transparent: true })); this.bubble.scale.setScalar(0); this.bubble.renderOrder = 20; scene.add(this.bubble)
  }
  update(dt: number, hints: boolean, waiting: boolean) {
    const t = time.value, s = this.s, d = Math.min(dt, 1 / 30)
    this.av += (((this.up ? 1 : 0) - this.a) * 190 - this.av * 12) * d; this.a += this.av * d; this.arm.visible = this.a > 0.03; const wave = this.up ? Math.sin(t * (this.i === ZIP ? 11 : 4.5) + this.i) * (this.i === ZIP ? 0.3 : 0.12) : 0
    this.arm.scale.set(Math.min(1, this.a * 1.6), Math.max(0.01, this.a), Math.min(1, this.a * 1.6)); this.arm.rotation.z = -0.24 + wave
    if (this.up) this.upT += dt; else this.upT = 0
    const hop = this.i === ZIP && this.up ? Math.abs(Math.sin(t * 7)) * 0.22 : this.eager > 0 ? Math.abs(Math.sin(t * 9 + this.i)) * 0.26 * this.eager : 0; this.eager = Math.max(0, this.eager - dt * 0.7)
    s.position.copy(this.home); s.position.y += hop; s.glow = this.glow * 0.62; s.leanTo.x = Math.sin(t * 0.9 + this.i * 2) * 0.05; s.update(dt); const am = (this.arm.material as THREE.MeshStandardMaterial & { u: { uGlow: { value: number } } }).u; am.uGlow.value = s.mat.u.uGlow.value
    const show = hints && waiting && this.think > 0.08 && !this.up ? 1 : 0; this.b += (show - this.b) * Math.min(1, dt * 9); this.bubble.visible = this.b > 0.02
    const tx = bubbleTex()[Math.min(2, Math.floor(this.think * 3))]; if (this.bubble.material.map !== tx) { this.bubble.material.map = tx }
    this.bubble.scale.setScalar(this.b * (0.6 + 0.14 * this.think)); this.bubble.position.copy(this.home).add(new THREE.Vector3(0.44, 1.34 + Math.sin(t * 2 + this.i) * 0.04, 0.2))
  }
}
let bt: THREE.CanvasTexture[] | null = null
function bubbleTex() { return bt ??= [1, 2, 3].map((n) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#fff'; for (const [x, y, r] of [[40, 52, 28], [64, 42, 30], [88, 54, 28], [64, 66, 30], [34, 98, 9], [22, 114, 5]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() } g.fillStyle = '#001F3F'; for (let i = 0; i < n; i++) { g.beginPath(); g.arc(64 + (i - (n - 1) / 2) * 21, 54, 7.5, 0, 7); g.fill() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }) }

export interface ClassResult { lanterns: number }
class Left extends Error {}
const RZ = 4.3

export class Classroom {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120); pupils: Pupil[] = []; rumi: Slime; goo = new Goo()
  hints = true; holding = false; phase: 'watch' | 'wait' | 'listen' | 'choose' = 'watch'; waited = 0; times = thinkTimes(1); up: number[] = []
  private key!: THREE.DirectionalLight; private hemi!: THREE.HemisphereLight; private lampMat = new THREE.MeshStandardMaterial({ color: '#fff3df', emissive: '#ffb84a', emissiveIntensity: 0 }); private mood = 0; private idle = 0; private blurts = 0
  private waiters: { t: number; tap: boolean; res: () => void; rej: (e: Error) => void }[] = []; private picker: ((i: number) => void) | null = null; private dead = false; private speaker = -1; private tick = 0; private sel = -1; private cam = new THREE.Vector3(); private look = new THREE.Vector3(); private zoom = 0; private press: { i: number; t: number } | null = null; private handN = 0; private coachT = 0; private listenT = 0; private ring: THREE.Mesh
  constructor(env: THREE.Texture, color: string, hi: boolean) {
    this.scene.environment = env; this.scene.environmentIntensity = 0.6; this.scene.background = new THREE.Color('#0d3350'); this.room(hi)
    for (let i = 0; i < 12; i++) this.pupils.push(new Pupil(i, this.scene))
    this.rumi = new Slime({ color }, true); this.rumi.scale.setScalar(0.98); this.rumi.position.set(0, 0, RZ); this.scene.add(this.rumi, this.goo)
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.035, 8, 48), new THREE.MeshBasicMaterial({ color: '#ffc64a' })); this.ring.rotation.x = Math.PI / 2; this.ring.visible = false; this.scene.add(this.ring)
  }
  private room(hi: boolean) {
    const k = new Kit(), m = paint({ grain: 0.05, rim: 0.12 })
    k.add(new THREE.CircleGeometry(15, 64).rotateX(-Math.PI / 2), '#4f9fb0', [0, 0, 0]); k.add(new THREE.RingGeometry(2.1, 2.3, 64).rotateX(-Math.PI / 2), '#bfe8e6', [0, 0.012, RZ]); k.add(new THREE.CircleGeometry(2.1, 64).rotateX(-Math.PI / 2), '#76c4c6', [0, 0.01, RZ])
    for (let r = 0; r < 4; r++) k.add(rbox(34, 0.95 + r * 0.9, 1.75, 0.16), ['#9cc3e0', '#8fb8d8', '#9cc3e0', '#8fb8d8'][r], [0, (0.95 + r * 0.9) / 2 - 0.25, -r * 1.7 - 0.1], [0, 0, 0], 1, '#fff8ec')
    // back wall with three windows onto the planet
    k.add(new THREE.PlaneGeometry(40, 20), '#2f7f97', [0, 8, -7.6], [0, 0, 0], 1, '#8fd3d6'); k.add(rbox(40, 0.3, 0.3, 0.1), '#fff3df', [0, 4.3, -7.5])
    for (const x of [-4.1, 0, 4.1]) { k.add(arch(2.5, 3.7, 0.2), '#fff3df', [x, 5.0, -7.6]); k.add(rbox(2.9, 0.22, 0.6, 0.08), '#ffffff', [x, 4.95, -7.3]); k.add(rbox(0.1, 3.3, 0.1, 0.03), '#fff3df', [x, 6.8, -7.26]); k.add(rbox(2.2, 0.1, 0.1, 0.03), '#fff3df', [x, 6.6, -7.26]) }
    for (const [x, c] of [[-4.8, '#ff7f9d'], [-3.5, '#ffc64a'], [0.7, '#ff7f9d'], [4.6, '#ffc64a']] as [number, string][]) { k.add(lathe([[0.16, 0], [0.24, 0.3], [0.27, 0.34], [0, 0.34]], 18), '#ff6f61', [x, 5.06, -7.1]); k.add(puff(0.3, 3, 0.35, x), '#14806a', [x, 5.6, -7.1], [0, 0, 0], 1, '#86d979'); for (let i = 0; i < 4; i++) k.add(puff(0.08, 1, 0), c, [x + Math.cos(i * 1.9) * 0.24, 5.68 + Math.sin(i * 2.3) * 0.14, -6.86]) }
    for (const x of [-7.4, 7.4]) { k.add(rbox(2.4, 4.6, 0.7, 0.1), '#1f6f8b', [x, 5.2, -7.2], [0, 0, 0], 1, '#3a93a8'); for (let s = 0; s < 3; s++) { k.add(rbox(2.1, 1.2, 0.2, 0.05), '#124a66', [x, 3.85 + s * 1.4, -6.93]); for (let b = 0; b < 8; b++) k.add(rbox(0.16, 0.7 + ((b * 7 + s * 3) % 4) * 0.09, 0.3, 0.03), ['#ff7f6b', '#ffc64a', '#8fd0ff', '#fff3df', '#63cf8c'][(b * 3 + s) % 5], [x - 0.85 + b * 0.22, 3.72 + s * 1.4, -6.75], [0, 0, (b * 5 + s) % 7 === 0 ? 0.14 : 0]) } }
    // bunting
    for (let i = 0; i < 27; i++) { const x = (i - 13) * 0.62, y = 9.5 + 0.045 * x * x * (1 - 0) * 0.5 + 0.14 * Math.sin(i * 1.1); const s = new THREE.Shape(); s.moveTo(-0.24, 0); s.lineTo(0.24, 0); s.lineTo(0, -0.5); k.add(new THREE.ShapeGeometry(s), ['#ff6f61', '#ffc64a', '#fff3df', '#63cf8c'][i % 4], [x, y, -6.2], [0.12, 0, 0]) }
    const mesh = new THREE.Mesh(k.geometry(), m); mesh.receiveShadow = true; mesh.castShadow = true; this.scene.add(mesh)
    const sky = new THREE.ShaderMaterial({ uniforms: { t: time, m: { value: 0 } }, vertexShader: 'varying vec3 p; void main(){ p = (modelMatrix * vec4(position,1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(p,1.); }', fragmentShader: `varying vec3 p; uniform float t, m; void main(){ float y = (p.y - 5.) / 3.6; vec3 a = mix(vec3(.13,.28,.46), vec3(.04,.13,.28), y), b = mix(vec3(1.,.82,.58), vec3(.32,.7,.94), smoothstep(.1,.9,y)); vec3 c = mix(a,b,m); float h = .24 + .1 * sin(p.x * .9 + 1.) + .05 * sin(p.x * 2.3); c = mix(c, mix(vec3(.03,.2,.24), vec3(.3,.68,.36), m), smoothstep(h+.012,h-.012,y)); float h2 = .12 + .07 * sin(p.x * 1.7 + 3.); c = mix(c, mix(vec3(.02,.14,.19), vec3(.16,.52,.36), m), smoothstep(h2+.012,h2-.012,y)); gl_FragColor = vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })
    this.skyM = sky; for (const x of [-4.1, 0, 4.1]) { const g = new THREE.Mesh(arch(2.1, 3.4, 0.01), sky); g.position.set(x, 5.12, -7.37); this.scene.add(g) }
    // hanging lamps
    for (const x of [-5.1, -1.75, 1.75, 5.1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 4, 5), m0('#fff3df')); c.position.set(x, 11, -3.5); const b = new THREE.Mesh(new THREE.SphereGeometry(0.36, 24, 18), this.lampMat); b.position.set(x, 8.8, -3.5); const h = new THREE.Mesh(lathe([[0.55, 0], [0.5, 0.06], [0.14, 0.34], [0, 0.36]], 24), m0('#1f6f8b')); h.position.set(x, 8.95, -3.5); this.scene.add(c, b, h) }
    // cushions follow the seats
    this.cush = Array.from({ length: 12 }, (_, i) => { const c = new THREE.Mesh(lathe([[0, 0], [0.62, 0], [0.7, 0.07], [0.62, 0.16], [0, 0.17]], 28), m0(['#ff6f61', '#fff3df', '#1f6f8b'][i % 3])); c.receiveShadow = true; this.scene.add(c); return c })
    this.hemi = new THREE.HemisphereLight('#a9d4ff', '#3b6f86', 0.5); this.key = new THREE.DirectionalLight('#ffe2b0', 1); this.key.position.set(-7, 13, 9); this.key.castShadow = true; this.key.shadow.mapSize.setScalar(hi ? 2048 : 1024); Object.assign(this.key.shadow.camera, { left: -10, right: 10, top: 12, bottom: -6, near: 2, far: 36 }); this.key.shadow.normalBias = 0.04; this.key.shadow.radius = 5; this.scene.add(this.hemi, this.key)
  }
  private skyM!: THREE.ShaderMaterial; private cush: THREE.Mesh[] = []
  resize(w: number, h: number) {
    const a = w / h, cols = a < 0.85 ? 3 : a < 1.25 ? 4 : 6, rows = 12 / cols, sx = a < 0.85 ? 1.72 : a < 1.25 ? 1.95 : 2.0
    this.pupils.forEach((p, i) => { const o = [5, 1, 8, 3, 10, 0, 6, 2, 11, 7, 4, 9][i], r = Math.floor(o / cols), c = o % cols; p.home.set((c - (cols - 1) / 2) * sx + (cols === 6 ? (c < 3 ? -0.55 : 0.55) : 0) + (r % 2 ? 0.14 : -0.14), 0.7 + r * 0.9 + 0.14, -r * 1.7); this.cush[i].position.set(p.home.x, p.home.y - 0.14, p.home.z) })
    const halfW = ((cols - 1) * sx) / 2 + 0.98 + (cols === 6 ? 0.55 : 0), top = 0.84 + (rows - 1) * 0.9 + 2.0, D = 15.5
    // widen the view and slide it until pupils and Rumi sit between the question on top and the buttons below
    const wideUi = h < 560, Z = ui.zoom(), hi = (wideUi ? 74 : 142) * Z, lo = h - (wideUi ? 92 : 142) * Z, c = this.camera, v = new THREE.Vector3(), py = (x: number, y: number, z: number) => ((1 - v.set(x, y, z).project(c).y) / 2) * h
    c.aspect = a; let deg = THREE.MathUtils.radToDeg(Math.atan(halfW / (D - 1) / a) * 2), ly = 2.2; c.position.set(0, 5.6, D)
    for (let n = 0; n < 70; n++) { c.fov = deg; c.lookAt(0, ly, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); const t = py(0, top, -(rows - 1) * 1.7), b = py(0, 0, RZ + 0.9), mid = (t + b - hi - lo) / 2, unit = py(0, 0, 0) - py(0, 1, 0); ly -= (mid / unit) * 0.7; if (b - t > lo - hi) deg += 0.6; else if (Math.abs(mid) < 2) break }
    this.cam.set(0, 5.6, D); this.look.set(0, ly, 0)
  }
  // ---- script helpers
  private gate() { if (this.dead) throw new Left() }
  beat(sec: number, tap = false) { this.gate(); return new Promise<void>((res, rej) => this.waiters.push({ t: sec, tap, res, rej })) }
  private async tip(t: string) { ui.coach(t, true); await this.beat(0.35); await this.beat(60, true); ui.coach(null) }
  leave() { this.dead = true; this.waiters.splice(0).forEach((w) => w.rej(new Left())); this.picker?.(-1) }
  private async type(i: number, text: string, hold = false) {
    this.speaker = i; const p = this.pupils[i]; p.s.talk(0); let shown = 0
    if (hold) { this.phase = 'listen'; this.listenT = 0; const total = text.length / 13; ui.hold('Hold to keep listening'); while (shown < text.length) { await this.beat(0.03); const n = Math.min(text.length, Math.floor((this.listenT / total) * text.length)); if (n > shown) { if (n % 2) sound.say(i); p.s.talk(0.12); ui.say(PUPILS[i], text.slice(0, n)); shown = n } } ui.hold(null); this.phase = 'watch'; return }
    for (const w of text.split(/(?<= )/)) { shown += w.length; ui.say(PUPILS[i], text.slice(0, shown)); sound.say(i); p.s.talk(0.25); await this.beat(/[….!?]\s*$/.test(w) ? 0.34 : 0.13) }
  }
  private async pose(q: string) { this.pupils.forEach((p) => { p.think = 0; p.up = false; p.glow *= 0.25; p.s.faceName = 'sleepy'; p.s.look.set(0, 0) }); this.up = []; this.waited = 0; this.handN = 0; this.speaker = -1; ui.say(null); ui.ask(q); sound.morph(); this.rumi.morph('blob'); this.rumi.faceName = 'happy'; this.rumi.talk(1.3); this.rumi.kick(3); await this.beat(1.25); this.pupils.forEach((p) => (p.s.faceName = 'think')) }
  /** silence, until the player calls on someone */
  private async listenFor(min: number, guided: boolean): Promise<{ who: number; n: number; wait: number }> {
    this.phase = 'wait'; this.idle = 0; this.blurts = 0; this.minHands = min; this.guided = guided; ui.hold('Press and hold to wait')
    const who = await new Promise<number>((r) => (this.picker = r)); this.picker = null; this.gate(); ui.hold(null); ui.coach(null); this.phase = 'watch'; this.sel = -1
    const n = this.up.length, wait = this.waited; this.rumi.morph('blob'); this.rumi.sandOn = 0; sound.good(); this.call(who); return { who, n, wait }
  }
  private minHands = 1; private guided = false
  private call(i: number) { this.speaker = i; this.pupils.forEach((p, j) => { p.up = false; p.s.faceName = this.up.includes(j) || j === i ? 'calm' : 'flat'; p.s.look.set(j === i ? 0 : Math.sign(this.pupils[i].home.x - p.home.x) * 0.16, 0) }); this.pupils[i].s.faceName = 'eager'; this.pupils[i].s.kick(5); this.zoom = 1; buzz(14) }

  async play(set: number, o: { onLantern: (lit: boolean[]) => void }): Promise<{ rows: { label: string; n: number; wait: number; lit: boolean }[]; voices: number; lanterns: number }> {
    const L = LESSONS[set % LESSONS.length], rows: { label: string; n: number; wait: number; lit: boolean }[] = [], voices = new Set<number>(), lit = [false, false, false, false], seed = Math.floor(Math.random() * 1e6)
    this.pupils.forEach((p) => { p.glow = 0; p.think = 0; p.up = false }); ui.dots(-1, lit); this.hints = true
    // 1. what usually happens
    await this.beat(0.7); await this.pose(L.first.ask); this.pupils[ZIP].up = true; this.up = [ZIP]; this.pupils[ZIP].glow = 1; sound.hand(0); this.pupils[ZIP].s.faceName = 'eager'; await this.beat(0.5); this.rumi.talk(0.8); ui.coach('Zip is quick, as always. Tap Zip.')
    this.phase = 'choose'; this.sel = ZIP; await new Promise<number>((r) => (this.picker = r)); this.picker = null; this.gate(); this.phase = 'watch'; this.sel = -1; ui.coach(null); sound.tap(); this.call(ZIP); voices.add(ZIP); await this.type(ZIP, L.first.zip); await this.beat(0.9); rows.push({ label: 'first', n: 1, wait: 1, lit: false })
    await this.tip('One voice. The other eleven never got time to think.'); ui.say(null); this.zoom = 0
    // 2. the same question, with silence
    await this.tip('Ask it again. This time press and hold, and say nothing.'); this.times = thinkTimes(seed); await this.pose(L.first.ask); let r = await this.listenFor(5, true); voices.add(r.who); await this.type(r.who, L.first.after); this.spread(r.n, 'flat'); await this.beat(1.1); rows.push({ label: 'wait', n: r.n, wait: r.wait, lit: false })
    await this.tip(`Same question, ${r.wait.toFixed(1)} seconds of silence, and ${r.n} pupils were thinking.`); ui.say(null); this.zoom = 0; await this.tip('Get most of the class thinking to light a lantern. There are four.')
    // 3. four real questions
    for (let q = 0; q < 4; q++) {
      const R = L.rounds[q]; this.hints = R.hints; ui.dots(q, lit); if (!R.hints) await this.tip('Last one. No thought bubbles, no help. Watch the faces.')
      this.times = thinkTimes(seed + q * 7 + 1); await this.pose(R.ask); r = await this.listenFor(1, false); voices.add(r.who)
      const quick = r.wait < 1.4 && r.who === ZIP; await this.type(r.who, R.answer); await this.beat(0.5)
      if (q === 0) ui.prompt('Right answer. What now?')
      else if (q === 1) ui.prompt('They stopped halfway. What now?'); else if (q === 2) ui.prompt('That’s a mistake. What now?')
      const n = await this.respond(R, r.who, r.n); lit[q] = n >= LANTERN; rows.push({ label: String(q + 1), n, wait: r.wait, lit: lit[q] }); ui.dots(q, lit); o.onLantern(lit)
      if (lit[q]) { sound.win(); this.pupils.forEach((p) => { if (p.glow > 0.5) { p.eager = 1; p.s.faceName = 'joy' } }); this.rumi.faceName = 'joy'; this.rumi.kick(6); buzz(30); this.goo.burst(new THREE.Vector3(0, 6.5, -2), '#ffc64a', 46, 5, 0.11, 7); await this.beat(1.5) }
      else await this.tip(quick || r.n < 6 ? `Only ${r.n} had an idea before you called a name. Hold the silence longer.` : 'Fewer pupils are thinking now than before you replied.')
      ui.say(null); ui.coach(null); this.zoom = 0
    }
    this.hints = false; await this.beat(0.3); return { rows, voices: voices.size, lanterns: lit.filter(Boolean).length }
  }
  private spread(n: number, e: 'opens' | 'flat' | 'closes') { const order = [...new Set([this.speaker, ...this.up, ...this.pupils.map((p) => p.i)])], k = thinkingAfter(n, e); this.pupils.forEach((p) => { const on = order.indexOf(p.i) < k; if (on && p.glow < 0.5) { p.eager = 1; this.goo.burst(p.s.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1.2, 0)), '#ffc64a', 5, 2, 0.06) } p.glow = on ? 1 : 0; p.s.faceName = on ? 'content' : 'sleepy' }); return k }
  private async respond(R: Round, who: number, n: number) {
    let left = Object.keys(R.replies) as Move[], now = n, tries = 0; if (!R.hints) left = ['question', 'ear', 'magnifier', 'megaphone', 'star']
    for (;;) {
      this.phase = 'choose'; const mv = await new Promise<Move>((res, rej) => { this.picker = () => rej(new Left()); ui.choose(left).then(res) }); this.picker = null; ui.prompt(null); this.gate(); this.phase = 'watch'
      const a = R.replies[mv]!; this.rumi.morph(MOVES[mv].form, 0.5); sound.morph(); this.goo.burst(this.rumi.position.clone().add(new THREE.Vector3(0, 1.2, 0)), this.rumi.mat.color, 14, 3.2, 0.09); this.rumi.faceName = mv === 'megaphone' ? 'talk' : mv === 'ear' ? 'calm' : mv === 'magnifier' ? 'curious' : 'happy'; await this.beat(0.55)
      if (a.rumi) { ui.ask(a.rumi); this.rumi.talk(1.1); await this.beat(1.3) }
      this.pupils[who].s.faceName = a.effect === 'closes' ? 'flat' : a.effect === 'opens' ? 'curious' : 'calm'
      if (a.pupil) { await this.type(who, a.pupil, mv === 'ear'); await this.beat(0.4) }
      now = this.spread(now, a.effect); if (a.effect === 'opens') sound.good(); else if (a.effect === 'closes') sound.close(); else sound.flat()
      await this.beat(0.6); await this.tip(a.coach); if (a.effect === 'opens' || !R.hints || ++tries >= 2) break
      left = left.filter((m) => m !== mv); ui.ask(R.ask); ui.say(PUPILS[who], R.answer); ui.prompt('Try a different shape.')
    }
    this.rumi.morph('blob'); return now
  }
  // ---- input
  private at(x: number, y: number) { let b = -1, bd = Math.max(46, innerWidth * 0.08); const v = new THREE.Vector3(); this.pupils.forEach((p, i) => { v.copy(p.home); v.y += 0.75; v.project(this.camera); const d = Math.hypot(((v.x + 1) / 2) * innerWidth - x, ((1 - v.y) / 2) * innerHeight - y); if (d < bd) { bd = d; b = i } }); return b }
  down(x: number, y: number) { const w = this.waiters.find((w) => w.tap); if (w) { this.waiters.splice(this.waiters.indexOf(w), 1); sound.tap(); w.res(); return } const i = this.at(x, y); this.press = { i: i >= 0 && this.pupils[i].up && this.picker ? i : -1, t: 0 }; if (this.press.i < 0) this.hold(true) }
  release() { const p = this.press; this.press = null; if (p && p.i >= 0 && !this.holding) this.pick(p.i); this.hold(false) }
  hold(on: boolean) { if (on === this.holding) return; if (on && this.phase !== 'wait' && this.phase !== 'listen') return; this.holding = on; if (on) { ui.hold(null); sound.morph(); this.rumi.morph(this.phase === 'listen' ? 'ear' : 'hourglass', 0.42); sound.pad(0.34) } else { sound.pad(0.1); if (this.phase === 'wait') { this.idle = 0; if (this.guided || this.waited < 1.3) ui.coach(this.up.length >= this.minHands && this.up.length > 1 ? `You waited ${this.waited.toFixed(1)} seconds. Tap a raised hand.` : 'Not yet. Hold a little longer.') } else if (this.phase === 'listen') ui.hold('Hold to keep listening') } }
  pick(i: number) { if (!this.picker || !this.pupils[i]?.up) return; if (this.phase === 'wait' && this.up.length < this.minHands) { ui.coach('Zip again? Wait for more hands first.'); sound.flat(); this.pupils[i].s.kick(-3); return } this.picker(i) }
  keydown(e: KeyboardEvent) {
    if (e.key === ' ') { e.preventDefault(); if (!e.repeat) { const w = this.waiters.find((w) => w.tap); if (w) this.down(-999, -999); else this.hold(true) } }
    if (e.key === 'Enter') { const w = this.waiters.find((w) => w.tap); if (w) this.down(-999, -999); else if (this.sel >= 0) this.pick(this.sel) }
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && this.picker) { const u = this.pupils.filter((p) => p.up).sort((a, b) => a.home.x - b.home.x || a.home.y - b.home.y).map((p) => p.i); if (u.length) this.sel = u[(u.indexOf(this.sel) + (e.key === 'ArrowRight' ? 1 : u.length - 1 + (this.sel < 0 ? 1 : 0))) % u.length] }
  }
  keyup(e: KeyboardEvent) { if (e.key === ' ') this.hold(false) }

  update(dt: number) {
    for (const w of [...this.waiters]) if ((w.t -= dt) <= 0) { this.waiters.splice(this.waiters.indexOf(w), 1); w.res() }
    if (this.press && this.press.i >= 0 && (this.press.t += dt) > 0.26 && !this.holding) this.hold(true)
    const r = this.rumi
    if (this.phase === 'wait') {
      if (this.holding) {
        const before = this.up.length; this.waited += dt; this.up = handsUp(this.waited, this.times); this.pupils.forEach((p, i) => { p.think = Math.min(1, this.waited / this.times[i]); const u = this.up.includes(i); if (u && !p.up) { sound.hand(this.handN++); buzz(8); p.s.kick(4.5); p.s.faceName = i === ZIP ? 'eager' : 'joy'; p.glow = 1; this.goo.burst(p.s.position.clone().add(new THREE.Vector3(0.4, 1.3, 0.3)), COLS[i], 6, 2, 0.06) } if (!u && p.up) { p.s.faceName = 'sleepy'; p.glow = 0; p.s.kick(-3); sound.flat() } p.up = u })
        this.tick += dt; if (this.tick > 1) { this.tick = 0; sound.tick() } r.sand = Math.min(1, this.waited / DRIFT); r.sandOn = Math.min(1, r.sandOn + dt * 3); r.glow = 0.5; r.faceName = this.waited > DRIFT ? 'unsure' : 'calm'
        if (this.guided) { const s = this.waited < 1.5 ? 'It feels long. Stay quiet.' : this.up.length < 5 ? 'They are thinking. Keep holding.' : this.waited > DRIFT ? 'Too long now. Let go and choose.' : 'Look at those hands. Let go when you’re ready.'; if (s !== this.lastTip) { this.lastTip = s; ui.coach(s) } } else if (before && this.waited > DRIFT && this.waited - dt <= DRIFT) ui.coach('Some of them are drifting. Choose someone.')
      } else {
        r.glow = 0; this.idle += dt; if (this.idle > (this.waited ? 7 : 4.5) && this.blurts < 2) { this.idle = 0; this.blurts++; this.waited *= 0.6; r.talk(0.9); r.kick(4); r.morph('blob'); ui.coach('“Anyone? Come on!” Rumi filled the silence and broke their thinking.'); sound.close(); this.up = handsUp(this.waited, this.times); this.pupils.forEach((p, i) => { p.up = this.up.includes(i); if (!p.up) { p.glow = 0; p.think = Math.min(1, this.waited / this.times[i]) } p.s.kick(-2) }); ui.hold('Press and hold to wait') }
      }
    } else { r.glow = this.holding ? 0.4 : 0; r.sandOn = Math.max(0, r.sandOn - dt * 3); if (this.phase === 'listen' && this.holding) this.listenT += dt }
    r.rotation.y = THREE.MathUtils.lerp(r.rotation.y, this.holding ? 0.0 : 0.3, Math.min(1, dt * 5)); r.leanTo.set(Math.sin(time.value * 1.3) * 0.05, 0); r.update(dt)
    const mean = this.pupils.reduce((a, p) => a + p.glow, 0) / 12; this.mood += (mean - this.mood) * Math.min(1, dt * 1.6); const m = this.mood
    this.key.intensity = 0.7 + 1.35 * m; this.key.color.set('#9cc6ff').lerp(WARM, Math.min(1, m * 1.5)); this.hemi.intensity = 0.55 + 0.2 * m; this.lampMat.emissiveIntensity = m * 1.8; this.skyM.uniforms.m.value = m; this.scene.environmentIntensity = 0.3 + 0.2 * m
    this.pupils.forEach((p) => p.update(dt, this.hints, this.phase === 'wait')); this.goo.tick(dt)
    if (this.sel >= 0) { this.ring.visible = true; this.ring.position.copy(this.pupils[this.sel].home); this.ring.position.y += 0.08; this.ring.scale.setScalar(0.95 + 0.06 * Math.sin(time.value * 6)) } else this.ring.visible = false
    this.zt += (this.zoom - this.zt) * Math.min(1, dt * 3); const f = this.speaker >= 0 ? this.pupils[this.speaker].home : this.look
    this.camera.position.copy(this.cam); this.camera.position.x += Math.sin(time.value * 0.3) * 0.12 + f.x * 0.12 * this.zt; this.camera.position.z -= this.zt * 0.9; this.camera.lookAt(this.look.x + f.x * 0.1 * this.zt, this.look.y, 0)
    if (this.speaker >= 0) { const v = new THREE.Vector3().copy(this.pupils[this.speaker].home); v.y += 1.42; v.project(this.camera); ui.sayAt(((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight) }
  }
  private zt = 0; private lastTip = ''
}
const WARM = new THREE.Color('#ffe0ad'), m0 = (c: string) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })
export { Left }
