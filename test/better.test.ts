import { test } from 'node:test'
import assert from 'node:assert/strict'
import { REPLY, ROOM, WHY, WORKS, lit, type Effect } from '../src/better-rules.ts'
import UR from '../src/ur/better.ts'

const all = WORKS.flat()
test('two sets of four different kinds of work', () => { assert.equal(WORKS.length, 2); for (const s of WORKS) assert.equal(new Set(s.map((w) => w.kind)).size, 4); assert.equal(new Set(all.map((w) => w.kind)).size, 8) })
test('each work has something that works, one gap, and one tempting small thing', () => {
  for (const w of all) {
    assert.ok(w.parts.filter((p) => p.good).length >= 2, w.goal); const gap = w.parts.find((p) => p.id === w.gap)!; assert.ok(gap && !gap.good && gap.no)
    assert.ok(w.parts.some((p) => !p.good && p.id !== w.gap), 'a small thing to be tempted by')
    for (const p of w.parts) { assert.ok(p.good || p.no, 'step 1 answer for ' + p.id); if (p.id !== w.gap) assert.ok(p.other, 'step 2 answer for ' + p.id) }
  }
})
test('only the clear next step lights a lantern; praise, marks, doing it and everything at once lose', () => {
  for (const w of all) {
    assert.deepEqual(w.say.map((o) => o.k).filter((k) => k === 'next').length, 1); assert.equal(w.say.length, 5); assert.equal(new Set(w.say.map((o) => o.k)).size, 5)
    for (const k of ['praise', 'doit', 'all'] as Effect[]) assert.ok(w.say.some((o) => o.k === k))
    const good = w.parts.find((p) => p.good)!.id
    assert.ok(lit(w, [good], [w.gap], ['next']))
    for (const o of w.say.filter((o) => o.k !== 'next')) assert.ok(!lit(w, [good], [w.gap], [o.k, 'next']), o.t)
    for (const p of w.parts) { if (p.id !== w.gap) assert.ok(!lit(w, [good], [p.id, w.gap], ['next'])); if (!p.good) assert.ok(!lit(w, [p.id, good], [w.gap], ['next'])) }
  }
})
test('the facts on the pages are right', () => {
  const sum = all.find((w) => w.kind === 'sum')!.text
  const eq = (s: string) => { const [l, r] = s.split('='); assert.equal(l.split('+').reduce((a, b) => a + Number(b), 0), Number(r), s) }
  eq(`${sum.sum} ${sum.answer}`); eq(sum.one); eq(sum.two); eq(sum.three); assert.equal(27 + 15, 42)
  assert.equal(all.find((w) => w.kind === 'line')!.text.num, '7'); assert.equal(all.find((w) => w.kind === 'line')!.text.unit, 'cm')
})
const strings = (x: unknown, out: string[] = [], key = ''): string[] => { if (typeof x === 'string') { if (!['kind', 'id', 'gap', 'k'].includes(key)) out.push(x) } else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) strings(v, out, k); return out }
test('every text is there, and has Urdu', () => {
  const list = strings([WORKS, ROOM, WHY, REPLY]); assert.ok(list.length > 200)
  for (const s of list) { assert.ok(s.trim(), 'empty text'); const u = (UR as Record<string, string>)[s]; assert.ok(u?.trim(), 'no Urdu: ' + s); const slots = (t: string) => (t.match(/\{\w+\}/g) ?? []).sort().join(); assert.equal(slots(u), slots(s), 'placeholders: ' + s) }
})
