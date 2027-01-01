// Shape of an Idea: every problem, every model, every move. No rendering: a model is a list of simple items.
// Model space: x from -3 to 3, y from 0 (bottom) to 3 (top).
export type Kind = 'line' | 'blocks' | 'array' | 'bar' | 'balance' | 'grid'
export interface Item { id: string; k: 'box' | 'ball' | 'text'; x: number; y: number; w?: number; h?: number; c?: string; t?: string; r?: number }
export interface Step { good: string; times?: number; trap?: { label: string; why: string } }
export interface Plan { fits: boolean; steps: Step[]; end: string; view: (n: number, trap: boolean) => Item[] }
export interface Problem { q: string; ask: string; hint: string; answer: string; models: [Kind, Plan][] }

export const NAMES: Record<Kind, string> = { line: 'Number line', blocks: 'Blocks of ten', array: 'Dots in rows', bar: 'Fraction bar', balance: 'Balance', grid: 'Hundred square' }
const WHITE = '#ffffff', GOLD = '#ffc64a', BLUE = '#4aa8ff', PINK = '#ff7fb0', MINT = '#52e0b0', RED = '#ff6b5e', DIM = '#5f7fd0'

const box = (id: string, x: number, y: number, w: number, h: number, c: string, r = 0): Item => ({ id, k: 'box', x, y, w, h, c, r })
const ball = (id: string, x: number, y: number, w: number, c: string): Item => ({ id, k: 'ball', x, y, w, h: w, c })
const text = (id: string, x: number, y: number, t: string, h = 0.42, c = WHITE): Item => ({ id, k: 'text', x, y, h, t, c })
const range = (n: number) => Array.from({ length: Math.max(0, n) }, (_, i) => i)

// ---- number line
interface Jump { a: number; b: number; c?: string; say?: string }
function line(lo: number, hi: number, tick: number, named: number[], jumps: Jump[], marks: { at: number; t: string; c?: string; high?: boolean }[] = []) {
  const X = (v: number) => -2.75 + (5.5 * (v - lo)) / (hi - lo), out: Item[] = [box('axis', 0, 0.8, 5.9, 0.09, WHITE)]
  for (let i = 0; i <= Math.round((hi - lo) / tick); i++) { const v = +(lo + i * tick).toFixed(4); out.push(box(`t${i}`, X(v), 0.8, 0.045, named.includes(v) ? 0.34 : 0.2, WHITE)); if (named.includes(v)) out.push(text(`n${v}`, X(v), 0.38, String(v).replace('-', '−'), 0.38)) }
  jumps.forEach((j, i) => {
    const a = X(j.a), b = X(j.b), top = Math.min(1.25, 0.4 + Math.abs(b - a) * 0.5) + (i % 2) * 0.16
    range(11).forEach((k) => { const u = k / 10; out.push(ball(`j${i}-${k}`, a + (b - a) * u, 0.9 + Math.sin(u * Math.PI) * top, k === 10 ? 0.2 : 0.085, j.c ?? GOLD)) })
    if (j.say) out.push(text(`js${i}`, (a + b) / 2, 1.14 + top, j.say, 0.34, j.c ?? GOLD))
  })
  marks.forEach((m, i) => out.push(box(`m${i}`, X(m.at), 0.98, 0.07, 0.4, m.c ?? GOLD), ball(`mb${i}`, X(m.at), 1.24, 0.22, m.c ?? GOLD), text(`mt${i}`, X(m.at), m.high ? 2.15 : 1.65, m.t, 0.42, m.c ?? GOLD)))
  return out
}

// ---- blocks of ten: rods stand on the left, loose ones on the right
function blocks(tens: number, ones: number, total = '', opened = false) {
  const out: Item[] = [], s = 0.27
  range(tens).forEach((i) => range(10).forEach((k) => out.push(box(`r${i}-${k}`, -2.75 + i * 0.52, 0.22 + k * s, s - 0.02, s - 0.025, BLUE))))
  range(ones).forEach((i) => { const o = opened && i >= 2; out.push(box(o ? `r4-${i - 2}` : `o${i}`, 0.3 + (i % 5) * 0.47, 0.25 + Math.floor(i / 5) * 0.45, s + 0.08, s + 0.08, o ? GOLD : MINT)) })
  if (total) out.push(text('sum', 1.25, 2.1, total, 0.7, GOLD))
  return out
}

// ---- dots in rows
function dots(rows: number[], size: number, o: { split?: number; crossed?: number; color?: (r: number, c: number) => string; top?: number } = {}) {
  const wide = Math.max(1, ...rows), d = Math.min(size, 5.9 / (wide + 0.5)), out: Item[] = []; let n = 0
  rows.forEach((len, r) => range(len).forEach((c) => { const gap = o.split === undefined ? 0 : c < o.split ? -0.2 : 0.2, x = (c - (wide - 1) / 2) * d + gap, y = (o.top ?? 2.35) - r * d; out.push(ball(`d${r}-${c}`, x, y, d * 0.82, o.color?.(r, c) ?? (n < (o.crossed ?? 0) ? DIM : GOLD))); if (n < (o.crossed ?? 0)) out.push(box(`x${n}`, x, y, d * 0.95, 0.055, RED, 0.75)); n++ }))
  return out
}

// ---- fraction bars
function bar(id: string, y: number, parts: number, shaded: number, len = 4.6, label = '') {
  const left = -2.75, w = len / parts, out: Item[] = range(parts).map((i) => box(`${id}-${i}`, left + w * (i + 0.5), y, w - 0.07, 0.72, i < shaded ? GOLD : '#7f93c8'))
  if (label) out.push(text(`${id}l`, Math.min(2.55, left + len + 0.5), y, label, 0.46, shaded ? GOLD : WHITE))
  return out
}

// ---- balance: weights are little cubes on two pans; the heavier side goes down
function balance(L: number, R: number, o: { bag?: string; left?: string; right?: string; tilt?: number } = {}) {
  const t = o.tilt ?? 0, a = t * 0.17, out: Item[] = [box('post', 0, 0.55, 0.2, 1.1, '#cfd9ff'), box('foot', 0, 0.08, 1.4, 0.16, '#cfd9ff'), box('beam', 0, 1.1, 4.1, 0.13, WHITE, -a), ball('pin', 0, 1.1, 0.3, GOLD)]
  for (const [side, n] of [[-1, L], [1, R]] as const) {
    const x = side * 1.75, y = 1.1 - side * a * 1.75 + 0.22, id = side < 0 ? 'L' : 'R', bag = side < 0 && o.bag ? 1 : 0, many = n > 16, per = many ? 9 : 4, step = many ? 0.22 : 0.31, s = step - 0.04 // every weight is drawn: a child may count them
    out.push(box(`pan${id}`, x, y, 2.2, 0.1, GOLD), box(`rod${id}`, x, y - 0.14, 0.09, 0.22, GOLD))
    range(n).forEach((i) => out.push(box(`${id}${i}`, x + (i % per) * step - (bag ? 1.0 : ((per - 1) * step) / 2), y + 0.2 + Math.floor(i / per) * step, s, s, side < 0 ? MINT : BLUE)))
    if (bag) out.push(box('bag', x + 0.62, y + 0.45, 0.76, 0.76, PINK), text('bagt', x + 0.62, y + 0.45, o.bag!, 0.5))
    const say = side < 0 ? o.left : o.right; if (say) out.push(text(`say${id}`, x, 2.75, say, 0.46))
  }
  return out
}

// ---- hundred square
function grid(id: string, cx: number, n: number, label: string, c: string) {
  const s = 0.235, out: Item[] = []
  range(100).forEach((i) => out.push(box(`${id}${i}`, cx + (Math.floor(i / 10) - 4.5) * s, 0.2 + (i % 10) * s, s - 0.03, s - 0.03, i < n ? c : '#cdd9f7')))
  out.push(text(`${id}t`, cx, 2.7, label, 0.42, n ? c : WHITE))
  return out
}

// ---------------------------------------------------------------- the problems
const blocksTake: Plan = {
  fits: true, end: 'The blocks show where the extra ones came from: one ten became 10 ones.',
  steps: [{ good: 'Open a ten', trap: { label: 'Do 8 − 2 instead', why: 'That is a different sum. The top number has only 2 ones, so a ten must open.' } }, { good: 'Take 2 ones', times: 4 }, { good: 'Take a ten', times: 3 }],
  view: (n, trap) => trap ? blocks(2, 6, '26 ?') : blocks(Math.max(1, (n ? 4 : 5) - Math.max(0, n - 5)), n ? 12 - 2 * Math.min(4, n - 1) : 2, n >= 8 ? '14' : '', n >= 1),
}
const lineTake: Plan = {
  fits: true, end: 'The line shows how big each jump is, and that every jump goes back.',
  steps: [{ good: 'Jump back 10', times: 3, trap: { label: 'Jump back 3', why: 'The 3 in 38 means 3 tens. A jump of 3 is far too small.' } }, { good: 'Jump back 8', trap: { label: 'Jump on 8', why: 'You are taking away 38, so every jump goes back. Jumping on adds.' } }],
  view: (n, trap) => {
    const j: Jump[] = range(Math.min(n, 3)).map((i) => ({ a: 52 - i * 10, b: 42 - i * 10, say: '−10' }))
    if (n > 3) j.push({ a: 22, b: 14, say: '−8' })
    if (trap) j.push(n < 3 ? { a: 52 - n * 10, b: 49 - n * 10, c: RED, say: '−3' } : { a: 22, b: 30, c: RED, say: '+8' })
    return line(0, 60, 2, [0, 10, 20, 30, 40, 50, 60], j, [{ at: n > 3 ? 14 : 52, t: n > 3 ? '14' : '52' }])
  },
}
const arrayTake: Plan = {
  fits: false, end: 'It can work, but you cross out 38 dots one by one. Children lose count, and no tens can be seen.',
  steps: [{ good: 'Put out 52 dots' }, { good: 'Cross out one dot', times: 5 }],
  view: (n) => n ? [...dots([13, 13, 13, 13], 0.44, { crossed: n - 1 }), text('c', 0, 0.45, `${n - 1} / 38`, 0.5)] : [],
}
const arrayTimes: Plan = {
  fits: true, end: 'The rows show 6 groups of 4. Turn it and you see 4 groups of 6: the same 24.',
  steps: [{ good: 'Add a row of 4', times: 6, trap: { label: 'Add a row of 6', why: 'Now the rows are not equal, so nobody can see 6 groups of 4.' } }],
  view: (n, trap) => [...dots([...range(n).map(() => 4), ...(trap ? [6] : [])], 0.48, { top: 2.75, color: (r) => (trap && r === n ? RED : r % 2 ? '#ffe08a' : GOLD) }), ...(n ? [text('c', 2.2, 1.6, `${n * 4}`, 0.6, GOLD)] : [])],
}
const lineTimes: Plan = {
  fits: true, end: 'The line shows 6 equal jumps of 4. Dots in rows would show it too.',
  steps: [{ good: 'Jump on 4', times: 6, trap: { label: 'Jump 6, then 4', why: 'That is 6 + 4. Times means equal jumps: 6 jumps of 4.' } }],
  view: (n, trap) => line(0, 28, 1, [0, 4, 8, 12, 16, 20, 24, 28], [...range(n).map((i) => ({ a: i * 4, b: i * 4 + 4 })), ...(trap && n <= 3 ? [{ a: n * 4, b: n * 4 + 6, c: RED, say: '+6' }, { a: n * 4 + 6, b: n * 4 + 10, c: RED, say: '+4' }] : trap ? [{ a: n * 4, b: Math.min(28, n * 4 + 6), c: RED, say: '+6' }] : [])], n === 6 ? [{ at: 24, t: '24' }] : []),
}
const balanceTimes: Plan = {
  fits: false, end: 'A balance can check a guess, but it does not show how 24 is made.',
  steps: [{ good: 'Put 6 × 4 on one side' }, { good: 'Try 20 on the other' }],
  view: (n) => balance(n ? 24 : 0, n > 1 ? 20 : 0, { left: n ? '6 × 4' : '', right: n > 1 ? '20' : '', tilt: n ? -1 : 0 }),
}
const barCompare: Plan = {
  fits: true, end: 'Same whole, so you can see it: 3/4 reaches further than 2/3.',
  steps: [{ good: 'Two bars, same length', trap: { label: 'More parts, longer bar', why: 'Bars of different lengths are different wholes. Then you cannot compare.' } }, { good: 'Shade 3 of 4 parts' }, { good: 'Shade 2 of 3 parts' }],
  view: (n, trap) => trap ? [...bar('a', 2.1, 4, 0, 4.9), ...bar('b', 1.0, 3, 0, 3.2)] : n ? [...bar('a', 2.1, 4, n > 1 ? 3 : 0, 4.6, '3/4'), ...bar('b', 1.0, 3, n > 2 ? 2 : 0, 4.6, '2/3')] : [],
}
const lineCompare: Plan = {
  fits: true, end: 'Both sit between 0 and 1, and 3/4 is nearer to 1. Two fraction bars show it too.',
  steps: [{ good: 'Mark 3 of 4 steps', trap: { label: 'Put 3/4 after 3', why: '3/4 is less than one whole. It lives between 0 and 1.' } }, { good: 'Mark 2 of 3 steps' }],
  view: (n, trap) => trap ? line(0, 4, 1, [0, 1, 2, 3, 4], [], [{ at: 3.75, t: '3/4 ?', c: RED }]) : line(0, 1, 1 / 12, [0, 1], [], [...(n ? [{ at: 0.75, t: '3/4' }] : []), ...(n > 1 ? [{ at: 2 / 3, t: '2/3', c: MINT, high: true }] : [])]),
}
const blocksCompare: Plan = {
  fits: false, end: '3 blocks and 2 blocks show only the top numbers. The part of one whole is lost.',
  steps: [{ good: 'Take 3 blocks for 3/4' }, { good: 'Take 2 blocks for 2/3' }],
  view: (n) => [...(n ? range(3).map((i) => box(`a${i}`, -2.2 + i * 0.52, 1.4, 0.46, 0.46, BLUE)) : []), ...(n ? [text('at', -1.68, 2.2, '3/4')] : []), ...(n > 1 ? [...range(2).map((i) => box(`b${i}`, 1 + i * 0.52, 1.4, 0.46, 0.46, MINT)), text('bt', 1.26, 2.2, '2/3')] : [])],
}
const balanceMissing: Plan = {
  fits: true, end: 'Both sides stayed equal, so the bag alone must weigh what is left: 5.',
  steps: [{ good: 'Take 3 from both sides', trap: { label: 'Take 3 from one side', why: 'Now the sides are not equal. Do the same to both sides.' } }, { good: 'Take 4 from both sides', trap: { label: 'Take 4 from one side', why: 'Now the sides are not equal. Do the same to both sides.' } }],
  view: (n, trap) => { const a = [7, 4, 0][n], b = [12, 9, 5][n]; return balance(trap ? Math.max(0, a - (n ? 4 : 3)) : a, b, { bag: n === 2 && !trap ? '5' : '?', tilt: trap ? 1 : 0, left: n === 2 && !trap ? '' : `${trap ? Math.max(0, a - (n ? 4 : 3)) : a} + ?`, right: String(b) }) },
}
const lineMissing: Plan = {
  fits: true, end: 'The missing number is how far it is from 7 to 12. A balance shows it too.',
  steps: [{ good: 'Jump from 7 to 10', trap: { label: 'Jump 12 from 7', why: 'Then you land on 19. 12 is where you must land, not how far you jump.' } }, { good: 'Jump from 10 to 12' }, { good: 'Count the jumps', trap: { label: 'The answer is 12', why: '12 is where you landed. The missing number is how far you jumped.' } }],
  view: (n, trap) => line(0, 20, 1, [0, 7, 10, 12, 20], [...(n ? [{ a: 7, b: 10, say: '3' }] : []), ...(n > 1 ? [{ a: 10, b: 12, say: '2' }] : []), ...(trap && !n ? [{ a: 7, b: 19, c: RED, say: '12' }] : [])], n > 2 ? [{ at: 12, t: '3 + 2 = 5', high: true }] : trap && n === 2 ? [{ at: 12, t: '12 ?', c: RED, high: true }] : []),
}
const arrayMissing: Plan = {
  fits: false, end: 'Equal rows of 7 give 7, then 14. They jump past 12. Rows are for equal groups.',
  steps: [{ good: 'Make a row of 7' }, { good: 'Make another row of 7' }],
  view: (n) => n ? [...dots(range(n).map(() => 7), 0.42), text('c', 0, 0.8, n > 1 ? '14' : '7', 0.55)] : [],
}
const arraySplit: Plan = {
  fits: true, end: 'One rectangle holds both parts: 3 × 10 and 3 × 4, so 30 + 12 = 42.',
  steps: [{ good: 'Add a row of 14', times: 3 }, { good: 'Split 14 into 10 and 4', trap: { label: 'Split 14 into 1 and 4', why: 'The 1 in 14 means 1 ten. With 1 and 4 most of the dots are gone.' } }, { good: 'Add the two parts' }],
  view: (n, trap) => trap ? [...dots([5, 5, 5], 0.38, { split: 1 }), text('c', 0, 0.6, '3 + 12 = 15 ?', 0.5, RED)] : [...dots(range(Math.min(n, 3)).map(() => 14), 0.38, n > 3 ? { split: 10, color: (_r, c) => (c < 10 ? BLUE : MINT) } : {}), ...(n > 3 ? [text('a', -1.0, 1.0, '30', 0.5, '#9fd2ff'), text('b', 1.9, 1.0, '12', 0.5, MINT)] : []), ...(n > 4 ? [text('c', 0, 0.4, '30 + 12 = 42', 0.55, GOLD)] : [])],
}
const blocksGroups: Plan = {
  fits: true, end: 'You can see 3 tens and 12 ones: 42. Dots split into 10 and 4 show the same idea.',
  steps: [{ good: 'Make a group of 14', times: 3, trap: { label: 'Take only 5 small cubes', why: 'The 1 in 14 means 1 ten, not 1 one. Each group needs a ten.' } }, { good: 'Put tens with tens' }],
  view: (n, trap) => {
    const out: Item[] = [], g = Math.min(n, 3), joined = n > 3, s = 0.21
    range(g).forEach((i) => { const y = 2.35 - i * 0.85; range(10).forEach((k) => out.push(box(`r${i}-${k}`, joined ? -2.7 + i * 0.4 : -2.4 + k * s, joined ? 0.25 + k * s : y, s - 0.02, s - 0.02, BLUE))); range(4).forEach((k) => out.push(box(`o${i}-${k}`, joined ? 0.4 + k * 0.36 : 0.4 + k * 0.3, joined ? 0.3 + i * 0.36 : y, s, s, MINT))) })
    if (trap) range(5).forEach((k) => out.push(box(`x${k}`, -0.6 + k * 0.32, 2.35 - g * 0.85, s, s, RED)))
    if (joined) out.push(text('c', 1.0, 2.0, '30 + 12 = 42', 0.5, GOLD))
    return out
  },
}
const balanceThree: Plan = {
  fits: false, end: 'The balance only says heavier or lighter. It does not show how 3 × 14 is made.',
  steps: [{ good: 'Put three 14s on one side' }, { good: 'Guess 40 on the other' }],
  view: (n) => balance(n ? 42 : 0, n > 1 ? 40 : 0, { left: n ? '3 × 14' : '', right: n > 1 ? '40' : '', tilt: n ? -1 : 0 }),
}
const barSame: Plan = {
  fits: true, end: 'Same bar, same gold length, new name: 1/2 is the same as 4/8.',
  steps: [{ good: 'Shade 1 of 2 halves' }, { good: 'Cut each half into 4', trap: { label: 'Add 6 to both numbers', why: '7/8 is nearly the whole bar. Adding the same number changes the size.' } }],
  view: (n, trap) => trap ? [...bar('a', 2.1, 2, 1, 4.6, '1/2'), ...bar('b', 1.0, 8, 7, 4.6, '7/8')] : n ? [...bar('a', 2.1, 2, 1, 4.6, '1/2'), ...(n > 1 ? bar('b', 1.0, 8, 4, 4.6, '4/8') : [])] : bar('a', 2.1, 2, 0, 4.6),
}
const lineSame: Plan = {
  fits: true, end: '1/2 and 4/8 are the same point on the line. A fraction bar shows it too.',
  steps: [{ good: 'Mark the half' }, { good: 'Cut each half into 4', trap: { label: 'Cut only one half into 4', why: 'Then the pieces are not equal, so they are not eighths.' } }],
  view: (n, trap) => trap ? [...line(0, 1, 0.5, [0, 1], [], [{ at: 0.5, t: '1/2' }]), ...[1, 2, 3].map((i) => box(`u${i}`, -2.75 + i * 0.6875, 0.8, 0.06, 0.3, RED))] : line(0, 1, n > 1 ? 0.125 : 0.5, [0, 1], [], [...(n ? [{ at: 0.5, t: n > 1 ? '1/2 = 4/8' : '1/2' }] : [])]),
}
const balanceSame: Plan = {
  fits: false, end: 'Loose weights are whole things. They do not show one whole cut into parts.',
  steps: [{ good: 'Put 1 on one side' }, { good: 'Put 8 on the other' }],
  view: (n) => balance(n ? 1 : 0, n > 1 ? 8 : 0, { left: n ? '1' : '', right: n > 1 ? '8' : '', tilt: n > 1 ? 1 : n ? -1 : 0 }),
}
const lineMinus: Plan = {
  fits: true, end: 'One line holds below zero and above it: from −2, five steps right is 3.',
  steps: [{ good: 'Start at −2', trap: { label: 'Start at 2', why: 'The minus sign matters. −2 is 2 steps below zero, on the other side.' } }, { good: 'Jump 1 to the right', times: 5, trap: { label: 'Jump 1 to the left', why: 'Adding moves up the line, to the right. Left gets smaller.' } }],
  view: (n, trap) => line(-5, 5, 1, [-4, -2, 0, 2, 4], [...range(n - 1).map((i) => ({ a: -2 + i, b: -1 + i })), ...(trap && n ? [{ a: -3 + n, b: -4 + n, c: RED }] : [])], trap && !n ? [{ at: 2, t: '2 ?', c: RED }] : n === 6 ? [{ at: 3, t: '3' }] : n ? [{ at: -2, t: '−2' }] : []),
}
const arrayMinus: Plan = {
  fits: false, end: 'You cannot put out less than no dots. Rows of dots have no place for below zero.',
  steps: [{ good: 'Put out 5 dots' }, { good: 'Now put out −2 dots' }],
  view: (n) => [...(n ? dots([5], 0.45, { top: 1.9 }) : []), ...(n > 1 ? [text('c', 0, 0.9, '−2 ?', 0.7, RED)] : [])],
}
const blocksMinus: Plan = {
  fits: false, end: 'Blocks count things you have. 2 and 5 make 7, and the minus sign is lost.',
  steps: [{ good: 'Take 2 blocks for −2' }, { good: 'Add 5 blocks' }],
  view: (n) => [...(n ? blocks(0, n > 1 ? 7 : 2) : []), ...(n > 1 ? [text('c', 1.2, 1.4, '7 ?', 0.6, RED)] : [])],
}
const gridDecimal: Plan = {
  fits: true, end: 'Same big square: 60 small squares cover more than 45.',
  steps: [{ good: '0.6 fills 60 squares', trap: { label: '0.6 fills 6 squares', why: '0.6 is six tenths. One tenth is a whole line of 10, not one square.' } }, { good: '0.45 fills 45 squares' }],
  view: (n, trap) => [...grid('a', -1.5, trap ? 6 : n ? 60 : 0, trap ? '0.6 ?' : '0.6', trap ? RED : GOLD), ...grid('b', 1.5, n > 1 ? 45 : 0, '0.45', MINT)],
}
const lineDecimal: Plan = {
  fits: true, end: 'On one line, 0.6 is further from zero than 0.45. A hundred square shows it too.',
  steps: [{ good: '0.6 on the sixth mark' }, { good: '0.45 between 0.4 and 0.5', trap: { label: '0.45 after 0.6', why: '45 looks bigger than 6, but it is 45 hundredths. 0.6 is 60 hundredths.' } }],
  view: (n, trap) => line(0, 1, 0.1, [0, 0.2, 0.4, 0.6, 0.8, 1], [], [...(n ? [{ at: 0.6, t: '0.6' }] : []), ...(trap ? [{ at: 0.85, t: '0.45 ?', c: RED, high: true }] : n > 1 ? [{ at: 0.45, t: '0.45', c: MINT, high: true }] : [])]),
}
const balanceDecimal: Plan = {
  fits: false, end: 'You put 6 and 45 on it, so 45 went down. A balance cannot know that 6 means tenths.',
  steps: [{ good: 'Put 6 on one side' }, { good: 'Put 45 on the other' }],
  view: (n) => balance(n ? 6 : 0, n > 1 ? 45 : 0, { left: n ? '6' : '', right: n > 1 ? '45' : '', tilt: n > 1 ? 1 : n ? -1 : 0 }),
}

const NEED = { take: 'Think: there are only 2 ones, but you must take 8.', times: 'Think: which one lets a child see equal groups?', compare: 'Think: to compare parts, what must stay the same?', split: 'Think: 14 is a big group. Which one lets you split it?', same: 'Think: the amount stays, only its name changes.', minus: 'Think: which one can go below zero?' }
export const SETS: Problem[][] = [
  [
    { q: '52 − 38', ask: '52 − 38', hint: NEED.take, answer: '14', models: [['array', arrayTake], ['blocks', blocksTake], ['line', lineTake]] },
    { q: '6 × 4', ask: '6 × 4', hint: NEED.times, answer: '24', models: [['array', arrayTimes], ['balance', balanceTimes], ['line', lineTimes]] },
    { q: '3/4 , 2/3', ask: 'Which is bigger: 3/4 or 2/3?', hint: NEED.compare, answer: '3/4 > 2/3', models: [['blocks', blocksCompare], ['bar', barCompare], ['line', lineCompare]] },
    { q: '7 + ? = 12', ask: '7 + ? = 12', hint: '', answer: '7 + 5 = 12', models: [['balance', balanceMissing], ['array', arrayMissing], ['line', lineMissing]] },
  ],
  [
    { q: '3 × 14', ask: '3 × 14', hint: NEED.split, answer: '42', models: [['balance', balanceThree], ['array', arraySplit], ['blocks', blocksGroups]] },
    { q: '1/2 = ?/8', ask: '1/2 = ?/8', hint: NEED.same, answer: '1/2 = 4/8', models: [['bar', barSame], ['balance', balanceSame], ['line', lineSame]] },
    { q: '−2 + 5', ask: '−2 + 5', hint: NEED.minus, answer: '3', models: [['array', arrayMinus], ['blocks', blocksMinus], ['line', lineMinus]] },
    { q: '0.6 , 0.45', ask: 'Which is bigger: 0.6 or 0.45?', hint: '', answer: '0.6 > 0.45', models: [['line', lineDecimal], ['balance', balanceDecimal], ['grid', gridDecimal]] },
  ],
]

export const taps = (p: Plan) => p.steps.reduce((a, s) => a + (s.times ?? 1), 0)
/** which step the n-th tap belongs to, and how far into it */
export function stepAt(p: Plan, n: number): { step: Step; i: number; k: number } { let i = 0; while (n >= (p.steps[i].times ?? 1)) { n -= p.steps[i].times ?? 1; i++ } return { step: p.steps[i], i, k: n } }
/** a round is lit when the first model chosen fits and no mistaken move was made with it */
export const won = (firstFits: boolean, mistakes: number) => firstFits && mistakes === 0

export const S = {
  first: 'The path has a gap. Rumi can turn into a model. Pick the model that SHOWS the problem.',
  use: 'Now use it. Tap the move you would show the class.',
  last: 'Last gap. No clues now.',
  pick: 'Which model shows it best?',
  other: 'Try another model.',
  stuck: 'Stuck!',
  solved: 'The answer makes a bridge: {a}',
  cases: 'Gaps',
  win4: 'Four gaps crossed with the right shape.', winN: '{n} of 4 gaps crossed cleanly.', win0: 'The gaps were tricky today.',
  newShape: 'You can now become a cube. Jump as a cube and the ground shakes.', had: 'A good model shows why.', need: 'Light two lanterns and you can keep the cube shape.',
  line: 'The right model shows why, not only the answer. Often more than one model is right.',
  tryIt: 'Take one sum from your next lesson. Show it in two models and ask: where is the same number in both?',
  again: 'New gaps',
  rowOk: 'Shown with: {m}.', rowSlip: 'A mistaken move with: {m}.', rowStuck: 'Started with a model that got stuck: {m}.',
}
export function strings(): string[] {
  const out = new Set<string>([...Object.values(S), ...Object.values(NAMES)])
  for (const set of SETS) for (const p of set) { out.add(p.ask); if (p.hint) out.add(p.hint); for (const [, m] of p.models) { out.add(m.end); for (const s of m.steps) { out.add(s.good); if (s.trap) { out.add(s.trap.label); out.add(s.trap.why) } } } }
  return [...out]
}
