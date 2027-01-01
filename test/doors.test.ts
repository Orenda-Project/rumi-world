import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ARCH, DOORS, GAP, GATES, LEDGE, POOL, UP, floorAt } from '../src/doors.ts'
import { go } from '../src/move.ts'
test('only the best question brings back more than one idea', () => { for (const set of DOORS) { assert.equal(set.length, GATES.length); for (const d of set) { assert.equal(d.asks.length, 3); d.asks.forEach((a, i) => assert.equal(a.echo.length > 1, i === d.best, a.q)); assert.match(d.asks[d.best].q, /^(What (could|would|will|were)|How (did|can|many ways)|Why)/, d.asks[d.best].q) } } })
test('each part of the cave needs its own shape', () => { const reach = (f: Parameters<typeof go>[0]) => go(f).jump ** 2 / (2 * go(f).g); assert.ok(reach(null) < UP - 0.5 && reach('kangaroo') > UP + 0.8); assert.ok(ARCH[0] > POOL[0] && ARCH[1] < POOL[1]); assert.ok(GAP[1] - GAP[0] > (2 * go('kangaroo').jump / go('kangaroo').g) * 8.5, 'too wide for a kangaroo'); for (const g of GATES) assert.ok(floorAt(g) >= 0); assert.equal(floorAt(LEDGE + 1), UP) })
