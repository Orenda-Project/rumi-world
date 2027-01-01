// 40 Minutes: a lesson plan is run minute by minute. Pure simulator, no rendering here.
export type Id = 'recall' | 'tell' | 'long' | 'show' | 'together' | 'alone' | 'pairs' | 'check' | 'copy' | 'close'
export type Cond = 'new' | 'lunch' | 'badly' | 'books'
export type Fault = 'nostart' | 'restart' | 'drift' | 'sleepy' | 'copying' | 'cold' | 'unseen' | 'soon' | 'books' | 'closed' | 'late' | 'nopractice' | 'nocheck' | 'early' | 'thin' | 'short'
export interface Round { cond: Cond; title: string; about: string; tip: string; hint: boolean }

export const TOTAL = 40, PUPILS = 12, MIN_FILL = 35, TRIES = 2, ENOUGH = 8
export const ORDER: Id[] = ['recall', 'tell', 'long', 'show', 'together', 'alone', 'pairs', 'check', 'copy', 'close']
export const CARDS: Record<Id, { min: number; name: string }> = {
  recall: { min: 5, name: 'Remember yesterday' }, tell: { min: 10, name: 'Tell' }, long: { min: 20, name: 'Long talk' }, show: { min: 5, name: 'Show one' }, together: { min: 10, name: 'Try together' },
  alone: { min: 10, name: 'Try alone' }, pairs: { min: 5, name: 'Talk in pairs' }, check: { min: 5, name: 'Quick check' }, copy: { min: 10, name: 'Copy the board' }, close: { min: 5, name: 'Close lesson' },
}
/** how long they can only listen or copy */
const LIMIT = 15, SLEEPY_LIMIT = 10
const PASSIVE: Id[] = ['tell', 'long', 'show', 'copy'], PRACTICE: Id[] = ['together', 'alone', 'pairs']

export const total = (plan: Id[]) => plan.reduce((a, c) => a + CARDS[c].min, 0)
/** one lesson has one opening and one close; nothing else more than twice */
export const most = (c: Id) => (c === 'recall' || c === 'close' || c === 'long' || c === 'copy' ? 1 : 2)
export const fits = (plan: Id[], c: Id) => total(plan) + CARDS[c].min <= TOTAL && plan.filter((x) => x === c).length < most(c)

export interface Minute { m: number; card: Id | null; awake: number; got: number }
export interface Stop { m: number; key: Fault }
export interface Run { minutes: Minute[]; stops: Stop[]; ok: boolean; got: number; awake: number }

export function run(plan: Id[], cond: Cond): Run {
  const minutes: Minute[] = [], stops: Stop[] = [], seen = new Set<Fault>()
  const fault = (key: Fault, m: number) => { if (!seen.has(key)) { seen.add(key); stops.push({ m, key }) } }
  const limit = cond === 'lunch' ? SLEEPY_LIMIT : LIMIT, done: Id[] = []
  let awake = cond === 'lunch' ? 8 : 11, got = 0, quiet = 0, m = 0, checked = false, practised = false
  for (const c of plan) {
    const taught = done.some((d) => d === 'tell' || d === 'long' || d === 'show' || d === 'together'), example = done.includes('show') || done.includes('together')
    const opener = c === 'recall' || c === 'pairs'
    if (!done.length && !opener && cond === 'new') fault('nostart', m)
    if (!done.length && !opener && cond === 'badly') fault('restart', m)
    if (done.includes('close')) fault('closed', m)
    // what goes wrong with this card, and how much of it can still be learned
    let gain = 1
    if ((c === 'together' || c === 'copy') && !taught) { fault('cold', m); gain = 0.2 }
    if (c === 'alone') {
      if (!example) { fault('unseen', m); gain = 0.15 }
      else if (cond === 'badly' && !done.includes('together')) { fault('soon', m); gain = 0.3 }
      if (cond === 'books') { fault('books', m); gain = 5 / PUPILS }
    }
    for (let i = 0; i < CARDS[c].min; i++, m++) {
      const passive = PASSIVE.includes(c)
      quiet = passive ? quiet + 1 : 0
      if (passive && quiet > limit) { fault(c === 'copy' ? 'copying' : cond === 'lunch' ? 'sleepy' : 'drift', m); awake -= 0.8 } else if (passive) awake -= cond === 'lunch' ? 0.25 : 0.1; else awake += 0.7
      awake = Math.max(2, Math.min(PUPILS, awake))
      const here = awake / PUPILS
      // whoever drifted, or never got a first foothold, builds less from then on
      const was = got
      if (c === 'tell' || c === 'long') got = Math.max(got, Math.min(3, got + 0.25 * here))
      else if (c === 'show') got = Math.max(got, Math.min(6, got + 0.7 * here))
      else if (c === 'together') got = Math.min(10, got + 0.6 * gain)
      else if (c === 'alone') got = Math.min(12, got + 0.45 * gain)
      else if (c === 'pairs' && taught) got = Math.min(11, got + 0.55 * gain)
      else if (c === 'recall' && !done.length) got = Math.min(2, got + 0.2)
      else if (c === 'check' && practised) got = Math.min(12, got + 0.3)
      if (seen.has('drift') || seen.has('sleepy') || seen.has('copying') || seen.has('nostart') || seen.has('restart')) got = was + (got - was) * 0.45
      minutes.push({ m: m + 1, card: c, awake: Math.round(awake), got: Math.floor(got + 1e-6) })
    }
    if (PRACTICE.includes(c) && taught) practised = true
    if (c === 'check' && practised) checked = true
    done.push(c)
  }
  const filled = m, lastCheck = done.lastIndexOf('check'), lastNew = Math.max(done.lastIndexOf('tell'), done.lastIndexOf('long'), done.lastIndexOf('show'))
  for (; m < TOTAL; m++) { awake = Math.max(2, awake - 0.5); minutes.push({ m: m + 1, card: null, awake: Math.round(awake), got: Math.floor(got + 1e-6) }) }
  if (!done.some((d) => PRACTICE.includes(d))) fault('nopractice', TOTAL)
  else if (!checked) fault(done.includes('check') ? 'early' : 'nocheck', TOTAL)
  else if (lastNew > lastCheck) fault('late', TOTAL)
  if (filled < MIN_FILL) fault('short', filled)
  const end = Math.floor(got + 1e-6)
  if (!stops.length && end < ENOUGH) fault('thin', TOTAL)
  return { minutes, stops, ok: !stops.length, got: end, awake: Math.round(awake) }
}

const R = (cond: Cond, title: string, about: string, tip: string, hint: boolean): Round => ({ cond, title, about, tip, hint })
export const SETS: Round[][] = [
  [
    R('new', 'A new topic', 'Today you start fractions. It is new for the class.', 'Start from what they know. Talk short, show one, then let them try.', true),
    R('lunch', 'After lunch', 'It is just after lunch and the class is sleepy.', 'Sleepy pupils cannot listen for long. Make them do something soon.', true),
    R('books', 'Only five books', 'The exercises are in the book, and you have only five books for twelve pupils.', 'Think about which work needs a book for each pupil.', true),
    R('badly', 'Yesterday went badly', 'Yesterday most of them got it wrong.', '', false),
  ],
  [
    R('books', 'Five books, twelve pupils', 'Today’s story is in the reader, and you have only five readers.', 'Think about which work needs a book for each pupil.', true),
    R('new', 'Something new: measuring', 'Today you start measuring in centimetres. They have not done it in class.', 'Start from what they know. Talk short, show one, then let them try.', true),
    R('badly', 'A hard day yesterday', 'Yesterday’s sums came back mostly wrong.', 'Go back to the mistake. Show it again before they work alone.', true),
    R('lunch', 'Hot afternoon', 'It is a warm afternoon after lunch. Heads are heavy.', '', false),
  ],
]

/** every English sentence a player can see */
export const STR = {
  faults: {
    nostart: 'At the start: straight into something new. They have nothing to connect it to.',
    restart: 'At the start: yesterday’s mistake is still in their heads. Start by looking at it.',
    drift: 'Minute {m}: still listening and not doing. Many of them have drifted.',
    sleepy: 'Minute {m}: after lunch, that is too long to sit. Heads are going down.',
    copying: 'Minute {m}: they are copying. Hands move, but heads rest.',
    cold: 'Minute {m}: they cannot try yet. Nothing has been explained or shown.',
    unseen: 'Minute {m}: “What do we do?” Nobody has watched one being done.',
    soon: 'Minute {m}: alone too soon. Yesterday’s mistake comes straight back.',
    books: 'Minute {m}: only five pupils have a book. The others wait.',
    closed: 'Minute {m}: you already closed the lesson. Bags are packed.',
    late: 'You taught something after the last check. Did they get that part? You do not know.',
    nopractice: 'The bell rings. They listened to you, but they never tried it.',
    nocheck: 'The bell rings. Who understood? You will find out tomorrow. Too late.',
    early: 'You checked before they had tried it. Check after they try.',
    thin: 'Only {n} of 12 got it. Give more of the time to trying.',
    short: 'The plan stops at minute {m}. Then they sit with nothing to do.',
  } as Record<Fault, string>,
  lessons: 'Lessons',
  good: 'They started, saw one, tried it, and you found out who understood.',
  ui: {
    filled: '{n} of {max} minutes', bell: 'Ring the bell', clear: 'Start again', min: '{n} min', remove: 'Take out: {c}, {n} minutes', add: 'Add: {c}, {n} minutes', full: 'No room for that. Take a card out first.', once: 'You already have that card on the strip.',
    empty: 'Tap cards to fill the lesson.', minute: 'Minute {m}', awake: 'Awake', got: 'Got it', count: '{n} of 12', nothing: 'Nothing planned', plan: 'Your lesson', cards: 'Lesson cards',
    intro1: 'You have 40 minutes and one class. Put cards on the strip in the order you will teach.', intro2: 'Ring the bell to watch the lesson. Open eyes are listening. Light bulbs mean they understand.',
    intro4: 'Last lesson. No tips this time.', again: 'Change the plan and ring the bell once more.',
  },
  short: { recall: 'Remember yesterday', tell: 'Tell', long: 'Long talk', show: 'Show one', together: 'Together', alone: 'Alone', pairs: 'Pairs', check: 'Check', copy: 'Copy', close: 'Close lesson' } as Record<Id, string>,
  rows: { first: 'Worked the first time. {n} of 12 understood.', second: 'Worked after one change. {n} of 12 understood.' },
  report: {
    t4: 'Four lessons that flowed.', tn: '{n} of 4 lessons worked.', t0: 'The bell won today.',
    subNew: 'You can now become a clock. Hold it outside and the seasons hurry.', subHas: 'A lesson is a path, not a speech.', sub0: 'Make two lessons work and you can keep the clock shape.',
    line: 'Start from what they know, talk short, show one, let them try, and check before the end.',
    tryIt: 'Tomorrow, plan one quick check ten minutes before the bell: one question that every pupil answers by showing fingers or a slate.',
    again: 'New lessons',
  },
}
