import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EARLY, LATE, RIGHT, SETS, S, TONES, breathed, judge, missed, orderWhy, parse, strings, type Text } from '../src/glide-rules.ts'
import { UR } from '../src/ur/index.ts'

const stories = SETS.flatMap((s) => (['en', 'ur'] as const).map((l) => ({ l, t: parse(s.story[l]) })))
/** tap at these reading positions and see what the round says */
const play = (t: Text, taps: number[]) => { const used = new Set<number>(); let bad = 0; for (const p of taps) { const j = judge(t, p, used); if (j.kind === 'good') used.add(j.gap); else if (j.kind === 'bad') bad++ } return { bad, miss: missed(t, used).length, ok: breathed(bad, missed(t, used).length) } }
test('breathing at the sentence ends wins, even with slow fingers', () => {
  for (const { t } of stories) for (const late of [-EARLY + 0.05, 0, 0.4, LATE - 0.05]) { const r = play(t, t.need.map((g) => g + late)); assert.deepEqual([r.bad, r.miss, r.ok], [0, 0, true], `${t.words[0]} ${late}`) }
})
test('breathing at every good place also wins', () => { for (const { t } of stories) assert.ok(play(t, t.good).ok) })
test('the usual mistakes lose: no breath, a breath after every word, breaths inside phrases', () => {
  for (const { t } of stories) {
    assert.ok(!play(t, []).ok, 'no breath')
    assert.ok(!play(t, t.words.map((_, i) => i)).ok, 'word by word')
    const inside = t.words.map((_, i) => i).filter((i) => i < t.words.length - 1 && judge(t, i, new Set()).kind === 'bad'); assert.ok(inside.length >= 2); assert.ok(!play(t, [...inside.slice(0, 2), ...t.need]).ok)
  }
})
test('each story is short, has sentence ends and places to breathe, in its own language', () => {
  assert.equal(SETS.length, 2)
  for (const { l, t } of stories) { assert.ok(t.need.length >= 2 && t.need.length <= 3, t.words[0]); assert.ok(t.good.length >= 5); assert.ok(t.words.length >= 15 && t.words.length <= 40, `${t.words.length}`); assert.equal(/[\u0600-\u06ff]/.test(t.words.join('')), l === 'ur'); if (l === 'ur') assert.ok(!/[a-z]/i.test(t.words.join(''))) }
})
test('voices: one question, one surprise, one calm sentence, with the right mark', () => {
  for (const s of SETS) { assert.deepEqual(s.voices.map((v) => v.tone).sort(), ['down', 'strong', 'up']); for (const v of s.voices) { const m = { up: ['?', '؟'], strong: ['!', '!'], down: ['.', '۔'] }[v.tone]; assert.ok(v.text.en.endsWith(m[0]), v.text.en); assert.ok(v.text.ur.endsWith(m[1]), v.text.ur) } assert.ok(s.line.en && s.line.ur) }
  assert.equal(TONES.length, 3)
})
test('pace and coaching have one good choice each', () => { for (const s of SETS) for (const a of [s.pace, s.coach]) { assert.equal(a.options.length, 3); const good = a.options.filter((o) => o.ok); assert.equal(good.length, 1); assert.equal(good[0].pace, 'talk'); for (const o of a.options) assert.ok(o.why && o.label && o.pace) } })
test('the lesson order: only I, we, you', () => {
  for (const s of SETS) { const ks = s.order.cards.map((c) => c.k); let wins = 0; for (const a of ks) for (const b of ks) for (const c of ks) { if (new Set([a, b, c]).size < 3) continue; if ([a, b, c].every((k, i) => !orderWhy(i, k))) { wins++; assert.deepEqual([a, b, c], RIGHT) } } assert.equal(wins, 1) }
})
test('every sentence has an Urdu twin with the same blanks', () => {
  for (const s of Object.values(S)) assert.ok(s.trim())
  for (const s of strings()) { if (!/[a-z]{2}/i.test(s)) continue; const u = (UR as Record<string, string>)[s]; assert.ok(u && /[\u0600-\u06ff]/.test(u), 'no Urdu: ' + s); assert.deepEqual(u.match(/\{\w+\}/g)?.sort(), s.match(/\{\w+\}/g)?.sort(), s) }
})
