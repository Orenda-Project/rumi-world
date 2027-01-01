import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FORMS, field, meshBuffers, mix, surfaceNets, type FormName } from '../src/sdf.ts'

const out = meshBuffers()
function check(label: string) {
  assert.ok(out.nv > 1500 && out.nv < 13000, `${label}: ${out.nv} vertices`)
  // closed mesh: every edge is used once in each direction; normals agree with the winding; positive volume
  const edges = new Map<string, number>(); let vol = 0, agree = 0
  const P = (i: number) => [out.pos[i * 3], out.pos[i * 3 + 1], out.pos[i * 3 + 2]]
  for (let t = 0; t < out.ni; t += 3) {
    const v = [out.idx[t], out.idx[t + 1], out.idx[t + 2]]
    for (let e = 0; e < 3; e++) { const a = v[e], b = v[(e + 1) % 3]; const k = a < b ? `${a}_${b}` : `${b}_${a}`; edges.set(k, (edges.get(k) ?? 0) + (a < b ? 1 : -1)) }
    const [a, b, c] = v.map(P)
    const u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i])
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]
    vol += (a[0] * n[0] + a[1] * n[1] + a[2] * n[2]) / 6
    if (n[0] * out.nor[v[0] * 3] + n[1] * out.nor[v[0] * 3 + 1] + n[2] * out.nor[v[0] * 3 + 2] > 0) agree++
  }
  assert.ok([...edges.values()].every((x) => x === 0), `${label}: mesh has holes`)
  assert.ok(vol > 0.5, `${label}: volume ${vol}`)
  assert.ok(agree / (out.ni / 3) > 0.97, `${label}: normals agree on ${agree / (out.ni / 3)}`)
}
for (const name of Object.keys(FORMS) as FormName[]) test(`form ${name} is one closed, outward surface`, () => { surfaceNets(field(name), out); check(name) })
test('half-way melts are closed too', () => {
  const g = new Float32Array(field('blob').length)
  for (const n of ['hourglass', 'question', 'magnifier', 'ear'] as FormName[]) for (const t of [0.2, 0.5, 0.8]) { mix(g, field('blob'), field(n), field('blob'), t); surfaceNets(g, out); check(`blob>${n}@${t}`) }
})
test('a melt frame is cheap', () => {
  const g = new Float32Array(field('blob').length), t0 = performance.now()
  for (let i = 0; i < 40; i++) { mix(g, field('blob'), field('star'), field('blob'), i / 40); surfaceNets(g, out) }
  const ms = (performance.now() - t0) / 40; console.log('melt frame', ms.toFixed(2), 'ms', out.nv, 'verts'); assert.ok(ms < 12)
})
