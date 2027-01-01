// Rumi's face: a port of the team's rumi_face.py glyphs (logo geometry, white on the navy patch).
import * as THREE from 'three'

const R = 0.1, W = 0.032, EY = 0.103, MY = EY + 0.22, EXL = 0.1, EXR = 0.9
export const FACES = {
  happy: ['dot', 'dot', '', true], calm: ['dot', 'dot', 'smile:s'], joy: ['arch', 'arch', 'open:s'], content: ['arch', 'arch', 'smile:m'],
  think: ['look:up', 'look:up', 'smirk'], sleepy: ['lidded', 'lidded', 'flat'], asleep: ['closed', 'closed', 'smile:s'], wow: ['dot:l', 'dot:l', 'o'],
  curious: ['dot:s', 'dot:l', 'smile:s'], talk: ['dot', 'dot', 'open:s'], talk2: ['dot', 'dot', 'smile:s'], unsure: ['dot:l', 'dot:s', 'zigzag'],
  sad: ['dot', 'dot', 'frown'], wink: ['dot', 'wink', 'smile:m'], star: ['star', 'star', 'open:l'], eager: ['dot:l', 'dot:l', 'open:l'], flat: ['dot:s', 'dot:s', 'flat'],
} as const
export type FaceName = keyof typeof FACES

const CW = 256, CH = 184
export class Face {
  tex: THREE.CanvasTexture; private g: CanvasRenderingContext2D; private key = ''
  constructor(private gain = 1) {
    const c = document.createElement('canvas'); c.width = CW; c.height = CH
    this.g = c.getContext('2d')!; this.tex = new THREE.CanvasTexture(c); this.tex.generateMipmaps = true; this.tex.anisotropy = 4
  }
  /** open: 1 eyes open, 0 shut (blink) */
  draw(name: FaceName, open = 1) {
    const o = Math.round(open * 6) / 6, key = name + o; if (key === this.key) return; this.key = key
    const g = this.g, [l, r, m, link] = FACES[name] as readonly [string, string, string, boolean?]
    const s = CW * 0.56 * (1 + (this.gain - 1) * 0.35)
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH)
    g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'
    g.setTransform(s, 0, 0, s, CW / 2 - s / 2, CH / 2 - s * 0.235)
    if (link) { // the brand mark: one curve joining both dots
      g.lineWidth = 0.023 * this.gain * 1.25; g.beginPath()
      for (let i = 0; i <= 40; i++) { const x = 0.145 + (0.71 * i) / 40; g.lineTo(x, 0.372 - (0.177 / 0.126025) * (x - 0.5) ** 2) }
      g.stroke()
    }
    this.eye(l, EXL, true, o, link ? 0.095 : R); this.eye(r, EXR, false, o, link ? 0.095 : R); if (!link) this.mouth(m)
    this.tex.needsUpdate = true
  }
  private line(p: number[][], w = W) { const g = this.g; g.lineWidth = w * this.gain; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.stroke() }
  private bow(x0: number, y0: number, x1: number, y1: number, b: number, w = W) { this.line(Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + b * 4 * t * (1 - t)] }), w) }
  private dot(x: number, y: number, r: number, sy = 1) { const g = this.g; g.beginPath(); g.ellipse(x, y, r, Math.max(r * sy, 0.014), 0, 0, 7); g.fill() }
  private eye(spec: string, cx: number, left: boolean, open: number, base: number) {
    const [kind, size] = spec.split(':'), g = this.g, r = base * this.gain * (size === 's' ? 0.7 : size === 'l' ? 1.35 : 1), cy = EY
    if (kind === 'dot') this.dot(cx, cy, r, open)
    else if (kind === 'lidded') { g.save(); g.beginPath(); g.rect(cx - 1, cy - r * 0.15, 2, 1); g.clip(); this.dot(cx, cy, r); g.restore() }
    else if (kind === 'arch') this.line([[cx - r, cy + r * 0.45], [cx, cy - r * 0.55], [cx + r, cy + r * 0.45]])
    else if (kind === 'wink') this.line([[cx - r, cy + r * 0.15], [cx, cy - r * 0.3], [cx + r, cy + r * 0.15]])
    else if (kind === 'closed') this.bow(cx - r, cy - r * 0.15, cx + r, cy - r * 0.15, r * 0.7)
    else if (kind === 'star') { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.58 : r * 1.3; g.lineTo(cx + q * Math.cos(a), cy + q * Math.sin(a)) } g.fill() }
    else if (kind === 'look') { g.lineWidth = W * 0.8 * this.gain; g.beginPath(); g.ellipse(cx, cy, r, r * Math.max(open, 0.15), 0, 0, 7); g.stroke(); if (open > 0.5) this.dot(cx + r * 0.1 * (left ? 1 : 1), cy - r * 0.35, r * 0.42) }
  }
  private mouth(spec: string) {
    const [kind, size] = spec.split(':'), g = this.g, m = 0.5
    if (kind === 'smile') { const h = size === 's' ? 0.11 : size === 'l' ? 0.23 : 0.17; this.bow(m - h, MY - h * 0.25, m + h, MY - h * 0.25, h * 0.75) }
    else if (kind === 'open') { const h = size === 'l' ? 0.19 : 0.13, t = MY - h * 0.25; g.beginPath(); g.ellipse(m, t, h, h * 1.1, 0, 0, Math.PI); g.fill() }
    else if (kind === 'frown') this.bow(m - 0.15, MY + 0.045, m + 0.15, MY + 0.045, -0.09)
    else if (kind === 'flat') this.line([[m - 0.15, MY], [m + 0.15, MY]])
    else if (kind === 'zigzag') this.line(Array.from({ length: 9 }, (_, i) => [m - 0.18 + (0.36 * i) / 8, MY + (i % 2 ? 0.035 : -0.035)]))
    else if (kind === 'o') this.dot(m, MY, 0.05 * this.gain)
    else if (kind === 'smirk') this.bow(m - 0.16, MY + 0.016, m + 0.168, MY - 0.056, 0.072)
  }
}
