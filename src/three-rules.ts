// Three Classes, One Room: a 60-second multigrade lesson as a pure simulator. No rendering here.
export type Card = 'watch' | 'pairs' | 'alone' | 'help' | 'copy'
export type Doing = Card | 'ready' | 'after' | null // null: nothing to do
export interface Group { learn: number; cap: number; card: Doing; left: number; total: number; idle: number; partner: number; fresh: boolean; done: boolean; since: number }
export interface Round { title: string; before: string; hint: boolean; fresh?: number; visit?: number; early?: { at: number; g: number } }
export interface State { t: number; round: Round; groups: Group[]; rumi: number; away: number; log: Event[] }
export type Event = { k: 'idle' | 'stuck' | 'done' | 'visit' | 'back' | 'early' | 'end'; g: number }

export const LESSON = 60, MAX_IDLE = 10, AWAY = 6
export const CARDS: Card[] = ['watch', 'pairs', 'alone', 'help', 'copy']
export const GRADES = ['Grade 1', 'Grade 3', 'Grade 5']
export const NAMES = [['Zip', 'Mino', 'Moti'], ['Lulu', 'Bobo', 'Tara'], ['Pip', 'Nim', 'Gul']]

/** every English sentence a player can see */
export const STR = {
  cards: {
    watch: { name: 'Watch me', note: 'Strong. Only while you stay.' },
    pairs: { name: 'Work in pairs', note: 'Good. About 20 seconds.' },
    alone: { name: 'Read alone', note: 'Long for big ones. Short for little ones.' },
    help: { name: 'Big helps small', note: 'Two groups. Both learn.' },
    copy: { name: 'Copy the board', note: 'Long and quiet. Little learning.' },
  } as Record<Card, { name: string; note: string }>,
  doing: { ready: 'Getting ready', after: 'Finishing up', none: 'Waiting!' },
  ui: {
    time: '{s} s left', waited: 'Waited {n} s', long: 'Too long: {n} s', ending: 'Done in {n} s', reached: 'Got it!', stuck: 'Needs you', knock: 'Knock, knock!', teacher: 'Visitor',
    pick: 'What will {g} do?', close: 'Close', first: 'The lesson starts with your first card. Tap a group.', away: 'You are at the door.',
    aria: '{g}: {task}. Learned {p} percent. Waited {n} seconds.',
  },
  hints: {
    start: 'Who can work alone? Give them a task first. Then teach.',
    idle: '{g} has nothing to do. Give them a task.',
    stuck: '{g} practised all they know. Show them the next step: Watch me.',
    leave: 'Before you walk away, give this group a task to do without you.',
    busy: 'Watch the rings. Which group will finish next?',
    fresh: '{g} has a new topic. They cannot practise it yet. Show them first.',
    visit: 'A visitor! Every group needs a task that runs without you.',
    early: '{g} finished early. Who could they help?',
  },
  lessonsText: {
    intro1: 'Three grades, one room, one teacher. Fill every gold bar before the lesson ends.',
    intro2: 'No group may wait more than 10 seconds with nothing to do.',
    intro4: 'Last lesson. No tips this time.',
    cards: 'Tap a group, then choose its work. Watch me is strong, but only while you stay.',
  },
  won: ['All three groups learned, and nobody sat waiting.', 'Every grade moved forward, even with you busy elsewhere.', 'Nobody waited long. Each group had something to do.'],
  lost: {
    wait: '{g} waited {n} seconds with nothing to do.',
    copy: 'Copying kept {g} quiet, but they learned very little.',
    stuck: '{g} practised, but nobody showed them the next step.',
    slow: '{g} did not get far enough. Some direct teaching and good practice will help.',
  },
  rows: { ok: 'All three groups got there.' },
  lessons: 'Lessons',
  report: {
    t4: 'Three grades, four good lessons.', tn: '{n} of 4 lessons worked.', t0: 'A hard room to teach.',
    subNew: 'You can now become three. Walk the planet as a trio.', subHas: 'Nobody has to wait for the teacher to start working.', sub0: 'Make two lessons work and you can keep the trio shape.',
    line: 'Give work that runs without you first. Then sit with the group that needs you most.',
    tryIt: 'Before you teach one grade, give every other grade a task they can start alone or in pairs, and say what to do when they finish.',
    again: 'New lessons', aria: 'Three Classes, One Room',
  },
}

const R = (title: string, before: string, hint: boolean, more: Partial<Round> = {}): Round => ({ title, before, hint, ...more })
export const SETS: Round[][] = [
  [
    R('New topic for Grade 1', 'Grade 1 starts something new today.', true, { fresh: 0 }),
    R('A visitor at the door', 'Part way through, someone will call you to the door.', true, { visit: 24 }),
    R('Grade 5 finishes early', 'Grade 5 are quick today.', true, { early: { at: 22, g: 2 } }),
    R('New topic and a visitor', 'Grade 3 starts something new. A visitor is coming too.', false, { fresh: 1, visit: 32 }),
  ],
  [
    R('New topic for Grade 3', 'Grade 3 starts something new today.', true, { fresh: 1 }),
    R('Grade 3 finishes early', 'Grade 3 are quick today.', true, { early: { at: 26, g: 1 } }),
    R('A visitor at the door', 'Part way through, someone will call you to the door.', true, { visit: 18 }),
    R('New topic and early finishers', 'Grade 5 starts something new. Grade 1 may finish early.', false, { fresh: 2, early: { at: 24, g: 0 } }),
  ],
]

const RATE = { watch: 0.072, pairs: 0.036, copy: 0.0015, after: 0.008, ready: 0, helped: 0.05, helper: 0.03 }
const ALONE = [{ rate: 0.019, time: 8 }, { rate: 0.028, time: 15 }, { rate: 0.034, time: 26 }]
const TIME = { pairs: 23, help: 21, copy: 30 }, LINGER = 7, READY = [5, 9, 13]

export function start(round: Round): State {
  return { t: 0, round, rumi: -1, away: 0, log: [], groups: [0, 1, 2].map((i) => ({ learn: 0, cap: round.fresh === i ? 0.1 : 0.55, card: 'ready', left: READY[i], total: READY[i], idle: 0, partner: -1, fresh: round.fresh === i, done: false, since: 0 })) }
}
const set = (g: Group, card: Doing, time: number, partner = -1) => { g.card = card; g.left = g.total = time; g.partner = partner }
/** when one half of a helping pair is called away, the other half only finishes up */
function unpair(s: State, i: number) { const p = s.groups[i].partner; if (p >= 0 && s.groups[p].partner === i) set(s.groups[p], 'after', LINGER); s.groups[i].partner = -1 }
function walkAway(s: State) { const g = s.groups[s.rumi]; if (g?.card === 'watch') set(g, 'after', Math.min(LINGER, s.t - g.since)); s.rumi = -1 }
export const helpPartner = (s: State, i: number) => (i < 2 ? 2 : s.groups[0].learn <= s.groups[1].learn ? 0 : 1)

/** give a group a card; false when the teacher cannot (away, or the lesson is over) */
export function give(s: State, i: number, card: Card): boolean {
  if (s.away > 0 || s.t >= LESSON) return false
  const g = s.groups[i]
  if (card === 'watch' && s.rumi === i && g.card === 'watch') return true
  walkAway(s)
  unpair(s, i)
  if (card === 'watch') { set(g, card, Infinity); g.since = s.t; s.rumi = i }
  else if (card === 'help') { const p = helpPartner(s, i); unpair(s, p); set(g, card, TIME.help, p); set(s.groups[p], card, TIME.help, i) }
  else set(g, card, card === 'alone' ? ALONE[i].time : TIME[card])
  return true
}
export const idleNow = (g: Group) => g.card === null

export function step(s: State, dt: number) {
  if (s.t >= LESSON) return
  dt = Math.min(dt, LESSON - s.t)
  const before = s.t
  s.t += dt
  const r = s.round, crossed = (at: number) => before < at && s.t >= at
  if (r.visit !== undefined && crossed(r.visit)) { walkAway(s); s.away = AWAY; s.log.push({ k: 'visit', g: -1 }) }
  if (s.away > 0 && (s.away -= dt) <= 0) { s.away = 0; s.log.push({ k: 'back', g: -1 }) }
  if (r.early && crossed(r.early.at)) { const g = s.groups[r.early.g]; if (g.card !== 'watch') { unpair(s, r.early.g); set(g, null, 0); s.log.push({ k: 'early', g: r.early.g }) } }
  const noisy = s.groups.map((g) => g.card === null)
  s.groups.forEach((g, i) => {
    if (g.card === null) { g.idle += dt; return }
    const noise = noisy[i - 1] || noisy[i + 1] ? 0.7 : 1, was = g.learn
    let rate = 0, up = 0
    if (g.card === 'watch') { rate = RATE.watch; up = 0.13 }
    else if (g.card === 'help') { const small = i < g.partner; rate = small ? RATE.helped : RATE.helper; up = small ? 0.06 : 0.03 }
    else rate = g.card === 'alone' ? ALONE[i].rate : RATE[g.card]
    g.cap = Math.min(1, g.cap + up * dt)
    const next = Math.max(g.learn, Math.min(g.cap, g.learn + rate * noise * dt))
    const wasStuck = was >= g.cap - 1e-9
    g.learn = next
    if (next >= g.cap - 1e-9 && g.cap < 1 && !wasStuck && g.card !== 'watch') s.log.push({ k: 'stuck', g: i })
    if (next >= 0.999 && !g.done) { g.done = true; g.learn = 1; s.log.push({ k: 'done', g: i }) }
    if (g.card !== 'watch' && (g.left -= dt) <= 1e-9) { set(g, null, 0); s.log.push({ k: 'idle', g: i }) }
  })
  if (s.t >= LESSON - 1e-9) { s.t = LESSON; s.log.push({ k: 'end', g: -1 }) }
}
export const over = (s: State) => s.t >= LESSON || (s.t >= 45 && s.groups.every((g) => g.done))
export const waited = (g: Group) => (g.idle > MAX_IDLE ? Math.ceil(g.idle) : Math.floor(g.idle))
export const lantern = (s: State) => s.groups.every((g) => g.done && g.idle <= MAX_IDLE)

export interface Why { text: string; g: number; n: number }
/** the one sentence after a lesson: the biggest teaching reason */
export function why(s: State, copied: boolean[] = []): Why {
  const long = s.groups.reduce((a, g, i) => (g.idle > s.groups[a].idle ? i : a), 0)
  if (s.groups[long].idle > MAX_IDLE) return { text: STR.lost.wait, g: long, n: waited(s.groups[long]) }
  const low = s.groups.reduce((a, g, i) => (g.learn < s.groups[a].learn ? i : a), 0), g = s.groups[low]
  if (!g.done) return { text: copied[low] ? STR.lost.copy : g.learn >= g.cap - 0.02 && g.cap < 1 ? STR.lost.stuck : STR.lost.slow, g: low, n: 0 }
  return { text: STR.won[(s.round.title.length + Math.round(s.groups[0].idle)) % STR.won.length], g: -1, n: 0 }
}
