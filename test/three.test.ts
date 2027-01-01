import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CARDS, GRADES, LESSON, MAX_IDLE, NAMES, SETS, STR, give, helpPartner, lantern, over, start, step, why, type Card, type Round, type State } from '../src/three-rules.ts'
import UR from '../src/ur/three.ts'

type Policy = (s: State) => [number, Card] | null
function play(r: Round, policy: Policy, every: number, offset = 0) {
  const s = start(r); let next = offset
  while (!over(s)) { if (s.t >= next - 1e-6) { next += every; const a = policy(s); if (a) give(s, ...a) } step(s, 0.1) }
  return s
}
/** a teacher who acts only every few seconds: nobody waits, prepare before a visitor, then sit where needed */
const sensible: Policy = (s) => {
  if (s.away > 0) return null
  const G = s.groups, rem = (i: number) => (G[i].card === null ? 0 : G[i].card === 'watch' ? 99 : G[i].left), v = s.round.visit
  if (v !== undefined && s.t < v && s.t > v - 9) { const o = [0, 1, 2].filter((i) => G[i].card !== 'pairs' || G[i].left < 14).sort((a, b) => rem(a) - rem(b)); if (o.length) return [o[0], 'pairs'] }
  const urgent = [0, 1, 2].filter((i) => rem(i) <= 5).sort((a, b) => rem(a) - rem(b))[0]
  if (urgent !== undefined) return [urgent, G[urgent].cap < 0.6 && G[urgent].learn >= G[urgent].cap - 0.05 ? 'watch' : urgent === 2 && G[urgent].done ? 'alone' : 'pairs']
  if (s.rumi >= 0 && G[s.rumi].cap < 0.99) return [s.rumi, 'watch']
  const gap = (i: number) => (G[i].done ? 0 : (1 - G[i].cap) * 2 + (1 - G[i].learn))
  return [[0, 1, 2].sort((a, b) => gap(b) - gap(a))[0], 'watch']
}
const rounds = SETS.flat()
const idleFirst = (s: State) => [0, 1, 2].find((i) => s.groups[i].card === null || s.groups[i].card === 'ready')
const none = (p: Policy, label: string) => { for (const every of [1, 2, 4]) for (const r of rounds) assert.ok(!lantern(play(r, p, every)), `${label} must fail: ${r.title} every ${every}`) }

test('two sets of four rounds; only the last has no tips', () => { assert.equal(SETS.length, 2); for (const s of SETS) { assert.equal(s.length, 4); s.forEach((r, i) => assert.equal(r.hint, i < 3)) } assert.equal(new Set(rounds.map((r) => r.title + r.before)).size >= 6, true) })
test('a sensible teacher who reacts only every 4 seconds wins every round', () => { for (const r of rounds) { const s = play(r, sensible, 4); assert.ok(lantern(s), `${r.title} ${s.groups.map((g) => `${g.learn.toFixed(2)}/${g.idle.toFixed(1)}`)}`); for (const g of s.groups) assert.ok(g.idle <= MAX_IDLE) } })
test('quicker teachers win too', () => { for (const every of [1, 2, 3]) for (const r of rounds) assert.ok(lantern(play(r, sensible, every)), `${r.title} every ${every}`) })
test('staying with one group fails', () => { none(() => [0, 'watch'], 'stay'); none((s) => { const i = [1, 2].find((i) => s.groups[i].card === null || s.groups[i].card === 'ready'); return i === undefined ? [0, 'watch'] : [i, 'pairs'] }, 'stay with one, pairs for others') })
test('copy the board for everyone fails', () => none((s) => { const i = idleFirst(s); return i === undefined ? null : [i, 'copy'] }, 'copy'))
test('only setting tasks, never teaching, fails', () => { none((s) => { const i = idleFirst(s); return i === undefined ? null : [i, 'pairs'] }, 'pairs'); none((s) => { const i = idleFirst(s); return i === undefined ? null : [i, 'alone'] }, 'alone') })
test('hopping between groups with no tasks fails', () => { for (const every of [0.5, 1, 3, 4, 6, 8]) for (const r of rounds) { let n = -1; assert.ok(!lantern(play(r, () => [++n % 3, 'watch'], every)), `${r.title} ${every}`) } })
test('the why-sentence names the real reason', () => {
  const r = SETS[0][0]
  assert.equal(why(play(r, () => [0, 'watch'], 2)).text, STR.lost.wait)
  const p = play(r, (s) => { const i = idleFirst(s); return i === undefined ? null : [i, 'pairs'] }, 1); assert.equal(why(p).text, STR.lost.stuck)
  const c = play(r, (s) => { const i = idleFirst(s); return i === undefined ? null : [i, 'copy'] }, 1); assert.equal(why(c, [true, true, true]).text, STR.lost.copy)
  assert.ok(STR.won.includes(why(play(r, sensible, 2)).text))
})
test('a new topic cannot be practised before it is shown', () => { const s = start(SETS[0][0]); give(s, 0, 'pairs'); for (let i = 0; i < 150; i++) step(s, 0.1); assert.ok(s.groups[0].learn <= 0.1 + 1e-9) })
test('big helps small uses two groups and both learn', () => {
  const s = start(SETS[0][1]); give(s, 0, 'help'); assert.equal(helpPartner(s, 0), 2); assert.equal(s.groups[2].card, 'help'); assert.equal(s.groups[0].partner, 2)
  for (let i = 0; i < 100; i++) step(s, 0.1); assert.ok(s.groups[0].learn > s.groups[2].learn && s.groups[2].learn > 0)
  give(s, 2, 'pairs'); assert.equal(s.groups[0].card, 'after'); assert.equal(s.groups[0].partner, -1)
})
test('reading alone runs out fast for the little ones', () => { const s = start(SETS[0][1]); give(s, 0, 'alone'); give(s, 2, 'alone'); assert.ok(s.groups[0].left * 2 < s.groups[2].left) })
test('the visitor takes the teacher away; the end comes at 60 seconds', () => {
  const s = start(SETS[0][1]); give(s, 0, 'watch'); while (s.away === 0) step(s, 0.1); assert.equal(s.rumi, -1); assert.equal(give(s, 1, 'pairs'), false)
  while (s.t < LESSON) step(s, 0.2); assert.equal(s.t, LESSON); assert.equal(give(s, 1, 'pairs'), false)
})
const all = (v: unknown): string[] => (typeof v === 'string' ? [v] : Object.values(v as object).flatMap(all))
test('every sentence is filled in and has Urdu, and placeholders match', () => {
  const list = [...all(STR), ...GRADES, ...rounds.flatMap((r) => [r.title, r.before])]
  for (const s of list) { assert.ok(s.trim(), 'empty'); const u = (UR as Record<string, string>)[s]; assert.ok(u?.trim(), `no Urdu: ${s}`); assert.deepEqual((u.match(/\{\w+\}/g) ?? []).sort(), (s.match(/\{\w+\}/g) ?? []).sort(), s) }
  assert.deepEqual(CARDS.slice().sort(), Object.keys(STR.cards).sort()); assert.equal(new Set(NAMES.flat()).size, 9); assert.ok(STR.lessonsText.intro2.includes(String(MAX_IDLE)))
})
