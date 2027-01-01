import { test } from 'node:test'
import assert from 'node:assert/strict'
import { BREATHS, ROOM, VISITS, air, breathe, lit } from '../src/calm-rules.ts'
import UR from '../src/ur/calm.ts'

const all = VISITS.flat()
test('each set has four visits and exactly one safety visit', () => { assert.ok(VISITS.length >= 2); for (const s of VISITS) { assert.equal(s.length, 4); assert.equal(s.filter((v) => v.safe).length, 1) } })
test('every visit has one way through, and only that way lights the lantern', () => {
  for (const v of all) {
    assert.equal(v.say.length, 4); assert.equal(v.offer.length, 3); assert.equal(v.say.filter((o) => o.ok).length, 1); assert.equal(v.offer.filter((o) => o.ok).length, 1)
    const s = v.say.findIndex((o) => o.ok), f = v.offer.findIndex((o) => o.ok); assert.ok(lit(v, [s], [f]))
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) assert.equal(lit(v, [i], [j]), i === s && j === f)
    assert.ok(!lit(v, [(s + 1) % 4, s], [f]), 'a wrong first try loses')
  }
})
test('the typical mistakes are there and lose: fast fix, calling it small, asking in front of others', () => {
  for (const v of all.filter((v) => !v.safe)) { assert.match(v.say[0].t, /\?$/, 'the guess is a question'); assert.ok(v.say.slice(1).every((o) => !o.ok)); assert.match(v.say[3].why, /front of others/); assert.match(v.offer[0].t, /\bor\b/, 'two small choices') }
})
test('a safety visit keeps no secret and acts today', () => {
  for (const v of all.filter((v) => v.safe)) {
    assert.ok(v.words); const say = v.say.find((o) => o.ok)!.t, offer = v.offer.find((o) => o.ok)!.t
    assert.doesNotMatch(say, /promise|secret/i); assert.match(offer, /tell/); assert.match(offer, /today/); assert.ok(v.say.some((o) => !o.ok && /will not tell/.test(o.t)), 'the promise is offered, and loses')
    assert.ok(v.offer.some((o) => !o.ok && /wait|few weeks/i.test(o.t)), 'waiting is offered, and loses')
  }
})
test('breathing: three full breaths, and unsure fingers lose nothing', () => {
  const a = air(); const run = (sec: number, hold: boolean) => { for (let t = 0; t < sec; t += 0.05) breathe(a, 0.05, hold) }
  run(0.5, true); run(1, false); assert.equal(a.n, 0); assert.equal(a.phase, 'wait', 'a short press does not count and does not break anything')
  run(30, true); run(5, false); assert.equal(a.n, 1, 'holding too long is fine'); run(3, true); run(4, false); run(4.2, true); run(4.2, false); assert.equal(a.n, BREATHS)
})
const strings = (x: unknown, out: string[] = [], key = ''): string[] => { if (typeof x === 'string') { if (!['prop', 'mood'].includes(key)) out.push(x) } else if (x && typeof x === 'object') for (const [k, v] of Object.entries(x)) strings(v, out, k); return out }
test('every text is there, and has Urdu', () => {
  const list = strings([VISITS, ROOM]); assert.ok(list.length > 150)
  for (const s of list) { assert.ok(s.trim(), 'empty text'); const u = (UR as Record<string, string>)[s]; assert.ok(u?.trim(), 'no Urdu: ' + s); const slots = (t: string) => (t.match(/\{\w+\}/g) ?? []).sort().join(); assert.equal(slots(u), slots(s), 'placeholders: ' + s) }
})
