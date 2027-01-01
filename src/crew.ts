// Other players: one socket, one Rumi each. Off until the player asks for it.
import * as THREE from 'three'
import { sound } from './audio.ts'
import { R } from './ground.ts'
import { stand, type Planet } from './planet.ts'
import type { FormName } from './sdf.ts'
import { Slime } from './slime.ts'

export const FORM_IDS: FormName[] = ['blob', 'hourglass', 'magnifier', 'megaphone', 'bird', 'fish', 'kangaroo', 'trio', 'heart', 'pencil', 'clock', 'steps', 'bulb', 'cube', 'wings'] // same order as server/rules.js
const local = ['localhost', '127.0.0.1'].includes(location.hostname), asked = local ? new URLSearchParams(location.search).get('rooms') : null
export const SERVER: string | undefined = asked ?? (import.meta.env.VITE_ROOMS as string | undefined)
interface Who { i: string; n: string; c: number; s: number[] }
interface Mate { slime: Slime; tag: THREE.Sprite; n: THREE.Vector3; to: THREE.Vector3; fwd: THREE.Vector3; y: number; s: number[]; met: boolean; joy: number; ph: number }
const label = (text: string) => {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, f = "700 44px 'Baloo Bhaijaan 2 Variable', system-ui, sans-serif"; g.font = f; c.width = Math.ceil(g.measureText(text).width) + 44; c.height = 72
  g.fillStyle = 'rgba(0,31,63,.82)'; g.beginPath(); g.roundRect(0, 0, c.width, 72, 36); g.fill(); g.font = f; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, 39)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set((c.width / 72) * 0.34, 0.34, 1); return s
}

export class Crew extends THREE.Group {
  mates = new Map<string, Mate>(); state: 'off' | 'joining' | 'on' | 'full' | 'lost' = 'off'; onChange = () => {}
  private ws: WebSocket | null = null; private sent = ''; private clock = 0; private quiet = 0; private qz = new THREE.Quaternion(); private planet: Planet; private colors: string[]
  constructor(planet: Planet, colors: string[]) { super(); this.planet = planet; this.colors = colors }
  join(name: string, color: number, code: string, s: number[]) {
    if (!SERVER) return; this.quit(); this.set('joining'); const ws = (this.ws = new WebSocket(`${SERVER}?code=${encodeURIComponent(code)}`))
    ws.onopen = () => ws.send(JSON.stringify({ n: name, c: color, s }))
    ws.onmessage = (e) => { if (ws !== this.ws) return; let m; try { m = JSON.parse(e.data) } catch { return } if (m.all) { (m.all as Who[]).forEach((w) => this.arrive(w)); this.set('on') } else if (m.in) { this.arrive(m.in); sound.good(); this.onChange() } else if (m.out) { this.drop(m.out); this.onChange() } else this.move(m.i, m.s) }
    ws.onclose = (e) => { if (ws !== this.ws) return; this.ws = null; this.empty(); this.set(e.code === 4001 ? 'full' : 'lost') }
  }
  quit() { const w = this.ws; this.ws = null; w?.close(); this.empty(); this.set('off') }
  private set(s: Crew['state']) { this.state = s; this.onChange() }
  private empty() { for (const i of [...this.mates.keys()]) this.drop(i) }
  private arrive(w: Who) { this.drop(w.i); const slime = new Slime({ color: this.colors[w.c] ?? this.colors[0] }); slime.scale.setScalar(0.54); const tag = label(w.n), n = new THREE.Vector3().fromArray(w.s); this.add(slime, tag); this.mates.set(w.i, { slime, tag, n, to: n.clone(), fwd: new THREE.Vector3().fromArray(w.s, 3), y: 0, s: w.s, met: false, joy: 0, ph: 0 }); this.shape(this.mates.get(w.i)!) }
  private drop(i: string) { const m = this.mates.get(i); if (!m) return; this.remove(m.slime, m.tag); m.slime.mat.dispose(); m.slime.face.tex.dispose(); m.tag.material.map?.dispose(); m.tag.material.dispose(); this.mates.delete(i) }
  private shape(m: Mate) { const f = FORM_IDS[m.s[7]] ?? 'blob'; if (m.slime.form !== f) { m.slime.morph(f); if (f === 'megaphone') m.slime.talk(0.9) } }
  private move(i: string, s: number[]) { const m = this.mates.get(i); if (!m || !Array.isArray(s)) return; m.s = s; m.to.fromArray(s); this.shape(m) }
  /** five times a second while something changes, and a heartbeat when nothing does */
  send(dt: number, s: () => number[]) { this.clock += dt; this.quiet += dt; if (this.state !== 'on' || this.clock < 0.2) return; this.clock = 0; const t = JSON.stringify(s()); if (t === this.sent && this.quiet < 20) return; this.sent = t; this.quiet = 0; this.ws!.send(t) }
  /** returns true when the player has just walked up to somebody */
  step(dt: number, me: THREE.Vector3, seen: boolean) {
    let hello = false; const k = 1 - Math.exp(-dt * 7), v = new THREE.Vector3()
    for (const m of this.mates.values()) {
      const speed = m.n.distanceTo(m.to) * R; m.n.lerp(m.to, speed > 12 ? 1 : k).normalize(); m.fwd.lerp(v.fromArray(m.s, 3), k).addScaledVector(m.n, -m.fwd.dot(m.n)).normalize(); m.y += (m.s[6] - m.y) * k
      const d = m.n.distanceTo(me) * R, show = seen && m.s[8] < 0 && d < 36; m.slime.visible = m.tag.visible = show; if (!show) { m.met = false; continue }
      const go = Math.min(1, speed * 0.9); m.ph += dt * 10 * go; const hop = m.y > 0.05 ? m.y : Math.abs(Math.sin(m.ph)) * 0.3 * go
      const g = this.planet.ground(m.n); m.slime.position.copy(m.n).multiplyScalar(g + hop); stand(m.n, m.fwd, this.qz); m.slime.quaternion.slerp(this.qz, k); m.slime.leanTo.set(0, -0.3 * go); m.tag.position.copy(m.n).multiplyScalar(g + hop + 1.42)
      if (d < 1.7 && !m.met) { m.met = true; m.joy = 1.6; m.slime.kick(6); hello = true } else if (d > 3) m.met = false
      m.joy -= dt; m.slime.faceName = m.joy > 0 ? 'joy' : m.s[7] === 1 ? 'calm' : 'happy'; m.slime.sandOn = m.s[7] === 1 ? 1 : 0; m.slime.sand = 0.5; m.slime.update(dt)
    }
    return hello
  }
}
