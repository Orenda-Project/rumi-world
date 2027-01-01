import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TOP, airStep, flap, go, uphill } from '../src/move.ts'
import type { FormName } from '../src/sdf.ts'
const peak = (f: FormName | null) => { const m = go(f); let v = m.jump, y = 0, top = 0; for (let i = 0; i < 600; i++) { v = airStep(m, v, 1 / 60); y += v / 60; top = Math.max(top, y); if (y < 0) break } return top }
test('a kangaroo jumps at least three times as high as a slime', () => assert.ok(peak('kangaroo') > 3 * peak(null), `${peak('kangaroo')} ${peak(null)}`))
test('a bird that keeps flapping climbs and then stays under the top of the sky', () => { const m = go('bird'); let v = 0, y = 0; for (let i = 0; i < 60 * 30; i++) { if (i % 18 === 0) v = flap(m, v, y); v = airStep(m, v, 1 / 60); y = Math.max(0, y + v / 60); assert.ok(y < TOP + 1) } assert.ok(y > TOP - 7, String(y)) })
test('wings fall slower than a bird, a bird slower than a slime', () => assert.ok(go('wings').fall < go('bird').fall && go('bird').fall < go(null).fall))
test('a fish is the fastest swimmer and the slowest walker that moves', () => { for (const f of [null, 'bird', 'kangaroo', 'wings', 'cube'] as const) { assert.ok(go('fish').swim > 2 * go(f).swim); assert.ok(go('fish').run < go(f).run) } })
test('an hourglass stays where it is', () => assert.equal(go('hourglass').run + go('hourglass').jump, 0))
test('steep ground is slow, never impossible', () => { assert.equal(uphill(0, null), 1); assert.ok(uphill(9, null) > 0.1); assert.ok(uphill(1.5, 'kangaroo') > uphill(1.5, null)) })
