// What every room on the planet shares: a scripted scene that can wait, be tapped through, and be left at any moment.
import * as THREE from 'three'
import { sound } from './audio.ts'
import { Goo } from './goo.ts'
import { ui } from './ui.ts'
import type { Slime } from './slime.ts'

export class Left extends Error {}
export interface Session { lanterns: number; show: (isNew: boolean, has: boolean) => Promise<'again' | 'out'> }
export abstract class Room {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(40, 1, 0.1, 120); goo = new Goo(); rumi!: Slime; phase = 'watch'
  protected waiters: { t: number; tap: boolean; res: () => void; rej: (e: Error) => void }[] = []; protected dead = false; protected exits = new Set<(e: Error) => void>()
  protected gate() { if (this.dead) throw new Left() }
  beat(sec: number, tap = false) { this.gate(); return new Promise<void>((res, rej) => this.waiters.push({ t: sec, tap, res, rej })) }
  protected async tip(t: string) { ui.coach(t, true); await this.beat(0.35); await this.beat(60, true); ui.coach(null) }
  /** wait for a choice made on screen; leaving the room cancels it */
  protected ask<T>(p: Promise<T>): Promise<T> { this.gate(); return new Promise<T>((res, rej) => { this.exits.add(rej); p.then((v) => { this.exits.delete(rej); res(v) }) }) }
  leave() { this.dead = true; this.waiters.splice(0).forEach((w) => w.rej(new Left())); this.exits.forEach((r) => r(new Left())); this.exits.clear() }
  protected next() { const w = this.waiters.find((x) => x.tap); if (!w) return false; this.waiters.splice(this.waiters.indexOf(w), 1); sound.tap(); w.res(); return true }
  protected run(dt: number) { for (const w of [...this.waiters]) if ((w.t -= dt) <= 0) { this.waiters.splice(this.waiters.indexOf(w), 1); w.res() } }
  down(_x: number, _y: number) { this.next() } move(_x: number, _y: number) {} release() {} keyup(_e: KeyboardEvent) {}
  keydown(e: KeyboardEvent) { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) this.next() } }
  abstract resize(w: number, h: number): void
  abstract update(dt: number): void
  abstract session(set: number): Promise<Session>

  protected view = { fov: 30, look: new THREE.Vector3() }; private seen = false
  /** choose the closest view that keeps every point inside a screen rectangle */
  protected fit(pts: number[][], box: { l: number; r: number; t: number; b: number }, eye: THREE.Vector3, w: number, h: number) {
    const c = this.camera, v = new THREE.Vector3(), look = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(), upv = new THREE.Vector3(); c.aspect = w / h; c.position.copy(eye); let fov = 12
    for (let n = 0; n < 140; n++) {
      c.fov = fov; c.lookAt(look); c.updateProjectionMatrix(); c.updateMatrixWorld(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
      for (const p of pts) { v.set(p[0], p[1], p[2]).project(c); const x = ((v.x + 1) / 2) * w, y = ((1 - v.y) / 2) * h; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y) }
      const px = h / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2) * eye.distanceTo(look)), dx = (x0 + x1 - box.l - box.r) / 2, dy = (y0 + y1 - box.t - box.b) / 2
      right.setFromMatrixColumn(c.matrixWorld, 0); upv.setFromMatrixColumn(c.matrixWorld, 1); look.addScaledVector(right, (dx / px) * 0.8).addScaledVector(upv, (-dy / px) * 0.8); c.position.x = eye.x + look.x // slide sideways, never tilt
      if (x1 - x0 > box.r - box.l || y1 - y0 > box.b - box.t) fov += 0.5; else if (Math.abs(dx) < 2 && Math.abs(dy) < 2) break
    }
    this.view.fov = fov; this.view.look.copy(look); this.to.copy(eye).setX(eye.x + look.x); if (!this.seen) { this.seen = true; this.eye.copy(this.to); this.gaze.copy(look); this.fov = fov }
  }
  private eye = new THREE.Vector3(); private to = new THREE.Vector3(); private gaze = new THREE.Vector3(); private fov = 30
  protected aim(dt: number, t: number) { const k = 1 - Math.exp(-dt * 4.5), c = this.camera; this.gaze.lerp(this.view.look, k); this.eye.lerp(this.to, k); this.fov += (this.view.fov - this.fov) * k; c.position.copy(this.eye); c.position.x += Math.sin(t * 0.3) * 0.12; c.fov = this.fov; c.lookAt(this.gaze); c.updateProjectionMatrix(); c.updateMatrixWorld() }
  px(x: number, y: number, z: number): [number, number] { const v = new THREE.Vector3(x, y, z).project(this.camera); return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight] }
  /** a soft pool of light lying on a surface */
  protected pool(color: string, x: number, y: number, z: number, w: number, h: number, flat: boolean, a = 0.5) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) }, a: { value: a } }, vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float a; void main(){ float d = max(0., 1. - dot(u, u)); gl_FragColor = vec4(c * d * d * a, 1.); }' }))
    if (flat) m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); this.scene.add(m); return m
  }
  protected lights(hi: boolean, sky: string, ground: string, key: string) {
    const h = new THREE.HemisphereLight(sky, ground, 0.5), k = new THREE.DirectionalLight(key, 2.1); k.position.set(-6, 12, 9); k.castShadow = true; k.shadow.mapSize.setScalar(hi ? 2048 : 1024); Object.assign(k.shadow.camera, { left: -9, right: 9, top: 9, bottom: -6, near: 2, far: 34 }); k.shadow.normalBias = 0.04; k.shadow.radius = 5; this.scene.add(h, k); return k
  }
}
