import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
// @ts-expect-error plain js shared with the worker
import { FORMS, allowed, cleanCode, cleanName, cleanState, network, roomName } from '../server/rules.js'

test('names cannot carry a phone number, a link or markup', () => {
  assert.equal(cleanName('Sana'), 'Sana'); assert.equal(cleanName('ثنا خان'), 'ثنا خان'); assert.equal(cleanName('Ali 7'), 'Ali 7')
  for (const s of ['03001234567', '0 3 0 0 1 2', '٠٣٠٠١٢٣']) assert.equal(cleanName(s), 'Rumi', s)
  assert.equal(cleanName('<b>x</b>'), 'bxb'); assert.equal(cleanName('a.com/x'), 'acomx'); assert.equal(cleanName(null), 'Rumi'); assert.ok(cleanName('a'.repeat(50)).length <= 12)
})
test('a state is nine sane numbers or nothing', () => {
  const ok = [0, 1, 0, 0, 0, 1, 0.2, 0, -1]; assert.deepEqual(cleanState(ok), ok)
  for (const bad of [null, [], [...ok, 1], ok.map(String), [0, 5, 0, 0, 0, 1, 0, 0, -1], [0, 1, 0, 0, 0, 1, 99, 0, -1], [0, 1, 0, 0, 0, 1, 0, 15, -1], [0, 1, 0, 0, 0, 1, 0, 0, 12], [NaN, 1, 0, 0, 0, 1, 0, 0, -1]]) assert.equal(cleanState(bad), null, JSON.stringify(bad))
})
test('the game and the server agree on the list of shapes', () => { const ids = readFileSync('src/crew.ts', 'utf8').match(/FORM_IDS: FormName\[\] = \[(.*?)\]/)![1]; assert.deepEqual(ids.replaceAll("'", '').split(', '), FORMS) })
test('same WiFi, same room; a code beats the WiFi', async () => {
  assert.equal(network('2400:adc1:12:3400::5'), network('2400:ADC1:0012:3400:aaaa:bbbb:cccc:dddd')); assert.notEqual(network('2400:adc1:12:3400::5'), network('2400:adc1:12:3401::5')); assert.equal(network('::1'), '0:0:0:0')
  assert.equal(await roomName('1.2.3.4', ''), await roomName('1.2.3.4', '')); assert.notEqual(await roomName('1.2.3.4', ''), await roomName('1.2.3.5', '')); assert.equal(await roomName('1.2.3.4', 'KITE'), await roomName('9.9.9.9', 'KITE')); assert.ok(!(await roomName('1.2.3.4', '')).includes('1.2.3.4'))
  assert.equal(cleanCode(' ki-te 7! '), 'KITE7')
})
test('only our own pages may connect', () => { assert.ok(allowed('https://orenda-project.github.io')); assert.ok(allowed('http://localhost:5311')); for (const o of [null, 'https://evil.com', 'https://orenda-project.github.io.evil.com', 'http://localhost.evil.com']) assert.ok(!allowed(o), String(o)) })
