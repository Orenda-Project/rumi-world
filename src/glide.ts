// Read to Glide: a winged Rumi over the clouds, and a river of words to read in phrases.
import * as THREE from 'three'
import { buzz, sound } from './audio.ts'
import { Kit, puff } from './build.ts'
import { SETS, S, TONES, TONE_HINT, TONE_WHY, breathed, judge, missed, orderWhy, parse, type Ask, type Pace, type Set_, type Text, type Tone } from './glide-rules.ts'
import { T, isUr, lang } from './i18n.ts'
import { paint } from './paint.ts'
import { Room, type Session } from './room.ts'
import { Slime, time } from './slime.ts'
import { el, esc, gone, ui } from './ui.ts'
import './glide.css'

const ICON: Record<Tone, string> = { up: '<path d="M4 20q20 2 36-14M30 5h11v11"/>', strong: '<path d="M4 20l10-12 8 10 8-14 10 16"/>', down: '<path d="M4 7q20-2 36 13M30 21h11v-11"/>' }
/** seconds for one word, and the extra rest at a phrase end */
const PACE: Record<Pace, [number, number]> = { words: [1.1, 0], talk: [0.42, 0.45], race: [0.13, 0] }
interface Flow { t: Text; els: HTMLElement[]; at: number[]; gaps: number[]; marks: { e: HTMLElement; gap: number }[]; s: number; v: number; end: number; live: boolean; res?: () => void; rest: number; restAt: Set<number>; now: number; hold: number }

export class Glide extends Room {
  private flow?: Flow; private alt = 0.55; private sink = 0; private clouds: THREE.Group[] = []; private rings: THREE.Mesh[] = []; private pals: Slime[] = []; private ringT = 9; private used = new Set<number>(); private bad = 0; private flap = 0; private tilt = 0; private size = { w: 1, h: 1 }; private key?: (e: KeyboardEvent) => void; private riverY = 0; private loop = 9; private v = new THREE.Vector3()
  constructor(env: THREE.Texture, color: string, hi: boolean) {
    super(); ui.form = 'wings'; const s = this.scene; s.environment = env; s.environmentIntensity = 0.5; s.background = new THREE.Color('#1d9fb0'); this.lights(hi, '#d8fbff', '#2f9aa0', '#fff0cc')
    const m = paint({ grain: 0.03, rim: 0.3 }), k = new Kit()
    k.add(new THREE.PlaneGeometry(100, 26), '#0f4f78', [0, -8, -18], [0, 0, 0], 1, '#35b5c4'); k.add(new THREE.PlaneGeometry(100, 26), '#35b5c4', [0, 18, -18], [0, 0, 0], 1, '#0e5f8a')
    k.add(new THREE.SphereGeometry(1.5, 32, 24), '#ffd27a', [4.2, 9.4, -15], [0, 0, 0], 1, '#fff6d0')
    ;['#ff8f9e', '#ffc65c', '#ffe97a', '#8ee89a', '#6cc8ff', '#b7a2ff'].forEach((c, i) => k.add(new THREE.TorusGeometry(7.4 - i * 0.34, 0.17, 8, 80, Math.PI), c, [-0.6, -0.6, -12 - i * 0.02]))
    for (const [x, y, z, r] of [[-5.6, 6.6, -9, 1.1], [5.8, 1.6, -8, 1.3], [-6.4, -1.4, -7, 1.4], [2.8, 11.4, -13, 1.2]]) { k.add(puff(r * 0.65, 3, 0.25, x, 0.4), '#8ee6a8', [x, y, z]); k.add(new THREE.ConeGeometry(r * 0.62, r * 1.2, 9).rotateX(Math.PI), '#2d7f96', [x, y - r * 0.68, z]); k.add(puff(r * 0.24, 2, 0.3, y), '#ff9fc0', [x - r * 0.2, y + r * 0.45, z]) }
    for (const [x, y, z, c] of [[-2.9, 8.2, -8, '#ff8f76'], [3.3, 7.0, -9, '#b9a6ff'], [-4.4, 3.6, -10, '#ffd36b']] as [number, number, number, string][]) { k.add(new THREE.SphereGeometry(0.52, 20, 16), c, [x, y, z], [0, 0, 0], [1, 1.2, 1]); k.add(new THREE.CylinderGeometry(0.012, 0.012, 1.1, 4), '#eafcff', [x, y - 1.15, z]) }
    for (const [x, y, z, r] of [[-2.6, -3.2, -5, 1.0], [2.9, -4.6, -6, 1.2], [0.3, -6.4, -7, 1.1]]) { k.add(puff(r * 0.7, 3, 0.25, x + y, 0.4), '#5fd6a0', [x, y, z]); k.add(new THREE.ConeGeometry(r * 0.66, r * 1.3, 9).rotateX(Math.PI), '#1f6a8c', [x, y - r * 0.72, z]); k.add(new THREE.ConeGeometry(r * 0.14, r * 0.7, 6), '#ffe08a', [x + 0.15, y + r * 0.45, z]) }
    s.add(new THREE.Mesh(k.geometry(), m))
    // two belts of cloud that drift past, each drawn twice so it never ends
    for (const [z, y0, size, col, n] of [[-7, 0.1, 0.95, '#8fd6de', 8], [-3.6, -2.3, 0.75, '#d6f6f8', 7]] as [number, number, number, string, number][]) {
      const c = new Kit(); for (let i = 0; i < n; i++) { const x = (i / n) * 18 - 9, y = y0 + ((i * 2.7) % 1.6); for (const [dx, dy, r] of [[-0.7, 0, 0.6], [0, 0.22, 0.85], [0.75, -0.02, 0.62]]) c.add(puff(r * size, 2, 0.12, i + dx, 0.62), col, [x + dx * size, y + dy * size, (i % 3) * 0.3]) }
      const geo = c.geometry(), g = new THREE.Group(); for (const off of [0, 18]) { const mesh = new THREE.Mesh(geo, m); mesh.position.x = off; g.add(mesh) } g.position.z = z; g.userData.speed = z < -5 ? 0.18 : 0.42; s.add(g); this.clouds.push(g)
    }
    const nest = new Kit(); for (const [x, y, r] of [[-1.9, -0.05, 0.6], [-1.15, -0.2, 0.75], [-0.35, -0.08, 0.55], [1.35, -0.1, 0.6], [2.05, -0.2, 0.72], [0.4, -0.35, 0.6]]) nest.add(puff(r, 3, 0.14, x * 3, 0.6), '#ffffff', [x, y, 0.3])
    const nm = new THREE.Mesh(nest.geometry(), m); nm.receiveShadow = true; s.add(nm)
    for (const [c, x] of [['#ff9fc0', -1.55], ['#ffd36b', -0.65], ['#9fe070', 1.75]] as [string, number][]) { const a = new Slime({ color: c, gain: 1.35 }); a.scale.setScalar(0.42); a.position.set(x, 0.2, 0.55); a.rotation.y = x < 0 ? 0.3 : -0.35; a.faceName = 'happy'; s.add(a); this.pals.push(a) }
    this.rumi = new Slime({ color }, true); this.rumi.scale.setScalar(0.8); this.rumi.position.set(0, 3.4, 0); this.rumi.morph('wings', 0.01); s.add(this.rumi, this.goo)
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.045, 8, 48), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })); r.rotation.x = Math.PI / 2.3; r.visible = false; s.add(r); this.rings.push(r) }
    this.pool('#fff1c0', 0, 3.4, -1.2, 5.5, 5.5, false, 0.4); this.pool('#d9fff6', 0, 0.4, -0.6, 7, 3, false, 0.35)
  }
  resize(w: number, h: number) {
    this.size = { w, h }; const Z = ui.zoom(), low = h < 560
    this.fit([[-2.4, low ? 0 : -0.4, 0.4], [2.4, low ? 0 : -0.4, 0.4], [-2, low ? 5 : 5.5, 0], [2, low ? 5 : 5.5, 0]], { l: 2, r: w - 2, t: (low ? 62 : 158) * Z, b: h - (low ? 88 : 150) * Z }, new THREE.Vector3(0, 3.2, 17), w, h); this.riverY = 0
  }

  // ---- the river of words
  private river(line: string): Flow {
    const t = parse(line), d = el('glide-river', t.words.map((w) => `<span dir="${isUr ? 'rtl' : 'ltr'}">${esc(w)}</span>`).join('')), els = [...d.querySelectorAll('span')], space = parseFloat(getComputedStyle(els[0]).fontSize) * 0.5
    this.riverY = -1e9; d.style.direction = 'ltr'; d.setAttribute('role', 'text'); d.setAttribute('aria-label', t.words.join(' '))
    const at: number[] = [], gaps: number[] = []; let o = 0; els.forEach((e, i) => { const w = e.offsetWidth; at.push(o + w / 2); o += w; gaps.push(o + space / 2); o += space })
    return (this.flow = { t, els, at, gaps, marks: [], s: -Math.min(this.size.w * 0.22, 130), v: 0, end: at[at.length - 1], live: false, rest: 0, restAt: new Set(), now: -1, hold: 0 })
  }
  private place() {
    const f = this.flow; if (!f) return; const d = f.els[0]?.parentElement; if (!d?.isConnected) return; const Z = ui.zoom(), mid = d.clientWidth / 2, dir = isUr ? -1 : 1, y = this.px(0, this.size.h < 560 ? 1.65 : 1.35, 0)[1] / Z
    if (Math.abs(y - this.riverY) > 0.5) { this.riverY = y; d.style.top = `${y}px` }
    let now = 0; while (now < f.at.length - 1 && f.s > f.gaps[now]) now++
    if (now !== f.now) { f.els[f.now]?.classList.remove('now'); f.els[now].classList.add('now'); f.now = now }
    f.els.forEach((e, i) => (e.style.transform = `translateX(${mid + dir * (f.at[i] - f.s) - e.offsetWidth / 2}px)`)); for (const m of f.marks) m.e.style.transform = `translateX(${mid + dir * (f.gaps[m.gap] - f.s)}px)`
  }
  private mark(gap: number, cls: string) { const f = this.flow!, e = document.createElement('i'); e.className = cls; f.els[0].parentElement!.append(e); f.marks.push({ e, gap }) }
  /** let the words run until the last one has passed the mark (or has reached it) */
  private glide(speed: number, to: number, rest = 0, rests: number[] = []) { const f = this.flow!; f.v = speed; f.end = to; f.rest = rest; f.restAt = new Set(rests); f.live = true; return this.ask(new Promise<void>((res) => (f.res = res))) }
  private speed(wordSec: number) { const f = this.flow!; return (f.at[f.at.length - 1] - f.at[0]) / Math.max(1, f.at.length - 1) / wordSec }
  /** where the reading mark is, counted in gaps */
  private where() { const f = this.flow!, g = f.gaps; let i = 0; while (i < g.length && f.s > g[i]) i++; const a = i ? g[i - 1] : g[0] - (g[1] - g[0] || 80), b = i < g.length ? g[i] : a + 80; return i - 1 + (f.s - a) / (b - a) }

  private breathe() {
    const f = this.flow; if (this.phase !== 'read' || !f) return
    const j = judge(f.t, this.where(), this.used); if (j.kind === 'again') return
    if (j.kind === 'good') { this.used.add(j.gap); this.mark(j.gap, 'good'); this.alt = Math.min(1, this.alt + 0.24); this.ringT = 0; sound.hand(this.used.size); this.rumi.kick(5); this.rumi.faceName = 'joy'; this.goo.burst(this.v.copy(this.rumi.position), '#d6fff2', 14, 2.4, 0.07, -1); this.pals.forEach((a) => a.kick(3)) }
    else { this.bad++; this.mark(j.gap, 'bad'); this.alt = Math.max(0, this.alt - 0.22); sound.close(); this.rumi.kick(-5); this.rumi.faceName = 'unsure'; this.pals.forEach((a) => (a.faceName = 'unsure')) }
    buzz(j.kind === 'good' ? 10 : 35)
  }
  down() { if (this.phase === 'read') this.breathe(); else this.next() }
  keydown(e: KeyboardEvent) { if (this.phase === 'read' && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); if (!e.repeat) this.breathe() } else super.keydown(e) }

  // ---- buttons
  private dock(hint: string, buttons: { k: string; label: string; icon?: Tone; big?: boolean; off?: boolean }[], four = false): Promise<string> {
    return new Promise((res) => {
      const d = el('glide-dock', `${hint ? `<p dir="auto">${esc(hint)}</p>` : ''}<div class="glide-row${four ? ' four' : ''}">${buttons.map((b, i) => `<button type="button" data-k="${b.k}" class="${b.big ? 'big' : ''}" ${b.off ? 'disabled' : ''} style="animation-delay:${i * 0.05}s">${b.icon ? `<svg viewBox="0 0 44 26" aria-hidden="true">${ICON[b.icon]}</svg>` : ''}<span dir="auto">${esc(b.label)}</span></button>`).join('')}</div>`)
      this.unkey(); const done = (k: string) => { this.unkey(); gone('glide-dock'); buzz(10); sound.tap(); res(k) }
      this.key = (e) => { const b = buttons[+e.key - 1]; if (b && !b.off) done(b.k) }; addEventListener('keydown', this.key)
      d.querySelectorAll('button').forEach((b) => (b.onclick = () => done(b.dataset.k!)))
    })
  }
  /** the one big button used while reading: it acts on touch, not on release */
  private breathButton() {
    this.unkey(); const d = el('glide-dock', `<div class="glide-row"><button type="button" data-k="breathe" class="big"><span dir="auto">${esc(T(S.breathe))}</span></button></div>`), b = d.querySelector('button')!
    b.onpointerdown = (e) => { e.preventDefault(); this.breathe() }
    b.onkeydown = (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) this.breathe() } }
    b.onkeyup = (e) => e.preventDefault()
  }
  private unkey() { if (this.key) removeEventListener('keydown', this.key); this.key = undefined }
  private strip() { this.unkey(); this.flow = undefined; gone('glide-dock', 'glide-river', 'glide-slots'); document.body.classList.remove('glide-on', 'glide-ur') }
  leave() { super.leave(); this.strip() }
  private face(f: 'happy' | 'joy' | 'unsure' | 'flat' | 'curious' | 'wow') { this.pals.forEach((a) => { a.faceName = f; a.kick(f === 'joy' || f === 'wow' ? 5 : -2) }) }

  async session(set: number): Promise<Session> {
    document.body.classList.add(...(isUr ? ['glide-on', 'glide-ur'] : ['glide-on'])); const s = SETS[set % SETS.length], lit = [false, false, false, false], rows: { t: string; d: string; on: boolean }[] = []
    await document.fonts.load("700 27px 'Baloo Bhaijaan 2 Variable'", s.story[lang]).catch(() => {})
    const names = [S.n1, S.n2, S.n3, S.n4], rounds = [() => this.phrases(s), () => this.voices(s), () => this.paces(s), () => this.order(s)]
    for (let q = 0; q < 4; q++) {
      this.rumi.faceName = 'happy'; this.face('happy'); ui.dots(q, lit, T(S.rounds)); const r = await rounds[q](); lit[q] = r.on; rows.push({ t: T(names[q]), d: r.d, on: r.on }); ui.dots(q, lit, T(S.rounds))
      if (r.on) { sound.win(); buzz(30); this.loop = 0; this.rumi.faceName = 'joy'; this.face('joy'); this.goo.burst(this.v.copy(this.rumi.position), '#ffd36b', 40, 4.4, 0.09, 7) }
      await this.beat(1.2); this.flow = undefined; gone('glide-dock', 'glide-river', 'glide-slots'); this.phase = 'watch'
    }
    const n = lit.filter(Boolean).length; ui.ask(null)
    return { lanterns: n, show: (isNew, has) => ui.report({ title: n === 4 ? T(S.win4) : n ? T(S.winN, { n }) : T(S.win0), sub: T(isNew ? S.newShape : has ? S.had : S.need), rows, line: T(S.line), tryIt: T(S.tryIt), again: T(S.again) }).then((r) => { if (r === 'out') this.strip(); return r }) }
  }

  private async phrases(s: Set_): Promise<{ on: boolean; d: string }> {
    ui.ask(T(S.r1)); this.used = new Set(); this.bad = 0; this.alt = 0.5
    await this.tip(T(S.how)); await this.tip(T(S.how2))
    const f = this.river(s.story[lang]); await this.ask(this.dock('', [{ k: 'go', label: T(S.go), big: true }]))
    this.breathButton(); this.phase = 'read'; this.sink = 0.028
    await this.glide(this.speed(0.95), f.gaps[f.gaps.length - 1])
    this.phase = 'watch'; this.sink = 0; gone('glide-dock')
    const miss = missed(f.t, this.used); for (const g of miss) this.mark(g, 'miss')
    const on = breathed(this.bad, miss.length); this.rumi.faceName = on ? 'joy' : 'unsure'; if (!on) this.face('unsure')
    await this.beat(0.5); await this.tip(T(on ? S.good : this.bad > 1 ? S.cut : S.nobreath)); this.alt = 0.55
    return { on, d: T(on ? S.d1ok : this.bad > 1 ? S.d1bad : S.d1miss) }
  }
  private async voices(s: Set_): Promise<{ on: boolean; d: string }> {
    let right = 0
    for (let i = 0; i < s.voices.length; i++) {
      const v = s.voices[i]; ui.ask(T(S.r2)); this.phase = 'watch'; this.rumi.faceName = 'curious'
      const f = this.river(v.text[lang]); await this.glide(this.speed(0.5), f.at[f.at.length - 1])
      for (let first = true; ; first = false) {
        this.phase = 'pick'; const k = (await this.ask(this.dock(i === 0 && first ? T(TONE_HINT) : '', TONES.map(([k, l]) => ({ k, label: T(l), icon: k }))))) as Tone; this.phase = 'watch'
        this.say(k); this.tilt = k === 'up' ? 1 : k === 'down' ? -1 : 0; this.alt = k === 'up' ? 1 : k === 'down' ? 0.15 : 0.75; if (k === 'strong') { this.loop = 0; this.rumi.kick(8) }
        const ok = k === v.tone; this.face(ok ? (k === 'strong' ? 'wow' : k === 'up' ? 'curious' : 'happy') : 'unsure'); await this.beat(1.1); this.tilt = 0
        if (ok) { if (first) right++; sound.good(); this.rumi.faceName = 'joy'; await this.tip(T(TONE_WHY[v.tone])); break }
        this.rumi.faceName = 'unsure'; await this.tip(T(TONE_WHY[v.tone]))
      }
      this.alt = 0.55; gone('glide-river'); this.flow = undefined; this.face('happy')
    }
    return { on: right === 3, d: right === 3 ? T(S.d2ok) : T(S.d2bad, { n: right }) }
  }
  /** the voice as notes: rising, loud, or falling */
  private say(k: Tone) { (k === 'up' ? [392, 392, 523, 659] : k === 'down' ? [440, 392, 349, 262] : [523, 784, 659, 880]).forEach((f, i) => sound.note(f, i * 0.14, k === 'strong' ? 0.18 : 0.1, 0.3, 'triangle')) }
  private async paces(s: Set_): Promise<{ on: boolean; d: string }> {
    let firsts = 0
    for (const a of [s.pace, s.coach] as Ask[]) {
      ui.ask(T(a.q)); this.river(s.line[lang]); let order = [...a.options]
      for (let first = true; ; first = false) {
        this.phase = 'pick'; const k = await this.ask(this.dock('', order.map((o) => ({ k: o.k, label: T(o.label) })))); this.phase = 'watch'
        const o = a.options.find((o) => o.k === k)!, f = this.river(s.line[lang]), [sec, rest] = PACE[o.pace!]
        this.rumi.faceName = o.ok ? 'happy' : 'unsure'; this.sink = o.pace === 'words' ? 0.09 : 0; if (o.pace === 'race') this.alt = 0.95; this.face('curious'); this.tilt = o.pace === 'race' ? 1.4 : 0
        await this.glide(this.speed(sec), f.at[f.at.length - 1], rest, f.t.good)
        this.sink = 0; this.tilt = 0; this.face(o.ok ? 'joy' : o.pace === 'race' ? 'unsure' : 'flat'); this.rumi.faceName = o.ok ? 'joy' : 'unsure'; o.ok ? sound.good() : sound.flat()
        await this.tip(T(o.why)); this.alt = 0.55; this.face('happy')
        if (o.ok) { if (first) firsts++; break }
        order = order.filter((x) => x.k !== k)
      }
      gone('glide-river'); this.flow = undefined
    }
    return { on: firsts === 2, d: T(firsts === 2 ? S.d3ok : S.d3bad) }
  }
  private async order(s: Set_): Promise<{ on: boolean; d: string }> {
    ui.ask(T(s.order.q)); await this.tip(T(S.last))
    const cards = [1, 3, 0, 2].map((i) => s.order.cards[i]), put: string[] = []; let clean = true
    const slots = () => { const d = el('glide-slots', [0, 1, 2].map((i) => { const c = s.order.cards.find((c) => c.k === put[i]); return `<div class="${c ? 'full' : ''}"><small>${i + 1}</small>${c ? `<b dir="auto">${esc(T(c.label))}</b>` : ''}</div>` }).join('')); d.style.top = `${this.px(0, 1.35, 0)[1] / ui.zoom()}px`; d.style.direction = isUr ? 'rtl' : 'ltr' }
    while (put.length < 3) {
      slots(); this.phase = 'pick'; const k = await this.ask(this.dock('', cards.map((c) => ({ k: c.k, label: T(c.label), off: put.includes(c.k) })), true)); this.phase = 'watch'
      const why = orderWhy(put.length, k)
      if (why) { clean = false; sound.flat(); buzz(30); this.rumi.faceName = 'unsure'; this.face(k === 'copy' || k === 'test' ? 'flat' : 'unsure'); this.alt = 0.15; await this.beat(0.7); await this.tip(T(why)); this.alt = 0.55; this.face('happy'); this.rumi.faceName = 'happy'; continue }
      put.push(k); sound.hand(put.length * 2); this.alt = 0.3 + put.length * 0.23; this.ringT = 0; this.rumi.kick(5); this.pals[put.length - 1].kick(6)
    }
    slots(); sound.good(); this.face('joy'); await this.tip(T(S.reasons));
    return { on: clean, d: T(clean ? S.d4ok : S.d4bad) }
  }

  update(dt: number) {
    this.run(dt); const t = time.value; this.aim(dt, t)
    const f = this.flow
    if (f?.live) {
      if (f.hold > 0) f.hold -= dt
      else { const was = f.s; f.s = Math.min(f.end, f.s + f.v * dt); if (f.rest) f.gaps.forEach((g, i) => { if (f.restAt.has(i) && was < g && f.s >= g) f.hold = f.rest }) }
      if (f.s >= f.end) { f.live = false; f.res?.() }
    }
    this.place()
    this.alt = Math.max(0, this.alt - this.sink * dt); this.flap -= dt; if (this.flap <= 0) { this.flap = 0.75; this.rumi.kick(1.6) }
    const r = this.rumi; r.position.y += (2.3 + this.alt * 1.7 + Math.sin(t * 1.9) * 0.08 - r.position.y) * Math.min(1, dt * 3.2)
    this.loop = Math.min(9, this.loop + dt); r.rotation.y = (isUr ? -0.25 : 0.25) + (this.loop < 0.9 ? (this.loop / 0.9) * Math.PI * 2 : 0); r.rotation.z += ((isUr ? -1 : 1) * this.tilt * 0.24 - r.rotation.z) * Math.min(1, dt * 5); r.leanTo.x = Math.sin(t * 1.3) * 0.08; r.update(dt)
    this.pals.forEach((a, i) => { a.position.y = 0.2 + Math.sin(t * 1.4 + i * 2) * 0.05; a.look.set(0, 0.05); a.leanTo.x = Math.sin(t * 0.9 + i) * 0.06; a.update(dt) })
    for (const g of this.clouds) { g.position.x += (isUr ? 1 : -1) * g.userData.speed * dt; if (g.position.x < -18) g.position.x += 18; if (g.position.x > 0) g.position.x -= 18 }
    this.ringT += dt; this.rings.forEach((m, i) => { const k = (this.ringT - i * 0.14) / 0.8; m.visible = k > 0 && k < 1; if (!m.visible) return; m.position.set(0, r.position.y - 0.9 + k * 1.9, 0); m.scale.setScalar(0.6 + k * 0.7); (m.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.85 })
    this.goo.tick(dt)
  }
}
