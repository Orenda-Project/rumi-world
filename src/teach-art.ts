// The pictures on the cards, drawn as small SVGs from the card's own description.
const INK = '#0b2c4d'
const HUE: Record<string, string> = { red: '#ff5f55', blue: '#3f8cff', green: '#35b86a', yellow: '#ffc21f' }
const svg = (body: string) => `<svg viewBox="0 0 60 50" aria-hidden="true">${body}</svg>`
const poly = (pts: string, fill: string, extra = '') => `<polygon points="${pts}" fill="${fill}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" ${extra}/>`
const around = (k: number, turn = 0) => `transform="translate(30 25) rotate(${turn}) scale(${k}) translate(-30 -25)"`

function shape(kind: string, colour: string, size: string, turn: string) {
  const c = HUE[colour], k = size === 'big' ? 1 : size === 'mid' ? 0.82 : 0.62, a = turn === 'down' ? 180 : turn === 'side' ? 90 : turn === 'tilt' ? 45 : 0
  if (kind === 'tri') return `<g ${around(k, a)}>${poly('30,6 52,44 8,44', c)}</g>`
  if (kind === 'triuneven') return `<g ${around(k, a)}>${poly('30,3 43,45 17,45', c)}</g>`
  if (kind === 'triopen') return `<g ${around(k, a)}><polyline points="24,16 8,44 52,44 36,16" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>`
  if (kind === 'square') return `<g ${around(k * (a === 45 ? 0.93 : 1), a)}>${poly('13,8 47,8 47,42 13,42', c)}</g>`
  if (kind === 'slant') return `<g ${around(k)}>${poly('20,10 55,10 40,41 5,41', c)}</g>`
  if (kind === 'rect') return `<g ${around(k)}>${poly('4,13 56,13 56,37 4,37', c)}</g>`
  return `<g ${around(k)}><circle cx="30" cy="25" r="19" fill="${c}" stroke="${INK}" stroke-width="2.4"/></g>`
}
let uid = 0
function pie(form: string, cut: string, parts: string, equal: string, side: string) {
  const outline = (extra: string) => (form === 'circle' ? `<circle cx="30" cy="25" r="21" ${extra}/>` : form === 'square' ? `<rect x="10" y="5" width="40" height="40" ${extra}/>` : form === 'rect' ? `<rect x="4" y="10" width="52" height="30" ${extra}/>` : `<polygon points="30,4 54,45 6,45" ${extra}/>`)
  const id = 'teach-clip' + uid++, x = equal === 'y' ? 30 : 21, b = side === 'b'
  let fill = '', lines = ''
  if (parts === '1') fill = '<rect width="60" height="50"/>'
  else if (parts === '4') { fill = '<rect width="30" height="25"/>'; lines = 'M30 0V50M0 25H60' }
  else if (cut === 'tb') { fill = `<rect y="${b ? 25 : 0}" width="60" height="25"/>`; lines = 'M0 25H60' }
  else if (cut === 'diag') { fill = '<polygon points="10,5 50,45 10,45"/>'; lines = 'M10 5L50 45' }
  else { fill = `<rect x="${b ? x : 0}" width="${b ? 60 - x : x}" height="50"/>`; lines = `M${x} 0V50` }
  return `<clipPath id="${id}">${outline('')}</clipPath>${outline('fill="#fff"')}<g clip-path="url(#${id})" fill="#7b5cff">${fill}<path d="${lines}" stroke="${INK}" stroke-width="2.4" fill="none"/></g>${outline(`fill="none" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"`)}`
}

const line = (d: string, w = 2.2, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const oval = (x: number, y: number, rx: number, ry: number, fill: string) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${INK}" stroke-width="1.5"/>`
const eyes = (x: number, y: number) => `<circle cx="${x - 2.4}" cy="${y}" r="1.3" fill="#fff"/><circle cx="${x + 2.4}" cy="${y}" r="1.3" fill="#fff"/>`
/** every leg is drawn apart from the others, so they can be counted */
function legs(n: number, rx: number, reach: number, y0: number, y1: number) {
  let d = ''; const each = n / 2
  for (let i = 0; i < each; i++) { const t = each === 1 ? 0.5 : i / (each - 1), y = y0 + (y1 - y0) * t, out = (t - 0.5) * (each > 6 ? 5 : 13); for (const s of [-1, 1]) d += `M${30 + s * rx * 0.6} ${y}L${30 + s * (rx + reach * 0.55)} ${y + out * 0.3 - 2}L${30 + s * (rx + reach)} ${y + out}` }
  return line(d, each > 6 ? 1.3 : 2)
}
const wing = (x: number, y: number, rx: number, ry: number, turn: number, fill = '#d7f1ff') => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${turn} ${x} ${y})" fill="${fill}" stroke="${INK}" stroke-width="1.3" opacity=".95"/>`
const head = (y: number, r: number, fill: string) => oval(30, y, r, r, fill) + eyes(30, y - 1) + line(`M${30 - r * 0.6} ${y - r * 0.7}l-4 -5M${30 + r * 0.6} ${y - r * 0.7}l4 -5`, 1.4)
function bug(kind: string): string {
  switch (kind) {
    case 'bee': return legs(6, 10, 11, 23, 37) + wing(18, 20, 10, 6, 25) + wing(42, 20, 10, 6, -25) + oval(30, 31, 10, 13, '#ffc21f') + line('M21 28H39M21 35H39', 4) + head(15, 7, INK)
    case 'butterfly': return legs(6, 4, 13, 22, 36) + wing(16, 18, 13, 11, 25, '#ff8fc4') + wing(44, 18, 13, 11, -25, '#ff8fc4') + wing(18, 35, 9, 8, -20, '#ffd04f') + wing(42, 35, 9, 8, 20, '#ffd04f') + oval(30, 28, 4, 14, INK) + head(13, 6, INK)
    case 'ladybird': return legs(6, 13, 9, 22, 38) + oval(30, 30, 14, 15, '#ff5147') + line('M30 16V45', 1.6) + [[23, 25], [37, 25], [22, 36], [38, 36]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${INK}"/>`).join('') + head(13, 7, INK)
    case 'ant': return legs(6, 5, 17, 20, 32) + oval(30, 39, 7, 9, '#3a2f5c') + oval(30, 25, 4.5, 6, '#3a2f5c') + head(13, 7, '#3a2f5c')
    case 'mosquito': return legs(6, 3, 21, 20, 32) + wing(17, 23, 12, 4, 30) + wing(43, 23, 12, 4, -30) + oval(30, 32, 3.5, 13, '#52607a') + head(14, 5.5, '#52607a') + line('M30 9V1', 1.4)
    case 'flea': return legs(6, 9, 13, 24, 39) + oval(30, 31, 10, 12, '#6b4a8c') + line('M23 29q7 4 14 0M23 35q7 4 14 0', 1.2) + head(16, 7, '#6b4a8c')
    case 'louse': return legs(6, 8, 13, 22, 34) + oval(30, 32, 9, 14, '#d6dbe4') + line('M23 31h14M23 37h14', 1.2) + head(15, 6, '#aeb6c6')
    case 'grasshopper': return legs(6, 7, 18, 21, 36) + oval(30, 30, 7, 17, '#4dbb55') + line('M30 18V46', 1.2) + head(13, 7, '#2f8f45')
    case 'dragonfly': return legs(6, 3, 10, 17, 25) + wing(15, 18, 14, 4, 12) + wing(45, 18, 14, 4, -12) + wing(16, 27, 13, 4, -8) + wing(44, 27, 13, 4, 8) + oval(30, 33, 3.5, 15, '#1fb3b8') + head(13, 6.5, '#12888f')
    case 'beetle': return legs(6, 12, 10, 22, 39) + oval(30, 31, 12, 15, '#2f6fd0') + line('M30 18V45M22 24q3 -3 5 -3', 1.4) + head(13, 7, '#1d4690')
    case 'spider': return legs(8, 8, 18, 21, 36) + oval(30, 34, 9, 10, '#4a4f72') + head(20, 8, '#4a4f72')
    case 'scorpion': return legs(8, 7, 15, 22, 36) + line('M30 38q0 10 10 8t6 -12', 4, '#c2567f') + oval(30, 28, 7, 11, '#d96a96') + line('M25 18l-8 -6M35 18l8 -6', 3) + oval(15, 10, 5, 4, '#d96a96') + oval(45, 10, 5, 4, '#d96a96') + oval(30, 17, 5, 5, '#d96a96') + eyes(30, 16)
    case 'centipede': return legs(30, 6, 12, 10, 46) + [10, 16, 22, 28, 34, 40, 46].map((y) => oval(30, y, 6, 4, '#e8743a')).join('') + eyes(30, 9)
    case 'bird': return line('M25 36v10l-5 2M25 46l4 2M36 36v10l-5 2M36 46l4 2', 2.4, '#e8892a') + oval(31, 28, 15, 11, '#4aa8ff') + oval(36, 29, 8, 6, '#2f7fd6') + oval(20, 17, 9, 9, '#4aa8ff') + '<circle cx="18" cy="15" r="1.7" fill="#0b2c4d"/>' + line('M12 17l-7 3 8 2', 2, '#e8892a')
    default: return line('M26 36v8l-3 3M34 36v8l3 3', 2.2) + `<path d="M26 22Q14 6 2 16q9 1 8 10q6-4 9 4q3-6 9-2zM34 22Q46 6 58 16q-9 1-8 10q-6-4-9 4q-3-6-9-2z" fill="#6d5aa8" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>` + oval(30, 28, 7, 10, '#554589') + `<path d="M24 17l-1-9 6 5zM36 17l1-9-6 5z" fill="#554589" stroke="${INK}" stroke-width="1.4"/>` + oval(30, 18, 7, 6.5, '#554589') + eyes(30, 18)
  }
}
export function art(pic: string) {
  const [kind, a, b, c, d, e] = pic.split('|')
  if (kind === 'num') return `<strong>${a}</strong>`
  if (kind === 'emoji') return `<em aria-hidden="true">${a}</em>`
  if (kind === 'words') return ''
  if (kind === 'pie') return svg(pie(a, b, c, d, e))
  if (kind === 'bug') return svg(bug(a))
  return svg(shape(kind, a, b, c))
}
