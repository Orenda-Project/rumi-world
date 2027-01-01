// Talks to a running room server. usage: node test/server.mjs ws://127.0.0.1:8791/
import assert from 'node:assert/strict'
const U = process.argv[2], S = [0, 1, 0, 0, 0, 1, 0, 0, -1], far = U.startsWith('wss:') ? 4 : 1, wait = (ms) => new Promise((r) => setTimeout(r, ms * far)) /* a real server is further away */, open = []
const join = (code, hi = { n: 'Sana', c: 1, s: S }, origin = 'http://localhost:1') => new Promise((res) => { const w = new WebSocket(`${U}?code=${code}`, { headers: { origin } }), o = { w, got: [], code: 0 }; open.push(w); w.onopen = () => { if (hi) w.send(JSON.stringify(hi)); setTimeout(() => res(o), 250 * far) }; w.onmessage = (e) => o.got.push(JSON.parse(e.data)); w.onclose = (e) => { o.code = e.code; res(o) }; w.onerror = () => { o.err = true; res(o) } })
const a = await join('AA'); assert.deepEqual(a.got, [{ all: [] }])
const b = await join('AA', { n: '03001234567', c: 2, s: S }); assert.equal(b.got[0].all[0].n, 'Sana'); assert.equal(a.got[1].in.n, 'Rumi', 'a phone number never reaches anyone'); console.log('ok  join, names cleaned')
const c = await join('BB'); assert.deepEqual(c.got, [{ all: [] }]); console.log('ok  another code is another room')
const s2 = [0, 1, 0, 1, 0, 0, 0.5, 3, -1]; b.w.send(JSON.stringify(s2)); await wait(200); assert.deepEqual(a.got.at(-1).s, s2); assert.ok(!c.got.some((m) => m.s)); console.log('ok  moves reach the same room only')
const n = a.got.length; b.w.send(JSON.stringify([1, 2, 3])); b.w.send(JSON.stringify([...S, 'text'])); await wait(200); assert.equal(a.got.length, n); console.log('ok  bad moves dropped')
for (let i = 0; i < 200; i++) b.w.send(JSON.stringify([0, 1, 0, 0, 0, 1, i / 10, 0, -1])); await wait(300); assert.ok(a.got.length - n <= 30, String(a.got.length - n)) /* 15 a second, and the burst may touch two seconds */; console.log('ok  flood capped')
const d = await join('AA', { n: 'x' }); await wait(150); assert.equal(d.code, 4002); const e = await join('AA', null); e.w.send('{'); await wait(200); assert.equal(e.code, 4002); console.log('ok  bad hello closed')
b.w.close(); await wait(250); assert.ok(a.got.at(-1).out); console.log('ok  leaving is told')
const x = await join('AA', undefined, 'https://evil.example'); assert.ok(x.err); console.log('ok  other sites refused')
for (let i = 0; i < 23; i++) await Promise.race([join('FULL'), wait(60)]); await wait(400); const y = await join('FULL'), z = await join('FULL'); await wait(300); assert.equal(y.got[0].all.length, 23); assert.equal(z.code, 4001); console.log('ok  24 to a room, the next is told it is full')
open.forEach((w) => w.close()); setTimeout(() => process.exit(0), 200)
