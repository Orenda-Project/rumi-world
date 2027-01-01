import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DRIFT, LANTERN, LESSONS, MINO, ZIP, handsUp, thinkTimes, thinkingAfter } from '../src/rounds.ts'

test('waiting longer never loses a pupil until attention drifts', () => {
  for (let seed = 0; seed < 50; seed++) { const t = thinkTimes(seed); let last = 0
    for (let w = 0; w <= DRIFT; w += 0.1) { const n = handsUp(w, t).length; assert.ok(n >= last); last = n }
    assert.equal(last, 12); assert.ok(handsUp(DRIFT + 3, t).length < 12); assert.ok(handsUp(60, t).length >= 2) }
})
test('one second reaches only Zip; about three reaches several; Mino is last', () => {
  for (let seed = 0; seed < 50; seed++) { const t = thinkTimes(seed)
    assert.deepEqual(handsUp(1, t), [ZIP]); const three = handsUp(3, t).length; assert.ok(three >= 4 && three <= 7, String(three)); assert.ok(!handsUp(5, t).includes(MINO)); assert.ok(handsUp(5.6, t).includes(MINO)) }
})
test('a lantern needs real waiting: a fast call cannot win even with the best reply', () => {
  for (let seed = 0; seed < 50; seed++) { const t = thinkTimes(seed); assert.ok(thinkingAfter(handsUp(1.2, t).length, 'opens') < LANTERN); assert.ok(thinkingAfter(handsUp(4.6, t).length, 'opens') >= LANTERN); assert.ok(thinkingAfter(12, 'closes') < LANTERN) }
})
test('every round has one way in, one way out, and the last one has no hints and all five moves', () => {
  for (const l of LESSONS) { assert.equal(l.rounds.length, 4); l.rounds.forEach((r, i) => { const e = Object.values(r.replies).map((x) => x.effect); assert.ok(e.includes('opens') && e.includes('closes')); for (const x of Object.values(r.replies)) if (x.effect === 'opens') assert.ok(x.pupil)
    assert.equal(r.hints, i < 3); assert.equal(Object.keys(r.replies).length, i < 3 ? 3 : 5) }) }
})
