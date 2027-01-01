// The pupil's page, drawn on a canvas. draw() also says where each tappable part ended up, so buttons can sit on it.
import type { Work } from './better-rules.ts'
import { T, isUr } from './i18n.ts'

export const BW = 768, BH = 560
export interface Page { neat: boolean; fill: number; by: 'pupil' | 'teacher'; mark: boolean; notes: boolean; good: string; gap: string }
export const page = (): Page => ({ neat: false, fill: 0, by: 'pupil', mark: false, notes: false, good: '', gap: '' })
export type Rects = Record<string, number[]> // x, y, w, h
const INK = '#23439a', RED = '#d6336c', FONT = "'Baloo Bhaijaan 2 Variable', system-ui, sans-serif", MARK: Record<string, number> = { plant: 6, sum: 8, map: 7, reason: 5 }

export function draw(g: CanvasRenderingContext2D, w: Work, s: Page): Rects {
  const R: Rects = {}, t = (k: string) => T(w.text[k]), who = () => (s.by === 'teacher' ? RED : INK)
  const font = (size: number) => (g.font = `700 ${size}px ${FONT}`)
  const write = (str: string, x: number, y: number, size: number, color = INK, o: { align?: CanvasTextAlign; tilt?: number; ltr?: boolean; max?: number } = {}) => {
    font(size); while (o.max && g.measureText(str).width > o.max && size > 22) font((size -= 2))
    g.save(); g.translate(x, y); g.rotate(s.neat ? 0 : (o.tilt ?? 0)); g.direction = isUr && !o.ltr ? 'rtl' : 'ltr'; g.textAlign = o.align ?? 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(str, 0, 0); g.restore(); return g.measureText(str).width
  }
  /** show only the first part of what is being written, from the side the language starts on */
  const reveal = (x: number, y: number, wd: number, h: number, f: () => void, ltr = false) => { if (s.fill <= 0) return; g.save(); g.beginPath(); const p = wd * Math.min(1, s.fill); g.rect(isUr && !ltr ? x + wd - p : x, y, p, h); g.clip(); f(); g.restore() }
  const line = (pts: number[][], color: string, width = 7, dash: number[] = []) => { g.strokeStyle = color; g.lineWidth = width; g.lineCap = g.lineJoin = 'round'; g.setLineDash(dash); g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.stroke(); g.setLineDash([]) }
  const oval = (x: number, y: number, rx: number, ry: number, color: string, fill = false, a = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, 7); if (fill) { g.fillStyle = color; g.fill() } else { g.strokeStyle = color; g.lineWidth = 6; g.stroke() } }
  const box = (x: number, y: number, wd: number, h: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, wd, h, r); g.fill() }
  /** words in reading order along one line; returns the space each one took */
  const row = (items: { id: string; str: string; color?: string; min?: number; tilt?: number }[], y: number, size: number, gap = 22) => {
    font(size); const width = () => items.reduce((a, i) => a + Math.max(i.min ?? 0, g.measureText(i.str).width) + gap, -gap); while (width() > 660 && size > 26) font((size -= 2))
    let x = isUr ? 718 : 50
    return items.map((i, n) => { font(size); const wd = Math.max(i.min ?? 0, g.measureText(i.str).width), left = isUr ? x - wd : x; if (i.str) write(i.str, left + wd / 2, y + (s.neat ? 0 : Math.sin(n * 5 + y) * 5), size, i.color ?? INK, { tilt: i.tilt ?? Math.sin(n * 7.3 + y) * 0.035 }); R[i.id] = [left - 8, y - 55, wd + 16, 110]; x += (isUr ? -1 : 1) * (wd + gap); return { left, wd, size } })
  }

  g.setTransform(1, 0, 0, 1, 0, 0); box(0, 0, BW, BH, 0, '#fffdf6'); box(0, 0, BW, 108, 0, '#c9f1ea')
  for (let y = 172; y < BH; y += 62) line([[26, y], [742, y]], '#e3edf8', 3)
  // the goal, on one or two lines
  { const words = T(w.goal).split(' '), lines = ['']; font(38); for (const word of words) { const l = lines[lines.length - 1], next = l ? `${l} ${word}` : word; if (g.measureText(next).width > 710 && l) lines.push(word); else lines[lines.length - 1] = next } const two = lines.length > 1 // smaller, so the second line stays inside the goal band
    lines.forEach((l, i) => write(l, 384, two ? 34 + i * 40 : 56, two ? 34 : 38, '#0b4f4a', { tilt: 0, max: 730 })) }

  if (w.kind === 'sentence') {
    const [, , end] = row([{ id: 'first', str: t('first') }, { id: 'rest', str: t('rest') }, { id: 'end', str: '', min: 96 }], 215, 62)
    R.end = [end.left - 10, 160, end.wd + 20, 110]
    reveal(end.left, 160, end.wd, 110, () => write(t('stop'), isUr ? end.left + end.wd - 20 : end.left + 26, isUr ? 218 : 206, isUr ? 76 : 130, who(), { tilt: 0 }))
    // a goat, drawn but not coloured
    oval(372, 400, 105, 62, INK); oval(508, 342, 46, 40, INK, false, 0.3); for (const x of [312, 350, 400, 438]) line([[x, 448], [x - 4, 522]], INK, 6); line([[462, 368], [480, 358]], INK); line([[496, 306], [482, 270], [462, 262]], INK); line([[522, 304], [530, 266], [552, 256]], INK); oval(522, 336, 6, 6, INK, true); line([[540, 374], [536, 408], [522, 376]], INK, 5); line([[268, 378], [240, 352]], INK); line([[200, 524], [600, 524]], '#3fae72', 6)
    R.art = [230, 290, 340, 240]
  }
  if (w.kind === 'plant') {
    g.fillStyle = '#ffe1b8'; g.fillRect(70, 428, 440, 120); line([[60, 428], [520, 428]], '#e07a3a', 8)
    for (const r of [[[280, 430], [262, 470], [225, 492]], [[280, 430], [292, 482], [276, 532]], [[280, 430], [312, 462], [362, 488]], [[262, 470], [268, 506]], [[312, 462], [320, 512]]]) line(r, '#a2559a', 6)
    line([[280, 428], [278, 340], [286, 230]], '#2f9d58', 12); oval(232, 330, 58, 24, '#4cc277', true, 0.45); oval(332, 300, 58, 24, '#4cc277', true, -0.5)
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; oval(286 + Math.cos(a) * 42, 188 + Math.sin(a) * 42, 27, 19, INK, false, a) } oval(286, 188, 22, 22, INK)
    const names: [string, number, number, number][] = [['flower', 190, 352, 188], ['leaf', 286, 392, 296], ['stem', 370, 290, 372], ['root', 490, 340, 486]]
    names.forEach(([k, y, x, py], i) => { const f = s.fill * 4 - i; if (f <= 0) return; g.save(); g.globalAlpha = Math.min(1, f); line([[x, py], [560, y]], who(), 4); write(t(k), 640, y, 46, who(), { tilt: 0, max: 150 }); g.restore() })
    R.flower = [216, 118, 140, 140]; R.leaves = [166, 264, 230, 150]; R.roots = [196, 438, 190, 106]; R.labels = [536, 144, 206, 380]
  }
  if (w.kind === 'sum') {
    write(t('sum'), 236, 200, 76, INK, { ltr: true, tilt: 0.02 }); write(t('answer'), 450, 198, 76, INK, { ltr: true, tilt: -0.08 })
    if (!s.neat) { write('32', 650, 196, 58, INK, { ltr: true, tilt: 0.1 }); line([[606, 188], [694, 206], [610, 208], [690, 184], [612, 196]], INK, 5) }
    g.strokeStyle = '#a9bfe0'; g.lineWidth = 4; g.setLineDash([14, 12]); g.strokeRect(120, 282, 528, 250); g.setLineDash([])
    ;['one', 'two', 'three'].forEach((k, i) => { const f = s.fill * 3 - i; if (f <= 0) return; g.save(); g.beginPath(); g.rect(130, 296 + i * 78, 510 * Math.min(1, f), 78); g.clip(); write(t(k), 384, 335 + i * 78, 58, who(), { ltr: true, tilt: 0 }); g.restore() })
    R.sum = [80, 148, 310, 110]; R.answer = [400, 148, 110, 110]; R.steps = [120, 282, 528, 250]; R.smudge = [590, 146, 124, 104]
  }
  if (w.kind === 'story') {
    row([{ id: 'open', str: t('open') }, { id: 'mid', str: t('mid'), min: 70 }], 196, 60)
    const size = 56; font(size); const old = Math.max(160, g.measureText(t('place')).width)
    if (s.fill <= 0) { write(t('place'), isUr ? 718 : 50, 320, size, INK, { align: isUr ? 'right' : 'left', tilt: 0.02 }); R.place = [(isUr ? 718 - old : 50) - 10, 265, old + 20, 110] } else { reveal(40, 270, 688, 100, () => write(t('after'), isUr ? 718 : 50, 320, size, who(), { align: isUr ? 'right' : 'left', max: 668, tilt: 0 })); R.place = [40, 265, 688, 110] }
    write(t('tail'), isUr ? 718 : 50, 440, size, INK, { align: isUr ? 'right' : 'left', tilt: -0.02 })
    const bx = isUr ? 110 : 640; if (!s.neat) { for (const [dx, dy, r] of [[0, 0, 34], [28, 16, 17], [-26, 20, 13], [16, -30, 10], [-34, -12, 7]]) oval(bx + dx, 452 + dy, r, r * 0.86, '#3a2f86', true) } R.smudge = [bx - 58, 400, 116, 108]
  }
  if (w.kind === 'line') {
    const x0 = 90, u = 62; line([[x0, 196], [x0 + 7 * u, 196]], INK, 10); line([[x0, 180], [x0, 214]], INK, 6); line([[x0 + 7 * u, 180], [x0 + 7 * u, 214]], INK, 6)
    box(x0 - 30, 222, 10 * u + 60, 112, 14, '#ffd75e'); for (let i = 0; i <= 50; i++) line([[x0 + (i * u) / 5, 224], [x0 + (i * u) / 5, i % 5 ? 244 : 262]], '#7a4f9e', i % 5 ? 2 : 4); for (let i = 0; i <= 10; i++) write(String(i), x0 + i * u, 297, 34, '#3a2266', { ltr: true, tilt: 0 })
    const [lab, , unit] = row([{ id: 'label', str: t('label'), tilt: -0.17 }, { id: 'num', str: t('num'), min: 106 }, { id: 'unit', str: '', min: 130 }], 435, 64, 40); void lab
    line([[unit.left + 8, 468], [unit.left + unit.wd - 8, 468]], '#a9bfe0', 4, [12, 10]); reveal(unit.left, 380, unit.wd, 110, () => write(t('unit'), unit.left + unit.wd / 2, 435, 64, who(), { tilt: 0 }))
    R.zero = [40, 150, 130, 180]; R.unit = [unit.left - 10, 380, unit.wd + 20, 110]
  }
  if (w.kind === 'map') {
    const tree = (x: number, y: number, k = 1) => { line([[x, y], [x, y + 26 * k]], '#1d6f6a', 8 * k); g.fillStyle = '#2fae62'; g.beginPath(); g.moveTo(x, y - 40 * k); g.lineTo(x + 28 * k, y + 6 * k); g.lineTo(x - 28 * k, y + 6 * k); g.fill() }
    const school = (x: number, y: number, k = 1, tilt = 0) => { g.save(); g.translate(x, y); g.rotate(s.neat ? 0 : tilt); g.scale(k, k); box(-55, -15, 110, 72, 4, '#ff8f76'); g.fillStyle = '#c8385f'; g.beginPath(); g.moveTo(-68, -15); g.lineTo(0, -66); g.lineTo(68, -15); g.fill(); box(-13, 18, 26, 39, 3, '#fff'); box(-43, 4, 20, 20, 3, '#fff'); box(23, 4, 20, 20, 3, '#fff'); g.restore() }
    const waves = (x: number, y0: number, y1: number, wd: number) => line(Array.from({ length: 21 }, (_, i) => [x + Math.sin(i * 0.8) * 16, y0 + ((y1 - y0) * i) / 20]), '#4db4ff', wd)
    waves(424, 130, 540, 46); line([[40, 372], [500, 372]], '#9d93b8', 30); line([[52, 372], [492, 372]], '#fff', 4, [18, 16]); school(178, 252, 1, 0.22)
    for (const [x, y] of [[100, 475], [190, 492], [282, 470]]) tree(x, y)
    g.strokeStyle = '#33469a'; g.lineWidth = 5; g.strokeRect(524, 268, 218, 268); write(t('key'), 633, 298, 38, '#33469a', { tilt: 0 })
    ;[['tree', 360], ['school', 432], ['river', 500]].forEach(([k, y], i) => { const f = s.fill * 3 - i; if (f <= 0) return; g.save(); g.globalAlpha = Math.min(1, f); const ix = isUr ? 705 : 563; if (k === 'tree') tree(ix, +y, 0.8); else if (k === 'school') school(ix, +y, 0.48); else waves(ix, +y - 26, +y + 22, 16); write(t(k as string), isUr ? 606 : 664, +y, 36, who(), { tilt: 0, max: 132 }); g.restore() })
    R.river = [372, 120, 108, 224]; R.trees = [60, 420, 270, 112]; R.key = [524, 268, 218, 268]; R.school = [104, 178, 152, 140]
  }
  if (w.kind === 'graph') {
    write(t('title'), 450, 146, 42, INK, { tilt: -0.07 }); const y0 = 420, u = 36, x0 = 225
    line([[x0, 182], [x0, y0], [720, y0]], INK, 6); for (let i = 0; i <= 6; i++) { line([[x0 - 9, y0 - i * u], [x0, y0 - i * u]], INK, 4); write(String(i), x0 - 36, y0 - i * u, 32, INK, { ltr: true, tilt: 0 }) }
    ;([['a', 6, '#ffb52e'], ['b', 4, '#4cc277'], ['c', 3, '#ff6f8f']] as [string, number, string][]).forEach(([k, n, c], i) => { const x = 285 + i * 145; box(x, y0 - n * u, 82, n * u - 3, 6, c); write(t(k), x + 41, y0 + 32, 34, INK, { tilt: 0, max: 130 }) })
    if (s.fill <= 0) { line([[70, 200], [70, 410]], '#a9bfe0', 4, [14, 12]); line([[300, 518], [660, 518]], '#a9bfe0', 4, [14, 12]) }
    if (s.fill > 0) { g.save(); g.translate(72, 304); g.rotate(-Math.PI / 2); g.beginPath(); g.rect(-130, -40, 260 * Math.min(1, s.fill * 2), 80); g.clip(); write(t('side'), 0, -6, 40, who(), { tilt: 0, max: 220 }); g.restore() }
    if (s.fill > 0.5) { g.save(); g.globalAlpha = Math.min(1, (s.fill - 0.5) * 2); write(t('bottom'), 480, 504, 40, who(), { tilt: 0 }); g.restore() }
    R.axes = [10, 184, 112, 244]; R.scale = [142, 190, 100, 246]; R.bars = [262, 210, 450, 216]; R.title = [300, 112, 300, 62]
  }
  if (w.kind === 'reason') {
    const at = { align: (isUr ? 'right' : 'left') as CanvasTextAlign }, x = isUr ? 718 : 50
    const q = write(t('q'), x, 158, 48, '#5b4a8a', { ...at, max: 668, tilt: 0 }); const a = write(t('a'), x, 272, 62, INK, { ...at, tilt: 0.02 })
    R.q = [(isUr ? x - q : x) - 10, 110, q + 20, 96]; R.a = [(isUr ? x - a : x) - 10, 222, a + 20, 100]; R.why = [40, 336, 688, 98]
    line([[60, 408], [708, 408]], '#a9bfe0', 4, [12, 10]); reveal(40, 340, 688, 82, () => write(t('why'), x, 384, 50, who(), { ...at, max: 668, tilt: 0 }))
    line([[322, 450], [338, 542], [432, 542], [448, 450]], INK, 6); line([[330, 478], [362, 470], [398, 480], [440, 472]], '#4db4ff', 5); oval(386, 518, 30, 20, INK); R.art = [306, 444, 160, 104]
  }
  // what the teacher's words put on the page
  if (s.mark) { g.save(); const [mx, my] = w.kind === 'map' ? [300, 165] : w.kind === 'sum' ? [630, 480] : w.kind === 'plant' ? [126, 172] : [isUr ? 130 : 640, 150]; g.translate(mx, my); g.rotate(-0.16); oval(0, 0, 112, 54, RED); write(T('{n} out of 10', { n: MARK[w.kind] ?? 7 }), 0, 2, 40, RED, { tilt: 0, max: 196 }); g.restore() }
  if (s.notes) { for (let i = 0; i < 9; i++) { const x = 90 + ((i * 263) % 590), y = 150 + ((i * 157) % 370); if (i % 3 === 0) oval(x, y, 66, 34, RED, false, i) ; else if (i % 3 === 1) { line([[x - 50, y], [x + 30, y - 24]], RED, 6); line([[x + 4, y - 30], [x + 32, y - 25], [x + 14, y - 2]], RED, 6) } else line(Array.from({ length: 9 }, (_, k) => [x - 60 + k * 15, y + (k % 2 ? 9 : -9)]), RED, 6); write(['!', '?', '✗'][i % 3], x + 62, y - 22, 54, RED, { tilt: 0 }) } }
  for (const [id, color, dash] of [[s.good, '#1f9d61', []], [s.gap, '#f59f00', [22, 14]]] as [string, string, number[]][]) { const r = R[id]; if (!r) continue; g.strokeStyle = color; g.lineWidth = 9; g.setLineDash(dash); g.beginPath(); g.roundRect(r[0], r[1], r[2], r[3], 24); g.stroke(); g.setLineDash([]); if (!dash.length) { oval(r[0] + r[2] - 6, r[1] + 6, 24, 24, color, true); line([[r[0] + r[2] - 18, r[1] + 6], [r[0] + r[2] - 8, r[1] + 16], [r[0] + r[2] + 8, r[1] - 5]], '#fff', 7) } }
  return R
}
