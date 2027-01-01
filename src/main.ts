import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { buzz, sound } from './audio.ts'
import type { Classroom } from './classroom.ts'
import { Crew, FORM_IDS, SERVER } from './crew.ts'
import { makeEnv } from './env.ts'
import { Goo } from './goo.ts'
import { Life } from './life.ts' // [life]
import { R, SITES, dirOf, landAt, siteOf } from './ground.ts'
import { Sky, type Season, type Weather } from './sky.ts'
import { EARN } from './rounds.ts'
import { MARKS, PLACES, ROADS, type Place } from './places.ts'
import { Planet, stand, type Spot } from './planet.ts'
import { Left, type Room } from './room.ts'
import { ROOMS } from './rooms.ts'
import type { FormName } from './sdf.ts'
import { Slime, time } from './slime.ts'
import { COLORS, makeThumbs, ui } from './ui.ts'

// ---- saved progress (this device only)
interface Save { name: string; color: string; lit: Record<string, number>; plays: Record<string, number>; glints: number }
const save: Save = { name: '', color: COLORS[0][0], lit: {}, plays: {}, glints: 0 }, OPEN = PLACES.filter((p) => p.open)
try {
  const s = JSON.parse(localStorage.getItem('rumi-world') ?? '{}'), n = (v: unknown, max: number) => Math.min(max, Math.max(0, Number(v) | 0)); if (typeof s.name === 'string') save.name = s.name.slice(0, 12); if (COLORS.some(([c]) => c === s.color)) save.color = s.color
  for (const p of OPEN) { save.lit[p.id] = n(s.lit?.[p.id], 4); save.plays[p.id] = n(s.plays?.[p.id], 999) } if (typeof s.lanterns === 'number') { save.lit.quiet = n(s.lanterns, 4); save.plays.quiet = n(s.plays, 999) } save.glints = n(s.glints, 4095) // the first version kept one building only
} catch { for (const p of OPEN) { save.lit[p.id] ??= 0; save.plays[p.id] ??= 0 } /* first visit or storage blocked */ }
const has = (id: string) => save.lit[id] >= EARN, todo = () => OPEN.find((p) => !has(p.id)), glintCount = () => save.glints.toString(2).replaceAll('0', '').length
const keep = () => { try { localStorage.setItem('rumi-world', JSON.stringify(save)) } catch { /* private mode */ } }

// ---- renderer
const q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches
const hi = q.get('q') ? q.get('q') === 'high' : !touch && (navigator.hardwareConcurrency ?? 4) >= 8
const canvas = document.getElementById('c') as HTMLCanvasElement, renderer = new THREE.WebGLRenderer({ canvas, antialias: !hi, powerPreference: 'high-performance' })
renderer.debug.checkShaderErrors = import.meta.env.DEV; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.94; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
const maxDpr = Math.min(devicePixelRatio, hi ? 2 : 1.75); let dpr = Math.min(maxDpr, 1.5)
makeThumbs([...PLACES.map((p) => [p.form, p.color] as [FormName, string]), ['question', '#7fe0c0'], ['ear', '#9fe070'], ['star', '#ffd36b'], ['megaphone', '#ffb39a'], ['magnifier', '#8fd0ff']])
const env = makeEnv(renderer), scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.7; scene.fog = new THREE.Fog('#d5ecec', 400, 900)
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 900), planet = new Planet(hi), sky = new Sky(hi); sky.u.space = planet.space; scene.add(planet, sky); sky.fixed = { season: q.get('season') as Season ?? undefined, hour: q.get('hour') ?? undefined, weather: q.get('weather') as Weather ?? undefined }
const hemi = new THREE.HemisphereLight('#a9d2ff', '#3f8a78', 0.62), sun = new THREE.DirectionalLight('#ffe2b4', 2.9); sun.castShadow = true; sun.shadow.mapSize.setScalar(hi ? 2048 : 1024); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 }); sun.shadow.normalBias = 0.05; sun.shadow.radius = 4; scene.add(hemi, sun, sun.target)
const composer = hi ? new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })) : null, pass = new RenderPass(scene, camera)
if (composer) { composer.addPass(pass); composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.6, 1.15)); composer.addPass(new OutputPass()) }

// ---- player
const me = new Slime({ color: save.color }, true); me.scale.setScalar(0.54); scene.add(me)
// soft contact shadow, so the slime sits on the ground even where the sun shadow falls behind it
const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,31,63,.62)'); r.addColorStop(0.55, 'rgba(0,31,63,.42)'); r.addColorStop(1, 'rgba(0,31,63,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })()
const under = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); scene.add(under)
const goo = new Goo(); scene.add(goo)
const life = new Life(planet, hi); scene.add(life); try { life.restore(JSON.parse(localStorage.getItem('rumi-pet') ?? 'null')) } catch { /* storage blocked */ } // [life]
const crew = new Crew(planet, COLORS.map(([c]) => c)); scene.add(crew)
const P = { n: SITES[0].n.clone(), fwd: new THREE.Vector3(0, 0, -1), head: new THREE.Vector3(0, 0, -1), y: 14, vy: 0, sp: 0, ph: 0, air: true, still: 2 }
const spark = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffe08a' })); const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,110,.9)'); r.addColorStop(1, 'rgba(255,190,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); halo.scale.setScalar(0.8); spark.add(halo); spark.visible = false; scene.add(spark)
let mode: 'title' | 'land' | 'world' | 'class' = 'title', room: Room | null = null, near: Spot | null = null, landT = 0, camK = 0, used = { move: false, jump: false }
const input = { x: 0, y: 0 }, held = new Set<string>(); let stick: { id: number; x: number; y: number } | null = null, asShape: FormName | null = null
const W = { w: 1, h: 1 }
function resize() { W.w = innerWidth; W.h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W.w, W.h, false); composer?.setPixelRatio(dpr); composer?.setSize(W.w, W.h); camera.aspect = W.w / W.h; camera.updateProjectionMatrix(); room?.resize(W.w, W.h) }
addEventListener('resize', resize)

const jump = () => { if (mode === 'world' && !P.air) { P.vy = 6.6; P.air = true; me.kick(7); sound.jump(); used.jump = true } }
const SHAPES: { id: string; form: FormName; key: string; label: string; tip: string }[] = [
  { id: 'quiet', form: 'hourglass', key: 'q', label: 'Hold to become an hourglass', tip: 'New shape: hourglass. Hold its button on the grass and wait.' },
  { id: 'mistake', form: 'magnifier', key: 'f', label: 'Hold to become a magnifier', tip: 'New shape: magnifier. Hold its button and walk: 12 glints are hidden on the planet.' },
  { id: 'exact', form: 'megaphone', key: 'r', label: 'Hold to become a megaphone', tip: 'New shape: megaphone. Shout near the builders and see who jumps.' },
  { id: 'three', form: 'trio', key: '1', label: 'Hold to become three', tip: 'New shape: trio. Three of you can walk together.' },
  { id: 'calm', form: 'heart', key: '2', label: 'Hold to become a heart', tip: 'New shape: heart. Stand near somebody and see them smile.' },
  { id: 'better', form: 'pencil', key: '3', label: 'Hold to become a pencil', tip: 'New shape: pencil. Hold it and walk to draw on the planet.' },
  { id: 'forty', form: 'clock', key: '4', label: 'Hold to become a clock', tip: 'New shape: clock. Hold it and the seasons run faster.' },
  { id: 'level', form: 'steps', key: '5', label: 'Hold to become steps', tip: 'New shape: steps. Hold it to rise and look far.' },
  { id: 'teach', form: 'bulb', key: '6', label: 'Hold to become a bulb', tip: 'New shape: bulb. It lights the dark places.' },
  { id: 'shape', form: 'cube', key: '7', label: 'Hold to become a cube', tip: 'New shape: cube. Jump as a cube and the ground shakes.' },
  { id: 'glide', form: 'wings', key: '8', label: 'Hold to open your wings', tip: 'New shape: wings. Jump, then hold them to glide.' } ]
const shape = (f: FormName | null) => {
  if (mode !== 'world' || f === asShape) return; asShape = f; me.morph(f ?? 'blob', 0.42); sound.morph(); sound.pad(f === 'hourglass' ? 0.34 : 0.1); planet.seek = f === 'magnifier'; goo.burst(me.position.clone().addScaledVector(P.n, 0.6), save.color, 10, 2.4, 0.06)
  if (f === 'megaphone') { me.talk(0.9); [0, 1, 2].forEach((i) => sound.note(420 + i * 80, 0.25 + i * 0.1, 0.1, 0.22, 'triangle')); wave.t = 0; wave.n.copy(P.n); planet.shout(P.n) }
  if (f === 'magnifier' && glintCount() < 12) ui.goal(`${glintCount()} of 12 glints found`); else ui.goal(goal())
}
// ---- other players
let inside = -1; const mine = () => [...P.n.toArray(), ...P.fwd.toArray(), Math.max(0, Math.min(60, mode === 'world' ? P.y : 0)), Math.max(0, FORM_IDS.indexOf(asShape ?? 'blob')), inside].map((v) => Math.round(v * 1000) / 1000)
const people = () => { if (SERVER && mode === 'world') ui.people({ state: crew.state, count: crew.mates.size, join: (code) => crew.join(save.name, Math.max(0, COLORS.findIndex(([c]) => c === save.color)), code, mine()), quit: () => crew.quit() }) }; crew.onChange = people
const goal = () => { const t = todo(), n = OPEN.reduce((a, p) => a + save.lit[p.id], 0); return t ? `Follow the light to ${t.name}` : `${n} of ${OPEN.length * 4} lanterns lit` }
function world() {
  mode = 'world'; ui.clear(); ui.world({ jump, shapes: SHAPES.filter((x) => has(x.id)).map((x) => ({ form: x.form, label: x.label, set: (on: boolean) => shape(on ? x.form : null) })) }); near = null; OPEN.forEach((p) => planet.setLanterns(p.id, save.lit[p.id]))
  people(); ui.goal(goal()); if (!touch && !(used.move && used.jump)) ui.keys('<kbd>W A S D</kbd> to move &nbsp; <kbd>Space</kbd> to jump'); sound.pad(0.1)
}
/** draw everything once, hidden things too, while the door is shut: otherwise the first hand or bubble stalls the game */
function warm(s: THREE.Scene, c: THREE.PerspectiveCamera) { const was: [THREE.Object3D, boolean, boolean][] = []; s.traverse((o) => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false }); draw(s, c); was.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f }) }
async function enter(p: Place) {
  if (mode !== 'world' || !ROOMS[p.id]) return; mode = 'class'; inside = PLACES.indexOf(p); asShape = null; planet.seek = false; input.x = input.y = 0; stick = null; ui.stick(null); held.clear(); sound.morph(); const loading = ROOMS[p.id]().catch(() => null); await ui.iris(true); ui.clear()
  const Game = await loading; if (!Game) { inside = -1; world(); await ui.iris(false); ui.toast('That door is stuck. Check the internet and try again.', 5); return }
  const here = (room = new Game(env, save.color, hi)); here.resize(W.w, W.h); ui.leave(() => here.leave()); warm(here.scene, here.camera); await new Promise((r) => setTimeout(r, 120)); await ui.iris(false)
  const before = has(p.id)
  try { for (;;) { const r = await here.session(save.plays[p.id]), was = has(p.id); save.plays[p.id]++; if (r.lanterns > save.lit[p.id]) { save.lit[p.id] = r.lanterns; buzz(40) } keep(); ui.coach(null); ui.ask(null); if ((await r.show(!was && has(p.id), has(p.id))) === 'out') break } } catch (e) { if (!(e instanceof Left)) console.error(e) }
  await ui.iris(true); room = null; here.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()) })
  const s = planet.spots.find((x) => x.place.id === p.id)!; P.n.copy(s.door); P.fwd.copy(P.n).sub(s.n).normalize(); P.head.copy(s.n).sub(P.n).normalize(); me.setForm('blob'); inside = -1; world(); await ui.iris(false)
  if (!before && has(p.id)) { ui.toast(SHAPES.find((x) => x.id === p.id)!.tip, 6); me.kick(6); sound.win() }
}
// a shout travels over the grass as a ring
const wave = { t: 9, n: new THREE.Vector3(), m: new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })) }; scene.add(wave.m)

// ---- input
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); if (mode === 'class') room?.down(e.clientX, e.clientY); else if (mode === 'world' && !stick) stick = { id: e.pointerId, x: e.clientX, y: e.clientY } })
canvas.addEventListener('pointermove', (e) => { if (!stick || e.pointerId !== stick.id) return; let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const l = Math.hypot(dx, dy), m = 42; if (l > m) { dx *= m / l; dy *= m / l } if (l < 7) { input.x = input.y = 0 } else { input.x = dx / m; input.y = -dy / m } ui.stick(stick.x, stick.y, dx, dy) })
const lift = (e: PointerEvent) => { if (mode === 'class') room?.release(); if (stick && e.pointerId === stick.id) { stick = null; input.x = input.y = 0; ui.stick(null) } }; canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift)
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('keydown', (e) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; if (mode === 'class') { if ((e.target as HTMLElement).tagName !== 'BUTTON') room?.keydown(e); return } const k = e.key.toLowerCase(); held.add(k); if (mode === 'world') { if (k === ' ') { e.preventDefault(); if (!e.repeat) jump() } if (!e.repeat) { const x = SHAPES.find((x) => x.key === k && has(x.id)); if (x) shape(x.form) } if ((k === 'e' || k === 'enter') && near?.place.open) enter(near.place) } })
addEventListener('keyup', (e) => { held.delete(e.key.toLowerCase()); if (mode === 'class') room?.keyup(e); if (SHAPES.some((x) => x.key === e.key.toLowerCase() && x.form === asShape)) shape(null) }); addEventListener('blur', () => { held.clear(); room?.release(); shape(null) })

// ---- world step
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), SUN = new THREE.Vector3(0.55, 0.3, 0.62).normalize(), eye = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
function walk(dt: number) {
  let ix = input.x, iy = input.y; if (!stick) { ix = (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0); iy = (held.has('w') || held.has('arrowup') ? 1 : 0) - (held.has('s') || held.has('arrowdown') ? 1 : 0) }
  const rooted = asShape === 'hourglass', l = Math.min(1, Math.hypot(ix, iy)); if (l) { used.move = true; P.still = 0 } else P.still += dt
  P.head.addScaledVector(P.n, -P.head.dot(P.n)).normalize(); const right = v1.copy(P.head).cross(P.n)
  P.sp += ((rooted ? 0 : l * 5.4) - P.sp) * Math.min(1, dt * 8)
  if (l && !rooted) { v2.copy(P.head).multiplyScalar(iy).addScaledVector(right, ix).normalize(); P.fwd.addScaledVector(P.n, -P.fwd.dot(P.n)).lerp(v2, 1 - Math.exp(-dt * 11)).addScaledVector(P.n, -P.fwd.dot(P.n)).normalize(); P.head.addScaledVector(right, ix * l * dt * 1.15).normalize() }
  P.n.addScaledVector(P.fwd, (P.sp * dt) / R).normalize()
  for (const o of planet.obstacles) { const d = o.n.distanceTo(P.n) * R, m = o.r + 0.42; if (d < m && d > 0.001) { v3.copy(P.n).sub(o.n).addScaledVector(P.n, -v3.dot(P.n)).normalize(); P.n.addScaledVector(v3, (m - d) / R).normalize() } }
  P.fwd.addScaledVector(P.n, -P.fwd.dot(P.n)).normalize()
  const k = P.sp / 5.4; if (!P.air) { const a = Math.sin(P.ph); P.ph += dt * (6 + 5 * k) * (k > 0.05 ? 1 : 0); if (k > 0.05 && Math.sign(a) !== Math.sign(Math.sin(P.ph))) { me.kick(-2.6 * k); sound.hop(k); if (k > 0.5) goo.burst(me.position, '#dff3ff', 2, 1.1, 0.035) } P.y = k > 0.05 ? Math.abs(Math.sin(P.ph)) * 0.34 * k : P.y * Math.exp(-dt * 18) }
  else { P.vy -= 17 * dt; P.y += P.vy * dt; if (P.y <= 0) { const hit = Math.min(1, -P.vy / 11); P.y = 0; P.vy = 0; P.air = false; P.ph = 0; me.kick(-4 - 7 * hit); sound.land(); goo.burst(me.position, save.color, 6 + Math.floor(hit * 22), 1.6 + hit * 2.4, 0.07); buzz(10) } }
  me.position.copy(P.n).multiplyScalar(planet.ground(P.n) + P.y); const facing = rooted || (P.still > 1.1 && !P.air) || mode === 'land'; stand(P.n, facing ? v2.copy(P.head).negate().addScaledVector(v1, 0.35) : P.fwd, qz); me.quaternion.slerp(qz, 1 - Math.exp(-dt * (facing ? 6 : 12))); me.leanTo.set(0, -0.34 * k); me.sandOn = THREE.MathUtils.damp(me.sandOn, rooted ? 1 : 0, 5, dt); me.sand = rooted ? Math.min(1, me.sand + dt / 6) : 0
  under.position.copy(P.n).multiplyScalar(planet.ground(P.n) + 0.05); under.quaternion.setFromUnitVectors(v3.set(0, 0, 1), P.n); under.scale.setScalar(0.82 / (1 + P.y * 0.5)); under.material.opacity = 1 / (1 + P.y * 1.6)
  me.faceName = rooted ? 'calm' : asShape === 'magnifier' ? 'curious' : P.still > 12 ? 'asleep' : P.air && P.y > 2 ? 'wow' : 'happy'; planet.bloomAmt.value = THREE.MathUtils.damp(planet.bloomAmt.value, rooted ? 1 : 0, rooted ? 0.9 : 1.4, dt); planet.player.value.copy(me.position)
  if (asShape === 'magnifier') planet.glints.forEach((x, i) => { if (!x.got && x.n.distanceTo(P.n) * R < 1.1) { x.got = true; save.glints |= 1 << i; keep(); sound.good(); buzz(20); goo.burst(x.m.position, '#ffe08a', 22, 3, 0.07); ui.goal(`${glintCount()} of 12 glints found`); if (glintCount() === 12) { sound.win(); ui.toast('All twelve glints. You looked closer than anyone.', 5) } } })
  if (rooted && Math.random() < dt * 9 * planet.bloomAmt.value) { const a = Math.random() * 6.3; v3.copy(P.head).applyAxisAngle(P.n, a).multiplyScalar(0.6 + Math.random() * 2); goo.burst(v3.add(me.position).addScaledVector(P.n, 0.25), ['#ffc64a', '#ff9fc0', '#ffffff'][Math.floor(Math.random() * 3)], 1, 1.1, 0.06, 1.2) }
}
const qz = new THREE.Quaternion()
function follow(dt: number, snap = false) {
  const a = W.w / W.h, D = a < 0.8 ? 6.9 : 6.1, H = a < 0.8 ? 3.7 : 3.0, base = planet.ground(P.n) + Math.min(P.y, 3) * 0.4
  eye.copy(P.n).multiplyScalar(base + H).addScaledVector(P.head, -D); look.copy(P.n).multiplyScalar(base + (a < 0.8 ? 0.75 : 1.0)).addScaledVector(P.head, 1.6); const g = planet.ground(v3.copy(eye).normalize()) + 1.1; if (eye.length() < g) eye.setLength(g)
  const k = snap ? 1 : 1 - Math.exp(-dt * 7); cEye.lerp(eye, k); cLook.lerp(look, snap ? 1 : 1 - Math.exp(-dt * 11)); up.lerp(P.n, k).normalize()
}
const cEye = new THREE.Vector3(), cLook = new THREE.Vector3(), sEye = new THREE.Vector3(), sUp = new THREE.Vector3(0, 1, 0), FOVS = () => (W.w / W.h < 0.8 ? 56 : 46)
function space(out: THREE.Vector3) { const t = time.value * 0.05 + 0.35, d = W.w / W.h < 0.8 ? 166 : 137; return out.set(Math.sin(t) * 0.72, 0.62, Math.cos(t) * 0.72).normalize().multiplyScalar(d) }
function findNear() {
  let b: Spot | null = null, bd = 5.4; for (const s of planet.spots) { const d = Math.min(s.n.distanceTo(P.n), s.door.distanceTo(P.n) + 0.05) * R; if (d < bd) { bd = d; b = s } } if (b !== near) { near = b; ui.card(b?.place ?? null, () => b && enter(b.place)); if (b) sound.tap(); const keys = document.getElementById('keys'); if (keys) keys.style.display = b ? 'none' : '' }
}

/** the spark follows the roads: it leads to the next junction until the building itself is the nearest step */
function route(p: Place): THREE.Vector3 {
  const door = (id: string) => planet.spots.find((s) => s.place.id === id)!, from = (id: string) => ROADS.find(([, b]) => b === id)?.[0] ?? '', chain = [p.id]; while (chain[0]) chain.unshift(from(chain[0]))
  let i = chain.length - 1; const near = (id: string) => (id ? door(id).n : SITES[0].n).distanceTo(P.n) * R; for (let k = chain.length - 1; k >= 0; k--) if (near(chain[k]) < near(chain[i])) i = k
  const next = near(chain[i]) < 5.5 || i === chain.length - 1 ? Math.min(i + 1, chain.length - 1) : i; return chain[next] ? (next === chain.length - 1 ? door(chain[next]).door : door(chain[next]).n) : SITES[0].n
}

// ---- loop
const EVE = new THREE.Color('#ff9a5c'), MOON = new THREE.Color('#9fc2ff'), MOONSKY = new THREE.Color('#4a78d8'), MOONLAND = new THREE.Color('#1c3f66'), landN = new THREE.Vector3(); let land = landAt(P.n)
let last = performance.now(), span = 0, good = 0, frames = 0
function frame(now: number) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, 0.1); time.value += dt; frames++; crew.send(raw, mine)
  // keep it smooth: lower or raise resolution, never the gameplay. Judged on a real average: after a stall the browser sends a few quick frames that hide it
  span += raw; if (document.hidden || raw > 3) span = frames = 0
  if (span > 1.5) { const fps = frames / span; span = frames = 0; if (fps < 40 && dpr > 0.6) { dpr = Math.max(0.6, dpr * (fps < 24 ? 0.75 : 0.87)); good = 0; resize() } else if (fps < 56) good = 0; else if (++good > 8 && dpr < maxDpr) { dpr = Math.min(maxDpr, dpr * 1.12); good = 0; resize() } }
  if (mode === 'class' && room) { for (let r = Math.min(raw, 1.5); r > 0 && room; r -= 0.2) room.update(Math.min(r, 0.2)); /* waiting time must be real time, even on a slow phone */ if (room) draw(room.scene, room.camera); return }
  const fog = scene.fog as THREE.Fog
  if (mode === 'title') { space(cEye); cLook.set(0, 0, 0); up.set(0, 1, 0); camera.fov = 40; me.visible = false; const wide = W.w / W.h > 0.9; camera.setViewOffset(W.w, W.h, wide ? -W.w * 0.21 : 0, wide ? 0 : W.h * 0.17, W.w, W.h); planet.space.value = 1; fog.near = 400; fog.far = 900 }
  else {
    me.visible = true; if (mode === 'world' || P.y < 99) walk(dt)
    if (mode === 'land') { landT = Math.min(1, landT + Math.min(raw, 0.3) / 3); const e = landT < 0.5 ? 4 * landT ** 3 : 1 - (-2 * landT + 2) ** 3 / 2; follow(dt, true); v1.copy(cEye); cEye.lerpVectors(sEye, v1, e); cLook.multiplyScalar(e); up.lerpVectors(sUp, P.n, e).normalize(); camera.fov = THREE.MathUtils.lerp(40, FOVS(), e); const wide = W.w / W.h > 0.9, k = 1 - e; camera.setViewOffset(W.w, W.h, wide ? -W.w * 0.21 * k : 0, wide ? 0 : W.h * 0.17 * k, W.w, W.h); planet.space.value = 1 - THREE.MathUtils.smoothstep(e, 0.35, 0.95); fog.near = THREE.MathUtils.lerp(400, 24, e ** 0.2); fog.far = THREE.MathUtils.lerp(900, 86, e ** 0.2); if (landT === 1) { camera.clearViewOffset(); world() } }
    else { follow(dt); camera.fov = THREE.MathUtils.damp(camera.fov, FOVS() + P.sp * 0.7, 4, dt); findNear(); if (used.move && used.jump) ui.keys(null) }
  }
  camera.position.copy(cEye); camera.up.copy(up); camera.lookAt(cLook); camera.updateProjectionMatrix()
  const c = mode === 'title' ? v1.copy(cEye).normalize() : P.n, out = mode !== 'title'; sky.u.up.value.copy(c); if (landN.distanceToSquared(P.n) > 1e-4) { landN.copy(P.n); land = landAt(P.n) } sky.tick(dt, c, me.position, land, out)
  const night = sky.now.night, dusk = sky.now.dusk, grey = sky.grey; if (out) { scene.fog!.color.copy(sky.fog); v2.copy(sky.sunDir) } else v2.copy(SUN).addScaledVector(c, -SUN.dot(c)).normalize().multiplyScalar(0.95).add(c).normalize()
  sun.target.position.copy(c).multiplyScalar(R); sun.position.copy(sun.target.position).addScaledVector(v2, 30); hemi.position.copy(c); sun.castShadow = out; const k = out ? 1 : 0; sun.intensity = THREE.MathUtils.lerp(2.9 - dusk * 0.5, 1.15, night * k) * (1 - grey * 0.45 * k) + sky.flash * 1.5; sun.color.set('#ffe2b4').lerp(EVE, dusk * 0.7 * k).lerp(MOON, night * (1 - dusk * 0.5) * k); hemi.intensity = THREE.MathUtils.lerp(0.62, 0.5, night * k) + grey * 0.12 * k; hemi.color.set('#a9d2ff').lerp(MOONSKY, night * k); hemi.groundColor.set('#3f8a78').lerp(MOONLAND, night * k); scene.environmentIntensity = THREE.MathUtils.lerp(0.7, 0.34, night * k)
  wave.t += dt; wave.m.visible = wave.t < 1.1; if (wave.m.visible) { const k = wave.t / 1.1; wave.m.position.copy(wave.n).multiplyScalar(planet.ground(wave.n) + 0.5); wave.m.quaternion.setFromUnitVectors(v3.set(0, 0, 1), wave.n); wave.m.scale.setScalar(0.6 + k * 6); wave.m.material.opacity = (1 - k) * 0.8 }
  const to = mode === 'world' ? todo() : undefined; spark.visible = !!to && near?.place.id !== to.id; if (to && spark.visible) { const d = route(to), a = Math.acos(Math.min(1, P.n.dot(d))), s = a < 0.001 ? 1 : Math.min(1, (3.1 + Math.sin(time.value * 1.7) * 0.5) / (a * R)); v3.copy(P.n).lerp(d, s).normalize(); spark.position.lerp(v3.multiplyScalar(planet.ground(v3) + 0.95 + Math.sin(time.value * 3) * 0.14), Math.min(1, dt * 5)) }
  if (crew.step(dt, P.n, mode !== 'title') && mode === 'world') { me.kick(6); sound.good(); buzz(12) }
  if (mode === 'world' || mode === 'land') { const e = life.tick(dt, { n: P.n, pos: me.position, form: asShape ?? 'blob', y: P.y }, cEye, sky); if (e) { ui.toast(e.fact ? `${e.text} ${e.fact}` : e.text, 6); if (e.kind === 'pet') try { localStorage.setItem('rumi-pet', JSON.stringify(life.petState)) } catch { /* private mode */ } } } // [life]
  me.update(dt); goo.up.copy(P.n); goo.tick(dt); planet.update(dt, cEye); draw(scene, camera)
}
function draw(s: THREE.Scene, c: THREE.PerspectiveCamera) { if (composer) { pass.scene = s; pass.camera = c; composer.render() } else renderer.render(s, c) }

const at = q.get('at')?.match(/^(\d+),(\d+)$/), mark = MARKS.find((m) => m.id === q.get('at')); if (at) P.n.copy(dirOf(+at[1], +at[2])); else if (mark) P.n.copy(siteOf(mark.id)); if (at || mark) { P.head.set(0, 1, 0).addScaledVector(P.n, -P.n.y).negate().normalize(); if (q.get('face')) P.head.applyAxisAngle(P.n, (+q.get('face')! * Math.PI) / 180); P.fwd.copy(P.head) } // ?at=122,110 or ?at=harbour
const start = planet.spots.find((x) => x.place.id === (q.get('play') ?? q.get('at'))); if (start) { P.n.copy(start.door); P.head.copy(start.n).sub(P.n).normalize(); P.fwd.copy(P.head) } // ?at=mistake lands beside that building, ?play=mistake opens the game itself
resize(); planet.hide(save.glints); OPEN.forEach((p) => planet.setLanterns(p.id, save.lit[p.id])); ui.snd(); requestAnimationFrame((t) => { frame(t); setTimeout(() => ui.iris(false), 60) })
ui.title(save.name, save.color, !!SERVER, (c) => { save.color = c; me.setColor(c) }).then((name) => { save.name = name; keep(); if (start?.place.open && q.get('play')) { P.y = 0; P.air = false; camera.clearViewOffset(); planet.space.value = 0; Object.assign(scene.fog!, { near: 24, far: 86 }); follow(1, true); world(); enter(start.place); return } space(sEye); mode = 'land'; landT = 0; P.y = 15; P.vy = 0; P.air = true; spark.position.copy(P.n).multiplyScalar(R + 2); sound.morph() })
if (import.meta.env.DEV) Object.assign(window, { dev: { scene, planet } })
// read-only peek for automated play tests
Object.assign(window, { rumiWorld: () => ({ mode, dpr, hi, n: P.n.toArray(), near: near?.place.id ?? null, place: room?.constructor.name, phase: room?.phase, ...(room && inside === 0 ? { up: (room as Classroom).up, waited: (room as Classroom).waited, hands: (room as Classroom).pupils.map((p) => room!.px(p.home.x, p.home.y + 0.75, p.home.z)) } : {}), calls: renderer.info.render.calls, programs: renderer.info.programs?.length, tris: renderer.info.render.triangles, heading: P.head.toArray(), fwd: P.fwd.toArray(), mates: [...crew.mates.values()].map((m) => ({ n: m.n.toArray(), s: m.s, on: m.slime.visible })), spark: (todo() ? route(todo()!) : P.n).toArray(), lit: save.lit, glints: glintCount() }) })
