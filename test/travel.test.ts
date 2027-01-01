import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ang, height } from '../src/ground.ts'
import { loop, tour } from '../src/route.ts'
test('the ship stays in deep water all the way around', () => { for (let i = 0; i < 400; i++) assert.ok(height(tour(i / 400)) < -0.45, `${i / 4}%: ${height(tour(i / 400)).toFixed(2)}`) })
test('a ride waits, leaves, comes back to the same place and never jumps', () => { let last = loop(0, 80, 16); for (let t = 0.1; t < 160; t += 0.1) { const l = loop(t, 80, 16), d = Math.abs(l.k - last.k); assert.ok(Math.min(d, Math.abs(1 - d)) < 0.006, `${t} ${d}`); assert.ok(l.up >= 0 && l.up <= 1 && l.k >= 0 && l.k <= 1.0001); last = l } assert.equal(loop(3, 80, 16).k, 0) })
test('the tour is long enough to be a trip', () => { let d = 0; for (let i = 0; i < 100; i++) d += ang(tour(i / 100), tour((i + 1) / 100)); assert.ok(d > 50, String(d)) })
