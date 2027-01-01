import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CASES, QUESTIONS, fitting } from '../src/cases.ts'
import { orders } from '../src/orders.ts'

const every = () => CASES.flat().map((c) => ({ c, wrong: c.rules[c.truth].ans(...c.args) }))
test('the first answer is wrong, and every suspect could have caused it', () => {
  for (const { c, wrong } of every()) { assert.notEqual(wrong, c.right(...c.args), c.ask); for (const r of c.rules) r.slip ? assert.equal(r.ans(...c.args), c.right(...c.args)) : assert.equal(r.ans(...c.args), wrong, `${c.ask} ${r.says}`) }
})
test('one card tells nothing, and one card alone finds the rule', () => {
  for (const { c } of every()) { const solo = c.cards.map((_, k) => fitting(c, [k]).length); assert.ok(solo.includes(c.rules.length), 'no useless card: ' + c.ask); assert.ok(solo.includes(1), 'no perfect card: ' + c.ask); assert.ok(QUESTIONS >= 2)
    for (let k = 0; k < c.cards.length; k++) assert.ok(fitting(c, [k]).includes(c.truth)) }
})
test('known answers are right', () => {
  const ans = (s: number, i: number, k: number) => { const c = CASES[s][i]; return [c.right(...c.cards[k]), ...c.rules.map((r) => r.ans(...c.cards[k]))] }
  assert.deepEqual(ans(0, 0, 2), ['14', '26', '14', '14']); assert.deepEqual(ans(0, 0, 1), ['36', '44', '44', '36']); assert.deepEqual(ans(0, 1, 2), ['7/8', '2/9', '7/8', '7/8']); assert.deepEqual(ans(0, 2, 2), ['0.12', '0.12', '0.12', '0.007'])
  assert.deepEqual(ans(0, 3, 3), ['sinks', 'sinks', 'floats', 'floats']); assert.deepEqual(ans(1, 0, 2), ['345', '30045', '345', '345']); assert.deepEqual(ans(1, 1, 2), ['dot', 'bot', 'tod', 'dot']); assert.deepEqual(ans(1, 2, 2), ['brought', 'bringed', 'brought', 'brought'])
  assert.equal(CASES[1][0].rules[0].ans('106'), '1006'); assert.equal(CASES[1][0].rules[1].ans('106'), '1006')
})
test('each case has one way to open it, and only the last has no help', () => { for (const s of CASES) { assert.equal(s.length, 4); s.forEach((c, i) => { assert.equal(c.fixes.filter((f) => f.effect === 'opens').length, 1); assert.ok(c.fixes.find((f) => f.effect === 'opens')!.pupil); assert.equal(c.hints, i < 3) }) } })
test('an order works only when every word is clear: all sentences tried', () => {
  let n = 0
  for (let set = 0; set < 3; set++) for (const o of orders(set)) { const go = (pre: number[]): void => { if (pre.length < o.slots.length) { o.slots[pre.length].forEach((_, i) => go([...pre, i])); return } n++; const acts = o.run(pre), clear = pre.every((w, s) => !o.slots[s][w].note), ok = o.done(acts) && (!o.clap || o.clap(pre) === 'after'); assert.equal(ok, clear, `${o.goal} | ${o.say(pre.map((w, s) => o.slots[s][w].t))}`)
    for (const a of acts) assert.ok(a.b < o.blocks.length && a.by < o.actors) }; go([]) }
  assert.equal(n, 3 * (9 + 27 + 27 + 81))
})
