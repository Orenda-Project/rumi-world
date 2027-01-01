import * as THREE from 'three'
import { buzz, sound } from './audio.ts'
import { Kit, arch, lathe, puff, rbox } from './build.ts'
import { T, isUr } from './i18n.ts'
import { paint } from './paint.ts'
import { Room, type Session } from './room.ts'
import { Slime, time } from './slime.ts'
import { art } from './teach-art.ts'
import { REPORT, SETS, TEXT, TRIES, allRight, concept, learn, phrase, sort, type Card, type Concept, type Mark, type Rule } from './teach-rules.ts'
import { el, esc, gone, ui } from './ui.ts'
import './teach.css'

const FONT = "'Baloo Bhaijaan 2 Variable', system-ui, sans-serif"
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
interface Pick { yes: Card[]; no: Card | null }

function texture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; if (isUr) g.direction = 'rtl'; draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
function write(g: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, max: number, color: string) {
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = size; do { g.font = `700 ${s}px ${FONT}`; s -= 3 } while (g.measureText(text).width > max && s > 22); g.fillText(text, x, y)
}
const face = (card: Card) => (card.pic === 'words' ? '' : art(card.pic))
const name = (card: Card) => (/^\d+$/.test(card.name) ? '' : `<span dir="auto">${esc(T(card.name))}</span>`)

export class Teach extends Room {
  private pupil: Slime; private bulb: THREE.Mesh; private halo: THREE.Mesh; private board: THREE.Mesh; private bins: THREE.Group[] = []; private flyers: { m: THREE.Mesh; from: THREE.Vector3; to: THREE.Vector3; t: number; stay: boolean }[] = []; private nextFly = 0
  private wide = false; private size = { w: 1, h: 1 }; private glow = 0; private happy = 0; private talker: Slime | null = null; private key: ((e: KeyboardEvent) => void) | null = null; private panelBox = { w: 0, h: 0 }
  constructor(env: THREE.Texture, color: string, hi: boolean) {
    super(); ui.form = 'bulb'; const s = this.scene; s.environment = env; s.environmentIntensity = 0.42; s.background = new THREE.Color('#0f5560'); const key = this.lights(hi, '#d8fff4', '#3a8f80', '#fff0cc'); key.intensity = 1.9
    const m = paint({ grain: 0.05, rim: 0.12 }), k = new Kit()
    k.add(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), '#63bfa8', [0, 0, 0])
    for (let i = -14; i <= 14; i++) k.add(rbox(0.035, 0.008, 22, 0.002), '#53ae99', [i * 1.15, 0.004, 3])
    // the wall, built around an open door
    const DX = -2.05, W = 2.1, H = 3.1, wall = (x0: number, x1: number, y0: number, y1: number) => k.add(rbox(x1 - x0, y1 - y0, 0.3, 0.02), '#2f9a8c', [(x0 + x1) / 2, (y0 + y1) / 2, -3.6], [0, 0, 0], 1, '#a6e8d2')
    wall(-20, DX - W / 2, 0, 9); wall(DX + W / 2, 20, 0, 9); wall(DX - W / 2, DX + W / 2, H, 9)
    for (const x of [DX - W / 2, DX + W / 2]) k.add(rbox(0.16, H, 0.46, 0.05), '#fff7e0', [x, H / 2, -3.5]); k.add(rbox(W + 0.36, 0.2, 0.5, 0.06), '#fff7e0', [DX, H + 0.05, -3.5]); k.add(rbox(W + 0.5, 0.12, 0.9, 0.05), '#e4d9ff', [DX, 0.06, -3.4])
    k.add(new THREE.PlaneGeometry(5, 5), '#fff0b0', [DX, 2.2, -7.5], [0, 0, 0], 1, '#79c9ff'); k.add(new THREE.PlaneGeometry(4.6, 3.8).rotateX(-Math.PI / 2), '#9bcd52', [DX, 0.015, -5.6])
    for (const [dx, r] of [[-1.2, 0.8], [0.1, 0.55], [1.25, 0.9]]) k.add(puff(r, 3, 0.25, dx, 0.8), '#3d9b63', [DX + dx, r * 0.6, -6.6], [0, 0, 0], 1, '#b0e26a'); k.add(puff(0.4, 2, 0.15, 3, 0.6), '#ffffff', [DX + 0.5, 2.9, -7.2])
    for (let y = 0; y < 2; y++) { const sy = 1.5 + y * 1.15; for (const sx of [2.55, -5.1]) { k.add(rbox(2.2, 0.12, 0.55, 0.04), '#fff7e0', [sx, sy, -3.25]); for (let b = 0; b < 9; b++) { const h = 0.45 + ((b * 5 + y * 3) % 4) * 0.08; if ((b + y) % 7 === 5) continue; k.add(rbox(0.16, h, 0.34, 0.03), ['#ff8f76', '#ffc64a', '#8fd0ff', '#fff3df', '#b9a6ff'][(b * 3 + y) % 5], [sx - 0.88 + b * 0.22, sy + 0.06 + h / 2, -3.22], [0, 0, (b * 3 + y) % 6 === 0 ? 0.16 : 0]) } } }
    for (const x of [-3.9, 3.9]) { k.add(lathe([[0.22, 0], [0.34, 0.5], [0.38, 0.56], [0, 0.56]], 20), '#ff8f76', [x, 0, -2.6]); k.add(puff(0.6, 3, 0.35, x), '#14806a', [x, 1.15, -2.6], [0, 0, 0], 1, '#93dd7c') }
    for (let i = 0; i < 23; i++) { const u = (i - 11) / 11; k.add(new THREE.ConeGeometry(0.17, 0.36, 3).rotateX(Math.PI).scale(1, 1, 0.15), ['#ff8f76', '#ffc64a', '#ffffff', '#b9a6ff'][i % 4], [u * 6.4, 4.75 - 0.25 * (1 - u * u), -3.38]) }
    k.add(new THREE.CircleGeometry(2.5, 56).rotateX(-Math.PI / 2), '#3f9f94', [0.25, 0.012, -0.2]); k.add(new THREE.RingGeometry(2.2, 2.34, 56).rotateX(-Math.PI / 2), '#c9fff0', [0.25, 0.018, -0.2])
    // the pupil's desk
    k.add(rbox(1.75, 0.14, 0.75, 0.06), '#fff7e0', [0.3, 0.55, 0.18]); for (const x of [-0.45, 1.05]) k.add(rbox(0.12, 0.52, 0.5, 0.04), '#9b8be0', [x, 0.26, 0.18])
    k.add(rbox(0.5, 0.05, 0.36, 0.01), '#8fd0ff', [0.0, 0.65, 0.2], [0, 0.2, 0]); k.add(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 8).rotateZ(Math.PI / 2), '#ff8f76', [0.7, 0.66, 0.28], [0, -0.4, 0])
    const room = new THREE.Mesh(k.geometry(), m); room.receiveShadow = true; s.add(room)
    // the board over the desk, with the name of the idea
    this.board = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.86), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false })); this.board.position.set(0.5, 3.15, -3.4); s.add(this.board)
    // a bulb that lights when a rule is born
    this.bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 20, 16), new THREE.MeshStandardMaterial({ color: '#fff7d6', emissive: '#ffc64a', emissiveIntensity: 0.05 })); this.bulb.position.set(0.3, 2.22, -0.7); s.add(this.bulb)
    const cap = new THREE.Mesh(new Kit().add(new THREE.CylinderGeometry(0.11, 0.13, 0.18, 12), '#5a6b9a', [0, 0.24, 0]).geometry(), m); cap.position.copy(this.bulb.position); s.add(cap)
    this.halo = this.pool('#ffd36b', 0.3, 2.22, -0.75, 3, 3, false, 0.5); this.halo.visible = false
    // two trays for the sorting
    for (const [i, col, rim, mark] of [[0, '#3fbf78', '#c9ffdd', 'yes'], [1, '#ff7f66', '#ffe0d6', 'no']] as [number, string, string, string][]) {
      const g = new THREE.Group(), b = new THREE.Mesh(new Kit().add(lathe([[0, 0.02], [0.42, 0.02], [0.58, 0.5], [0.62, 0.53], [0.55, 0.57], [0.5, 0.5], [0.38, 0.12], [0, 0.12]], 32), col, [0, 0, 0], [0, 0, 0], 1, rim).geometry(), m); b.castShadow = b.receiveShadow = true; g.add(b)
      const label = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.4), new THREE.MeshBasicMaterial({ transparent: true, toneMapped: false })); label.position.set(0, 0.25, 0.62); label.userData.mark = mark; g.add(label); s.add(g); this.bins[i] = g
    }
    for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new Kit().add(rbox(0.42, 0.54, 0.05, 0.05), '#ffffff').add(rbox(0.26, 0.26, 0.06, 0.06), ['#ff8f76', '#ffc64a', '#8fd0ff', '#b9a6ff', '#7fe0c0', '#ff9fc0'][i], [0, 0.04, 0.015]).geometry(), m); f.visible = false; f.castShadow = true; s.add(f); this.flyers.push({ m: f, from: V(0, 0, 0), to: V(0, 0, 0), t: 1, stay: false }) }
    this.pool('#fff0b8', 0.25, 0.03, 0.2, 7, 5.5, true, 0.28); this.pool('#d8fff4', DX, 1.8, -3.35, 3.6, 4.4, false, 0.18); this.pool('#fff2b0', DX, 0.05, -2.4, 2.4, 2.6, true, 0.45)
    this.rumi = new Slime({ color }, true); this.rumi.scale.setScalar(0.74); this.rumi.position.set(DX, 0, -4.35)
    this.pupil = new Slime({ color: '#7fe0c0', gain: 1.35 }); this.pupil.scale.setScalar(0.74); this.pupil.position.set(0.3, 0.1, -0.7); s.add(this.rumi, this.pupil, this.goo)
  }
  // ---- layout
  resize(w: number, h: number) { this.size = { w, h }; this.frame() }
  private frame() {
    const { w, h } = this.size, Z = ui.zoom(), W = (this.wide = w / h >= 1.25), low = h < 560
    this.bins[0].position.set(-1.2, 0, 0.75); this.bins[1].position.set(1.85, 0, 0.75)
    const pts = [[-2.7, 0, 1.3], [2.55, 0, 1.3], [-3.05, H_DOOR, -3.6], [2.2, 3.55, -3.4], [0.3, 0, 1.4]]
    const side = W ? (this.panelBox.w || Math.min(430 * Z, w * 0.55)) + 16 : 0, t = (low ? 62 : h < 700 ? 124 : 140) * Z, b = W ? h - (low ? 12 : 90) * Z : h - (this.panelBox.h || h * 0.44) - (low ? 8 : 24) * Z
    this.fit(pts, { l: 6, r: w - side - 6, t, b: Math.max(b, t + 90) }, V(0, 5.4, 13), w, h)
  }
  // ---- screen parts
  private hide() { if (this.key) removeEventListener('keydown', this.key); this.key = null; gone('teach-panel') }
  private panel(html: string) {
    this.gate(); const p = el('teach-panel', html); p.dir = isUr ? 'rtl' : 'ltr'; const r = p.getBoundingClientRect(); this.panelBox = { w: r.width, h: r.height }; this.frame(); return p
  }
  /** wait for one button of the panel; number keys press them in order */
  private press(p: HTMLElement): Promise<string> {
    if (this.key) removeEventListener('keydown', this.key); this.phase = 'pick'; const all = [...p.querySelectorAll<HTMLButtonElement>('button[data-k]')]
    return this.ask(new Promise<string>((res) => {
      const done = (b: HTMLButtonElement) => { if (b.disabled) return; sound.tap(); buzz(8); this.phase = 'watch'; if (this.key) removeEventListener('keydown', this.key); this.key = null; all.forEach((x) => (x.onclick = null)); res(b.dataset.k!) }
      all.forEach((b) => (b.onclick = () => done(b))); this.key = (e) => { const b = all[+e.key - 1]; if (b) done(b) }; addEventListener('keydown', this.key)
    }))
  }
  private card(c: Card, k: string | null, cls = '', extra = '', after = '') {
    return `<${k === null ? 'div' : 'button'} class="card ${c.pic === 'words' ? 'words' : ''} ${cls}" ${k === null ? '' : `data-k="${k}"`}>${extra}${face(c)}${name(c)}${after}</${k === null ? 'div' : 'button'}>`
  }
  /** choose 3 “yes” cards, then 1 “not this” card */
  private async choose(c: Concept): Promise<Pick> {
    let yes: Card[] = [], no: Card | null = null
    for (;;) {
      const first = yes.length < 3, list = first ? c.yes : c.no, thing = { thing: c.thing }
      const p = this.panel(`<h3 dir="auto">${esc(T(first ? TEXT.pickYes : TEXT.pickNo, thing))}</h3><div class="cards">${list.map((x, i) => { const n = yes.indexOf(x), on = first ? n >= 0 : no === x; return this.card(x, String(i), `${first ? '' : 'not'} ${on ? 'on' : ''}`, on ? `<i class="tick">${first ? n + 1 : '✗'}</i>` : '') }).join('')}</div>${first ? '' : `<div class="acts"><button class="btn quiet" data-k="back">${esc(T(TEXT.back))}</button><button class="btn" data-k="go" ${no ? '' : 'disabled'}>${esc(T(TEXT.teach))}</button></div>`}`)
      const k = await this.press(p)
      if (k === 'go') return { yes, no }
      if (k === 'back') { yes = []; no = null; continue }
      const card = list[+k]
      if (first) { yes = yes.includes(card) ? yes.filter((x) => x !== card) : [...yes, card]; this.pupil.kick(2); if (yes.length === 3) await this.beat(0.25) } else no = card
    }
  }
  /** swap one of the four cards */
  private async repair(c: Concept, was: Pick): Promise<Pick> {
    const now = [...was.yes, was.no!]
    for (;;) {
      const p = this.panel(`<h3 dir="auto">${esc(T(TEXT.takeOut))}</h3><div class="cards">${now.map((x, i) => this.card(x, String(i), i === 3 ? 'not' : '', i === 3 ? `<i class="tick">✗</i>` : '')).join('')}</div>`)
      const out = +(await this.press(p)), not = out === 3, list = (not ? c.no : c.yes).filter((x) => !now.includes(x))
      const q = this.panel(`<h3 dir="auto">${esc(T(TEXT.putIn))}</h3><div class="cards">${list.map((x, i) => this.card(x, String(i), not ? 'not' : '')).join('')}</div><div class="acts"><button class="btn quiet" data-k="back">${esc(T(TEXT.back))}</button></div>`)
      const k = await this.press(q); if (k === 'back') continue
      const card = list[+k]; return not ? { yes: was.yes, no: card } : { yes: was.yes.map((x, i) => (i === out ? card : x)), no: was.no }
    }
  }
  private fly(from: THREE.Vector3, to: THREE.Vector3, stay: boolean) { const f = this.flyers[this.nextFly++ % 6]; f.from.copy(from); f.to.copy(to); f.t = 0; f.stay = stay; f.m.visible = true }
  private chips(c: Concept, rule: Rule, hot: number, fresh = false) { return `<ul class="chips">${(rule.length ? rule.map((n) => T(phrase(c, n))) : [T(TEXT.anything)]).map((t, i) => `<li class="${i === hot ? 'hot' : ''}" dir="auto" style="${fresh ? `animation-delay:${i * 0.12}s` : 'animation:none'}">${esc(t)}</li>`).join('')}</ul>` }
  /** the pupil says what it has built, then sorts the new cards by it */
  private async lesson(c: Concept, pick: Pick, last: boolean) {
    const rule = learn(c, pick.yes, pick.no), thing = { thing: c.thing }
    this.hide(); this.panelBox = { w: 0, h: 0 }; this.frame(); this.flyers.forEach((f) => (f.m.visible = false)); this.nextFly = 0; this.pupil.faceName = 'think'; ui.say(null)
    const head = this.pupil.position.clone().add(V(0, 1.5, 0.3))
    for (let i = 0; i < 4; i++) { this.fly(V(-3 + i * 2, 1.2, 4), head, false); sound.say(i * 2); await this.beat(0.28) }
    await this.beat(0.4); this.glow = 1; this.pupil.faceName = 'wow'; this.pupil.kick(8); sound.good(); this.goo.burst(this.bulb.position, '#ffd36b', 18, 2.6, 0.07); this.rumi.kick(4)
    const title = `<h3 dir="auto">${esc(T(TEXT.rule, thing))}</h3>`
    let p = this.panel(`${title}${this.chips(c, rule, -1, true)}<div class="acts"><button class="btn" data-k="test">${esc(T(TEXT.test))}</button></div>`)
    this.talker = this.pupil; this.pupil.talk(1.6); ui.say(T(TEXT.pupil), T(TEXT.rule, thing)); this.pupil.faceName = 'eager'
    await this.press(p); ui.say(null); this.talker = null
    const marks = sort(c, rule), shown: Mark[] = []
    const grid = (tap: boolean) => `<div class="cards">${c.test.map((x, i) => { const m = shown[i]; if (!m) return this.card(x, null); const tag = `<b class="said ${m.right ? 'ok' : 'no'}" aria-label="${esc(T(m.right ? TEXT.right : TEXT.wrong))}">${esc(T(m.said ? TEXT.yes : TEXT.no))} ${m.right ? '✓' : '✗'}</b>`; return this.card(x, tap && !m.right ? 'why' + i : null, m.right ? '' : 'bad', '', tag) }).join('')}</div>`
    for (const m of marks) {
      this.panel(`${this.chips(c, rule, -1)}${grid(false)}`)
      this.pupil.faceName = 'curious'; await this.beat(0.25); shown.push(m); const bin = this.bins[m.said ? 0 : 1].position
      this.fly(this.pupil.position.clone().add(V(0, 1.1, 0.9)), bin.clone().add(V((Math.random() - 0.5) * 0.3, 0.55, 0)), true); this.pupil.leanTo.x = m.said ? -0.22 : 0.22; this.pupil.talk(0.35); sound.say(m.said ? 5 : 1)
      await this.beat(0.45); this.pupil.leanTo.x = 0
      if (m.right) { sound.note(660 + shown.length * 60, 0, 0.1, 0.35); this.goo.burst(bin.clone().add(V(0, 0.8, 0)), '#7fe0a0', 6, 2, 0.06) } else { sound.flat(); this.pupil.kick(-5) }
    }
    const won = allRight(marks); let why = -1
    this.pupil.faceName = won ? 'joy' : 'unsure'
    if (won) { this.happy = 1; this.pupil.kick(9); this.rumi.faceName = 'joy'; this.rumi.kick(8); sound.win(); buzz(30); this.goo.burst(V(0.3, 2.4, -0.4), '#ffc64a', 44, 4.4, 0.1, 7) }
    for (;;) {
      const m = why < 0 ? null : marks[why]
      p = this.panel(`${title}${this.chips(c, rule, m ? m.need : -1)}${m ? `<p class="why" dir="auto">${esc(T(m.why))}</p>` : `<p class="sub" dir="auto">${esc(T(won ? TEXT.got : TEXT.tapWhy))}</p>`}${grid(true)}<div class="acts">${!won && !last ? `<button class="btn" data-k="fix">${esc(T(TEXT.repair))}</button>` : `<button class="btn" data-k="on">${esc(T(TEXT.next))}</button>`}</div>`)
      const k = await this.press(p)
      if (k.startsWith('why')) { why = +k.slice(3); this.pupil.kick(-3); continue }
      this.happy = 0; return { won, k }
    }
  }
  private sign(c: Concept) {
    const m = this.board.material as THREE.MeshBasicMaterial; m.map?.dispose()
    m.map = texture(512, 192, (g) => { g.fillStyle = '#fff7e0'; g.beginPath(); g.roundRect(0, 0, 512, 192, 34); g.fill(); g.fillStyle = '#0b4a52'; g.beginPath(); g.roundRect(14, 14, 484, 164, 24); g.fill(); write(g, T(c.name), 256, 102, 82, 440, '#ffffff') }); m.needsUpdate = true
  }
  async session(set: number): Promise<Session> {
    const ids = SETS[set % SETS.length], lit = [false, false, false, false], rows: { t: string; d: string; on: boolean }[] = []
    await document.fonts.load(`700 60px ${FONT}`).catch(() => {})
    this.bins.forEach((b) => { const label = b.children[1] as THREE.Mesh, yes = label.userData.mark === 'yes', m = label.material as THREE.MeshBasicMaterial; m.map?.dispose(); m.map = texture(192, 96, (g) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(4, 4, 184, 88, 28); g.fill(); write(g, T(yes ? TEXT.yes : TEXT.no), 96, 52, 52, 160, yes ? '#0b5c3b' : '#8f1d14') }); m.needsUpdate = true })
    try {
      for (let q = 0; q < 4; q++) {
        const c = concept(ids[q]); ui.dots(q, lit, T(TEXT.rounds)); this.sign(c); this.hide(); this.panelBox = { w: 0, h: 0 }; this.frame(); this.glow = 0; this.flyers.forEach((f) => (f.m.visible = false)); this.pupil.faceName = 'curious'; this.rumi.faceName = 'happy'; ui.ask(T(TEXT.ask, { thing: c.thing })); sound.morph(); this.pupil.kick(5); await this.beat(0.8)
        if (q === 0) { await this.tip(T(TEXT.intro1)); await this.tip(T(TEXT.intro2)) }
        await this.tip(T(q < 3 ? TEXT.hint[q] : TEXT.last))
        let pick = await this.choose(c), tries = 1, won = false
        for (;;) {
          const r = await this.lesson(c, pick, tries >= TRIES); won = r.won
          if (r.k !== 'fix') break
          tries++; this.glow = 0; this.flyers.forEach((f) => (f.m.visible = false)); this.pupil.faceName = 'curious'; pick = await this.repair(c, pick)
        }
        lit[q] = won; rows.push({ t: T(c.name), d: T(!won ? REPORT.rowNo : tries === 1 ? REPORT.rowFirst : REPORT.rowSecond), on: won }); ui.dots(q, lit, T(TEXT.rounds)); this.hide(); this.panelBox = { w: 0, h: 0 }; this.frame()
        await this.tip(T(won ? TEXT.good[q] : TEXT.bad))
      }
    } finally { this.hide() }
    ui.ask(null); const n = lit.filter(Boolean).length
    return { lanterns: n, show: (isNew, has) => ui.report({ title: n === 4 ? T(REPORT.four) : n ? T(REPORT.some, { n }) : T(REPORT.none), sub: T(isNew ? REPORT.isNew : has ? REPORT.has : REPORT.not), rows, line: T(REPORT.line), tryIt: T(REPORT.tryIt), again: T(REPORT.again) }) }
  }
  leave() { super.leave(); this.hide() }
  update(dt: number) {
    this.run(dt); const t = time.value; this.aim(dt, t)
    for (const f of this.flyers) if (f.m.visible && f.t < 1) { f.t = Math.min(1, f.t + dt * 2); const k = f.t * f.t * (3 - 2 * f.t); f.m.position.lerpVectors(f.from, f.to, k); f.m.position.y += Math.sin(k * Math.PI) * 0.9; f.m.rotation.set(f.stay ? -0.25 * k : 0, k * 6.283, 0); f.m.scale.setScalar(f.stay ? 1 : 1 - k * 0.8); if (f.t === 1 && !f.stay) f.m.visible = false }
    const b = this.bulb.material as THREE.MeshStandardMaterial; b.emissiveIntensity += ((this.glow ? 1.6 : 0.05) - b.emissiveIntensity) * Math.min(1, dt * 6); this.halo.visible = this.glow > 0; this.halo.scale.setScalar(1 + Math.sin(t * 3) * 0.06)
    this.pupil.position.y = 0.1 + this.happy * Math.abs(Math.sin(t * 7)) * 0.22; this.pupil.rotation.y = Math.sin(t * 0.7) * 0.14; this.pupil.update(dt); this.rumi.rotation.y = 0.35; this.rumi.leanTo.x = Math.sin(t * 0.9) * 0.08; this.rumi.update(dt); this.goo.tick(dt)
    if (this.talker) { const o = this.talker.position; ui.sayAt(...this.px(o.x, o.y + 1.6, o.z)) }
  }
}
const H_DOOR = 3.2
