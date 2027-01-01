// The map: the whole planet pressed flat, with the landing spot in the middle. Tap a place to travel there.
import * as THREE from 'three'
import { sound } from './audio.ts'
import { biome, dirOf, height, roadDist } from './ground.ts'
import { T, isUr, setLang } from './i18n.ts'
import { GATE_COLORS } from './lands.ts'
import { MARKS, PLACES } from './places.ts'
import { el, esc, gone, thumbs } from './ui.ts'

/** th 0..180 to 0..1: the busy middle gets more room */
const out = (th: number) => (th / 180) ** 0.74, back = (r: number) => 180 * r ** (1 / 0.74)
export const flat = (n: THREE.Vector3): [number, number] => { const th = (Math.acos(THREE.MathUtils.clamp(n.y, -1, 1)) * 180) / Math.PI, az = Math.atan2(n.x, -n.z), r = out(th); return [0.5 + 0.5 * r * Math.sin(az), 0.5 - 0.5 * r * Math.cos(az)] }
const LOOK: [string, string][] = [['sea', '#2b8fd6'], ['lake', '#2b8fd6'], ['snow', '#f2f9ff'], ['desert', '#ffd98a'], ['jungle', '#1f9a5c'], ['swamp', '#4fa088'], ['lava', '#a05a78'], ['forest', '#45b56a']]
let base: HTMLCanvasElement | null = null
function paper() {
  if (base) return base; const N = 220, c = (base = document.createElement('canvas')), g = c.getContext('2d')!, im = g.createImageData(N, N), col = new THREE.Color(), b = new THREE.Color(), cs = LOOK.map(([k, v]) => [k, new THREE.Color(v)] as const); c.width = c.height = N
  const hs = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N * 2 - 1, v = (y + 0.5) / N * 2 - 1, r = Math.hypot(u, v); if (r > 1) continue; const n = dirOf(back(r), (Math.atan2(u, -v) * 180) / Math.PI), bio = biome(n), h = (hs[y * N + x] = height(n)), i = (y * N + x) * 4
    col.set('#7fd67a'); for (const [k, v] of cs) { const w = bio[k as keyof typeof bio]; if (w) col.lerp(v, w) } if (h < -0.15) col.set(h < -1.2 ? '#2b8fd6' : '#57b4ec'); else if (roadDist(n) < 0.95) col.lerp(b.set('#fff2c9'), 0.8); const sh = h < -0.15 || !x ? 1 : THREE.MathUtils.clamp(1 + (h - hs[y * N + x - 1]) * 0.24, 0.74, 1.22); col.convertLinearToSRGB(); im.data.set([col.r * 255 * sh, col.g * 255 * sh, col.b * 255 * sh, 255], i)
  } g.putImageData(im, 0, 0); return c
}
export interface MapInfo { me: THREE.Vector3; head: THREE.Vector3; goal: THREE.Vector3 | null; found: string[]; lit: Record<string, number>; rides: { id: string; n: THREE.Vector3 }[]; mates: THREE.Vector3[]; season: string; night: number; hats: { id: string; img: string; on: boolean }[] }
/** opens over the world; `info` is read many times a second while it is open */
export function openMap(info: () => MapInfo, go: (id: string) => void, wear: (id: string) => void, done: () => void) {
  const i0 = info(), all = [...PLACES.map((p) => ({ ...p, gate: false })), ...MARKS.map((m) => ({ ...m, line: m.gate ? 'A travel ring stands here.' : 'A way down into the ground.', color: GATE_COLORS[m.id] ?? '#b98aff', form: null }))]
  const m = el('map', `<div role="dialog" aria-label="${esc(T('Map'))}"><header><h2>${esc(T('Map'))}</h2><span></span><button class="btn alt lang" lang="${isUr ? 'en' : 'ur'}">${isUr ? 'English' : 'اردو'}</button><button class="round shut" aria-label="${esc(T('Close'))}"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header><div class="disc"><canvas></canvas>${all.map((p) => { const [x, y] = flat(dirOf(p.th, p.az)), known = p.form || i0.found.includes(p.id); return `<button data-id="${p.id}" class="${p.form ? 'house' : 'gate'} ${known ? '' : 'new'}" style="left:${x * 100}%;top:${y * 100}%;--c:${p.color}" aria-label="${esc(T(known ? p.name : 'Not found yet'))}">${p.form ? `<img src="${thumbs[p.form]}" alt="">` : known ? '' : '?'}</button>` }).join('')}</div><p class="pick"></p>${i0.hats.length ? `<div class="hats">${i0.hats.map((h) => `<button data-hat="${h.id}" aria-pressed="${h.on}" aria-label="${esc(T('Wear this hat'))}"><img src="${h.img}" alt=""></button>`).join('')}</div>` : ''}</div>`)
  const cv = m.querySelector('canvas')!, g = cv.getContext('2d')!, pick = m.querySelector<HTMLElement>('.pick')!, head = m.querySelector('header span')!; cv.width = cv.height = 660; let raf = 0
  const close = () => { cancelAnimationFrame(raf); removeEventListener('keydown', key, true); gone('map'); done() }, key = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key.toLowerCase() === 'm') { e.stopPropagation(); close() } }; addEventListener('keydown', key, true)
  const say = (html: string) => { pick.innerHTML = html }; say(`<span>${esc(T('Tap a place to go there.'))}</span>`)
  m.querySelectorAll<HTMLButtonElement>('[data-id]').forEach((b) => (b.onclick = () => { const p = all.find((x) => x.id === b.dataset.id)!; sound.tap(); m.querySelectorAll('.disc .sel').forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); if (b.classList.contains('new')) { say(`<span>${esc(T('Not found yet. Walk, swim or fly there first.'))}</span>`); return } say(`<span><b>${esc(T(p.name))}</b>${esc(T(p.line))}</span><button class="btn">${esc(T('Go there'))}</button>`); pick.querySelector('button')!.onclick = () => { close(); go(p.id) } }))
  m.querySelectorAll<HTMLButtonElement>('[data-hat]').forEach((b) => (b.onclick = () => { sound.tap(); const on = b.getAttribute('aria-pressed') !== 'true'; m.querySelectorAll('[data-hat]').forEach((x) => x.setAttribute('aria-pressed', 'false')); b.setAttribute('aria-pressed', String(on)); wear(on ? b.dataset.hat! : '') }))
  m.querySelector<HTMLElement>('.shut')!.onclick = close; m.querySelector<HTMLElement>('.lang')!.onclick = () => setLang(isUr ? 'en' : 'ur'); m.onclick = (e) => { if (e.target === m) close() }
  const draw = () => {
    raf = requestAnimationFrame(draw); const i = info(), S = 660; g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 4, 0, 7); g.clip(); g.imageSmoothingQuality = 'high'; g.drawImage(paper(), 0, 0, S, S); g.fillStyle = `rgba(0,20,60,${0.34 * i.night})`; g.fillRect(0, 0, S, S); g.restore(); g.lineWidth = 7; g.strokeStyle = '#fff'; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 4, 0, 7); g.stroke()
    const dot = (n: THREE.Vector3, r: number, c: string) => { const [x, y] = flat(n); g.beginPath(); g.arc(x * S, y * S, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = 3; g.strokeStyle = '#001f3f'; g.stroke() }, pulse = 1 + 0.2 * Math.sin(performance.now() / 220)
    for (const r of i.rides) { const [x, y] = flat(r.n); g.fillStyle = '#001f3f'; g.beginPath(); g.arc(x * S, y * S, 19, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 3.4; g.lineJoin = g.lineCap = 'round'; g.save(); g.translate(x * S, y * S); g.stroke(new Path2D(r.id === 'ship' ? 'M-11 4H11L7 10H-7ZM0 4V-11L9 1H0' : r.id === 'plane' ? 'M0-11V11M-11 2L0-4 11 2M-5 10H5' : 'M-12-3Q-6-11 0-2 6-11 12-3 6-3 0 8-6-3-12-3')); g.restore() }
    i.mates.forEach((n) => dot(n, 9, '#8fd0ff')); if (i.goal) dot(i.goal, 11 * pulse, '#ffc64a')
    const [x, y] = flat(i.me), [fx, fy] = flat(i.me.clone().addScaledVector(i.head, 0.04).normalize()), a = Math.atan2(fy - y, fx - x); g.save(); g.translate(x * S, y * S); g.rotate(a); g.beginPath(); g.moveTo(24, 0); g.lineTo(-13, -15); g.lineTo(-6, 0); g.lineTo(-13, 15); g.closePath(); g.fillStyle = '#ff4f6d'; g.fill(); g.lineWidth = 5; g.strokeStyle = '#fff'; g.stroke(); g.restore()
    const w = T(i.season) + ' · ' + T(i.night > 0.6 ? 'Night' : 'Day'); if (head.textContent !== w) head.textContent = w
  }; draw()
}
