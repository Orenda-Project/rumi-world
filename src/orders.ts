// Exactly What You Said: a sentence becomes steps, done to the letter. No rendering here.
import { T, isUr } from './i18n.ts'
export type Colour = 'red' | 'yellow' | 'blue'
export type Spot = 'basket' | 'corner' | 'gone' | 'head' | 'shelf' | 'mat0' | 'mat1' | 'mat2' | 'scatter'
/** actor `by` takes block `b` (or itself, when b is -1) to `to`. Acts with the same `step` happen together. */
export interface Act { step: number; by: number; b: number; to: Spot; fling?: boolean }
export interface Word { t: string; note?: string } // a note says why this word goes wrong; no note means it is clear
/** `key` is the colour the goal is about */
export interface Order { goal: string; key?: Colour; mats: number; actors: number; blocks: Colour[]; slots: Word[][]; say: (w: string[]) => string; run: (pick: number[]) => Act[]; done: (a: Act[]) => boolean; hints: boolean; clap?: (pick: number[]) => 'after' | 'before' | 'never' }

const seq = (bs: number[], to: Spot | ((i: number) => Spot), more: Partial<Act> = {}): Act[] => bs.map((b, i) => ({ step: i, by: 0, b, to: typeof to === 'string' ? to : to(i), ...more }))
/** colours change their ending in Urdu */
const many = (c: Colour) => (isUr ? { red: 'لال', yellow: 'پیلے', blue: 'نیلے' }[c] : c), one = (c: Colour) => (isUr ? { red: 'لال', yellow: 'پیلا', blue: 'نیلا' }[c] : c)
const at = (a: Act[], s: Spot) => a.filter((x) => x.to === s && !x.fling).map((x) => x.b)
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i])

export function orders(set: number): Order[] {
  const C = ([['red', 'yellow', 'blue'], ['blue', 'red', 'yellow'], ['yellow', 'blue', 'red']] as Colour[][])[set % 3], [A, B, D] = C, all = (bs: Colour[], c: Colour) => bs.map((x, i) => (x === c ? i : -1)).filter((i) => i >= 0)
  const b1: Colour[] = [A, B, A, D, B, A], b2: Colour[] = [A, D, B, A, B], b3: Colour[] = [B, A, B, A, B], b4: Colour[] = [A, B, D, A, B, D]
  return [
    { hints: true, goal: T('All the {c} blocks in the basket. Nothing else.', { c: many(A) }), mats: 0, actors: 1, blocks: b1, say: (w) => T('Put {0} {1}.', { ...w }),
      slots: [[{ t: 'the blocks', note: 'You said “the blocks”. Echo took every single one.' }, { t: T('the {c} blocks', { c: many(A) }) }, { t: T('some {c} blocks', { c: many(A) }), note: '“Some” is not “all”. Echo took two and stopped.' }], [{ t: 'away', note: '“Away” is not a place. You knew where you meant. Echo did not.' }, { t: 'over there', note: '“Over there” could be anywhere. Echo chose anywhere.' }, { t: 'in the basket' }]],
      run: ([w, p]) => seq(w === 0 ? b1.map((_, i) => i) : w === 1 ? all(b1, A) : all(b1, A).slice(0, 2), (['gone', 'corner', 'basket'] as Spot[])[p], { fling: p === 0 }), done: (a) => same(at(a, 'basket'), all(b1, A)) && a.length === 3 },
    { hints: true, goal: T('A tower of three on the mat, with {c} at the bottom.', { c: one(D) }), key: D, mats: 1, actors: 1, blocks: b2, say: (w) => T('Stack {0} {1}, {2}.', { ...w }),
      slots: [[{ t: 'some blocks', note: '“Some” was two this time. Next time, who knows.' }, { t: 'three blocks' }, { t: 'the blocks', note: '“The blocks” means all of them. That is a tall tower.' }], [{ t: 'nicely', note: '“Nicely” is a feeling, not a place. Echo’s head felt nice.' }, { t: 'on the mat' }, { t: 'up high', note: 'Up high? The shelf is up high.' }], [{ t: T('{c} first', { c: one(D) }) }, { t: T('with {c}', { c: many(D) }), note: T('“With {c}” doesn’t say where the {c} one goes.', { c: many(D) }) }, { t: 'carefully', note: 'Echo was very careful. Nobody said which one goes first.' }]],
      run: ([n, p, o]) => { const d = b2.indexOf(D), rest = b2.map((_, i) => i).filter((i) => i !== d), k = n === 0 ? 2 : n === 1 ? 3 : 5, order = o === 0 ? [d, ...rest] : o === 1 ? [rest[0], d, ...rest.slice(1)] : [...rest, d]; return seq(order.slice(0, k), (['head', 'mat0', 'shelf'] as Spot[])[p]) },
      done: (a) => { const t = at(a, 'mat0'); return t.length === 3 && a.length === 3 && b2[t[0]] === D } },
    { hints: true, goal: T('One {c} block on each of the three mats.', { c: one(B) }), key: B, mats: 3, actors: 1, blocks: b3, say: (w) => T('Put {0} {1}, {2}.', { ...w }),
      slots: [[{ t: T('one {c} block', { c: one(B) }) }, { t: T('the {c} blocks', { c: many(B) }), note: T('The first mat got all the {c} blocks. There were none left to share.', { c: many(B) }) }, { t: T('a few {c} ones', { c: many(B) }), note: '“A few” was two. One mat got both.' }], [{ t: 'on the mat', note: '“The mat”? There are three. Echo used the nearest.' }, { t: 'on each mat' }, { t: 'on a mat', note: '“A mat” is one mat. Echo did one and stopped.' }], [{ t: 'and so on', note: '“And so on” never says when to stop. So Echo didn’t.' }, { t: 'then stop' }, { t: 'quickly', note: 'You asked for quick. Echo threw them.' }]],
      run: ([w, p, e]) => { const y = all(b3, B), r = all(b3, A); let a: Act[]; if (w === 0) a = p === 1 ? seq(y, (i) => `mat${i}` as Spot) : seq(y.slice(0, 1), p ? 'mat1' : 'mat0'); else a = seq(y.slice(0, w === 1 ? 3 : 2), p === 2 ? 'mat1' : 'mat0'); if (e === 0) a = [...a, ...r.map((b, i) => ({ step: a.length + i, by: 0, b, to: `mat${i}` as Spot }))]; if (e === 2) a = a.map((x) => ({ ...x, to: 'scatter', fling: true })); return a },
      done: (a) => a.length === 3 && (['mat0', 'mat1', 'mat2'] as Spot[]).every((m) => { const t = at(a, m); return t.length === 1 && b3[t[0]] === B }) },
    { hints: false, goal: 'After the clap, all six bring their own block to the basket, one at a time.', mats: 0, actors: 6, blocks: b4, say: (w) => T('{0}, {1}, bring {2} to the basket {3}.', { ...w }),
      slots: [[{ t: 'You', note: '“You” can be one pupil or all six. Each one thought you meant somebody else.' }, { t: 'Everyone' }, { t: 'Somebody', note: '“Somebody” is one person. The other five sat down.' }], [{ t: 'when I clap' }, { t: 'in a bit', note: '“In a bit” never came.' }, { t: 'now', note: '“Now” means now. They left before the clap.' }], [{ t: 'it', note: '“It”? They brought the only thing they were sure of: themselves.' }, { t: 'the blocks', note: '“The blocks” belong to nobody, so they took each other’s.' }, { t: 'your block' }], [{ t: 'together', note: 'Six pupils, one basket, one moment. Crash.' }, { t: 'one by one' }, { t: 'fast', note: 'The fastest way to a basket is to throw.' }]],
      run: ([who, when, what, how]) => { if (who === 0 || when === 1) return []; const by = who === 1 ? [0, 1, 2, 3, 4, 5] : [3]; return by.map((i, k) => ({ step: how === 1 ? k : 0, by: i, b: what === 0 ? -1 : what === 1 ? (i + 1) % 6 : i, to: how === 0 && by.length > 1 ? 'scatter' : 'basket', fling: how === 2 })) },
      clap: ([, when]) => (['after', 'never', 'before'] as const)[when], done: (a) => a.length === 6 && a.every((x, i) => x.by === x.b && x.step === i && x.to === 'basket' && !x.fling) },
  ]
}
export const TRIES = 2 // a lantern needs the right sentence within this many goes
