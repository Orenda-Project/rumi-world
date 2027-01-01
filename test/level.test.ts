import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { LEVELS, MAX_CHECKS, SETS, TENTS, WHY, proven, reads, strings, verdict, type Check, type Child } from '../src/level-rules.ts'
import UR from '../src/ur/level.ts'

const checkRounds = SETS.flatMap((s) => s.rounds).flatMap((r) => (r.kind === 'check' ? [r] : []))
const kids = checkRounds.flatMap((r) => r.kids)
/** the good teacher: paragraph first, then one step up or down */
function check(k: Child): Check[] {
  const out: Check[] = []; let card = 2
  while (proven(out) === null && out.length < MAX_CHECKS) { const ok = reads(k, card); out.push({ card, ok }); card += ok ? 1 : -1 }
  return out
}
test('paragraph first, one step at a time, finds every child within three cards', () => {
  for (const k of kids) { const c = check(k); assert.ok(c.length <= MAX_CHECKS); assert.equal(proven(c), k.level, k.name); assert.equal(verdict(k, c, k.level), 'right') }
})
test('grouping by grade, guessing and one card only all lose every check round', () => {
  const byGrade = (k: Child) => verdict(k, [], Math.max(0, Math.min(3, k.grade - 2)))
  const oneCard = (k: Child) => { const ok = reads(k, 2); return verdict(k, [{ card: 2, ok }], ok ? 2 : 1) }
  for (const r of checkRounds) for (const play of [byGrade, oneCard, (k: Child) => verdict(k, [], k.level)]) assert.ok(r.kids.some((k) => play(k) !== 'right'), r.ask)
})
test('checking every card from the bottom is too slow for a strong reader', () => {
  const k: Child = { name: 'Pip', grade: 2, level: 3 }, c = [0, 1, 2, 3].slice(0, MAX_CHECKS).map((card) => ({ card, ok: reads(k, card) }))
  assert.equal(proven(c), null); assert.equal(verdict(k, c, 3), 'unproven')
})
test('age is a trap and children move up', () => {
  for (const s of SETS) {
    const [, age, , later] = s.rounds; assert.ok(age.kind === 'check' && later.kind === 'check')
    assert.ok(age.kids.some((k) => k.grade >= 5 && k.level === 0)); assert.ok(age.kids.some((k) => k.grade <= 2 && k.level === 3))
    assert.ok(later.kids.filter((k) => k.level > k.was!).length >= 3); assert.ok(later.kids.some((k) => k.level === k.was)); assert.ok(later.kids.every((k) => k.level >= k.was!))
    for (const k of later.kids.filter((k) => k.level > k.was!)) assert.equal(verdict(k, [], k.was!), 'low', 'leaving a child behind loses')
  }
})
test('four rounds, four children, one right job per tent', () => {
  assert.equal(SETS.length, 2); assert.equal(LEVELS.length, TENTS.length)
  for (const s of SETS) {
    assert.deepEqual(s.rounds.map((r) => r.kind), ['check', 'check', 'teach', 'check']); assert.deepEqual(s.rounds.map((r) => r.hints), [true, true, true, false]); assert.equal(s.cards.length, 4)
    assert.ok(s.cards.every((c, i) => !i || c.length > s.cards[i - 1].length), 'each card is harder than the one before')
    for (const r of s.rounds) if (r.kind === 'check') assert.equal(r.kids.length, 4); else { assert.deepEqual(r.jobs.map((j) => j.tent), [0, 1, 2, 3]); for (const j of r.jobs) { assert.equal(j.options.length, 3); assert.equal(j.options.filter((o) => o.ok).length, 1); assert.equal(new Set(j.options.map((o) => o.t)).size, 3) }; assert.ok(new Set(r.jobs.map((j) => j.options.findIndex((o) => o.ok))).size > 1, 'the right one is not always in the same place') }
    const ages = s.rounds[1]; assert.ok(ages.kind === 'check' && new Set(ages.kids.map((k) => k.level)).size === 4, 'every tent has somebody when the jobs are given')
  }
})
const blanks = (t: string) => [...new Set(t.match(/\{\w+\}/g) ?? [])].sort()
test('every sentence is there and has Urdu', () => {
  const all = strings(); assert.ok(Object.values(WHY).every((s) => s.length > 5))
  for (const s of all) { assert.ok(s.trim(), 'empty text'); assert.ok((UR as Record<string, string>)[s]?.trim(), 'no Urdu: ' + s); assert.deepEqual(blanks((UR as Record<string, string>)[s]), blanks(s), 'same blanks: ' + s) }
  for (const m of readFileSync(new URL('../src/level.ts', import.meta.url), 'utf8').matchAll(/T\('([^']+)'/g)) assert.ok((UR as Record<string, string>)[m[1]], 'no Urdu: ' + m[1])
})
