// Shape of an Idea: a path with a gap in the sky. Rumi turns into a model; a model that fits makes the bridge.
import * as THREE from 'three'
import { buzz, sound } from './audio.ts'
import { Kit, lathe, puff, rbox } from './build.ts'
import { T, isUr } from './i18n.ts'
import { paint } from './paint.ts'
import { Room, type Session } from './room.ts'
import { NAMES, S, SETS, stepAt, taps, won, type Item, type Kind, type Plan, type Problem } from './shape-rules.ts'
import { Slime, time } from './slime.ts'
import { el, esc, gone, ui } from './ui.ts'
import './shape.css'

const FONT = "'Baloo Bhaijaan 2 Variable', system-ui, sans-serif", MY = 1.7, MZ = -0.5, START = -2.85, END = 2.45
const ICON: Record<Kind, string> = {
  line: '<path d="M3 24h46M10 20v8M26 20v8M42 20v8M10 18q8-16 16 0q8-16 16 0"/>',
  blocks: '<path d="M8 4h9v29H8zM8 14h9M8 23h9M26 24h9v9h-9zM39 24h9v9h-9z"/>',
  array: [6, 18, 30].map((y) => [10, 22, 34, 46].map((x) => `<circle cx="${x - 2}" cy="${y}" r="3.4"/>`).join('')).join(''),
  bar: '<path d="M3 10h46v16H3zM14.500 10v16M26 10v16M37.500 10v16"/>',
  balance: '<path d="M26 6v26M16 33h20M6 10h40M6 10l-4 11h12L10 10M42 10l-4 11h12l-4-11"/>',
  grid: '<path d="M12 3h30v30H12zM12 13h30M12 23h30M22 3v30M32 3v30"/>',
}
interface Bit { it: Item; x: number; y: number; w: number; h: number; r: number; dead: boolean; col: THREE.Color; mesh?: THREE.Mesh }

export class Shape extends Room {
  private bits = new Map<string, Bit>(); private boxes: THREE.InstancedMesh; private balls: THREE.InstancedMesh; private labels = new THREE.Group(); private texs = new Map<string, { tex: THREE.CanvasTexture; ratio: number }>()
  private planks: THREE.Mesh[] = []; private bridge = 0; private bridgeOn = false; private answer: THREE.Mesh; private gem: THREE.Mesh; private glow: THREE.Mesh; private frame: THREE.Mesh; private pals: Slime[] = []; private walkT = -1; private key?: (e: KeyboardEvent) => void
  private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private sc = new THREE.Vector3(); private Zaxis = new THREE.Vector3(0, 0, 1); private plane = new THREE.PlaneGeometry(1, 1)
  constructor(env: THREE.Texture, color: string, hi: boolean) {
    super(); ui.form = 'cube'; const s = this.scene; s.environment = env; s.environmentIntensity = 0.45; s.background = new THREE.Color('#16357a'); this.lights(hi, '#cfe0ff', '#3552a8', '#fff0d0')
    const k = new Kit(), m = paint({ grain: 0.05, rim: 0.18 })
    k.add(new THREE.PlaneGeometry(90, 24), '#1a3f8c', [0, -8, -14], [0, 0, 0], 1, '#5f8ee6'); k.add(new THREE.PlaneGeometry(90, 24), '#5f8ee6', [0, 16, -14], [0, 0, 0], 1, '#1b2c73')
    for (let i = 0; i < 46; i++) { const x = ((i * 7.31) % 30) - 15, y = 2 + ((i * 3.77) % 16); k.add(new THREE.OctahedronGeometry(i % 7 ? 0.05 : 0.11), '#fff6cc', [x, y, -13]) }
    for (const side of [-1, 1]) { // the two cliffs
      const x = side * 5.4
      k.add(rbox(6.4, 0.34, 2.9, 0.14), '#e8f3ff', [x, -0.17, 0]); k.add(rbox(6.4, 0.16, 3.0, 0.07), '#7fe0c8', [x, -0.4, 0])
      k.add(rbox(6.0, 2.2, 2.6, 0.4), '#33479e', [x, -1.55, 0], [0, 0, 0], 1, '#6a86d8'); k.add(rbox(4.4, 2.4, 2.2, 0.5), '#253478', [x + side * 0.5, -3.6, -0.2], [0, 0, 0], 1, '#42559f')
      for (const [dx, z, h, c] of [[-2.35, -0.9, 0.9, '#8ff0ff'], [-1.9, -1.1, 0.55, '#ff9fd0'], [1.2, -1.0, 0.8, '#b9a6ff'], [1.65, -0.8, 0.45, '#8ff0ff']] as [number, number, number, string][]) k.add(new THREE.ConeGeometry(0.17, h, 6), c, [x + side * dx, h / 2, z], [0, 0, side * 0.12])
      for (let i = 0; i < 3; i++) k.add(new THREE.ConeGeometry(0.22, 0.9 + i * 0.3, 7).rotateX(Math.PI), '#6a86d8', [x - side * (2.6 - i * 0.8), -3.0 - i * 0.1, 0.9])
    }
    for (const [x, y, z, r] of [[-5.5, 5.2, -8, 1.3], [6.2, 3.4, -9, 1.7], [-7.5, -1.5, -7, 1.5], [3.2, 8.2, -11, 1.4], [-2.4, -6.5, -6, 2.0], [4.5, -8.5, -5, 1.6], [0.5, 11, -11, 1.8]]) { // floating islands
      k.add(puff(r * 0.62, 3, 0.25, x + y, 0.4), '#8ee6c4', [x, y, z]); k.add(new THREE.ConeGeometry(r * 0.6, r * 1.1, 9).rotateX(Math.PI), '#3d55b0', [x, y - r * 0.62, z]); k.add(new THREE.OctahedronGeometry(r * 0.2), '#ffd6f0', [x, y + r * 0.45, z], [0, 0, 0], [1, 1.7, 1]) }
    for (const [x, y, z, r] of [[-3.4, -4.6, -2.5, 0.9], [-1.8, -5.0, -3, 1.1], [0.2, -4.7, -2.5, 1.0], [2.1, -5.1, -3, 1.2], [3.6, -4.6, -2.5, 0.9], [-6, 7.6, -10, 1.0], [6.5, 9, -10, 1.2]]) k.add(puff(r, 3, 0.22, x * 2, 0.55), '#b7ccff', [x, y, z])
    k.add(new THREE.SphereGeometry(1.15, 32, 24), '#ffe9b8', [1.9, 10.2, -11], [0, 0, 0], 1, '#fff8e4'); k.add(new THREE.TorusGeometry(1.75, 0.07, 8, 64).rotateX(1.25).rotateZ(0.25), '#ff9fd0', [1.9, 10.2, -11])
    for (const [x, y, z, r] of [[-2.9, 7.4, -7, 0.85], [2.7, 6.2, -6, 0.55]]) { k.add(puff(r * 0.7, 3, 0.25, x, 0.42), '#8ee6c4', [x, y, z]); k.add(new THREE.ConeGeometry(r * 0.66, r * 1.2, 9).rotateX(Math.PI), '#4a63c0', [x, y - r * 0.68, z]); k.add(new THREE.ConeGeometry(r * 0.16, r * 0.8, 6), '#ff9fd0', [x - 0.1, y + r * 0.5, z]) }
    for (const [x, y, z, r] of [[-4.2, 10.5, -10, 1.0], [-1.2, 8.9, -11, 0.8], [4.4, 8.0, -10, 1.0], [-3.2, 5.0, -10, 0.7]]) k.add(puff(r, 3, 0.22, x * 3, 0.45), '#9fbaf5', [x, y, z])
    const post = [3.2, 0, -1.05]; k.add(lathe([[0.3, 0], [0.34, 0.12], [0.1, 0.2], [0.08, 1.75], [0.24, 1.85], [0, 1.85]], 16), '#dfe9ff', post)
    const land = new THREE.Mesh(k.geometry(), m); land.receiveShadow = true; s.add(land)
    this.gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28), new THREE.MeshStandardMaterial({ color: '#9fb4e8', emissive: '#ffc64a', emissiveIntensity: 0, roughness: 0.25 })); this.gem.position.set(post[0], 2.2, post[2]); s.add(this.gem); this.glow = this.pool('#ffcf7a', post[0], 2.2, post[2] + 0.1, 2.6, 2.6, false, 0)
    // a soft glass board behind the model keeps every piece easy to read
    this.frame = new THREE.Mesh(new Kit().add(rbox(6.68, 3.54, 0.08, 0.28), '#0b1f55', [0, 0, 0], [0, 0, 0], 1, '#1d3a86').add(rbox(6.82, 3.68, 0.05, 0.34), '#9fd8ff', [0, 0, -0.08]).geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); this.frame.position.set(0, MY + 1.52, MZ - 0.4); this.frame.scale.setScalar(0.001); s.add(this.frame)
    const glass = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0, emissive: '#223355', emissiveIntensity: 0.35 })
    this.boxes = new THREE.InstancedMesh(rbox(1, 1, 0.9, 0.16), glass, 320); this.balls = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 16, 12), glass, 160)
    for (const im of [this.boxes, this.balls]) { im.frustumCulled = false; im.castShadow = false; for (let i = 0; i < im.instanceMatrix.count; i++) { im.setMatrixAt(i, this.m4.makeScale(0, 0, 0)); im.setColorAt(i, new THREE.Color('#fff')) } im.count = 0; s.add(im) }
    s.add(this.labels)
    const plank = rbox(0.5, 0.16, 1.15, 0.06), pm = new THREE.MeshStandardMaterial({ color: '#ffd976', emissive: '#ffb52e', emissiveIntensity: 0.35, roughness: 0.3 })
    for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(plank, pm); p.position.set(-2.06 + i * 0.515, -0.08, 0.1); p.visible = false; p.receiveShadow = true; s.add(p); this.planks.push(p) }
    this.answer = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); this.answer.position.set(0, -0.75, 0.75); this.answer.visible = false; s.add(this.answer)
    for (const [c, x, z] of [['#ff9fc0', 3.08, 0.55], ['#9fe070', 2.7, -0.9]] as [string, number, number][]) { const a = new Slime({ color: c, gain: 1.35 }); a.scale.setScalar(0.4); a.position.set(x, 0, z); a.rotation.y = -0.5; s.add(a); this.pals.push(a) }
    this.rumi = new Slime({ color }, true); this.rumi.scale.setScalar(0.56); this.rumi.position.set(START, 0, 0.2); s.add(this.rumi, this.goo)
    this.pool('#ffe2a0', START, 0.02, 0.2, 2.8, 2.4, true, 0.4); this.pool('#ffe2a0', END, 0.02, 0.2, 2.8, 2.4, true, 0.3); this.pool('#8fc4ff', 0, -2.2, -1.2, 8, 5, false, 0.5); this.pool('#8fc4ff', 0, MY + 1.5, MZ - 1, 10, 6, false, 0.25)
  }
  resize(w: number, h: number) {
    const Z = ui.zoom(), low = h < 560, side = low && w / h > 1.25, wide = !low && w / h > 1.25, top = (low ? 62 : wide ? 130 : 136) * Z, bot = (side ? 20 : low ? 108 : wide ? 50 : 190) * Z
    const pts = [[-3.5, wide ? -1.5 : -0.6, 0.2], [3.5, wide ? -1.5 : -0.6, 0.2], [-3.5, MY + 3.4, MZ], [3.5, MY + 3.4, MZ]]
    this.fit(pts, { l: 3, r: w - (side ? 186 : 3), t: top, b: h - bot }, new THREE.Vector3(0, 3.6, 18), w, h)
  }

  // ---- the model on the glass board
  private label(t: string, color: string) {
    const key = t + color; let e = this.texs.get(key); if (e) return e
    const ur = /[\u0600-\u06ff]/.test(t), c = document.createElement('canvas'), g = c.getContext('2d')!, font = `800 96px ${FONT}`; g.font = font; c.width = Math.ceil(g.measureText(t).width) + 44; c.height = 144
    g.font = font; g.direction = ur ? 'rtl' : 'ltr'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 16; g.strokeStyle = '#0a1d4e'; g.strokeText(t, c.width / 2, 76); g.fillStyle = color; g.fillText(t, c.width / 2, 76)
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; this.texs.set(key, (e = { tex, ratio: c.width / c.height })); return e
  }
  private show(items: Item[]) {
    const keep = new Set<string>()
    for (const it of items) {
      const id = it.k === 'text' ? `${it.id}|${it.t}` : `${it.k}:${it.id}`; keep.add(id); const b = this.bits.get(id)
      if (b) { b.it = it; b.dead = false; b.col.set(it.c ?? '#fff'); continue }
      const n: Bit = { it, x: it.x, y: it.y + 0.35, w: 0.01, h: 0.01, r: it.r ?? 0, dead: false, col: new THREE.Color(it.c ?? '#fff') }
      if (it.k === 'text') { const l = this.label(it.t!, it.c ?? '#fff'); n.mesh = new THREE.Mesh(this.plane, new THREE.MeshBasicMaterial({ map: l.tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false })); n.mesh.renderOrder = 5; this.labels.add(n.mesh) }
      this.bits.set(id, n)
    }
    this.bits.forEach((b, id) => { if (!keep.has(id)) b.dead = true })
  }
  private clear() { this.show([]) }
  private tween(dt: number) {
    const k = 1 - Math.exp(-dt * 11); let nb = 0, ns = 0
    this.bits.forEach((b, id) => {
      const it = b.it; b.x += (it.x - b.x) * k; b.y += (it.y - b.y) * k; b.r += ((it.r ?? 0) - b.r) * k
      const tw = b.dead ? 0 : (it.w ?? 1), th = b.dead ? 0 : (it.h ?? 0.4); b.w += (tw - b.w) * k; b.h += (th - b.h) * k
      if (b.dead && b.h < 0.02) { if (b.mesh) { this.labels.remove(b.mesh); (b.mesh.material as THREE.Material).dispose() } this.bits.delete(id); return }
      if (b.mesh) { const h = Math.min(b.h * 1.65, 5.9 / this.label(it.t!, it.c ?? '#fff').ratio), ratio = this.label(it.t!, it.c ?? '#fff').ratio; b.mesh.position.set(b.x, MY + b.y, MZ + 0.45); b.mesh.scale.set(h * ratio, h, 1); return }
      const im = it.k === 'box' ? this.boxes : this.balls, i = it.k === 'box' ? nb++ : ns++; if (i >= im.instanceMatrix.count) return
      im.setMatrixAt(i, this.m4.compose(this.v.set(b.x, MY + b.y, MZ), this.q.setFromAxisAngle(this.Zaxis, b.r), this.sc.set(b.w, it.k === 'box' ? b.h : b.w, it.k === 'box' ? Math.min(0.3, b.w) : b.w))); im.setColorAt(i, b.col)
    })
    this.boxes.count = nb; this.balls.count = ns
    for (const im of [this.boxes, this.balls]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true }
    const f = this.frame.scale.x, to = this.bits.size && !this.bridgeOn ? 1 : 0.001; this.frame.scale.setScalar(f + (to - f) * k); this.frame.visible = this.frame.scale.x > 0.02
  }

  // ---- buttons of this room
  private dock(hint: string, buttons: { k: string; label: string; icon?: Kind; count?: string }[] = []): Promise<string> {
    return new Promise((res) => {
      const d = el('shape-dock', `${hint ? `<p dir="auto">${esc(hint)}</p>` : ''}<div class="shape-row">${buttons.map((b, i) => `<button type="button" data-k="${b.k}" style="animation-delay:${i * 0.05}s">${b.icon ? `<svg viewBox="0 0 52 36" aria-hidden="true">${ICON[b.icon]}</svg>` : ''}<span dir="auto">${esc(b.label)}</span>${b.count ? `<small>${b.count}</small>` : ''}</button>`).join('')}</div>`)
      this.unkey(); if (!buttons.length) return
      const done = (k: string) => { this.unkey(); gone('shape-dock'); buzz(10); sound.tap(); res(k) }
      this.key = (e) => { const b = buttons[+e.key - 1]; if (b) done(b.k) }; addEventListener('keydown', this.key)
      d.querySelectorAll('button').forEach((b) => (b.onclick = () => done(b.dataset.k!)))
    })
  }
  private unkey() { if (this.key) removeEventListener('keydown', this.key); this.key = undefined }

  async session(set: number): Promise<Session> {
    document.body.classList.add('shape-on')
    try { return await this.play(set) } catch (e) { this.unkey(); gone('shape-dock'); this.texs.forEach((t) => t.tex.dispose()); document.body.classList.remove('shape-on'); throw e }
  }
  leave() { super.leave(); this.unkey(); gone('shape-dock'); document.body.classList.remove('shape-on') }
  private async play(set: number): Promise<Session> {
    const probs = SETS[set % SETS.length], lit = [false, false, false, false], rows: { t: string; d: string; on: boolean }[] = []; await document.fonts.load(`800 96px ${FONT}`).catch(() => {})
    this.texs.forEach((t) => t.tex.dispose()); this.texs.clear(); document.body.classList.add('shape-on')
    for (let q = 0; q < 4; q++) {
      ui.dots(q, lit, T(S.cases)); const r = await this.gap(probs[q], q); lit[q] = r.on; rows.push({ t: T(probs[q].ask), d: r.d, on: r.on }); ui.dots(q, lit, T(S.cases)); await this.cross(probs[q], r.on)
    }
    const n = lit.filter(Boolean).length; gone('shape-dock'); ui.ask(null)
    return { lanterns: n, show: (isNew, has) => ui.report({ title: n === 4 ? T(S.win4) : n ? T(S.winN, { n }) : T(S.win0), sub: T(isNew ? S.newShape : has ? S.had : S.need), rows, line: T(S.line), tryIt: T(S.tryIt), again: T(S.again) }).then((r) => { if (r === 'out') { document.body.classList.remove('shape-on'); this.texs.forEach((t) => t.tex.dispose()) } return r }) }
  }
  private async gap(p: Problem, n: number): Promise<{ on: boolean; d: string }> {
    this.reset(); ui.ask(isUr && !/[a-z]{3}/i.test(p.ask) ? `\u2066${p.ask}\u2069` : T(p.ask)); sound.morph(); this.rumi.talk(0.8); await this.beat(0.7)
    if (n === 0) await this.tip(T(S.first))
    if (n === 3) await this.tip(T(S.last))
    let order = p.models.map((_, i) => i), first: Plan | null = null, firstName = '', mistakes = 0
    if ((n + p.answer.length) % 2) order.reverse()
    for (;;) {
      this.phase = 'pick'; this.rumi.faceName = 'curious'
      const pick: number = +(await this.ask(this.dock(first ? T(S.other) : n < 3 ? T(p.hint) : T(S.pick), order.map((i) => ({ k: String(i), label: T(NAMES[p.models[i][0]]), icon: p.models[i][0] })))))
      const [kind, plan]: [Kind, Plan] = p.models[pick]; if (!first) { first = plan; firstName = T(NAMES[kind]) }
      this.phase = 'watch'; this.rumi.morph('cube', 0.4); sound.morph(); this.rumi.kick(5); this.goo.burst(this.v.set(0, MY + 1.4, MZ), '#8fd0ff', 30, 3.2, 0.08, 5); this.show(plan.view(0, false)); await this.beat(0.5); this.rumi.morph('blob', 0.4); this.rumi.faceName = 'happy'
      if (n === 0 && !mistakes) await this.tip(T(S.use))
      const spoiled = new Set<number>()
      for (let t = 0, total = taps(plan); t < total; t++) {
        const { step, i, k } = stepAt(plan, t), trap = step.trap && !spoiled.has(i) ? step.trap : null
        const btn = [{ k: 'good', label: T(step.good), count: (step.times ?? 1) > 1 ? `${k} / ${step.times}` : '' }]
        if (trap) btn[(n + i) % 2 ? 'push' : 'unshift']({ k: 'trap', label: T(trap.label), count: '' })
        this.phase = 'use'; const c = await this.ask(this.dock('', btn)); this.phase = 'watch'
        if (c === 'trap') {
          mistakes++; spoiled.add(i); this.show(plan.view(t, true)); sound.flat(); this.rumi.faceName = 'unsure'; this.pals.forEach((a) => (a.faceName = 'unsure')); await this.beat(1.4); await this.tip(T(trap!.why)); this.show(plan.view(t, false)); this.rumi.faceName = 'happy'; this.pals.forEach((a) => (a.faceName = 'happy')); await this.beat(0.4); t--; continue
        }
        this.show(plan.view(t + 1, false)); sound.hand(t % 10); this.rumi.kick(3.5); await this.beat(0.28)
      }
      await this.beat(0.7)
      if (plan.fits) { sound.good(); this.pals.forEach((a) => { a.faceName = 'joy'; a.kick(5) }); await this.tip(T(plan.end)); const f: Plan = first!, on = won(f.fits, mistakes); return { on, d: T(on ? S.rowOk : f.fits ? S.rowSlip : S.rowStuck, { m: f.fits ? T(NAMES[kind]) : firstName }) } }
      // it did what it could, and stopped
      ui.ask(T(S.stuck)); sound.close(); buzz(30); this.rumi.faceName = 'sad'; this.pals.forEach((a) => (a.faceName = 'flat')); await this.tip(T(plan.end)); ui.ask(isUr && !/[a-z]{3}/i.test(p.ask) ? `\u2066${p.ask}\u2069` : T(p.ask))
      order = order.filter((i) => i !== pick); this.clear(); this.pals.forEach((a) => (a.faceName = 'happy')); await this.beat(0.4)
    }
  }
  /** the model folds away, the answer lays a bridge, and Rumi walks over it */
  private async cross(p: Problem, clean: boolean) {
    gone('shape-dock'); this.clear(); const l = this.label(p.answer, '#ffffff'), m = this.answer.material as THREE.MeshBasicMaterial; m.map = l.tex; m.needsUpdate = true; this.answer.scale.set(0.9 * l.ratio, 0.9, 1)
    await this.beat(0.35); this.bridgeOn = true; this.answer.visible = true; ui.ask(T(S.solved, { a: `\u2066${p.answer}\u2069` })); for (let i = 0; i < 5; i++) { sound.hand(i + 2); await this.beat(0.11) }
    await this.beat(0.35); this.walkT = 0; this.rumi.faceName = 'joy'; await this.beat(1.9)
    ;(this.gem.material as THREE.MeshStandardMaterial).emissiveIntensity = clean ? 1.3 : 0.25; if (clean) { sound.win(); buzz(30); this.goo.burst(this.gem.position, '#ffc64a', 38, 4, 0.09, 7) } else sound.good()
    this.pals.forEach((a) => a.kick(6)); await this.beat(1.0); await this.beat(1.4, true)
  }
  private reset() {
    if (this.walkT >= 0) { this.goo.burst(this.rumi.position.clone().setY(0.6), '#cfe8ff', 14, 2.4, 0.07); this.rumi.position.set(START, 0, 0.2); this.goo.burst(this.v.set(START, 0.6, 0.2), '#cfe8ff', 14, 2.4, 0.07); this.rumi.kick(7) }
    this.walkT = -1; this.bridgeOn = false; this.answer.visible = false; this.rumi.faceName = 'happy'; (this.gem.material as THREE.MeshStandardMaterial).emissiveIntensity = 0; this.pals.forEach((a) => (a.faceName = 'happy'))
  }
  update(dt: number) {
    this.run(dt); const t = time.value; this.aim(dt, t); this.tween(dt)
    this.bridge = THREE.MathUtils.clamp(this.bridge + (this.bridgeOn ? dt * 1.7 : -dt * 4), 0, 1)
    this.planks.forEach((p, i) => { const k = THREE.MathUtils.clamp(this.bridge * 11 - i, 0, 1); p.visible = k > 0.01; p.scale.setScalar(k); p.position.y = -0.08 - (1 - k) * 0.9 })
    const r = this.rumi
    if (this.walkT >= 0 && this.walkT < 1) { this.walkT = Math.min(1, this.walkT + dt / 1.8); const u = this.walkT, hop = Math.abs(Math.sin(u * Math.PI * 6)); r.position.x = START + (END - 0.2 - START) * u; r.position.y = hop * 0.22; r.leanTo.x = u < 1 ? 0.12 : 0; if (hop < 0.25) r.kick(-0.5) }
    r.rotation.y = this.walkT >= 0 && this.walkT < 1 ? 0.6 : 0.25; r.update(dt)
    this.pals.forEach((a, i) => { a.position.y = Math.abs(Math.sin(t * 1.7 + i * 2.4)) * 0.05; a.leanTo.x = Math.sin(t * 0.8 + i) * 0.07; a.update(dt) })
    this.gem.rotation.y = t * 0.9; const lit = (this.gem.material as THREE.MeshStandardMaterial).emissiveIntensity; (this.glow.material as THREE.ShaderMaterial).uniforms.a.value = lit * 0.6
    this.goo.tick(dt)
  }
}
