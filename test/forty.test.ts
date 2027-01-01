import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CARDS, ENOUGH, ORDER, PUPILS, SETS, STR, TOTAL, fits, run, total, type Cond, type Id } from '../src/forty-rules.ts'
import UR from '../src/ur/forty.ts'
import three from '../src/ur/three.ts'

const p = (s: string) => s.split(' ') as Id[]
const CONDS: Cond[] = ['new', 'lunch', 'books', 'badly']
const GOOD: Record<Cond, string[]> = {
  new: ['recall tell show together check close', 'recall show together alone check close', 'pairs tell show together check close', 'recall show show together check pairs'],
  lunch: ['recall show together tell check close', 'pairs show pairs show together check', 'recall tell together alone check'],
  books: ['recall tell show together check close', 'recall show together pairs check close', 'recall tell show pairs together check'],
  badly: ['recall show together alone check close', 'recall tell show together check close', 'recall show pairs together check close'],
}
const keys = (plan: string, c: Cond) => run(p(plan), c).stops.map((s) => s.key)

test('every card and every condition: the plans a good teacher makes all pass', () => {
  for (const c of CONDS) for (const plan of GOOD[c]) { const r = run(p(plan), c); assert.ok(r.ok, `${c}: ${plan} ${r.stops.map((s) => s.key)}`); assert.ok(r.got >= ENOUGH && r.got <= PUPILS); assert.ok(total(p(plan)) <= TOTAL); assert.equal(r.minutes.length, TOTAL) }
})
test('long talk fails in every condition', () => { for (const c of CONDS) for (const plan of ['recall long together check', 'long together check close', 'recall long show check close']) assert.ok(!run(p(plan), c).ok, `${c} ${plan}`); assert.ok(keys('recall long together check', 'new').includes('drift')) })
test('practice without showing fails', () => { for (const c of CONDS) { assert.ok(!run(p('recall tell alone check close'), c).ok); assert.ok(keys('recall tell alone check close', c).includes('unseen')); assert.ok(keys('recall together tell check', c).includes('cold')) } })
test('no check means the teacher finds out too late', () => { for (const c of CONDS) { const r = run(p('recall tell show together alone'), c); assert.deepEqual(r.stops.at(-1), { m: TOTAL, key: 'nocheck' }) } assert.ok(keys('check recall show together', 'new').includes('early')); assert.ok(keys('recall show together check tell', 'books').includes('late')) })
test('each condition has its own trap', () => {
  assert.ok(keys('tell show together check close', 'new').includes('nostart')); assert.ok(run(p('show together alone check close'), 'books').stops.every((s) => s.key === 'books'))
  assert.ok(keys('recall tell show together check', 'lunch').includes('sleepy')); assert.ok(run(p('recall tell show together check'), 'new').ok)
  assert.ok(keys('recall show alone together check', 'badly').includes('soon')); assert.ok(keys('show together alone check', 'badly').includes('restart'))
  assert.ok(keys('recall show together alone check', 'books').includes('books')); assert.ok(run(p('recall show together alone check'), 'new').ok)
})
test('other common mistakes', () => {
  assert.ok(keys('recall tell show check close', 'new').includes('nopractice')); assert.ok(keys('recall show close together check', 'new').includes('closed')); assert.ok(keys('recall show together check', 'new').includes('short'))
  assert.ok(keys('recall copy tell together check', 'new').includes('cold')); assert.ok(keys('recall tell copy together check', 'new').includes('copying'))
  for (const c of CONDS) assert.ok(!run([], c).ok)
})
test('the strip never takes more than 40 minutes', () => { assert.ok(!fits(p('recall long together'), 'alone')); assert.ok(fits(p('recall long together'), 'check')); assert.ok(!fits(['recall'], 'recall')); assert.ok(!fits(p('tell tell'), 'tell')); assert.equal(Object.values(CARDS).reduce((a, c) => a + c.min, 0), 85) })
test('the minute in a stop is the real one', () => { assert.deepEqual(run(p('recall long together check'), 'new').stops[0], { m: 20, key: 'drift' }); assert.equal(run(p('recall show together alone check'), 'books').stops[0].m, 20) })
test('facts in the words match the numbers', () => { for (const r of SETS.flat().filter((r) => r.cond === 'books')) assert.ok(/five/.test(r.about)); assert.equal(TOTAL, 40); assert.equal(PUPILS, 12); assert.ok(STR.ui.intro1.includes('40')) })
test('two sets, four conditions each, no tip in the last round', () => { assert.equal(SETS.length, 2); for (const s of SETS) { assert.deepEqual(s.map((r) => r.cond).sort(), [...CONDS].sort()); s.forEach((r, i) => { assert.equal(r.hint, i < 3); assert.equal(!!r.tip, r.hint) }) } })
const all = (v: unknown): string[] => (typeof v === 'string' ? [v] : Object.values(v as object).flatMap(all))
test('every sentence is filled in and has Urdu, and placeholders match', () => {
  const list = [...all(STR), ...ORDER.map((c) => CARDS[c].name), ...SETS.flat().flatMap((r) => (r.hint ? [r.title, r.about, r.tip] : [r.title, r.about]))]
  for (const s of list) { assert.ok(s.trim(), 'empty'); const u = (UR as Record<string, string>)[s]; assert.ok(u?.trim(), `no Urdu: ${s}`); assert.deepEqual((u.match(/\{\w+\}/g) ?? []).sort(), (s.match(/\{\w+\}/g) ?? []).sort(), s) }
  for (const [k, v] of Object.entries(three)) if (k in UR) assert.equal((UR as Record<string, string>)[k], v, `two rooms translate "${k}" differently`)
})
