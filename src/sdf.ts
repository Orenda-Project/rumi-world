// Rumi's shapes as signed distance fields, turned into meshes with surface nets.
// Because every form is a field on the same grid, mixing two fields gives a real melt between them.

export const N = 46
const X0 = -1.38, Y0 = -0.14, SPAN = 2.76
export const H = SPAN / (N - 1)
const NN = N * N * N

const { sqrt, abs, max, min, hypot, atan2, PI, sin, cos } = Math
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v)
const smin = (a: number, b: number, k: number) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25 }
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k)
const ball = (x: number, y: number, z: number, cx: number, cy: number, cz: number, r: number) => hypot(x - cx, y - cy, z - cz) - r
function ell(x: number, y: number, z: number, cx: number, cy: number, cz: number, rx: number, ry: number, rz: number) {
  x -= cx; y -= cy; z -= cz
  const k0 = hypot(x / rx, y / ry, z / rz), k1 = hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz))
  return k1 < 1e-6 ? -min(rx, ry, rz) : (k0 * (k0 - 1)) / k1
}
function cap(x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ra: number, rb = ra) {
  const dx = bx - ax, dy = by - ay, dz = bz - az
  const t = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz), 0, 1)
  return hypot(x - ax - dx * t, y - ay - dy * t, z - az - dz * t) - (ra + (rb - ra) * t)
}
function box(x: number, y: number, z: number, hx: number, hy: number, hz: number, r: number) {
  const qx = abs(x) - hx + r, qy = abs(y) - hy + r, qz = abs(z) - hz + r
  return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r
}
/** arc of a ring in the XY plane, from angle a0 to a1 (radians, counter-clockwise) */
function arc(x: number, y: number, z: number, cx: number, cy: number, R: number, r: number, a0: number, a1: number) {
  const dx = x - cx, dy = y - cy
  let a = atan2(dy, dx); while (a < a0) a += PI * 2
  if (a <= a1) return hypot(hypot(dx, dy) - R, z) - r
  return min(ball(x, y, z, cx + R * cos(a0), cy + R * sin(a0), 0, r), ball(x, y, z, cx + R * cos(a1), cy + R * sin(a1), 0, r))
}
function star2(x: number, y: number, R: number, inner: number) {
  const a = PI / 5; let t = atan2(x, y); t = abs(((t + a + PI * 10) % (2 * a)) - a)
  const d = hypot(x, y), px = d * cos(t), py = d * sin(t)
  const ex = inner * cos(a) - R, ey = inner * sin(a), qx = px - R, qy = py
  const k = clamp((qx * ex + qy * ey) / (ex * ex + ey * ey), 0, 1)
  return hypot(qx - ex * k, qy - ey * k) * (qx * ey - qy * ex > 0 ? 1 : -1)
}

type Field = (x: number, y: number, z: number) => number
const gumdrop: Field = (x, y, z) => smin(ell(x, y, z, 0, 0.98, 0, 0.74, 0.74, 0.7), ell(x, y, z, 0, 0.36, 0, 0.92, 0.52, 0.86), 0.5)

/** face: centre x,y and half-width, half-height of the navy patch, in the shape's own units */
export interface Form { f: Field; face: [number, number, number, number]; floor?: boolean }
export const FORMS = {
  blob: { f: gumdrop, face: [0, 1.02, 0.54, 0.38] },
  hourglass: {
    f: (x, y, z) => {
      const r = hypot(x, z)
      const glass = smin(min(ell(x, y, z, 0, 1.84, 0, 0.66, 0.56, 0.62), ell(x, y, z, 0, 0.62, 0, 0.7, 0.58, 0.66)), max(r - 0.1, abs(y - 1.24) - 0.25), 0.2)
      const rims = min(hypot(max(r - 0.56, 0), y - 2.4) - 0.085, hypot(max(r - 0.66, 0), y - 0.09) - 0.1)
      return smin(glass, rims, 0.1)
    }, face: [0, 1.86, 0.45, 0.31],
  },
  question: {
    f: (x, y, z) => smin(
      smin(arc(x, y, z, 0, 1.72, 0.45, 0.33, -PI * 0.36, PI * 1.02), cap(x, y, z, 0.14, 1.3, 0, 0, 0.98, 0, 0.32, 0.26), 0.16),
      ell(x, y, z, 0, 0.3, 0, 0.35, 0.33, 0.35), 0.06),
    face: [0.06, 2.13, 0.42, 0.25],
  },
  ear: {
    f: (x, y, z) => {
      const ax = abs(x), c = 0.94, s = 0.34
      const px = (ax - 0.86) * c + z * s, pz = -(ax - 0.86) * s + z * c
      let e = ell(px, y, pz, 0, 1.36, 0, 0.38, 0.64, 0.2)
      e = smax(e, -ell(px, y, pz, 0.02, 1.38, 0.24, 0.25, 0.46, 0.2), 0.08)
      return smin(gumdrop(x * 1.1, y * 1.08, z * 1.05) * 0.92, e, 0.12)
    }, face: [0, 0.95, 0.48, 0.34],
  },
  magnifier: {
    f: (x, y, z) => {
      const ring = hypot(hypot(x, y - 1.66) - 0.68, z) - 0.17
      const lens = max(hypot(x, y - 1.66) - 0.68, abs(z) - 0.09)
      const handle = smin(cap(x, y, z, 0, 0.95, 0, 0, 0.3, 0, 0.17, 0.22), ell(x, y, z, 0, 0.1, 0, 0.5, 0.2, 0.42), 0.2)
      return smin(min(ring, lens), handle, 0.14)
    }, face: [0, 1.66, 0.56, 0.52],
  },
  megaphone: {
    f: (x, y, z) => {
      const c = 0.95, s = 0.31, px = x * c + (y - 1.3) * s, py = -x * s + (y - 1.3) * c, r = hypot(py, z)
      const t = clamp((px + 0.85) / 1.75, 0, 1), rad = 0.26 + 0.16 * t + 0.3 * t * t * t
      let horn = max(r - rad, abs(px - 0.02) - 0.84) * 0.85
      horn = smax(horn, -ell(px, py, z, 1.0, 0, 0, 0.4, 0.52, 0.52), 0.1)
      const body = smin(cap(x, y, z, -0.1, 0.75, 0, -0.1, 1.1, 0, 0.3), ell(x, y, z, -0.08, 0.28, 0, 0.66, 0.36, 0.56), 0.34)
      return smin(horn - 0.07, body, 0.18)
    }, face: [-0.14, 1.26, 0.36, 0.25],
  },
  star: {
    f: (x, y, z) => { const d = star2(x, y - 1.16, 1.12, 0.62), w = [max(d + 0.16, 0), max(abs(z) - 0.2, 0)]; return hypot(w[0], w[1]) + min(max(d + 0.16, abs(z) - 0.2), 0) - 0.17 },
    face: [0, 1.14, 0.46, 0.32],
  },
  heart: {
    f: (x, y, z) => { const ax = abs(x); return smin(cap(ax, y, z * 1.25, 0.43, 1.5, 0, 0.0, 0.3, 0, 0.52, 0.16), ball(x, y, z * 1.25, 0, 1.15, 0, 0.5), 0.12) * 0.9 },
    face: [0, 1.36, 0.52, 0.34],
  },
  bulb: {
    f: (x, y, z) => {
      const r = hypot(x, z), ridges = 0.03 * cos(y * 30)
      return smin(smin(ball(x, y, z, 0, 1.66, 0, 0.74), cap(x, y, z, 0, 1.1, 0, 0, 0.7, 0, 0.42, 0.36), 0.3), hypot(max(r - 0.3, 0), max(abs(y - 0.36) - 0.26, 0)) - 0.08 - ridges, 0.06)
    }, face: [0, 1.68, 0.5, 0.36],
  },
  pencil: {
    f: (x, y, z) => { const r = hypot(x, z), tip = (r - (2.5 - y) * 0.52) * 0.88; return smax(hypot(max(r - 0.38, 0), max(abs(y - 1.1) - 1.3, 0)) - 0.1, tip, 0.06) },
    face: [0, 1.06, 0.38, 0.27],
  },
  steps: {
    f: (x, y, z) => min(box(x + 0.74, y - 0.35, z, 0.37, 0.42, 0.44, 0.13), box(x, y - 0.65, z, 0.4, 0.72, 0.44, 0.13), box(x - 0.74, y - 0.98, z, 0.37, 1.05, 0.44, 0.13)),
    face: [0.02, 0.96, 0.33, 0.23],
  },
  clock: {
    f: (x, y, z) => {
      const disc = hypot(max(hypot(x, y - 1.06) - 0.72, 0), max(abs(z) - 0.2, 0)) - 0.16, ax = abs(x)
      const bell = ell((ax - 0.52) * 0.8 - (y - 1.94) * 0.6, (ax - 0.52) * 0.6 + (y - 1.94) * 0.8, z, 0, 0, 0, 0.3, 0.2, 0.28)
      return smin(smin(disc, bell, 0.07), cap(ax, y, z, 0.4, 0.45, 0, 0.66, 0.1, 0, 0.13), 0.08)
    }, face: [0, 1.06, 0.58, 0.42],
  },
  trio: {
    f: (x, y, z) => smin(smin(ell(x, y, z, 0, 0.78, -0.1, 0.5, 0.86, 0.5), ell(x, y, z, -0.78, 0.5, 0.12, 0.46, 0.58, 0.44), 0.16), ell(x, y, z, 0.78, 0.4, 0.16, 0.44, 0.46, 0.42), 0.16),
    face: [0, 1.06, 0.36, 0.25],
  },
  cube: {
    f: (x, y, z) => { const c = 0.94, s = 0.34, px = x * c + z * s, pz = -x * s + z * c; return box(px, y - 0.86, pz, 0.76, 0.8, 0.76, 0.2) },
    face: [0.1, 1.0, 0.46, 0.32],
  },
  wings: {
    f: (x, y, z) => {
      const ax = abs(x), px = (ax - 0.78) * 0.82 + (y - 1.25) * 0.57, py = -(ax - 0.78) * 0.57 + (y - 1.25) * 0.82
      return smin(ell(x, y, z, 0, 0.92, 0, 0.58, 0.8, 0.54), ell(px, py, z, 0, 0, -0.06, 0.52, 0.27, 0.13), 0.2)
    }, face: [0, 1.12, 0.42, 0.3],
  },
  bird: {
    f: (x, y, z) => {
      const ax = abs(x), px = (ax - 0.76) * 0.94 + (y - 1.1) * 0.34, py = -(ax - 0.76) * 0.34 + (y - 1.1) * 0.94
      const body = smin(ell(x, y, z, 0, 0.82, -0.02, 0.56, 0.6, 0.62), ball(x, y, z, 0, 1.5, 0.1, 0.5), 0.3), wing = ell(px, py, z, 0, 0, -0.1, 0.52, 0.14, 0.36), tail = ell(x, y - z * 0.25, z, 0, 0.92, -0.86, 0.3, 0.1, 0.42)
      const beak = ell(x, y, z, 0, 1.1, 0.62, 0.13, 0.09, 0.2), tuft = min(cap(x, y, z, 0, 1.92, 0.02, 0, 2.26, -0.16, 0.1, 0.05), cap(ax, y, z, 0.06, 1.92, 0, 0.2, 2.14, -0.14, 0.08, 0.04))
      return smin(smin(smin(smin(body, wing, 0.16), tail, 0.16), beak, 0.05), tuft, 0.08)
    }, face: [0, 1.54, 0.42, 0.3],
  },
  fish: {
    f: (x, y, z) => {
      const ax = abs(x), body = ell(x, y, z, 0, 0.86, 0.16, 0.58, 0.64, 0.86), tail = min(cap(x * 1.5, y, z, 0, 0.88, -0.6, 0, 1.34, -1.02, 0.13, 0.19), cap(x * 1.5, y, z, 0, 0.84, -0.6, 0, 0.44, -1.0, 0.13, 0.17)) * 0.8
      const top = ell(x, y - z * 0.3, z, 0, 1.52, -0.1, 0.1, 0.34, 0.4), side = ell((ax - 0.68) * 0.9 + (y - 0.66) * 0.43, -(ax - 0.68) * 0.43 + (y - 0.66) * 0.9, z, 0, 0, -0.02, 0.34, 0.09, 0.24)
      return smin(smin(smin(body, tail, 0.2), top, 0.12), side, 0.1)
    }, face: [0, 0.94, 0.44, 0.33],
  },
  kangaroo: {
    f: (x, y, z) => {
      const ax = abs(x), body = smin(smin(ell(x, y, z, 0, 0.5, -0.12, 0.62, 0.5, 0.6), ell(x, y, z, 0, 1.0, 0, 0.44, 0.56, 0.42), 0.3), ell(x, y, z, 0, 1.64, 0.12, 0.5, 0.42, 0.46), 0.2)
      const ears = cap(ax, y, z, 0.2, 1.95, 0.02, 0.36, 2.44, -0.06, 0.12, 0.08), tail = cap(x, y, z, 0, 0.34, -0.5, 0, 0.14, -1.18, 0.24, 0.1), feet = ell(ax, y, z, 0.36, 0.1, 0.34, 0.2, 0.13, 0.46), arms = cap(ax, y, z, 0.4, 1.08, 0.2, 0.3, 0.86, 0.52, 0.11, 0.1), pouch = ell(x, y, z, 0, 0.64, 0.34, 0.36, 0.3, 0.26)
      return smin(smin(smin(smin(body, ears, 0.07), tail, 0.2), min(feet, arms), 0.09), pouch, 0.06)
    }, face: [0, 1.66, 0.42, 0.29],
  },
} satisfies Record<string, Form>
export type FormName = keyof typeof FORMS

const fields = new Map<FormName, Float32Array>()
export function field(name: FormName): Float32Array {
  let g = fields.get(name); if (g) return g
  g = new Float32Array(NN); const f: Field = FORMS[name].f
  for (let k = 0, i = 0; k < N; k++) for (let j = 0; j < N; j++) for (let l = 0; l < N; l++, i++) {
    const x = X0 + l * H, y = Y0 + j * H, z = X0 + k * H
    g[i] = smax(f(x, y, z), -y, 0.1) // flat, soft-edged foot on y = 0
  }
  fields.set(name, g); return g
}

/** t in 0..1. Passes through the gumdrop on the way, so thin parts pull in before the new ones push out. */
export function mix(out: Float32Array, a: Float32Array, b: Float32Array, core: Float32Array, t: number) {
  const k = sin(PI * clamp(t, 0, 1)) * 0.55, ka = (1 - t) * (1 - k), kb = t * (1 - k)
  for (let i = 0; i < NN; i++) out[i] = a[i] * ka + b[i] * kb + core[i] * k
}

export interface MeshOut { pos: Float32Array; nor: Float32Array; idx: Uint32Array; nv: number; ni: number }
export const meshBuffers = (v = 14000): MeshOut => ({ pos: new Float32Array(v * 3), nor: new Float32Array(v * 3), idx: new Uint32Array(v * 6), nv: 0, ni: 0 })
const cellVert = new Int32Array(NN)
const C = [0, 1, N, N + 1, N * N, N * N + 1, N * N + N, N * N + N + 1]
const E = [0, 1, 2, 3, 4, 5, 6, 7, 0, 2, 1, 3, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7]
const c = new Float32Array(8)

export function surfaceNets(g: Float32Array, out: MeshOut) {
  const { pos, nor, idx } = out; let nv = 0, ni = 0
  const maxV = pos.length / 3 - 1, M = N - 1
  for (let k = 0; k < M; k++) for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const o = i + j * N + k * N * N
    let mask = 0
    for (let q = 0; q < 8; q++) if ((c[q] = g[o + C[q]]) < 0) mask |= 1 << q
    if (mask === 0 || mask === 255 || nv >= maxV) continue
    let sx = 0, sy = 0, sz = 0, n = 0
    for (let e = 0; e < 24; e += 2) {
      const a = E[e], b = E[e + 1], da = c[a], db = c[b]
      if (da < 0 === db < 0) continue
      const t = da / (da - db)
      sx += (a & 1) + t * ((b & 1) - (a & 1)); sy += ((a >> 1) & 1) + t * (((b >> 1) & 1) - ((a >> 1) & 1)); sz += (a >> 2) + t * ((b >> 2) - (a >> 2)); n++
    }
    sx /= n; sy /= n; sz /= n
    const ix = 1 - sx, iy = 1 - sy, iz = 1 - sz
    let gx = iy * iz * (c[1] - c[0]) + sy * iz * (c[3] - c[2]) + iy * sz * (c[5] - c[4]) + sy * sz * (c[7] - c[6])
    let gy = ix * iz * (c[2] - c[0]) + sx * iz * (c[3] - c[1]) + ix * sz * (c[6] - c[4]) + sx * sz * (c[7] - c[5])
    let gz = ix * iy * (c[4] - c[0]) + sx * iy * (c[5] - c[1]) + ix * sy * (c[6] - c[2]) + sx * sy * (c[7] - c[3])
    const l = sqrt(gx * gx + gy * gy + gz * gz) || 1
    const p = nv * 3
    pos[p] = X0 + (i + sx) * H; pos[p + 1] = Y0 + (j + sy) * H; pos[p + 2] = X0 + (k + sz) * H
    nor[p] = gx / l; nor[p + 1] = gy / l; nor[p + 2] = gz / l
    cellVert[o] = nv++
  }
  const quad = (a: number, b: number, d: number, e: number, flip: boolean) => {
    if (flip) { idx[ni++] = a; idx[ni++] = d; idx[ni++] = b; idx[ni++] = b; idx[ni++] = d; idx[ni++] = e }
    else { idx[ni++] = a; idx[ni++] = b; idx[ni++] = d; idx[ni++] = b; idx[ni++] = e; idx[ni++] = d }
  }
  const maxI = idx.length - 18
  for (let k = 1; k < M; k++) for (let j = 1; j < M; j++) for (let i = 1; i < M; i++) {
    const o = i + j * N + k * N * N, s = g[o] < 0
    if (ni > maxI) break
    if (s !== g[o + 1] < 0) quad(cellVert[o - N - N * N], cellVert[o - N * N], cellVert[o - N], cellVert[o], !s)
    if (s !== g[o + N] < 0) quad(cellVert[o - 1 - N * N], cellVert[o - 1], cellVert[o - N * N], cellVert[o], !s)
    if (s !== g[o + N * N] < 0) quad(cellVert[o - 1 - N], cellVert[o - N], cellVert[o - 1], cellVert[o], !s)
  }
  out.nv = nv; out.ni = ni
}
