import * as THREE from 'three'
import { buzz, sound } from './audio.ts'
import { Kit, arch, lathe, puff, rbox } from './build.ts'
import { T, isUr } from './i18n.ts'
import { paint } from './paint.ts'
import { Room, type Session } from './room.ts'
import { Slime, time } from './slime.ts'
import { el, esc, gone, ui } from './ui.ts'
import { CARDS, GRADES, LESSON, MAX_IDLE, NAMES, SETS, STR, give, lantern, over, start, step, waited, why, type Card, type Round, type State } from './three-rules.ts'
import './three.css'

/** Urdu inside the shared results card keeps its own direction */
const rl = (s: string) => (isUr ? `\u2067${s}\u2069` : s)
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const TINT = ['#ffb39a', '#b9a6ff', '#ff9fc0'], MAT = ['#ffd36b', '#8fd0ff', '#ffb0c8'], SIZE = [0.4, 0.5, 0.6], SEAT = [[-0.62, 0.22], [0.62, 0.22], [0, -0.55]]
const VERT = 'varying vec2 u; void main(){ u = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }'
const FRAG = 'varying vec2 u; uniform float p, a; uniform vec3 c; void main(){ float t = fract(atan(u.x, u.y) / 6.2831853 + 1.); float on = step(t, p); gl_FragColor = vec4(mix(vec3(1.), c, on), mix(.35, 1., on) * a); }'

interface Actor { s: Slime; g: number; i: number; to: THREE.Vector3; hop: number }

export class Three extends Room {
  private actors: Actor[] = []; private mats: THREE.Group[] = []; private rings: THREE.ShaderMaterial[] = []; private noise: THREE.Mesh[] = []; private books: THREE.Mesh[] = []; private stars: THREE.Mesh[] = []
  private visitor!: Slime; private door = new THREE.Group(); private frame = new THREE.Group(); private board!: THREE.Mesh; private spots = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)]
  private s: State | null = null; private running = false; private sel = -1; private done: (() => void) | null = null; private copied = [0, 0, 0]; private knocked = 0; private doorAt = V(0, 0, 0); private rumiAt = V(0, 0, 2.4); private at = -1
  private size = { w: 1, h: 1 }; private shown = ['', '', '']; private clock = ''; private hintText = ''; private said = ''; private flash = { text: '', t: 0 }
  private key = (e: KeyboardEvent) => {
    if (this.phase !== 'teach' || e.repeat || e.ctrlKey || e.metaKey) return
    if (e.key === 'Escape') return this.close()
    const n = +e.key; if (!n) return
    if (this.sel < 0) { if (n <= 3) this.open(n - 1) } else if (CARDS[n - 1]) this.choose(CARDS[n - 1])
  }
  constructor(env: THREE.Texture, color: string, hi: boolean) {
    super(); ui.form = 'trio'; const s = this.scene; s.environment = env; s.environmentIntensity = 0.42; s.background = new THREE.Color('#0f5a4e'); this.lights(hi, '#dcfff0', '#2f8f6a', '#fff0c8')
    const m = paint({ grain: 0.05, rim: 0.12 }), k = new Kit()
    k.add(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), '#63b98c', [0, 0, 0]); k.add(new THREE.PlaneGeometry(60, 24), '#1f7f6c', [0, 12, -4.6], [0, 0, 0], 1, '#a6e6bf')
    k.add(rbox(60, 0.4, 0.22, 0.06), '#f2fff2', [0, 0.2, -4.5]); k.add(rbox(60, 0.14, 0.14, 0.04), '#e4fbd9', [0, 1.75, -4.52]); for (let i = 0; i < 41; i++) k.add(rbox(0.06, 1.4, 0.04, 0.01), '#2a937c', [(i - 20) * 0.62, 1.05, -4.56])
    for (let i = 0; i < 21; i++) { const u = (i - 10) / 10; k.add(new THREE.ConeGeometry(0.22, 0.44, 3).rotateX(Math.PI).scale(1, 1, 0.15), ['#ff8f76', '#ffc64a', '#ffffff', '#b9a6ff'][i % 4], [u * 7, 5.35 - Math.cos(u * Math.PI * 3) * 0.2, -4.4]) } // bunting
    for (const x of [-6.4, -3.6, 6.9]) { k.add(arch(1.75, 2.1, 0.18), '#ffffff', [x, 2.2, -4.6]); k.add(arch(1.45, 1.82, 0.1), '#a9e4ff', [x, 2.32, -4.42]); k.add(puff(0.34, 3, 0.35, x), '#ffffff', [x - 0.25, 3.3, -4.28], [0, 0, 0], [1.4, 0.7, 0.3]); k.add(puff(0.5, 3, 0.3, x + 2), '#4fb36a', [x + 0.1, 2.42, -4.2], [0, 0, 0], [1.4, 0.75, 0.35], '#9ede7a'); k.add(rbox(0.09, 1.9, 0.07, 0.02), '#ffffff', [x, 3.2, -4.25]); k.add(rbox(1.9, 0.14, 0.3, 0.04), '#ffffff', [x, 2.22, -4.35]) }
    for (const [x, c] of [[-5.1, '#ff8f76'], [5.6, '#ffc64a']] as [number, string][]) { k.add(lathe([[0.3, 0], [0.42, 0.5], [0.46, 0.56], [0, 0.56]], 20), c, [x, 0, -3.5]); k.add(puff(0.62, 3, 0.35, x), '#14806a', [x, 1.15, -3.5], [0, 0, 0], 1, '#a4e37a'); k.add(puff(0.36, 3, 0.35, x + 3), '#1f9470', [x + 0.3, 1.75, -3.4], [0, 0, 0], 1, '#c3f08c') }
    for (const x of [-9, -7.8]) for (let i = 0; i < 3; i++) k.add(rbox(0.55, 0.55, 0.55, 0.08), ['#ff7f6b', '#ffd36b', '#8fd0ff'][i], [x + (i % 2) * 0.1, 0.28 + i * 0.56, -3], [0, i * 0.4, 0])
    for (const x of [-7.4, 7.6]) { k.add(rbox(1.7, 0.18, 0.9, 0.06), '#ffffff', [x, 0.9, -3.2]); for (const dx of [-0.65, 0.65]) k.add(new THREE.CylinderGeometry(0.07, 0.07, 0.85, 8), '#cfe9dc', [x + dx, 0.43, -3.2]); for (let i = 0; i < 5; i++) k.add(rbox(0.14, 0.52 - (i % 2) * 0.1, 0.4, 0.03), ['#ff9fc0', '#ffd36b', '#8fd0ff', '#b9a6ff', '#ff8f76'][i], [x - 0.5 + i * 0.17, 1.25 - (i % 2) * 0.05, -3.25]); k.add(new THREE.SphereGeometry(0.28, 20, 16), '#4aa8ff', [x + 0.55, 1.34, -3.2], [0, 0, 0], 1, '#bfe8ff') } // tables with books and a globe
    const room = new THREE.Mesh(k.geometry(), m); room.receiveShadow = true; s.add(room, this.goo)
    // the blackboard: one little task for each grade, no words, so it reads in any language
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 300; const g = cv.getContext('2d')!; g.fillStyle = '#0b4a5c'; g.fillRect(0, 0, 768, 300); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 4; for (const x of [256, 512]) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, 270); g.stroke() }
    g.fillStyle = '#ffd36b'; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(68 + i * 60, 110, 22, 0, 7); g.fill() } g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const F = "'Baloo Bhaijaan 2 Variable', system-ui, sans-serif"; g.font = `700 76px ${F}`; g.fillText('2 + 1', 128, 210); g.fillText('24', 400, 95); g.fillText('+13', 384, 185); g.fillRect(320, 232, 130, 7); g.fillText('3', 640, 92); g.fillRect(598, 142, 84, 8); g.fillText('4', 640, 210)
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4
    this.board = new THREE.Mesh(new THREE.PlaneGeometry(3.5, 1.37), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); const bf = new THREE.Mesh(new Kit().add(rbox(3.75, 1.62, 0.12, 0.06), '#ffc64a', [0, 0, -0.08]).add(rbox(3.2, 0.09, 0.24, 0.03), '#ffe08a', [0, -0.83, 0.06]).geometry(), m); this.board.add(bf); this.board.position.set(0, 3.3, -4.38); s.add(this.board)
    const fr = new Kit(); fr.add(arch(1.5, 2.7, 0.16), '#ffffff', [0, 0, -0.16]); fr.add(arch(1.24, 2.52, 0.04), '#ffe9a8', [0, 0, 0.01]); this.frame.add(new THREE.Mesh(fr.geometry(), m)); const leaf = new THREE.Mesh(new Kit().add(rbox(1.2, 2.2, 0.08, 0.06), '#2fa08a', [0.6, 1.12, 0], [0, 0, 0], 1, '#57c9a8').add(new THREE.SphereGeometry(0.08, 12, 8), '#ffd36b', [1.0, 1.05, 0.08]).add(new THREE.CircleGeometry(0.24, 24), '#d8f4ff', [0.6, 1.75, 0.055]).geometry(), m); this.door.position.set(-0.6, 0, 0.12); this.door.add(leaf); this.frame.add(this.door); s.add(this.frame)
    const book = new Kit(); for (const [x, z] of SEAT) { for (const d of [-1, 1]) book.add(rbox(0.22, 0.04, 0.28, 0.02), '#ffffff', [x + d * 0.115, 0.12, z + 0.56], [0, 0, d * 0.22]) } const bookGeo = book.geometry()
    const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.17 : 0.37; i ? star.lineTo(Math.cos(a) * r, Math.sin(a) * r) : star.moveTo(Math.cos(a) * r, Math.sin(a) * r) } const starGeo = new THREE.ExtrudeGeometry(star, { depth: 0.1, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 })
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.Group(), disc = new THREE.Mesh(new Kit().add(lathe([[0, 0], [1.26, 0], [1.28, 0.05], [1.2, 0.09], [0, 0.09]], 48), MAT[i], [0, 0, 0], [0, 0, 0], 1, '#fff4d8').add(new THREE.RingGeometry(0.72, 0.8, 40).rotateX(-Math.PI / 2), '#ffffff', [0, 0.096, 0]).geometry(), m); disc.receiveShadow = true
      const ring = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { p: { value: 1 }, a: { value: 1 }, c: { value: new THREE.Color('#fff') } }, vertexShader: VERT, fragmentShader: FRAG }), rm = new THREE.Mesh(new THREE.RingGeometry(1.34, 1.52, 64), ring); rm.rotation.x = -Math.PI / 2; rm.position.y = 0.03
      const nz = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.045, 8, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5f55', transparent: true, depthWrite: false })); nz.visible = false
      const bk = new THREE.Mesh(bookGeo, m); bk.visible = false; const st = new THREE.Mesh(starGeo, new THREE.MeshStandardMaterial({ color: '#ffc64a', emissive: '#c98a10', emissiveIntensity: 0.55, roughness: 0.35 })); st.visible = false; st.position.y = 1.9
      mat.add(disc, rm, nz, bk, st); s.add(mat); this.mats.push(mat); this.rings.push(ring); this.noise.push(nz); this.books.push(bk); this.stars.push(st)
      for (let j = 0; j < 3; j++) { const a = new Slime({ color: TINT[i], gain: 1.4 }); a.scale.setScalar(SIZE[i]); s.add(a); this.actors.push({ s: a, g: i, i: j, to: V(0, 0, 0), hop: (i * 3 + j) * 0.7 }) }
    }
    this.pool('#fff0a8', 0, 0.02, 0.6, 14, 9, true, 0.3); for (const x of [-6.4, -3.6, 6.9]) this.pool('#d8f4ff', x, 3.2, -4.1, 3.4, 4, false, 0.25)
    this.visitor = new Slime({ color: '#ffd36b', gain: 1.4 }); this.visitor.scale.setScalar(0.72); this.visitor.visible = false; s.add(this.visitor); this.rumi = new Slime({ color }, true); this.rumi.scale.setScalar(0.62); this.rumi.position.copy(this.rumiAt); s.add(this.rumi)
  }

  // ---- screen
  resize(w: number, h: number) {
    this.size = { w, h }; const Z = ui.zoom(), wide = w / h > 1.2, low = h < 560
    const P = wide ? [[-3.5, 0.2], [0, -0.7], [3.5, 0.2]] : [[-1.62, 2.1], [0, -2.1], [1.62, 2.1]]
    P.forEach(([x, z], i) => { this.spots[i].set(x, 0, z); this.mats[i].position.set(x, 0, z) }); this.doorAt.set(wide ? 3.15 : 2.1, 0, -4.35); this.frame.position.copy(this.doorAt); this.board.position.set(wide ? -0.2 : -0.6, wide ? 3.3 : 1.75, -4.38); this.board.scale.setScalar(wide ? 1 : 0.85)
    const pts = wide ? [[-5, 0, 1.2], [5, 0, 1.2], [-4.9, 0, -1.2], [4.9, 0, -1.2], [-4.4, 1.5, 0], [4.4, 1.5, 0], [0, 2.0, -0.9], ...(low ? [] : [[0, 3.9, -4.4]])] : [[-3.05, 0, 2.1], [3.05, 0, 2.1], [0, 0, 3.4], [-1.3, 1.6, -2.4], [1.3, 1.6, -2.4]]
    // labels hang under the mats; on a low screen they float above the pupils and the cards sit below
    this.fit(pts, { l: 6, r: w - 6, t: low ? 122 : (wide ? 176 : 170) * Z, b: h - (low ? 58 : (wide ? 180 : 156) * Z) }, V(0, wide ? 8 : 14, wide ? 13.5 : 12), w, h)
    this.shown = ['', '', '']
  }
  private mount() {
    const l = el('three-labels', GRADES.map((_, i) => `<button id="three-g${i}" class="three-g" type="button" dir="auto"></button>`).join('')); l.querySelectorAll('button').forEach((b, i) => (b.onclick = () => { if (this.phase === 'teach') { sound.tap(); this.sel === i ? this.close() : this.open(i) } else this.next() })); this.shown = ['', '', '']; this.clock = ''; this.paintUi()
  }
  private open(i: number) {
    const s = this.s!; if (s.away > 0) { this.flash = { text: T(STR.ui.away), t: 2 }; return } this.sel = i; this.at = i; this.rumi.kick(3)
    const t = el('three-tray', `<header><span dir="auto">${esc(T(STR.ui.pick, { g: T(GRADES[i]) }))}</span><button type="button" data-c="x">${esc(T(STR.ui.close))}</button></header>${CARDS.map((c) => `<button type="button" data-c="${c}" dir="auto"><span>${esc(T(STR.cards[c].name))}</span><small>${esc(T(STR.cards[c].note))}</small></button>`).join('')}`); t.setAttribute('role', 'group'); t.setAttribute('aria-label', T(STR.ui.pick, { g: T(GRADES[i]) })); t.dir = isUr ? 'rtl' : 'ltr'
    t.querySelectorAll<HTMLButtonElement>('[data-c]').forEach((b) => (b.onclick = () => (b.dataset.c === 'x' ? this.close() : this.choose(b.dataset.c as Card))))
  }
  private close() { this.sel = -1; gone('three-tray'); this.at = this.s?.rumi ?? -1 }
  private choose(c: Card) {
    const s = this.s!, i = this.sel; if (i < 0 || !give(s, i, c)) return this.close()
    this.running = true; this.at = i; this.sel = -1; gone('three-tray'); buzz(10); sound.good(); this.rumi.kick(6); this.rumi.talk(0.7); this.goo.burst(this.spots[i].clone().setY(1.4), MAT[i], 14, 2.6, 0.07)
  }
  private hint(): string {
    const s = this.s; if (!s || this.phase !== 'teach') return ''
    if (this.flash.t > 0) return this.flash.text
    if (s.away > 0) return T(STR.ui.away)
    const r = s.round
    if (!this.running) return T(STR.ui.first)
    if (!r.hint || this.sel >= 0) return ''
    const idle = s.groups.findIndex((g) => g.card === null); if (idle >= 0) return T(r.early?.g === idle && s.t < r.early.at + 5 && s.t >= r.early.at ? STR.hints.early : STR.hints.idle, { g: T(GRADES[idle]) })
    if (r.visit !== undefined && s.t > r.visit - 9 && s.t < r.visit) return T(STR.hints.visit)
    const stuck = s.groups.findIndex((g) => g.card !== 'watch' && g.cap < 1 && g.learn >= g.cap - 0.002); if (stuck >= 0) return T(s.groups[stuck].fresh ? STR.hints.fresh : STR.hints.stuck, { g: T(GRADES[stuck]) })
    const fresh = s.groups.findIndex((g) => g.fresh && g.cap < 0.5); if (fresh >= 0 && s.rumi !== fresh) return T(STR.hints.fresh, { g: T(GRADES[fresh]) })
    if (s.t < 9 && r === SETS[0][0]) return T(STR.hints.start)
    if (s.rumi >= 0 && s.t < 30 && r === SETS[0][0]) return T(STR.hints.leave)
    return s.t < 20 ? T(STR.hints.busy) : ''
  }
  private paintUi() {
    const s = this.s; if (!s) return; const Z = ui.zoom(), low = this.size.h < 560, coach = document.querySelector('#coach:not(.off)'), floor = coach ? coach.getBoundingClientRect().top + 2 : this.size.h - 8 // labels never hide under a tip
    s.groups.forEach((g, i) => {
      const b = document.getElementById(`three-g${i}`); if (!b) return
      const p = this.spots[i], [x, y] = low ? this.px(p.x, 1.55, p.z - 0.4) : this.px(p.x, 0, p.z + 1.4)
      const hh = b.offsetHeight * Z, top = Math.max(low ? 66 : 150 * Z, Math.min(floor - hh - 6, low ? y - hh : y)); const wd = (b.offsetWidth * Z) / 2
      b.style.left = Math.round(Math.max(wd + 4, Math.min(this.size.w - wd - 4, x)) / Z) + 'px'; b.style.top = Math.round(top / Z) + 'px'
      const task = g.card === null ? T(STR.doing.none) : g.card === 'ready' ? T(STR.doing.ready) : g.card === 'after' ? T(STR.doing.after) : T(STR.cards[g.card].name)
      const left = g.card && g.card !== 'watch' ? Math.ceil(g.left) : 0, pc = Math.round(g.learn * 100), cap = Math.round(g.cap * 100), w = waited(g)
      const stuck = !g.done && g.cap < 1 && g.learn >= g.cap - 0.002 && g.card !== 'watch' && g.card !== null
      const line = g.done && g.card !== null ? T(STR.ui.reached) : stuck ? T(STR.ui.stuck) : left && left <= 5 && g.card !== 'ready' ? T(STR.ui.ending, { n: left }) : task
      const key = `${line}|${pc}|${cap}|${w}|${this.sel === i}|${g.card}|${g.done}`; if (key === this.shown[i]) return; this.shown[i] = key
      b.innerHTML = `<b><span>${esc(T(GRADES[i]))}</span>${g.done ? ' ★' : ''}</b><span>${esc(line)}</span><i><u style="width:${pc}%"></u><s style="width:${100 - cap}%"></s></i><small>${w > 0 ? esc(T(g.idle > MAX_IDLE ? STR.ui.long : STR.ui.waited, { n: w })) : ''}</small>`
      b.className = `three-g ${g.card === null ? 'idle' : g.card === 'watch' ? 'watch' : g.done ? 'done' : ''}`; b.setAttribute('aria-expanded', String(this.sel === i)); b.setAttribute('aria-label', T(STR.ui.aria, { g: T(GRADES[i]), task, p: pc, n: w }))
      Object.assign(b.dataset, { card: g.card ?? 'none', left: g.card === 'watch' ? '99' : String(g.card ? g.left.toFixed(1) : 0), learn: g.learn.toFixed(3), cap: g.cap.toFixed(3), idle: g.idle.toFixed(1) })
    })
    const c = document.getElementById('three-time')
    if (c) { const sec = String(Math.ceil(LESSON - s.t)); if (sec !== this.clock) { this.clock = sec; c.innerHTML = `<span>${esc(T(STR.ui.time, { s: sec }))}</span><i><u style="width:${(s.t / LESSON) * 100}%"></u></i>`; Object.assign(c.dataset, { t: s.t.toFixed(1), away: String(s.away > 0), visit: String(s.round.visit ?? -1) }) }
      const a = document.getElementById('ask'); if (a) { const r = a.getBoundingClientRect(); if (low) { c.style.left = (r.right + 8) / Z + 'px'; c.style.translate = '0 0'; c.style.top = '14px' } else { c.style.left = '50%'; c.style.translate = '-50% 0'; c.style.top = (a.offsetTop + a.offsetHeight + 8) + 'px' } } }
    const h = this.hint(); if (h !== this.hintText || (h && !document.getElementById('three-hint'))) { this.hintText = h; if (h) { const e = el('three-hint', esc(h)); e.dir = 'auto'; e.setAttribute('role', 'status') } else gone('three-hint') }
  }

  // ---- the lesson
  private setup(r: Round) {
    this.s = start(r); this.running = false; this.sel = -1; this.at = -1; this.copied = [0, 0, 0]; this.knocked = 0; this.said = ''; this.visitor.visible = false
    this.actors.forEach((a) => { a.s.faceName = 'happy' }); this.stars.forEach((x) => (x.visible = false)); this.rumi.faceName = 'happy'; this.mount(); el('three-time'); this.clock = ''
  }
  async session(set: number): Promise<Session> {
    const rounds = SETS[set % SETS.length], lit = [false, false, false, false], rows: { t: string; d: string; on: boolean }[] = []
    addEventListener('keydown', this.key)
    try {
      for (let q = 0; q < 4; q++) {
        const r = rounds[q]; ui.dots(q, lit, T(STR.lessons)); this.setup(r); ui.ask(T(r.title)); sound.morph(); this.phase = 'watch'
        if (q === 0) { await this.tip(T(STR.lessonsText.intro1)); await this.tip(T(STR.lessonsText.intro2)); await this.tip(T(STR.lessonsText.cards)) } else if (q === 3) await this.tip(T(STR.lessonsText.intro4))
        await this.tip(T(r.before))
        this.phase = 'teach'; await this.ask(new Promise<void>((res) => (this.done = res)))
        this.phase = 'watch'; this.running = false; this.close(); gone('three-hint', 'say'); this.hintText = ''
        const s = this.s!, on = lantern(s), w = why(s, this.copied.map((c) => c > s.t * 0.4)), text = T(w.text, { g: w.g < 0 ? '' : T(GRADES[w.g]), n: w.n })
        lit[q] = on; rows.push({ t: rl(T(r.title)), d: rl(on ? T(STR.rows.ok) : text), on }); ui.dots(q, lit, T(STR.lessons))
        this.actors.forEach((a) => { const g = s.groups[a.g]; a.s.faceName = g.done && g.idle <= MAX_IDLE ? 'joy' : g.idle > MAX_IDLE ? 'sleepy' : 'unsure'; if (on) a.s.kick(7) })
        if (on) { sound.win(); buzz(30); this.rumi.faceName = 'joy'; this.rumi.kick(7); this.spots.forEach((p, i) => this.goo.burst(p.clone().setY(1.6), MAT[i], 26, 4.2, 0.09, 7)) } else { sound.close(); this.rumi.faceName = 'unsure' }
        await this.beat(1.4); await this.tip(text); gone('three-time')
      }
    } finally { removeEventListener('keydown', this.key); gone('three-labels', 'three-tray', 'three-hint', 'three-time', 'say'); this.s = null; this.sel = -1; this.phase = 'watch' }
    const n = lit.filter(Boolean).length, R = STR.report
    return { lanterns: n, show: (isNew, has) => ui.report({ title: rl(n === 4 ? T(R.t4) : n ? T(R.tn, { n }) : T(R.t0)), sub: rl(T(isNew ? R.subNew : has ? R.subHas : R.sub0)), rows, line: rl(T(R.line)), tryIt: rl(T(R.tryIt)), again: T(R.again) }) }
  }
  private events() {
    const s = this.s!
    for (const e of s.log.splice(0)) {
      if (e.k === 'idle' || e.k === 'early') { sound.flat(); this.actors.forEach((a) => { if (a.g === e.g) a.s.kick(e.k === 'early' ? 8 : -6) }); if (e.k === 'early') this.goo.burst(this.spots[e.g].clone().setY(1.4), '#ffffff', 16, 3, 0.07) }
      if (e.k === 'done') { sound.good(); buzz(14); this.stars[e.g].visible = true; this.goo.burst(this.spots[e.g].clone().setY(1.9), '#ffc64a', 30, 3.6, 0.08, 7); this.actors.forEach((a) => { if (a.g === e.g) a.s.kick(8) }) }
      if (e.k === 'stuck') { sound.tap(); this.actors.forEach((a) => { if (a.g === e.g) a.s.kick(-4) }) }
      if (e.k === 'visit') { this.close(); this.visitor.visible = true; sound.morph(); this.said = '' }
      if (e.k === 'back') { this.visitor.visible = false; this.at = -1 }
      if (e.k === 'end') sound.note(880, 0, 0.14, 1.2)
    }
    const v = s.round.visit; if (v !== undefined && s.t > v - 6 && s.t < v && this.knocked < 3 && s.t > v - 6 + this.knocked * 1.6) { this.knocked++; sound.note(150, 0, 0.2, 0.12, 'square'); sound.note(150, 0.18, 0.2, 0.12, 'square') }
  }

  /** the visitor's words hang at the door, but never over the title, the clock or the buttons */
  private sayAtDoor() {
    const [x, y] = this.px(this.doorAt.x, 2.4, this.doorAt.z), top = Math.max(...['ask', 'three-time'].map((id) => document.getElementById(id)?.getBoundingClientRect().bottom ?? 0))
    ui.sayAt(x, Math.max(y, top + (document.getElementById('say')?.getBoundingClientRect().height ?? 0) + 2))
  }

  // ---- the room
  update(dt: number) {
    this.run(dt); const t = time.value; this.aim(dt, t); const s = this.s; this.flash.t -= dt
    if (s && this.running && this.phase === 'teach') {
      const k = this.sel >= 0 ? 0.4 : 1; s.groups.forEach((g, i) => { if (g.card === 'copy') this.copied[i] += dt * k }); step(s, dt * k); this.events() // time slows while the cards are open
      if (over(s)) { this.paintUi(); this.running = false; const d = this.done; this.done = null; d?.() }
    }
    const away = !!s && s.away > 0, knocking = !!s && s.round.visit !== undefined && s.t > s.round.visit - 6 && s.t < s.round.visit
    // Rumi goes where the teacher is needed
    if (away) this.rumiAt.set(this.doorAt.x - 0.9, 0, this.doorAt.z + 1.3); else if (this.at >= 0) this.rumiAt.copy(this.spots[this.at]).add(V(this.at === 0 ? 1.05 : -1.05, 0, this.size.w / this.size.h > 1.2 ? 1.1 : 0.7)); else this.rumiAt.set(0, 0, this.size.w / this.size.h > 1.2 ? 2.0 : 0.45)
    const r = this.rumi, dx = this.rumiAt.x - r.position.x, dz = this.rumiAt.z - r.position.z, far = Math.hypot(dx, dz), m = Math.min(1, dt * 5.5)
    r.position.x += dx * m; r.position.z += dz * m; r.position.y = Math.min(0.7, far * 0.3) * Math.abs(Math.sin(t * 9)); r.leanTo.x = Math.max(-0.22, Math.min(0.22, dx * 0.12))
    const watching = s && s.rumi >= 0 && s.away <= 0 ? s.rumi : -1
    r.rotation.y = watching === 0 ? -0.6 : watching > 0 ? 0.6 : Math.sin(t * 0.6) * 0.2; if (watching >= 0 && this.running && Math.sin(t * 2.2) > 0.6) r.talk(0.2); r.update(dt)
    this.door.rotation.y += ((away ? -1.9 : 0) - this.door.rotation.y) * Math.min(1, dt * 6); this.frame.position.x = this.doorAt.x + (knocking && Math.sin(t * 40) > 0.4 && Math.sin(t * 4) > 0 ? 0.04 : 0)
    if (this.visitor.visible) { const v = this.visitor; v.position.set(this.doorAt.x + 0.25, Math.abs(Math.sin(t * 3)) * 0.08, this.doorAt.z + 0.75); v.rotation.y = -0.5; if (Math.sin(t * 1.7) > 0) v.talk(0.1); v.update(dt) }
    const say = knocking ? STR.ui.knock : ''; if (say !== this.said) { this.said = say; say ? ui.say(T(STR.ui.teacher), T(say)) : ui.say(null) } if (say) this.sayAtDoor()
    this.mats.forEach((mat, i) => {
      const g = s?.groups[i], card = g?.card ?? null, u = this.rings[i].uniforms
      u.p.value = !g ? 1 : card === null ? 1 : card === 'watch' ? 1 : Math.max(0, g.left / (g.total || 1))
      ;(u.c.value as THREE.Color).set(card === null && g ? '#ff4d3d' : card === 'watch' ? '#ffb300' : card === 'copy' ? '#7d93b8' : '#0f8f5a'); u.a.value = card === null && g ? 0.65 + 0.35 * Math.sin(t * 8) : 1
      this.books[i].visible = card === 'alone' || card === 'copy'; const nz = this.noise[i]; nz.visible = !!g && card === null && this.running; if (nz.visible) { const k = (t * 1.3 + i * 0.3) % 1; nz.position.y = 0.4 + k * 0.5; nz.scale.setScalar(0.7 + k * 0.75); (nz.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.8 }
      const st = this.stars[i]; if (st.visible) { st.rotation.y = t * 1.6; st.position.y = 1.85 + Math.sin(t * 2 + i) * 0.08 }
    })
    for (const a of this.actors) {
      const g = s?.groups[a.g], card = g?.card ?? null, [sx, sz] = SEAT[a.i], p = this.spots[a.g], b = a.s, ph = t * 2 + a.hop
      a.to.set(p.x + sx, 0.08, p.z + sz); let ry = -sx * 0.25, y = Math.abs(Math.sin(ph * 0.6)) * 0.02, lean = 0, face: Slime['faceName'] = 'happy'
      if (g && card === 'help' && g.partner >= 0 && a.g > g.partner && a.i < 2) { const q = this.spots[g.partner]; a.to.set(q.x + (a.i ? 0.95 : -0.95), 0.08, q.z + 0.75); ry = a.i ? -0.8 : 0.8; face = 'content'; if (Math.sin(ph * 1.7) > 0.4) b.talk(0.15) }
      else if (card === 'help') { ry = -sx * 0.5; face = 'curious' }
      else if (card === 'watch') { ry = (a.g === 0 ? 0.55 : -0.55) - sx * 0.15; face = (ph % 7) < 2 ? 'wow' : 'eager'; y = Math.max(0, Math.sin(ph * 2.2)) * 0.09 }
      else if (card === 'pairs') { ry = a.i === 0 ? 0.75 : a.i === 1 ? -0.75 : 0.1; lean = a.i === 0 ? 0.12 : a.i === 1 ? -0.12 : 0; face = 'content'; if (Math.sin(ph * 1.5 + a.i * 2) > 0.6) b.talk(0.15) }
      else if (card === 'alone') { face = 'think'; b.leanTo.y = 0.12; y = 0 }
      else if (card === 'copy') { face = (ph % 9) < 4 ? 'sleepy' : 'flat'; ry = -sx * 0.9; y = 0 }
      else if (card === null && g) { y = Math.abs(Math.sin(ph * 3.2)) * 0.42; ry = Math.sin(ph * 2.3) * 0.9; lean = Math.sin(ph * 3) * 0.2; face = a.i === 1 ? 'eager' : 'wow'; if (a.i !== 1 && Math.sin(ph * 2) > 0.5) b.talk(0.1) }
      if (this.phase === 'teach' || !g || (card !== 'ready' && !g.done)) { b.faceName = face }
      if (card !== 'alone') b.leanTo.y = 0
      const ax = a.to.x - b.position.x, az = a.to.z - b.position.z, walk = Math.hypot(ax, az), mm = Math.min(1, dt * 4)
      b.position.x += ax * mm; b.position.z += az * mm; b.position.y = 0.08 + y + (walk > 0.25 ? Math.abs(Math.sin(t * 11)) * 0.18 : 0); b.leanTo.x = lean; b.rotation.y += (ry - b.rotation.y) * mm; b.update(dt)
    }
    this.goo.tick(dt); this.paintUi()
  }
}
