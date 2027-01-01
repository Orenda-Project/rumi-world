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
import { Folk, FOLK, HATS, hat } from './folk.ts'
import { missing, T } from './i18n.ts'
import { Lands } from './lands.ts'
import { openMap } from './map.ts'
import { airStep, flap, go, uphill } from './move.ts'
import { paint } from './paint.ts'
import { Life } from './life.ts' // [life]
import { R, SITES, ang, dirOf, landAt, siteOf } from './ground.ts'
import { Sky, type Season, type Weather } from './sky.ts'
import { EARN } from './rounds.ts'
import { CAVE, MARKS, PLACES, ROADS, type Place } from './places.ts'
import { Planet, stand } from './planet.ts'
import { Left, type Room } from './room.ts'
import { ROOMS } from './rooms.ts'
import type { FormName } from './sdf.ts'
import { Slime, time } from './slime.ts'
import { Toys } from './toys.ts'
import { Travel, type Ride } from './travel.ts'
import { COLORS, makeThumbs, portrait, ui } from './ui.ts'

// ---- saved progress (this device only)
interface Save { name: string; color: string; lit: Record<string, number>; plays: Record<string, number>; glints: number; hats: string[]; hat: string; found: string[] }
const save: Save = { name: '', color: COLORS[0][0], lit: {}, plays: {}, glints: 0, hats: [], hat: '', found: ['home'] }, OPEN = PLACES.filter((p) => p.open)
try {
  const s = JSON.parse(localStorage.getItem('rumi-world') ?? '{}'), n = (v: unknown, max: number) => Math.min(max, Math.max(0, Number(v) | 0)); if (typeof s.name === 'string') save.name = s.name.slice(0, 12); if (COLORS.some(([c]) => c === s.color)) save.color = s.color
  for (const p of [...OPEN, CAVE]) { save.lit[p.id] = n(s.lit?.[p.id], 4); save.plays[p.id] = n(s.plays?.[p.id], 999) } if (typeof s.lanterns === 'number') { save.lit.quiet = n(s.lanterns, 4); save.plays.quiet = n(s.plays, 999) } save.glints = n(s.glints, 4095); if (Array.isArray(s.hats)) save.hats = Object.keys(HATS).filter((id) => s.hats.includes(id)); if (save.hats.includes(s.hat)) save.hat = s.hat; if (Array.isArray(s.found)) save.found = MARKS.filter((m) => m.id === 'home' || s.found.includes(m.id)).map((m) => m.id) // the first version kept one building only
} catch { for (const p of [...OPEN, CAVE]) { save.lit[p.id] ??= 0; save.plays[p.id] ??= 0 } /* first visit or storage blocked */ }
const has = (id: string) => save.lit[id] >= EARN, todo = () => OPEN.find((p) => !has(p.id)), glintCount = () => save.glints.toString(2).replaceAll('0', '').length
const keep = () => { try { localStorage.setItem('rumi-world', JSON.stringify(save)) } catch { /* private mode */ } }

// ---- renderer
const q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches
const hi = q.get('q') ? q.get('q') === 'high' : !touch && (navigator.hardwareConcurrency ?? 4) >= 8
const canvas = document.getElementById('c') as HTMLCanvasElement, renderer = new THREE.WebGLRenderer({ canvas, antialias: !hi, powerPreference: 'high-performance' })
renderer.debug.checkShaderErrors = import.meta.env.DEV; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.94; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
const maxDpr = Math.min(devicePixelRatio, hi ? 2 : 1.75); let dpr = Math.min(maxDpr, 1.5)
makeThumbs([...PLACES.map((p) => [p.form, p.color] as [FormName, string]), ['question', '#7fe0c0'], ['ear', '#9fe070'], ['star', '#ffd36b'], ['megaphone', '#ffb39a'], ['magnifier', '#8fd0ff'], ['bird', '#8fd0ff'], ['fish', '#7fe0c0'], ['kangaroo', '#ffb39a']])
const env = makeEnv(renderer), scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.7; scene.fog = new THREE.Fog('#d5ecec', 400, 900)
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 900), planet = new Planet(hi), sky = new Sky(hi); const lands = new Lands(planet); const toys = new Toys((n) => planet.ground(n)), travel = new Travel(), folk = new Folk(planet); sky.u.space = planet.space; scene.add(planet, sky, lands, travel, folk, toys); sky.fixed = { season: q.get('season') as Season ?? undefined, hour: q.get('hour') ?? undefined, weather: q.get('weather') as Weather ?? undefined }
sky.onThunder = () => { if (mode === 'world') sound.thunder() }
const hemi = new THREE.HemisphereLight('#a9d2ff', '#3f8a78', 0.62), sun = new THREE.DirectionalLight('#ffe2b4', 2.9); sun.castShadow = true; sun.shadow.mapSize.setScalar(hi ? 2048 : 1024); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 }); sun.shadow.normalBias = 0.05; sun.shadow.radius = 4; scene.add(hemi, sun, sun.target)
const composer = hi ? new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })) : null, pass = new RenderPass(scene, camera)
if (composer) { composer.addPass(pass); composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.6, 1.3)); composer.addPass(new OutputPass()) }

// ---- player
const me = new Slime({ color: save.color }, true); me.scale.setScalar(0.54); scene.add(me)
// soft contact shadow, so the slime sits on the ground even where the sun shadow falls behind it
const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,31,63,.62)'); r.addColorStop(0.55, 'rgba(0,31,63,.42)'); r.addColorStop(1, 'rgba(0,31,63,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })()
const under = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); scene.add(under)
const goo = new Goo(); scene.add(goo)
const life = new Life(planet, hi); scene.add(life); try { life.restore(JSON.parse(localStorage.getItem('rumi-pet') ?? 'null')) } catch { /* storage blocked */ } // [life]
const crew = new Crew(planet, COLORS.map(([c]) => c)); scene.add(crew)
const P = { n: SITES[0].n.clone(), fwd: new THREE.Vector3(0, 0, -1), head: new THREE.Vector3(0, 0, -1), y: 14, r: R + 14, vy: 0, sp: 0, ph: 0, air: true, still: 2, hop: 0, wet: false, beat: 0, cam: 0, dist: 0, ride: null as Ride | null }
const worn = new THREE.Mesh(undefined, paint({ lit: 0.15 })); worn.castShadow = true; worn.visible = false; me.mesh.add(worn)
const wear = (id: string) => { save.hat = id; const p = HATS[id]; worn.geometry.dispose(); worn.geometry = p ? hat(p).geometry() : new THREE.BufferGeometry(); worn.userData.on = !!p }; wear(save.hat)
/** what the player can do right here: a door, a ring, a ride or a person */
interface Near { key: string; card: Parameters<typeof ui.card>[0]; act: () => void }
const spark = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff3c4', toneMapped: false })); const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,110,.9)'); r.addColorStop(1, 'rgba(255,190,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); halo.scale.setScalar(0.8); spark.add(halo); spark.visible = false; scene.add(spark)
let mode: 'title' | 'land' | 'world' | 'class' = 'title', room: Room | null = null, near: Near | null = null, landT = 0, busy = false, flapOn = false, used = { move: false, jump: false }
const input = { x: 0, y: 0 }, held = new Set<string>(); let stick: { id: number; x: number; y: number } | null = null, asShape: FormName | null = null
const W = { w: 1, h: 1 }
function resize() { W.w = innerWidth; W.h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W.w, W.h, false); composer?.setPixelRatio(dpr); composer?.setSize(W.w, W.h); camera.aspect = W.w / W.h; camera.updateProjectionMatrix(); room?.resize(W.w, W.h) }
addEventListener('resize', resize)

const jump = (on = true) => {
  flapOn = on; if (!on || mode !== 'world' || busy) return; used.jump = true; const m = go(asShape)
  if (P.ride) { const x = P.ride; P.ride = null; P.air = true; P.vy = 6; P.r = me.position.length() + 0.3; P.fwd.copy(P.head); P.sp = 4; off = x.id; sound.jump(); ui.goal(goal()); return }
  if (!P.air) { P.vy = P.wet ? m.leap : m.jump; if (!P.vy) return; P.air = true; P.beat = 0; me.kick(7); sound.jump(); if (P.wet) splash() } else if (m.flap && P.beat > 0.14) beat()
}
let off = ''; const beat = () => { P.beat = 0; P.vy = flap(go(asShape), P.vy, P.y); me.kick(4.5); sound.slide(240, 330, 0.09, 0.05) }
const splash = () => { sound.slide(700, 180, 0.22, 0.09, 'triangle'); goo.burst(me.position, '#dff6ff', 20, 3, 0.07) }
const SHAPES: { id: string; form: FormName; key: string; label: string; tip: string; first?: boolean }[] = [
  { id: '', form: 'bird', key: 'b', label: 'Become a bird', tip: 'A bird! Press jump again and again to climb.', first: true },
  { id: '', form: 'fish', key: 'v', label: 'Become a fish', tip: 'A fish! Very fast in water, very silly on land.', first: true },
  { id: '', form: 'kangaroo', key: 'k', label: 'Become a kangaroo', tip: 'A kangaroo! Big, big jumps.', first: true },
  { id: 'quiet', form: 'hourglass', key: 'q', label: 'Become an hourglass', tip: 'New shape: hourglass. Use it on the grass and wait.' },
  { id: 'mistake', form: 'magnifier', key: 'f', label: 'Become a magnifier', tip: 'New shape: magnifier. Use it and walk: 12 glints are hidden on the planet.' },
  { id: 'exact', form: 'megaphone', key: 'r', label: 'Become a megaphone', tip: 'New shape: megaphone. Shout near the builders and see who jumps.' },
  { id: 'three', form: 'trio', key: '1', label: 'Become three', tip: 'New shape: trio. Three of you can walk together.' },
  { id: 'calm', form: 'heart', key: '2', label: 'Become a heart', tip: 'New shape: heart. Stand near somebody and see them smile.' },
  { id: 'better', form: 'pencil', key: '3', label: 'Become a pencil', tip: 'New shape: pencil. Use it and walk to draw on the planet.' },
  { id: 'forty', form: 'clock', key: '4', label: 'Become a clock', tip: 'New shape: clock. While you are a clock the seasons run faster.' },
  { id: 'level', form: 'steps', key: '5', label: 'Become steps', tip: 'New shape: steps. Rise up and look far.' },
  { id: 'teach', form: 'bulb', key: '6', label: 'Become a bulb', tip: 'New shape: bulb. It lights the dark places.' },
  { id: 'shape', form: 'cube', key: '7', label: 'Become a cube', tip: 'New shape: cube. Jump as a cube and the ground shakes.' },
  { id: 'glide', form: 'wings', key: '8', label: 'Open your wings', tip: 'New shape: wings. Jump from something high and glide.' } ]
const tipped = new Set<string>(), ready = (x: (typeof SHAPES)[number]) => x.first || has(x.id)
/** a second press turns the slime back */
const shape = (f: FormName | null) => {
  if (mode !== 'world' || busy) return; if (f === asShape) f = null; if (f === asShape) return; asShape = f; ui.shape(f); const s = SHAPES.find((x) => x.form === f); if (s?.first && !tipped.has(s.form)) { tipped.add(s.form); ui.toast(s.tip) } me.morph(f ?? 'blob', 0.42); sound.morph(); sound.pad(f === 'hourglass' ? 0.34 : 0.1); planet.seek = f === 'magnifier'; goo.burst(me.position.clone().addScaledVector(P.n, 0.6), save.color, 10, 2.4, 0.06)
  if (f === 'megaphone') { me.talk(0.9); [0, 1, 2].forEach((i) => sound.note(420 + i * 80, 0.25 + i * 0.1, 0.1, 0.22, 'triangle')); wave.t = 0; wave.n.copy(P.n); planet.shout(P.n) }
  if (f === 'magnifier' && glintCount() < 12) ui.goal(T('{n} of 12 glints found', { n: glintCount() })); else ui.goal(goal())
}
// ---- other players
let inside = -1; const mine = () => [...P.n.toArray(), ...P.fwd.toArray(), Math.max(0, Math.min(60, mode === 'world' ? P.y : 0)), Math.max(0, FORM_IDS.indexOf(asShape ?? 'blob')), inside].map((v) => Math.round(v * 1000) / 1000)
const people = () => { if (SERVER && mode === 'world') ui.people({ state: crew.state, count: crew.mates.size, join: (code) => crew.join(save.name, Math.max(0, COLORS.findIndex(([c]) => c === save.color)), code, mine()), quit: () => crew.quit() }) }; crew.onChange = people
const goal = () => { if (folk.job) return folk.carrying ? T('Take it back to {name}', { name: folk.job.name }) : folk.job.errand!.goal; const t = todo(), n = OPEN.reduce((a, p) => a + save.lit[p.id], 0); return t ? T('Follow the light to {name}', { name: t.name }) : T('{n} of {all} lanterns lit', { n, all: OPEN.length * 4 }) }
function world() {
  mode = 'world'; ui.clear(); ui.world({ jump, map, shapes: SHAPES.filter(ready).map((x) => ({ form: x.form, label: x.label, first: x.first, set: () => shape(x.form) })) }); near = null; OPEN.forEach((p) => planet.setLanterns(p.id, save.lit[p.id]))
  people(); ui.goal(goal()); if (!touch && !(used.move && used.jump)) ui.keys(T('{a} to move, {b} to jump, {c} for the map', { a: '<kbd>W A S D</kbd>', b: '<kbd>Space</kbd>', c: '<kbd>M</kbd>' })); sound.pad(0.1)
}
/** draw everything once, hidden things too, while the door is shut: otherwise the first hand or bubble stalls the game */
function warm(s: THREE.Scene, c: THREE.PerspectiveCamera) { const was: [THREE.Object3D, boolean, boolean][] = []; s.traverse((o) => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false }); draw(s, c); was.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f }) }
const drawn: Record<string, string> = {}
function map() {
  if (mode !== 'world' || busy) return; input.x = input.y = 0; stick = null; ui.stick(null); held.clear()
  openMap(() => ({ me: P.n, head: P.head, goal: target(), found: save.found, lit: save.lit, rides: travel.rides, mates: [...crew.mates.values()].map((m) => m.n), season: sky.now.season, night: sky.now.night, hats: save.hats.map((id) => ({ id, on: id === save.hat, img: (drawn[id] ??= portrait(hat(HATS[id]).geometry())) })) }), jumpTo, (id) => { wear(id); keep() }, () => canvas.focus())
}
/** step through a ring: the screen closes, and opens somewhere else */
async function jumpTo(id: string) {
  if (busy) return; busy = true; P.ride = null; sound.morph(); await ui.iris(true); const spot = planet.spots.find((x) => x.place.id === id), to = spot ? spot.door : id === 'temple' ? lands.caveDoor : siteOf(id); P.n.copy(to); P.head.copy(spot ? spot.n : id === 'temple' ? siteOf(id) : lands.gates.find((g) => g.mark.id === id)?.n ?? SITES[0].n).sub(to)
  if (P.head.lengthSq() < 1e-6) P.head.copy(SITES[0].n).sub(to); P.head.addScaledVector(P.n, -P.head.dot(P.n)).normalize(); P.fwd.copy(P.head); P.r = planet.ground(P.n) + 3; P.vy = 0; P.air = true; P.sp = 0; follow(1, true); await new Promise((r) => setTimeout(r, 90)); busy = false; await ui.iris(false); sound.good()
}
async function enter(p: Place) {
  if (mode !== 'world' || busy || !ROOMS[p.id]) return; mode = 'class'; inside = p === CAVE ? 11 : PLACES.indexOf(p); asShape = null; planet.seek = false; input.x = input.y = 0; stick = null; ui.stick(null); held.clear(); sound.morph(); const loading = ROOMS[p.id]().catch(() => null); await ui.iris(true); ui.clear()
  const Game = await loading; if (!Game) { inside = -1; world(); await ui.iris(false); ui.toast('That door is stuck. Check the internet and try again.', 5); return }
  const here = (room = new Game(env, save.color, hi)); here.resize(W.w, W.h); ui.leave(() => here.leave()); warm(here.scene, here.camera); await new Promise((r) => setTimeout(r, 120)); await ui.iris(false)
  const before = has(p.id)
  try { for (;;) { const r = await here.session(save.plays[p.id]), was = has(p.id); save.plays[p.id]++; if (r.lanterns > save.lit[p.id]) { save.lit[p.id] = r.lanterns; buzz(40) } keep(); ui.coach(null); ui.ask(null); if ((await r.show(!was && has(p.id), has(p.id))) === 'out') break } } catch (e) { if (!(e instanceof Left)) console.error(e) }
  await ui.iris(true); room = null; here.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()) })
  const s = p === CAVE ? { n: siteOf('temple'), door: lands.caveDoor } : planet.spots.find((x) => x.place.id === p.id)!; if (p === CAVE && !before && has('temple')) { save.hats.push('temple'); wear('temple'); keep() } P.n.copy(s.door); P.fwd.copy(P.n).sub(s.n).normalize(); P.head.copy(s.n).sub(P.n).normalize(); me.setForm('blob'); P.r = planet.ground(P.n); P.air = false; inside = -1; world(); await ui.iris(false)
  if (!before && has(p.id)) { const t = SHAPES.find((x) => x.id === p.id)?.tip; if (t) ui.toast(t, 6); me.kick(6); sound.win() }
}
// a shout travels over the grass as a ring
const wave = { t: 9, n: new THREE.Vector3(), m: new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 64), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })) }; scene.add(wave.m)

// ---- input
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); if (mode === 'class') room?.down(e.clientX, e.clientY); else if (mode === 'world' && !stick) stick = { id: e.pointerId, x: e.clientX, y: e.clientY } })
canvas.addEventListener('pointermove', (e) => { if (mode === 'class') { room?.move(e.clientX, e.clientY); return } if (!stick || e.pointerId !== stick.id) return; let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const l = Math.hypot(dx, dy), m = 42; if (l > m) { dx *= m / l; dy *= m / l } if (l < 7) { input.x = input.y = 0 } else { input.x = dx / m; input.y = -dy / m } ui.stick(stick.x, stick.y, dx, dy) })
const lift = (e: PointerEvent) => { if (mode === 'class') room?.release(); if (stick && e.pointerId === stick.id) { stick = null; input.x = input.y = 0; ui.stick(null) } }; canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift)
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('keydown', (e) => {
  if ((e.target as HTMLElement).tagName === 'INPUT') return; if (mode === 'class') { if ((e.target as HTMLElement).tagName !== 'BUTTON') room?.keydown(e); return } if (document.getElementById('map')) return
  const k = e.key.toLowerCase(); held.add(k); if (mode !== 'world') return; if (k === ' ') { e.preventDefault(); if (!e.repeat) jump() } if (e.repeat) return
  const x = SHAPES.find((x) => x.key === k && ready(x)); if (x) shape(x.form); if (k === 'm') map(); if ((k === 'e' || k === 'enter') && (e.target as HTMLElement).tagName !== 'BUTTON') { if (near) near.act(); else if (folk.near) chat() }
})
addEventListener('keyup', (e) => { const k = e.key.toLowerCase(); held.delete(k); if (k === ' ') flapOn = false; if (mode === 'class') room?.keyup(e) }); addEventListener('blur', () => { held.clear(); flapOn = false; room?.release() })

// ---- world step
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), SUN = new THREE.Vector3(0.55, 0.3, 0.62).normalize(), eye = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), UP = new THREE.Vector3(0, 1, 0)
function walk(dt: number) {
  let ix = input.x, iy = input.y; if (!stick) { ix = (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0); iy = (held.has('w') || held.has('arrowup') ? 1 : 0) - (held.has('s') || held.has('arrowdown') ? 1 : 0) }
  if (busy || mode !== 'world') ix = iy = 0; const m = go(asShape), rooted = asShape === 'hourglass', l = Math.min(1, Math.hypot(ix, iy)); if (l) { used.move = true; P.still = 0 } else P.still += dt
  if (P.ride) {
    const x = P.ride; travel.seat(x, me.position); P.r = me.position.length(); P.n.copy(me.position).divideScalar(P.r); P.y = Math.max(0, P.r - planet.ground(P.n)); P.head.addScaledVector(P.n, -P.head.dot(P.n)).normalize(); if (ix) P.head.addScaledVector(v1.copy(P.head).cross(P.n), ix * dt * 1.8).normalize(); else P.head.lerp(x.fwd, 1 - Math.exp(-dt * 1.3)).addScaledVector(P.n, -P.head.dot(P.n)).normalize()
    P.fwd.copy(x.fwd); me.quaternion.slerp(x.g.quaternion, 1 - Math.exp(-dt * 12)); me.leanTo.set(0, 0); under.visible = false; me.faceName = P.y > 5 ? 'joy' : 'happy'; P.still = 0; worn.visible = !!worn.userData.on && me.form === 'blob' && !me.morphing; planet.player.value.copy(me.position); return
  }
  under.visible = true; P.head.addScaledVector(P.n, -P.head.dot(P.n)).normalize(); const right = v1.copy(P.head).cross(P.n); let fl = planet.floor(P.n, P.r); const sea = Math.abs(fl - R + 0.18) < 1e-3, ice = !sea && Math.abs(fl - R - 0.02) < 1e-3
  let top = P.air ? m.air ?? m.run : P.wet ? m.swim : m.run; if (l && !P.air && !P.wet) { v3.copy(P.n).addScaledVector(P.fwd, 0.5 / R).normalize(); top *= uphill(Math.max(0, (planet.floor(v3, P.r) - fl) / 0.5), asShape) }
  P.sp += (l * top - P.sp) * Math.min(1, dt * (ice && !P.air ? 1.3 : 8))
  if (l && !rooted) { v2.copy(P.head).multiplyScalar(iy).addScaledVector(right, ix).normalize(); P.fwd.addScaledVector(P.n, -P.fwd.dot(P.n)).lerp(v2, 1 - Math.exp(-dt * (ice ? 5 : 11))).addScaledVector(P.n, -P.fwd.dot(P.n)).normalize(); P.head.addScaledVector(right, ix * l * dt * 1.15).normalize() }
  P.n.addScaledVector(P.fwd, (P.sp * dt) / R).normalize()
  for (const o of planet.obstacles) { const d = o.n.distanceTo(P.n) * R, w = o.r + 0.42; if (d < w && d > 0.001 && P.r - fl < o.h) { v3.copy(P.n).sub(o.n).addScaledVector(P.n, -v3.dot(P.n)).normalize(); P.n.addScaledVector(v3, (w - d) / R).normalize() } }
  P.fwd.addScaledVector(P.n, -P.fwd.dot(P.n)).normalize(); fl = planet.floor(P.n, P.r); const k = Math.min(1.3, P.sp / 5.4); let hop = 0
  if (!P.air && P.r - fl > 0.55) { P.air = true; P.vy = 0; P.beat = 0 } // walked off an edge
  if (!P.air) {
    P.wet = sea; P.r = P.r < fl ? fl : THREE.MathUtils.damp(P.r, fl, 22, dt); const roo = asShape === 'kangaroo', a = Math.sin(P.ph); P.ph += dt * (roo ? 5 : 6 + 5 * Math.min(1, k)) * (k > 0.05 ? 1 : 0)
    if (k > 0.05 && Math.sign(a) !== Math.sign(Math.sin(P.ph))) { me.kick(-2.6 * k); if (P.wet) { sound.slide(420, 260, 0.1, 0.03 * k); goo.burst(me.position, '#dff6ff', 4, 1.6, 0.05) } else { sound.hop(k); if (k > 0.5) goo.burst(me.position, '#dff3ff', 2, 1.1, 0.035) } }
    hop = P.wet ? (asShape === 'fish' ? -0.34 : -0.16) + 0.07 * Math.sin(time.value * 2.6) : k > 0.05 ? Math.abs(Math.sin(P.ph)) * (roo ? 0.95 : 0.34) * k : 0
  } else {
    P.beat += dt; if (flapOn && m.flap && P.beat > 0.3) beat(); P.vy = airStep(m, P.vy, dt); P.r += P.vy * dt
    if (P.r <= fl && P.vy <= 0) { const hit = Math.min(1, -P.vy / 11), wet = sea; P.r = fl; P.vy = 0; P.air = false; P.wet = wet; P.ph = 0; off = ''; me.kick(-4 - 7 * hit); if (wet) splash(); else { sound.land(); goo.burst(me.position, save.color, 6 + Math.floor(hit * 22), 1.6 + hit * 2.4, 0.07); buzz(10) } if (asShape === 'cube') { quake = 0.7; wave.t = 0; wave.n.copy(P.n); folk.cheer(P.n, 9, 9); sound.note(55, 0, 0.3, 0.7, 'triangle') } }
  }
  P.hop = THREE.MathUtils.damp(P.hop, hop, k > 0.05 && !P.wet ? 60 : 10, dt); P.y = P.r - planet.ground(P.n) + (P.air ? 0 : Math.max(0, P.hop))
  me.position.copy(P.n).multiplyScalar(P.r + (P.air ? 0 : P.hop)); const facing = rooted || (P.still > 1.1 && !P.air && !P.wet) || mode === 'land'; stand(P.n, facing ? v2.copy(P.head).negate().addScaledVector(v1, 0.35) : P.fwd, qz); if (P.air && (m.air || asShape === 'fish')) qz.multiply(tilt.setFromAxisAngle(AX, THREE.MathUtils.clamp(-P.vy * 0.07, -0.7, 0.6) + (m.air ? 0.25 * Math.min(1, k) : 0)))
  me.quaternion.slerp(qz, 1 - Math.exp(-dt * (facing ? 6 : 12))); me.leanTo.set(0, m.air && P.air ? 0 : -0.3 * Math.min(1, k)); me.sandOn = THREE.MathUtils.damp(me.sandOn, rooted ? 1 : 0, 5, dt); me.sand = rooted ? Math.min(1, me.sand + dt / 6) : 0; me.glow = asShape === 'bulb' ? 1.3 : 0
  const gap = Math.max(0, P.r - fl); under.position.copy(P.n).multiplyScalar(fl + 0.05); under.quaternion.setFromUnitVectors(v3.set(0, 0, 1), P.n); under.scale.setScalar(0.82 / (1 + Math.min(gap, 3) * 0.3)); under.material.opacity = P.wet ? 0 : 1 / (1 + Math.min(gap, 4) * 0.8)
  worn.visible = !!worn.userData.on && me.form === 'blob' && !me.morphing
  me.faceName = rooted ? 'calm' : asShape === 'magnifier' ? 'curious' : P.still > 12 ? 'asleep' : P.air && m.air ? 'joy' : P.air && gap > 2 ? 'wow' : 'happy'; planet.bloomAmt.value = THREE.MathUtils.damp(planet.bloomAmt.value, rooted ? 1 : 0, rooted ? 0.9 : 1.4, dt); planet.player.value.copy(me.position)
  if (asShape === 'magnifier') planet.glints.forEach((x, i) => { if (!x.got && x.n.distanceTo(P.n) * R < 1.1) { x.got = true; save.glints |= 1 << i; keep(); sound.good(); buzz(20); goo.burst(x.m.position, '#ffe08a', 22, 3, 0.07); ui.goal(T('{n} of 12 glints found', { n: glintCount() })); if (glintCount() === 12) { sound.win(); ui.toast('All twelve glints. You looked closer than anyone.', 5) } } })
  if (asShape === 'clock') sky.skew += dt * 16
  if (asShape === 'heart' && (P.beat += dt) > 0.7) { P.beat = 0; folk.cheer(P.n, 5, 5); goo.burst(v3.copy(me.position).addScaledVector(P.n, 1), '#ff8fb8', 3, 1.6, 0.07) }
  if (asShape === 'pencil' && !P.air && l) ink.draw(P.n, fl)
  if (rooted && Math.random() < dt * 9 * planet.bloomAmt.value) { const a = Math.random() * 6.3; v3.copy(P.head).applyAxisAngle(P.n, a).multiplyScalar(0.6 + Math.random() * 2); goo.burst(v3.add(me.position).addScaledVector(P.n, 0.25), ['#ffc64a', '#ff9fc0', '#ffffff'][Math.floor(Math.random() * 3)], 1, 1.1, 0.06, 1.2) }
  if (P.wet && asShape !== 'fish' && !tipped.has('water')) { tipped.add('water'); if (!tipped.has('fish')) ui.toast('Water! A fish swims three times faster.') }
}
const AX = new THREE.Vector3(1, 0, 0), tilt = new THREE.Quaternion(); let quake = 0
/** the pencil leaves a line; the oldest dots go first */
const ink = (() => { const N = 420, m = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 12), new THREE.MeshBasicMaterial({ color: '#ffffff' }), N), last = new THREE.Vector3(), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color(); m.count = 0; m.frustumCulled = false; scene.add(m); let i = 0
  return { draw(n: THREE.Vector3, r: number) { if (n.distanceTo(last) * R < 0.2) return; last.copy(n); m.setMatrixAt(i, mx.compose(p.copy(n).multiplyScalar(r + 0.05), q.setFromUnitVectors(UP, n), one)); m.setColorAt(i, c.setHSL((time.value * 0.06) % 1, 0.85, 0.66)); i = (i + 1) % N; m.count = Math.max(m.count, i || N); m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true } } })()
const qz = new THREE.Quaternion()
function follow(dt: number, snap = false) {
  const a = W.w / W.h, tall = a < 0.8, big = P.ride ? 1.75 : asShape === 'steps' ? 1.5 : P.air && go(asShape).air ? 1.25 : 1, D0 = (tall ? 6.9 : 6.1) * big, H = (tall ? 3.7 : 3.0) * big, over = P.ride ? 0 : P.r - planet.floor(P.n, P.r), want = P.r - over + (over < 1.4 ? over * 0.5 : over - 0.7); P.cam = snap || Math.abs(want - P.cam) > 12 ? want : THREE.MathUtils.damp(P.cam, want, P.air ? 9 : 7, dt)
  // stay in front of whatever stands behind the player
  let D = D0; const side = v1.copy(P.head).cross(P.n), rise = H / D0; for (const o of planet.obstacles) { if (o.h < 1.4 || o.r < 0.6) continue; v3.copy(o.n).sub(P.n).multiplyScalar(R); const back = -v3.dot(P.head), w = Math.abs(v3.dot(side)); if (back > 0.5 && back - o.r < D && w < o.r * 0.95 + 0.25 && P.cam + back * rise < planet.ground(o.n) + o.h + 0.4) D = Math.min(D, Math.max(3.7, back - o.r - 0.25)) }
  P.dist = snap ? D : THREE.MathUtils.damp(P.dist, D, D < P.dist ? 9 : 2.5, dt); D = P.dist
  const high = P.ride || go(asShape).air ? THREE.MathUtils.smoothstep(P.y, 3, 11) : 0 // from far up, look down at the world
  eye.copy(P.n).multiplyScalar(P.cam + H * (0.8 + 0.2 * (D / D0)) + high * (tall ? 2 : 2.6)).addScaledVector(P.head, -D); look.copy(P.n).multiplyScalar(P.cam + (tall ? 0.75 : 1.0) * big - high * 2.4).addScaledVector(P.head, 1.6)
  let lift = 0; for (const f of [0.35, 0.7, 1]) { v3.copy(look).lerp(eye, f); const h = v3.length(), g = planet.ground(v3.normalize()) + 0.55 + 0.5 * f; lift = Math.max(lift, (g - h) / f) } if (lift > 0) eye.addScaledVector(P.n, Math.min(lift, 9))
  const k = snap ? 1 : 1 - Math.exp(-dt * (P.ride ? 14 : 7)); cEye.lerp(eye, k); cLook.lerp(look, snap ? 1 : 1 - Math.exp(-dt * (P.ride ? 20 : 11))); up.lerp(P.n, k).normalize()
}
const cEye = new THREE.Vector3(), cLook = new THREE.Vector3(), sEye = new THREE.Vector3(), sUp = new THREE.Vector3(0, 1, 0), FOVS = () => (W.w / W.h < 0.8 ? 56 : 46)
function space(out: THREE.Vector3) { const t = time.value * 0.05 + 0.35, d = W.w / W.h < 0.8 ? 166 : 137; return out.set(Math.sin(t) * 0.72, 0.62, Math.cos(t) * 0.72).normalize().multiplyScalar(d) }
const ringCard = { name: 'Travel ring', line: 'Step through to any place you have found.', btn: 'Open the map' }
function findNear() {
  let to: Near | null = null, bd = 5.4; const low = P.r - planet.ground(P.n) < 3, set = (d: number, n: Near) => { if (d < bd) { bd = d; to = n } }
  if (!P.ride && !busy) {
    if (low) for (const s of planet.spots) set(Math.min(s.n.distanceTo(P.n), s.door.distanceTo(P.n) + 0.05) * R, { key: s.place.id, card: { ...s.place, btn: s.place.open ? 'Go in' : undefined, note: 'Still being built' }, act: () => s.place.open && enter(s.place) })
    if (low) for (const g of lands.gates) { const d = ang(g.n, P.n); if (d < 9 && !save.found.includes(g.mark.id)) { save.found.push(g.mark.id); keep(); sound.good(); ui.toast(T('You found a new place: {name}', { name: g.mark.name }), 4) } if (d < 1.9) set(d, { key: 'ring' + g.mark.id, card: ringCard, act: map }) }
    if (low) { const d = ang(lands.caveDoor, P.n); if (d < 9 && !save.found.includes('temple')) { save.found.push('temple'); keep(); sound.good(); ui.toast(T('You found a new place: {name}', { name: CAVE.name }), 4) } set(d + 1.5, { key: 'temple', card: { ...CAVE, btn: 'Go in' }, act: () => enter(CAVE) }) }
    for (const x of travel.rides) { const d = x.g.position.distanceTo(me.position); if (d < 4.6 && off !== x.id) set(d * 0.8, { key: x.id, card: { name: x.name, line: x.line, btn: 'Climb on' }, act: () => board(x) }) }
    const g = low ? toys.peg(P.n) : -1; if (g >= 0) set(1.4, { key: 'kite' + g + (toys.mine === g), card: toys.mine === g ? { name: 'Your kite', line: 'Leave it here for the next Rumi?', btn: 'Tie it' } : { name: 'A kite', line: 'Take it for a walk. It follows your hand.', btn: 'Fly it' }, act: () => { toys.mine = toys.mine === g ? -1 : g; near = null; ui.card(null); sound.good(); me.kick(5); off = '' } })
    const b = folk.near, e = b?.p.errand; if (b && e && !save.hats.includes(b.p.id) && folk.job !== b.p) set(0.1, { key: 'help' + b.p.id, card: { name: T('Help {name}?', { name: b.p.name }), line: e.goal, btn: 'I will help' }, act: () => { folk.take(b.p); near = null; ui.card(null); ui.goal(goal()); sound.good(); b.s.kick(6); b.joy = 2; words('Thank you! I will wait right here.') } })
  }
  const was = near?.key, now = to as Near | null; if (now?.key !== was) { near = now; ui.card(now?.card ?? null, () => near?.act()); if (now) sound.tap(); const keys = document.getElementById('keys'); if (keys) keys.style.display = now ? 'none' : '' }
}
function board(x: Ride) { P.ride = x; toys.mine = -1; P.air = false; P.wet = false; P.sp = 0; if (asShape) shape(null); ui.card(null); near = null; sound.jump(); me.kick(6); P.head.copy(x.fwd); ui.goal(x.idle > 0 ? 'Hold on. We leave soon. Press jump to get off.' : 'Press jump to get off.') }
// people talk in a bubble over their heads; a tap or E brings the next line
const words = (t: string) => { const b = folk.near; if (!b) return; ui.say(b.p.name, t); b.s.talk(0.5 + t.length * 0.03); [0, 1, 2, 3].forEach((i) => setTimeout(() => sound.say(b.line * 3 + i), i * 90)); const el = document.getElementById('say'); if (el) { el.classList.add('tap'); el.onclick = chat } }
function chat() { const b = folk.near; if (!b) return; const done = save.hats.includes(b.p.id), e = b.p.errand; words(e && !done && folk.job !== b.p && b.line++ % 2 === 0 ? e.ask : folk.says(b, { night: sky.now.night, season: sky.now.season, weather: sky.weather, done })) }
let talking = ''; function people2(dt: number) {
  const ev = folk.tick(dt, Date.now() / 1000, sky.now.night, P.n, me.position), b = mode === 'world' && !busy && !P.ride ? folk.near : null
  if (ev === 'got') { sound.good(); buzz(30); goo.burst(me.position, '#ffe08a', 26, 3, 0.08); ui.goal(goal()) }
  if (b && talking !== b.p.id) { talking = b.p.id; if (folk.job === b.p && folk.carrying) { const e = b.p.errand!; folk.drop(); save.hats.push(b.p.id); wear(b.p.id); keep(); sound.win(); b.joy = 4; b.s.kick(8); me.kick(8); if (asShape) shape(null); goo.burst(me.position, '#ffd36b', 40, 4, 0.09); words(e.thanks); ui.goal(goal()); ui.toast(T('{name} gave you a hat! {n} of {all} friends helped.', { name: b.p.name, n: save.hats.filter((x) => x !== 'temple').length, all: FOLK.filter((x) => x.errand).length }), 5) } else if (b.p.errand && !save.hats.includes(b.p.id) && folk.job !== b.p) words(b.p.errand.ask); else chat() }
  if (!b && talking) { talking = ''; ui.say(null) }
  if (b) { folk.head(b, v1).project(camera); ui.sayAt((v1.x * 0.5 + 0.5) * W.w, (-v1.y * 0.5 + 0.5) * W.h) }
}
/** where the light leads: the lost thing, its owner, or the next building */
const target = () => (folk.job ? (folk.carrying ? folk.all.find((b) => b.p === folk.job)!.n : folk.item.position.clone().normalize()) : todo() ? planet.spots.find((s) => s.place.id === todo()!.id)!.n : null)
/** the spark follows the roads: it leads to the next junction until the building itself is the nearest step */
function route(p: Place): THREE.Vector3 {
  const door = (id: string) => planet.spots.find((s) => s.place.id === id)!, from = (id: string) => ROADS.find(([, b]) => b === id)?.[0] ?? '', chain = [p.id]; while (chain[0]) chain.unshift(from(chain[0]))
  let i = chain.length - 1; const near = (id: string) => (id ? door(id).n : SITES[0].n).distanceTo(P.n) * R; for (let k = chain.length - 1; k >= 0; k--) if (near(chain[k]) < near(chain[i])) i = k
  const next = near(chain[i]) < 5.5 || i === chain.length - 1 ? Math.min(i + 1, chain.length - 1) : i; return chain[next] ? (next === chain.length - 1 ? door(chain[next]).door : door(chain[next]).n) : SITES[0].n
}

// ---- loop
const EVE = new THREE.Color('#ff9a5c'), MOON = new THREE.Color('#9fc2ff'), MOONSKY = new THREE.Color('#4a78d8'), MOONLAND = new THREE.Color('#1c3f66'), landN = new THREE.Vector3(); let land = landAt(P.n), shake = 0
let last = performance.now(), span = 0, good = 0, frames = 0
function frame(now: number) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, 0.1); time.value += dt; frames++; crew.send(raw, mine)
  // keep it smooth: lower or raise resolution, never the gameplay. Judged on a real average: after a stall the browser sends a few quick frames that hide it
  span += raw; if (document.hidden || raw > 3) span = frames = 0
  if (span > 1.5) { const fps = frames / span; span = frames = 0; if (fps < 40 && dpr > 0.6) { dpr = Math.max(0.6, dpr * (fps < 24 ? 0.75 : 0.87)); good = 0; resize() } else if (fps < 56) good = 0; else if (++good > 8 && dpr < maxDpr) { dpr = Math.min(maxDpr, dpr * 1.12); good = 0; resize() } }
  if (mode === 'class' && room) { for (let r = Math.min(raw, 1.5); r > 0 && room; r -= 0.2) room.update(Math.min(r, 0.2)); /* waiting time must be real time, even on a slow phone */ if (room) draw(room.scene, room.camera); return }
  const fog = scene.fog as THREE.Fog
  if (mode === 'title') { travel.tick(dt, Date.now() / 1000, cEye); space(cEye); cLook.set(0, 0, 0); up.set(0, 1, 0); camera.fov = 40; me.visible = false; const wide = W.w / W.h > 0.9; camera.setViewOffset(W.w, W.h, wide ? -W.w * 0.21 : 0, wide ? 0 : W.h * 0.17, W.w, W.h); planet.space.value = 1; fog.near = 400; fog.far = 900 }
  else {
    me.visible = true; travel.tick(dt, Date.now() / 1000, cEye); walk(dt); toys.tick(dt, Date.now() / 1000, v2.copy(P.fwd).cross(P.n).multiplyScalar(0.45).add(me.position).addScaledVector(P.n, 0.55), P.head, cEye); if (mode === 'world' && !P.ride && P.y < 4 && toys.whirlN.distanceTo(P.n) * R < 1.7) { P.air = true; P.wet = false; P.vy = 15; P.beat = 0; me.kick(9); sound.slide(260, 900, 0.5, 0.12); buzz(30); goo.burst(me.position, '#ffe2a0', 20, 4, 0.07); if (!tipped.has('whirl')) { tipped.add('whirl'); ui.toast('The whirlwind throws you up! A bird could glide from here.') } }
    if (mode === 'land') { landT = Math.min(1, landT + Math.min(raw, 0.3) / 3); const e = landT < 0.5 ? 4 * landT ** 3 : 1 - (-2 * landT + 2) ** 3 / 2; follow(dt, true); v1.copy(cEye); cEye.lerpVectors(sEye, v1, e); cLook.multiplyScalar(e); up.lerpVectors(sUp, P.n, e).normalize(); camera.fov = THREE.MathUtils.lerp(40, FOVS(), e); const wide = W.w / W.h > 0.9, k = 1 - e; camera.setViewOffset(W.w, W.h, wide ? -W.w * 0.21 * k : 0, wide ? 0 : W.h * 0.17 * k, W.w, W.h); planet.space.value = 1 - THREE.MathUtils.smoothstep(e, 0.35, 0.95); fog.near = THREE.MathUtils.lerp(400, 24, e ** 0.2); fog.far = THREE.MathUtils.lerp(900, 86, e ** 0.2); if (landT === 1) { camera.clearViewOffset(); world() } }
    else { follow(dt); camera.fov = THREE.MathUtils.damp(camera.fov, FOVS() + Math.min(9, P.sp) * 0.7, 4, dt); findNear(); if (used.move && used.jump) ui.keys(null) }
  }
  camera.position.copy(cEye); if (shake > 0.01) camera.position.add(v1.set(Math.sin(time.value * 47), Math.sin(time.value * 53), Math.sin(time.value * 61)).multiplyScalar(shake * 0.14)); camera.up.copy(up); camera.lookAt(cLook); camera.updateProjectionMatrix()
  const c = mode === 'title' ? v1.copy(cEye).normalize() : P.n, out = mode !== 'title'; sky.u.up.value.copy(c); if (landN.distanceToSquared(P.n) > 1e-4) { landN.copy(P.n); land = landAt(P.n) } sky.face.copy(P.head); sky.tick(dt, c, me.position, land, out)
  const night = sky.now.night, dusk = sky.now.dusk, grey = sky.grey; if (out) { scene.fog!.color.copy(sky.fog); v2.copy(sky.sunDir) } else v2.copy(SUN).addScaledVector(c, -SUN.dot(c)).normalize().multiplyScalar(0.95).add(c).normalize()
  sun.target.position.copy(c).multiplyScalar(R); sun.position.copy(sun.target.position).addScaledVector(v2, 30); hemi.position.copy(c); sun.castShadow = out; const k = out ? 1 : 0; sun.intensity = THREE.MathUtils.lerp(2.9 - dusk * 0.5, 1.15, night * k) * (1 - grey * 0.45 * k) + sky.flash * 1.5; sun.color.set('#ffe2b4').lerp(EVE, dusk * 0.7 * k).lerp(MOON, night * (1 - dusk * 0.5) * k); hemi.intensity = THREE.MathUtils.lerp(0.62, 0.5, night * k) + grey * 0.12 * k; hemi.color.set('#a9d2ff').lerp(MOONSKY, night * k); hemi.groundColor.set('#3f8a78').lerp(MOONLAND, night * k); scene.environmentIntensity = THREE.MathUtils.lerp(0.7, 0.34, night * k)
  wave.t += dt; wave.m.visible = wave.t < 1.1; if (wave.m.visible) { const k = wave.t / 1.1; wave.m.position.copy(wave.n).multiplyScalar(planet.ground(wave.n) + 0.5); wave.m.quaternion.setFromUnitVectors(v3.set(0, 0, 1), wave.n); wave.m.scale.setScalar(0.6 + k * 6); wave.m.material.opacity = (1 - k) * 0.8 }
  const to = mode === 'world' && !P.ride ? todo() : undefined, job = mode === 'world' && folk.job ? target() : null; spark.visible = job ? ang(job, P.n) > 3 : !!to && near?.key !== to.id; if (spark.visible) { const d = job ?? route(to!), a = Math.acos(Math.min(1, P.n.dot(d))), s = a < 0.001 ? 1 : Math.min(1, (3.1 + Math.sin(time.value * 1.7) * 0.5) / (a * R)); v3.copy(P.n).lerp(d, s).normalize(); spark.position.lerp(v3.multiplyScalar(Math.max(planet.ground(v3), P.air ? P.r : 0) + 0.95 + Math.sin(time.value * 3) * 0.14), Math.min(1, dt * 5)) }
  if (crew.step(dt, P.n, mode !== 'title') && mode === 'world') { me.kick(6); sound.good(); buzz(12) }
  if (mode === 'world' || mode === 'land') { const e = life.tick(dt, { n: P.n, pos: me.position, form: asShape ?? 'blob', y: P.y }, cEye, sky); if (e) { ui.toast(e.fact ? `${e.text} ${e.fact}` : e.text, 6); if (e.kind === 'pet') try { localStorage.setItem('rumi-pet', JSON.stringify(life.petState)) } catch { /* private mode */ } } } // [life]
  me.update(dt); goo.up.copy(P.n); goo.tick(dt); planet.update(dt, cEye); quake = Math.max(0, quake - dt); shake = Math.max(quake, lands.tick(dt, P.n, cEye)); if (mode !== 'title') people2(dt); draw(scene, camera)
}
function draw(s: THREE.Scene, c: THREE.PerspectiveCamera) { if (composer) { pass.scene = s; pass.camera = c; composer.render() } else renderer.render(s, c) }

const at = q.get('at')?.match(/^(\d+),(\d+)$/), mark = MARKS.find((m) => m.id === q.get('at')); if (at) P.n.copy(dirOf(+at[1], +at[2])); else if (mark) P.n.copy(siteOf(mark.id)); if (at || mark) { P.head.set(0, 1, 0).addScaledVector(P.n, -P.n.y).negate().normalize(); if (q.get('face')) P.head.applyAxisAngle(P.n, (+q.get('face')! * Math.PI) / 180); P.fwd.copy(P.head) } // ?at=122,110 or ?at=harbour
const start = planet.spots.find((x) => x.place.id === (q.get('play') ?? q.get('at'))); if (start) { P.n.copy(start.door); P.head.copy(start.n).sub(P.n).normalize(); P.fwd.copy(P.head) } // ?at=mistake lands beside that building, ?play=mistake opens the game itself
resize(); planet.hide(save.glints); OPEN.forEach((p) => planet.setLanterns(p.id, save.lit[p.id])); ui.snd(); requestAnimationFrame((t) => { frame(t); setTimeout(() => ui.iris(false), 60) })
ui.title(save.name, save.color, !!SERVER, (c) => { save.color = c; me.setColor(c) }).then((name) => { save.name = name; keep(); if ((start?.place.open || q.get('play') === 'temple') && q.get('play')) { P.r = planet.ground(P.n); P.air = false; camera.clearViewOffset(); planet.space.value = 0; Object.assign(scene.fog!, { near: 24, far: 86 }); follow(1, true); world(); enter(start?.place ?? CAVE); return } space(sEye); mode = 'land'; landT = 0; P.r = planet.ground(P.n) + 15; P.vy = 0; P.air = true; spark.position.copy(P.n).multiplyScalar(R + 2); sound.morph() })
// on this computer only: jump around for pictures and tests
if (location.hostname === 'localhost') Object.assign(window, { dev: { get room() { return room }, THREE, composer, sun, toys, missing, travel, folk, save, shape, board, jumpTo, renderer, scene, planet, sky, lands, P, me, camera }, rumiGo: (where: string, face: number, o: Sky['fixed']) => { const a = where.match(/^(\d+),(\d+)$/), s = a ? null : planet.spots.find((x) => x.place.id === where); P.n.copy(a ? dirOf(+a[1], +a[2]) : s ? s.door : siteOf(where)); if (s) P.head.copy(s.n).sub(P.n); else P.head.set(0, 1, 0).addScaledVector(P.n, -P.n.y).negate(); P.head.normalize().applyAxisAngle(P.n, (face * Math.PI) / 180); P.fwd.copy(P.head); P.r = planet.ground(P.n); P.air = false; P.ride = null; P.vy = 0; P.still = 0; sky.fixed = o; follow(1, true) } })
// read-only peek for automated play tests
Object.assign(window, { rumiWorld: () => ({ mode, dpr, hi, n: P.n.toArray(), near: near?.key ?? null, form: asShape, y: P.y, r: P.r - R, air: P.air, wet: P.wet, ride: P.ride?.id ?? null, hats: save.hats, job: folk.job?.id ?? null, carrying: folk.carrying, folk: folk.near?.p.id ?? null, found: save.found, place: room?.constructor.name, phase: room?.phase, ...(room && inside === 0 ? { up: (room as Classroom).up, waited: (room as Classroom).waited, hands: (room as Classroom).pupils.map((p) => room!.px(p.home.x, p.home.y + 0.75, p.home.z)) } : {}), calls: renderer.info.render.calls, programs: renderer.info.programs?.length, tris: renderer.info.render.triangles, heading: P.head.toArray(), fwd: P.fwd.toArray(), mates: [...crew.mates.values()].map((m) => ({ n: m.n.toArray(), s: m.s, on: m.slime.visible })), spark: (todo() ? route(todo()!) : P.n).toArray(), lit: save.lit, glints: glintCount() }) })
