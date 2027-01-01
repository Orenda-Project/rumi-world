import * as THREE from 'three'
import './calm.css'
import { buzz, sound } from './audio.ts'
import { Kit, arch, lathe, puff, rbox } from './build.ts'
import { BREATHS, ROOM, VISITS, air, breathe, lit as isLit, type Mood, type Opt, type Prop, type Visit } from './calm-rules.ts'
import { T } from './i18n.ts'
import { paint } from './paint.ts'
import { Room, type Session } from './room.ts'
import { Slime, time } from './slime.ts'
import { el, esc, gone, ui } from './ui.ts'

const PUPIL: Record<string, string> = { Bobo: '#ffb39a', Tara: '#b9a6ff', Pip: '#7fe0c0', Nim: '#ffd36b', Gul: '#8fd0ff', Kiki: '#9fe070', Moti: '#ff9d5c', Sana: '#6fd8e0' }
/** for a pupil who would look just like the player's Rumi */
const TWIN = '#8c9cff'
const CLOUD: Record<Mood, string> = { angry: '#ff4f63', quiet: '#8794d8', tired: '#b79ae6', scared: '#6b5fd0', worried: '#48aecb' }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const heart = (r: number, d = 0.08) => { const s = new THREE.Shape(); s.moveTo(0, -r); s.bezierCurveTo(-r * 1.5, -r * 0.1, -r, r, 0, r * 0.4); s.bezierCurveTo(r, r, r * 1.5, -r * 0.1, 0, -r); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: r * 0.12, bevelThickness: r * 0.12, bevelSegments: 2, curveSegments: 10 }) }

/** the little scene in the memory bubble: what happened before */
function prop(p: Prop) {
  const k = new Kit()
  if (p === 'game') { for (const x of [-0.5, 0.5]) k.add(rbox(0.09, 0.85, 0.09, 0.03), '#1f4f8f', [x, 0, 0]); k.add(rbox(1.09, 0.09, 0.09, 0.03), '#1f4f8f', [0, 0.43, 0]); for (let i = -2; i < 3; i++) k.add(rbox(0.02, 0.8, 0.02, 0.005), '#8fb7e8', [i * 0.18, 0, -0.05]); k.add(new THREE.SphereGeometry(0.2, 24, 16), '#ff9a1f', [0.06, -0.24, 0.2], [0, 0, 0], 1, '#fff08a') }
  if (p === 'move') { k.add(rbox(0.5, 0.42, 0.3, 0.05), '#ffb347', [-0.36, -0.24, 0]); k.add(rbox(0.38, 0.32, 0.3, 0.05), '#ff8f76', [-0.32, 0.17, 0]); k.add(rbox(0.07, 0.43, 0.32, 0.01), '#fff1d0', [-0.36, -0.24, 0]); k.add(rbox(0.46, 0.44, 0.28, 0.04), '#ffffff', [0.34, -0.23, 0]); k.add(new THREE.ConeGeometry(0.42, 0.34, 4).rotateY(Math.PI / 4), '#e0527a', [0.34, 0.16, 0]); k.add(rbox(0.12, 0.2, 0.04, 0.01), '#1f8f9a', [0.34, -0.34, 0.16]) }
  if (p === 'lunch') { k.add(new THREE.CylinderGeometry(0.44, 0.44, 0.07, 36).rotateX(Math.PI / 2), '#2fb7c9', [0, 0, 0]); k.add(new THREE.CircleGeometry(0.33, 36), '#ffffff', [0, 0, 0.045]); k.add(new THREE.TorusGeometry(0.33, 0.018, 8, 40), '#9fe4ee', [0, 0, 0.05]); for (const x of [-0.58, 0.58]) k.add(rbox(0.07, 0.5, 0.05, 0.025), '#7a6ce0', [x, -0.1, 0.05]); k.add(new THREE.SphereGeometry(0.11, 16, 12), '#7a6ce0', [0.58, 0.22, 0.05], [0, 0, 0], [0.8, 1.3, 0.4]); for (const x of [-0.65, -0.58, -0.51]) k.add(rbox(0.035, 0.22, 0.04, 0.012), '#7a6ce0', [x, 0.23, 0.05]); k.add(rbox(0.17, 0.05, 0.05, 0.02), '#7a6ce0', [-0.58, 0.13, 0.05]) }
  if (p === 'book') { for (const s of [-1, 1]) { k.add(rbox(0.56, 0.72, 0.07, 0.03), '#e0527a', [s * 0.29, -0.02, -0.06], [0, -s * 0.28, 0]); k.add(rbox(0.5, 0.64, 0.05, 0.02), '#ffffff', [s * 0.27, -0.02, 0.01], [0, -s * 0.28, 0]); for (let i = 0; i < 4; i++) k.add(rbox(0.34, 0.035, 0.02, 0.005), '#33469a', [s * 0.27, 0.17 - i * 0.12, 0.06], [0, -s * 0.28, 0]) } }
  if (p === 'bell') { k.add(lathe([[0, 0.5], [0.12, 0.48], [0.26, 0.34], [0.3, 0.02], [0.44, -0.12], [0.4, -0.16], [0, -0.16]], 28), '#ffc64a', [0, -0.1, 0.1], [0, 0, 0], 1, '#ffe9a0'); k.add(new THREE.SphereGeometry(0.1, 16, 12), '#e0527a', [0, -0.34, 0.1]); k.add(new THREE.TorusGeometry(0.1, 0.035, 8, 24), '#e0527a', [0, 0.46, 0.1]) }
  if (p === 'shop') { k.add(rbox(1.1, 0.7, 0.2, 0.04), '#ffffff', [0, -0.16, -0.05]); for (let i = 0; i < 5; i++) k.add(rbox(0.24, 0.26, 0.28, 0.05), i % 2 ? '#ffffff' : '#e0527a', [-0.46 + i * 0.23, 0.3, 0.05], [0.25, 0, 0]); k.add(rbox(0.28, 0.46, 0.06, 0.02), '#33469a', [-0.26, -0.27, 0.07]); k.add(rbox(0.4, 0.28, 0.06, 0.02), '#a9e4ff', [0.22, -0.14, 0.07]); for (let i = 0; i < 3; i++) k.add(new THREE.SphereGeometry(0.06, 10, 8), ['#ff9a1f', '#9fe070', '#ff5f8f'][i], [0.1 + i * 0.12, -0.22, 0.13]) }
  if (p === 'paper') { for (const [x, y, r] of [[-0.34, -0.22, 0.24], [0.28, -0.3, 0.18], [0.1, 0.16, 0.14]]) k.add(puff(r, 1, 0.45, x * 9), '#ffffff', [x, y, 0.1], [0, 0, 0], 1); k.add(new THREE.CylinderGeometry(0.06, 0.06, 0.62, 10), '#e0527a', [0.42, 0.06, 0.15], [0, 0, 0.9]); k.add(new THREE.ConeGeometry(0.06, 0.14, 10), '#ff9fc0', [0.12, 0.3, 0.15], [0, 0, 0.9]) }
  if (p === 'clock') { k.add(new THREE.CylinderGeometry(0.46, 0.46, 0.14, 36).rotateX(Math.PI / 2), '#33469a', [0, 0, 0]); k.add(new THREE.CircleGeometry(0.37, 36), '#ffffff', [0, 0, 0.08]); k.add(rbox(0.05, 0.28, 0.02, 0.01), '#e0527a', [0, 0.11, 0.1]); k.add(rbox(0.22, 0.05, 0.02, 0.01), '#1f4f8f', [0.09, 0, 0.1]); for (const x of [-0.3, 0.3]) k.add(new THREE.SphereGeometry(0.13, 16, 12), '#ffc64a', [x, 0.48, 0]) }
  return k.geometry()
}

export class Calm extends Room {
  pupil!: Slime; private mat: THREE.Material; private cloud: THREE.Mesh; private core: THREE.Mesh; private bubble = new THREE.Group(); private thing: THREE.Mesh; private unknown: THREE.Mesh; private ring: THREE.Mesh; private halo: THREE.Mesh; private mobile: THREE.Mesh; private air = air(); private holding = false; private done: (() => void) | null = null
  private shake = 0; private fear = 1; private inner = 0; private shown = 0; private walk = 1; private lean = 0; private talker = false; private size = { w: 1, h: 1 }; private v!: Visit; private label = ''
  private mine: string
  constructor(env: THREE.Texture, color: string, hi: boolean) {
    super(); this.mine = color; ui.form = 'heart'; const s = this.scene; s.environment = env; s.environmentIntensity = 0.45; s.background = new THREE.Color('#4b2260'); this.lights(hi, '#ffd9ea', '#8a4c9c', '#fff0dc')
    const k = new Kit(), m = paint({ grain: 0.04, rim: 0.14 }); this.mat = m
    k.add(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), '#d96f9c', [0, 0, 0]); k.add(new THREE.PlaneGeometry(60, 22), '#b0528f', [0, 11, -3.8], [0, 0, 0], 1, '#57286e'); k.add(rbox(60, 0.26, 0.16, 0.05), '#ffe3ee', [0, 0.13, -3.72])
    for (let i = 0; i < 31; i++) k.add(rbox(0.16, 1.15, 0.05, 0.02), '#c7649c', [(i - 15) * 0.62, 0.84, -3.75]); k.add(rbox(60, 0.1, 0.12, 0.03), '#ffd3e4', [0, 1.46, -3.72])
    // a soft tent to talk in
    k.add(arch(4.7, 3.9, 0.12), '#ffd0df', [0, 0, -3.62]); k.add(arch(4.2, 3.6, 0.1), '#7c3480', [0, 0, -3.45]); for (const x of [-2.2, 2.2]) { k.add(puff(0.5, 3, 0.1, x), '#ff8fb3', [x, 1.55, -3.15], [0, 0, 0], [0.75, 3, 0.7]); k.add(new THREE.TorusGeometry(0.3, 0.07, 10, 24), '#ffd36b', [x, 1.15, -2.9], [Math.PI / 2, 0, 0]) }
    for (let i = 0; i < 11; i++) { const a = (i / 10) * Math.PI; k.add(new THREE.SphereGeometry(0.09, 10, 8), i % 2 ? '#ffe9a0' : '#ffffff', [Math.cos(a) * 2.22, 1.55 + Math.sin(a) * 2.22, -3.3]) }
    // rug, cushions, shelf, window, lamp, plants
    for (const [r, c, y] of [[2.9, '#fff0f4', 0.006], [2.45, '#ff9fc0', 0.01], [1.9, '#ffd6e2', 0.014]] as [number, string, number][]) k.add(new THREE.CircleGeometry(r, 56).rotateX(-Math.PI / 2), c, [0, y, 0.1], [0, 0, 0], [1.15, 1, 0.8])
    for (const [x, z, c] of [[-1.35, 0.15, '#33b9b0'], [1.35, 0.15, '#8c6ce0']] as [number, number, string][]) { k.add(puff(0.75, 3, 0.07, x), c, [x, 0.1, z], [0, 0, 0], [1.15, 0.22, 0.9]) }
    for (const [x, z, c, r] of [[-2.7, -2.4, '#ffc64a', 0.55], [2.75, -2.5, '#ff7f8f', 0.6], [-3.6, -0.9, '#8fd0ff', 0.5], [3.5, -1.0, '#9fe070', 0.45]] as [number, number, string, number][]) k.add(puff(r, 3, 0.06, x), c, [x, r * 0.55, z], [0, 0, 0], [1.2, 0.65, 1])
    k.add(rbox(2.1, 0.12, 0.6, 0.04), '#ffe3ee', [-4.1, 1.55, -3.4]); k.add(rbox(2.1, 0.12, 0.6, 0.04), '#ffe3ee', [-4.1, 2.6, -3.4]); for (let i = 0; i < 14; i++) k.add(rbox(0.14, 0.55 + (i % 3) * 0.1, 0.4, 0.02), ['#ffc64a', '#33b9b0', '#ff7f8f', '#8fd0ff', '#ffffff'][i % 5], [-4.9 + (i % 7) * 0.24, (i < 7 ? 1.9 : 2.95), -3.35])
    k.add(arch(1.8, 2.2, 0.16), '#ffe3ee', [4.1, 1.7, -3.72]); k.add(arch(1.5, 1.95, 0.1), '#9db4ff', [4.1, 1.83, -3.55]); k.add(new THREE.SphereGeometry(0.24, 20, 14), '#fff3c4', [4.4, 3.2, -3.45], [0, 0, 0], [1, 1, 0.2]); for (const x of [3.65, 4.05, 4.5]) k.add(puff(0.3, 2, 0.25, x), '#ffd0df', [x, 2.1, -3.4], [0, 0, 0], [1.3, 0.7, 0.3])
    for (const x of [-3.4, 3.4]) { k.add(lathe([[0.22, 0], [0.34, 0.42], [0.37, 0.48], [0, 0.48]], 20), '#fff0f4', [x, 0, -2.7]); k.add(puff(0.48, 3, 0.4, x), '#1f8f7a', [x, 0.98, -2.7], [0, 0, 0], 1, '#8fe0a0') }
    const room = new THREE.Mesh(k.geometry(), m); room.receiveShadow = true; s.add(room)
    const mob = new Kit(); mob.add(new THREE.CylinderGeometry(0.02, 0.02, 3.6, 6).rotateZ(Math.PI / 2), '#ffd36b'); for (let i = 0; i < 5; i++) { const x = (i - 2) * 0.85, y = -0.35 - (i % 2) * 0.3; mob.add(new THREE.CylinderGeometry(0.007, 0.007, -y, 4), '#ffe3ee', [x, y / 2, 0]); mob.add(heart(0.14), ['#ff7f9f', '#ffc64a', '#8fd0ff'][i % 3], [x, y - 0.12, -0.04]) }
    this.mobile = new THREE.Mesh(mob.geometry(), m); this.mobile.position.set(0, 4.55, -2.8); s.add(this.mobile)
    // what happened before, as a thought
    const b = new Kit(); b.add(new THREE.CircleGeometry(0.78, 48), '#fff4f8', [0, 0, -0.08]); b.add(new THREE.TorusGeometry(0.79, 0.055, 10, 56), '#ffd36b', [0, 0, -0.08]); b.add(new THREE.SphereGeometry(0.13, 16, 12), '#fff4f8', [0.62, -0.78, 0]); b.add(new THREE.SphereGeometry(0.08, 12, 10), '#fff4f8', [0.86, -1.02, 0])
    const disc = new THREE.Mesh(b.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); this.thing = new THREE.Mesh(new THREE.BufferGeometry(), m); this.unknown = new THREE.Mesh(new Kit().add(new THREE.TorusGeometry(0.22, 0.075, 12, 32, Math.PI * 1.45), '#b0528f', [0, 0.14, 0], [0, 0, -Math.PI * 0.45]).add(rbox(0.14, 0.16, 0.1, 0.05), '#b0528f', [0, -0.14, 0]).add(new THREE.SphereGeometry(0.09, 16, 12), '#b0528f', [0, -0.38, 0]).geometry(), m); this.bubble.add(disc, this.thing, this.unknown); this.bubble.position.set(-0.15, 2.78, -1.4); s.add(this.bubble)
    // the feeling you see, and the one inside it
    const c = new Kit(); for (const [x, y, z, r] of [[-0.34, 0, 0, 0.24], [0, 0.1, 0, 0.32], [0.34, 0, 0, 0.23], [-0.14, -0.1, 0.12, 0.2], [0.18, -0.08, 0.12, 0.21]]) c.add(puff(r, 3, 0.16, x * 7), '#ffffff', [x, y, z])
    this.cloud = new THREE.Mesh(c.geometry(), new THREE.MeshStandardMaterial({ roughness: 0.55, transparent: true, emissive: '#ffffff', emissiveIntensity: 0.06 })); this.core = new THREE.Mesh(heart(0.2, 0.1), new THREE.MeshBasicMaterial({ color: '#ffd36b', toneMapped: false })); s.add(this.cloud, this.core)
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 10, 72), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0, toneMapped: false })); this.halo = new THREE.Mesh(new THREE.CircleGeometry(0.96, 72), new THREE.MeshBasicMaterial({ color: '#ffd36b', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); this.ring.position.set(0, 1.25, 0.9); this.halo.position.copy(this.ring.position); s.add(this.halo, this.ring)
    this.pupil = new Slime({ color: '#ffb39a', gain: 1.35 }); this.pupil.scale.setScalar(0.72); this.rumi = new Slime({ color, gain: 1.35 }, true); this.rumi.scale.setScalar(0.72); s.add(this.pupil, this.rumi, this.goo)
    this.pool('#ffd9a0', 0, 0.03, 0.4, 8.5, 5.5, true, 0.34); this.pool('#ffb8d0', 0, 2.1, -3.3, 6, 5.5, false, 0.3); this.pool('#b9ccff', 4.1, 2.7, -3.4, 3.6, 4, false, 0.25); this.pool('#ffe2a0', -4.1, 2.4, -3, 3.6, 3.4, false, 0.22)
  }

  // ---- screen parts
  /** the bottom (or side) panel: where we are in the visit, then this step's buttons */
  private panel(step: number, html: string) {
    const p = el('calm-panel', `<ol id="calm-steps">${ROOM.steps.map((s, i) => `<li class="${i === step ? 'now' : i < step ? 'past' : ''}"${i === step ? ' aria-current="step"' : ''}>${esc(T(s))}</li>`).join('')}</ol>${html}`); this.frame(); return p
  }
  private drop() { gone('calm-panel', 'calm-clues') }
  private question(t: string, v?: Record<string, string>) { ui.ask(T(t, v)); document.getElementById('ask')?.setAttribute('dir', 'auto') }
  private async note(t: string) { const p = this.tip(T(t, { who: this.v.who })); document.querySelector('#coach span')?.setAttribute('dir', 'auto'); await p }
  private speak(text: string) { this.talker = true; ui.say(T(this.v.who), T(text)); document.getElementById('say')?.setAttribute('dir', 'auto'); if (this.pupil.faceName !== 'sad') this.pupil.talk(Math.min(2, text.length * 0.05)); sound.say(3) }
  private hush() { this.talker = false; ui.say(null) }
  private button(step: number, label: string, above = '') { return this.ask(new Promise<void>((res) => { const p = this.panel(step, `${above}<button class="btn" id="calm-go">${esc(T(label))}</button>`), b = p.querySelector<HTMLButtonElement>('#calm-go')!; b.onclick = () => { sound.tap(); this.drop(); res() }; b.focus({ preventScroll: true }) })) }
  private choose(step: number, opts: Opt[], order: number[], struck: Set<number>): Promise<number> {
    let off = () => {}
    return this.ask(new Promise<number>((res) => {
      const p = this.panel(step, `<div class="calm-list">${order.map((i, n) => `<button data-i="${i}" class="${struck.has(i) ? 'no' : ''}" ${struck.has(i) ? 'disabled' : ''}><i aria-hidden="true">${n + 1}</i><span dir="auto">${esc(T(opts[i].t))}</span></button>`).join('')}</div>`)
      const done = (i: number) => { if (struck.has(i)) return; off(); sound.tap(); buzz(10); this.drop(); res(i) }, key = (e: KeyboardEvent) => { const i = order[+e.key - 1]; if (i !== undefined) done(i) }
      addEventListener('keydown', key); off = () => removeEventListener('keydown', key); this.off = off
      p.querySelectorAll<HTMLButtonElement>('[data-i]').forEach((b) => (b.onclick = () => done(+b.dataset.i!)))
    }))
  }
  private off = () => {}

  // ---- the four steps
  private async look() {
    this.phase = 'look'; this.question(ROOM.come, { who: this.v.who }); const keys = ['face', 'body', 'before'] as const, found = new Set<string>(); let off = () => {}
    const notes = () => `<ul class="calm-notes">${keys.map((k, i) => `<li class="${found.has(k) ? 'got' : ''}"><b>${esc(T(ROOM.clue[k]))}</b><span dir="auto">${found.has(k) ? esc(T(this.v.clues[k])) : `<em>${i + 1}</em>`}</span></li>`).join('')}</ul>`
    await this.ask(new Promise<void>((res) => {
      const layer = el('calm-clues', keys.map((k, i) => `<button class="calm-clue" data-k="${k}" aria-label="${esc(T(ROOM.clue[k]))}"><span>${esc(T(ROOM.clue[k]))}</span></button>`).join(''))
      const tap = (k: (typeof keys)[number]) => {
        if (found.has(k)) return; found.add(k); sound.note(520 + found.size * 130, 0, 0.12, 0.7); buzz(12); layer.querySelector(`[data-k="${k}"]`)!.classList.add('got')
        if (k === 'before') { this.shown = 1; this.goo.burst(this.bubble.position, '#ffd36b', 14, 2.2, 0.06) } else { this.pupil.kick(k === 'body' ? -5 : 4); this.goo.burst(this.pupil.position.clone().add(V(0, k === 'face' ? 0.9 : 0.25, 0.5)), '#ffffff', 8, 1.6, 0.05) }
        if (found.size < 3) { this.panel(0, notes()); return }
        off(); res()
      }, key = (e: KeyboardEvent) => { const k = keys[+e.key - 1]; if (k) tap(k) }
      addEventListener('keydown', key); off = () => removeEventListener('keydown', key); this.off = off
      layer.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.onclick = () => tap(b.dataset.k as 'face'))); this.panel(0, notes())
    }))
    gone('calm-clues'); await this.button(0, ROOM.steps[1], notes()); this.phase = 'watch'
  }
  private async breathing() {
    this.question(ROOM.breatheAsk); this.air = air(); this.holding = false; this.label = ''
    const p = this.panel(1, `<p id="calm-count" dir="auto"></p><button id="calm-hold" aria-label="${esc(T(ROOM.label))}"><i></i><span dir="auto"></span></button><small dir="auto">${esc(T(ROOM.holdKey))}</small>`), b = p.querySelector<HTMLButtonElement>('#calm-hold')!
    const set = (on: boolean) => { this.holding = on }
    b.onpointerdown = (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); set(true) }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => set(false)
    b.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true) } }; b.onkeyup = () => set(false); b.onblur = () => set(false); b.oncontextmenu = (e) => e.preventDefault(); b.focus({ preventScroll: true }); this.phase = 'breathe'; this.paintAir()
    await this.ask(new Promise<void>((res) => { this.done = res }))
    this.phase = 'watch'; this.holding = false; sound.good(); this.pupil.faceName = 'calm'; this.rumi.faceName = 'content'; await this.beat(0.9); this.drop()
  }
  private paintAir() {
    const a = this.air, b = document.getElementById('calm-hold'); if (!b) return
    const label = a.n >= BREATHS ? '' : a.phase === 'out' ? (a.short ? ROOM.longer : ROOM.out) : a.phase === 'in' ? (a.size >= 1 ? ROOM.letGo : ROOM.more) : ROOM.hold
    ;(b.firstElementChild as HTMLElement).style.transform = `scaleX(${a.size.toFixed(3)})`
    const key = label + a.n; if (key === this.label) return; this.label = key; if (label) b.lastElementChild!.textContent = T(label); document.getElementById('calm-count')!.textContent = T(ROOM.count, { n: a.n })
  }
  /** one choice step: a wrong one shows what it does to the child, then says why */
  private async step(step: number, opts: Opt[], k: number, hint: boolean, used: number[]) {
    const order = opts.map((_, i) => (i + k) % opts.length), struck = new Set<number>()
    for (;;) {
      this.phase = step === 2 ? 'say' : 'offer'; const i = await this.choose(step, opts, order, struck); used.push(i); this.phase = 'watch'; const o = opts[i]
      this.hush(); this.rumi.talk(1); this.rumi.kick(3); await this.beat(0.5)
      if (o.ok) return o
      sound.close(); this.pupil.faceName = step === 2 ? 'flat' : 'sad'; this.fear = Math.min(1.25, this.fear + 0.45); this.lean = 1; this.pupil.kick(-7); this.speak(o.reply); await this.beat(1.2); await this.beat(1, true); await this.note(o.why)
      this.hush(); this.fear = 0.45; this.lean = 0; this.pupil.faceName = 'calm'; if (hint) struck.add(i)
    }
  }

  async session(set: number): Promise<Session> {
    const list = VISITS[set % VISITS.length], lit = [false, false, false, false], rows: { t: string; d: string; on: boolean }[] = []
    try {
      for (let q = 0; q < 4; q++) {
        const v = (this.v = list[q]), hint = q < 3; ui.dots(q, lit, T(ROOM.visits))
        this.pupil.setColor(PUPIL[v.who] === this.mine ? TWIN : PUPIL[v.who]); this.pupil.faceName = v.mood === 'angry' ? 'flat' : v.mood === 'tired' ? 'sleepy' : v.mood === 'quiet' ? 'sad' : 'unsure'; this.rumi.faceName = 'happy'; this.fear = 1; this.inner = 0; this.shown = 0; this.walk = 0; this.lean = 0
        this.thing.geometry.dispose(); this.thing.geometry = prop(v.prop); (this.cloud.material as THREE.MeshStandardMaterial).color.set(CLOUD[v.mood]); (this.cloud.material as THREE.MeshStandardMaterial).emissive.set(CLOUD[v.mood]); sound.morph(); this.question(ROOM.come, { who: v.who }); await this.beat(1)
        if (q === 0) await this.note(ROOM.first); else if (q === 3) await this.note(ROOM.last)
        await this.look(); if (q === 0) await this.note(ROOM.facts)
        await this.breathing(); if (q === 0) await this.note(ROOM.calm)
        if (v.words) { this.question(ROOM.listen, { who: v.who }); this.pupil.faceName = 'sad'; await this.beat(0.6); this.speak(v.words); await this.button(2, ROOM.next) }
        const says: number[] = [], offers: number[] = []
        this.question(ROOM.sayAsk); if (v.words) this.speak(v.words)
        const said = await this.step(2, v.say, (q + set * 2 + 1) % v.say.length, hint, says)
        this.inner = 1; this.fear = 0.32; this.pupil.faceName = 'calm'; this.pupil.kick(5); sound.good(); this.goo.burst(this.pupil.position.clone().add(V(0, 1.8, 0.2)), '#ffd36b', 18, 2.4, 0.06); this.speak(said.reply); await this.beat(1.2); await this.beat(1, true); await this.note(said.why); this.hush()
        this.question(ROOM.offerAsk)
        const offer = await this.step(3, v.offer, (q * 2 + set + 2) % v.offer.length, hint, offers)
        this.pupil.faceName = v.safe ? 'calm' : 'content'; this.fear = 0; this.speak(offer.reply); await this.beat(1.2); await this.beat(1, true); await this.note(offer.why); this.hush()
        lit[q] = isLit(v, says, offers); ui.dots(q, lit, T(ROOM.visits)); this.question(v.picked); this.rumi.faceName = v.safe ? 'calm' : 'joy'; this.rumi.kick(6); this.pupil.kick(6)
        if (lit[q]) { sound.win(); buzz(30); this.goo.burst(V(0, 1.7, 0.4), '#ff9fc0', 34, 4, 0.09, 6); this.goo.burst(V(0, 1.7, 0.4), '#ffd36b', 20, 3, 0.07, 6) } else sound.hand(3)
        await this.beat(1.6); await this.note(v.safe ? ROOM.safeNote : v.learnt)
        rows.push({ t: T(ROOM.row, { who: v.who, a: v.outside, b: v.inside }), d: T(!lit[q] ? ROOM.missed : v.safe ? ROOM.goodSafe : ROOM.good), on: lit[q] })
      }
    } finally { this.off(); this.drop() }
    const n = lit.filter(Boolean).length
    return { lanterns: n, show: (isNew, has) => { const p = ui.report({ title: n === 4 ? T(ROOM.win4) : n ? T(ROOM.winN, { n }) : T(ROOM.win0), sub: T(isNew ? ROOM.newShape : has ? ROOM.had : ROOM.need), rows, line: T(ROOM.line), tryIt: T(ROOM.tryIt), again: T(ROOM.visitors) }); document.querySelectorAll('#res h2, #res p, #res li span, #res li b, #res .try').forEach((e) => e.setAttribute('dir', 'auto')); return p } }
  }

  down(x: number, y: number) { if (this.phase === 'breathe') this.holding = true; else super.down(x, y) }
  release() { this.holding = false }
  keydown(e: KeyboardEvent) { if (this.phase === 'breathe' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); this.holding = true } else super.keydown(e) }
  keyup(e: KeyboardEvent) { if (e.key === ' ' || e.key === 'Enter') this.holding = false }
  resize(w: number, h: number) { this.size = { w, h }; this.frame() }
  private frame() {
    const { w, h } = this.size, Z = ui.zoom(), side = w / h > 1.2, low = h < 560, p = document.getElementById('calm-panel'), tall = p ? p.offsetHeight * Z : 120 * Z, wide = p ? p.offsetWidth * Z : Math.min(400 * Z, w * 0.46)
    const pts = [[-2.15, 0, 0.5], [2.15, 0, 0.5], [-1.05, 3.6, -1.4], [0.9, 3.6, -1.4], [-2, 1.6, 0], [2, 1.6, 0]]
    this.fit(pts, { l: 8, r: side ? w - wide - 24 : w - 8, t: (low ? 74 : 138) * Z, b: side ? h - (low ? 30 : 60) * Z : h - tall - (document.getElementById('calm-clues') ? 52 : 24) * Z }, V(0, 3.6, 13), w, h)
  }
  update(dt: number) {
    this.run(dt); const t = time.value; this.aim(dt, t)
    if (this.phase === 'breathe') { const was = this.air.phase, n = this.air.n; breathe(this.air, dt, this.holding); if (was !== this.air.phase && this.air.phase !== 'wait') sound.slide(this.air.phase === 'in' ? 220 : 330, this.air.phase === 'in' ? 330 : 220, 1.4, 0.05); if (this.air.n > n) { sound.hand(this.air.n); buzz(14); this.pupil.kick(2); this.goo.burst(this.ring.position, '#fff3c4', 10, 2, 0.05) } this.paintAir(); if (this.air.n >= BREATHS && this.done) { this.done(); this.done = null } }
    const breathing = this.phase === 'breathe', s = breathing ? this.air.size : 0, calm = breathing ? 1 - (this.air.n / BREATHS) * 0.8 : this.fear
    this.shake += (calm - this.shake) * Math.min(1, dt * 3)
    const ring = this.ring.material as THREE.MeshBasicMaterial; ring.opacity += ((breathing ? 0.95 : 0) - ring.opacity) * Math.min(1, dt * 6); (this.halo.material as THREE.MeshBasicMaterial).opacity = ring.opacity * (0.12 + s * 0.28); this.ring.scale.setScalar(0.28 + s * 0.48); this.halo.scale.copy(this.ring.scale); this.ring.visible = this.halo.visible = ring.opacity > 0.01
    this.walk = Math.min(1, this.walk + dt / 0.9); const e = 1 - (1 - this.walk) ** 3
    const mood = this.v?.mood ?? 'quiet', fast = mood === 'angry' || mood === 'scared' ? 31 : mood === 'worried' ? 17 : 6, amp = this.shake * (mood === 'angry' || mood === 'scared' ? 0.035 : 0.018)
    this.pupil.position.set(1.3 + (1 - e) * 3 + this.lean * 0.25 + Math.sin(t * fast) * amp, 0.1 + Math.abs(Math.sin(e * Math.PI * 4)) * (1 - e) * 0.4, 0.2); this.pupil.rotation.y = -0.42 + this.lean * 0.7; this.pupil.wob = 0.006 + this.shake * (mood === 'scared' ? 0.03 : 0.016); this.pupil.leanTo.set(this.lean * 0.16, mood === 'tired' && this.fear > 0.6 ? 0.12 : 0); this.pupil.mesh.scale.setScalar(1 + s * 0.06); this.pupil.update(dt)
    this.rumi.position.set(-1.3, 0.1, 0.2); this.rumi.rotation.y = 0.45; this.rumi.leanTo.x = this.inner * 0.1 + Math.sin(t * 0.8) * 0.03; this.rumi.mesh.scale.set(1 + s * 0.1, 1 + s * 0.18, 1 + s * 0.1); this.rumi.update(dt)
    const cm = this.cloud.material as THREE.MeshStandardMaterial, size = 0.5 + Math.min(1.2, this.shake) * 0.5
    this.cloud.position.set(this.pupil.position.x + Math.sin(t * fast * 0.5) * amp * 2, 2.02 + Math.sin(t * 1.4) * 0.05, 0.05); this.cloud.scale.setScalar(size * e); cm.opacity += ((this.inner ? 0.3 : 0.96) - cm.opacity) * Math.min(1, dt * 2.5); cm.depthWrite = cm.opacity > 0.6
    this.core.position.copy(this.cloud.position); this.core.position.z += 0.12; this.core.scale.setScalar(this.core.scale.x + (this.inner * (1.15 + Math.sin(t * 3.4) * 0.07) - this.core.scale.x) * Math.min(1, dt * 4)); this.core.visible = this.core.scale.x > 0.02; this.core.rotation.y = Math.sin(t * 1.3) * 0.4
    this.bubble.position.y = 2.78 + Math.sin(t * 0.9) * 0.05; this.thing.visible = !!this.shown; this.unknown.visible = !this.shown; this.thing.scale.setScalar(this.thing.scale.x + ((this.shown ? 1 : 0.01) - this.thing.scale.x) * Math.min(1, dt * 7)); this.mobile.rotation.y = Math.sin(t * 0.35) * 0.25; this.goo.tick(dt)
    const Z = ui.zoom(), layer = document.getElementById('calm-clues'); if (layer) { const at = [[this.pupil.position.x, 0.92, 0.75], [this.pupil.position.x - 0.92, 0.3, 0.6], [this.bubble.position.x, this.bubble.position.y, -1.3]]; at.forEach((p, i) => { const b = layer.children[i] as HTMLElement | undefined; if (!b) return; const [x, y] = this.px(p[0], p[1], p[2]); b.style.left = x / Z + 'px'; b.style.top = y / Z + 'px' }) }
    if (this.talker) { let [x, y] = this.px(this.pupil.position.x, 1.85, 0.2); const p = document.getElementById('calm-panel'), s = document.getElementById('say'); if (p && s && this.size.w / this.size.h > 1.2) x = Math.min(x, p.getBoundingClientRect().left - (s.offsetWidth * Z) / 2 - 8); ui.sayAt(x, y) }
  }
}
