// The Quiet Class: what is asked, what pupils say, and how waiting changes the room. No rendering here.
import type { FormName } from './sdf.ts'
import { rng } from './noise.ts'

export const PUPILS = ['Zip', 'Moti', 'Pip', 'Lulu', 'Bobo', 'Tara', 'Gul', 'Nim', 'Kiki', 'Sano', 'Dodo', 'Mino'] as const
export const ZIP = 0, MINO = 11
export type Move = 'question' | 'ear' | 'magnifier' | 'megaphone' | 'star'
export const MOVES: Record<Move, { form: FormName; label: string; rumi: string }> = {
  question: { form: 'question', label: 'Ask why', rumi: '' }, ear: { form: 'ear', label: 'Keep listening', rumi: '' }, magnifier: { form: 'magnifier', label: 'Look closer', rumi: '' },
  megaphone: { form: 'megaphone', label: 'Tell them', rumi: '' }, star: { form: 'star', label: 'Praise', rumi: '' },
}
/** effect: 'opens' spreads thinking, 'flat' changes nothing, 'closes' puts thinking out */
export interface Reply { rumi: string; pupil?: string; effect: 'opens' | 'flat' | 'closes'; coach: string }
export interface Round { ask: string; zip: string; answer: string; replies: Partial<Record<Move, Reply>>; hints: boolean }
export interface Lesson { first: { ask: string; zip: string; after: string }; rounds: Round[] }

export const LESSONS: Lesson[] = [
  {
    first: { ask: 'What does a plant need to grow?', zip: 'Water!', after: 'Water. And sun! The pot by our window grew the tallest.' },
    rounds: [
      { hints: true, ask: 'Is a spider an insect?', zip: 'No!', answer: 'No.', replies: {
        question: { rumi: 'How do you know?', pupil: 'It has eight legs. Insects have six!', effect: 'opens', coach: 'One small “why”, and everyone heard the reason.' },
        star: { rumi: 'Well done!', effect: 'flat', coach: 'Kind, and correct. But nobody heard the reason.' },
        megaphone: { rumi: 'Right, because spiders have eight legs.', effect: 'closes', coach: 'You gave the reason, so they stopped looking for it.' } } },
      { hints: true, ask: 'Why does a wet shirt dry faster in the sun?', zip: 'It’s hot!', answer: 'Because… um… the water…', replies: {
        ear: { rumi: '', pupil: 'Because… um… the water gets warm… and goes up into the air!', effect: 'opens', coach: 'You waited a second time, after the answer had started.' },
        megaphone: { rumi: 'It evaporates! Next question.', effect: 'closes', coach: 'The sentence was nearly finished. It was yours, not theirs.' },
        question: { rumi: 'Why? Why?', effect: 'flat', coach: 'They were still talking. A new question cuts the thought in half.' } } },
      { hints: true, ask: 'Which is bigger, one half or one third?', zip: 'One third!', answer: 'One third! Three is bigger than two.', replies: {
        magnifier: { rumi: 'Show me with one roti.', pupil: 'Three people share it… my piece is smaller. Oh! One half is bigger.', effect: 'opens', coach: 'The mistake had a rule inside: bigger number, bigger piece. Now they fixed it.' },
        megaphone: { rumi: 'No. One half is bigger.', effect: 'closes', coach: 'True. But the rule that caused the mistake is still there.' },
        star: { rumi: 'Good try!', effect: 'flat', coach: 'Warm words. The mistake stays where it was.' } } },
      { hints: false, ask: 'Why do we have day and night?', zip: 'The moon comes!', answer: 'Because the sun goes around us.', replies: {
        magnifier: { rumi: 'Here is a ball and a torch. Show me.', pupil: 'If the ball turns… this side goes dark. So it’s us! We turn!', effect: 'opens', coach: 'You let them test the idea. They changed it themselves.' },
        question: { rumi: 'What makes you think so?', pupil: 'I see the sun move. But… it would look like that if we turned, too.', effect: 'opens', coach: 'You asked what was behind the idea. That opened it up.' },
        ear: { rumi: '', pupil: 'Because the sun goes around us. That’s all.', effect: 'flat', coach: 'The answer was finished. This one needed a closer look.' },
        megaphone: { rumi: 'No, the Earth turns.', effect: 'closes', coach: 'They heard a fact. They didn’t get to find it.' },
        star: { rumi: 'Good answer!', effect: 'flat', coach: 'Now the class thinks the sun goes around us.' } } },
    ],
  },
  {
    first: { ask: 'What could we do with an old bottle?', zip: 'Throw it!', after: 'Cut it and plant a seed inside. Or make a funnel!' },
    rounds: [
      { hints: true, ask: 'Is 7 + 5 the same as 5 + 7?', zip: 'Yes!', answer: 'Yes.', replies: {
        question: { rumi: 'How could you show a friend?', pupil: 'Seven stones, five stones. I swap them. Still twelve!', effect: 'opens', coach: '“Yes” became a proof that everyone could see.' },
        star: { rumi: 'Excellent!', effect: 'flat', coach: 'Correct. Could the others say why? You don’t know yet.' },
        megaphone: { rumi: 'Yes, order doesn’t matter when we add.', effect: 'closes', coach: 'A good rule, but you said it for them.' } } },
      { hints: true, ask: 'Why do we wash our hands before we eat?', zip: 'Mama said!', answer: 'Because… the germs… um…', replies: {
        ear: { rumi: '', pupil: 'Because… the germs… are too small to see. They go from my hand into my food!', effect: 'opens', coach: 'Three quiet seconds, and a word became a reason.' },
        megaphone: { rumi: 'Germs make us sick. Next!', effect: 'closes', coach: 'The child had the word already. They needed time for the rest.' },
        question: { rumi: 'What germs? Where?', effect: 'flat', coach: 'They were mid-sentence. The new question pushed the thought away.' } } },
      { hints: true, ask: 'What is 32 take away 17?', zip: '25!', answer: 'Twenty-five!', replies: {
        magnifier: { rumi: 'Show me each step.', pupil: 'Seven take away two… wait. I turned it around! It’s fifteen.', effect: 'opens', coach: 'They always took the small digit from the big one. Seeing the steps showed the rule.' },
        megaphone: { rumi: 'No. It’s fifteen.', effect: 'closes', coach: 'Right answer. But tomorrow they’ll make the same mistake.' },
        star: { rumi: 'Nearly!', effect: 'flat', coach: 'Friendly, but they still don’t know which step went wrong.' } } },
      { hints: false, ask: 'Which is heavier, a kilo of cotton or a kilo of iron?', zip: 'Iron!', answer: 'Iron. Iron is heavy.', replies: {
        magnifier: { rumi: 'Put both on the scale. What happens?', pupil: 'It stays level. Oh! They’re both one kilo!', effect: 'opens', coach: 'The scale did the correcting, not you.' },
        question: { rumi: 'What does “one kilo” tell us?', pupil: 'How heavy it is… so they’re the same. The cotton is just a bigger pile!', effect: 'opens', coach: 'You sent them back to the words in the question.' },
        ear: { rumi: '', pupil: 'Iron. Iron is heavy. Really heavy.', effect: 'flat', coach: 'The thought was finished. It needed something to bump into.' },
        megaphone: { rumi: 'No, they are the same.', effect: 'closes', coach: 'They’ll remember you said so, not why.' },
        star: { rumi: 'Good thinking!', effect: 'flat', coach: 'Now the class believes iron is the answer.' } } },
    ],
  },
]

/** seconds of silence each pupil needs before an idea is ready. Zip is always first, Mino always needs longest. */
export function thinkTimes(seed: number): number[] {
  const r = rng(seed * 977 + 13), mid = Array.from({ length: 10 }, (_, i) => 1.5 + i * 0.36 + r() * 0.3)
  for (let i = mid.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [mid[i], mid[j]] = [mid[j], mid[i]] }
  return [0.45, ...mid, 5.5]
}
export const DRIFT = 8 // after this much silence attention starts to slip, one pupil every 0.6 s
export function handsUp(wait: number, times: number[]): number[] {
  const up = times.map((t, i) => [t, i]).filter(([t]) => t <= wait).sort((a, b) => a[0] - b[0]).map(([, i]) => i)
  const lost = wait > DRIFT ? Math.floor((wait - DRIFT) / 0.6) + 1 : 0
  return lost ? up.slice(0, Math.max(2, up.length - lost)) : up
}
/** who is still thinking once Rumi has replied */
export function thinkingAfter(up: number, effect: Reply['effect']) { return effect === 'opens' ? Math.min(12, up + 2) : effect === 'closes' ? Math.ceil(up / 2) : up }
export const EARN = 2 // lanterns needed before Rumi can keep the hourglass shape
export const LANTERN = 8 // most of the class: that lights a lantern
