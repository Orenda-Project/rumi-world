import * as THREE from 'three'
import './better.css'
import { buzz, sound } from './audio.ts'
import { BH, BW, draw, page, type Page, type Rects } from './better-board.ts'
import { REPLY, ROOM, WHY, WORKS, lit as isLit, type Effect, type Opt, type Work } from './better-rules.ts'
import { Kit, arch, lathe, puff, rbox } from './build.ts'
import { T } from './i18n.ts'
import { paint } from './paint.ts'
import { Room, type Session } from './room.ts'
import { Slime, time } from './slime.ts'
import { el, esc, gone, ui } from './ui.ts'

const PUPIL: Record<string, string> = { Lulu: '#7fe0c0', Mino: '#8fd0ff', Zip: '#ffd36b', Tara: '#b9a6ff', Nim: '#9fe070', Gul: '#ff9fc0', Kiki: '#6fd8e0', Bobo: '#c9a0ff' }
/** for a pupil who would look just like the player's Rumi */
const TWIN = '#8c9cff'
const W = 4.4, H = (W * BH) / BW
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

/** a big pencil: used as easel legs and as the pupil's own pencil */
function pencil(k: Kit, len: number, r: number, color: string, x: number, y: number, z: number, tilt: number) {
  const m = new THREE.Matrix4().makeRotationZ(tilt), at = (d: number) => { const v = V(0, d, 0).applyMatrix4(m); return [x + v.x, y + v.y, z] }
  k.add(new THREE.CylinderGeometry(r, r, len, 8), color, at(0), [0, 0, tilt]); k.add(new THREE.ConeGeometry(r, r * 3, 8), '#ffe3c2', at(len / 2 + r * 1.5), [0, 0, tilt]); k.add(new THREE.ConeGeometry(r * 0.36, r * 1.1, 8), '#3a2266', at(len / 2 + r * 2.48), [0, 0, tilt])
  k.add(new THREE.CylinderGeometry(r * 1.06, r * 1.06, r * 0.9, 12), '#d9e2ef', at(-len / 2 - r * 0.4), [0, 0, tilt]); k.add(new THREE.CylinderGeometry(r, r, r * 1.4, 12), '#ff7f9f', at(-len / 2 - r * 1.5), [0, 0, tilt])
}

export class Better extends Room {
  pupil!: Slime; private canvas = document.createElement('canvas'); private tex: THREE.CanvasTexture; private state: Page = page(); private rects: Rects = {}; private work!: Work
  private easel = new THREE.Group(); private books: THREE.Mesh; private pen: THREE.Mesh; private red: THREE.MeshBasicMaterial; private blue: THREE.MeshBasicMaterial; private writing: { d: number; res: () => void } | null = null
  private size = { w: 1, h: 1 }; private off = () => {}; private talker = false; private lean = 0; private hop = 0; private home = { p: V(1.3, 0, 0.8), r: V(-1.3, 0, 0.8), ps: 0.7, rs: 0.7 }
  private mine: string
  constructor(env: THREE.Texture, color: string, hi: boolean) {
    super(); this.mine = color; ui.form = 'pencil'; const s = this.scene; s.environment = env; s.environmentIntensity = 0.42; s.background = new THREE.Color('#c65a6e'); this.lights(hi, '#fff0e4', '#b8527a', '#fff2da')
    const k = new Kit(), m = paint({ grain: 0.04, rim: 0.12 })
    k.add(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), '#ee9c7c', [0, 0, 0]); k.add(new THREE.PlaneGeometry(60, 24), '#ffbe9f', [0, 12, -3.4], [0, 0, 0], 1, '#a9466f'); k.add(rbox(60, 0.24, 0.16, 0.05), '#fff3e6', [0, 0.12, -3.32])
    for (let i = 0; i < 40; i++) k.add(new THREE.PlaneGeometry(0.03, 40).rotateX(-Math.PI / 2), '#f6b596', [(i - 20) * 0.9, 0.004, 0])
    k.add(new THREE.CircleGeometry(2.6, 56).rotateX(-Math.PI / 2), '#1fa39a', [0, 0.01, 0.6], [0, 0, 0], [1.25, 1, 0.7]); k.add(new THREE.RingGeometry(2.25, 2.4, 56).rotateX(-Math.PI / 2), '#d6fff4', [0, 0.016, 0.6], [0, 0, 0], [1.25, 1, 0.7])
    // drawings on a string
    for (let i = 0; i < 17; i++) { const x = (i - 8) * 1.15, y = 5.7 + Math.cos(i * 1.2) * 0.12, z = -3.2; k.add(rbox(1.18, 0.025, 0.02, 0.008), '#fff3e6', [x, y + 0.45, z], [0, 0, Math.sin(i * 1.2) * 0.1]); k.add(rbox(0.72, 0.86, 0.04, 0.02), '#ffffff', [x, y, z], [0, 0, Math.sin(i * 5) * 0.08]); const c = ['#ff6f8f', '#1fa39a', '#ffc64a', '#7a6ce0'][i % 4]; if (i % 3 === 0) k.add(new THREE.CircleGeometry(0.2, 20), c, [x, y, z + 0.04]); else if (i % 3 === 1) k.add(new THREE.ConeGeometry(0.24, 0.4, 3).scale(1, 1, 0.1), c, [x, y, z + 0.06]); else k.add(rbox(0.36, 0.3, 0.02, 0.01), c, [x, y - 0.06, z + 0.05]); k.add(rbox(0.07, 0.16, 0.08, 0.02), '#3a2266', [x, y + 0.44, z + 0.05]) }
    // shelves with paint pots, a window, plants
    for (const side of [-1, 1]) { for (const y of [1.5, 2.9]) { k.add(rbox(2.3, 0.12, 0.6, 0.04), '#fff3e6', [side * 4.6, y, -3.05]); for (let i = 0; i < 4; i++) { const x = side * 4.6 - 0.8 + i * 0.53, c = ['#ff6f8f', '#1fa39a', '#ffc64a', '#7a6ce0', '#4db4ff'][(i + (y > 2 ? 2 : 0) + (side > 0 ? 1 : 0)) % 5]; k.add(new THREE.CylinderGeometry(0.17, 0.15, 0.36, 16), c, [x, y + 0.24, -3.0]); k.add(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 16), '#ffffff', [x, y + 0.45, -3.0]) } } }
    for (const x of [-7.6, 7.6]) { k.add(arch(2.0, 3.0, 0.16), '#fff3e6', [x, 1.4, -3.35]); k.add(arch(1.66, 2.68, 0.1), '#a9e4ff', [x, 1.55, -3.15]); k.add(puff(0.45, 3, 0.3, x), '#57bd74', [x, 1.7, -2.95], [0, 0, 0], [1.4, 0.7, 0.4]) }
    for (const x of [-4.4, 4.4]) { k.add(lathe([[0.22, 0], [0.34, 0.42], [0.37, 0.48], [0, 0.48]], 20), '#1fa39a', [x, 0, -1.9]); k.add(puff(0.5, 3, 0.4, x), '#14806a', [x, 1.0, -1.9], [0, 0, 0], 1, '#86d979') }
    for (const [x, z, c] of [[-3.5, 2.6, '#ff6f8f'], [3.6, 2.4, '#7a6ce0']] as [number, number, string][]) pencil(k, 1.3, 0.11, c, x, 0.12, z, Math.PI / 2 - x * 0.06)
    const room = new THREE.Mesh(k.geometry(), m); room.receiveShadow = true; s.add(room)
    // the easel: two giant pencils and a bright frame
    const e = new Kit(); e.add(rbox(W + 0.3, H + 0.3, 0.14, 0.1), '#ffd05a', [0, 0, -0.1]); e.add(rbox(W + 0.5, 0.14, 0.42, 0.05), '#ffe08a', [0, -H / 2 - 0.16, 0.04])
    for (const x of [-1, 1]) pencil(e, 3.6, 0.13, x < 0 ? '#1fa39a' : '#ff6f8f', x * 1.65, -1.6, -0.34, x * 0.1)
    for (const x of [-0.6, 0.6]) e.add(new THREE.SphereGeometry(0.1, 16, 12), '#d6336c', [x, H / 2 + 0.12, 0.02])
    const frame = new THREE.Mesh(e.geometry(), m); frame.castShadow = true
    this.canvas.width = BW; this.canvas.height = BH; this.tex = new THREE.CanvasTexture(this.canvas); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false })); face.position.z = 0.005; this.easel.add(frame, face); s.add(this.easel)
    const b = new Kit(); for (const [i, c] of (['#7a6ce0', '#1fa39a', '#ffc64a'] as const).entries()) { b.add(rbox(1.2 - i * 0.12, 0.3, 0.9, 0.05), c, [i % 2 ? 0.06 : -0.04, 0.16 + i * 0.31, 0], [0, i * 0.18 - 0.18, 0]); b.add(rbox(1.08 - i * 0.12, 0.18, 0.04, 0.01), '#fff8ec', [i % 2 ? 0.06 : -0.04, 0.16 + i * 0.31, 0.45], [0, i * 0.18 - 0.18, 0]) }
    this.books = new THREE.Mesh(b.geometry(), m); this.books.castShadow = true; s.add(this.books)
    const p = new Kit(); pencil(p, 0.7, 0.07, '#ffffff', 0, 0, 0, 0); this.blue = new THREE.MeshBasicMaterial({ vertexColors: true, color: '#7f9cff', toneMapped: false }); this.red = new THREE.MeshBasicMaterial({ vertexColors: true, color: '#ff5f8f', toneMapped: false })
    const pg = p.geometry(); pg.rotateZ(Math.PI - 0.6); pg.translate(0.28, 0.4, 0); this.pen = new THREE.Mesh(pg, this.blue); this.pen.visible = false; s.add(this.pen)
    this.pupil = new Slime({ color: '#7fe0c0', gain: 1.35 }); this.rumi = new Slime({ color, gain: 1.35 }, true); s.add(this.pupil, this.rumi, this.goo)
    this.pool('#ffe2b0', 0, 0.03, 0.9, 9, 5, true, 0.34); this.pool('#fff0d0', 0, 3, -3.2, 8, 7, false, 0.26)
  }

  // ---- screen parts
  private panel(step: number, html: string) {
    const p = el('better-panel', `<ol id="better-steps">${ROOM.steps.map((s, i) => `<li class="${i === step ? 'now' : i < step ? 'past' : ''}"${i === step ? ' aria-current="step"' : ''}>${esc(T(s))}</li>`).join('')}</ol>${html}`); this.frame(); return p
  }
  private drop() { this.off(); this.off = () => {}; gone('better-panel', 'better-hits') }
  /** the coach needs the bottom of the screen, so the panel steps out of the way */
  private async note(t: string, v?: Record<string, string>) { gone('better-panel'); const p = this.tip(T(t, v)); document.querySelector('#coach span')?.setAttribute('dir', 'auto'); await p }
  private speak(text: string) { this.talker = true; ui.say(T(this.work.who), T(text)); document.getElementById('say')?.setAttribute('dir', 'auto'); this.pupil.talk(Math.min(2, text.length * 0.05)); sound.say(5) }
  private hush() { this.talker = false; ui.say(null) }
  private paintPage() { this.rects = draw(this.canvas.getContext('2d')!, this.work, this.state); this.tex.needsUpdate = true }
  /** tap a part of the page */
  private point(step: number, question: string, struck: Set<string>): Promise<string> {
    const parts = this.work.parts
    return this.ask(new Promise<string>((res) => {
      this.panel(step, `<p class="better-q" dir="auto">${esc(T(question))}</p>`)
      const layer = el('better-hits', parts.map((p, i) => `<button data-p="${p.id}" aria-label="${esc(T(p.name))}" ${struck.has(p.id) ? 'disabled' : ''}><i aria-hidden="true">${i + 1}</i></button>`).join(''))
      const done = (id: string) => { if (struck.has(id)) return; sound.tap(); buzz(10); this.drop(); res(id) }, key = (e: KeyboardEvent) => { const p = parts[+e.key - 1]; if (p) done(p.id) }
      addEventListener('keydown', key); this.off = () => removeEventListener('keydown', key)
      layer.querySelectorAll<HTMLButtonElement>('button').forEach((b) => (b.onclick = () => done(b.dataset.p!))); this.place()
    }))
  }
  private choose(opts: Opt[], order: number[], struck: Set<number>): Promise<number> {
    return this.ask(new Promise<number>((res) => {
      const p = this.panel(2, `<div class="better-list" role="group" aria-label="${esc(T(ROOM.ask3))}">${order.map((i, n) => `<button data-i="${i}" data-k="${opts[i].k}" ${struck.has(i) ? 'disabled' : ''}><i aria-hidden="true">${n + 1}</i><span dir="auto">“${esc(T(opts[i].t).replaceAll('“', '‘').replaceAll('”', '’'))}”</span></button>`).join('')}</div>`)
      const done = (i: number) => { if (struck.has(i)) return; sound.tap(); buzz(10); this.drop(); res(i) }, key = (e: KeyboardEvent) => { const i = order[+e.key - 1]; if (i !== undefined) done(i) }
      addEventListener('keydown', key); this.off = () => removeEventListener('keydown', key)
      p.querySelectorAll<HTMLButtonElement>('[data-i]').forEach((b) => (b.onclick = () => done(+b.dataset.i!)))
    }))
  }
  private write(by: 'pupil' | 'teacher', d: number) { this.gate(); this.state.by = by; this.state.fill = 0.001; this.pen.material = by === 'teacher' ? this.red : this.blue; this.pen.visible = true; return new Promise<void>((res, rej) => { this.exits.add(rej); this.writing = { d, res: () => { this.exits.delete(rej); res() } } }) }

  /** the pupil does to the work exactly what the words allow */
  private async act(k: Effect) {
    this.speak(REPLY[k]); const pp = this.pupil
    if (k === 'praise') { pp.faceName = 'content'; pp.kick(4); await this.beat(1) }
    if (k === 'mark') { this.state.mark = true; this.paintPage(); sound.flat(); pp.faceName = 'sad'; pp.kick(-5); this.lean = 1; await this.beat(1.2) }
    if (k === 'neat') { this.state.neat = true; this.paintPage(); sound.tick(); pp.faceName = 'happy'; pp.kick(4); await this.beat(1.2) }
    if (k === 'doit') { this.rumi.faceName = 'think'; pp.faceName = 'sleepy'; this.lean = 1; this.rumi.kick(5); await this.write('teacher', 1.8); await this.beat(0.4) }
    if (k === 'all') { this.state.notes = true; this.paintPage(); sound.close(); pp.faceName = 'unsure'; pp.kick(-8); pp.wob = 0.03; await this.beat(1.4) }
    if (k === 'next') { this.question(ROOM.writes, { who: this.work.who }); pp.faceName = 'think'; sound.good(); await this.beat(0.5); this.hush(); this.hop = 1; await this.write('pupil', 2.6); this.hop = 0; pp.faceName = 'joy'; pp.kick(8) }
  }
  private question(t: string, v?: Record<string, string>) { this.panel(2, `<p class="better-q" dir="auto">${esc(T(t, v))}</p>`) }

  async session(set: number): Promise<Session> {
    const list = WORKS[set % WORKS.length], lit = [false, false, false, false], rows: { t: string; d: string; on: boolean }[] = []
    await document.fonts.load(`700 40px 'Baloo Bhaijaan 2 Variable'`, 'Aa آپ').catch(() => {})
    try {
      for (let q = 0; q < 4; q++) {
        const w = (this.work = list[q]), hint = q < 3; ui.dots(q, lit, T(ROOM.desk)); this.state = page(); this.paintPage(); this.pupil.setColor(PUPIL[w.who] === this.mine ? TWIN : PUPIL[w.who]); this.pupil.faceName = 'happy'; this.pupil.wob = 0.006; this.rumi.faceName = 'happy'; this.lean = 0; this.pupil.kick(6); sound.morph(); this.question(ROOM.says); await this.beat(1)
        if (q === 0) await this.note(ROOM.first); else if (q === 3) await this.note(ROOM.last)
        // 1: what already works
        const works: string[] = [], changes: string[] = [], says: Effect[] = []; let struck = new Set<string>()
        for (;;) {
          this.phase = 'works'; const id = await this.point(0, ROOM.ask1, struck); this.phase = 'watch'; works.push(id); const p = w.parts.find((x) => x.id === id)!
          if (p.good) { this.state.good = id; this.paintPage(); sound.good(); this.pupil.faceName = 'content'; this.pupil.kick(6); await this.beat(0.7); await this.note(p.good); break }
          sound.flat(); this.pupil.faceName = 'unsure'; this.pupil.kick(-4); await this.note(p.no!); this.pupil.faceName = 'happy'; if (hint) struck.add(id)
        }
        // 2: the one change
        if (q === 0) await this.note(ROOM.second)
        struck = new Set<string>()
        for (;;) {
          this.phase = 'change'; const id = await this.point(1, ROOM.ask2, struck); this.phase = 'watch'; changes.push(id); const p = w.parts.find((x) => x.id === id)!
          if (id === w.gap) { this.state.gap = id; this.paintPage(); sound.good(); this.pupil.faceName = 'curious'; this.question(ROOM.ask2); await this.beat(0.9); break }
          sound.flat(); this.pupil.faceName = 'unsure'; await this.note(p.other!); this.pupil.faceName = 'happy'; if (hint) struck.add(id)
        }
        // 3: the words
        if (q === 0) await this.note(ROOM.third)
        const order = w.say.map((_, i) => (i + [2, 3, 1, 4][(q + set) % 4]) % w.say.length), no = new Set<number>(), kept = { good: this.state.good, gap: this.state.gap }
        for (;;) {
          this.phase = 'say'; const i = await this.choose(w.say, order, no); this.phase = 'watch'; const o = w.say[i]; says.push(o.k)
          this.state.good = ''; this.state.gap = ''; this.paintPage(); this.question(o.t); this.rumi.talk(1.2); this.rumi.kick(4); await this.beat(0.8)
          await this.act(o.k); await this.beat(0.8, true); this.hush()
          if (o.k === 'next') break
          await this.note(WHY[o.k]); this.state = { ...page(), ...kept }; this.pen.visible = false; this.paintPage(); this.pupil.faceName = 'happy'; this.pupil.wob = 0.006; this.rumi.faceName = 'happy'; this.lean = 0; if (hint) no.add(i)
        }
        lit[q] = isLit(w, works, changes, says); ui.dots(q, lit, T(ROOM.desk)); this.rumi.faceName = 'joy'; this.rumi.kick(6)
        const at = this.easel.localToWorld(V(0, H / 2, 0.4)); if (lit[q]) { sound.win(); buzz(30); this.goo.burst(at, '#ffc64a', 36, 4.4, 0.09, 7); this.goo.burst(at, '#1fa39a', 20, 3.4, 0.08, 7) } else sound.hand(3)
        this.question(WHY.next); await this.beat(1); await this.note(w.done); this.pen.visible = false
        rows.push({ t: T(w.who), d: T(lit[q] ? w.done : ROOM.missed), on: lit[q] })
      }
    } finally { this.drop() }
    const n = lit.filter(Boolean).length
    return { lanterns: n, show: (isNew, has) => { const p = ui.report({ title: n === 4 ? T(ROOM.win4) : n ? T(ROOM.winN, { n }) : T(ROOM.win0), sub: T(isNew ? ROOM.newShape : has ? ROOM.had : ROOM.need), rows, line: T(ROOM.line), tryIt: T(ROOM.tryIt), again: T(ROOM.again) }); document.querySelectorAll('#res h2, #res p, #res li span, #res li b, #res .try').forEach((e) => e.setAttribute('dir', 'auto')); return p } }
  }

  resize(w: number, h: number) { this.size = { w, h }; this.frame() }
  /** board in the middle; the pupil and Rumi go below it, beside it or in one column, whichever leaves it biggest */
  private frame() {
    const { w, h } = this.size, Z = ui.zoom(), side = w / h > 1.2, low = h < 560, p = document.getElementById('better-panel'), tall = p ? p.offsetHeight * Z : 130 * Z, wide = p ? p.offsetWidth * Z : Math.min(380 * Z, w * 0.46)
    const box = { l: 8, r: side ? w - wide - 22 : w - 8, t: (low ? (side ? 60 : 70) : 78) * Z, b: side ? h - 12 : h - tall - 22 * Z }, shape = (box.r - box.l) / (box.b - box.t), mode = shape > 1.75 ? 'beside' : shape > 1.15 ? 'column' : 'below'
    const cy = mode === 'below' ? H / 2 + 1.5 : H / 2 + (low ? 0.3 : 0.45); this.easel.position.set(0, cy, -0.4); const o = this.home
    if (mode === 'below') { o.p.set(1.25, 0, 0.5); o.r.set(-1.25, 0, 0.5); o.ps = o.rs = 0.68; this.books.visible = false }
    else if (mode === 'beside') { o.p.set(3.2, 0, 0.3); o.r.set(-3.2, 0, 0.3); o.ps = o.rs = 0.72; this.books.visible = false }
    else { const x = low ? -2.72 : -3.05; o.p.set(x + 0.05, 0, 0.7); o.r.set(x, 0.95, -0.3); o.ps = low ? 0.44 : 0.58; o.rs = low ? 0.4 : 0.5; this.books.visible = true; this.books.position.set(x, 0, -0.3) }
    const edge = mode === 'beside' ? [-3.95, 3.95] : mode === 'column' ? [low ? -3.1 : -3.9, 2.3] : [-2.4, 2.4], floor = mode === 'below' ? 0 : 0.05
    this.fit([[edge[0], floor, 0.7], [edge[1], floor, 0.7], [edge[0], 1.4, 0.7], [-W / 2 - 0.15, cy + H / 2 + 0.15, -0.4], [W / 2 + 0.15, cy + H / 2 + 0.15, -0.4], [-W / 2, cy - H / 2, -0.4], [W / 2, cy - H / 2, -0.4]], box, V(0, cy + 0.5, 15), w, h)
  }
  private at(x: number, y: number): [number, number] { return this.px((x / BW - 0.5) * W, this.easel.position.y + (0.5 - y / BH) * H, this.easel.position.z) }
  /** buttons follow their part of the page, never smaller than a fingertip */
  private place() {
    const layer = document.getElementById('better-hits'); if (!layer) return; const Z = ui.zoom(), min = 44 * Z
    for (const b of layer.children as HTMLCollectionOf<HTMLElement>) { const r = this.rects[b.dataset.p!]; if (!r) continue; const a = this.at(r[0], r[1]), c = this.at(r[0] + r[2], r[1] + r[3]), w = Math.max(min, c[0] - a[0]), h = Math.max(min, c[1] - a[1]); b.style.left = (a[0] + c[0] - w) / 2 / Z + 'px'; b.style.top = (a[1] + c[1] - h) / 2 / Z + 'px'; b.style.width = w / Z + 'px'; b.style.height = h / Z + 'px' }
  }
  update(dt: number) {
    this.run(dt); const t = time.value; this.aim(dt, t); const o = this.home
    if (this.writing) { const before = this.state.fill; this.state.fill = Math.min(1, before + dt / this.writing.d); this.paintPage(); if (Math.floor(before * 14) !== Math.floor(this.state.fill * 14)) sound.tick()
      const r = this.rects[this.work.gap], x = r[0] + r[2] * (this.state.fill), y = r[1] + r[3] * (0.62 + Math.sin(t * 22) * 0.06); this.pen.position.set((x / BW - 0.5) * W, this.easel.position.y + (0.5 - y / BH) * H, this.easel.position.z + 0.3)
      if (this.state.fill === 1) { const done = this.writing.res; this.writing = null; this.pen.visible = false; done() } }
    const pp = this.pupil; pp.position.copy(o.p); pp.position.y += this.hop * Math.abs(Math.sin(t * 7)) * 0.1; pp.position.x += this.lean * 0.15; pp.scale.setScalar(o.ps); pp.rotation.y = -0.35 + this.lean * 0.9; pp.leanTo.x = this.lean * 0.14 + Math.sin(t * 1.1) * 0.04 - this.hop * 0.12; pp.update(dt)
    this.rumi.position.copy(o.r); this.rumi.scale.setScalar(o.rs); this.rumi.rotation.y = 0.4; this.rumi.leanTo.x = Math.sin(t * 0.9) * 0.04; this.rumi.update(dt); this.goo.tick(dt); this.place()
    if (this.talker) { const Z = ui.zoom(); let [x, y] = this.px(pp.position.x, pp.position.y + o.ps * 2.1, pp.position.z); const p = document.getElementById('better-panel'), s = document.getElementById('say'); if (p && s && this.size.w / this.size.h > 1.2) x = Math.min(x, p.getBoundingClientRect().left - (s.offsetWidth * Z) / 2 - 8); ui.sayAt(x, y) }
  }
}
