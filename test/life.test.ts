import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EXTRA, FOX_STOPS, HATCH, KINDS, asleep, brood, chaseStep, mood, skyDragon, starDeer, startles, stroll, warmEgg } from '../src/life-rules.ts'
import UR from '../src/ur/life.ts'

test('every kind is complete, unique and has Urdu', () => {
  assert.ok(KINDS.length >= 26); assert.equal(new Set(KINDS.map((k) => k.id)).size, KINDS.length)
  for (const s of [...KINDS.flatMap((k) => [k.name, k.does, k.fact]), ...Object.values(EXTRA)]) assert.match(UR[s] ?? '', /[\u0600-\u06ff]/, s)
})
test('a rabbit always reaches its burrow and the fox never touches it', () => {
  for (let i = 0; i < 300; i++) {
    const a = i * 2.4, fox = { x: Math.cos(a) * 5, z: Math.sin(a) * 5 }, rabbit = { x: Math.cos(a * 1.7) * 2.5, z: Math.sin(a * 1.7) * 2.5 }, burrow = { x: 0.5, z: -0.5 }
    const start = Math.hypot(fox.x - rabbit.x, fox.z - rabbit.z); let safe = false
    for (let k = 0; k < 400 && !safe; k++) { safe = chaseStep(fox, rabbit, burrow, 1 / 30); if (!safe) assert.ok(Math.hypot(fox.x - rabbit.x, fox.z - rabbit.z) >= Math.min(start, FOX_STOPS) - 0.16) }
    assert.ok(safe)
  }
})
test('wandering is the same for everybody, smooth and stays near home', () => {
  const a = { x: 0, z: 0, moving: false }, b = { x: 0, z: 0, moving: false }; let px = 0, pz = 0
  for (let i = 0; i < 2000; i++) { const t = 1000 + i / 20; stroll(7, t, 3, 6, 0.4, a); stroll(7, t, 3, 6, 0.4, b); assert.deepEqual(a, b); assert.ok(Math.hypot(a.x, a.z) <= 3.001); if (i) assert.ok(Math.hypot(a.x - px, a.z - pz) < 0.2); px = a.x; pz = a.z }
})
test('sleep, seasons, reactions, the star deer and the egg', () => {
  assert.ok(asleep('day', 1)); assert.ok(!asleep('night', 1)); assert.ok(asleep('night', 0)); assert.ok(!asleep('any', 1))
  assert.ok(brood('spring').eggs); assert.equal(brood('spring').baby, 0); assert.ok(brood('autumn').baby > brood('summer').baby)
  const s = { dist: 3, speed: 5, form: 'blob', sleeping: false }
  assert.equal(mood('shy', s), 'flee'); assert.equal(mood('shy', { ...s, speed: 0 }), 'calm'); assert.equal(mood('curious', s), 'come'); assert.equal(mood('shy', { ...s, form: 'heart' }), 'come'); assert.equal(mood('shy', { ...s, sleeping: true }), 'sleep')
  assert.ok(startles('megaphone', 4)); assert.ok(!startles('blob', 4))
  assert.ok(starDeer(0.84, 3, 5).on); assert.ok(!starDeer(0.3, 3, 5).on); for (let d = 0; d < 60; d++) { const p = starDeer(0.8, d, 5).spot; assert.ok(p >= 0 && p < 5) }
  let w = 0; for (let i = 0; i < 31; i++) w = warmEgg(w, 1, 0.1); assert.ok(w >= HATCH); assert.equal(warmEgg(1, 9, 1), 0)
})
test('the Sky Dragon is rare and the same for everybody', () => {
  let on = 0; for (let t = 0; t < 420 * 20; t++) if (skyDragon(t).on) on++
  assert.equal(on, 60 * 20); assert.equal(skyDragon(5).bearing, skyDragon(59).bearing); assert.notEqual(skyDragon(5).bearing, skyDragon(425).bearing)
})
