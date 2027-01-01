import { test } from 'node:test'
import assert from 'node:assert/strict'
import { NAMES, SETS, S, stepAt, strings, taps, won } from '../src/shape-rules.ts'
import { UR } from '../src/ur/index.ts'

const all = SETS.flat()
test('two sets of four gaps, and every gap has a model that fits and one that gets stuck', () => {
  assert.equal(SETS.length, 2)
  for (const set of SETS) { assert.equal(set.length, 4); set.forEach((p, i) => assert.equal(!!p.hint, i < 3, 'round 4 never hints: ' + p.q)) }
  for (const p of all) { assert.equal(p.models.length, 3); assert.ok(p.models.some(([, m]) => m.fits), p.q); assert.ok(p.models.some(([, m]) => !m.fits), p.q); assert.ok(p.models.some(([, m]) => m.fits && m.steps.some((s) => s.trap)), 'a real mistake is possible: ' + p.q); for (const [k] of p.models) assert.ok(NAMES[k]) }
})
test('winning and losing', () => { assert.ok(won(true, 0)); assert.ok(!won(false, 0), 'a stuck model first loses'); assert.ok(!won(true, 1), 'a mistaken move loses') })
test('every model can be played to the end, and every view draws, with and without the mistake', () => {
  for (const p of all) for (const [k, m] of p.models) {
    for (let n = 0; n <= taps(m); n++) for (const trap of [false, true]) {
      if (trap && (n >= taps(m) || !stepAt(m, n).step.trap)) continue
      const v = m.view(n, trap), ids = v.map((i) => `${i.k}:${i.id}`); assert.equal(new Set(ids).size, ids.length, `${p.q} ${k} ${n} same id twice`)
      for (const i of v) { assert.ok(Number.isFinite(i.x) && Number.isFinite(i.y), `${p.q} ${k}`); assert.ok(Math.abs(i.x) <= 3.2 && i.y > -0.1 && i.y < 3.2, `${p.q} ${k} ${n} ${i.id} outside the board: ${i.x},${i.y}`) }
      assert.ok(v.filter((i) => i.k === 'box').length <= 320 && v.filter((i) => i.k === 'ball').length <= 160)
    }
  }
})
const plan = (set: number, q: number, kind: string) => SETS[set][q].models.find(([k]) => k === kind)![1]
const end = (set: number, q: number, kind: string) => { const m = plan(set, q, kind); return m.view(taps(m), false) }
const count = (v: { id: string }[], re: RegExp) => v.filter((i) => re.test(i.id)).length
const said = (v: { t?: string }[]) => v.map((i) => i.t).filter(Boolean)
test('the numbers a child sees are right', () => {
  assert.equal(52 - 38, 14); assert.equal(count(end(0, 0, 'blocks'), /^r[0-3]-/), 10); assert.equal(count(end(0, 0, 'blocks'), /^o\d|^r4-/), 4) // 1 ten and 4 ones
  assert.deepEqual(plan(0, 0, 'blocks').view(0, false).length, 52); assert.equal(plan(0, 0, 'blocks').view(1, false).length, 52, 'opening a ten keeps 52')
  assert.ok(said(end(0, 0, 'line')).includes('14')); assert.equal(count(end(0, 0, 'array'), /^d/), 52)
  assert.equal(count(end(0, 1, 'array'), /^d/), 24); assert.ok(said(end(0, 1, 'array')).includes('24')); assert.ok(said(end(0, 1, 'line')).includes('24'))
  const bars = end(0, 2, 'bar'); assert.equal(count(bars, /^a-/), 4); assert.equal(count(bars, /^b-/), 3); const len = (p: string) => bars.filter((i) => i.id.startsWith(p)).reduce((s, i) => s + i.w! + 0.07, 0); assert.ok(Math.abs(len('a-') - len('b-')) < 1e-9, 'same whole'); assert.ok(3 / 4 > 2 / 3)
  assert.equal(count(end(0, 3, 'balance'), /^L\d/), 0); assert.equal(count(end(0, 3, 'balance'), /^R\d/), 5); assert.ok(said(end(0, 3, 'balance')).includes('5'))
  assert.equal(count(end(1, 0, 'array'), /^d/), 42); assert.equal(count(end(1, 0, 'blocks'), /^r\d-|^o\d-/), 42)
  assert.equal(count(end(1, 1, 'bar'), /^b-/), 8); assert.ok(said(end(1, 1, 'bar')).includes('4/8'))
  assert.ok(said(end(1, 2, 'line')).includes('3')); assert.equal(count(end(1, 2, 'line'), /^j\d-0$/), 5)
  for (const [set, q, l, r] of [[0, 1, 24, 20], [1, 0, 42, 40], [1, 1, 1, 8], [1, 3, 6, 45]]) { const v = end(set, q, 'balance'); assert.equal(count(v, /^L\d/), l, 'weights ' + l); assert.equal(count(v, /^R\d/), r, 'weights ' + r) }
  const g = end(1, 3, 'grid'); const gold = (p: RegExp) => g.filter((i) => p.test(i.id) && i.c !== '#cdd9f7').length; assert.equal(gold(/^a\d/), 60); assert.equal(gold(/^b\d/), 45)
})
test('every sentence has an Urdu twin with the same blanks', () => {
  for (const s of strings()) {
    if (!/[a-z]{2}/i.test(s)) continue
    const u = (UR as Record<string, string>)[s]; assert.ok(u && /[\u0600-\u06ff]/.test(u), 'no Urdu: ' + s); assert.deepEqual(u.match(/\{\w+\}/g)?.sort(), s.match(/\{\w+\}/g)?.sort(), s)
  }
  for (const s of Object.values(S)) assert.ok(s.trim()); for (const p of all) { assert.ok(p.q && p.ask && p.answer); for (const [, m] of p.models) { assert.ok(m.end.trim()); for (const s of m.steps) assert.ok(s.good.trim()) } }
})
