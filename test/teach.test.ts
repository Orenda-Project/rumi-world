import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CONCEPTS, SETS, accepts, allRight, concept, learn, phrase, sort, strings, truth, type Card, type Concept } from '../src/teach-rules.ts'
import UR from '../src/ur/teach.ts'

const threes = (a: Card[]) => a.flatMap((x, i) => a.slice(i + 1).flatMap((y, j) => a.slice(i + j + 2).map((z) => [x, y, z])))
const every = (c: Concept) => threes(c.yes).flatMap((y) => c.no.map((n) => ({ y, n, ok: allRight(sort(c, learn(c, y, n))) })))
test('two sets of four ideas, each with 6 yes, 3 not and 6 new cards', () => {
  assert.equal(SETS.length, 2); assert.equal(new Set(SETS.flat()).size, 8)
  for (const c of CONCEPTS) {
    assert.equal(c.yes.length, 6); assert.equal(c.no.length, 3); assert.equal(c.test.length, 6)
    assert.ok(c.yes.every((k) => truth(c, k)), c.id); assert.ok(c.no.every((k) => !truth(c, k)), c.id)
    assert.ok(c.test.filter((k) => truth(c, k)).length >= 3 && c.test.filter((k) => !truth(c, k)).length >= 2, c.id)
    assert.equal(new Set([...c.yes, ...c.no].map((k) => k.id)).size, 9); assert.equal(new Set(c.test.map((k) => k.pic + k.name)).size, 6)
  }
})
test('every possible choice: winners exist, most choices do not win, and every mistake can be explained', () => {
  for (const c of CONCEPTS) {
    const all = every(c), won = all.filter((x) => x.ok).length
    assert.equal(all.length, 60); assert.ok(won >= 3, c.id + ' can be won'); assert.ok(won <= 45, c.id + ' is too easy ' + won)
    for (const y of threes(c.yes)) for (const n of [...c.no, null]) {
      const rule = learn(c, y, n)
      assert.ok(y.every((k) => accepts(rule, k)), 'the rule fits its own yes cards')
      for (const need of rule) assert.ok(phrase(c, need), `${c.id} ${need.f}=${need.v}`)
      for (const m of sort(c, rule)) assert.ok(m.right || m.why, `${c.id} ${m.card.id}`)
    }
  }
})
test('lazy picks fail: the first three alike cards never win, and no “not this” card never wins', () => {
  for (const c of CONCEPTS) {
    const alike = c.yes.slice(0, 3)
    for (const n of c.no) assert.ok(!allRight(sort(c, learn(c, alike, n))), c.id + ' alike ' + n.id)
    for (const y of threes(c.yes)) assert.ok(!allRight(sort(c, learn(c, y, null))), c.id + ' needs a not card')
    assert.ok(!allRight(sort(c, learn(c, c.yes.slice(0, 3), c.no[0]))), c.id)
  }
})
test('a near miss shows the border and a far one does not', () => {
  const t = concept('triangle'), vary = [t.yes[0], t.yes[3], t.yes[4]]
  assert.deepEqual(learn(t, vary, t.no[2]).map((n) => n.f), ['sides', 'closed'])
  assert.deepEqual(learn(t, vary, t.no[0]).map((n) => n.f), ['sides'], 'a square is already out, so it teaches nothing')
  const s = concept('square'); assert.ok(learn(s, [s.yes[0], s.yes[3], s.yes[4]], s.no[2]).some((n) => n.f === 'corners'))
  assert.ok(!learn(s, [s.yes[0], s.yes[3], s.yes[4]], s.no[0]).some((n) => n.f === 'corners'))
})
test('one swapped card can repair a close try', () => {
  for (const c of CONCEPTS) {
    const good = every(c).find((x) => x.ok)!
    assert.ok(c.no.some((n) => allRight(sort(c, learn(c, good.y, n)))))
  }
})
test('facts on the cards are right', () => {
  for (const id of ['even']) for (const k of [...concept(id).yes, ...concept(id).no, ...concept(id).test]) assert.equal(truth(concept(id), k), Number(k.name) % 2 === 0, k.name)
  const names = (id: string, v: boolean) => concept(id).test.filter((k) => truth(concept(id), k) === v).map((k) => k.name).sort()
  assert.deepEqual(names('mammal', true), ['Bat', 'Dolphin', 'Horse', 'Person']); assert.deepEqual(names('mammal', false), ['Duck', 'Tortoise'])
  assert.deepEqual(names('insect', false), ['Centipede', 'Small scorpion']); assert.deepEqual(names('living', false), ['Bus', 'Toy robot'])
  assert.deepEqual(names('half', false), ['Quarter circle', 'Unequal square']); assert.deepEqual(names('triangle', false), ['Open shape', 'Square'])
  assert.deepEqual(names('square', false), ['Long rectangle', 'Slanted shape']); assert.deepEqual(names('sentence', false), ['Her new blue.', 'The boy in the red cap.'])
})
const blanks = (t: string) => [...new Set(t.match(/\{\w+\}/g) ?? [])].sort()
test('every sentence is there and has Urdu', () => {
  for (const s of strings()) { const u = (UR as Record<string, string>)[s]; assert.ok(s.trim(), 'empty text'); assert.ok(u?.trim(), 'no Urdu: ' + s); assert.deepEqual(blanks(u), blanks(s), 'same blanks: ' + s) }
})
