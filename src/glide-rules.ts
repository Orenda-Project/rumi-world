// Read to Glide: the texts, the breath places and what counts as good teaching. No rendering.
// In a text, "/" marks a place where a breath is fine, "//" the end of a sentence where a good reader does breathe.
export type Lang = 'en' | 'ur'
export interface Text { words: string[]; good: number[]; need: number[] } // a gap has the number of the word before it
export function parse(s: string): Text {
  const words: string[] = [], good: number[] = [], need: number[] = []
  for (const w of s.trim().split(/\s+/)) { if (w === '/' || w === '//') { good.push(words.length - 1); if (w === '//') need.push(words.length - 1) } else words.push(w) }
  return { words, good, need }
}
/** how early or late a tap may be, counted in words: slow fingers never lose */
export const EARLY = 0.45, LATE = 0.95
/** p is where the reading mark is: gap g sits at p = g */
export function judge(t: Text, p: number, used: Set<number>): { kind: 'good' | 'again' | 'bad'; gap: number } {
  const near = t.good.filter((g) => p - g >= -EARLY && p - g <= LATE).sort((a, b) => Number(t.need.includes(b)) - Number(t.need.includes(a)) || Math.abs(p - a) - Math.abs(p - b))
  const free = near.find((g) => !used.has(g))
  if (free !== undefined) return { kind: 'good', gap: free }
  if (near.length) return { kind: 'again', gap: near[0] }
  return { kind: 'bad', gap: Math.max(0, Math.min(t.words.length - 2, Math.round(p))) }
}
export const missed = (t: Text, used: Set<number>) => t.need.filter((g) => !used.has(g))
/** one slip is allowed each way; breathing in the middle of phrases, or never, loses */
export const breathed = (bad: number, miss: number) => bad <= 1 && miss <= 1

export type Tone = 'up' | 'strong' | 'down'
export const TONES: [Tone, string][] = [['up', 'Voice goes up'], ['strong', 'Strong and excited'], ['down', 'Voice goes down']]
export const TONE_WHY: Record<Tone, string> = { up: 'This is a yes or no question, so the voice goes up. Then children hear that it asks.', strong: 'Something surprising happened. A strong voice lets children hear the surprise.', down: 'It is a calm sentence that tells something. The voice goes down and rests.' }
export const TONE_HINT = 'Look at the mark at the end. What is this sentence doing?'

export type Pace = 'words' | 'talk' | 'race'
export interface Option { k: string; label: string; ok: boolean; why: string; pace?: Pace }
export interface Ask { q: string; options: Option[] }

export interface Set_ {
  story: Record<Lang, string>; voices: { tone: Tone; text: Record<Lang, string> }[]
  line: Record<Lang, string>; pace: Ask; coach: Ask; order: { q: string; cards: { k: string; label: string }[] }
}
const pace = (who: string): Ask => ({ q: who, options: [
  { k: 'words', label: 'One word, stop, next word', ok: false, pace: 'words', why: 'Word by word, a listener forgets how the sentence began.' },
  { k: 'race', label: 'As fast as you can', ok: false, pace: 'race', why: 'Too fast. The listener hears sounds but cannot catch the meaning.' },
  { k: 'talk', label: 'Smooth, like talking', ok: true, pace: 'talk', why: 'Now the listener can follow. Fluent means smooth and clear, not fast.' }] })
const coach = (q: string): Ask => ({ q, options: [
  { k: 'fast', label: 'Well done, now go even faster!', ok: false, pace: 'race', why: 'Then the child thinks fluent means fast, and skips more.' },
  { k: 'kind', label: 'Read it so your friend enjoys it', ok: true, pace: 'talk', why: 'Now there is a listener to read for, and the words come back.' },
  { k: 'each', label: 'Stop after every word', ok: false, pace: 'words', why: 'Then the meaning breaks into small pieces.' }] })
const READ = [{ k: 'i', label: 'I read to them' }, { k: 'we', label: 'We read together' }, { k: 'you', label: 'They read' }]

export const SETS: Set_[] = [
  {
    story: {
      en: 'Gul has a very hungry goat. // This morning / it ate the grass / by the gate. // Then it saw / Gul’s school bag, / and now / her homework / is inside the goat!',
      ur: 'گل کی ایک بہت بھوکی بکری ہے۔ // آج صبح / اس نے / دروازے کے پاس / ساری گھاس کھا لی۔ // پھر اس نے / گل کا بستہ دیکھا، / اور اب / گل کا ہوم ورک / بکری کے پیٹ میں ہے!',
    },
    voices: [
      { tone: 'up', text: { en: 'Did you see my other shoe?', ur: 'کیا آپ نے میرا دوسرا جوتا دیکھا؟' } },
      { tone: 'strong', text: { en: 'There is a frog in my lunch box!', ur: 'میرے کھانے کے ڈبے میں مینڈک ہے!' } },
      { tone: 'down', text: { en: 'The little cat went to sleep.', ur: 'چھوٹی بلی آرام سے سو گئی۔' } },
    ],
    line: { en: 'Kiki the duck / put on boots / and walked to the shop.', ur: 'کیکی بطخ نے / بڑے بڑے جوتے پہنے / اور دکان کی طرف چل پڑی۔' },
    pace: pace('Pip hears this story for the first time. How will you read it?'),
    coach: coach('Tara races through the page and skips words. What do you tell her?'),
    order: { q: 'A new story, and your class is still learning to read well. Put the lesson in order.', cards: [...READ, { k: 'copy', label: 'They copy the text' }] },
  },
  {
    story: {
      en: 'Mino made a boat / out of paper. // He put it / in a bucket / of water. // A fat frog / jumped in / and sat down. // “Sorry,” / said Mino, / “this boat / has only one captain!”',
      ur: 'مینو نے / کاغذ کی ایک کشتی بنائی۔ // اس نے کشتی / پانی کی بالٹی میں رکھی۔ // ایک موٹا مینڈک / چھلانگ لگا کر / اس میں بیٹھ گیا۔ // مینو بولا، / ”معاف کرنا، / اس کشتی کا کپتان / صرف ایک ہے!“',
    },
    voices: [
      { tone: 'strong', text: { en: 'The donkey is wearing my glasses!', ur: 'گدھے نے میری عینک پہن لی ہے!' } },
      { tone: 'down', text: { en: 'Then we all walked home.', ur: 'پھر ہم سب گھر چلے گئے۔' } },
      { tone: 'up', text: { en: 'Can a fish ride a bicycle?', ur: 'کیا مچھلی سائیکل چلا سکتی ہے؟' } },
    ],
    line: { en: 'Bobo tried to hide / behind a very thin tree.', ur: 'بوبو / ایک بہت پتلے درخت کے پیچھے / چھپنے کی کوشش کرنے لگا۔' },
    pace: pace('Nim is still learning this language. How will you read to Nim?'),
    coach: coach('Sana reads very fast to finish first, and drops words. What do you tell her?'),
    order: { q: 'A new poem, and your class is still learning to read well. Put the lesson in order.', cards: [...READ, { k: 'test', label: 'They take a test' }] },
  },
]

export const RIGHT = ['i', 'we', 'you']
/** why the card put in this place (0, 1, 2) does not work there; '' when it does */
export function orderWhy(place: number, k: string): string {
  if (k === RIGHT[place]) return ''
  if (k === 'copy') return 'Copying is writing practice. It does not teach the voice how to read.'
  if (k === 'test') return 'A test shows what they can do. It does not teach them to read this.'
  if (place === 0) return 'They have not heard it yet, so many will guess at the words.'
  if (place === 1) return k === 'i' ? 'Hearing it again is kind, but now they need to try it with you.' : 'That is a big jump. First read it together, so nobody is alone.'
  return 'Now it is their turn. They need to read it themselves.'
}

export const S = {
  how: 'Tap, or press Space, where a good reader takes a small breath.',
  how2: 'Good breaths lift Rumi. A breath in the middle of a phrase makes Rumi dip.',
  ready: 'Read with Rumi', breathe: 'Breathe', go: 'Start',
  r1: 'Where will you breathe?', r2: 'How does the voice end?', r3: 'Which pace helps the listener?',
  last: 'Last flight. No clues now.',
  rounds: 'Flights',
  n1: 'Breathing in phrases', n2: 'The voice at the end', n3: 'The right pace', n4: 'The order of a reading lesson',
  d1ok: 'You breathed where the meaning rests.', d1bad: 'Some breaths cut a phrase in two.', d1miss: 'Long stretches went by with no breath.',
  d2ok: 'Question, surprise and calm all sounded right.', d2bad: '{n} of 3 voices sounded right the first time.',
  d3ok: 'Smooth and clear, for a listener.', d3bad: 'The first choice did not help the listener.',
  d4ok: 'I read, we read, you read.', d4bad: 'Put right after another try.',
  good: 'Lovely. Your breaths fell where the meaning rests.',
  cut: 'A breath in the middle of a phrase breaks its meaning. Keep words that belong together.',
  nobreath: 'With no breath at the full stops, the sentences run into each other.',
  reasons: 'I read, so they hear how it sounds. We read, so they try it safely. Then they can read it.',
  win4: 'Four flights, smooth all the way.', winN: '{n} of 4 flights went smoothly.', win0: 'A bumpy sky today.',
  newShape: 'You can now open your wings. Jump, then hold them to glide.', had: 'Fluent reading sounds like meaning.', need: 'Light two lanterns and you can keep the wings.',
  line: 'Fluent readers group words by meaning, use their voice and keep a pace a listener can follow.',
  tryIt: 'Take three sentences from tomorrow’s book. Read them aloud, then read them together, then let pairs read them.',
  again: 'New stories',
}
export function strings(): string[] {
  const out = new Set<string>([...Object.values(S), ...Object.values(TONE_WHY), TONE_HINT, ...TONES.map(([, l]) => l)])
  for (const s of SETS) { for (const a of [s.pace, s.coach]) { out.add(a.q); for (const o of a.options) { out.add(o.label); out.add(o.why) } } out.add(s.order.q); for (const c of s.order.cards) { out.add(c.label); for (let i = 0; i < 3; i++) { const w = orderWhy(i, c.k); if (w) out.add(w) } } }
  return [...out]
}
