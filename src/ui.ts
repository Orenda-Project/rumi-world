import './style.css'
import '@fontsource-variable/baloo-bhaijaan-2'
import * as THREE from 'three'
import { makeEnv } from './env.ts'
import { buzz, sound } from './audio.ts'
import { T, isUr, setLang } from './i18n.ts'
import { MOVES, type Move } from './rounds.ts'
import type { FormName } from './sdf.ts'
import { Slime } from './slime.ts'

const root = document.getElementById('ui')!, $ = (id: string) => document.getElementById(id)
export function el(id: string, html = '', tag = 'div') { let e = $(id); if (!e) { e = document.createElement(tag); e.id = id; root.append(e) } e.innerHTML = html; return e }
/** translate, then make safe for HTML */
const E = (s: string, v?: Record<string, string | number>) => esc(T(s, v))
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
export const gone = (...ids: string[]) => ids.forEach((i) => $(i)?.remove())
const MARK = '<svg class="mark" viewBox="0 0 661 255" aria-hidden="true"><circle cx="66" cy="68" r="63"/><circle cx="595" cy="68" r="63"/><path d="M96 129Q330 363 565 129"/></svg>'
const ICON = { on: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18V6L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a7.500 7.500 0 010 11"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18V6L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/></svg>', up: '<svg viewBox="0 0 24 24"><path d="M12 19V6M6 11.500L12 5.500l6 6"/></svg>', people: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8.500" r="3.500"/><path d="M2.500 19.500c.500-4 3-6 6.500-6s6 2 6.500 6M15.500 5.300a3.500 3.500 0 010 6.400M18 14c2 .8 3.200 2.700 3.500 5.500"/></svg>', map: '<svg viewBox="0 0 24 24"><path d="M9 4.500L3.500 7v13L9 17.500l6 2.500 5.500-2.500v-13L15 7 9 4.500zM9 4.500v13M15 7v13"/></svg>', more: '<svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="4"/></svg>', out: '<svg viewBox="0 0 24 24"><path d="M10 5H5v14h5M10 12h10M16 8l4 4-4 4"/></svg>' }

/** little portraits of each shape, rendered once from the same slime */
export const thumbs = {} as Record<FormName, string>
export function makeThumbs(list: [FormName, string][]) {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(176, 176, false); r.toneMapping = THREE.NeutralToneMapping
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, 0.1, 50); s.environment = makeEnv(r); c.position.set(0, 1.55, 6.7); c.lookAt(0, 1.22, 0)
  const l = new THREE.DirectionalLight('#fff3dc', 2.3); l.position.set(-4, 7, 5); s.add(l, new THREE.HemisphereLight('#cfeaff', '#4f9e8a', 0.7))
  for (const [f, col] of list) { const a = new Slime({ color: col }); a.setForm(f); a.rotation.y = 0.22; a.mat.u.uSquash.value = 1; if (f === 'hourglass') { a.sand = 0.45; a.sandOn = 1 } a.update(0.001); s.add(a); r.render(s, c); thumbs[f] = r.domElement.toDataURL(); s.remove(a); a.mat.dispose(); a.face.tex.dispose() }
  r.dispose(); r.forceContextLoss()
}

/** one small picture of an object that is not a slime, such as a hat */
export function portrait(g: THREE.BufferGeometry): string {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(120, 120, false); const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, 0.1, 50), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 })); g.computeBoundingSphere(); const b = g.boundingSphere!; c.position.copy(b.center).add(new THREE.Vector3(0, b.radius * 1.6, b.radius * 4.9)); c.lookAt(b.center)
  const l = new THREE.DirectionalLight('#fff3dc', 2.6); l.position.set(-4, 7, 5); s.add(m, l, new THREE.HemisphereLight('#e6f4ff', '#7fa8c8', 1.6)); r.render(s, c); const u = r.domElement.toDataURL(); r.dispose(); r.forceContextLoss(); return u
}

export const COLORS: [string, string][] = [['#8fd0ff', 'Sky blue'], ['#7fe0c0', 'Mint'], ['#ffd36b', 'Yellow'], ['#ffb39a', 'Peach'], ['#ff9fc0', 'Pink'], ['#9fe070', 'Green']]
const zoom = () => parseFloat(getComputedStyle(root).getPropertyValue('--z')) || 1
export const ui = {
  zoom, form: 'hourglass' as FormName,
  clear() { root.innerHTML = ''; this.snd() },
  snd() { const b = el('snd', sound.muted ? ICON.off : ICON.on, 'button'); b.className = 'round'; b.setAttribute('aria-label', T(sound.muted ? 'Turn sound on' : 'Turn sound off')); b.onclick = () => { sound.mute(!sound.muted); this.snd() } },
  title(name: string, color: string, online: boolean, onColor: (c: string) => void): Promise<string> {
    return new Promise((res) => {
      const t = el('title', `${MARK}<h1>Rumi World</h1><p>${E('A small planet where every building teaches one thing good teachers do.')}</p><div class="row" role="radiogroup" aria-label="${E('Your colour')}">${COLORS.map(([c, n]) => `<button class="sw" role="radio" aria-label="${E(n)}" aria-checked="${c === color}" style="--c:${c}" data-c="${c}"></button>`).join('')}</div><div class="row"><input id="nm" maxlength="12" autocomplete="off" placeholder="${E('Your name')}" aria-label="${E('Your name')}" value="${esc(name)}"><button class="btn" type="button">${E('Land here')}</button></div><small>${E(online ? 'No account. Nothing leaves this device unless you join others.' : 'No account. Nothing leaves this device.')}</small><button class="lang" lang="${isUr ? 'en' : 'ur'}">${isUr ? 'English' : 'اردو'}</button>`)
      t.querySelectorAll<HTMLButtonElement>('.sw').forEach((b) => (b.onclick = () => { t.querySelectorAll('.sw').forEach((x) => x.setAttribute('aria-checked', String(x === b))); sound.start(); sound.tap(); onColor(b.dataset.c!) })); t.querySelector<HTMLElement>('.lang')!.onclick = () => setLang(isUr ? 'en' : 'ur')
      // no <form>: a sandboxed frame can block submits
      $('nm')!.onkeydown = (e) => { if (e.key === 'Enter') t.querySelector<HTMLElement>('.btn')!.click() }
      t.querySelector<HTMLElement>('.btn')!.onclick = () => { const v = ($('nm') as HTMLInputElement).value.trim(); ($('nm') as HTMLInputElement).blur(); sound.start(); sound.tap(); t.remove(); res(v) }
    })
  },
  /** the jump button, the shape switches and the map button. The first three shapes are always there; won shapes wait behind the dots */
  world(o: { jump: (on: boolean) => void; map?: () => void; shapes: { form: FormName; label: string; first?: boolean; set: () => void }[] }) {
    const j = el('jump', ICON.up, 'button'); j.className = 'round'; j.setAttribute('aria-label', T('Jump')); j.onpointerdown = (e) => { e.preventDefault(); j.setPointerCapture(e.pointerId); o.jump(true) }; j.onpointerup = j.onpointercancel = () => o.jump(false)
    if (o.map) { const m = el('mapb', ICON.map, 'button'); m.className = 'round'; m.setAttribute('aria-label', T('Map')); m.onclick = () => { sound.tap(); o.map!() } }
    const row = el('shapes'), won = o.shapes.filter((x) => !x.first), tray = document.createElement('div'); tray.className = 'tray off'
    const make = (x: (typeof o.shapes)[number]) => { const s = document.createElement('button'); s.className = 'round'; s.dataset.form = x.form; s.innerHTML = `<img src="${thumbs[x.form]}" alt="">`; s.setAttribute('aria-label', T(x.label)); s.setAttribute('aria-pressed', 'false'); s.onclick = () => { s.blur(); tray.classList.add('off'); x.set() }; return s }
    o.shapes.filter((x) => x.first).forEach((x) => row.append(make(x))); if (won.length) { const b = document.createElement('button'); b.className = 'round'; b.innerHTML = ICON.more; b.setAttribute('aria-label', T('More shapes')); b.onclick = () => { sound.tap(); tray.classList.toggle('off') }; won.forEach((x) => tray.append(make(x))); row.append(b, tray) }
    const c = el('card'); c.className = 'off'
  },
  shape(f: FormName | null) { $('shapes')?.querySelectorAll<HTMLElement>('[data-form]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.form === f))) },
  /** who else is here: a button with a count, and a small panel to join or leave */
  people(o: { state: string; count: number; join: (code: string) => void; quit: () => void }) {
    const on = o.state === 'on', b = el('ppl', ICON.people + (on ? `<b>${o.count}</b>` : ''), 'button'); b.className = `round ${on ? 'on' : ''}`; b.setAttribute('aria-label', on ? T('{n} others here', { n: o.count }) : T('Play with others')); b.onclick = () => { sound.tap(); if ($('join')) gone('join'); else panel() }
    const text = T({ joining: 'Looking around…', full: 'That planet is full. Try a code.', lost: 'Lost the others. Try again.' }[o.state] ?? '')
    const panel = () => {
      const p = el('join', on ? `<h2>${o.count ? E(o.count > 1 ? '{n} others here' : 'One other here', { n: o.count }) : E('Nobody else yet')}</h2><p>${E(o.count ? 'Walk up to someone to say hello.' : 'Ask a friend on this WiFi to open Rumi World and join.')}</p><button class="btn">${E('Play alone again')}</button>` : `<h2>${E('Play with others')}</h2><p>${E('They see your Rumi, its name and its colour. Nothing else, and there is no chat.')}</p><button class="btn">${E('Join this WiFi')}</button><div><input id="code" maxlength="12" autocomplete="off" autocapitalize="characters" placeholder="${E('or a room code')}" aria-label="${E('Room code')}"><button class="btn alt">${E('Join')}</button></div><p class="st" role="status">${text}</p>`)
      p.querySelector<HTMLElement>('.btn')!.onclick = () => { sound.tap(); on ? (gone('join'), o.quit()) : o.join('') }
      const c = $('code') as HTMLInputElement | null, go = () => { if (c!.value.trim()) { sound.tap(); o.join(c!.value) } else c!.focus() }; if (c) { c.onkeydown = (e) => { if (e.key === 'Enter') go() }; p.querySelector<HTMLElement>('.alt')!.onclick = go }
    }
    if ($('join')) { const c = ($('code') as HTMLInputElement | null)?.value; if (on && !o.count && c === undefined) return; if (on) gone('join'); else { panel(); if (c) ($('code') as HTMLInputElement).value = c } }
  },
  goal(t: string | null) { if (t) el('goal', `<i></i><span>${E(t)}</span>`); else gone('goal') },
  keys(t: string | null) { if (t) el('keys', t); else gone('keys') },
  /** what you can do right here */
  card(p: { name: string; line: string; form?: FormName; img?: string; btn?: string; note?: string } | null, act: () => void = () => {}) {
    const c = $('card'); if (!c) return; if (!p) { c.classList.add('off'); return } const img = p.img ?? (p.form && thumbs[p.form])
    c.innerHTML = `${img ? `<img src="${img}" alt="">` : ''}<b>${E(p.name)}</b><span>${E(p.line)}</span>${p.btn ? `<button class="btn">${E(p.btn)}</button>` : p.note ? `<em>${E(p.note)}</em>` : ''}`; c.className = img ? '' : 'bare'
    const b = c.querySelector('button'); if (b) b.onclick = () => { sound.tap(); act() }
  },
  stick(x: number | null, y = 0, dx = 0, dy = 0) { if (x === null) { gone('stick'); return } const z = zoom(); x /= z; y /= z; dx /= z; dy /= z; const s = $('stick') ?? el('stick', '<i></i>'); s.style.left = x + 'px'; s.style.top = y + 'px'; (s.firstElementChild as HTMLElement).style.transform = `translate(${dx}px,${dy}px)` },
  toast(t: string, sec = 3.2) { const e = el('toast', E(t)); e.className = ''; clearTimeout(+e.dataset.t!); e.dataset.t = String(setTimeout(() => e.classList.add('off'), sec * 1000)) },
  iris(shut: boolean) { $('iris')!.classList.toggle('shut', shut); return new Promise((r) => setTimeout(r, 640)) },
  // classroom
  leave(f: () => void) { const b = el('leave', ICON.out, 'button'); b.className = 'round'; b.setAttribute('aria-label', T('Leave the class')); b.onclick = f },
  dots(now: number, lit: boolean[], label = 'Lanterns') { el('dots', `<span>${E(now < 0 ? 'Practice' : label)}</span>` + [0, 1, 2, 3].map((i) => `<i class="${lit[i] ? 'on' : i === now ? 'now' : ''}"></i>`).join('')) },
  ask(t: string | null) { const a = $('ask') ?? el('ask'); if (t) { a.textContent = T(t); a.classList.remove('off') } else a.classList.add('off') },
  prompt(t: string | null) { if (t) el('prompt', E(t)); else gone('prompt') },
  coach(t: string | null, more = false) { const c = $('coach') ?? el('coach'); c.setAttribute('role', 'status'); if (t === null) { c.className = 'off'; return } c.innerHTML = `<img src="${thumbs[this.form]}" alt=""><span>${E(t)}</span>${more ? `<span class="more">${E('Next')}</span>` : ''}`; c.className = '' },
  say(name: string | null, text = '') { if (name === null) { gone('say'); return } const s = $('say') ?? el('say'); s.innerHTML = `<small>${E(name)}</small>${E(text) || '&nbsp;'}` },
  sayAt(x: number, y: number) { const s = $('say'); if (!s) return; const z = zoom(); x /= z; y /= z; const w = s.offsetWidth / 2, cx = Math.min(innerWidth / z - w - 10, Math.max(w + 10, x)); s.style.left = cx + 'px'; s.style.top = Math.max(s.offsetHeight + 8, y) + 'px'; s.style.setProperty('--tail', Math.max(18, Math.min(w * 2 - 18, w + x - cx)) + 'px') },
  /** a voice that comes back from the walls */
  echo(t: string, i: number) { const e = document.createElement('div'); e.className = 'echo'; e.style.animationDelay = `${i * 0.32}s`; e.textContent = T(t); root.append(e); return e },
  hold(t: string | null) { if (t) el('hold', E(t)); else gone('hold') },
  choose(list: Move[]): Promise<Move> { return this.pick(list.map((k) => ({ k, label: MOVES[k].label, form: MOVES[k].form }))) },
  /** a row of buttons along the bottom; number keys work too */
  pick<K extends string>(items: { k: K; label: string; form?: FormName }[], kind = ''): Promise<K> {
    return new Promise((res) => {
      const list = items.map((x) => x.k), m = el('moves', items.map((x, i) => `<button data-k="${esc(x.k)}" style="animation-delay:${i * 0.06}s">${x.form ? `<img src="${thumbs[x.form]}" alt="">` : ''}<span>${E(x.label)}</span></button>`).join('')); m.className = `${list.length > 4 ? 'five' : ''} ${kind}`
      const done = (k: K) => { removeEventListener('keydown', key); m.remove(); buzz(10); res(k) }, key = (e: KeyboardEvent) => { if (!m.isConnected) { removeEventListener('keydown', key); return } const k = list[+e.key - 1]; if (k) done(k) }
      addEventListener('keydown', key); m.querySelectorAll('button').forEach((b) => (b.onclick = () => done(b.dataset.k as K)))
    })
  },
  drop() { gone('moves', 'tags', 'build', 'prompt', 'say', 'hold') },
  /** signs under the suspects: each one is a button */
  tags(list: string[] | null, onTap: (i: number) => void = () => {}) {
    if (!list) { gone('tags'); return } const t = el('tags', list.map((s) => `<button><b>${E(s)}</b><small></small></button>`).join('')); t.querySelectorAll('button').forEach((b, i) => (b.onclick = () => onTap(i)))
  },
  tag(i: number, o: { x?: number; y?: number; w?: number; said?: string; state?: string }) { const b = $('tags')?.children[i] as HTMLElement | undefined; if (!b) return; const z = zoom(); if (o.x !== undefined) { b.style.left = o.x / z + 'px'; b.style.top = o.y! / z + 'px'; b.style.width = o.w! / z + 'px' } if (o.said !== undefined) b.lastElementChild!.textContent = T(o.said); if (o.state !== undefined) b.className = o.state },
  /** build a sentence from word chips, then say it */
  sentence(slots: { t: string; bad?: boolean }[][], say: (w: string[]) => string, start: number[]): Promise<number[]> {
    return new Promise((res) => {
      const got = [...start], b = el('build', `<div class="line"><p></p><button class="btn">${E('Say it')}</button></div>${slots.map((s, r) => `<div class="chips" role="radiogroup">${s.map((w, i) => `<button role="radio" data-r="${r}" data-i="${i}" class="${w.bad ? 'bad' : ''}">${E(w.t)}</button>`).join('')}</div>`).join('')}`), go = b.querySelector<HTMLButtonElement>('.btn')!
      const draw = () => { b.querySelector('p')!.innerHTML = esc(say(slots.map((s, r) => (got[r] >= 0 ? s[got[r]].t : '…')))).replace(/…/g, '<i></i>'); b.querySelectorAll<HTMLElement>('.chips button').forEach((c) => c.setAttribute('aria-checked', String(got[+c.dataset.r!] === +c.dataset.i!))); go.disabled = got.some((g) => g < 0) }
      b.querySelectorAll<HTMLElement>('.chips button').forEach((c) => (c.onclick = () => { got[+c.dataset.r!] = +c.dataset.i!; sound.tap(); draw() })); go.onclick = () => { b.remove(); buzz(10); res(got) }; draw()
    })
  },
  /** the closing card: what happened in each round, and one thing to try in a real class */
  report(r: { title: string; sub: string; rows: { t: string; d: string; on: boolean }[]; line: string; tryIt: string; again: string }): Promise<'again' | 'out'> {
    return new Promise((res) => {
      const d = el('res', `<div role="dialog" aria-label="${E('How it went')}"><div class="got"><img src="${thumbs[this.form]}" alt=""><div><h2>${E(r.title)}</h2><p>${E(r.sub)}</p></div></div><ul class="rows">${r.rows.map((x) => `<li class="${x.on ? 'lit' : ''}"><i></i><span><b>${E(x.t)}</b>${E(x.d)}</span></li>`).join('')}</ul><p>${E(r.line)}</p><div class="try"><b>${E('Try it tomorrow')}</b>${E(r.tryIt)}</div><div class="acts"><button class="btn" data-a="out">${E('Back outside')}</button><button class="btn quiet" data-a="again">${E(r.again)}</button></div></div>`)
      d.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) => (b.onclick = () => { sound.tap(); d.remove(); res(b.dataset.a as 'again' | 'out') })); d.querySelector('button')!.focus({ preventScroll: true })
    })
  },
  results(r: { rows: { label: string; n: number; wait: number; lit: boolean }[]; voices: number; lanterns: number; isNew: boolean; has: boolean }): Promise<'again' | 'out'> {
    return new Promise((res) => {
      const a = r.rows[0], best = r.rows.reduce((x, y) => (y.n > x.n ? y : x)), head = r.lanterns === 4 ? E('The whole school is lit.') : r.lanterns ? E('{n} of 4 lanterns lit.', { n: r.lanterns }) : E('The class is still sleepy.')
      const d = el('res', `<div role="dialog" aria-label="${E('How the class went')}"><div class="got"><img src="${thumbs.hourglass}" alt=""><div><h2>${head}</h2><p>${r.isNew ? E('You can now become an hourglass anywhere on the planet.') : r.has ? E('You heard {n} different voices.', { n: r.voices }) : E('Light two lanterns and you can keep the hourglass shape.')}</p></div></div><p>${E('Pupils thinking, out of 12, and how long you waited:')}</p><div class="bars">${r.rows.map((x, i) => `<div><b>${x.n}</b><i class="${x.lit ? 'lit' : ''}" style="--n:${x.n};animation-delay:${0.25 + i * 0.12}s"></i>${E('{s} s', { s: x.wait < 1.3 && !i ? 1 : +x.wait.toFixed(1) })}</div>`).join('')}</div><p>${best.n > a.n ? E('Calling on Zip straight away left {a} pupil thinking. Waiting {s} seconds brought {b}.', { a: a.n, s: +best.wait.toFixed(1), b: best.n }) : E('Hold the silence longer next time.')}</p><div class="try"><b>${E('Try it tomorrow')}</b>${E('Ask one question. Count three slow breaths in your head. Then say a name.')}</div><div class="acts"><button class="btn" data-a="out">${E('Back outside')}</button><button class="btn quiet" data-a="again">${E('New questions')}</button></div></div>`)
      d.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) => (b.onclick = () => { sound.tap(); d.remove(); res(b.dataset.a as 'again' | 'out') })); d.querySelector('button')!.focus({ preventScroll: true })
    })
  },
}
