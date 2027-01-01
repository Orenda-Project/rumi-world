// The animals of Rumi World: where they live, how they move, and drawing only the ones near you.
// One instanced mesh per kind; legs, wings, heads and tails bend in the vertex shader. Behaviour rules are in life-rules.ts.
import * as THREE from 'three'
import { sound } from './audio.ts'
import { ISLE, LAND, R, dirOf, height, roadDist, siteDist } from './ground.ts'
import { T } from './i18n.ts'
import { EXTRA, FOX_TROT, HATCH, KINDS, RABBIT_RUN, asleep, birdsAway, brood, chaseStep, hash, mood, skyDragon, SKY_FOR, SKY_LOOP, starDeer, startles, stroll, warmEgg, type Nature, type Way } from './life-rules.ts'
import { shapes } from './life-shapes.ts'
import { rng } from './noise.ts'
import { paint } from './paint.ts'
import { anyTangent, type Obstacle, type Planet } from './planet.ts'
import { DAY, type Sky } from './sky.ts'
import { time } from './slime.ts'

export interface LifeEvent { kind: string; text: string; fact?: string }
export interface PetState { hatched: boolean }
type Me = { n: THREE.Vector3; pos: THREE.Vector3; form: string; y: number }

/** nature, who sleeps, roaming radius, seconds per stroll, share spent standing, walk and run speed, how close to be noticed, shadow size */
interface Way_ { nature: Nature; when: 'day' | 'night' | 'any'; roam: number; step: number; rest: number; walk: number; run: number; reach: number; shade: number }
const W = (nature: Nature, when: Way_['when'], roam: number, step: number, rest: number, walk: number, run: number, reach: number, shade: number): Way_ => ({ nature, when, roam, step, rest, walk, run, reach, shade })
const GROUND: Record<string, Way_> = {
  rabbit: W('shy', 'day', 2.4, 3.5, 0.55, 2.2, RABBIT_RUN, 4, 0.2), chicken: W('curious', 'day', 1.8, 4, 0.45, 1.4, 2.6, 4, 0.18), cow: W('still', 'day', 1.6, 12, 0.65, 0.7, 1.4, 4.5, 0.5), sheep: W('still', 'day', 1.5, 9, 0.6, 0.8, 1.6, 4.5, 0.34),
  deer: W('shy', 'day', 3, 8, 0.55, 1.6, 4.4, 6, 0.34), fox: W('still', 'day', 3, 6, 0.4, 1.8, FOX_TROT, 5, 0.28), owl: W('still', 'night', 0, 9, 1, 0.5, 1, 5, 0.2),
  seal: W('curious', 'day', 1.4, 7, 0.65, 0.8, 1.6, 4.5, 0.32), snowfox: W('curious', 'day', 3, 6, 0.4, 2, 3, 4.5, 0.28), lizard: W('shy', 'day', 1.8, 4, 0.75, 1.8, 4, 3.4, 0.1), fennec: W('curious', 'day', 2.4, 5, 0.45, 2, 3, 4, 0.26),
  turtle: W('curious', 'day', 1.4, 11, 0.4, 0.4, 0.6, 3.6, 0.28), crab: W('shy', 'day', 1.4, 3, 0.45, 1.5, 2.8, 3.6, 0.18), salamander: W('curious', 'any', 1.8, 5, 0.5, 1, 1.6, 3.6, 0.14), dragonling: W('curious', 'day', 2.2, 5, 0.45, 1.2, 2.2, 5, 0.26), frog: W('shy', 'day', 0.9, 4.5, 0.82, 2.4, 3.4, 4, 0.16), tiger: W('still', 'any', 0, 9, 1, 0.5, 1, 5.5, 0.55),
}
const LIMB = /* glsl */ `vec3 transformed = position; { float ty = aLimb.x; vGl = aGlow;
  if (ty > .5 && ty < 1.5) { float a = sin(aAnim.x + aLimb.y) * aAnim.y; vec2 p = transformed.yz - aLimb.zw; transformed.yz = aLimb.zw + vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); }
  else if (ty > 1.5 && ty < 2.5) { float a = aAnim.w * aLimb.y; vec2 p = transformed.xy - aLimb.zw; transformed.xy = aLimb.zw + vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); }
  else if (ty > 2.5 && ty < 3.5) { float a = aAnim.z; vec2 p = transformed.yz - aLimb.zw; transformed.yz = aLimb.zw + vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); }
  else if (ty > 3.5) transformed.x += (transformed.z - aLimb.w) * sin(uTime * 3.1 + instanceMatrix[3].x * 3.) * .35; }`

function skin() {
  const m = paint({ grain: 0.025, rim: 0.38 }), base = m.onBeforeCompile
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aLimb; attribute float aGlow; attribute vec4 aAnim; varying float vGl;').replace('vec3 transformed = position;', LIMB)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGl;').replace('#include <lights_physical_fragment>', 'totalEmissiveRadiance += vColor.rgb * vGl * .8;\n#include <lights_physical_fragment>')
  }
  m.customProgramCacheKey = () => 'life'
  return m
}

/** one kind of body: filled again every frame with the ones that are near */
class Herd {
  mesh: THREE.InstancedMesh; anim: THREE.InstancedBufferAttribute; n = 0
  constructor(g: THREE.BufferGeometry, m: THREE.Material, readonly max: number, tinted = false) {
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAnim', this.anim)
    this.mesh = new THREE.InstancedMesh(g, m, max); this.mesh.count = 0; this.mesh.visible = false; this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    if (tinted) this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3)
  }
  put(m: THREE.Matrix4, gait = 0, amp = 0, head = 0, flap = 0, tint?: THREE.Color) {
    if (this.n >= this.max) return; const i = this.n++; this.mesh.setMatrixAt(i, m); const a = this.anim.array; a[i * 4] = gait; a[i * 4 + 1] = amp; a[i * 4 + 2] = head; a[i * 4 + 3] = flap
    if (tint) this.mesh.setColorAt(i, tint)
  }
  flush() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = this.anim.needsUpdate = true; if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true } this.n = 0 }
}

/** a patch of ground with its own flat x/z, in units */
class Home {
  e1: THREE.Vector3; e2: THREE.Vector3; obstacles: Obstacle[]; readonly mates: Beast[] = []
  constructor(readonly n: THREE.Vector3, planet: Planet, spin: number, readonly id: number) { this.e1 = anyTangent(n, spin); this.e2 = anyTangent(n, spin + Math.PI / 2); this.obstacles = planet.obstacles.filter((o) => o.n.distanceTo(n) * R < 14) }
  at(x: number, z: number, out: THREE.Vector3) { return out.copy(this.n).addScaledVector(this.e1, x / R).addScaledVector(this.e2, z / R).normalize() }
  x(n: THREE.Vector3) { return n.dot(this.e1) * R }
  z(n: THREE.Vector3) { return n.dot(this.e2) * R }
}
interface Beast { kind: string; herd: string; home: Home; seed: number; i: number; x: number; z: number; ox: number; oz: number; face: number; y: number; vy: number; gait: number; amp: number; head: number; seen: number; size: number; parent?: Beast; burrow?: { x: number; z: number }; hid: number; n: THREE.Vector3; h: number; hx: number; hz: number; lx: number; lz: number; state: number; tint?: THREE.Color }

const UP = new THREE.Vector3(0, 1, 0), TAU = Math.PI * 2
const lerpA = (a: number, b: number, k: number) => a + ((((b - a + Math.PI) % TAU) + TAU) % TAU - Math.PI) * k
const TINTS = ['#ff7f3d', '#ffd21f', '#35d0ff', '#ff5fa2', '#9d7bff', '#4ee08a'].map((c) => new THREE.Color(c))

export class Life extends THREE.Group {
  private herds: Record<string, Herd> = {}; private beasts: Beast[] = []; private frame = 0; private cool = 0; private seen = new Set<string>(); private queue: LifeEvent[] = []
  private m = new THREE.Matrix4(); private vx = new THREE.Vector3(); private vy = new THREE.Vector3(); private vz = new THREE.Vector3(); private p = new THREE.Vector3(); private a = new THREE.Vector3(); private b = new THREE.Vector3(); private way: Way = { x: 0, z: 0, moving: false }
  private eye = new THREE.Vector3(); private edge = 0; private shade!: THREE.InstancedMesh; private shades = 0; private speed = 0; private last = new THREE.Vector3(); private stillFor = 0; private stamp = { kind: '', d: 99 }
  private lines: { herd: string; kind: string; home: Home; rx: number; rz: number; gap: number; v: number; count: number; size: number[] }[] = []
  private flits: { herd: string; home: Home; count: number; r: number; lift: number; when: 'day' | 'night'; reach: number; seed: number }[] = []
  private props: { herd: string; home: Home; x: number; z: number; face: number; size: number; sink: number; n: THREE.Vector3; h: number }[] = []
  private perches: { n: THREE.Vector3; h: number; home: Home; x: number; z: number }[] = []
  private swim!: { fish: Home[]; dolphin: Home; whale: Home }; private crocs: Home[] = []; private flock!: { home: Home; winter: Home; m: number; told: boolean | null }; private stars: Home[] = []; private prints: { n: THREE.Vector3; h: number; face: number; t: number }[] = []; private printAt = 0; private starOn = false
  private egg!: Home; private warm = 0; private pet = { hatched: false, n: new THREE.Vector3(), placed: false, face: 0, y: 0, vy: 0, gait: 0, wait: 0 }

  constructor(private planet: Planet, private hi: boolean) {
    super()
    const g = shapes(hi), mat = skin(), many: Record<string, number> = { drop: 60, z: 24, print: 40, post: 40, fish: 60, butterfly: 30, firefly: 60, rabbit: 24, chick: 16, ember: 24, dragontail: 24 }
    for (const k in g) { const h = new Herd(g[k], mat, many[k] ?? 16, k === 'fish' || k === 'butterfly'); this.herds[k] = h; this.add(h.mesh) }
    const disc = new THREE.CircleGeometry(1, 16); disc.rotateX(-Math.PI / 2)
    this.shade = new THREE.InstancedMesh(disc, new THREE.MeshBasicMaterial({ color: '#08224a', transparent: true, opacity: 0.26, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 96); this.shade.count = 0; this.shade.frustumCulled = false; this.add(this.shade)
    this.populate()
  }

  get petState(): PetState { return { hatched: this.pet.hatched } }
  restore(s: PetState | null | undefined) { this.pet.hatched = !!s?.hatched; this.pet.placed = false }

  // ---- who lives where
  /** only the ground, roads and buildings decide: trees differ between high and low quality, and the animals must not */
  private spot(c: THREE.Vector3, spread: number, lo: number, hi: number, seed: number, road = 2) {
    const rand = rng(seed), n = new THREE.Vector3(); let best = c.clone(), score = -1e9
    for (let t = 0; t < 260; t++) {
      const e1 = anyTangent(c, rand() * TAU), d = (Math.sqrt(rand()) * spread * (1 + t / 260)) / R; n.copy(c).addScaledVector(e1, d).normalize()
      const h = height(n), sd = siteDist(n), rd = roadDist(n)
      // the ground around it should be dry or wet like the middle, and not a cliff
      let rough = 0; for (let k = 0; k < 4; k++) { const q = height(this.a.copy(n).addScaledVector(anyTangent(n, k * 1.57), 1.3 / R).normalize()); rough = Math.max(rough, Math.abs(q - h), q < lo ? 1 : 0) }
      const ok = Math.min(0, h - lo) * 20 + Math.min(0, hi - h) * 20 + Math.min(0, sd - 5) * 3 + Math.min(0, rd - road) * 3 - rough
      if (ok > score) { score = ok; best = n.clone() } if (ok > -0.25) break
    }
    return best
  }
  private home(c: THREE.Vector3, spread: number, lo: number, hi: number, seed: number, road?: number) { return new Home(this.spot(c, spread, lo, hi, seed, road), this.planet, hash(seed) * 6, seed) }
  private beast(kind: string, home: Home, x: number, z: number, o: Partial<Beast> = {}) {
    // numbered inside its own family, so a phone that draws fewer still agrees about the ones it has
    const herd = o.herd ?? kind, young = !!o.parent, i = this.beasts.filter((x) => x.home === home && x.herd === herd && !!x.parent === young).length, seed = home.id * 31 + hash(herd.length * 3.7 + herd.charCodeAt(0) + herd.charCodeAt(1)) * 997 + (young ? 50 : 0) + i * 7.13
    const b: Beast = { kind, herd, home, seed, i, x, z, ox: x, oz: z, face: hash(seed) * TAU, y: 0, vy: 0, gait: 0, amp: 0, head: 0, seen: -9, size: 1, hid: 0, n: home.at(x, z, new THREE.Vector3()), h: 0, hx: 99, hz: 99, lx: x, lz: z, state: 0, ...o }
    this.beasts.push(b); home.mates.push(b); return b
  }
  private band(kind: string, home: Home, count: number, spread: number, o: Partial<Beast> = {}) { return Array.from({ length: this.few(count) }, (_, i) => { const a = i * 2.4 + home.n.x * 9, r = spread * Math.sqrt((i + 0.4) / count); return this.beast(kind, home, Math.cos(a) * r, Math.sin(a) * r, { size: 0.92 + hash(i * 3.3) * 0.18, ...o }) }) }
  private few(k: number) { return this.hi ? k : Math.max(1, Math.ceil(k / 2)) }
  private prop(herd: string, home: Home, x: number, z: number, face = 0, size = 1, sink = 0.02) { const n = home.at(x, z, new THREE.Vector3()), p = { herd, home, x, z, face, size, sink, n, h: Math.max(0, this.planet.ground(n) - R) }; this.props.push(p); return p }

  private populate() {
    const few = (k: number) => this.few(k), M = (th: number, az: number, seed: number) => this.home(dirOf(th, az), 4, 0.35, 2.4, seed)
    // ---- meadow
    for (const [th, az, seed] of [[19, 315, 3], [34, 140, 5], [40, 230, 9]]) { const h = M(th, az, seed), burrow = { x: 1.7, z: -1.2 }, mum = this.band('rabbit', h, 3, 1.6, { burrow, size: 1.35 }); this.prop('burrow', h, burrow.x, burrow.z, Math.atan2(-1.7, 1.2), 1.2); this.beast('rabbit', h, 0.4, 0.4, { parent: mum[0], burrow, size: 1.35 }) }
    for (const [th, az, seed] of [[18, 40, 11], [33, 320, 13], [42, 150, 17]]) { const h = M(th, az, seed); this.flits.push({ herd: 'butterfly', home: h, count: few(5), r: 2.2, lift: 0.75, when: 'day', reach: 3.6, seed }) }
    for (const [th, az, seed] of [[23, 70, 19], [37, 205, 23]]) { const h = M(th, az, seed); this.prop('bloom', h, 0, 0, 0, 1.3); this.prop('bloom', h, 0.9, 0.5, 1, 1.1); this.prop('bloom', h, -0.6, 0.8, 2); this.flits.push({ herd: 'bee', home: h, count: few(5), r: 0.9, lift: 0.5, when: 'day', reach: 3.2, seed }) }
    this.flock = { home: M(22, 238, 29), winter: this.home(LAND.jungle.n, 6, 0.4, 3, 31), m: -1, told: null }
    this.prop('eggs', this.flock.home, 2.1, 1.1, 0, 1.2); this.prop('nest', this.flock.home, -1.9, -1.4, 0, 1.2)
    const farm = this.home(dirOf(36, 55), 5, 0.4, 2.4, 41, 2.6)
    const hens = this.band('chicken', farm, 4, 1.3); this.band('cow', farm, 2, 0.1).forEach((c, i) => { c.ox = c.x = i ? -2.1 : 2.2; c.oz = c.z = i ? 0.9 : -0.6 })
    const ewes = this.band('sheep', farm, 2, 0.1); ewes.forEach((c, i) => { c.ox = c.x = i ? 0.3 : -1.2; c.oz = c.z = i ? -2.2 : -1.8 })
    for (let i = 0; i < few(4); i++) this.beast('chicken', farm, 0.3, 0.3, { herd: 'chick', parent: hens[i % 2 && hens.length > 1 ? 1 : 0], state: i })
    this.beast('sheep', farm, 0, -1.4, { parent: ewes[0] })
    this.prop('eggs', farm, 0.9, 1.9, 0, 1); this.prop('hut', farm, -2.6, -2.6, 0.8)
    // the fence leaves a wide gate toward the landing spot
    const gate = Math.atan2(farm.x(dirOf(0, 0)), farm.z(dirOf(0, 0)))
    for (let i = 0; i < 22; i++) { const a = (i / 22) * TAU; if (Math.abs(lerpA(0, a - gate, 1)) < 0.65) continue; this.prop('post', farm, Math.sin(a) * 4, Math.cos(a) * 4, a, 1.1, 0.06) }
    // ---- forest
    const F = LAND.forest.n
    for (const [k, seed] of [[0, 51], [1, 53]]) { const h = this.home(k ? dirOf(106, 30) : dirOf(92, 44), 6, 0.4, 2.8, seed, 1.4); const d = this.band('deer', h, 3, 2); this.beast('deer', h, 1, 1, { parent: d[0] }) }
    { const h = this.home(F, 7, 0.4, 2.8, 57, 1.4), burrow = { x: -2, z: 1.4 }; this.band('rabbit', h, 3, 1.8, { burrow, size: 1.35 }); this.beast('fox', h, 3.2, -2, { state: 1 }); this.prop('burrow', h, burrow.x, burrow.z, Math.atan2(2, -1.4), 1.2)
      this.flits.push({ herd: 'firefly', home: h, count: few(24), r: 4.5, lift: 0.9, when: 'night', reach: 4, seed: 57 }) }
    { const h = this.home(F, 9, 0.4, 2.8, 61, 1.4); for (let i = 0; i < few(3); i++) { const x = (i - 1) * 1.5, z = (i % 2) * 0.8; this.prop('perch', h, x, z, i, 0.9); this.beast('owl', h, x, z, { y: 1.05, size: 1.15 }) } this.flits.push({ herd: 'firefly', home: h, count: few(16), r: 3.5, lift: 1.1, when: 'night', reach: 4, seed: 61 }) }
    this.flits.push({ herd: 'firefly', home: M(16, 250, 67), count: few(14), r: 3, lift: 0.7, when: 'night', reach: 4, seed: 67 })
    // ---- snow
    const S = LAND.snow.n
    this.lines.push({ herd: 'penguin', kind: 'penguin', home: this.home(dirOf(114, 345), 5, 0.3, 2.2, 71), rx: 2.8, rz: 1.8, gap: 0.65, v: 0.7, count: few(7), size: [1, 1, 1, 1, 1, 1, 0.6] })
    this.band('seal', this.home(dirOf(119, 328), 5, 0.3, 2, 73), 4, 1.8); this.band('snowfox', this.home(S, 6, 0.3, 2.6, 79), 2, 1.2); this.band('seal', this.home(dirOf(108, 356), 4, 0.3, 2, 83), 3, 1.4)
    // ---- desert
    const D = LAND.desert.n
    this.lines.push({ herd: 'camel', kind: 'camel', home: this.home(dirOf(116, 112), 5, 0.5, 2.6, 89), rx: 4.5, rz: 2.6, gap: 1.7, v: 0.75, count: few(5), size: [1, 1.08, 0.95, 1, 0.6] })
    for (const seed of [91, 93]) this.band('lizard', this.home(D, 7, 0.5, 2.6, seed), 3, 1.6, { size: 1.5 })
    this.band('fennec', this.home(dirOf(125, 104), 5, 0.5, 2.6, 97), 3, 1.4)
    // ---- jungle
    const J = LAND.jungle.n, camp = this.home(J, 5, 0.4, 3, 101)
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, x = Math.cos(a) * 2.2, z = Math.sin(a) * 2.2, p = this.prop('perch', camp, x, z, i, 1); this.perches.push({ n: p.n, h: p.h + 1.16, home: camp, x, z }) }
    for (let i = 0; i < few(3); i++) this.beast('monkey', camp, 0, 0, { state: i * 2, size: 1.4 })
    for (let i = 0; i < few(3); i++) this.beast('parrot', camp, 0, 0, { state: i * 2 + 1, size: 1.45 })
    this.band('frog', this.home(J, 7, 0.3, 2.6, 103), 4, 1.5, { size: 1.15 })
    this.beast('tiger', this.home(J, 8, 0.4, 2.6, 107), 0, 0, { size: 1.1 })
    // ---- swamp
    const W_ = LAND.swamp.n
    for (const seed of [109, 113]) { const h = this.home(W_, 5, 0.06, 1, seed, 1); this.band('frog', h, 4, 1.4, { size: 1.15 }) }
    for (const seed of [127, 131]) this.flits.push({ herd: 'dragonfly', home: this.home(W_, 5, -0.4, 0.6, seed, 1), count: few(4), r: 2, lift: 0.6, when: 'day', reach: 4, seed })
    for (const seed of [137, 139]) this.crocs.push(this.home(W_, 5, -0.8, -0.12, seed, 1))
    // ---- sea: fish in the shallows, turtles and crabs on the island's sand
    const sea = (c: THREE.Vector3, spread: number, lo: number, hi: number, seed: number) => this.home(c, spread, lo, hi, seed, 1)
    this.swim = { fish: [sea(ISLE, 8, -1.4, -0.4, 149), sea(ISLE, 8, -1.4, -0.4, 151), sea(LAND.sea.n, 8, -2.6, -0.4, 157), sea(dirOf(95, 222), 5, -2, -0.3, 159)], dolphin: sea(dirOf(105, 226), 5, -3, -1.1, 163), whale: sea(LAND.sea.n, 8, -3.5, -1.5, 167) }
    for (const seed of [173, 179]) { const h = sea(ISLE, 4, 0.12, 1.4, seed); this.band('crab', h, 3, 1.2, { size: 1.2 }); this.band('turtle', h, 2, 1.6, { size: 1.15 }) }
    // ---- lava
    for (const [a, seed] of [[0.6, 181], [3.4, 191]]) this.band('salamander', this.home(LAND.lava.n.clone().addScaledVector(anyTangent(LAND.lava.n, a), 0.2).normalize(), 2.5, 0.6, 5, seed), 4, 1.5, { size: 1.5 })
    { const h = this.home(LAND.lava.n.clone().addScaledVector(anyTangent(LAND.lava.n, 2), 0.22).normalize(), 3, 0.6, 5, 193), mums = this.band('dragonling', h, 3, 1.8, { size: 1.3 }); this.beast('dragonling', h, 0.3, 0.6, { parent: mums[0], size: 1.3 }); this.prop('eggs', h, -1.6, 1.4, 0, 1.6); this.prop('nest', h, 1.7, -1.5, 0, 1.4) }
    this.stars = [[15, 285], [25, 165], [30, 10], [38, 300], [20, 100]].map(([th, az], i) => M(th, az, 201 + i))
    this.egg = this.home(dirOf(12, 60), 0.6, 0.35, 2.4, 199, 0.8)
  }

  // ---- drawing helpers
  /** is this spot on our side of the horizon and near enough to matter? */
  private near(n: THREE.Vector3, reach = 30) { return n.dot(this.eye) > (reach > 30 ? this.edge - 0.08 : this.edge) }
  private heading(home: Home, face: number, n: THREE.Vector3) { this.vz.copy(home.e1).multiplyScalar(Math.sin(face)).addScaledVector(home.e2, Math.cos(face)); return this.vz.addScaledVector(n, -this.vz.dot(n)).normalize() }
  /** stand a body at height `r` above sea level, facing vz. pitch dips the nose */
  private pose(n: THREE.Vector3, r: number, size: number, pitch = 0, roll = 0, sy = 1) {
    const x = this.vx.crossVectors(n, this.vz), y = this.vy.copy(n), z = this.vz
    if (pitch) { const c = Math.cos(pitch), s = Math.sin(pitch); this.b.copy(z); z.multiplyScalar(c).addScaledVector(y, -s); y.multiplyScalar(c).addScaledVector(this.b, s) }
    if (roll) { const c = Math.cos(roll), s = Math.sin(roll); this.b.copy(x); x.multiplyScalar(c).addScaledVector(y, s); y.multiplyScalar(c).addScaledVector(this.b, -s) }
    this.m.makeBasis(x, y, z); const e = this.m.elements; for (let i = 0; i < 3; i++) { e[i] *= size; e[4 + i] *= size * sy; e[8 + i] *= size }
    return this.m.setPosition(this.p.copy(n).multiplyScalar(R + r))
  }
  private shadow(n: THREE.Vector3, h: number, size: number) {
    if (this.shades >= 96) return; stand(n, this.vx, this.vy, this.vz); this.m.makeBasis(this.vx, this.vy, this.vz); const e = this.m.elements; for (let i = 0; i < 3; i++) { e[i] *= size; e[8 + i] *= size }
    this.m.setPosition(this.p.copy(n).multiplyScalar(R + h + 0.04)); this.shade.setMatrixAt(this.shades++, this.m)
  }
  private zzz(n: THREE.Vector3, r: number, seed: number) {
    for (let i = 0; i < 2; i++) { const k = (time.value * 0.45 + hash(seed) + i * 0.5) % 1; this.vz.copy(this.eye).addScaledVector(n, -this.eye.dot(n)).normalize(); const m = this.pose(n, r + k * 0.5, 0.55 + k * 0.6); const e = m.elements; e[12] += this.vx.x * k * 0.25; e[13] += this.vx.y * k * 0.25; e[14] += this.vx.z * k * 0.25; this.herds.z.put(m) }
  }
  private drop(n: THREE.Vector3, r: number, size: number) { this.vz.copy(this.eye).addScaledVector(n, -this.eye.dot(n)).normalize(); this.herds.drop.put(this.pose(n, r, Math.max(0.2, size))) }
  /** remember the closest kind we have not met yet */
  private notice(kind: string, n: THREE.Vector3, me: Me, reach: number) { if (this.seen.has(kind) || me.y > 3) return; const d = n.distanceTo(me.n) * R; if (d < reach && d / reach < this.stamp.d) { this.stamp.d = d / reach; this.stamp.kind = kind } }
  private say(kind: string, text?: string) { const k = KINDS.find((x) => x.id === kind)!; this.queue.push({ kind, text: T(text ?? k.does), fact: text ? undefined : T(k.fact) }) }

  // ---- every frame
  tick(dt: number, me: Me, eye: THREE.Vector3, sky: Sky): LifeEvent | null {
    const t = sky.t, night = sky.now.night, season = sky.now.season, young = brood(season); this.frame++; this.cool -= dt
    const len = eye.length(); this.eye.copy(eye).divideScalar(len); this.edge = Math.cos(Math.min(0.68, Math.acos(Math.min(1, R / len)) + Math.acos(R / (R + 2.5))))
    const moved = this.frame > 1 ? this.last.distanceTo(me.n) * R : 0; this.last.copy(me.n); this.speed += ((moved > 3 ? 0 : moved / Math.max(dt, 1e-3)) - this.speed) * Math.min(1, dt * 8); this.stillFor = this.speed < 0.4 && me.y < 0.4 ? this.stillFor + dt : 0
    this.shades = 0; this.stamp.d = 99; this.stamp.kind = ''
    if (len < R * 1.6) {
      for (const p of this.props) { if (!this.near(p.n)) continue; if ((p.herd === 'eggs' && !young.eggs) || (p.herd === 'nest' && young.eggs)) { if (p.herd === 'eggs') this.put('nest', p, 0); continue } this.put(p.herd, p, 0) }
      this.chase(dt, t, night, me)
      for (const b of this.beasts) this.animal(b, dt, t, night, young.baby, me)
      for (const l of this.lines) this.line(l, t, night, me)
      for (const f of this.flits) this.flit(f, t, night, season, me)
      this.birds(dt, t, night, season, young.baby, me)
      this.sea(t, me); this.croc(t, me); this.star(dt, t, sky, me); this.dragon(t, me); this.petting(dt, me)
    }
    for (const k in this.herds) this.herds[k].flush()
    this.shade.count = this.shades; this.shade.visible = this.shades > 0; this.shade.instanceMatrix.needsUpdate = true
    const q = this.queue.shift(); if (q) { this.seen.add(q.kind); this.cool = 5; return q }
    if (this.stamp.kind && this.cool <= 0) { this.say(this.stamp.kind); const e = this.queue.shift()!; this.seen.add(e.kind); this.cool = 5; return e }
    return null
  }
  private put(herd: string, p: { home: Home; face: number; n: THREE.Vector3; h: number; size: number; sink: number }, head: number) { this.heading(p.home, p.face, p.n); this.herds[herd].put(this.pose(p.n, p.h - p.sink, p.size), 0, 0, head) }

  /** the fox picks a rabbit now and then; the rabbit always gets home first */
  private chase(dt: number, t: number, night: number, me: Me) {
    for (const f of this.beasts) {
      if (f.kind !== 'fox') continue; f.state = 0; if (night > 0.6 || f.home.n.dot(this.eye) < this.edge) continue
      const cycle = Math.floor(t / 16); if (t % 16 > 8) continue
      const prey = this.beasts.filter(this.isPrey(f)), r = prey[(cycle % 3) % prey.length]; if (!r?.burrow || f.home.n.distanceTo(me.n) * R < 2) continue
      const fox = { x: f.x, z: f.z }, rab = { x: r.x, z: r.z }; chaseStep(fox, rab, r.burrow, dt); f.x = fox.x; f.z = fox.z; r.x = rab.x; r.z = rab.z; f.state = 1; r.state = 1
    }
  }
  private preyCache = new Map<Beast, (b: Beast) => boolean>()
  private isPrey(f: Beast) { let p = this.preyCache.get(f); if (!p) this.preyCache.set(f, (p = (b) => b.kind === 'rabbit' && b.home === f.home)); return p }

  private animal(b: Beast, dt: number, t: number, night: number, baby: number, me: Me) {
    if (b.kind === 'monkey' || b.kind === 'parrot') return this.percher(b, t, night, me)
    if (!this.near(b.n)) { b.state = 0; return }
    const o = GROUND[b.kind], home = b.home, fresh = b.seen < this.frame - 1; b.seen = this.frame
    const small = !!b.parent; if (small && !baby) return
    const size = b.size * (small ? (b.herd === 'chick' ? 0.75 + baby * 0.4 : baby) : 1)
    const px = home.x(me.n), pz = home.z(me.n), dist = Math.hypot(px - b.x, pz - b.z), sleeping = asleep(o.when, night) && !startles(me.form, dist)
    const md = mood(o.nature, { dist, speed: this.speed, form: me.form, sleeping }), chased = b.state === 1 && (b.kind === 'fox' || b.kind === 'rabbit')
    // where it would like to be
    let tx = b.x, tz = b.z, v = o.walk, moving = false
    if (b.parent) { const p = b.parent, k = 0.55 + (b.state % 2) * 0.3; tx = p.x - Math.sin(p.face) * k + Math.sin(b.seed) * 0.25; tz = p.z - Math.cos(p.face) * k + Math.cos(b.seed) * 0.25; v = o.walk * 1.5 }
    else if (md !== 'sleep') { stroll(b.seed, t, o.roam, o.step, o.rest, this.way); tx = b.ox + this.way.x; tz = b.oz + this.way.z }
    if (md === 'flee') { v = o.run; if (b.burrow) { tx = b.burrow.x; tz = b.burrow.z + 0.15 } else { const k = 3 / (dist || 1); tx = b.x + (b.x - px) * k; tz = b.z + (b.z - pz) * k; const far = Math.hypot(tx - b.ox, tz - b.oz); if (far > 7) { tx = b.ox + ((tx - b.ox) * 7) / far; tz = b.oz + ((tz - b.oz) * 7) / far } } }
    else if (md === 'come' && Math.hypot(px - b.ox, pz - b.oz) < 11) { const keep = b.kind === 'cow' || b.kind === 'tiger' ? 2.2 : 1.35 + (b.i % 3) * 0.25, k = Math.max(0, dist - keep) / (dist || 1); tx = b.x + (px - b.x) * k; tz = b.z + (pz - b.z) * k; v = o.walk * 1.4 }
    if (b.kind === 'tiger') { tx = b.ox; tz = b.oz }
    if (fresh) { b.x = tx; b.z = tz }
    if (!chased) {
      const dx = tx - b.x, dz = tz - b.z, d = Math.hypot(dx, dz)
      if (d > 0.04) { const s = Math.min(d, v * dt) / d, nx = b.x + dx * s, nz = b.z + dz * s; b.x = nx; b.z = nz; moving = d > 0.08 }
    } else moving = true
    // not through trees, and not through the player
    home.at(b.x, b.z, this.a)
    for (const ob of home.obstacles) { const d = ob.n.distanceTo(this.a) * R, m = ob.r + 0.25 * size; if (d < m && d > 1e-3) { const k = (m - d) / d; b.x += (b.x - home.x(ob.n)) * k; b.z += (b.z - home.z(ob.n)) * k } }
    if (dist < 0.9 && dist > 1e-3 && !b.burrow) { const k = (0.9 - dist) / dist; b.x += (b.x - px) * k; b.z += (b.z - pz) * k }
    // nor through each other, when they all crowd round to see you
    if (!chased && !b.burrow) for (const q of home.mates) { if (q === b || q.seen < this.frame - 1 || !q.parent !== !b.parent) continue; const dx = b.x - q.x, dz = b.z - q.z, d = Math.hypot(dx, dz), m = o.shade * (b.size + q.size) * 0.9; if (d < m && d > 1e-3) { const k = ((m - d) / d) * 0.5; b.x += dx * k; b.z += dz * k } }
    home.at(b.x, b.z, b.n)
    if (Math.abs(b.x - b.hx) + Math.abs(b.z - b.hz) > 0.06 || fresh) { b.hx = b.x; b.hz = b.z; const h = this.planet.ground(b.n) - R; if (h < -0.1 && !fresh) { b.x = b.ox; b.z = b.oz } b.h = Math.max(-0.06, h) }
    // face the way it runs or walks; standing still, look at whoever came
    const mx = tx - b.x, mz = tz - b.z
    const want = chased ? Math.atan2(b.x - b.lx, b.z - b.lz) : moving && Math.hypot(mx, mz) > 0.08 ? Math.atan2(mx, mz) : dist < 5.5 && md !== 'sleep' ? Math.atan2(px - b.x, pz - b.z) : b.face
    if (!chased || Math.abs(b.x - b.lx) + Math.abs(b.z - b.lz) > 0.005) b.face = lerpA(b.face, want, Math.min(1, dt * (moving ? 9 : 4)))
    b.lx = b.x; b.lz = b.z
    // jumping
    const perch = b.kind === 'owl' ? 1.05 : 0
    if (perch && dist < 9) b.face = lerpA(b.face, Math.atan2(px - b.x, pz - b.z), Math.min(1, dt * 3))
    if (startles(me.form, dist) && !b.vy && b.y <= perch + 0.01) b.vy = 3.4 + (b.i % 3) * 0.4
    if (b.vy || b.y > perch) { b.vy -= 12 * dt; b.y += b.vy * dt; if (b.y <= perch) { b.y = perch; b.vy = 0 } }
    const hopper = b.kind === 'rabbit' || b.kind === 'frog'
    b.amp += ((moving ? (hopper ? 0.9 : 0.62) : 0) - b.amp) * Math.min(1, dt * 10); if (moving) b.gait += dt * (b.kind === 'cow' ? 5 : b.kind === 'deer' ? 7 : 11) * Math.max(1, v / 2)
    // bunnies and frogs hop; sleepers lie down
    const hop = moving && hopper ? Math.abs(Math.sin(b.gait * 0.8)) * 0.22 : 0
    const hidden = !!b.burrow && (md === 'flee' || chased) && Math.hypot(b.x - b.burrow.x, b.z - b.burrow.z) < 0.4; b.hid += ((hidden ? 1 : 0) - b.hid) * Math.min(1, dt * 8); if (b.hid > 0.93) return
    const rest = md === 'sleep' || (b.kind === 'tiger' && b.state !== 2)
    const grazes = b.kind === 'cow' || b.kind === 'sheep' || b.kind === 'deer' || b.kind === 'chicken', peck = grazes && !moving && md === 'calm' && dist > 4 && Math.sin(t * 0.5 + b.seed) > -0.2
    let head = rest ? 0.3 : peck ? (b.kind === 'chicken' ? 0.65 + 0.35 * Math.max(0, Math.sin(t * 9 + b.seed)) : b.kind === 'deer' ? 0.95 : 0.6) : 0, flap = 0, sit = rest ? (b.kind === 'cow' ? 0.3 : b.kind === 'deer' ? 0.42 : b.kind === 'tiger' ? 0.2 : b.kind === 'owl' || b.kind === 'salamander' ? 0 : 0.07) : 0
    if (b.kind === 'seal' && !moving && !rest && Math.sin(t * 0.8 + b.seed) > 0.55) flap = 0.5 + Math.sin(t * 13) * 0.55
    if (b.kind === 'chicken' && (b.vy || md === 'flee')) flap = 0.6 + Math.sin(t * 24) * 0.7
    if (b.kind === 'owl') { flap = b.vy ? Math.sin(t * 22) : 0; head = rest ? 0.25 : 0 }
    if (b.kind === 'frog') { const c = Math.sin(t * 2.2 + b.seed * 3); if (!rest && c > 0.93 && dist < 9) { head = -0.25; if (b.state !== 3) { b.state = 3; sound.note(170 + (b.i % 5) * 35, 0, 0.035, 0.16, 'triangle') } } else if (b.state === 3) b.state = 0 }
    if (b.kind === 'dragonling') {
      flap = rest ? -0.5 : b.vy || md === 'come' ? Math.sin(t * 16) * 0.8 : Math.sin(t * 3 + b.seed) * 0.3
      // a little puff of warm sparks now and then; they burn nothing
      const u = (t * 0.22 + hash(b.seed)) % 1
      if (!rest && u < 0.22) {
        const k = u / 0.22, fx = Math.sin(b.face), fz = Math.cos(b.face)
        for (let j = 0; j < 4; j++) { const d = (0.45 + k * 0.5 + j * 0.06) * size; home.at(b.x + fx * d, b.z + fz * d, this.a); this.heading(home, b.face, this.a); this.herds.ember.put(this.pose(this.a, b.h + b.y + (0.5 + k * 0.4 + Math.sin(j * 2.1) * 0.08) * size, (1 - k) * (1 + j * 0.15))) }
      }
    }
    if (b.kind === 'tiger') {
      const rushed = dist < 4.5 && this.speed > 2.6, calm = dist < 4 && this.stillFor > 1.2
      if (rushed && b.state !== 2) { b.state = 2; sound.slide(130, 70, 0.7, 0.14, 'sawtooth'); this.say('tiger', EXTRA.growl) } else if (b.state === 2 && (dist > 6 || this.stillFor > 2)) b.state = 0
      if (calm && b.state === 0) { b.state = 4; this.say('tiger', EXTRA.calm) } else if (b.state === 4 && dist > 7) b.state = 0
      if (b.state === 2) { head = -0.22 + Math.sin(t * 30) * 0.04; sit = 0 } else if (b.state === 4) head = -0.06
      b.face = lerpA(b.face, dist < 6 ? Math.atan2(px - b.x, pz - b.z) : b.face, Math.min(1, dt * 2))
    }
    this.heading(home, b.face + (b.kind === 'crab' && moving ? Math.PI / 2 : 0), b.n)
    const squash = rest ? 1 + Math.sin(t * 2 + b.seed) * 0.025 : 1
    this.herds[b.herd].put(this.pose(b.n, b.h + b.y + hop - sit - b.hid * 0.5, size, hop ? Math.cos(b.gait * 0.8) * 0.25 : 0, 0, squash), b.gait, rest ? 0 : b.amp, head, flap)
    if (!perch) this.shadow(b.n, b.h, o.shade * size * (1 - b.hid) / (1 + b.y))
    if (rest && (asleep(o.when, night) || b.kind === 'tiger' && b.state === 0)) this.zzz(b.n, b.h + b.y - sit + (b.kind === 'cow' || b.kind === 'deer' || b.kind === 'tiger' ? 1.15 : 0.65) * size, b.seed)
    this.notice(b.herd === 'chick' ? 'chicken' : b.kind, b.n, me, o.reach)
  }

  /** monkeys and parrots move from perch to perch */
  private percher(b: Beast, t: number, night: number, me: Me) {
    if (!this.near(b.home.n)) return
    const parrot = b.kind === 'parrot', N = this.perches.length, sleep = night > 0.6, u = t / (parrot ? 7 : 5) + b.state * 0.37, k = sleep ? 0 : Math.floor(u), from = this.perches[(b.state + k) % N], to = this.perches[(b.state + k + 1) % N]
    const dur = parrot ? 0.36 : 0.22, f = sleep ? 0 : Math.max(0, (u - k - (1 - dur)) / dur), x = from.x + (to.x - from.x) * f, z = from.z + (to.z - from.z) * f, home = from.home
    home.at(x, z, b.n); const px = home.x(me.n), pz = home.z(me.n), dist = Math.hypot(px - x, pz - z), jump = startles(me.form, dist) ? Math.abs(Math.sin(t * 7 + b.i)) * 0.5 : 0
    const y = from.h + (to.h - from.h) * f + Math.sin(f * Math.PI) * (parrot ? 1.1 : 0.7) + jump
    this.heading(home, f > 0 ? Math.atan2(to.x - from.x, to.z - from.z) : Math.atan2(px - x, pz - z), b.n)
    this.herds[b.kind].put(this.pose(b.n, y, b.size), f * 20, f > 0 ? 1.2 : 0, sleep ? 0.3 : Math.sin(t * 3 + b.i) * 0.07, f > 0 || jump ? Math.sin(t * (parrot ? 20 : 9)) * 0.9 : parrot ? -1.05 : 0)
    if (sleep) this.zzz(b.n, y + 0.75, b.seed)
    if (parrot && f > 0 && b.hid === 0 && dist < 8) { b.hid = 1; sound.slide(900, 1300, 0.12, 0.025, 'square') } else if (!f) b.hid = 0
    this.notice(b.kind, b.n, me, 5.5)
  }

  /** penguins and camels walk one behind the other round a loop */
  private line(l: Life['lines'][number], t: number, night: number, me: Me) {
    if (!this.near(l.home.n)) return
    const sleep = night > 0.6, w = l.v / ((l.rx + l.rz) / 2), penguin = l.herd === 'penguin', slideAt = (a: number) => penguin && !sleep && Math.sin(a * 1) > 0.72
    const now = sleep ? 1.3 : t * w
    for (let i = 0; i < l.count; i++) {
      const a = now - (i * l.gap) / ((l.rx + l.rz) / 2), x = Math.cos(a) * l.rx, z = Math.sin(a) * l.rz, size = l.size[i % l.size.length]
      l.home.at(x, z, this.a); const n = this.a, h = Math.max(-0.05, this.planet.ground(n) - R), face = Math.atan2(-Math.sin(a) * l.rx, Math.cos(a) * l.rz), slide = slideAt(a)
      const px = l.home.x(me.n), pz = l.home.z(me.n), dist = Math.hypot(px - x, pz - z), jump = startles(me.form, dist) ? Math.abs(Math.sin(t * 8 + i)) * 0.4 : 0
      this.heading(l.home, dist < 2.5 || sleep && dist < 5 ? Math.atan2(px - x, pz - z) : face, n)
      const roll = penguin && !slide && !sleep ? Math.sin(t * 7 + i * 2) * 0.16 : 0
      this.herds[l.herd].put(this.pose(n, h + jump + (slide ? 0.2 * size : 0) - (sleep && !penguin ? 0.5 * size : 0), size, slide ? 1.4 : 0, roll), t * (penguin ? 9 : 3.6) + i, sleep || slide ? 0 : 0.55, sleep ? 0.35 : slide ? -1 : 0, penguin ? (slide ? 1.2 : Math.max(0, Math.sin(t * 7 + i)) * 0.35 + (jump ? 1 : 0)) : 0)
      this.shadow(n, h, (penguin ? 0.26 : 0.55) * size)
      if (sleep && i % 2 === 0) this.zzz(n, h + (penguin ? 1 : 1.5) * size, i * 7 + 3)
      this.notice(l.kind, n, me, penguin ? 4.5 : 6)
    }
  }

  private flit(f: Life['flits'][number], t: number, night: number, season: string, me: Me) {
    if (f.when === 'day' ? night > 0.5 || (f.herd !== 'dragonfly' && season === 'winter') : night < 0.5) return
    if (!this.near(f.home.n)) return
    const bee = f.herd === 'bee', fly = f.herd === 'firefly', dragon = f.herd === 'dragonfly'
    const px = f.home.x(me.n), pz = f.home.z(me.n), heart = me.form === 'heart' && Math.hypot(px, pz) < 8, base = Math.max(0, this.planet.ground(f.home.n) - R)
    for (let i = 0; i < f.count; i++) {
      const s = f.seed + i * 13.7, sp = bee ? 2.2 : fly ? 0.35 : dragon ? 1.1 : 0.7
      const at = (u: number) => { const x = Math.sin(u * sp * (0.7 + hash(s)) + s) * f.r * (0.45 + hash(s + 1) * 0.55) + Math.sin(u * sp * 2.3 + s) * 0.25, z = Math.cos(u * sp * (0.5 + hash(s + 2)) + s * 2) * f.r * (0.45 + hash(s + 3) * 0.55); return [x, z] }
      // dragonflies stop dead and then dart
      const u = dragon ? Math.floor(t * 0.8 + hash(s)) + Math.min(1, ((t * 0.8 + hash(s)) % 1) * 2.6) : t
      let [x, z] = at(u); const [x2, z2] = at(u + 0.08)
      if (heart) { x = px + Math.cos(t * 1.4 + i * 1.7) * (0.7 + (i % 3) * 0.2); z = pz + Math.sin(t * 1.4 + i * 1.7) * (0.7 + (i % 3) * 0.2) }
      f.home.at(x, z, this.a); const jump = startles(me.form, Math.hypot(px - x, pz - z)) ? 0.8 : 0, y = base + f.lift + Math.sin(t * (bee ? 7 : 1.7) + s) * (bee ? 0.07 : 0.22) + hash(s + 4) * 0.35 + jump
      this.heading(f.home, heart ? -t * 1.4 - i * 1.7 : Math.atan2(x2 - x, z2 - z), this.a)
      const flap = Math.sin(t * (fly ? 30 : bee || dragon ? 42 : 13) + s) * (bee ? 0.6 : dragon ? 0.35 : 0.95) + (f.herd === 'butterfly' ? 0.35 : 0)
      const glow = fly ? 0.7 + 0.5 * Math.max(0, Math.sin(t * 2.6 + s * 5)) : 1
      this.herds[f.herd].put(this.pose(this.a, y, (bee ? 1.25 : dragon ? 1.2 : 1.1) * glow), 0, 0, 0, flap, f.herd === 'butterfly' ? TINTS[(i + f.seed) % TINTS.length] : undefined)
    }
    f.home.at(0, 0, this.a); this.notice(f.herd === 'firefly' ? 'firefly' : f.herd, this.a, me, f.reach)
  }

  /** the flock circles, lands to peck, and spends the winter in the jungle */
  private birds(dt: number, t: number, night: number, season: string, baby: number, me: Me) {
    const F = this.flock, away = birdsAway(season as never), to = away ? 1 : 0
    if (F.m < 0) F.m = to; F.m += Math.max(-dt / 16, Math.min(dt / 16, to - F.m))
    if (F.home.n.distanceTo(me.n) * R < 16 && F.told !== away) { if (away) this.say('bird', EXTRA.leave); else if (F.told) this.say('bird', EXTRA.back); F.told = away }
    const moving = F.m > 0.001 && F.m < 0.999, home = F.m < 0.5 ? F.home : F.winter
    const centre = this.b.copy(F.home.n).lerp(F.winter.n, F.m).normalize().clone()
    if (!this.near(centre, 45)) return
    const count = this.hi ? 9 : 5, cyc = (t % 26) / 26, up = night > 0.6 ? 0 : moving ? 1 : cyc < 0.5 ? Math.min(1, cyc * 10, (0.5 - cyc) * 10) : 0
    const px = home.x(me.n), pz = home.z(me.n), scare = !moving && (startles(me.form, Math.hypot(px, pz)) || (this.speed > 2.5 && Math.hypot(px, pz) < 2.5)) ? 1 : 0
    const h = Math.max(0, this.planet.ground(centre) - R), air = Math.max(up, scare)
    for (let i = 0; i < count; i++) {
      const a = t * 0.9 + i * 0.52, gx = Math.cos(i * 2.4) * (0.45 + i * 0.16), gz = Math.sin(i * 2.4) * (0.45 + i * 0.16)
      const x = gx * (1 - air) + Math.cos(a) * (2.6 + (i % 3) * 0.4) * air, z = gz * (1 - air) + Math.sin(a) * (2.6 + (i % 3) * 0.4) * air
      if (moving) this.b.copy(centre).addScaledVector(F.home.e1, gx / R * 1.6).addScaledVector(F.home.e2, gz / R * 1.6).normalize(); else home.at(x, z, this.b)
      this.a.copy(this.b); const gh = air > 0.05 ? h : Math.max(0, this.planet.ground(this.a) - R), y = gh + air * (2 + (i % 4) * 0.18) + Math.sin(F.m * Math.PI) * 5
      this.heading(home, moving ? Math.atan2(home.x(F.winter.n) || 1, home.z(F.winter.n)) : air > 0.05 ? Math.atan2(-Math.sin(a), Math.cos(a)) : Math.atan2(px - x, pz - z), this.a)
      const peck = air < 0.05 && night < 0.6 ? Math.max(0, Math.sin(t * 5 + i * 2.3)) * 0.8 : 0
      const young = i >= count - 2 ? (baby || 0.9) : 1; if (i >= count - 2 && !baby) continue
      this.herds.bird.put(this.pose(this.a, y, 1.05 * young), t * 8 + i, 0, peck, air > 0.05 ? Math.sin(t * 15 + i) * 0.85 : -1.1)
      if (air < 0.5) this.shadow(this.a, gh, 0.13 * young)
      if (night > 0.6 && i % 3 === 0) this.zzz(this.a, y + 0.55, i)
    }
    this.notice('bird', centre, me, 5)
  }

  private sea(t: number, me: Me) {
    const S = this.swim
    for (let k = 0; k < S.fish.length; k++) {
      const home = S.fish[k]; if (!this.near(home.n)) continue
      const px = home.x(me.n), pz = home.z(me.n), count = this.hi ? 12 : 6
      for (let i = 0; i < count; i++) {
        const a = t * 0.55 + i * (TAU / 12) * 0.8 + k, r = 1 + hash(i + k * 20) * 0.9; let x = Math.cos(a) * r, z = Math.sin(a) * r
        const d = Math.hypot(x - px, z - pz); if (d < 2 && me.form !== 'heart') { const push = (2 - d) / (d || 1); x += (x - px) * push; z += (z - pz) * push }
        home.at(x, z, this.a); this.heading(home, Math.atan2(-Math.sin(a), Math.cos(a)), this.a)
        this.herds.fish.put(this.pose(this.a, -0.09 + Math.sin(t * 2 + i) * 0.04, 1.15), 0, 0, 0, 0, TINTS[(i + k * 2) % TINTS.length])
      }
      this.notice('fish', home.n, me, 6)
    }
    const D = S.dolphin
    if (this.near(D.n, 45)) for (let i = 0; i < (this.hi ? 3 : 2); i++) {
      const u = t / 5.5 + i * 0.16, f = (u % 1) / 0.34, a = t * 0.22 + i * 0.35, r = 3.4 + i * 0.5
      D.at(Math.cos(a) * r, Math.sin(a) * r, this.a); this.heading(D, Math.atan2(-Math.sin(a), Math.cos(a)), this.a)
      if (f < 1) { this.herds.dolphin.put(this.pose(this.a, -0.55 + Math.sin(f * Math.PI) * 2, 1, -Math.cos(f * Math.PI) * 0.95)); this.notice('dolphin', this.a, me, 12) }
      else this.herds.dolphin.put(this.pose(this.a, -0.42, 0.9))
      for (const edge of [0.06, 0.94]) { const k = f - edge; if (k > -0.05 && k < 0.22) { const s = (k + 0.05) / 0.27; for (let j = 0; j < 5; j++) this.drop(this.b.copy(this.a).addScaledVector(D.e1, (Math.cos(j * 1.26) * (0.2 + s)) / R).addScaledVector(D.e2, (Math.sin(j * 1.26) * (0.2 + s)) / R).normalize(), Math.sin(s * Math.PI) * 0.5, 1 - s) } }
    }
    const W = S.whale
    if (this.near(W.n, 45)) {
      const u = (t % 24) / 24, up = Math.max(0, Math.min(1, u * 7, (0.55 - u) * 7)), a = t * 0.05
      W.at(Math.cos(a) * 2, Math.sin(a) * 2, this.a); const n = this.a.clone(); this.heading(W, Math.atan2(-Math.sin(a), Math.cos(a)), n)
      if (up > 0) this.herds.whale.put(this.pose(n, -1.6 + up * 1.65 + Math.sin(t * 1.3) * 0.05, 1, (u < 0.08 ? -0.18 : u > 0.46 ? 0.22 : 0)))
      if (u > 0.14 && u < 0.34) { const top = this.b.copy(this.p).normalize(); this.a.copy(n).addScaledVector(this.vz, 0.75 / R).normalize(); const q = this.a.clone(); for (let i = 0; i < 18; i++) { const k = (t * 1.2 + i / 18) % 1, side = (i % 3 - 1) * k * 0.9; this.drop(top.copy(q).addScaledVector(W.e1, side / R).normalize(), 0.9 + Math.sin(k * Math.PI * 0.75) * 2.2, 1.6 - k) } if (n.distanceTo(me.n) * R < 15 && !this.blown) { this.blown = true; sound.slide(120, 320, 0.8, 0.07, 'triangle') } } else this.blown = false
      if (up > 0.6) this.notice('whale', n, me, 15)
    }
  }
  private blown = false

  private croc(t: number, me: Me) {
    for (let i = 0; i < this.crocs.length; i++) {
      const c = this.crocs[i]; if (!this.near(c.n)) continue
      const u = (t + i * 4.3) % 9, snap = u < 1.4, lift = snap ? Math.sin((u / 1.4) * Math.PI) : 0, jaw = snap && u < 1 ? -Math.min(0.7, u * 1.2) : 0
      this.heading(c, Math.atan2(c.x(me.n), c.z(me.n)), c.n)
      this.herds.croc.put(this.pose(c.n, -0.13 + lift * 0.2 + Math.sin(t * 1.1 + i) * 0.015, 1.25), 0, 0, jaw)
      if (u > 0.95 && u < 1.6) { const s = (u - 0.95) / 0.65; for (let j = 0; j < 6; j++) this.drop(this.b.copy(c.n).addScaledVector(c.e1, (Math.cos(j) * (0.4 + s * 0.5)) / R).addScaledVector(c.e2, (Math.sin(j) * (0.4 + s * 0.5)) / R).normalize(), 0.1 + Math.sin(s * Math.PI) * 0.5, 0.8 - s * 0.6) }
      this.notice('croc', c.n, me, 5)
    }
  }

  /** the star deer: one place a night, for a short while */
  private star(dt: number, t: number, sky: Sky, me: Me) {
    const s = starDeer(sky.now.d, Math.floor(t / DAY), this.stars.length), home = this.stars[s.spot]
    for (const p of this.prints) { p.t += dt; if (p.t < 9 && this.near(p.n)) { this.heading(home, p.face, p.n); this.herds.print.put(this.pose(p.n, p.h + 0.03, Math.max(0.2, Math.min(1.3, (9 - p.t) * 0.3)))) } }
    if (!s.on) { this.starOn = false; return }
    const a = t * 0.28, x = Math.cos(a) * 2.2, z = Math.sin(a) * 2.2, px = home.x(me.n), pz = home.z(me.n), close = Math.hypot(px - x, pz - z) < 3.5
    home.at(x, z, this.a); const n = this.a.clone(); if (!this.near(n, 45)) return
    const h = Math.max(0, this.planet.ground(n) - R), face = Math.atan2(-Math.sin(a), Math.cos(a))
    if (t - this.printAt > 0.55) { this.printAt = t; const p = this.prints.length < 16 ? { n: new THREE.Vector3(), h: 0, face: 0, t: 0 } : this.prints.shift()!; p.n.copy(n); p.h = h; p.face = face; p.t = 0; this.prints.push(p) }
    this.heading(home, close ? Math.atan2(px - x, pz - z) : face, n)
    this.herds.stardeer.put(this.pose(n, h + 0.06 + Math.sin(t * 2) * 0.05, 1.2), t * 2.4, 0.4, close ? -0.05 : 0.05)
    home.at(0, 0, this.b); this.heading(home, 0, this.b); this.herds.beam.put(this.pose(this.a.copy(n), h + 1.5 + ((t * 0.5) % 0.5), 0.8))
    if (close && !this.starOn) { this.starOn = true; this.say('stardeer'); sound.win() }
  }

  /** the legendary one: now and then it swims round the sky over the village, the same for everybody */
  private dragon(t: number, me: Me) {
    const now = skyDragon(t); if (!now.on) { this.dragonTold = false; return }
    const parts = this.hi ? 16 : 11, turn = now.bearing < Math.PI ? 1 : -1
    for (let i = parts; i >= 0; i--) {
      // one wide, slow loop round the landing village, wobbling like a ribbon
      const u = now.u - i * 0.36, phi = now.bearing + turn * (u / SKY_FOR) * Math.PI * 2, rho = SKY_LOOP + Math.sin(u * 1.1) * 0.02
      const n = this.a.set(Math.sin(rho) * Math.cos(phi), Math.cos(rho), Math.sin(rho) * Math.sin(phi)); if (!this.near(n, 60)) continue
      const ahead = this.b.set(-Math.sin(phi), 0, Math.cos(phi)).multiplyScalar(turn); this.vz.copy(ahead).addScaledVector(n, -ahead.dot(n)).normalize()
      const y = Math.max(4.6, this.planet.ground(n) - R + 2.6) + Math.sin(u * 1.3) * 0.4, fade = Math.min(1, now.u / 4, (SKY_FOR - now.u) / 4)
      const herd = i === 0 ? 'dragonhead' : 'dragontail', size = (i === 0 ? 1.5 : 1.35 * (1 - (i / parts) * 0.6)) * fade
      this.herds[herd].put(this.pose(n, y, size), t * 5 - i, 0.5, 0, Math.sin(t * 4 - i * 0.5) * 0.45)
      if (i === 0 && !this.dragonTold && n.distanceTo(me.n) * R < 18 && me.y < 3) { this.dragonTold = true; this.say('skydragon'); sound.win() }
    }
  }
  private dragonTold = false

  /** the egg by the landing ring, and the little one that comes out of it */
  private petting(dt: number, me: Me) {
    const P = this.pet, E = this.egg
    if (!P.hatched) {
      if (!this.near(E.n)) return
      this.warm = warmEgg(this.warm, E.n.distanceTo(me.n) * R, dt); const h = Math.max(0, this.planet.ground(E.n) - R), shake = Math.sin(time.value * (6 + this.warm * 8)) * (0.03 + this.warm * 0.09)
      this.heading(E, Math.atan2(E.x(me.n), E.z(me.n)), E.n); this.herds.egg.put(this.pose(E.n, h - 0.03, 1.15, 0, shake)); this.shadow(E.n, h, 0.34)
      if (this.warm >= HATCH) { P.hatched = true; P.placed = true; P.n.copy(E.n); P.vy = 4; this.say('pet'); sound.win() }
      return
    }
    if (!P.placed) { P.placed = true; P.n.copy(me.n).addScaledVector(anyTangent(me.n, 1), 1.4 / R).normalize() }
    const d = P.n.distanceTo(me.n) * R; let moving = false
    if (d > 14) P.n.copy(me.n).addScaledVector(anyTangent(me.n, 1), 1.4 / R).normalize()
    else if (d > 1.25) { moving = true; P.n.lerp(me.n, Math.min(1, (Math.min(7, (d - 1.1) * 3.5) * dt) / d)).normalize() }
    else if (d < 0.85 && d > 1e-3) P.n.addScaledVector(this.a.copy(P.n).sub(me.n).normalize(), ((0.85 - d) / R)).normalize()
    P.wait = me.y > 0.5 ? P.wait + dt : 0
    if (P.wait > 0.12 && P.y <= 0) P.vy = 5.4
    if (P.vy || P.y > 0) { P.vy -= 15 * dt; P.y += P.vy * dt; if (P.y <= 0) { P.y = 0; P.vy = 0 } }
    const sleep = this.stillFor > 6 && !moving, h = Math.max(0, this.planet.ground(P.n) - R)
    if (moving) P.gait += dt * 12
    this.vz.copy(me.n).sub(P.n); this.vz.addScaledVector(P.n, -this.vz.dot(P.n)).normalize()
    // sitting still it half turns to the camera so we can see its face
    this.b.copy(this.eye).addScaledVector(P.n, -this.eye.dot(P.n)).normalize(); if (!moving) this.vz.addScaledVector(this.b, 1.1).normalize()
    const hop = moving ? Math.abs(Math.sin(P.gait)) * 0.2 : 0
    this.herds.pet.put(this.pose(P.n, h + P.y + hop - (sleep ? 0.07 : 0), 1, 0, 0, sleep ? 0.86 + Math.sin(time.value * 2) * 0.04 : 1), P.gait, moving ? 0.6 : 0, 0, P.y > 0 ? Math.sin(time.value * 25) : 0)
    this.shadow(P.n, h, 0.22 / (1 + P.y))
    if (sleep) this.zzz(P.n, h + 0.7, 5)
  }
}
/** two directions on the ground at n, without making new objects */
function stand(n: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3) { y.copy(n); z.crossVectors(Math.abs(n.y) > 0.9 ? x.set(1, 0, 0) : UP, n).normalize(); x.crossVectors(y, z) }
