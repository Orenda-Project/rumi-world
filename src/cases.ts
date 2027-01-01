// Mistake Detective: every suspect is a real rule that computes an answer, so the clues can never lie. No rendering here.
import { T, isUr } from './i18n.ts'
import { GUL, NIM } from './ur/reading.ts'
export type Effect = 'opens' | 'flat' | 'closes'
export interface Rule { says: string; ans: (...a: string[]) => string; slip?: boolean }
export interface Fix { label: string; rumi: string; pupil?: string; effect: Effect; coach: string }
export interface Case { who: string; ask: string; args: string[]; right: (...a: string[]) => string; show: (...a: string[]) => string; card: (...a: string[]) => string; rules: Rule[]; truth: number; cards: string[][]; fixes: Fix[]; caught: string; hints: boolean }

const int = (s: string) => parseInt(s, 10)
const sub = (a: string, b: string) => String(int(a) - int(b))
const flip = (a: string, b: string) => String(Number([...a].map((d, i) => Math.abs(int(d) - int(b[i]))).join('')))
const frac = (f: string) => { const [n, d] = f.split('/').map(Number); return { n, d, v: n / d } }
const pick = (score: (s: string) => number) => (a: string, b: string) => (score(a) > score(b) ? a : b)
const or = (a: string, b: string) => T('{a} or {b}?', { a, b })
const digits = (s: string) => s.split('.')[1] ?? ''
const PAST: Record<string, string> = { go: 'went', run: 'ran', bring: 'brought', walk: 'walked' }, WORDS: Record<string, string> = { '106': 'one hundred and six', '62': 'sixty-two', '205': 'two hundred and five', '345': 'three hundred and forty-five' }
const ed = (w: string) => w + (w === 'run' ? 'ned' : 'ed')
const heard = (n: string) => (n.length === 3 && n.slice(1) !== '00' ? n[0] + '00' + int(n.slice(1)) : n)
const TRAITS: Record<string, { heavy?: 1; big?: 1; wood?: 1; water?: 1; fins?: 1; yes?: 1 }> = {
  'a big log': { heavy: 1, big: 1, wood: 1 }, 'a feather': {}, 'a beach ball': { big: 1 }, 'a wooden pencil': { wood: 1 }, 'a small iron weight': { heavy: 1, yes: 1 },
  'a whale': { water: 1, fins: 1, big: 1 }, 'a big shark': { water: 1, fins: 1, big: 1, yes: 1 }, 'an elephant': { big: 1 }, 'an octopus': { water: 1 },
}
const sinks = (k: 'heavy' | 'big' | 'wood' | 'yes') => (x: string) => (TRAITS[x][k] ? 'sinks' : 'floats'), fish = (k: 'water' | 'fins' | 'big' | 'yes') => (x: string) => (TRAITS[x][k] ? 'a fish' : 'not a fish')

export const CASES: Case[][] = [
  [
    { hints: true, who: 'Moti', ask: 'What is 40 − 17?', args: ['40', '17'], right: sub, show: (a, b) => `${a} − ${b} =`, card: (a, b) => `${a} − ${b}`, truth: 0, rules: [
      { says: 'Takes the small digit from the big one, every time', ans: flip }, { says: 'Only gets stuck when there is a zero on top', ans: (a, b) => (a.endsWith('0') ? flip(a, b) : sub(a, b)) }, { says: 'Just rushed this one', ans: sub, slip: true } ],
      cards: [['78', '35'], ['60', '24'], ['52', '38']], caught: 'Big take away small is always easier!', fixes: [
        { label: 'Use sticks', rumi: 'Here are 4 bundles of ten. Take 17 away.', pupil: 'I need 7 ones… I have to open a bundle! It’s 23.', effect: 'opens', coach: 'Moti’s rule had no bundles in it. Now it does.' },
        { label: 'Tell them', rumi: 'The answer is 23.', effect: 'closes', coach: 'True. But the rule is still there, waiting for the next sum.' },
        { label: 'More sums', rumi: 'Do ten more just like it.', effect: 'flat', coach: 'Ten more sums, ten more chances to practise the same wrong rule.' } ] },
    { hints: true, who: 'Lulu', ask: 'Which is bigger, 1/3 or 1/5?', args: ['1/3', '1/5'], right: pick((f) => frac(f).v), show: or, card: or, truth: 0, rules: [
      { says: 'Bigger bottom number, bigger fraction', ans: pick((f) => frac(f).d) }, { says: 'Adds top and bottom. Bigger total wins', ans: pick((f) => frac(f).n + frac(f).d) }, { says: 'Always picks the second one', ans: (_a, b) => b } ],
      cards: [['1/4', '1/8'], ['1/6', '1/2'], ['2/9', '7/8']], caught: 'Five is more than three. Obviously!', fixes: [
        { label: 'Share a roti', rumi: 'Share one roti with 3 people. Now with 5.', pupil: 'With five, my piece is tiny! So one third is bigger.', effect: 'opens', coach: 'Lulu saw the bottom number do its job: it cuts.' },
        { label: 'Give the rule', rumi: 'Bigger bottom number, smaller piece. Learn it.', effect: 'flat', coach: 'A new rule on top of the old one. Lulu still can’t see why.' },
        { label: 'Tell them', rumi: 'No, one third.', effect: 'closes', coach: 'Lulu knows this answer now. Only this one.' } ] },
    { hints: true, who: 'Bobo', ask: 'Which is bigger, 0.35 or 0.8?', args: ['0.35', '0.8'], right: pick(Number), show: or, card: or, truth: 2, rules: [
      { says: 'Reads it as a whole number: 35 beats 8', ans: pick((s) => int(digits(s))) }, { says: 'Always picks the first one', ans: (a) => a }, { says: 'More digits means bigger', ans: pick((s) => digits(s).length) } ],
      cards: [['0.72', '0.5'], ['0.6', '0.45'], ['0.12', '0.007']], caught: 'Long numbers are big numbers!', fixes: [
        { label: 'Number line', rumi: 'Mark both of them between 0 and 1.', pupil: '0.8 is nearly at the end… 0.35 isn’t even half way!', effect: 'opens', coach: 'On a line, the number of digits does not matter. The place does.' },
        { label: 'Tell them', rumi: 'It’s 0.8.', effect: 'closes', coach: 'Right, and next time a longer number will win again.' },
        { label: 'Say “careful”', rumi: 'Careful! Look again.', effect: 'flat', coach: 'Bobo was careful. The rule was wrong, not the effort.' } ] },
    { hints: false, who: 'Tara', ask: 'Does a big log sink or float?', args: ['a big log'], right: sinks('yes'), show: (x) => `${T(x)}:`, card: (x) => x, truth: 0, rules: [
      { says: 'Heavy things sink', ans: sinks('heavy') }, { says: 'Big things sink', ans: sinks('big') }, { says: 'Wooden things sink', ans: sinks('wood') } ],
      cards: [['a feather'], ['a beach ball'], ['a wooden pencil'], ['a small iron weight']], caught: 'Heavy goes down. Everybody knows that!', fixes: [
        { label: 'Try it', rumi: 'Drop in a tiny coin. Now a big log.', pupil: 'The coin sank and the log didn’t! So it isn’t about heavy.', effect: 'opens', coach: 'One light thing that sinks, one heavy thing that floats. The rule broke by itself.' },
        { label: 'Tell them', rumi: 'Logs float.', effect: 'closes', coach: 'Now Tara has one exception, and the same rule.' },
        { label: 'Praise', rumi: 'Good guess!', effect: 'flat', coach: 'Kind. But it wasn’t a guess. It was a rule.' } ] },
  ],
  [
    { hints: true, who: 'Pip', ask: 'Write one hundred and six.', args: ['106'], right: (n) => n, show: (n) => `${T(WORDS[n])}:`, card: (n) => WORDS[n], truth: 0, rules: [
      { says: 'Writes what they hear: 100, then the rest', ans: heard }, { says: 'Doubles a zero when there is one in the middle', ans: (n) => n.replace(/(\d)0(\d)/, '$100$2') }, { says: 'Just rushed this one', ans: (n) => n, slip: true } ],
      cards: [['62'], ['205'], ['345']], caught: 'I wrote every sound I heard!', fixes: [
        { label: 'Build it', rumi: 'Put it in the boxes: hundreds, tens, ones.', pupil: 'One hundred, no tens, six ones… only three boxes! 106.', effect: 'opens', coach: 'The boxes showed Pip that the place gives a digit its value.' },
        { label: 'Tell them', rumi: 'It’s one, zero, six.', effect: 'closes', coach: 'One number fixed. All the others still come out long.' },
        { label: 'Copy it', rumi: 'Write 106 ten times.', effect: 'flat', coach: 'Neat copies. The next new number will still be too long.' } ] },
    isUr ? NIM : { hints: true, who: 'Nim', ask: 'Read this word: bed', args: ['bed'], right: (w) => w, show: (w) => `${w}:`, card: (w) => w, truth: 0, rules: [
      { says: 'Mixes up b and d', ans: (w) => w.replace(/[bd]/g, (c) => (c === 'b' ? 'd' : 'b')) }, { says: 'Reads from right to left', ans: (w) => [...w].reverse().join('') }, { says: 'Just rushed this one', ans: (w) => w, slip: true } ],
      cards: [['mum'], ['bad'], ['dot']], caught: 'They are the same shape, just turned!', fixes: [
        { label: 'Trace it', rumi: 'Trace b in the air. Stick first, then the ball.', pupil: 'Stick… ball. And d is ball, then stick! This one is bed.', effect: 'opens', coach: 'The hand can tell them apart before the eye does.' },
        { label: 'Tell them', rumi: 'No, it says bed.', effect: 'closes', coach: 'Nim will remember this word. Not the two letters.' },
        { label: 'Read faster', rumi: 'Again, quickly!', effect: 'flat', coach: 'Speed doesn’t help when two letters look the same.' } ] },
    isUr ? GUL : { hints: true, who: 'Gul', ask: 'Say it for yesterday: I go.', args: ['go'], right: (w) => PAST[w], show: (w) => `I ${w}. Yesterday I`, card: (w) => `I ${w}`, truth: 0, rules: [
      { says: 'Adds -ed to every doing word', ans: ed }, { says: 'Adds -ed to very short words', ans: (w) => (w.length <= 3 ? ed(w) : PAST[w]) }, { says: 'Just rushed this one', ans: (w) => PAST[w], slip: true } ],
      cards: [['walk'], ['run'], ['bring']], caught: 'I walked, I talked, I goed!', fixes: [
        { label: 'Sort words', rumi: 'Two boxes: words with -ed, and words that change.', pupil: 'Walk, walked. Go… went! Run… ran! These ones change.', effect: 'opens', coach: 'Gul had a good rule. It needed a second box, not a red cross.' },
        { label: 'Tell them', rumi: 'Not goed. Went.', effect: 'closes', coach: 'One word fixed. Next week Gul will still say “bringed”.' },
        { label: 'Let it go', rumi: 'Okay, next!', effect: 'flat', coach: 'The moment passed. So did the chance to see the pattern.' } ] },
    { hints: false, who: 'Kiki', ask: 'Is a whale a fish?', args: ['a whale'], right: fish('yes'), show: (x) => `${T(x)}:`, card: (x) => x, truth: 0, rules: [
      { says: 'If it lives in water, it’s a fish', ans: fish('water') }, { says: 'If it has fins, it’s a fish', ans: fish('fins') }, { says: 'Really big animals are fish', ans: fish('big') } ],
      cards: [['a big shark'], ['an elephant'], ['an octopus']], caught: 'It swims all day. What else could it be?', fixes: [
        { label: 'Look closer', rumi: 'Watch a whale. Why does it come up?', pupil: 'To breathe air… like me! Most fish never do that.', effect: 'opens', coach: 'You gave Kiki something better than water to look for.' },
        { label: 'Tell them', rumi: 'No, it’s a mammal.', effect: 'closes', coach: 'A new word, but the old rule is still there. Ask about an octopus.' },
        { label: 'Praise', rumi: 'Nice thinking!', effect: 'flat', coach: 'It was nice thinking. It still needs a push.' } ] },
  ],
]
export const QUESTIONS = 2 // how many cards you may hand over in each case
/** suspects that agree with everything the pupil has answered so far */
export const fitting = (c: Case, asked: number[]) => c.rules.map((_, i) => i).filter((i) => asked.every((k) => c.rules[i].ans(...c.cards[k]) === c.rules[c.truth].ans(...c.cards[k])))
