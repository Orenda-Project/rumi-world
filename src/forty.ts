import * as THREE from 'three'
import { buzz, sound } from './audio.ts'
import { Kit, arch, lathe, puff, rbox } from './build.ts'
import { T, isUr } from './i18n.ts'
import { paint } from './paint.ts'
import { Room, type Session } from './room.ts'
import { Slime, time } from './slime.ts'
import { el, esc, gone, ui } from './ui.ts'
import { CARDS, ORDER, PUPILS, SETS, STR, TOTAL, TRIES, fits, most, run, total, type Id, type Round, type Stop } from './forty-rules.ts'
import './forty.css'

/** Urdu inside the shared results card keeps its own direction */
const rl = (s: string) => (isUr ? `\u2067${s}\u2069` : s)
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const HUE: Record<Id, string> = { recall: '#b9a6ff', tell: '#8fd0ff', long: '#7f9ae0', show: '#7fe0c0', together: '#9fe070', alone: '#ffd36b', pairs: '#ffb39a', check: '#ff9fc0', copy: '#c3cede', close: '#d9b8ff' }
const FONT = "'Baloo Bhaijaan 2 Variable', system-ui, sans-serif", TINT = ['#ffb39a', '#7fe0c0', '#ffd36b', '#ff9fc0', '#9fe070', '#8fd0ff']
const AWAKE = [5, 2, 10, 7, 0, 11, 4, 9, 1, 6, 3, 8], BRIGHT = [1, 6, 9, 2, 11, 4, 7, 0, 10, 3, 8, 5] // who nods off last, who understands first
interface Pupil { s: Slime; home: THREE.Vector3; col: number; lit: number; pop: number }

export class Forty extends Room {
  private pupils: Pupil[] = []; private hand = new THREE.Group(); private board: CanvasRenderingContext2D; private tex: THREE.CanvasTexture; private bulbs: THREE.InstancedMesh; private books: THREE.InstancedMesh; private sun: THREE.Mesh
  private plan: Id[] = []; private round: Round | null = null; private done: (() => void) | null = null; private minute = 0; private shownMinute = 0; private card: Id | null = null; private awake = 11; private got = 0; private drawn = ''
  private size = { w: 1, h: 1 }; private m4 = new THREE.Matrix4(); private q = new THREE.Quaternion(); private sc = new THREE.Vector3(); private at = new THREE.Vector3(); private rumiAt = new THREE.Vector3(-2, 0, 2.5)
  private key = (e: KeyboardEvent) => {
    if (this.phase !== 'plan' || e.repeat || e.ctrlKey || e.metaKey) return
    if (e.key === 'Backspace') { this.plan.pop(); sound.tap(); this.builder() } else if (e.key.toLowerCase() === 'b') this.bell()
    else if (/^\d$/.test(e.key)) this.add(ORDER[(+e.key + 9) % 10])
  }
  constructor(env: THREE.Texture, color: string, hi: boolean) {
    super(); ui.form = 'clock'; const s = this.scene; s.environment = env; s.environmentIntensity = 0.42; s.background = new THREE.Color('#33236e'); this.lights(hi, '#e6dcff', '#5a48a8', '#ffe9c8')
    const m = paint({ grain: 0.05, rim: 0.12 }), k = new Kit()
    k.add(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), '#8d7bd6', [0, 0, 0]); k.add(new THREE.PlaneGeometry(60, 24), '#4b389c', [0, 12, -4.4], [0, 0, 0], 1, '#b9a6ff')
    k.add(rbox(60, 0.36, 0.22, 0.06), '#f1ecff', [0, 0.18, -4.3]); for (let i = 0; i < 41; i++) k.add(rbox(0.05, 5.5, 0.03, 0.01), i % 2 ? '#8e79da' : '#a18fe6', [(i - 20) * 0.8, 2.9, -4.39])
    for (const [z, y, c] of [[-2.5, 1.04, '#6a55c0'], [-0.75, 0.52, '#7a66cc']] as [number, number, string][]) k.add(rbox(6.2, y, 1.7, 0.08), c, [0, y / 2, z], [0, 0, 0], 1, '#a895ea') // two steps, so every face shows
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const x = (c - 1.5) * 1.3, y = (2 - r) * 0.52, z = -2.65 + r * 1.75; k.add(lathe([[0, 0], [0.46, 0], [0.5, 0.06], [0.4, 0.12], [0, 0.12]], 24), TINT[(r * 4 + c) % 6], [x, y, z]); k.add(rbox(0.74, 0.07, 0.34, 0.03), '#ffffff', [x, y + 0.27, z + 0.62]); for (const dx of [-0.28, 0.28]) k.add(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 6), '#d9ceff', [x + dx, y + 0.13, z + 0.62]) }
    for (const x of [-6.6, -4.3, 4.3, 6.6]) { k.add(arch(1.6, 2.2, 0.18), '#ffffff', [x, 1.6, -4.42]); k.add(arch(1.3, 1.92, 0.1), '#bfe4ff', [x, 1.72, -4.24]); k.add(rbox(0.08, 1.95, 0.06, 0.02), '#ffffff', [x, 2.68, -4.08]); k.add(rbox(1.75, 0.14, 0.3, 0.04), '#ffffff', [x, 1.62, -4.15]) }
    for (const [x, c] of [[-5.3, '#ff8f76'], [5.3, '#ffc64a']] as [number, string][]) { k.add(lathe([[0.3, 0], [0.42, 0.5], [0.46, 0.56], [0, 0.56]], 20), c, [x, 0, -2.9]); k.add(puff(0.62, 3, 0.35, x), '#1a8a72', [x, 1.15, -2.9], [0, 0, 0], 1, '#a4e37a') }
    for (const x of [-4.4, 4.4]) { for (let i = 0; i < 3; i++) k.add(rbox(0.7, 0.14, 0.5, 0.04), ['#ff9fc0', '#ffd36b', '#8fd0ff'][i], [x, 0.08 + i * 0.15, 1.2], [0, i * 0.3 - 0.3, 0]); k.add(new THREE.SphereGeometry(0.2, 16, 12), '#7fe0c0', [x, 0.66, 1.2]) }
    k.add(new THREE.CylinderGeometry(0.82, 0.82, 0.14, 48).rotateX(Math.PI / 2), '#ffc64a', [-2.15, 3.75, -4.3]); k.add(new THREE.CylinderGeometry(0.69, 0.69, 0.06, 48).rotateX(Math.PI / 2), '#ffffff', [-2.15, 3.75, -4.22])
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; k.add(rbox(0.05, i % 2 ? 0.08 : 0.15, 0.03, 0.01), '#0b2c4d', [-2.15 + Math.sin(a) * 0.55, 3.75 + Math.cos(a) * 0.55, -4.17], [0, 0, -a]) }
    k.add(rbox(3.2, 1.6, 0.12, 0.06), '#ffc64a', [0.85, 3.7, -4.32]); k.add(rbox(2.8, 0.08, 0.24, 0.03), '#ffe08a', [0.85, 2.86, -4.2])
    const room = new THREE.Mesh(k.geometry(), m); room.receiveShadow = true; s.add(room, this.goo)
    const hk = new Kit().add(rbox(0.075, 0.54, 0.05, 0.02), '#0b2c4d', [0, 0.22, 0]).add(new THREE.SphereGeometry(0.08, 12, 8), '#ff5f7f', [0, 0, 0.02]); this.hand.add(new THREE.Mesh(hk.geometry(), m)); this.hand.position.set(-2.15, 3.75, -4.13); s.add(this.hand)
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 360; this.board = cv.getContext('2d')!; this.tex = new THREE.CanvasTexture(cv); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 1.39), new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false })); face.position.set(0.85, 3.7, -4.24); s.add(face)
    this.sun = this.pool('#ffd98a', 0, 0.02, 0, 12, 9, true, 0.25); this.pool('#d9ccff', 0.85, 3.4, -4.1, 6, 3.6, false, 0.25)
    const bulb = new Kit().add(new THREE.SphereGeometry(0.17, 16, 12), '#ffe27a', [0, 0.1, 0]).add(new THREE.CylinderGeometry(0.075, 0.065, 0.12, 10), '#c9d4ee', [0, -0.09, 0]).geometry()
    this.bulbs = new THREE.InstancedMesh(bulb, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), PUPILS); this.bulbs.frustumCulled = false; s.add(this.bulbs)
    this.books = new THREE.InstancedMesh(new Kit().add(rbox(0.22, 0.05, 0.28, 0.02), '#ff5f7f', [-0.11, 0, 0], [0, 0, 0.16]).add(rbox(0.22, 0.05, 0.28, 0.02), '#ffffff', [0.11, 0, 0], [0, 0, -0.16]).geometry(), m, 5); this.books.frustumCulled = false; this.books.visible = false; s.add(this.books)
    for (let i = 0; i < PUPILS; i++) {
      const r = Math.floor(i / 4), c = i % 4, a = new Slime({ color: TINT[i % 6], gain: 1.5 }), home = V((c - 1.5) * 1.3, (2 - r) * 0.52 + 0.1, -2.65 + r * 1.75); a.scale.setScalar(0.47); a.position.copy(home); s.add(a); this.pupils.push({ s: a, home, col: c, lit: 0, pop: 0 })
      this.bulbs.setMatrixAt(i, this.m4.makeScale(0, 0, 0))
    }
    ;[0, 2, 5, 8, 11].forEach((p, i) => { const h = this.pupils[p].home; this.books.setMatrixAt(i, this.m4.makeTranslation(h.x, h.y + 0.25, h.z + 0.62)) })
    this.rumi = new Slime({ color }, true); this.rumi.scale.setScalar(0.64); this.rumi.position.copy(this.rumiAt); s.add(this.rumi)
  }
  private draw(text: string, hue: string) {
    const key = text + hue; if (key === this.drawn) return; this.drawn = key; const g = this.board; g.fillStyle = '#123a63'; g.fillRect(0, 0, 768, 360); g.fillStyle = hue; g.fillRect(0, 0, 768, 22); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = isUr ? 'rtl' : 'ltr'; g.fillStyle = '#fff'
    const words = text.split(' '), lines = [text]; let size = 110; g.font = `700 ${size}px ${FONT}`
    if (g.measureText(text).width > 700 && words.length > 1) { const h = Math.ceil(words.length / 2); lines.splice(0, 1, words.slice(0, h).join(' '), words.slice(h).join(' ')) }
    while (size > 40 && lines.some((l) => g.measureText(l).width > 700)) g.font = `700 ${(size -= 4)}px ${FONT}`
    lines.forEach((l, i) => g.fillText(l, 384, 190 + (i - (lines.length - 1) / 2) * (size + 26))); this.tex.needsUpdate = true
  }

  // ---- screen
  resize(w: number, h: number) { this.size = { w, h }; this.frame() }
  private frame() {
    const { w, h } = this.size, Z = ui.zoom(), side = w / h > 1.2, low = h < 560, panel = document.getElementById('forty-build') ?? document.getElementById('forty-live'), box = panel?.getBoundingClientRect()
    const right = side && box ? w - box.left + 6 : 6, bottom = !side && box ? h - box.top + 4 : low ? 60 : 110 * Z
    this.fit([[-2.55, 0.2, 1.4], [2.55, 0.2, 1.4], [-2.4, 1.1, -2.7], [2.4, 1.1, -2.7], [-3, 4.55, -4.3], [2.45, 4.55, -4.3], [0, 0.1, 2.4]], { l: 6, r: w - right, t: (low ? 70 : 128) * Z, b: h - bottom }, V(0, 9.2, 13.5), w, h)
  }
  private strip(live: boolean) {
    const out: string[] = []; let u = 0
    this.plan.forEach((c, k) => { let n = CARDS[c].min / 5; while (n > 0) { const take = Math.min(n, 4 - (u % 4)), name = T(live || take === 1 && CARDS[c].min > 5 ? STR.short[c] : CARDS[c].name)
      out.push(`<${live ? 'div' : 'button type="button"'} style="--c:${HUE[c]};grid-row:${Math.floor(u / 4) + 1};grid-column:${(u % 4) + 1}/span ${take}" data-k="${k}" data-u="${u}" data-n="${take}"${live ? '' : ` aria-label="${esc(T(STR.ui.remove, { c: T(CARDS[c].name), n: CARDS[c].min }))}"`}><span>${esc(name)}</span>${take > 1 ? `<small>${esc(T(STR.ui.min, { n: CARDS[c].min }))}</small>` : ''}</${live ? 'div' : 'button'}>`); u += take; n -= take } })
    for (; u < TOTAL / 5; u++) out.push(`<em style="grid-row:${Math.floor(u / 4) + 1};grid-column:${(u % 4) + 1}">${esc(T(STR.ui.min, { n: u * 5 }))}</em>`)
    return `<div class="forty-strip" dir="${isUr ? 'rtl' : 'ltr'}" role="group" aria-label="${esc(T(STR.ui.plan))}">${out.join('')}</div>`
  }
  private builder() {
    const had = (document.activeElement as HTMLElement | null)?.dataset?.add
    const b = el('forty-build', `<p dir="auto">${esc(T(this.round!.about))}</p><div class="forty-head"><b dir="auto">${esc(this.plan.length ? T(STR.ui.filled, { n: total(this.plan), max: TOTAL }) : T(STR.ui.empty))}</b><button type="button" data-a="clear"${this.plan.length ? '' : ' disabled'}>${esc(T(STR.ui.clear))}</button><button type="button" class="forty-bell" data-a="bell"${this.plan.length ? '' : ' disabled'}>${esc(T(STR.ui.bell))}</button></div>${this.strip(false)}<div class="forty-cards" dir="${isUr ? 'rtl' : 'ltr'}" role="group" aria-label="${esc(T(STR.ui.cards))}">${ORDER.map((c) => `<button type="button" data-add="${c}" style="--c:${HUE[c]}" aria-disabled="${!fits(this.plan, c)}" aria-label="${esc(T(STR.ui.add, { c: T(CARDS[c].name), n: CARDS[c].min }))}"><span>${esc(T(CARDS[c].name))}</span><small>${esc(T(STR.ui.min, { n: CARDS[c].min }))}</small></button>`).join('')}</div>`)
    b.dataset.cond = this.round!.cond
    b.querySelectorAll<HTMLButtonElement>('[data-add]').forEach((x) => (x.onclick = () => this.add(x.dataset.add as Id)))
    b.querySelectorAll<HTMLButtonElement>('.forty-strip button').forEach((x) => (x.onclick = () => { this.plan.splice(+x.dataset.k!, 1); sound.tap(); this.builder() }))
    b.querySelector<HTMLButtonElement>('[data-a="clear"]')!.onclick = () => { this.plan = []; sound.tap(); this.builder() }; b.querySelector<HTMLButtonElement>('[data-a="bell"]')!.onclick = () => this.bell()
    if (had) b.querySelector<HTMLElement>(`[data-add="${had}"]`)?.focus({ preventScroll: true }); this.frame()
  }
  private add(c: Id) {
    if (this.phase !== 'plan' || !c) return
    if (!fits(this.plan, c)) { sound.flat(); ui.toast(T(this.plan.filter((x) => x === c).length >= most(c) ? STR.ui.once : STR.ui.full), 2); return }
    this.plan.push(c); sound.note(330 + this.plan.length * 40, 0, 0.1, 0.25); this.draw(T(CARDS[c].name), HUE[c]); this.builder()
  }
  private bell() { if (this.phase !== 'plan' || !this.plan.length || !this.done) return; const d = this.done; this.done = null; buzz(20); for (let i = 0; i < 3; i++) sound.note(880, i * 0.16, 0.16, 0.5); d() }

  // ---- the lesson
  private meters() {
    const m = document.getElementById('forty-live'); if (!m) return
    m.querySelectorAll('.forty-meters b').forEach((b, i) => (b.textContent = i === 0 ? String(this.minute) : T(STR.ui.count, { n: i === 1 ? this.awake : this.got })))
    m.querySelectorAll<HTMLElement>('.forty-strip > [data-u]').forEach((x) => { const a = +x.dataset.u! * 5, z = a + +x.dataset.n! * 5; x.className = this.minute > z ? 'past' : this.minute > a ? 'now' : '' })
  }
  private async watch(stops: Stop[], text: (s: Stop) => string, minutes: ReturnType<typeof run>['minutes']) {
    gone('forty-build'); ui.toast('', 0)
    el('forty-live', `<div class="forty-meters" dir="${isUr ? 'rtl' : 'ltr'}">${[STR.ui.minute, STR.ui.awake, STR.ui.got].map((t, i) => `<div><span>${esc(T(t, { m: '' }).trim())}</span><b>${i}</b></div>`).join('')}</div>${this.strip(true)}`); this.frame(); this.rumi.morph('clock', 0.4); sound.morph(); this.minute = 0; this.meters(); await this.beat(0.9); this.rumi.morph('blob', 0.4)
    let shown = 0
    for (let i = 0; i <= minutes.length; i++) {
      const stop = stops.find((s) => Math.min(s.m, TOTAL) === i)
      if (stop && shown < 2) { shown++; const p = el('forty-stop', esc(text(stop))); p.dir = 'auto'; p.setAttribute('role', 'status'); sound.close(); this.rumi.faceName = 'wow'; this.rumi.kick(-6); await this.beat(0.7); await this.beat(2.6, true); gone('forty-stop'); this.rumi.faceName = 'happy' }
      if (i === minutes.length) break
      const x = minutes[i]; if (x.card !== this.card) { this.card = x.card; this.draw(x.card ? T(CARDS[x.card].name) : T(STR.ui.nothing), x.card ? HUE[x.card] : '#8ea3bd'); sound.tap(); this.rumi.kick(4) }
      if (x.got > this.got) sound.note(520 + x.got * 40, 0, 0.07, 0.3); this.minute = x.m; this.awake = x.awake; this.got = x.got; this.meters(); await this.beat(0.28, true)
    }
    await this.beat(0.7)
  }
  private reset() { this.minute = 0; this.card = null; this.got = 0; this.awake = this.round?.cond === 'lunch' ? 8 : 11; this.pupils.forEach((p) => { p.s.faceName = 'happy' }); this.rumi.faceName = 'happy' }
  async session(set: number): Promise<Session> {
    const rounds = SETS[set % SETS.length], lit = [false, false, false, false], rows: { t: string; d: string; on: boolean }[] = []
    addEventListener('keydown', this.key)
    try {
      await this.ask(document.fonts.load(`700 60px ${FONT}`).then(() => {}, () => {}))
      for (let q = 0; q < 4; q++) {
        const r = (this.round = rounds[q]); this.plan = []; this.reset(); ui.dots(q, lit, T(STR.lessons)); ui.ask(T(r.title)); this.draw(T(r.title), '#ffc64a'); this.books.visible = r.cond === 'books'; this.phase = 'watch'; sound.morph()
        if (q === 0) { await this.tip(T(STR.ui.intro1)); await this.tip(T(STR.ui.intro2)) } else if (q === 3) await this.tip(T(STR.ui.intro4))
        await this.tip(T(r.about)); if (r.hint) await this.tip(T(r.tip))
        let tries = 0, on = false, why = ''
        for (;;) {
          this.phase = 'plan'; const rung = new Promise<void>((res) => (this.done = res)); this.builder(); await this.ask(rung); this.phase = 'run'; tries++
          const res = run(this.plan, r.cond), text = (s: Stop) => T(STR.faults[s.key], { m: s.m, n: res.got })
          this.reset(); await this.watch(res.stops, text, res.minutes); on = res.ok; this.phase = 'watch'
          if (on) { why = T(tries === 1 ? STR.rows.first : STR.rows.second, { n: res.got }); sound.win(); buzz(30); this.rumi.faceName = 'joy'; this.rumi.kick(7); this.pupils.forEach((p) => { p.s.faceName = 'joy'; p.s.kick(5 + Math.random() * 3) }); this.goo.burst(V(0, 2.4, -0.5), '#ffc64a', 44, 4.6, 0.1, 7); await this.beat(1); await this.tip(T(STR.good)) }
          else { why = text(res.stops[0]); this.rumi.faceName = 'unsure'; await this.tip(why) }
          gone('forty-live'); if (on || tries >= TRIES) break
          await this.tip(T(STR.ui.again)); this.reset(); this.draw(T(r.title), '#ffc64a')
        }
        lit[q] = on; rows.push({ t: rl(T(r.title)), d: rl(why), on }); ui.dots(q, lit, T(STR.lessons))
      }
    } finally { removeEventListener('keydown', this.key); gone('forty-build', 'forty-live', 'forty-stop'); this.phase = 'watch' }
    const n = lit.filter(Boolean).length, R = STR.report
    return { lanterns: n, show: (isNew, has) => ui.report({ title: rl(n === 4 ? T(R.t4) : n ? T(R.tn, { n }) : T(R.t0)), sub: rl(T(isNew ? R.subNew : has ? R.subHas : R.sub0)), rows, line: rl(T(R.line)), tryIt: rl(T(R.tryIt)), again: T(R.again) }) }
  }

  // ---- the room
  update(dt: number) {
    this.run(dt); const t = time.value; this.aim(dt, t)
    this.shownMinute += (this.minute - this.shownMinute) * Math.min(1, dt * 8); this.hand.rotation.z = (-this.shownMinute / TOTAL) * Math.PI * 2
    ;(this.sun.material as THREE.ShaderMaterial).uniforms.a.value = this.round?.cond === 'lunch' ? 0.62 : 0.25
    const card = this.phase === 'run' ? this.card : null
    this.pupils.forEach((p, i) => {
      const a = p.s, up = AWAKE[i] < this.awake, ph = t * 2 + i * 1.7; let y = 0, ry = 0, lx = 0, ly = 0, sy = 1
      if (a.faceName !== 'joy') {
        if (!up) { a.faceName = 'asleep'; ly = 0.22; lx = (i % 2 ? 0.16 : -0.16); sy = 0.82 }
        else if (card === 'together') { a.faceName = 'eager'; y = Math.max(0, Math.sin(ph * 2)) * 0.12 }
        else if (card === 'alone') { a.faceName = 'think'; ly = 0.1 }
        else if (card === 'pairs') { a.faceName = 'content'; ry = p.col % 2 ? -0.75 : 0.75; lx = p.col % 2 ? -0.08 : 0.08; if (Math.sin(ph * 1.6 + p.col) > 0.5) a.talk(0.12) }
        else if (card === 'check') { a.faceName = 'curious'; y = Math.max(0, Math.sin(ph * 1.5)) * 0.2 }
        else if (card === 'copy') { a.faceName = 'flat'; ly = 0.18 }
        else if (card === 'long' || card === null && this.phase === 'run') a.faceName = 'flat'
        else a.faceName = card === 'show' ? 'wow' : this.round?.cond === 'lunch' && this.phase !== 'run' ? 'sleepy' : 'happy'
      } else y = Math.abs(Math.sin(ph * 2.5)) * 0.18
      a.leanTo.set(lx, ly); a.position.y = p.home.y + y + Math.sin(ph * 0.5) * 0.008; a.rotation.y += (ry - a.rotation.y) * Math.min(1, dt * 5); a.scale.y += (0.47 * sy - a.scale.y) * Math.min(1, dt * 4); a.update(dt)
      const on = BRIGHT[i] < this.got ? 1 : 0; if (on && !p.lit) { p.pop = 1; a.kick(5); this.goo.burst(this.at.copy(p.home).setY(p.home.y + 1.0), '#ffe27a', 6, 1.6, 0.045, 5) } p.lit = on; p.pop = Math.max(0, p.pop - dt * 2.5)
      this.at.set(p.home.x + 0.4, p.home.y + 0.96 + y + Math.sin(t * 2.4 + i) * 0.035, p.home.z); this.bulbs.setMatrixAt(i, this.m4.compose(this.at, this.q, this.sc.setScalar(on * (0.8 + p.pop * 0.9))))
    }); this.bulbs.instanceMatrix.needsUpdate = true
    const showing = card === 'show' || card === 'tell' || card === 'long'
    this.rumiAt.set(showing || card === 'together' ? 0 : this.size.w / this.size.h > 1.2 ? -2.4 : -1.75, 0, showing || card === 'together' ? 2.55 : 2.3); const r = this.rumi, dx = this.rumiAt.x - r.position.x, k = Math.min(1, dt * 4); r.position.x += dx * k; r.position.z += (this.rumiAt.z - r.position.z) * k; r.leanTo.x = Math.max(-0.2, Math.min(0.2, dx * 0.12)); r.position.y = Math.min(0.25, Math.abs(dx) * 0.2) * Math.abs(Math.sin(t * 9))
    if (showing || card === 'together') r.talk(0.1); r.rotation.y = showing ? Math.PI * 0.06 : 0.45; r.update(dt); this.goo.tick(dt)
  }
}
