// Right Level Camp: check each child, group by what they can read, teach that level, check again. No rendering here.
export const LEVELS = ['Letter', 'Word', 'Paragraph', 'Story'] as const // the reading ladder, low to high
export const TENTS = ['Letter tent', 'Word tent', 'Paragraph tent', 'Story tent']
export const MAX_CHECKS = 3
/** what is printed on each card. The letters and words are only examples. */
export type Cards = [string, string, string, string]
export interface Child { name: string; grade: number; level: number; was?: number } // was = the tent they sat in two weeks ago
export interface Job { tent: number; options: { t: string; ok: boolean; why: string }[] }
export type Round = { ask: string; hints: boolean } & ({ kind: 'check'; kids: Child[] } | { kind: 'teach'; jobs: Job[] })
export interface Set { cards: Cards; rounds: Round[] }

export const reads = (k: Child, card: number) => card <= k.level
export interface Check { card: number; ok: boolean }
/** the level the checks have really shown: a card read well, and the card just above it not read well (or nothing above) */
export function proven(checks: Check[]): number | null {
  for (let l = 3; l >= 0; l--) if (checks.some((c) => c.card === l && c.ok) && (l === 3 || checks.some((c) => c.card === l + 1 && !c.ok))) return l
  return null
}
export type Verdict = 'right' | 'unproven' | 'high' | 'low'
export const verdict = (k: Child, checks: Check[], tent: number): Verdict => (tent > k.level ? 'high' : tent < k.level ? 'low' : proven(checks) === tent ? 'right' : 'unproven')
/** the sentence after a wrong group */
export const WHY = {
  high: 'This tent is too hard for {name}: {name} sits quietly and cannot join in.',
  low: 'This tent is too easy: {name} can already read more than this.',
  left: '{name} has moved up. Keeping the old group holds {name} back.',
  guess: '{name} may belong here, but your cards did not show it. Check before you group.',
  hintFirst: 'Start with the paragraph card.',
  hintUp: 'Read well? Try the card one step up.',
  hintDown: 'Struggled? Go one step down.',
  hintSend: 'Now you know the level: the highest card read well.',
}
export const TEXT = {
  start: 'Find each child’s level. The level is the highest card the child can read well.',
  examples: 'These letters and words are only examples.',
  limit: 'The line is long: show each child 3 cards at most.',
  lastRound: 'Last round. No help this time.',
  showCard: 'Show a card', sendTo: 'Send to a tent', reads: 'Reads it well', struggles: 'Struggles', grade: 'Grade {g}', child: '{name}, Grade {g}', checksLeft: 'Cards left: {n}', wasIn: 'Two weeks ago: {tent}',
  teachAsk: '{tent}: what will they do today?', rounds: 'Rounds',
  goodRound: ['Four children, four real levels.', 'You looked at the reading, not the age.', 'Every group has work it can do and grow from.', 'You checked again and moved them on.'],
  lostRound: 'Almost. This lantern needs every choice right the first time.',
}
export const REPORT = {
  four: 'Every child at the right level.', some: '{n} of 4 rounds right.', none: 'The groups need another look.',
  isNew: 'You can now become steps. Climb the planet one level at a time.', has: 'Check, group, teach, and check again.', not: 'Get two rounds right and you can keep the steps shape.',
  line: 'A lesson helps when it starts where the child is, not where the grade is.',
  tryIt: 'Tomorrow, sit with five children, one at a time. Show a short paragraph first, then go up to a story or down to words and letters. Note what each one can read.',
  again: 'New children',
  rows: ['First check', 'Age and level', 'What each tent does', 'Two weeks later'], rowOk: 'All right the first time.', rowNo: '{n} choice to look at again.', rowNoMany: '{n} choices to look at again.',
}
const K = (name: string, grade: number, level: number, was?: number): Child => ({ name, grade, level, was })
const jobs = (games: [string, string, string, string], traps: [string, string][]): Job[] => {
  const why = [
    'Children at letters need to hear and match sounds first. Play makes them try again and again.',
    'They know letters. Building words lets them join sounds and see words grow.',
    'They read words. Reading a short text together and talking about it builds flow and meaning.',
    'They read stories. Asking why makes them think about what they read.',
  ]
  // each tent gets its own right job, one job from the wrong step, and one habit that does not teach reading
  return games.map((t, i) => {
    const other = (i + 2) % 4, trap = traps[i % traps.length]
    const options = [{ t, ok: true, why: why[i] }, { t: games[other], ok: false, why: other > i ? 'This is far above their step. They would only watch.' : 'They can already do this. They would learn little.' }, { t: trap[0], ok: false, why: trap[1] }]
    const turn = [1, 2, 0, 1][i]; return { tent: i, options: [...options.slice(turn), ...options.slice(0, turn)] }
  })
}
const COPY: [string, string] = ['Copy the lesson from the board', 'Copying keeps hands busy, but they can copy words they cannot read.']
const BOOK: [string, string] = ['Open their grade textbook', 'The grade textbook is for the grade, not for what they can read today.']
const FRONT: [string, string] = ['Only listen while you read to them', 'Hearing you read is good, but this hour is for their own reading.']
export const SETS: Set[] = [
  {
    cards: ['m  s  a  k  r', 'cat   sun   book   hand', 'Sana has a red ball. She plays with it. The ball goes up high.', 'A little goat wanted to see the hill. It walked all morning. At the top it saw its own home, very small. “I will go back,” it said, “and tell my mother.”'],
    rounds: [
      { kind: 'check', hints: true, ask: 'Find each child’s level.', kids: [K('Moti', 3, 1), K('Lulu', 3, 3), K('Bobo', 3, 0), K('Tara', 3, 2)] },
      { kind: 'check', hints: true, ask: 'Different ages. Do not guess from size.', kids: [K('Dodo', 5, 0), K('Pip', 2, 3), K('Nim', 4, 1), K('Gul', 3, 2)] },
      { kind: 'teach', hints: true, ask: 'Give each tent its work for today.', jobs: jobs(['Sound and letter games', 'Build words from letter cards', 'Read a short text together and talk', 'Read a story and ask why'], [COPY, BOOK]) },
      { kind: 'check', hints: false, ask: 'Two weeks later. Who has moved?', kids: [K('Moti', 3, 2, 1), K('Bobo', 3, 1, 0), K('Nim', 4, 1, 1), K('Tara', 3, 3, 2)] },
    ],
  },
  {
    cards: ['b  t  o  n  l', 'pen   fish   tree   milk', 'Mino has a small kite. The wind is strong today. The kite flies over the wall.', 'Kiki found a seed near the gate. She gave it water every day. One morning a green leaf came out. Kiki clapped and ran to call her friends.'],
    rounds: [
      { kind: 'check', hints: true, ask: 'Find each child’s level.', kids: [K('Zip', 4, 2), K('Mino', 4, 0), K('Kiki', 4, 3), K('Sana', 4, 1)] },
      { kind: 'check', hints: true, ask: 'Different ages. Do not guess from size.', kids: [K('Gul', 5, 1), K('Tara', 2, 2), K('Lulu', 5, 0), K('Moti', 2, 3)] },
      { kind: 'teach', hints: true, ask: 'Give each tent its work for today.', jobs: jobs(['Find the sound: a letter hunt', 'Make new words by changing one letter', 'Read a paragraph in pairs and talk', 'Read a story and say why it happened'], [BOOK, FRONT]) },
      { kind: 'check', hints: false, ask: 'Two weeks later. Who has moved?', kids: [K('Mino', 4, 1, 0), K('Zip', 4, 3, 2), K('Sana', 4, 2, 1), K('Gul', 5, 1, 1)] },
    ],
  },
]
/** every English sentence a player can see, for the Urdu check */
export function strings(): string[] {
  const out: string[] = [...LEVELS, ...TENTS, ...Object.values(WHY), ...Object.values(TEXT).flat(), ...Object.values(REPORT).flat()]
  for (const s of SETS) { out.push(...s.cards); for (const r of s.rounds) { out.push(r.ask); if (r.kind === 'check') out.push(...r.kids.map((k) => k.name)); else for (const j of r.jobs) for (const o of j.options) out.push(o.t, o.why) } }
  return [...new Set(out)]
}
