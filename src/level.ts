import * as THREE from 'three'
import { buzz, sound } from './audio.ts'
import { Kit, lathe, puff, rbox } from './build.ts'
import { T, isUr } from './i18n.ts'
import { LEVELS, MAX_CHECKS, REPORT, SETS, TENTS, TEXT, WHY, proven, reads, verdict, type Check, type Child, type Job, type Round, type Set } from './level-rules.ts'
import { paint } from './paint.ts'
import { Room, type Session } from './room.ts'
import { Slime, time } from './slime.ts'
import { el, esc, gone, ui } from './ui.ts'
import './level.css'

const FONT = "'Baloo Bhaijaan 2 Variable', system-ui, sans-serif", TENT = ['#ff9d86', '#ffd04f', '#72dcc0', '#93abff'], DARK = ['#d96a55', '#cf9a17', '#3ba88d', '#5f78cf']
const KID: Record<string, string> = { Moti: '#9fe070', Lulu: '#7fe0c0', Bobo: '#ffb39a', Tara: '#b9a6ff', Pip: '#ff9fc0', Nim: '#8fd0ff', Gul: '#c7a6ff', Kiki: '#8fe09a', Dodo: '#7fb8ff', Sana: '#ff9fc0', Zip: '#ff8f7a', Mino: '#6fd8e8' }
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
interface Kid { s: Slime; c: Child; tent: number; big: number }

/** a white painted board with the tent's name */
function sign(text: string, color: string) {
  const c = document.createElement('canvas'); c.width = 384; c.height = 112; const g = c.getContext('2d')!; if (isUr) g.direction = 'rtl'
  g.fillStyle = '#fffdf2'; g.beginPath(); g.roundRect(4, 4, 376, 104, 30); g.fill(); g.lineWidth = 10; g.strokeStyle = color; g.stroke()
  g.fillStyle = '#001f3f'; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 58; do { g.font = `700 ${s}px ${FONT}`; s -= 3 } while (g.measureText(text).width > 340 && s > 24); g.fillText(text, 192, 60)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}

export class Level extends Room {
  kids: Kid[] = []; private tents: THREE.Group[] = []; private flags: THREE.Mesh[] = []; private pools: THREE.Mesh[] = []; private terrace!: THREE.Mesh; private up = [0, 0, 0, 0]; private signs: THREE.Mesh[] = []; private mat: THREE.Material; private easel: THREE.Group; private flash: THREE.Mesh; private marker: THREE.Mesh
  private moves: { t: number; d: number; f: (k: number) => void; res: () => void }[] = []; private wide = false; private spot = V(0, 0, 0); private queue: THREE.Vector3[] = []; private talker: Slime | null = null; private cheer = [0, 0, 0, 0]; private lit4 = -1; private flip = 0; private size = { w: 1, h: 1 }; private key: ((e: KeyboardEvent) => void) | null = null
  constructor(env: THREE.Texture, color: string, hi: boolean) {
    super(); ui.form = 'steps'; const s = this.scene; s.environment = env; s.environmentIntensity = 0.4; s.background = new THREE.Color('#7cc4f0'); const key = this.lights(hi, '#dff1ff', '#8fae4a', '#fff0c4'); key.intensity = 2
    const m = paint({ grain: 0.07, rim: 0.12 }); this.mat = m
    // sky: a warm gradient far behind, unlit
    const sky = new Kit().add(new THREE.PlaneGeometry(140, 40, 1, 8), '#ffe9a6', [0, 14, -26], [0, 0, 0], 1, '#4fa8e8'); s.add(new THREE.Mesh(sky.geometry(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })))
    const k = new Kit()
    k.add(new THREE.PlaneGeometry(90, 60).rotateX(-Math.PI / 2), '#a9cf55', [0, 0, 0])
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 2 + (i % 9) * 1.4; k.add(new THREE.CircleGeometry(0.5 + (i % 4) * 0.35, 20).rotateX(-Math.PI / 2), i % 2 ? '#b8d861' : '#9bc64c', [Math.cos(a) * r, 0.004 + i * 0.0002, Math.sin(a) * r * 0.7 - 2]) }
    for (const [x, z, r, c] of [[-14, -20, 7, '#86bb58'], [-3, -23, 9, '#9ac962'], [10, -21, 8, '#7fb45c'], [20, -19, 6, '#93c35e']] as [number, number, number, string][]) k.add(puff(r, 3, 0.16, x, 0.55), c, [x, -0.6, z], [0, 0, 0], 1, '#d5e983')
    for (const [x, y, z, sc] of [[-9, 8.5, -22, 1.5], [6, 10, -24, 1.9], [15, 7, -22, 1.1], [-2, 12.5, -25, 1.2]]) for (const [dx, dy, r] of [[0, 0, 1], [1.1, -0.2, 0.7], [-1.1, -0.25, 0.65], [0.4, 0.45, 0.6]]) k.add(puff(r, 2, 0.1, dx, 0.75), '#ffffff', [x + dx * sc, y + dy * sc, z], [0, 0, 0], sc)
    k.add(new THREE.CircleGeometry(1.5, 40), '#fff3a8', [11, 10.5, -25.5])
    for (const [x, z, h] of [[-8.4, -6.5, 1.2], [8.6, -7, 1.35], [-6.6, -10, 1], [7, -11, 0.9], [-11, -3, 1], [11.5, -2.5, 1.1]]) { k.add(lathe([[0.22, 0], [0.16, 0.9], [0.12, 1.5], [0, 1.5]], 10), '#7488ad', [x, 0, z], [0, 0, 0], h); k.add(puff(1.05, 3, 0.34, x), '#2f8f5b', [x, 2 * h, z], [0, 0, 0], h, '#a6e06c'); k.add(puff(0.7, 3, 0.34, z), '#3f9f60', [x + 0.6 * h, 1.6 * h, z + 0.35], [0, 0, 0], h, '#b9e872') }
    for (let i = 0; i < 90; i++) { const a = i * 2.399, r = 1.5 + ((i * 37) % 80) / 10, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.75 - 1.5; if (Math.abs(x) < 3 && z > 0.2 && z < 3.4) continue; if (i % 3) for (const d of [-0.07, 0, 0.07]) k.add(new THREE.ConeGeometry(0.035, 0.26 - Math.abs(d), 4), '#74ab37', [x + d, 0.1, z], [0, 0, -d * 4]); else { k.add(new THREE.SphereGeometry(0.065, 10, 8), ['#ffffff', '#ff9fc0', '#ffd04f', '#c7a6ff'][i % 4], [x, 0.14, z]); k.add(new THREE.SphereGeometry(0.028, 8, 6), '#ff8f3a', [x, 0.2, z]) } }
    // the posts and bunting of the camp
    for (const x of [-7.2, 7.2]) { k.add(new THREE.CylinderGeometry(0.07, 0.09, 4, 10), '#eef4ff', [x, 2, -6]); k.add(new THREE.SphereGeometry(0.16, 12, 10), '#ff8f7a', [x, 4.05, -6]) }
    for (let i = 0; i < 31; i++) { const u = (i - 15) / 15, f = new THREE.ConeGeometry(0.2, 0.42, 3).rotateX(Math.PI).scale(1, 1, 0.15); k.add(f, ['#ff8f76', '#ffc64a', '#ffffff', '#6fd8c0', '#93abff'][i % 5], [u * 7, 3.3 + 0.65 * u * u, -6]); k.add(rbox(0.5, 0.03, 0.03, 0.01), '#eef4ff', [u * 7, 3.52 + 0.65 * u * u, -6], [0, 0, u * 0.17]) }
    for (const [x, z] of [[-4.2, 2.2], [4.9, 2.6], [-5.6, -1], [5.9, -1.4]]) { k.add(puff(0.36, 2, 0.25, x, 0.6), '#dfe6ee', [x, 0.12, z]); k.add(puff(0.2, 2, 0.25, z, 0.65), '#c9d3e0', [x + 0.4, 0.08, z + 0.15]) }
    const land = new THREE.Mesh(k.geometry(), m); land.receiveShadow = true; s.add(land)
    // four tents
    const tri = (w: number, h: number) => { const p = new THREE.Shape(); p.moveTo(-w / 2, 0); p.lineTo(w / 2, 0); p.lineTo(0.09, h); p.lineTo(-0.09, h); return p }
    for (let i = 0; i < 4; i++) {
      const t = new Kit(), body = new THREE.ExtrudeGeometry(tri(2.5, 1.85), { depth: 1.5, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 })
      t.add(body, DARK[i], [0, 0.02, -1.5], [0, 0, 0], 1, TENT[i]); t.add(new THREE.ShapeGeometry(tri(1.15, 1.25)), '#233a66', [0, 0.03, 0.075]); for (const x of [-1, 1]) t.add(new THREE.ShapeGeometry(tri(0.34, 1.25)), TENT[i], [x * 0.5, 0.03, 0.09], [0, 0, x * -0.04])
      t.add(rbox(0.06, 0.06, 1.75, 0.02), '#fffdf2', [0, 1.9, -0.72]); t.add(new THREE.CylinderGeometry(0.035, 0.035, 0.9, 8), '#fffdf2', [0, 2.3, 0]); for (const x of [-1, 1]) { t.add(new THREE.CylinderGeometry(0.012, 0.012, 1.05, 5), '#fffdf2', [x * 1.32, 0.48, 0.16], [0, 0, x * 0.72]); t.add(new THREE.CylinderGeometry(0.035, 0.02, 0.2, 6), '#5f78cf', [x * 1.68, 0.07, 0.16]) }
      t.add(new THREE.CircleGeometry(1.25, 36).rotateX(-Math.PI / 2), '#f1e9a9', [0, 0.012, 0.55], [0, 0, 0], [1.15, 1, 0.72])
      const g = new THREE.Group(), mesh = new THREE.Mesh(t.geometry(), m); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh)
      const flag = new THREE.Mesh(new Kit().add(new THREE.ConeGeometry(0.2, 0.62, 3).rotateZ(-Math.PI / 2).scale(1, 1, 0.12), TENT[i], [0.33, 0, 0]).geometry(), m); flag.position.set(0, 2.55, 0); g.add(flag); this.flags.push(flag)
      const board = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.67), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, toneMapped: false })); board.position.set(0, 1.72, 0.25); g.add(board); this.signs.push(board)
      s.add(g); this.tents.push(g); const p = this.pool('#fff2ac', 0, 0.04, 0, 3.6, 2.6, true, 0.7); p.visible = false; this.pools.push(p)
    }
    // on a tall phone the back tents stand on a low grassy bank, so all four can be seen
    this.terrace = new THREE.Mesh(new Kit().add(rbox(7.4, 1.15, 2.6, 0.35), '#86ad40', [0, 0.52, -5.2], [0, 0, 0], 1, '#b8da62').geometry(), m); this.terrace.receiveShadow = true; s.add(this.terrace)
    // the card stand
    const e = new Kit(); for (const x of [-0.42, 0.42]) e.add(new THREE.CylinderGeometry(0.04, 0.05, 1.3, 8), '#5f78cf', [x, 0.6, -0.1], [0.14, 0, -x * 0.2]); e.add(rbox(1.15, 0.07, 0.24, 0.03), '#5f78cf', [0, 0.62, 0.06])
    this.easel = new THREE.Group(); const em = new THREE.Mesh(e.geometry(), m); em.castShadow = true; this.flash = new THREE.Mesh(new Kit().add(rbox(1.16, 0.82, 0.08, 0.07), '#ffc64a').add(rbox(1.0, 0.66, 0.1, 0.05), '#fffdf2', [0, 0, 0.012]).add(rbox(0.66, 0.08, 0.04, 0.03), '#5f78cf', [0, 0.14, 0.08]).add(rbox(0.5, 0.08, 0.04, 0.03), '#5f78cf', [0, -0.05, 0.08]).add(rbox(0.58, 0.08, 0.04, 0.03), '#5f78cf', [0, -0.24, 0.08]).geometry(), m); this.flash.position.set(0, 1.1, 0.06); this.flash.castShadow = true; this.easel.add(em, this.flash); s.add(this.easel)
    this.marker = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.045, 8, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff' })); this.marker.visible = false; s.add(this.marker)
    this.pool('#ffeb9a', 0, 0.02, 1.6, 8, 4.6, true, 0.16); this.pool('#fff3a8', 11, 10.5, -25.4, 9, 9, false, 0.5)
    this.rumi = new Slime({ color }, true); this.rumi.scale.setScalar(0.66); s.add(this.rumi, this.goo)
  }
  // ---- layout
  private tentAt(i: number) { return this.tents[i].position }
  private seat(i: number, n: number) { const p = this.tentAt(i); return V(p.x + [-0.5, 0.5, 0, -0.9][n % 4], this.up[i], p.z + 0.62 + (n > 1 ? 0.5 : 0)) }
  private seats() { const used = [0, 0, 0, 0]; return this.kids.map((k) => (k.tent < 0 ? null : this.seat(k.tent, used[k.tent]++))) }
  private place() { const s = this.seats(); let q = 0; this.kids.forEach((k, i) => { const p = s[i]; if (p) k.s.position.copy(p); else if (k.tent === -1) k.s.position.copy(this.queue[q++]); else k.s.position.copy(this.spot) }) }
  resize(w: number, h: number) {
    this.size = { w, h }; const Z = ui.zoom(), W = (this.wide = w / h >= 1.25), low = h < 560
    this.tents.forEach((t, i) => { if (W) t.position.set((i - 1.5) * 2.95, 0, i === 1 || i === 2 ? -3.5 : -2.9); else t.position.set(i % 2 ? 1.42 : -1.42, 0, i < 2 ? -5.2 : -1.6); this.up[i] = !W && i < 2 ? 1.1 : 0; t.position.y = this.up[i]; t.scale.setScalar(W ? 1 : 0.94); this.pools[i].position.set(t.position.x, this.up[i] + 0.04, t.position.z + 0.5) }); this.terrace.visible = !W
    this.spot.set(W ? 0.55 : 0.35, 0, W ? 1.5 : 1.7); this.easel.position.set(W ? -0.75 : -0.7, 0, W ? 1.2 : 1.35); this.easel.rotation.y = 0.28; this.rumi.position.set(W ? -1.95 : -1.85, 0, W ? 1.6 : 1.9)
    this.queue = (W ? [[2.0, 1.5], [3.1, 1.35], [4.15, 1.15], [5.1, 0.9]] : [[1.75, 1.4], [2.25, 0.35], [1.2, 0.15], [2.4, -0.55]]).map(([x, z]) => V(x, 0, z)); if (this.moves.length === 0) this.place()
    const X = W ? [-6.25, 6.25] : [-2.7, 2.7], pts = [...(W ? [[5.5, 0.9, 1]] : []), [X[0], 0, -2.9], [X[1], 0, -2.9], [X[0] * 0.75, W ? 2.7 : 3.9, W ? -3.5 : -5.2], [X[1] * 0.75, W ? 2.7 : 3.9, W ? -3.5 : -5.2], [W ? -2.5 : -2.4, 0, 2.3], [W ? 2.8 : 2.4, 0, 2.3]]
    const side = W ? Math.min(320 * Z, w * 0.36) + 16 : 0, t = W ? (low ? 66 : 140) * Z : (h < 700 ? 196 : 226) * Z, b = W ? h - (low ? 74 : 150) * Z : h - (h < 700 ? 176 : 200) * Z
    this.fit(pts, { l: 6, r: w - side - 6, t, b }, V(0, W ? 6.6 : 11, 14), w, h)
  }
  // ---- small motions
  private go(d: number, f: (k: number) => void) { this.gate(); return new Promise<void>((res, rej) => { this.exits.add(rej); this.moves.push({ t: 0, d, f, res: () => { this.exits.delete(rej); res() } }) }) }
  private async walk(s: Slime, to: THREE.Vector3, d = 0.7) { const from = s.position.clone(), n = Math.max(1, Math.round(from.distanceTo(to) / 0.9)); await this.go(d, (k) => { s.position.lerpVectors(from, to, k); s.position.y = Math.abs(Math.sin(k * n * Math.PI)) * 0.28 }); s.kick(-3); sound.hop(1) }
  private spawn(c: Child, tent: number) {
    const a = new Slime({ color: KID[c.name], gain: 1.35 }), big = 0.4 + c.grade * 0.056; a.scale.setScalar(big)
    const k = new Kit(); if (c.grade >= 5) for (const x of [-0.24, 0.24]) k.add(new THREE.TorusGeometry(0.19, 0.035, 8, 24), '#ffffff', [x, 1.08, 0.8]); else if (c.grade <= 2) k.add(puff(0.17, 2, 0.1, 0, 0.75), '#ff5f86', [0.3, 1.66, 0.2]).add(puff(0.17, 2, 0.1, 0, 0.75), '#ff5f86', [0, 1.76, 0.2])
    else if (c.name.length % 2) k.add(lathe([[0.6, 0], [0.58, 0.12], [0.44, 0.34], [0, 0.44]], 24), '#ff6f61', [0, 1.44, 0], [0, 0, 0], 1, '#ff9a7d')
    if (k.parts.length) { const m = new THREE.Mesh(k.geometry(), this.mat); m.castShadow = true; a.mesh.add(m) }
    this.scene.add(a); const kid: Kid = { s: a, c, tent, big }; this.kids.push(kid); return kid
  }
  private clearKids() { for (const k of this.kids) { this.scene.remove(k.s); k.s.mat.dispose(); k.s.face.tex.dispose() } this.kids = [] }
  // ---- screen parts
  private hide() { if (this.key) removeEventListener('keydown', this.key); this.key = null; gone('level-panel') }
  /** the bottom (or side) panel; number keys press the buttons in order */
  private panel(html: string): Promise<string> {
    this.gate(); this.hide(); const p = el('level-panel', html); p.dir = isUr ? 'rtl' : 'ltr'; const all = [...p.querySelectorAll<HTMLButtonElement>('button')]
    this.phase = 'pick'
    return this.ask(new Promise<string>((res) => {
      const done = (b: HTMLButtonElement) => { if (b.disabled) return; sound.tap(); buzz(10); this.phase = 'watch'; if (this.key) removeEventListener('keydown', this.key); this.key = null; all.forEach((x) => (x.onclick = null)); res(b.dataset.k!) }
      all.forEach((b) => (b.onclick = () => done(b))); this.key = (e) => { const b = p.querySelector<HTMLButtonElement>(`button[data-n="${e.key}"]`); if (b) done(b) }; addEventListener('keydown', this.key)
    }))
  }
  private checkPanel(checks: Check[], hint: string, note: string) {
    const used = checks.length >= MAX_CHECKS
    const cards = LEVELS.map((n, i) => { const c = checks.find((x) => x.card === i); return `<button data-k="c${i}" data-n="${i + 1}" class="${c ? (c.ok ? 'ok' : 'no') : ''}" ${c || used ? 'disabled' : ''}>${esc(T(n))}${c ? `<span class="mark" aria-label="${esc(T(c.ok ? TEXT.reads : TEXT.struggles))}">${c.ok ? '✓' : '✗'}</span>` : ''}</button>` }).join('')
    const tents = TENTS.map((n, i) => `<button data-k="t${i}" data-n="${i + 5}" style="--c:${TENT[i]};--d:${DARK[i]}">${esc(T(n))}</button>`).join('')
    return this.panel(`${hint ? `<div class="hint" dir="auto">${esc(hint)}</div>` : ''}<div class="lbl" dir="auto">${esc(T(TEXT.showCard))} · ${esc(note)}</div><div class="grid cards">${cards}</div><div class="lbl" dir="auto">${esc(T(TEXT.sendTo))}</div><div class="grid tents">${tents}</div>`)
  }
  /** hold up a card and let the child try it */
  private async show(k: Kid, set: Set, card: number) {
    const ok = reads(k.c, card), text = T(set.cards[card]), words = text.split(/(\s+)/)
    const d = el('level-card', `<header dir="auto"><span>${esc(T(LEVELS[card]))}</span><b></b></header><p dir="auto">${words.map((w) => (w.trim() ? `<span>${esc(w)}</span>` : esc(w))).join('')}</p>`); d.className = `c${card}`
    const spans = [...d.querySelectorAll('p span')], tag = d.querySelector('b')!
    this.flip = 1; k.s.faceName = 'think'; this.talker = k.s; ui.say(T(k.c.name), '…'); sound.morph(); this.rumi.kick(3); await this.beat(0.4)
    if (ok) {
      const per = Math.max(1, Math.round(spans.length / 10))
      for (let i = 0; i < spans.length; i += per) { spans.slice(i, i + per).forEach((x) => x.classList.add('ok')); sound.say(i + 3); k.s.talk(0.2); await this.beat(Math.min(0.2, 1.3 / (spans.length / per))) }
      k.s.faceName = 'joy'; k.s.kick(5); sound.good()
    } else {
      spans[0].classList.add('no'); k.s.faceName = 'unsure'; k.s.talk(0.3); sound.say(1); await this.beat(0.7); spans[1]?.classList.add('no'); k.s.kick(-4); sound.flat(); await this.beat(0.3)
    }
    tag.textContent = T(ok ? TEXT.reads : TEXT.struggles); tag.className = ok ? 'ok' : 'no'; ui.say(T(k.c.name), tag.textContent); await this.beat(0.5)
    return ok
  }
  private putAway() { gone('level-card'); ui.say(null); this.talker = null }
  /** check one child and send them to a tent, until the group is right. Returns the number of wrong sendings. */
  private async place1(k: Kid, set: Set, q: number) {
    let misses = 0; const old = k.c.was
    k.tent = -2; this.marker.position.set(this.spot.x, 0.03, this.spot.z); this.marker.visible = true
    ui.ask(T(TEXT.child, { name: k.c.name, g: k.c.grade })); k.s.faceName = 'happy'; await this.walk(k.s, this.spot, 0.8)
    let checks: Check[] = []
    for (;;) {
      const last = checks[checks.length - 1], hint = q === 0 ? (proven(checks) !== null ? WHY.hintSend : !last ? WHY.hintFirst : last.ok ? WHY.hintUp : WHY.hintDown) : q === 1 && !last ? WHY.hintFirst : ''
      const note = old !== undefined ? T(TEXT.wasIn, { tent: TENTS[old] }) : T(TEXT.checksLeft, { n: MAX_CHECKS - checks.length })
      const pick = await this.checkPanel(checks, hint ? T(hint) : '', note), i = +pick.slice(1)
      if (pick[0] === 'c') { document.querySelectorAll<HTMLButtonElement>('#level-panel button').forEach((b) => (b.disabled = true)); const ok = await this.show(k, set, i); checks = [...checks, { card: i, ok }]; continue }
      const v = verdict(k.c, checks, i); this.hide(); this.putAway(); this.marker.visible = false; k.tent = i
      const to = this.seats()[this.kids.indexOf(k)]!; await this.walk(k.s, to, 0.8)
      if (v === 'right') { k.s.faceName = 'joy'; k.s.kick(7); this.cheer[i] = 1; sound.good(); this.goo.burst(to.clone().add(V(0, 1.2, 0)), TENT[i], 20, 3.2, 0.09); buzz(20); await this.beat(0.7); return misses }
      misses++; k.s.faceName = v === 'high' ? 'unsure' : v === 'low' ? 'sleepy' : 'curious'; k.s.kick(-6); sound.flat(); await this.beat(0.8)
      await this.tip(T(v === 'low' && old === i ? WHY.left : v === 'unproven' ? WHY.guess : WHY[v], { name: k.c.name }))
      k.tent = -2; this.marker.visible = true; k.s.faceName = 'happy'; await this.walk(k.s, this.spot, 0.7); checks = []
    }
  }
  private async teach(jobs: Job[]) {
    let misses = 0
    for (const j of jobs) {
      const i = j.tent, here = this.kids.filter((k) => k.tent === i); this.lit4 = i; this.pools[i].visible = true; this.cheer[i] = 0.6; ui.ask(T(TEXT.teachAsk, { tent: TENTS[i] })); here.forEach((k) => { k.s.faceName = 'curious'; k.s.kick(4) }); sound.morph(); await this.beat(0.4)
      const left = j.options.map((o, n) => ({ o, n }))
      for (;;) {
        const pick = +(await this.panel(`<div class="jobs">${left.map(({ o }, n) => `<button data-k="${n}" data-n="${n + 1}" dir="auto">${esc(T(o.t))}</button>`).join('')}</div>`)), { o } = left[pick]
        this.hide(); this.rumi.talk(1); this.rumi.kick(4); await this.beat(0.5)
        if (o.ok) { here.forEach((k, n) => { k.s.faceName = 'joy'; k.s.kick(6 + n) }); this.cheer[i] = 1; sound.good(); this.goo.burst(this.tentAt(i).clone().add(V(0, 1.4, 1)), TENT[i], 30, 3.8, 0.1); await this.tip(T(o.why)); break }
        misses++; here.forEach((k) => (k.s.faceName = 'sleepy')); sound.flat(); await this.beat(0.6); await this.tip(T(o.why)); left.splice(pick, 1); here.forEach((k) => (k.s.faceName = 'curious'))
      }
      this.pools[i].visible = false; this.lit4 = -1; here.forEach((k) => (k.s.faceName = 'happy'))
    }
    return misses
  }
  private async round(R: Round, q: number, set: Set) {
    this.hide(); this.putAway(); this.marker.visible = false
    if (R.kind === 'teach') {
      if (!this.kids.length) return 0
      return this.teach(R.jobs)
    }
    this.clearKids(); const kids = R.kids.map((c) => this.spawn(c, c.was ?? -1)); this.place(); sound.morph(); kids.forEach((k) => k.s.kick(5)); ui.ask(T(R.ask)); this.rumi.talk(1.4); await this.beat(1.1)
    if (q === 0) { await this.tip(T(TEXT.start)); await this.tip(T(TEXT.limit)); await this.tip(T(TEXT.examples)) } else await this.tip(T(R.hints ? R.ask : TEXT.lastRound))
    let misses = 0
    for (const k of kids) { misses += await this.place1(k, set, q); const waiting = kids.filter((x) => x.tent === -1); waiting.forEach((x, n) => void this.walk(x.s, this.queue[n], 0.4).catch(() => {})) }
    return misses
  }
  async session(set: number): Promise<Session> {
    const S = SETS[set % SETS.length], lit = [false, false, false, false], rows: { t: string; d: string; on: boolean }[] = []
    await document.fonts.load(`700 40px ${FONT}`).catch(() => {})
    this.signs.forEach((b, i) => { const m = b.material as THREE.MeshBasicMaterial; m.map?.dispose(); m.map = sign(T(TENTS[i]), DARK[i]); m.needsUpdate = true })
    try {
      for (let q = 0; q < 4; q++) {
        ui.dots(q, lit, T(TEXT.rounds)); this.rumi.faceName = 'happy'
        const misses = await this.round(S.rounds[q], q, S); lit[q] = misses === 0; ui.dots(q, lit, T(TEXT.rounds))
        rows.push({ t: T(REPORT.rows[q]), d: misses === 0 ? T(REPORT.rowOk) : T(misses === 1 ? REPORT.rowNo : REPORT.rowNoMany, { n: misses }), on: lit[q] })
        ui.ask(null)
        if (lit[q]) { sound.win(); buzz(30); this.rumi.faceName = 'joy'; this.rumi.kick(6); this.kids.forEach((k) => { k.s.faceName = 'joy'; k.s.kick(5) }); this.cheer = [1, 1, 1, 1]; for (let i = 0; i < 4; i++) this.goo.burst(this.tentAt(i).clone().add(V(0, 2.5, 0.3)), TENT[i], 14, 3.5, 0.1, 6); await this.beat(0.8) }
        await this.tip(T(lit[q] ? TEXT.goodRound[q] : TEXT.lostRound))
      }
    } finally { this.hide(); gone('level-card') }
    const n = lit.filter(Boolean).length
    return { lanterns: n, show: (isNew, has) => ui.report({ title: n === 4 ? T(REPORT.four) : n ? T(REPORT.some, { n }) : T(REPORT.none), sub: T(isNew ? REPORT.isNew : has ? REPORT.has : REPORT.not), rows, line: T(REPORT.line), tryIt: T(REPORT.tryIt), again: T(REPORT.again) }) }
  }
  leave() { super.leave(); this.hide(); gone('level-card') }
  update(dt: number) {
    this.run(dt); const t = time.value; for (const m of [...this.moves]) { m.t += dt; const k = Math.min(1, m.t / m.d); m.f(k * k * (3 - 2 * k)); if (k === 1) { this.moves.splice(this.moves.indexOf(m), 1); m.res() } } this.aim(dt, t)
    this.kids.forEach((k, i) => { const s = k.s; s.rotation.y = k.tent === -2 ? -0.5 : Math.sin(t * 0.8 + i) * 0.14; s.leanTo.x = Math.sin(t * 1.1 + i * 2) * 0.05; s.scale.setScalar(k.big * (k.tent >= 0 ? 0.86 : 1)); s.update(dt) })
    this.flip = Math.max(0, this.flip - dt * 2.2); this.flash.rotation.y = this.flip * Math.PI * 2
    this.flags.forEach((f, i) => { this.cheer[i] = Math.max(0, this.cheer[i] - dt * 0.5); f.rotation.y = Math.sin(t * (2 + this.cheer[i] * 8) + i) * (0.22 + this.cheer[i] * 0.4); this.tents[i].position.y = this.up[i] + Math.abs(Math.sin(t * 9)) * 0.14 * Math.max(0, this.cheer[i] - 0.5) })
    if (this.lit4 >= 0) this.pools[this.lit4].scale.setScalar(1 + Math.sin(t * 4) * 0.05); this.marker.scale.setScalar(1 + Math.sin(t * 4) * 0.06)
    this.rumi.rotation.y = 0.55; this.rumi.update(dt); this.goo.tick(dt)
    if (this.talker) { const p = this.talker.position; ui.sayAt(...this.px(p.x, p.y + this.talker.scale.y * 2.1, p.z)) }
  }
}
