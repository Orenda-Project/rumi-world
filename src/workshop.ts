import * as THREE from 'three'
import { buzz, sound } from './audio.ts'
import { Kit, arch, lathe, puff, rbox } from './build.ts'
import { TRIES, orders, type Act, type Colour, type Order, type Spot } from './orders.ts'
import { paint } from './paint.ts'
import { Room, type Session } from './room.ts'
import { Slime, time } from './slime.ts'
import { ui } from './ui.ts'

const HEX: Record<Colour, string> = { red: '#ff5f55', yellow: '#ffc933', blue: '#3f9bff' }, B = 0.58, ACT = ['#9fe070', '#ffd36b', '#ff9fc0', '#7fe0c0', '#b9a6ff', '#ffb39a']
interface Block { m: THREE.Mesh; home: THREE.Vector3; q: THREE.Quaternion; on: number } // on = actor whose head it sits on, or -1
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

export class Workshop extends Room {
  blocks: Block[] = []; actors: { s: Slime; home: THREE.Vector3; hop: number }[] = []; private goals = new THREE.Group(); private mats = new THREE.Group(); private basket: THREE.Group; private mat: THREE.Material; private geo = {} as Record<Colour, THREE.BufferGeometry>; private O!: Order; private moves: { t: number; d: number; f: (k: number) => void; res: () => void }[] = []; private size = { w: 1, h: 1 }; private rings: THREE.Mesh[] = []; private panel = false; private count: Partial<Record<Spot, number>> = {}
  constructor(env: THREE.Texture, color: string, hi: boolean) {
    super(); ui.form = 'megaphone'; const s = this.scene; s.environment = env; s.environmentIntensity = 0.45; s.background = new THREE.Color('#0e5f6b'); this.lights(hi, '#c9f4ff', '#2c8f86', '#ffe9c4')
    const k = new Kit(), m = paint({ grain: 0.05, rim: 0.12 }); this.mat = m
    k.add(new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), '#55b5a6', [0, 0, 0]); k.add(new THREE.PlaneGeometry(60, 24), '#1d8792', [0, 12, -4.6], [0, 0, 0], 1, '#8fdcd6'); k.add(rbox(60, 0.34, 0.2, 0.06), '#e9fbf6', [0, 0.17, -4.5])
    k.add(rbox(2.5, 0.14, 0.8, 0.05), '#ffffff', [0, 2.05, -4.1]); for (const x of [-0.95, 0.95]) k.add(rbox(0.1, 0.4, 0.6, 0.03), '#bfe8e6', [x, 1.84, -4.2]) // the shelf
    k.add(new THREE.CircleGeometry(3.3, 64).rotateX(-Math.PI / 2), '#2f9a92', [0, 0.008, 0.2]); k.add(new THREE.RingGeometry(2.95, 3.1, 64).rotateX(-Math.PI / 2), '#a5ecd8', [0, 0.014, 0.2]) // the rug
    k.add(new THREE.SphereGeometry(0.5, 32, 24), '#ff9a1f', [-1.75, 0.5, 5.9], [0, 0, 0], 1, '#fff08a'); k.add(new THREE.TorusGeometry(0.5, 0.045, 8, 40).rotateX(1.1), '#ffffff', [-1.75, 0.5, 5.9]) // a ball
    k.add(lathe([[0, 0], [0.5, 0], [0.56, 0.9], [0.62, 0.95], [0.5, 0.95], [0.46, 0.2], [0, 0.2]], 28), '#5fb4ff', [1.75, 0, 5.9], [0, 0, 0], 1, '#d4efff'); for (let i = 0; i < 5; i++) { const a = i * 1.26, x = 1.75 + Math.cos(a) * 0.22, z = 5.9 + Math.sin(a) * 0.22, c = ['#ff5f55', '#ffc933', '#9fe070', '#ff9fc0', '#ffffff'][i]; k.add(new THREE.CylinderGeometry(0.09, 0.09, 1.3, 8), c, [x, 0.95, z], [Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22]) } // a pot of pencils
    for (const [x, z, r, c] of [[-0.85, 6.5, 0.4, '#ff5f55'], [-0.2, 6.9, 0.9, '#3f9bff']] as [number, number, number, string][]) k.add(rbox(B, B, B, 0.07), c, [x, B / 2, z], [0, r, 0])
    for (let i = 0; i < 27; i++) k.add(rbox(0.06, 1.5, 0.04, 0.01), '#2b9aa2', [(i - 13) * 0.62, 1.05, -4.55]); k.add(rbox(60, 0.12, 0.12, 0.04), '#c9f2ea', [0, 1.8, -4.52])
    for (let i = 0; i < 19; i++) { const u = (i - 9) / 9, f = new THREE.ConeGeometry(0.24, 0.46, 3).rotateX(Math.PI).scale(1, 1, 0.15); k.add(f, ['#ff8f76', '#ffc64a', '#ffffff', '#9fe070'][i % 4], [u * 6.2, 4.15 + Math.cos(u * Math.PI * 3) * -0.22, -4.4]) } // bunting
    for (const x of [-2.55, 2.55, -7.2, 7.2]) { k.add(arch(1.6, 1.9, 0.2), '#ffffff', [x, 1.9, -4.6]); k.add(arch(1.3, 1.62, 0.1), '#a9e4ff', [x, 2.02, -4.4]); k.add(puff(0.4, 3, 0.3, x), '#57bd74', [x, 2.12, -4.12], [0, 0, 0], [1.35, 0.7, 0.35]) }
    for (const [x, c] of [[-4.6, '#ff8f76'], [4.6, '#ffc64a']] as [number, string][]) { k.add(lathe([[0.3, 0], [0.42, 0.5], [0.46, 0.56], [0, 0.56]], 20), c, [x, 0, -3.6]); k.add(puff(0.62, 3, 0.35, x), '#14806a', [x, 1.15, -3.6], [0, 0, 0], 1, '#86d979') }
    const room = new THREE.Mesh(k.geometry(), m); room.receiveShadow = true; s.add(room, this.goals, this.mats, this.goo)
    for (const c of ['red', 'yellow', 'blue'] as Colour[]) this.geo[c] = new Kit().add(rbox(B, B, B, 0.07), HEX[c]).geometry()
    const b = new Kit(); b.add(lathe([[0, 0.02], [0.62, 0.02], [0.66, 0.06], [0.84, 0.66], [0.9, 0.7], [0.84, 0.76], [0.76, 0.7], [0.6, 0.12], [0, 0.12]], 32), '#ff9d7a', [0, 0, 0], [0, 0, 0], 1, '#ffe0b8'); for (let i = 0; i < 3; i++) b.add(new THREE.TorusGeometry(0.69 + i * 0.06, 0.035, 6, 40).rotateX(Math.PI / 2), '#ffffff', [0, 0.2 + i * 0.18, 0]); this.basket = new THREE.Group(); const bm = new THREE.Mesh(b.geometry(), m); bm.castShadow = bm.receiveShadow = true; this.basket.add(bm); s.add(this.basket)
    for (let i = 0; i < 6; i++) { const a = new Slime({ color: ACT[i], gain: 1.35 }); a.scale.setScalar(0.6); if (!i) { const h = new Kit(); h.add(new THREE.TorusGeometry(0.66, 0.06, 8, 32, Math.PI), '#ffffff', [0, 1.1, 0]); for (const x of [-0.7, 0.7]) h.add(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 20).rotateZ(Math.PI / 2), '#1f6f8b', [x, 1.05, 0]); const hm = new THREE.Mesh(h.geometry(), m); hm.name = 'phones'; a.mesh.add(hm) } s.add(a); this.actors.push({ s: a, home: V(0, 0, 0), hop: 0 }) }
    this.rumi = new Slime({ color }, true); this.rumi.scale.setScalar(0.62); s.add(this.rumi)
    this.pool('#ffe2a0', 0, 0.03, 0.2, 9.5, 7.5, true, 0.5); for (const x of [-2.55, 2.55]) this.pool('#cfeeff', x, 2.9, -4.05, 3.6, 4.2, false, 0.3); this.pool('#ffe2a0', 0, 0.03, 6.4, 7.5, 3.6, true, 0.4)
    for (let i = 0; i < 3; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 8, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0 })); r.visible = false; s.add(r); this.rings.push(r) }
  }
  private place(s: Spot, n: number, by = 0): THREE.Vector3 {
    if (s.startsWith('mat')) { const i = +s[3], one = this.O.mats === 1; return V(one ? 0 : 0.55 + (i - 1) * 1.36, 0.06 + B / 2 + n * B, one ? -0.9 : -1.1) }
    if (s === 'basket') return this.basket.position.clone().add(V(Math.cos(n * 2.4) * 0.26, 0.38 + Math.floor(n / 3) * 0.36 + (n % 3) * 0.05, Math.sin(n * 2.4) * 0.26))
    if (s === 'corner') return V(-2.1 + (n % 3) * 0.64, B / 2 + Math.floor(n / 3) * B, -2.9); if (s === 'shelf') return V(-0.66 + (n % 3) * 0.66, 2.12 + B / 2 + Math.floor(n / 3) * B, -4.0)
    if (s === 'head') return V(0, 0.92 + B / 2 + n * B, 0); if (s === 'gone') return V(n % 2 ? 7 : -7, 5 + n * 0.3, -9)
    return V(-2.2 + ((n * 1.7 + by * 0.9) % 4.4), B / 2, -2.4 + ((n * 1.3 + by) % 3.2))
  }
  private setup(o: Order) {
    this.O = o; this.blocks.forEach((b) => this.scene.remove(b.m)); this.goals.clear(); this.goals.visible = true; this.mats.clear(); const many = o.actors > 1
    this.blocks = o.blocks.map((c, i) => { const m = new THREE.Mesh(this.geo[c], this.mat); m.castShadow = m.receiveShadow = true; const n = o.blocks.length, home = V((i - (n - 1) / 2) * 0.86, B / 2, many ? 1.15 : 0.7); m.position.copy(home); this.scene.add(m); return { m, home, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, (i * 1.7) % 0.7 - 0.35, 0)), on: -1 } })
    this.blocks.forEach((b) => b.m.quaternion.copy(b.q)); for (let i = 0; i < o.mats; i++) { const m = new THREE.Mesh(new Kit().add(lathe([[0, 0], [0.62, 0], [0.64, 0.03], [0.6, 0.06], [0, 0.06]], 40), '#fff1d0', [0, 0, 0], [0, 0, 0], 1, '#ffffff').geometry(), this.mat); m.receiveShadow = true; const p = this.place(`mat${i}` as Spot, 0); m.position.set(p.x, 0, p.z); this.mats.add(m) }
    this.basket.visible = !o.mats; this.basket.position.set(many ? 0 : 1.5, 0, many ? -1.7 : -1.3)
    this.actors.forEach((a, i) => { a.s.visible = i < o.actors; a.s.mesh.getObjectByName('phones')?.traverse((x) => (x.visible = !many)); a.home.set(many ? (i - 2.5) * 0.86 : o.mats === 3 ? -2.0 : -1.5, 0, many ? -0.35 : -0.95); a.s.position.copy(a.home); a.s.scale.setScalar(many ? 0.4 : 0.6); a.s.faceName = 'happy'; a.s.look.set(0, 0) }); this.rumi.position.set(-1.75, 0, many ? 3.35 : 3.0)
    // ghosts show the goal
    const ghost = (s: Spot, n: number, c: Colour) => { const g = new THREE.Mesh(new THREE.BoxGeometry(B, B, B), new THREE.MeshBasicMaterial({ color: HEX[c], transparent: true, opacity: 0.28, depthWrite: false })); g.add(new THREE.LineSegments(new THREE.EdgesGeometry(g.geometry), new THREE.LineBasicMaterial({ color: '#ffffff' }))); g.position.copy(this.place(s, n)); this.goals.add(g) }
    if (o.mats === 1) { const d = (o.goal.match(/with (\w+) at/)![1]) as Colour; ghost('mat0', 0, d); const rest = o.blocks.filter((c) => c !== d); ghost('mat0', 1, rest[0]); ghost('mat0', 2, rest[1]) } else if (o.mats === 3) { const c = o.goal.split(' ')[1] as Colour; for (let i = 0; i < 3; i++) ghost(`mat${i}` as Spot, 0, c) }
  }
  private async home() { this.count = {}; const from = this.blocks.map((b) => b.m.position.clone()), fa = this.actors.map((a) => a.s.position.clone()); this.blocks.forEach((b) => { b.on = -1 }); sound.morph(); await this.go(0.6, (k) => { this.blocks.forEach((b, i) => { b.m.visible = true; b.m.position.lerpVectors(from[i], b.home, k); b.m.position.y += Math.sin(k * Math.PI) * 0.9; b.m.quaternion.slerp(b.q, k) }); this.actors.forEach((a, i) => { a.s.position.lerpVectors(fa[i], a.home, k); a.s.faceName = 'happy'; a.s.look.set(0, 0) }) }) }
  private go(d: number, f: (k: number) => void) { this.gate(); return new Promise<void>((res, rej) => { this.exits.add(rej); this.moves.push({ t: 0, d, f, res: () => { this.exits.delete(rej); res() } }) }) }
  private async walk(i: number, to: THREE.Vector3, d: number, b = -1) { const a = this.actors[i], from = a.s.position.clone(), n = Math.max(1, Math.round(from.distanceTo(to) / 0.8)); await this.go(d, (k) => { a.s.position.lerpVectors(from, to, k); a.s.position.y = Math.abs(Math.sin(k * n * Math.PI)) * 0.2; if (k < 1) a.s.leanTo.x = Math.sign(to.x - from.x) * 0.12; else { a.s.leanTo.x = 0; a.s.kick(-2) } if (b >= 0) this.carry(i, b) }); sound.hop(1) }
  private carry(i: number, b: number) { const a = this.actors[i]; this.blocks[b].m.position.copy(a.s.position).add(V(0, a.s.scale.y * 1.72 + B / 2, 0)) }
  private async act(x: Act, pace: number) {
    const a = this.actors[x.by], n = this.count[x.to] ?? 0; this.count[x.to] = n + 1; const goal = this.place(x.to, n, x.by), crash = x.to === 'scatter' && !x.fling
    const stand = x.to === 'head' ? a.s.position.clone() : x.to === 'basket' || crash ? this.basket.position.clone().add(crash ? V((x.by - 2.5) * 0.3, 0, 0.75) : V(this.O.actors > 1 ? 0 : -0.95, 0, this.O.actors > 1 ? 0.95 : 0.5)) : V(goal.x * 0.92 - 0.1, 0, goal.z + 0.75)
    if (x.b < 0) { await this.walk(x.by, stand, 0.55 * pace); const s0 = a.s.position.clone(), top = this.basket.position.clone().add(V(Math.cos(n * 1.9) * 0.3, 0.3 + n * 0.16, Math.sin(n * 1.9) * 0.3)); sound.jump(); await this.go(0.4, (k) => { a.s.position.lerpVectors(s0, top, k); a.s.position.y += Math.sin(k * Math.PI) * 1.1 }); a.s.kick(-6); sound.land(); a.s.faceName = 'joy'; return }
    const bl = this.blocks[x.b]; await this.walk(x.by, V(bl.home.x, 0, bl.home.z - 0.55), 0.34 * pace); a.s.kick(4); sound.tap(); const p0 = bl.m.position.clone(); await this.go(0.16, (k) => { const t = a.s.position.clone().add(V(0, a.s.scale.y * 1.72 + B / 2, 0)); bl.m.position.lerpVectors(p0, t, k) })
    if (x.fling) { a.s.faceName = 'joy'; const s0 = bl.m.position.clone(), far = x.to === 'gone', land = x.to === 'basket' ? this.place('scatter', x.by * 2 + 1, x.by) : goal; a.s.kick(8); sound.jump(); await this.go(far ? 0.5 : 0.45, (k) => { bl.m.position.lerpVectors(s0, land, k); bl.m.position.y += Math.sin(k * Math.PI) * 1.8; bl.m.rotation.set(k * 9, k * 7, 0) }); if (far) bl.m.visible = false; else { bl.m.rotation.set(0, x.by + n, 0); sound.land() } return }
    if (x.to !== 'head') await this.walk(x.by, stand, 0.5 * pace, x.b); const p1 = bl.m.position.clone(), q1 = bl.m.quaternion.clone(), flat = new THREE.Quaternion()
    if (crash) { sound.land(); this.goo.burst(this.basket.position.clone().add(V(0, 0.8, 0)), '#ffffff', 5, 3.4, 0.07); a.s.faceName = 'wow'; a.s.kick(-9); const s0 = a.s.position.clone(), back = s0.clone().add(V((x.by - 2.5) * 0.42, 0, 0.5)); await this.go(0.5, (k) => { bl.m.position.lerpVectors(p1, goal, k); bl.m.position.y += Math.sin(k * Math.PI) * 1.9; bl.m.rotation.set(k * 6, k * 5, 0); a.s.position.lerpVectors(s0, back, k); a.s.position.y = Math.sin(k * Math.PI) * 0.4 }); bl.m.rotation.set(0, x.by, 0); return }
    if (x.to === 'head') { bl.on = n; await this.beat(0.12); return }
    await this.go(0.2, (k) => { bl.m.position.lerpVectors(p1, goal, k); bl.m.position.y += Math.sin(k * Math.PI) * 0.35; bl.m.quaternion.slerpQuaternions(q1, flat, k) }); sound.note(260 + n * 60 + x.b * 20, 0, 0.1, 0.25)
  }
  private async clap() { this.rumi.morph('blob', 0.3); this.rumi.kick(9); sound.note(900, 0, 0.2, 0.08, 'square'); sound.note(950, 0.16, 0.2, 0.08, 'square'); this.goo.burst(this.rumi.position.clone().add(V(0, 1.5, 0)), '#ffd36b', 16, 3, 0.08); buzz(20); await this.beat(0.6) }
  private async perform(o: Order, pick: number[]) {
    const acts = o.run(pick), when = o.clap?.(pick); if (when && when !== 'before') await this.clap()
    if (!acts.length) { this.actors.forEach((a, i) => { a.s.faceName = pick[0] === 0 ? 'unsure' : 'asleep'; a.s.look.set(i < 3 ? 0.16 : -0.16, 0) }); await this.beat(1.8); return }
    const rest = o.actors > 1 ? this.actors.map((_, i) => i).filter((i) => !acts.some((a) => a.by === i)) : []; rest.forEach((i) => (this.actors[i].s.faceName = 'sleepy'))
    const last = Math.max(...acts.map((a) => a.step)); let late: Promise<void> | null = null; if (when === 'before') late = this.beat(0.5).then(() => { this.rumi.faceName = 'wow'; return this.clap() })
    for (let s = 0; s <= last; s++) { const g = acts.filter((a) => a.step === s); await Promise.all(g.map((a) => this.act(a, o.actors > 1 ? 0.8 : acts.length > 4 ? 0.66 : 0.95))); if (o.actors > 1 && g.length === 1 && g[0].b >= 0) void this.walk(g[0].by, this.actors[g[0].by].home, 0.4).catch(() => {}) } if (late) await late
    if ((this.count.mat0 ?? 0) > 4) { const t = acts.map((a) => this.blocks[a.b]), p = t.map((b) => b.m.position.clone()); this.actors[0].s.faceName = 'wow'; await this.go(0.7, (k) => t.forEach((b, i) => { b.m.position.x = p[i].x + Math.sin(k * 14) * 0.03 * i })); await this.go(0.6, (k) => t.forEach((b, i) => { const g = V(0.5 + i * 0.42, B / 2, -1.2 + (i % 3) * 0.6); b.m.position.lerpVectors(p[i], g, k); b.m.position.y = THREE.MathUtils.lerp(p[i].y, g.y, k * k); b.m.rotation.z = -k * 1.57 * (1 + (i % 2)) })); sound.land(); sound.close() }
    await this.beat(0.35)
  }
  async session(set: number): Promise<Session> {
    const list = orders(set), lit = [false, false, false, false], rows: { t: string; d: string; on: boolean }[] = []
    for (let q = 0; q < 4; q++) {
      const o = list[q]; this.setup(o); this.count = {}; ui.dots(q, lit, 'Orders'); this.rumi.morph('blob'); this.rumi.faceName = 'happy'; ui.ask(o.goal); sound.morph(); await this.beat(0.7)
      if (q === 0) { await this.tip('This is Echo. Echo does exactly what you say. Exactly.'); await this.tip('The goal is at the top. Build a sentence that gets Echo there.') } else if (q === 3) await this.tip('Last one: a whole class, and no second chances with crossed-out words.')
      let pick = o.slots.map(() => -1), tries = 0; const bad = new Set<string>(), slots = () => o.slots.map((s, r) => s.map((w, i) => ({ t: w.t, bad: bad.has(`${r}${i}`) })))
      for (;;) {
        this.look(true); this.phase = 'build'; pick = await this.ask(ui.sentence(slots(), o.say, pick)); this.phase = 'watch'; tries++; this.look(false); this.goals.visible = false
        const said = o.say(pick.map((i, r) => o.slots[r][i].t)); this.rumi.morph('megaphone', 0.35); sound.morph(); await this.beat(0.35); ui.ask(`“${said}”`); this.rumi.talk(1.3); this.shout = 1; [0, 1, 2].forEach((i) => sound.note(420 + i * 70, i * 0.1, 0.09, 0.2, 'triangle')); this.actors.forEach((a) => a.s.kick(3)); await this.beat(1.2)
        await this.perform(o, pick); const r = pick.findIndex((i, s) => o.slots[s][i].note); if (r < 0) break
        if (pick.some((i, s) => o.slots[s][i].note)) { this.rumi.morph('blob'); this.rumi.faceName = 'unsure'; sound.flat() } await this.tip(o.slots[r][pick[r]].note!); if (o.hints) bad.add(`${r}${pick[r]}`); await this.home(); this.goals.visible = true; this.rumi.faceName = 'happy'; ui.ask(o.goal)
      }
      lit[q] = tries <= TRIES; rows.push({ t: o.say(pick.map((i, r) => o.slots[r][i].t)), d: tries === 1 ? 'Clear the first time.' : `Took ${tries} goes.`, on: lit[q] }); ui.dots(q, lit, 'Orders'); this.rumi.morph('blob'); this.rumi.faceName = 'joy'; this.actors.forEach((a) => { a.s.faceName = 'joy'; a.s.kick(6) }); sound.win(); buzz(30); this.goo.burst(V(0, 2.4, -1), '#ffc64a', 44, 4.6, 0.1, 7); await this.beat(1.4)
      await this.tip(lit[q] ? ['Which ones, and where. Nothing left to guess.', 'How many, where, and which comes first. That’s a whole plan in one line.', 'You said how many, where, and when to stop.', 'Who, when, what and how. Six pupils, no crash.'][q] : 'You got there. A lantern needs it within two goes.')
    }
    const n = lit.filter(Boolean).length
    return { lanterns: n, show: (isNew, has) => ui.report({ title: n === 4 ? 'Every word landed.' : n ? `${n} of 4 orders clear.` : 'Poor Echo.', sub: isNew ? 'You can now become a megaphone. Shout on the planet and see who jumps.' : has ? 'Echo only ever did what you said.' : 'Get two orders right within two goes and you can keep the megaphone shape.', rows, line: 'Echo never got it wrong. The words did.', tryIt: 'Before an activity, say who, what, how many and when to stop. Then ask one child: “What will you do first?”', again: 'New orders' }) }
  }
  private shout = 0
  private look(panel: boolean) { this.panel = panel; this.frame() }
  resize(w: number, h: number) { this.size = { w, h }; this.frame() }
  private frame() {
    const { w, h } = this.size, Z = ui.zoom(), side = w / h > 1.2, rows = this.O?.slots.length ?? 3, low = h < 560, many = (this.O?.actors ?? 1) > 1, panel = this.panel ? (side ? Math.min(430 * Z, w * 0.5) + 24 : 0) : 0, under = this.panel && !side ? (72 + rows * 51 + 24) * Z : (low ? 92 : 104) * Z
    const pts = [[-2.5, 0, many ? 3.5 : 3.15], [2.6, 0, many ? 1.6 : 1.3], [-2.75, 0, -3], [2.6, 0, -3], ...(this.O?.mats === 1 ? [[0, 2.75, -4]] : [[0, 1.5, -2.6]])]
    this.fit(pts, { l: 10, r: w - panel - 10, t: (low ? 70 : 150) * Z, b: h - under }, V(0, 8.4, 14), w, h)
  }
  update(dt: number) {
    this.run(dt); const t = time.value; for (const m of [...this.moves]) { m.t += dt; const k = Math.min(1, m.t / m.d); m.f(k * k * (3 - 2 * k)); if (k === 1) { this.moves.splice(this.moves.indexOf(m), 1); m.res() } } this.aim(dt, t)
    this.actors.forEach((a, i) => { if (!a.s.visible) return; a.s.rotation.y = Math.sin(t * 0.8 + i * 1.3) * 0.12; a.s.update(dt) }); this.blocks.forEach((b) => { if (b.on >= 0) { const s = this.actors[0].s; b.m.position.copy(s.position).add(V(Math.sin(t * 3) * 0.04 * b.on, s.scale.y * 1.7 + B / 2 + b.on * B, 0)); b.m.rotation.set(0, 0, Math.sin(t * 3) * 0.05) } })
    this.goals.children.forEach((g) => { ((g as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.42 + 0.12 * Math.sin(t * 2.5) })
    this.shout = Math.max(0, this.shout - dt * 0.8); this.rings.forEach((r, i) => { const k = (1 - this.shout) * 1.5 - i * 0.22; r.visible = this.shout > 0 && k > 0 && k < 1; r.position.copy(this.rumi.position).add(V(0.7 + k * 2.4, 1.1, -k * 1.4)); r.lookAt(this.rumi.position.x, 1.1, this.rumi.position.z); r.scale.setScalar(0.5 + k * 1.6); (r.material as THREE.MeshBasicMaterial).opacity = (1 - k) * 0.7 })
    this.rumi.rotation.y = 0.5; this.rumi.update(dt); this.goo.tick(dt)
  }
}
