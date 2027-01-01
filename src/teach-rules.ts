// Teach Rumi: a pupil builds a rule only from the cards it is shown. Nothing about the rule is scripted. No rendering here.
export interface Card { id: string; pic: string; name: string; f: Record<string, string> }
/** say[value] = [what the rule says, why a good card is turned away because of it].
 *  edge = the border of the idea: invisible to the pupil until a near “not this” card makes it notice. */
export interface Feature { id: string; say: Record<string, [string, string]>; edge?: boolean }
export interface Concept { id: string; name: string; thing: string; features: Feature[]; defining: Record<string, string>; yes: Card[]; no: Card[]; test: Card[] }
export interface Need { f: string; v: string }
export type Rule = Need[]

export const truth = (c: Concept, card: Card) => Object.entries(c.defining).every(([f, v]) => card.f[f] === v)
export const accepts = (rule: Rule, card: Card) => rule.every((n) => card.f[n.f] === n.v)
/** keep everything the “yes” cards share; a “not this” card that this still lets in shows which border matters */
export function learn(c: Concept, yes: Card[], no: Card | null): Rule {
  const shared = (f: Feature) => yes.length > 0 && yes.every((y) => y.f[f.id] === yes[0].f[f.id])
  const rule: Rule = c.features.filter((f) => !f.edge && shared(f)).map((f) => ({ f: f.id, v: yes[0].f[f.id] }))
  if (no && accepts(rule, no)) for (const f of c.features) if (f.edge && shared(f) && no.f[f.id] !== yes[0].f[f.id]) rule.push({ f: f.id, v: yes[0].f[f.id] })
  return rule
}
export const phrase = (c: Concept, n: Need) => c.features.find((f) => f.id === n.f)!.say[n.v][0]
export interface Mark { card: Card; said: boolean; right: boolean; why: string; need: number }
/** sort the new cards by the rule, and explain each mistake from the rule itself */
export function sort(c: Concept, rule: Rule): Mark[] {
  return c.test.map((card) => {
    const said = accepts(rule, card), is = truth(c, card); let why = '', need = -1
    if (said !== is) {
      if (is) { need = rule.findIndex((n) => card.f[n.f] !== n.v); why = c.features.find((f) => f.id === rule[need].f)!.say[rule[need].v][1] }
      else { const f = c.features.find((f) => c.defining[f.id] !== undefined && card.f[f.id] !== c.defining[f.id])!; why = f.say[c.defining[f.id]][1] }
    }
    return { card, said, right: said === is, why, need }
  })
}
export const allRight = (marks: Mark[]) => marks.every((m) => m.right)
export const TRIES = 2

type F = Record<string, string>
const C = (id: string, pic: string, name: string, f: F): Card => ({ id, pic, name, f })
// ---- shapes: pic = shape|colour|size|turn
const tri = (id: string, name: string, colour: string, size: string, turn: string, kind: 'equal' | 'uneven' | 'open') => C(id, `tri${kind === 'equal' ? '' : kind}|${colour}|${size}|${turn}`, name, { sides: '3', colour, size, turn, even: kind === 'uneven' ? 'n' : 'y', closed: kind === 'open' ? 'n' : 'y' })
const quad = (id: string, name: string, kind: 'square' | 'slant' | 'rect', colour: string, size: string, turn: string) => C(id, `${kind}|${colour}|${size}|${turn}`, name, { equal: kind === 'rect' ? 'n' : 'y', colour, size, turn, corners: kind === 'slant' ? 'n' : 'y' })
const pie = (id: string, name: string, shape: string, cut: string, parts: string, equal: string, paint = 'a') => C(id, `pie|${shape}|${cut}|${parts}|${equal}|${paint}`, name, { shape, cut, parts, equal })
const num = (n: number) => C('n' + n, `num|${n}`, String(n), { last: String(n % 10), digits: String(String(n).length), pairs: n % 2 ? 'n' : 'y' })
const live = (id: string, emoji: string, name: string, moves: string, legs: string, green: string, alive: string) => C(id, `emoji|${emoji}`, name, { moves, legs, green, alive })
const bug = (id: string, kind: string, name: string, legs: number, flies: string, bones = 'n') => C(id, `bug|${kind}`, name, { six: legs === 6 ? 'y' : 'n', flies, bones })
const beast = (id: string, emoji: string, name: string, four: string, home: string, milk: string) => C(id, `emoji|${emoji}`, name, { four, home, milk })
const words = (id: string, text: string, about: string, short: string, whole: string) => C(id, 'words', text, { about, short, whole })

const colourSay = (thing: 'triangle' | 'square'): Record<string, [string, string]> => ({ red: ['it is red', thing === 'triangle' ? 'All your “yes” cards were red, so it thinks a triangle must be red.' : 'All your “yes” cards were red, so it thinks a square must be red.'] })
export const CONCEPTS: Concept[] = [
  {
    id: 'triangle', name: 'Triangle', thing: 'a triangle',
    features: [
      { id: 'sides', say: { '3': ['it has 3 straight sides', 'It looks for 3 straight sides.'] } },
      { id: 'closed', edge: true, say: { y: ['it is closed, with no gap', 'No “not this” card showed it a gap, so it lets an open shape in.'] } },
      { id: 'colour', say: colourSay('triangle') },
      { id: 'size', say: { big: ['it is big', 'All your “yes” cards were big, so it thinks a small one cannot be a triangle.'], small: ['it is small', 'All your “yes” cards were small, so it thinks a big one cannot be a triangle.'] } },
      { id: 'turn', say: { up: ['it points up', 'All your “yes” cards pointed up, so it thinks a turned one is not a triangle.'] } },
      { id: 'even', say: { y: ['its sides are the same length', 'All your “yes” cards had equal sides, so it turns other triangles away.'], n: ['its sides are not all equal', 'None of your “yes” cards had all sides equal, so it turns that one away.'] } },
    ],
    defining: { sides: '3', closed: 'y' },
    yes: [tri('a', 'Red, big', 'red', 'big', 'up', 'equal'), tri('b', 'Red, small', 'red', 'small', 'up', 'equal'), tri('c', 'Red, thin', 'red', 'big', 'up', 'uneven'), tri('d', 'Blue, upside down', 'blue', 'big', 'down', 'equal'), tri('e', 'Green, on its side', 'green', 'small', 'side', 'uneven'), tri('f', 'Yellow, thin', 'yellow', 'small', 'up', 'uneven')],
    no: [C('sq', 'square|red|big|flat', 'Square', { sides: '4', colour: 'red', size: 'big', turn: 'up', even: 'y', closed: 'y' }), C('o', 'circle|red|big|flat', 'Circle', { sides: '0', colour: 'red', size: 'big', turn: 'up', even: 'y', closed: 'y' }), tri('gap', 'Open shape', 'blue', 'big', 'up', 'open')],
    test: [tri('t1', 'Blue, thin', 'blue', 'small', 'up', 'uneven'), tri('t2', 'Green, upside down', 'green', 'big', 'down', 'equal'), C('t3', 'square|blue|big|flat', 'Square', { sides: '4', colour: 'blue', size: 'big', turn: 'up', even: 'y', closed: 'y' }), tri('t4', 'Yellow, on its side', 'yellow', 'big', 'side', 'uneven'), tri('t5', 'Open shape', 'red', 'big', 'up', 'open'), tri('t6', 'Red, small, turned', 'red', 'small', 'down', 'equal')],
  },
  {
    id: 'living', name: 'Living thing', thing: 'a living thing',
    features: [
      { id: 'moves', say: { y: ['it moves from place to place', 'All your “yes” cards moved, so it thinks a living thing must move.'], n: ['it stays in one place', 'None of your “yes” cards moved, so it thinks a living thing cannot move.'] } },
      { id: 'legs', say: { y: ['it has legs', 'All your “yes” cards had legs, so it thinks a living thing needs legs.'], n: ['it has no legs', 'None of your “yes” cards had legs, so it turns legs away.'] } },
      { id: 'green', say: { y: ['it is green', 'All your “yes” cards were green, so it thinks a living thing must be green.'], n: ['it is not green', 'None of your “yes” cards was green, so it turns green things away.'] } },
      { id: 'alive', edge: true, say: { y: ['it grows and needs water', 'No “not this” card showed it a thing that cannot grow, so it lets that in.'] } },
    ],
    defining: { alive: 'y' },
    yes: [live('dog', '🐕', 'Dog', 'y', 'y', 'n', 'y'), live('cat', '🐈', 'Cat', 'y', 'y', 'n', 'y'), live('hen', '🐔', 'Hen', 'y', 'y', 'n', 'y'), live('plant', '🌱', 'Young plant', 'n', 'n', 'y', 'y'), live('fish', '🐟', 'Fish', 'y', 'n', 'n', 'y'), live('tree', '🌳', 'Tree', 'n', 'n', 'y', 'y')],
    no: [live('car', '🚗', 'Car', 'y', 'n', 'n', 'n'), live('ball', '⚽', 'Ball', 'n', 'n', 'n', 'n'), live('book', '📗', 'Green book', 'n', 'n', 'y', 'n')],
    test: [live('sun', '🌻', 'Sunflower', 'n', 'n', 'n', 'y'), live('frog', '🐸', 'Frog', 'y', 'y', 'y', 'y'), live('robot', '🤖', 'Toy robot', 'y', 'y', 'n', 'n'), live('cactus', '🌵', 'Cactus', 'n', 'n', 'y', 'y'), live('bus', '🚌', 'Bus', 'y', 'n', 'n', 'n'), live('snail', '🐌', 'Snail', 'y', 'n', 'n', 'y')],
  },
  {
    id: 'even', name: 'Even number', thing: 'an even number',
    features: [
      { id: 'last', say: { '2': ['it ends in 2', 'All your “yes” cards ended in 2, so it thinks an even number must end in 2.'] } },
      { id: 'digits', say: { '2': ['it has 2 digits', 'All your “yes” cards had 2 digits, so it turns other sizes away.'] } },
      { id: 'pairs', edge: true, say: { y: ['it makes pairs with none left over', 'No “not this” card showed it a number with one left over, so it lets that in.'] } },
    ],
    defining: { pairs: 'y' },
    yes: [num(2), num(12), num(22), num(40), num(60), num(146)],
    no: [num(15), num(7), num(101)],
    test: [num(4), num(23), num(50), num(9), num(118), num(36)],
  },
  {
    id: 'half', name: 'One half', thing: 'one half',
    features: [
      { id: 'parts', say: { '2': ['it is cut in 2, with 1 part painted', 'It looks for 2 parts with 1 painted.'] } },
      { id: 'equal', edge: true, say: { y: ['the 2 parts are equal', 'No “not this” card showed it unequal parts, so it lets them in.'] } },
      { id: 'shape', say: { circle: ['it is a circle', 'All your “yes” cards were circles, so it thinks one half must be a circle.'] } },
      { id: 'cut', say: { lr: ['the cut goes from top to bottom', 'All your “yes” cards were cut from top to bottom, so it turns other cuts away.'] } },
    ],
    defining: { parts: '2', equal: 'y' },
    yes: [pie('a', 'Circle', 'circle', 'lr', '2', 'y'), pie('b', 'Circle, cut across', 'circle', 'tb', '2', 'y'), pie('c', 'Circle, right side', 'circle', 'lr', '2', 'y', 'b'), pie('d', 'Square', 'square', 'lr', '2', 'y'), pie('e', 'Long box, cut across', 'rect', 'tb', '2', 'y'), pie('f', 'Square, corner cut', 'square', 'diag', '2', 'y')],
    no: [pie('q', 'Four parts', 'square', 'lr', '4', 'y'), pie('w', 'All painted', 'circle', 'lr', '1', 'y'), pie('u', 'Unequal parts', 'circle', 'lr', '2', 'n')],
    test: [pie('t1', 'Square, cut across', 'square', 'tb', '2', 'y'), pie('t2', 'Long box', 'rect', 'lr', '2', 'y'), pie('t3', 'Unequal square', 'square', 'lr', '2', 'n'), pie('t4', 'Triangle', 'triangle', 'lr', '2', 'y'), pie('t5', 'Quarter circle', 'circle', 'lr', '4', 'y'), pie('t6', 'Circle, bottom', 'circle', 'tb', '2', 'y', 'b')],
  },
  {
    id: 'square', name: 'Square', thing: 'a square',
    features: [
      { id: 'equal', say: { y: ['it has 4 equal sides', 'It looks for 4 equal sides.'] } },
      { id: 'corners', edge: true, say: { y: ['its corners are square corners', 'No “not this” card showed it slanted corners, so it lets them in.'] } },
      { id: 'colour', say: colourSay('square') },
      { id: 'size', say: { big: ['it is big', 'All your “yes” cards were big, so it thinks a small one cannot be a square.'], small: ['it is small', 'All your “yes” cards were small, so it thinks a big one cannot be a square.'] } },
      { id: 'turn', say: { flat: ['it sits flat', 'All your “yes” cards sat flat, so it thinks a turned one is not a square.'] } },
    ],
    defining: { equal: 'y', corners: 'y' },
    yes: [quad('a', 'Red, big', 'square', 'red', 'big', 'flat'), quad('b', 'Red, small', 'square', 'red', 'small', 'flat'), quad('c', 'Red, middle', 'square', 'red', 'mid', 'flat'), quad('d', 'Blue, on a corner', 'square', 'blue', 'big', 'tilt'), quad('e', 'Green, on a corner', 'square', 'green', 'small', 'tilt'), quad('f', 'Yellow, big', 'square', 'yellow', 'big', 'flat')],
    no: [quad('r', 'Long rectangle', 'rect', 'red', 'big', 'flat'), C('t', 'tri|red|big|up', 'Triangle', { equal: 'n', colour: 'red', size: 'big', turn: 'flat', corners: 'n' }), quad('s', 'Slanted shape', 'slant', 'red', 'big', 'flat')],
    test: [quad('t1', 'Blue, small', 'square', 'blue', 'small', 'flat'), quad('t2', 'Slanted shape', 'slant', 'blue', 'big', 'flat'), quad('t3', 'Yellow, on a corner', 'square', 'yellow', 'small', 'tilt'), quad('t4', 'Long rectangle', 'rect', 'green', 'big', 'flat'), quad('t5', 'Green, big', 'square', 'green', 'big', 'flat'), quad('t6', 'Red, on a corner', 'square', 'red', 'mid', 'tilt')],
  },
  {
    id: 'insect', name: 'Insect', thing: 'an insect',
    features: [
      { id: 'bones', say: { n: ['it has no bones', 'It looks for an animal with no bones.'] } },
      { id: 'six', edge: true, say: { y: ['it has 6 legs', 'No “not this” card showed it a boneless animal without 6 legs, so it lets that in.'] } },
      { id: 'flies', say: { y: ['it can fly', 'All your “yes” cards could fly, so it thinks an insect must fly.'], n: ['it cannot fly', 'None of your “yes” cards could fly, so it turns flying ones away.'] } },
    ],
    defining: { six: 'y', bones: 'n' },
    yes: [bug('bee', 'bee', 'Bee', 6, 'y'), bug('but', 'butterfly', 'Butterfly', 6, 'y'), bug('lady', 'ladybird', 'Ladybird', 6, 'y'), bug('ant', 'ant', 'Worker ant', 6, 'n'), bug('mos', 'mosquito', 'Mosquito', 6, 'y'), bug('flea', 'flea', 'Flea', 6, 'n')],
    no: [bug('bird', 'bird', 'Bird', 2, 'y', 'y'), bug('bat', 'bat', 'Bat', 2, 'y', 'y'), bug('spider', 'spider', 'Spider', 8, 'n')],
    test: [bug('t1', 'grasshopper', 'Grasshopper', 6, 'y'), bug('t2', 'scorpion', 'Small scorpion', 8, 'n'), bug('t3', 'louse', 'Head louse', 6, 'n'), bug('t4', 'dragonfly', 'Dragonfly', 6, 'y'), bug('t5', 'centipede', 'Centipede', 30, 'n'), bug('t6', 'beetle', 'Beetle', 6, 'y')],
  },
  {
    id: 'mammal', name: 'Mammal', thing: 'a mammal',
    features: [
      { id: 'milk', edge: true, say: { y: ['its babies drink mother’s milk', 'No “not this” card showed it an animal without milk for its babies, so it lets that in.'] } },
      { id: 'four', say: { y: ['it has 4 legs', 'All your “yes” cards had 4 legs, so it thinks a mammal must have 4 legs.'] } },
      { id: 'home', say: { land: ['it lives on land', 'All your “yes” cards lived on land, so it turns others away.'] } },
    ],
    defining: { milk: 'y' },
    yes: [beast('cow', '🐄', 'Cow', 'y', 'land', 'y'), beast('dog', '🐕', 'Dog', 'y', 'land', 'y'), beast('goat', '🐐', 'Goat', 'y', 'land', 'y'), beast('sheep', '🐑', 'Sheep', 'y', 'land', 'y'), beast('whale', '🐋', 'Whale', 'n', 'water', 'y'), beast('cat', '🐈', 'Cat', 'y', 'land', 'y')],
    no: [beast('hen', '🐔', 'Hen', 'n', 'land', 'n'), beast('fish', '🐟', 'Fish', 'n', 'water', 'n'), beast('lizard', '🦎', 'Lizard', 'y', 'land', 'n')],
    test: [beast('t1', '🐎', 'Horse', 'y', 'land', 'y'), beast('t2', '🐢', 'Tortoise', 'y', 'land', 'n'), beast('t3', '🐬', 'Dolphin', 'n', 'water', 'y'), beast('t4', '🧍', 'Person', 'n', 'land', 'y'), beast('t5', '🦆', 'Duck', 'n', 'water', 'n'), beast('t6', '🦇', 'Bat', 'n', 'air', 'y')],
  },
  {
    id: 'sentence', name: 'Sentence', thing: 'a sentence',
    features: [
      { id: 'whole', edge: true, say: { y: ['it tells a whole idea', 'No “not this” card showed it words that stop halfway, so it lets them in.'] } },
      { id: 'about', say: { cat: ['it is about a cat', 'All your “yes” cards were about a cat, so it turns other ideas away.'], other: ['it is not about a cat', 'None of your “yes” cards had a cat, so it turns the cat away.'] } },
      { id: 'short', say: { y: ['it is short', 'All your “yes” cards were short, so it thinks a long one is not a sentence.'] } },
    ],
    defining: { whole: 'y' },
    yes: [words('a', 'The cat sleeps.', 'cat', 'y', 'y'), words('b', 'The cat runs.', 'cat', 'y', 'y'), words('c', 'A cat jumped.', 'cat', 'y', 'y'), words('d', 'We went to school early today.', 'other', 'n', 'y'), words('e', 'Birds fly.', 'other', 'y', 'y'), words('f', 'My mother makes very good tea.', 'other', 'n', 'y')],
    no: [words('x', 'Under the old tree near our house.', 'other', 'n', 'n'), words('y', 'A cat on the mat.', 'cat', 'y', 'n'), words('z', 'The big red.', 'other', 'y', 'n')],
    test: [words('t1', 'The baby cried all night long.', 'other', 'n', 'y'), words('t2', 'The boy in the red cap.', 'other', 'n', 'n'), words('t3', 'Rain fell.', 'other', 'y', 'y'), words('t4', 'The cat drank all of the milk.', 'cat', 'n', 'y'), words('t5', 'Her new blue.', 'other', 'y', 'n'), words('t6', 'I like mangoes.', 'other', 'y', 'y')],
  },
]
export const SETS = [['triangle', 'living', 'even', 'half'], ['square', 'insect', 'mammal', 'sentence']]
export const concept = (id: string) => CONCEPTS.find((c) => c.id === id)!

export const TEXT = {
  pupil: 'Little Rumi', rounds: 'Ideas',
  ask: 'Teach: {thing}', pickYes: 'Pick 3 cards. Each one IS {thing}.', pickNo: 'Pick 1 card that is NOT {thing}.', teach: 'Teach Little Rumi', back: 'Start again',
  rule: 'So it is {thing} if:', anything: 'it can be anything at all', test: 'Show new cards', yes: 'Yes', no: 'No', right: 'Right', wrong: 'Wrong', tapWhy: 'Tap a marked card to see why.',
  repair: 'Change one card', takeOut: 'Tap the card you want to change.', putIn: 'Now pick the new card.', again: 'Test again', next: 'Next idea', finish: 'See how it went', notThis: 'NOT', got: 'All 6 right.',
  intro1: 'This is Little Rumi. It knows nothing yet. It learns only from the cards you show.',
  intro2: 'Show 3 cards that are the thing, and 1 that is not. Then it sorts new cards.',
  hint: ['Make your 3 cards as different from each other as you can.', 'A good “not this” card is almost right, but not quite.', 'What do your 3 cards share by chance? Little Rumi will think that matters.'],
  last: 'Last idea. No help this time.',
  good: ['Your cards were different, so only what matters was left.', 'Your “not this” card showed where the idea stops.', 'Little Rumi got every new card. Your examples did that.', 'Different “yes” cards and a close “not this” card.'],
  bad: 'Little Rumi only copied what your cards showed.',
}
export const REPORT = {
  four: 'Little Rumi got all four ideas.', some: 'Little Rumi got {n} of 4 ideas.', none: 'The examples led it the wrong way.',
  isNew: 'You can now become a light bulb. Carry your idea around the planet.', has: 'Pupils learn the rule that your examples show.', not: 'Get two ideas right and you can keep the bulb shape.',
  line: 'Examples that look alike teach a rule that is too narrow. A close “not this” example shows where the idea ends.',
  tryIt: 'For your next new idea, draw three examples that look very different. Then draw one that is almost right but is not, and ask the class why.',
  again: 'New ideas', rowFirst: 'Right the first time.', rowSecond: 'Right after changing one card.', rowNo: 'The examples did not show the whole rule yet.',
}
/** every English sentence a player can see, for the Urdu check */
export function strings(): string[] {
  const out: string[] = [...Object.values(TEXT).flat(), ...Object.values(REPORT)]
  for (const c of CONCEPTS) { out.push(c.name, c.thing); for (const f of c.features) for (const s of Object.values(f.say)) out.push(...s); for (const k of [...c.yes, ...c.no, ...c.test]) if (!/^\d+$/.test(k.name)) out.push(k.name) }
  return [...new Set(out)]
}
