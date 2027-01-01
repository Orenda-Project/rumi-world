import './style.css'
import '@fontsource-variable/baloo-bhaijaan-2'
import * as THREE from 'three'
import { makeEnv } from './env.ts'
import { buzz, sound } from './audio.ts'
import type { Place } from './places.ts'
import { MOVES, type Move } from './rounds.ts'
import type { FormName } from './sdf.ts'
import { Slime } from './slime.ts'

const root = document.getElementById('ui')!, $ = (id: string) => document.getElementById(id)
function el(id: string, html = '', tag = 'div') { let e = $(id); if (!e) { e = document.createElement(tag); e.id = id; root.append(e) } e.innerHTML = html; return e }
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
const gone = (...ids: string[]) => ids.forEach((i) => $(i)?.remove())
const MARK = '<svg class="mark" viewBox="0 0 661 255" aria-hidden="true"><circle cx="66" cy="68" r="63"/><circle cx="595" cy="68" r="63"/><path d="M96 129Q330 363 565 129"/></svg>'
const ICON = { on: '<svg viewBox="0 0 24 24"><path d="M4 9.5v5h3.5L12 18V6L7.500 9.500zM15.500 9a4 4 0 010 6M18 6.500a7.500 7.500 0 010 11"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18V6L7.500 9.500zM16 9.500l5 5M21 9.500l-5 5"/></svg>', up: '<svg viewBox="0 0 24 24"><path d="M12 19V6M6 11.500L12 5.500l6 6"/></svg>', out: '<svg viewBox="0 0 24 24"><path d="M10 5H5v14h5M10 12h10M16 8l4 4-4 4"/></svg>' }

/** little portraits of each shape, rendered once from the same slime */
export const thumbs = {} as Record<FormName, string>
export function makeThumbs(list: [FormName, string][]) {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(176, 176, false); r.toneMapping = THREE.NeutralToneMapping
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, 0.1, 50); s.environment = makeEnv(r); c.position.set(0, 1.55, 6.7); c.lookAt(0, 1.22, 0)
  const l = new THREE.DirectionalLight('#fff3dc', 2.3); l.position.set(-4, 7, 5); s.add(l, new THREE.HemisphereLight('#cfeaff', '#4f9e8a', 0.7))
  for (const [f, col] of list) { const a = new Slime({ color: col }); a.setForm(f); a.rotation.y = 0.22; a.mat.u.uSquash.value = 1; if (f === 'hourglass') { a.sand = 0.45; a.sandOn = 1 } a.update(0.001); s.add(a); r.render(s, c); thumbs[f] = r.domElement.toDataURL(); s.remove(a); a.mat.dispose(); a.face.tex.dispose() }
  r.dispose(); r.forceContextLoss()
}

export const COLORS: [string, string][] = [['#8fd0ff', 'Sky blue'], ['#7fe0c0', 'Mint'], ['#ffd36b', 'Yellow'], ['#ffb39a', 'Peach'], ['#ff9fc0', 'Pink'], ['#9fe070', 'Green']]
const zoom = () => parseFloat(getComputedStyle(root).getPropertyValue('--z')) || 1
export const ui = {
  zoom,
  clear() { root.innerHTML = ''; this.snd() },
  snd() { const b = el('snd', sound.muted ? ICON.off : ICON.on, 'button'); b.className = 'round'; b.setAttribute('aria-label', sound.muted ? 'Turn sound on' : 'Turn sound off'); b.onclick = () => { sound.mute(!sound.muted); this.snd() } },
  title(name: string, color: string, onColor: (c: string) => void): Promise<string> {
    return new Promise((res) => {
      const t = el('title', `${MARK}<h1>Rumi World</h1><p>A small planet where every building teaches one thing good teachers do.</p><div class="row" role="radiogroup" aria-label="Your colour">${COLORS.map(([c, n]) => `<button class="sw" role="radio" aria-label="${n}" aria-checked="${c === color}" style="--c:${c}" data-c="${c}"></button>`).join('')}</div><div class="row"><input id="nm" maxlength="12" autocomplete="off" placeholder="Your name" aria-label="Your name" value="${esc(name)}"><button class="btn" type="button">Land here</button></div><small>No account. Nothing leaves this device.</small>`)
      t.querySelectorAll<HTMLButtonElement>('.sw').forEach((b) => (b.onclick = () => { t.querySelectorAll('.sw').forEach((x) => x.setAttribute('aria-checked', String(x === b))); sound.start(); sound.tap(); onColor(b.dataset.c!) }))
      // no <form>: a sandboxed frame can block submits
      $('nm')!.onkeydown = (e) => { if (e.key === 'Enter') t.querySelector<HTMLElement>('.btn')!.click() }
      t.querySelector<HTMLElement>('.btn')!.onclick = () => { const v = ($('nm') as HTMLInputElement).value.trim(); ($('nm') as HTMLInputElement).blur(); sound.start(); sound.tap(); t.remove(); res(v) }
    })
  },
  world(o: { jump: () => void; shape: (on: boolean) => void; hasShape: boolean; touch: boolean }) {
    const j = el('jump', ICON.up, 'button'); j.className = 'round'; j.setAttribute('aria-label', 'Jump'); j.onpointerdown = (e) => { e.preventDefault(); o.jump() }
    if (o.hasShape) { const s = el('shape', `<img src="${thumbs.hourglass}" alt="">`, 'button'); s.className = 'round'; s.setAttribute('aria-label', 'Hold to become an hourglass'); s.onpointerdown = (e) => { s.setPointerCapture(e.pointerId); o.shape(true) }; s.onpointerup = s.onpointercancel = () => o.shape(false) }
    const c = el('card'); c.className = 'off'
  },
  goal(t: string | null) { if (t) el('goal', `<i></i><span>${esc(t)}</span>`); else gone('goal') },
  keys(t: string | null) { if (t) el('keys', t); else gone('keys') },
  card(p: Place | null, enter: () => void) {
    const c = $('card'); if (!c) return; if (!p) { c.classList.add('off'); return }
    c.innerHTML = `<img src="${thumbs[p.form]}" alt=""><b>${esc(p.name)}</b><span>${esc(p.line)}</span>${p.open ? '<button class="btn">Go in</button>' : '<em>Still being built</em>'}`; c.classList.remove('off')
    const b = c.querySelector('button'); if (b) b.onclick = () => { sound.tap(); enter() }
  },
  stick(x: number | null, y = 0, dx = 0, dy = 0) { if (x === null) { gone('stick'); return } const z = zoom(); x /= z; y /= z; dx /= z; dy /= z; const s = $('stick') ?? el('stick', '<i></i>'); s.style.left = x + 'px'; s.style.top = y + 'px'; (s.firstElementChild as HTMLElement).style.transform = `translate(${dx}px,${dy}px)` },
  toast(t: string, sec = 3.2) { const e = el('toast', esc(t)); e.className = ''; clearTimeout(+e.dataset.t!); e.dataset.t = String(setTimeout(() => e.classList.add('off'), sec * 1000)) },
  iris(shut: boolean) { $('iris')!.classList.toggle('shut', shut); return new Promise((r) => setTimeout(r, 640)) },
  // classroom
  leave(f: () => void) { const b = el('leave', ICON.out, 'button'); b.className = 'round'; b.setAttribute('aria-label', 'Leave the class'); b.onclick = f },
  dots(now: number, lit: boolean[]) { el('dots', `<span>${now < 0 ? 'Practice' : 'Lanterns'}</span>` + [0, 1, 2, 3].map((i) => `<i class="${lit[i] ? 'on' : i === now ? 'now' : ''}"></i>`).join('')) },
  ask(t: string | null) { const a = $('ask') ?? el('ask'); if (t) { a.textContent = t; a.classList.remove('off') } else a.classList.add('off') },
  prompt(t: string | null) { if (t) el('prompt', esc(t)); else gone('prompt') },
  coach(t: string | null, more = false) { const c = $('coach') ?? el('coach'); c.setAttribute('role', 'status'); if (t === null) { c.className = 'off'; return } c.innerHTML = `<img src="${thumbs.hourglass}" alt=""><span>${esc(t)}</span>${more ? '<span class="more">Next</span>' : ''}`; c.className = '' },
  say(name: string | null, text = '') { if (name === null) { gone('say'); return } const s = $('say') ?? el('say'); s.innerHTML = `<small>${esc(name)}</small>${esc(text) || '&nbsp;'}` },
  sayAt(x: number, y: number) { const s = $('say'); if (!s) return; const z = zoom(); x /= z; y /= z; const w = s.offsetWidth / 2, cx = Math.min(innerWidth / z - w - 10, Math.max(w + 10, x)); s.style.left = cx + 'px'; s.style.top = Math.max(s.offsetHeight + 8, y) + 'px'; s.style.setProperty('--tail', Math.max(18, Math.min(w * 2 - 18, w + x - cx)) + 'px') },
  hold(t: string | null) { if (t) el('hold', esc(t)); else gone('hold') },
  choose(list: Move[]): Promise<Move> {
    return new Promise((res) => {
      const m = el('moves', list.map((k, i) => `<button data-k="${k}" style="animation-delay:${i * 0.06}s"><img src="${thumbs[MOVES[k].form]}" alt="">${MOVES[k].label}</button>`).join('')); m.className = list.length > 3 ? 'five' : ''
      const done = (k: Move) => { removeEventListener('keydown', key); m.remove(); buzz(10); res(k) }, key = (e: KeyboardEvent) => { if (!m.isConnected) { removeEventListener('keydown', key); return } const k = list[+e.key - 1]; if (k) done(k) }
      addEventListener('keydown', key); m.querySelectorAll('button').forEach((b) => (b.onclick = () => done(b.dataset.k as Move)))
    })
  },
  results(r: { rows: { label: string; n: number; wait: number; lit: boolean }[]; voices: number; lanterns: number; isNew: boolean; has: boolean }): Promise<'again' | 'out'> {
    return new Promise((res) => {
      const a = r.rows[0], best = r.rows.reduce((x, y) => (y.n > x.n ? y : x)), head = r.lanterns === 4 ? 'The whole school is lit.' : r.lanterns ? `${r.lanterns} of 4 lanterns lit.` : 'The class is still sleepy.'
      const d = el('res', `<div role="dialog" aria-label="How the class went"><div class="got"><img src="${thumbs.hourglass}" alt=""><div><h2>${head}</h2><p>${r.isNew ? 'You can now become an hourglass anywhere on the planet.' : r.has ? `You heard ${r.voices} different voices.` : 'Light two lanterns and you can keep the hourglass shape.'}</p></div></div><p>Pupils thinking, out of 12, and how long you waited:</p><div class="bars">${r.rows.map((x, i) => `<div><b>${x.n}</b><i class="${x.lit ? 'lit' : ''}" style="--n:${x.n};animation-delay:${0.25 + i * 0.12}s"></i>${x.wait < 1.3 && !i ? '~1' : x.wait.toFixed(1)} s</div>`).join('')}</div><p>${best.n > a.n ? `Calling on Zip straight away left ${a.n} pupil thinking. Waiting ${best.wait.toFixed(1)} seconds brought ${best.n}.` : 'Hold the silence longer next time.'}</p><div class="try"><b>Try it tomorrow</b>Ask one question. Count three slow breaths in your head. Then say a name.</div><div class="acts"><button class="btn" data-a="out">Back outside</button><button class="btn quiet" data-a="again">New questions</button></div></div>`)
      d.querySelectorAll<HTMLButtonElement>('[data-a]').forEach((b) => (b.onclick = () => { sound.tap(); d.remove(); res(b.dataset.a as 'again' | 'out') })); d.querySelector('button')!.focus({ preventScroll: true })
    })
  },
}
