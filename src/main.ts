import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { buzz, sound } from './audio.ts'
import { Classroom, Left } from './classroom.ts'
import { makeEnv } from './env.ts'
import { Goo } from './goo.ts'
import { R, SITES } from './ground.ts'
import { EARN } from './rounds.ts'
import { PLACES } from './places.ts'
import { Planet, stand, type Spot } from './planet.ts'
import type { FormName } from './sdf.ts'
import { Slime, time } from './slime.ts'
import { COLORS, makeThumbs, ui } from './ui.ts'

// ---- saved progress (this device only)
interface Save { name: string; color: string; hourglass: boolean; lanterns: number; plays: number }
const save: Save = { name: '', color: COLORS[0][0], hourglass: false, lanterns: 0, plays: 0 }
try { const s = JSON.parse(localStorage.getItem('rumi-world') ?? '{}'); if (typeof s.name === 'string') save.name = s.name.slice(0, 12); if (COLORS.some(([c]) => c === s.color)) save.color = s.color; save.hourglass = s.hourglass === true; save.lanterns = Math.min(4, Math.max(0, s.lanterns | 0)); save.plays = Math.max(0, s.plays | 0) } catch { /* first visit or storage blocked */ }
const keep = () => { try { localStorage.setItem('rumi-world', JSON.stringify(save)) } catch { /* private mode */ } }

// ---- renderer
const q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches
const hi = q.get('q') ? q.get('q') === 'high' : !touch && (navigator.hardwareConcurrency ?? 4) >= 8
const canvas = document.getElementById('c') as HTMLCanvasElement, renderer = new THREE.WebGLRenderer({ canvas, antialias: !hi, powerPreference: 'high-performance' })
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.94; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap
const maxDpr = Math.min(devicePixelRatio, hi ? 2 : 1.75); let dpr = Math.min(maxDpr, 1.5)
makeThumbs([...PLACES.map((p) => [p.form, p.color] as [FormName, string]), ['question', '#7fe0c0'], ['ear', '#9fe070'], ['star', '#ffd36b'], ['megaphone', '#ffb39a'], ['magnifier', '#8fd0ff']])
const env = makeEnv(renderer), scene = new THREE.Scene(); scene.environment = env; scene.environmentIntensity = 0.7; scene.fog = new THREE.Fog('#d5ecec', 400, 900)
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 600), planet = new Planet(hi); scene.add(planet)
const hemi = new THREE.HemisphereLight('#a9d2ff', '#3f8a78', 0.62), sun = new THREE.DirectionalLight('#ffe2b4', 2.9); sun.castShadow = true; sun.shadow.mapSize.setScalar(hi ? 2048 : 1024); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 }); sun.shadow.normalBias = 0.05; sun.shadow.radius = 4; scene.add(hemi, sun, sun.target)
const composer = hi ? new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })) : null, pass = new RenderPass(scene, camera)
if (composer) { composer.addPass(pass); composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.6, 1.15)); composer.addPass(new OutputPass()) }

// ---- player
const me = new Slime({ color: save.color }, true); me.scale.setScalar(0.54); scene.add(me)
// soft contact shadow, so the slime sits on the ground even where the sun shadow falls behind it
const blobTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(0,31,63,.62)'); r.addColorStop(0.55, 'rgba(0,31,63,.42)'); r.addColorStop(1, 'rgba(0,31,63,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })()
const under = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); scene.add(under)
const goo = new Goo(); scene.add(goo)
const P = { n: SITES[0].n.clone(), fwd: new THREE.Vector3(0, 0, -1), head: new THREE.Vector3(0, 0, -1), y: 14, vy: 0, sp: 0, ph: 0, air: true, still: 2 }
const spark = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffe08a' })); const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,214,110,.9)'); r.addColorStop(1, 'rgba(255,190,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) })(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); halo.scale.setScalar(0.8); spark.add(halo); spark.visible = false; scene.add(spark)
let mode: 'title' | 'land' | 'world' | 'class' = 'title', room: Classroom | null = null, near: Spot | null = null, landT = 0, camK = 0, used = { move: false, jump: false }
const input = { x: 0, y: 0 }, held = new Set<string>(); let stick: { id: number; x: number; y: number } | null = null, asShape = false
const W = { w: 1, h: 1 }
function resize() { W.w = innerWidth; W.h = innerHeight; renderer.setPixelRatio(dpr); renderer.setSize(W.w, W.h, false); composer?.setPixelRatio(dpr); composer?.setSize(W.w, W.h); camera.aspect = W.w / W.h; camera.updateProjectionMatrix(); room?.resize(W.w, W.h) }
addEventListener('resize', resize)

const jump = () => { if (mode === 'world' && !P.air) { P.vy = 6.6; P.air = true; me.kick(7); sound.jump(); used.jump = true } }
const shape = (on: boolean) => { if (mode !== 'world' || !save.hourglass || on === asShape) return; asShape = on; me.morph(on ? 'hourglass' : 'blob', 0.42); sound.morph(); sound.pad(on ? 0.34 : 0.1); goo.burst(me.position.clone().addScaledVector(P.n, 0.6), save.color, 10, 2.4, 0.06) }
function world() {
  mode = 'world'; ui.clear(); ui.world({ jump, shape, hasShape: save.hourglass, touch }); near = null; planet.setLanterns(save.lanterns)
  ui.goal(save.hourglass ? `${save.lanterns} of 4 lanterns lit` : 'Follow the light to The Quiet Class'); if (!touch && !(used.move && used.jump)) ui.keys('<kbd>W A S D</kbd> to move &nbsp; <kbd>Space</kbd> to jump'); sound.pad(0.1)
}
async function enter() {
  if (mode !== 'world') return; mode = 'class'; asShape = false; input.x = input.y = 0; stick = null; ui.stick(null); held.clear(); sound.morph(); await ui.iris(true); ui.clear()
  room = new Classroom(env, save.color, hi); room.resize(W.w, W.h); const me2 = room; ui.leave(() => me2.leave()); renderer.compile(room.scene, room.camera); await new Promise((r) => setTimeout(r, 120)); await ui.iris(false)
  let isNew = false
  try { for (;;) { const r = await me2.play(save.plays, { onLantern: () => {} }); isNew = !save.hourglass && r.lanterns >= EARN; save.hourglass ||= isNew; save.plays++; const better = r.lanterns > save.lanterns; save.lanterns = Math.max(save.lanterns, r.lanterns); keep(); ui.coach(null); ui.ask(null); if (better) buzz(40); const next = await ui.results({ ...r, isNew, has: save.hourglass }); if (next === 'out') break } } catch (e) { if (!(e instanceof Left)) { console.error(e) } }
  await ui.iris(true); room = null; me2.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.material) (Array.isArray(m.material) ? m.material : [m.material]).forEach((x) => x.dispose()) })
  const s = planet.spots.find((x) => x.place.id === 'quiet')!; P.n.copy(s.door); P.fwd.copy(P.n).sub(s.n).normalize(); P.head.copy(s.n).sub(P.n).addScaledVector(P.n, 0).normalize(); me.setForm('blob'); world(); await ui.iris(false)
  if (isNew) { ui.toast('New shape: hourglass. Hold its button on the grass and wait.', 5); me.kick(6); sound.win() }
}

// ---- input
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); if (mode === 'class') room?.down(e.clientX, e.clientY); else if (mode === 'world' && !stick) stick = { id: e.pointerId, x: e.clientX, y: e.clientY } })
canvas.addEventListener('pointermove', (e) => { if (!stick || e.pointerId !== stick.id) return; let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const l = Math.hypot(dx, dy), m = 42; if (l > m) { dx *= m / l; dy *= m / l } if (l < 7) { input.x = input.y = 0 } else { input.x = dx / m; input.y = -dy / m } ui.stick(stick.x, stick.y, dx, dy) })
const lift = (e: PointerEvent) => { if (mode === 'class') room?.release(); if (stick && e.pointerId === stick.id) { stick = null; input.x = input.y = 0; ui.stick(null) } }; canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift)
canvas.addEventListener('contextmenu', (e) => e.preventDefault())
addEventListener('keydown', (e) => { if ((e.target as HTMLElement).tagName === 'INPUT') return; if (mode === 'class') { if ((e.target as HTMLElement).tagName !== 'BUTTON') room?.keydown(e); return } const k = e.key.toLowerCase(); held.add(k); if (mode === 'world') { if (k === ' ') { e.preventDefault(); if (!e.repeat) jump() } if (k === 'q' && !e.repeat) shape(true); if ((k === 'e' || k === 'enter') && near?.place.open) enter() } })
addEventListener('keyup', (e) => { held.delete(e.key.toLowerCase()); if (mode === 'class') room?.keyup(e); if (e.key.toLowerCase() === 'q') shape(false) }); addEventListener('blur', () => { held.clear(); room?.release(); shape(false) })

// ---- world step
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), SUN = new THREE.Vector3(0.55, 0.3, 0.62).normalize(), eye = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0)
function walk(dt: number) {
  let ix = input.x, iy = input.y; if (!stick) { ix = (held.has('d') || held.has('arrowright') ? 1 : 0) - (held.has('a') || held.has('arrowleft') ? 1 : 0); iy = (held.has('w') || held.has('arrowup') ? 1 : 0) - (held.has('s') || held.has('arrowdown') ? 1 : 0) }
  const l = Math.min(1, Math.hypot(ix, iy)); if (l) { used.move = true; P.still = 0 } else P.still += dt
  P.head.addScaledVector(P.n, -P.head.dot(P.n)).normalize(); const right = v1.copy(P.head).cross(P.n)
  P.sp += ((asShape ? 0 : l * 5.4) - P.sp) * Math.min(1, dt * 8)
  if (l && !asShape) { v2.copy(P.head).multiplyScalar(iy).addScaledVector(right, ix).normalize(); P.fwd.addScaledVector(P.n, -P.fwd.dot(P.n)).lerp(v2, 1 - Math.exp(-dt * 11)).addScaledVector(P.n, -P.fwd.dot(P.n)).normalize(); P.head.addScaledVector(right, ix * l * dt * 1.15).normalize() }
  P.n.addScaledVector(P.fwd, (P.sp * dt) / R).normalize()
  for (const o of planet.obstacles) { const d = o.n.distanceTo(P.n) * R, m = o.r + 0.42; if (d < m && d > 0.001) { v3.copy(P.n).sub(o.n).addScaledVector(P.n, -v3.dot(P.n)).normalize(); P.n.addScaledVector(v3, (m - d) / R).normalize() } }
  P.fwd.addScaledVector(P.n, -P.fwd.dot(P.n)).normalize()
  const k = P.sp / 5.4; if (!P.air) { const a = Math.sin(P.ph); P.ph += dt * (6 + 5 * k) * (k > 0.05 ? 1 : 0); if (k > 0.05 && Math.sign(a) !== Math.sign(Math.sin(P.ph))) { me.kick(-2.6 * k); sound.hop(k); if (k > 0.5) goo.burst(me.position, '#dff3ff', 2, 1.1, 0.035) } P.y = k > 0.05 ? Math.abs(Math.sin(P.ph)) * 0.34 * k : P.y * Math.exp(-dt * 18) }
  else { P.vy -= 17 * dt; P.y += P.vy * dt; if (P.y <= 0) { const hit = Math.min(1, -P.vy / 11); P.y = 0; P.vy = 0; P.air = false; P.ph = 0; me.kick(-4 - 7 * hit); sound.land(); goo.burst(me.position, save.color, 6 + Math.floor(hit * 22), 1.6 + hit * 2.4, 0.07); buzz(10) } }
  me.position.copy(P.n).multiplyScalar(planet.ground(P.n) + P.y); const facing = asShape || (P.still > 1.1 && !P.air) || mode === 'land'; stand(P.n, facing ? v2.copy(P.head).negate().addScaledVector(v1, 0.35) : P.fwd, qz); me.quaternion.slerp(qz, 1 - Math.exp(-dt * (facing ? 6 : 12))); me.leanTo.set(0, -0.34 * k); me.sandOn = THREE.MathUtils.damp(me.sandOn, asShape ? 1 : 0, 5, dt); me.sand = asShape ? Math.min(1, me.sand + dt / 6) : 0
  under.position.copy(P.n).multiplyScalar(planet.ground(P.n) + 0.05); under.quaternion.setFromUnitVectors(v3.set(0, 0, 1), P.n); under.scale.setScalar(0.82 / (1 + P.y * 0.5)); under.material.opacity = 1 / (1 + P.y * 1.6)
  me.faceName = asShape ? 'calm' : P.still > 12 ? 'asleep' : P.air && P.y > 2 ? 'wow' : 'happy'; planet.bloomAmt.value = THREE.MathUtils.damp(planet.bloomAmt.value, asShape ? 1 : 0, asShape ? 0.9 : 1.4, dt); planet.player.value.copy(me.position)
  if (asShape && Math.random() < dt * 9 * planet.bloomAmt.value) { const a = Math.random() * 6.3; v3.copy(P.head).applyAxisAngle(P.n, a).multiplyScalar(0.6 + Math.random() * 2); goo.burst(v3.add(me.position).addScaledVector(P.n, 0.25), ['#ffc64a', '#ff9fc0', '#ffffff'][Math.floor(Math.random() * 3)], 1, 1.1, 0.06, 1.2) }
}
const qz = new THREE.Quaternion()
function follow(dt: number, snap = false) {
  const a = W.w / W.h, D = a < 0.8 ? 6.9 : 6.1, H = a < 0.8 ? 3.7 : 3.0, base = planet.ground(P.n) + Math.min(P.y, 3) * 0.4
  eye.copy(P.n).multiplyScalar(base + H).addScaledVector(P.head, -D); look.copy(P.n).multiplyScalar(base + (a < 0.8 ? 0.75 : 1.0)).addScaledVector(P.head, 1.6); const g = planet.ground(v3.copy(eye).normalize()) + 1.1; if (eye.length() < g) eye.setLength(g)
  const k = snap ? 1 : 1 - Math.exp(-dt * 7); cEye.lerp(eye, k); cLook.lerp(look, snap ? 1 : 1 - Math.exp(-dt * 11)); up.lerp(P.n, k).normalize()
}
const cEye = new THREE.Vector3(), cLook = new THREE.Vector3(), sEye = new THREE.Vector3(), sUp = new THREE.Vector3(0, 1, 0), FOVS = () => (W.w / W.h < 0.8 ? 56 : 46)
function space(out: THREE.Vector3) { const t = time.value * 0.05 + 0.35, d = W.w / W.h < 0.8 ? 92 : 76; return out.set(Math.sin(t) * 0.72, 0.62, Math.cos(t) * 0.72).normalize().multiplyScalar(d) }
function findNear() {
  let b: Spot | null = null, bd = 5.4; for (const s of planet.spots) { const d = Math.min(s.n.distanceTo(P.n), s.door.distanceTo(P.n) + 0.05) * R; if (d < bd) { bd = d; b = s } } if (b !== near) { near = b; ui.card(b?.place ?? null, enter); if (b) sound.tap(); const keys = document.getElementById('keys'); if (keys) keys.style.display = b ? 'none' : '' }
}

// ---- loop
let last = performance.now(), slow = 0, fast = 0, frames = 0
function frame(now: number) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, 0.05); time.value += dt; frames++
  // keep it smooth: lower or raise resolution, never the gameplay
  if (frames > 90 && !document.hidden) { if (raw > 1 / 42) { slow++; fast = 0 } else if (raw < 1 / 56) { fast++; slow = Math.max(0, slow - 0.5) } if (slow > 45 && dpr > 0.8) { dpr = Math.max(0.8, dpr * 0.85); slow = 0; resize() } else if (fast > 900 && dpr < maxDpr) { dpr = Math.min(maxDpr, dpr * 1.12); fast = 0; resize() } }
  if (mode === 'class' && room) { room.update(Math.min(raw, 0.2)); draw(room.scene, room.camera); return }
  const fog = scene.fog as THREE.Fog
  if (mode === 'title') { space(cEye); cLook.set(0, 0, 0); up.set(0, 1, 0); camera.fov = 40; me.visible = false; const wide = W.w / W.h > 0.9; camera.setViewOffset(W.w, W.h, wide ? -W.w * 0.21 : 0, wide ? 0 : W.h * 0.17, W.w, W.h); planet.skyU.space.value = 1; fog.near = 400; fog.far = 900 }
  else {
    me.visible = true; if (mode === 'world' || P.y < 99) walk(dt)
    if (mode === 'land') { landT = Math.min(1, landT + dt / 3); const e = landT < 0.5 ? 4 * landT ** 3 : 1 - (-2 * landT + 2) ** 3 / 2; follow(dt, true); v1.copy(cEye); cEye.lerpVectors(sEye, v1, e); cLook.multiplyScalar(e); up.lerpVectors(sUp, P.n, e).normalize(); camera.fov = THREE.MathUtils.lerp(40, FOVS(), e); const wide = W.w / W.h > 0.9, k = 1 - e; camera.setViewOffset(W.w, W.h, wide ? -W.w * 0.21 * k : 0, wide ? 0 : W.h * 0.17 * k, W.w, W.h); planet.skyU.space.value = 1 - THREE.MathUtils.smoothstep(e, 0.35, 0.95); fog.near = THREE.MathUtils.lerp(400, 19, e ** 0.2); fog.far = THREE.MathUtils.lerp(900, 58, e ** 0.2); if (landT === 1) { camera.clearViewOffset(); world() } }
    else { follow(dt); camera.fov = THREE.MathUtils.damp(camera.fov, FOVS() + P.sp * 0.7, 4, dt); findNear(); if (used.move && used.jump) ui.keys(null) }
  }
  camera.position.copy(cEye); camera.up.copy(up); camera.lookAt(cLook); camera.updateProjectionMatrix()
  const c = mode === 'title' ? v1.copy(cEye).normalize() : P.n; v2.copy(SUN).addScaledVector(c, -SUN.dot(c)).normalize().multiplyScalar(0.95).add(c).normalize(); sun.target.position.copy(c).multiplyScalar(R); sun.position.copy(sun.target.position).addScaledVector(v2, 30); hemi.position.copy(c); sun.castShadow = mode !== 'title'; planet.skyU.up.value.copy(c); planet.skyU.sun.value.copy(v2).addScaledVector(c, -0.5).normalize()
  spark.visible = mode === 'world' && !save.hourglass; if (spark.visible) { spark.visible = near?.place.id !== 'quiet'; const d = planet.spots[0].door, a = Math.acos(Math.min(1, P.n.dot(d))), s = a < 0.001 ? 1 : Math.min(1, (3.1 + Math.sin(time.value * 1.7) * 0.5) / (a * R)); v3.copy(P.n).lerp(d, s).normalize(); spark.position.lerp(v3.multiplyScalar(planet.ground(v3) + 0.95 + Math.sin(time.value * 3) * 0.14), Math.min(1, dt * 5)) }
  me.update(dt); goo.up.copy(P.n); goo.tick(dt); planet.update(dt, cEye); draw(scene, camera)
}
function draw(s: THREE.Scene, c: THREE.PerspectiveCamera) { if (composer) { pass.scene = s; pass.camera = c; composer.render() } else renderer.render(s, c) }

resize(); planet.setLanterns(save.lanterns); ui.snd(); requestAnimationFrame(frame)
ui.title(save.name, save.color, (c) => { save.color = c; me.setColor(c) }).then((name) => { save.name = name; keep(); space(sEye); mode = 'land'; landT = 0; P.y = 15; P.vy = 0; P.air = true; spark.position.copy(P.n).multiplyScalar(R + 2); sound.morph() })
if (import.meta.env.DEV) Object.assign(window, { dev: { scene, planet } })
// read-only peek for automated play tests
Object.assign(window, { rumiWorld: () => ({ mode, dpr, hi, n: P.n.toArray(), near: near?.place.id ?? null, phase: room?.phase, up: room?.up, waited: room?.waited, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, hands: room?.pupils.map((p) => { const v = p.home.clone(); v.y += 0.75; v.project(room!.camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight] }), heading: P.head.toArray(), goal: planet.spots[0].door.toArray() }) })
