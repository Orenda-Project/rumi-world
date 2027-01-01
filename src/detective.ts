import * as THREE from 'three'
import { buzz, sound } from './audio.ts'
import { Kit, arch, lathe, puff, rbox } from './build.ts'
import { CASES, QUESTIONS, fitting, type Case } from './cases.ts'
import { paint } from './paint.ts'
import { Room, type Session } from './room.ts'
import { Slime, time } from './slime.ts'
import { T } from './i18n.ts'
import { ui } from './ui.ts'

const FONT = "'Baloo Bhaijaan 2 Variable', system-ui, sans-serif", SUSPECT = ['#b9a6ff', '#ff9fc0', '#7fe0c0'], PUPIL: Record<string, string> = { Moti: '#9fe070', Lulu: '#7fe0c0', Bobo: '#ffb39a', Tara: '#b9a6ff', Pip: '#ff9fc0', Nim: '#ffd36b', Gul: '#8fd0ff', Kiki: '#9fe070' }
/** the pupil's board: every answer stays up, because the answers are the evidence */
class Board {
  c = document.createElement('canvas'); tex: THREE.CanvasTexture; lines: { q: string; a: string }[] = []; who = ''
  constructor() { this.c.width = 768; this.c.height = 512; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 4; this.draw() }
  draw() {
    const g = this.c.getContext('2d')!; g.fillStyle = '#083a5c'; g.fillRect(0, 0, 768, 512); g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#c4e2f7'; g.font = `600 60px ${FONT}`; g.direction = 'ltr'; g.fillText(this.who && T('{name} says', { name: this.who }), 384, 62)
    const n = this.lines.length, step = n > 2 ? 122 : 150; this.lines.forEach((l, i) => { const y = (n > 1 ? 168 : 280) + i * step; let s = n > 1 ? 82 : 104; const full = `${l.q} ${l.a}`; do { s -= 3; g.font = `700 ${s}px ${FONT}` } while (g.measureText(full).width > 700 && s > 34); const w = g.measureText(full).width, qw = g.measureText(l.q + ' ').width; const rtl = /[\u0600-\u06ff]/.test(l.q); g.direction = rtl ? 'rtl' : 'ltr'; const x = rtl ? 384 + w / 2 : 384 - w / 2; g.textAlign = rtl ? 'right' : 'left'; g.fillStyle = '#ffffff'; g.fillText(l.q, x, y); g.fillStyle = '#ffd36b'; g.fillText(l.a, x + (rtl ? -qw : qw), y); g.textAlign = 'center' })
    this.tex.needsUpdate = true
  }
}

export class Detective extends Room {
  board = new Board(); suspects: { s: Slime; home: THREE.Vector3; out: number; off: boolean; light: number }[] = []; pupil!: Slime; asked: number[] = []
  private easel = new THREE.Group(); private lamps: THREE.Mesh[] = []; private glows: THREE.Mesh[] = []; private stage: THREE.Mesh; private spot: THREE.Mesh; private who = -1; private talker: THREE.Object3D | null = null; private found = -1; private wide = false; private set = 0; private pupilHome = new THREE.Vector3(); private rumiHome = new THREE.Vector3()
  constructor(env: THREE.Texture, color: string, hi: boolean) {
    super(); ui.form = 'magnifier'; const s = this.scene; s.environment = env; s.environmentIntensity = 0.42; s.background = new THREE.Color('#1c2a63'); this.lights(hi, '#b9ccff', '#3a4fa0', '#ffe6bd')
    const k = new Kit(), m = paint({ grain: 0.05, rim: 0.12 })
    k.add(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), '#5a78c2', [0, 0, 0]); k.add(new THREE.PlaneGeometry(60, 24), '#33469a', [0, 12, -4.2], [0, 0, 0], 1, '#7f9ae0')
    for (let i = 0; i < 14; i++) k.add(rbox(60, 0.05, 0.04, 0.01), i % 2 ? '#8aa3e6' : '#ffffff', [0, 1.6 + i * 0.5, -4.15]) // height lines, as in any good line-up
    for (const x of [-11, -7.6, 7.6, 11]) { k.add(arch(2.1, 3.2, 0.2), '#dfe9ff', [x, 4.2, -4.2]); k.add(arch(1.7, 2.8, 0.1), '#ffd98a', [x, 4.35, -4.0]); k.add(rbox(0.1, 2.9, 0.1, 0.03), '#dfe9ff', [x, 5.7, -3.9]) }
    for (const x of [-9.3, 9.3]) { k.add(lathe([[0.3, 0], [0.42, 0.5], [0.46, 0.56], [0, 0.56]], 20), '#ff7f6b', [x, 0, -3]); k.add(puff(0.7, 3, 0.35, x), '#14806a', [x, 1.2, -3], [0, 0, 0], 1, '#86d979') }
    k.add(new THREE.RingGeometry(1.0, 1.1, 48).rotateX(-Math.PI / 2), '#a9c0f5', [0, 0.01, 0]); const room = new THREE.Mesh(k.geometry(), m); room.receiveShadow = true; s.add(room)
    this.stage = new THREE.Mesh(new Kit().add(rbox(1, 1, 1.9, 0.06), '#24347c', [0, 0.5, 0], [0, 0, 0], 1, '#4560b8').geometry(), m); this.stage.receiveShadow = true; s.add(this.stage)
    const e = new Kit(); e.add(rbox(2.62, 1.86, 0.1, 0.08), '#ffc64a', [0, 1.35, 0]); for (const x of [-0.9, 0.9]) e.add(new THREE.CylinderGeometry(0.05, 0.06, 1.3, 8), '#e9a92c', [x, 0.55, -0.18], [0.16, 0, 0]); e.add(rbox(2.3, 0.08, 0.26, 0.03), '#ffe08a', [0, 0.42, 0.14]); this.easel.add(new THREE.Mesh(e.geometry(), m)); this.easel.children[0].castShadow = true
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 1.62), new THREE.MeshBasicMaterial({ map: this.board.tex, toneMapped: false })); face.position.set(0, 1.35, 0.085); this.easel.add(face); s.add(this.easel)
    const lamp = new Kit().add(new THREE.CylinderGeometry(0.025, 0.025, 6, 6), '#dfe9ff', [0, 3.4, 0]).add(lathe([[0.1, 0.42], [0.2, 0.36], [0.56, 0], [0.5, 0], [0.16, 0.3], [0, 0.3]], 32), '#ffc64a', [0, 0, 0]).add(puff(0.16, 2, 0, 1), '#fff6d8', [0, 0.06, 0]).geometry()
    SUSPECT.forEach((c) => { const l = new THREE.Mesh(lamp, m); this.lamps.push(l); s.add(l); this.glows.push(this.pool('#ffcf7a', 0, 0, 0, 3.4, 5.2, false, 0.42)); const a = new Slime({ color: c, gain: 1.35 }); a.scale.setScalar(0.74); s.add(a); this.suspects.push({ s: a, home: new THREE.Vector3(), out: 0, off: false, light: 0 }) })
    this.pool('#ffd99a', 0, 0.03, 1.2, 15, 7, true, 0.34); this.pupil = new Slime({ color: '#9fe070', gain: 1.35 }); this.pupil.scale.setScalar(0.66); this.rumi = new Slime({ color }, true); this.rumi.scale.setScalar(0.66); s.add(this.pupil, this.rumi, this.goo)
    this.spot = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 1.15, 6, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { a: { value: 0 } }, vertexShader: 'varying vec2 u; varying vec3 n, v; void main(){ u = uv; n = normalMatrix * normal; vec4 m = modelViewMatrix * vec4(position,1.); v = -m.xyz; gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec2 u; varying vec3 n, v; uniform float a; void main(){ gl_FragColor = vec4(vec3(1.,.84,.5) * pow(abs(dot(normalize(n), normalize(v))), 1.5) * (.25 + .5 * u.y) * a, 1.); }' })); s.add(this.spot)
  }
  resize(w: number, h: number) {
    const Z = ui.zoom(), low = h < 560; this.wide = w / h > 1.2; const W = this.wide, sx = W ? 2.2 : 1.78, cx = W ? -3.75 : 0, sy = W ? 1.2 : 3.75
    this.suspects.forEach((p, i) => { p.home.set(cx + (i - 1) * sx, sy, -2.3); this.lamps[i].position.set(p.home.x, sy + 2.35, -2.3); this.glows[i].position.set(p.home.x, sy + 0.9, -4.05) }); this.stage.scale.set(sx * 3 + 0.3, sy, 1); this.stage.position.set(cx, 0, -2.3)
    const bx = W ? 2.5 : 0; this.easel.position.set(bx, 0, W ? -0.6 : 0.9); this.easel.scale.setScalar(W ? 1.25 : 0.98); this.pupilHome.set(bx + (W ? 2.45 : 1.85), 0, W ? 0.2 : 1.2); this.rumiHome.set(W ? 0.25 : -1.85, 0, W ? 0.5 : 1.2); this.pupil.position.copy(this.pupilHome); this.rumi.position.copy(this.rumiHome)
    const X = W ? [-7.0, 5.7] : [-2.72, 2.72], pts = [[X[0], 0, 0.5], [X[1], 0, 0.5], [X[0], sy + 1.45, -2.3], [X[1], sy + 1.45, -2.3], ...(W ? [[2.5, 2.9, -0.6]] : [])]
    this.fit(pts, { l: 6, r: w - 6, t: (low ? 66 : 138) * Z, b: h - (low ? 74 : 132) * Z }, new THREE.Vector3(0, W ? 4.2 : 4.6, 17), w, h)
  }
  private speak(i: number, text: string) { text = T(text); this.talker = i < 0 ? this.pupil : this.suspects[i].s; ui.say(i < 0 ? this.name : 'The rule', text); (i < 0 ? this.pupil : this.suspects[i].s).talk(Math.min(2.4, text.length * 0.05)) }
  private name = ''
  private async write(q: string, a: string) { a = T(a); const l = { q, a: '' }; this.board.lines.push(l); this.board.draw(); await this.beat(0.45); this.pupil.kick(3); for (const ch of a) { l.a += ch; this.board.draw(); sound.say(3); await this.beat(0.07) } await this.beat(0.35) }

  async session(set: number): Promise<Session> {
    const cases = CASES[set % CASES.length], lit = [false, false, false, false], rows: { t: string; d: string; on: boolean }[] = []; this.set = set; await document.fonts.load(`700 60px ${FONT}`).catch(() => {})
    for (let q = 0; q < 4; q++) { ui.dots(q, lit, 'Cases'); const r = await this.solve(cases[q], q); lit[q] = r.on; rows.push({ t: `${T(cases[q].who)}: ${T(cases[q].rules[cases[q].truth].says)}`, d: r.d, on: r.on }); ui.dots(q, lit, 'Cases'); ui.drop(); this.talker = null }
    const n = lit.filter(Boolean).length
    return { lanterns: n, show: (isNew, has) => ui.report({ title: n === 4 ? 'Four rules, all caught.' : n ? T('{n} of 4 cases closed.', { n }) : 'The rules got away.', sub: isNew ? 'You can now become a magnifier. Use it outside to see hidden glints.' : has ? 'A wrong answer is a clue.' : 'Close two cases and you can keep the magnifier shape.', rows, line: 'A question that everyone would answer the same way tells you nothing. Even a right answer can hide a wrong rule.', tryIt: 'Before you correct a mistake, ask one more question: one that would come out differently if your guess about the child’s thinking is right.', again: 'New cases' }) }
  }
  private async solve(c: Case, n: number): Promise<{ on: boolean; d: string }> {
    const order = [[1, 0, 2], [2, 1, 0], [0, 2, 1], [1, 2, 0]][(n + this.set) % 4], wrong = c.rules[c.truth].ans(...c.args) // suspects stand in a different order each time
    this.asked = []; this.found = -1; this.who = -1; this.name = c.who; this.board.who = c.who; this.board.lines = []; this.board.draw(); this.pupil.setColor(PUPIL[c.who]); this.pupil.faceName = 'happy'; this.rumi.morph('blob'); this.rumi.faceName = 'happy'; this.suspects.forEach((p) => { p.off = false; p.s.faceName = 'calm'; p.s.glow = 0 })
    ui.ask(c.ask); sound.morph(); this.rumi.talk(1.1); await this.beat(0.9); await this.write(c.show(...c.args), wrong)
    if (n === 0) { await this.tip(T('Not right. It’s {right}. But don’t say it yet: why did {name} get {wrong}?', { right: c.right(...c.args), name: c.who, wrong })); }
    let tap: (i: number) => void = () => {}; ui.tags(order.map((i) => c.rules[i].says), (i) => tap(i)); sound.hand(2); this.suspects.forEach((p) => p.s.kick(5))
    if (n === 0) await this.tip('These three rules are suspects. Each one could give that answer.')
    if (!c.hints) await this.tip('Last case. This time nobody works out the alibis for you.')
    const left = c.cards.map((_, i) => i); if (n % 2) left.reverse(); let guess = -1, clean = true
    for (;;) {
      const fits = fitting(c, this.asked), more = QUESTIONS - this.asked.length; this.phase = more > 0 ? 'ask' : 'accuse'; this.rumi.morph('magnifier', 0.45); this.rumi.faceName = 'curious'
      ui.prompt(more > 0 ? (this.asked.length ? 'One more question, or tap the guilty rule' : 'Which question will tell them apart?') : 'Tap the guilty rule')
      const choice = await this.ask(new Promise<{ card?: number; rule?: number }>((res) => { tap = (i) => res({ rule: order[i] }); if (more > 0) ui.pick(left.map((i) => ({ k: String(i), label: c.card(...c.cards[i]) })), 'cards').then((k) => res({ card: +k })) })); tap = () => {}; ui.prompt(null); document.getElementById('moves')?.remove(); this.phase = 'watch'
      if (choice.rule !== undefined) { // accuse
        const i = choice.rule; sound.tap(); buzz(14)
        if (more > 0 && fits.length > 1 && fits.includes(i)) { await this.tip(this.asked.length ? 'It could be that one. But another rule fits too. Ask one more.' : 'All three fit so far. Hand over a question first.'); continue }
        if (!fits.includes(i)) { clean = false; const k = this.asked.find((k) => c.rules[i].ans(...c.cards[k]) !== c.rules[c.truth].ans(...c.cards[k]))!; sound.flat(); this.suspects[order.indexOf(i)].s.faceName = 'flat'; await this.tip(T('Look at the board. That rule would say “{a}” for {q}.', { a: c.rules[i].ans(...c.cards[k]), q: c.card(...c.cards[k]) })); continue }
        if (fits.length > 1) clean = false; guess = i; break
      }
      const k = choice.card!; left.splice(left.indexOf(k), 1); this.asked.push(k); ui.ask(`${T(c.card(...c.cards[k]))}${T('?')}`.replace(/([?؟])[?؟]/, '$1')); this.rumi.talk(0.9); this.pupil.faceName = 'think'; sound.tap(); await this.beat(0.9); await this.write(c.show(...c.cards[k]), c.rules[c.truth].ans(...c.cards[k])); this.pupil.faceName = 'happy'
      if (!c.hints) { await this.beat(0.3); continue }
      const now = fitting(c, this.asked), truth = c.rules[c.truth].ans(...c.cards[k]); for (let t = 0; t < 3; t++) { const a = c.rules[order[t]].ans(...c.cards[k]), ok = now.includes(order[t]); ui.tag(t, { said: T('Says: {a}', { a }), state: ok ? 'ok' : 'out' }); sound.hand(t); if (!ok && !this.suspects[t].off) { this.suspects[t].off = true; this.suspects[t].s.faceName = 'joy'; this.suspects[t].s.kick(6) } await this.beat(0.34) }
      await this.beat(0.3); const fell = fits.length - now.length, right = truth === c.right(...c.cards[k])
      await this.tip(!fell ? (right ? T('{name} got it right, and all of them would say the same. A right answer can hide a wrong rule.', { name: c.who }) : 'Every rule left says the same. That question told you nothing new.') : now.length === 1 ? 'Only one rule fits everything on the board. Tap it.' : 'One is cleared. Two still fit.')
    }
    // caught: a wrong guess among the ones that still fit gets corrected by the rule itself
    const t = order.indexOf(c.truth); if (guess !== c.truth) { clean = false; sound.close(); await this.tip('A fair guess, but it was a guess. It was this one.') }
    this.found = t; for (let i = 0; i < 3; i++) ui.tag(i, { said: '', state: i === t ? 'it' : 'out' }); this.suspects.forEach((p, i) => { p.off = i !== t; p.s.glow = i === t ? 0.5 : 0 }); this.suspects[t].s.faceName = 'wow'; this.suspects[t].s.kick(7); sound.good(); buzz(24); this.speak(t, c.caught); await this.beat(2.3); await this.beat(1.2, true); ui.say(null); this.talker = null
    ui.ask(c.ask); ui.prompt(T('What will change {name}’s mind?', { name: c.who })); this.phase = 'fix'; const fixes = c.fixes.map((f, i) => ({ f, i })); if ((n + this.set) % 2) fixes.reverse(); else fixes.push(fixes.shift()!)
    const f = c.fixes[+(await this.ask(ui.pick(fixes.map(({ f, i }) => ({ k: String(i), label: f.label })), 'fix')))]; ui.prompt(null); this.phase = 'watch'; this.rumi.morph('blob'); ui.ask(f.rumi); this.rumi.talk(1.4); await this.beat(1.7); this.pupil.faceName = f.effect === 'opens' ? 'curious' : f.effect === 'closes' ? 'flat' : 'calm'
    if (f.pupil) { this.speak(-1, f.pupil); await this.beat(2.6); await this.beat(1.4, true); this.pupil.faceName = 'joy'; this.pupil.kick(7); this.suspects[t].s.faceName = 'sad'; this.suspects[t].off = true; this.found = -1 }
    f.effect === 'opens' ? sound.good() : f.effect === 'closes' ? sound.close() : sound.flat(); await this.beat(0.3); await this.tip(f.coach); const on = clean && f.effect === 'opens'
    if (on) { sound.win(); buzz(30); this.rumi.faceName = 'joy'; this.rumi.kick(6); this.goo.burst(this.pupilHome.clone().add(new THREE.Vector3(0, 1.4, 0)), '#ffc64a', 40, 4.4, 0.09, 7); await this.beat(1.3) }
    return { on, d: on ? (this.asked.length === 1 ? 'Caught with one question, and it changed.' : 'Caught with two questions, and it changed.') : f.effect !== 'opens' ? T('Found, but “{fix}” didn’t change it.', { fix: f.label }) : 'Found by guessing, not by evidence.' }
  }
  update(dt: number) {
    this.run(dt); const t = time.value; this.aim(dt, t)
    this.suspects.forEach((p, i) => { p.out += ((p.off ? 1 : 0) - p.out) * Math.min(1, dt * 5); const s = p.s; s.position.copy(p.home); s.position.z -= p.out * 0.55; s.position.y += p.off ? 0 : Math.abs(Math.sin(t * 1.6 + i * 2)) * 0.03; s.scale.setScalar(0.74 * (1 - p.out * 0.24)); s.rotation.y = Math.sin(t * 0.7 + i) * 0.12; s.leanTo.x = Math.sin(t * 0.9 + i * 2) * 0.05; s.update(dt) })
    this.pupil.rotation.y = -0.35; this.rumi.rotation.y = 0.4; this.pupil.leanTo.x = Math.sin(t * 1.1) * 0.05; this.pupil.update(dt); this.rumi.update(dt); this.goo.tick(dt)
    const m = this.spot.material as THREE.ShaderMaterial; m.uniforms.a.value += ((this.found >= 0 ? 0.55 : 0) - m.uniforms.a.value) * Math.min(1, dt * 4); if (this.found >= 0) this.spot.position.copy(this.suspects[this.found].home).add(new THREE.Vector3(0, 3, 0))
    const gap = this.px(this.suspects[1].home.x, 0, -1.3)[0] - this.px(this.suspects[0].home.x, 0, -1.3)[0]; this.suspects.forEach((p, i) => { const [x, y] = this.px(p.home.x, p.home.y - 0.1, -1.33); ui.tag(i, { x, y, w: Math.min(gap - 6, 210 * ui.zoom()) }) })
    if (this.talker) { const o = this.talker.position, top = this.talker === this.pupil ? 1.2 : 1.35; ui.sayAt(...this.px(o.x, o.y + top, o.z)) }
  }
}
