// Better Than "Good": the pupils' work, what can be said about it, and what each sentence does to it. No drawing here.
export type Kind = 'sentence' | 'plant' | 'sum' | 'story' | 'line' | 'map' | 'graph' | 'reason'
/** what a sentence does to the work */
export type Effect = 'praise' | 'mark' | 'neat' | 'doit' | 'all' | 'next'
export interface Part { id: string; name: string; /** why this already works; missing when it does not */ good?: string; /** why it does not work yet */ no?: string; /** why changing it is not the best next step */ other?: string }
export interface Opt { k: Effect; t: string }
export interface Work { who: string; kind: Kind; goal: string; parts: Part[]; gap: string; say: Opt[]; /** the words on the page, before and after */ text: Record<string, string>; done: string }

const say = (praise: string, other: Effect, vague: string, doit: string, all: string, next: string): Opt[] =>
  [{ k: 'next', t: next }, { k: 'praise', t: praise }, { k: other, t: vague }, { k: 'doit', t: doit }, { k: 'all', t: all }]

export const WORKS: Work[][] = [
  [
    { who: 'Lulu', kind: 'sentence', goal: 'Goal: end the sentence with a full stop.', gap: 'end',
      text: { first: 'The goat', rest: 'can jump high', stop: '.' },
      parts: [
        { id: 'first', name: 'the first words', good: 'Yes. It starts by telling us who: the goat.', other: 'The start is already right.' },
        { id: 'rest', name: 'the words', good: 'Yes. We know what the goat can do.', other: 'The words make sense. Look at the goal again.' },
        { id: 'end', name: 'the end of the line', no: 'Look at the goal. Something is missing here.' },
        { id: 'art', name: 'the drawing', no: 'The drawing is not finished, and it is not the goal.', other: 'Colour is nice, but the goal asks for a full stop.' }],
      say: say('Good work!', 'neat', 'Write more neatly.', 'Give it here. I will put the full stop.', 'Colour the goat, write bigger, space your words and add a full stop.', 'Your idea is clear. Read it aloud, and put a full stop where your voice stops.'),
      done: 'The full stop is there, and Lulu knows how to find its place.' },
    { who: 'Mino', kind: 'plant', goal: 'Goal: draw a plant and label its parts.', gap: 'labels',
      text: { flower: 'flower', leaf: 'leaf', stem: 'stem', root: 'root' },
      parts: [
        { id: 'leaves', name: 'stem and leaves', good: 'Yes. The stem and leaves are easy to see.', other: 'The drawing is clear. Look at the goal again.' },
        { id: 'roots', name: 'roots', good: 'Yes. You drew the roots under the soil. Many forget them.', other: 'The roots are fine. Look at the goal again.' },
        { id: 'labels', name: 'the empty space for names', no: 'There are no names here yet.' },
        { id: 'flower', name: 'flower', no: 'The flower is not finished: it has no colour.', other: 'Colour is nice, but the goal asks for names.' }],
      say: say('Very nice drawing!', 'mark', 'Six out of ten.', 'Give me the pencil. I will write the names.', 'Colour it, draw soil, make it bigger, add a sun and write names.', 'Your plant has all its parts. Now write each name and draw a line to it.'),
      done: 'A drawing with names shows what Mino knows.' },
    { who: 'Zip', kind: 'sum', goal: 'Goal: solve it and show your steps.', gap: 'steps',
      text: { sum: '27 + 15 =', answer: '42', one: '7 + 5 = 12', two: '20 + 10 = 30', three: '30 + 12 = 42' },
      parts: [
        { id: 'sum', name: 'the question', good: 'Yes. You copied the question correctly.', other: 'The question is right. Look at the goal again.' },
        { id: 'answer', name: 'the answer', good: 'Yes. 42 is correct.', other: 'The answer is already right. Look at the goal again.' },
        { id: 'steps', name: 'the space for steps', no: 'No steps are written here yet.' },
        { id: 'smudge', name: 'the crossed out number', no: 'Crossing out is fine, but it is not a strength.', other: 'A clean page is nice, but we still cannot see the steps.' }],
      say: say('Well done!', 'mark', 'Eight out of ten.', 'Watch. I will write the steps for you.', 'No crossing out, write the date, underline the answer and show steps.', '42 is correct. Now write how you got it: first the ones, then the tens.'),
      done: 'Now we can see how Zip thinks, not only the answer.' },
    { who: 'Tara', kind: 'story', goal: 'Goal: start a story so we can see the place.', gap: 'place',
      text: { open: 'One day', mid: 'I went to', place: 'a place.', after: 'the river. Ducks splashed.', tail: 'It was fun.' },
      parts: [
        { id: 'open', name: 'the first two words', good: 'Yes. We know a story is starting.', other: 'The opening works. Look at the goal again.' },
        { id: 'mid', name: 'the middle words', good: 'Yes. We know who the story is about.', other: 'These words are clear. Look at the goal again.' },
        { id: 'place', name: 'the place', no: 'We cannot see this place yet.' },
        { id: 'smudge', name: 'the ink spot', no: 'The spot is an accident, not a strength.', other: 'Clean paper is nice, but we still cannot see the place.' }],
      say: say('Great story!', 'neat', 'Make it neat.', 'I will write a better first line for you.', 'Add a place, people, feelings, longer sentences and no ink spots.', '“One day” pulls us in. Now name the place and one thing you saw there.'),
      done: 'One detail, and the reader can see the place.' },
  ],
  [
    { who: 'Nim', kind: 'line', goal: 'Goal: measure the line and write the unit.', gap: 'unit',
      text: { label: 'Length =', num: '7', unit: 'cm' },
      parts: [
        { id: 'zero', name: 'the start of the ruler', good: 'Yes. The line starts at 0 on the ruler.', other: 'The start is right. Look at the goal again.' },
        { id: 'num', name: 'the number', good: 'Yes. 7 is the correct reading.', other: 'The number is right. Look at the goal again.' },
        { id: 'unit', name: 'after the number', no: '7 what? Nothing is written after it.' },
        { id: 'label', name: 'the crooked word', no: 'This word is crooked. It is not a strength yet.', other: 'A straight word is nice, but the goal asks for the unit.' }],
      say: say('Correct! Good!', 'neat', 'Write more neatly.', 'I will write “cm” for you.', 'Write straight, write bigger, draw the line darker and add the unit.', 'You started at 0 and read 7. Now say 7 of what, and write the unit.'),
      done: '“7 cm” can be understood by anyone.' },
    { who: 'Gul', kind: 'map', goal: 'Goal: make a key so others can read your map.', gap: 'key',
      text: { key: 'Key', school: 'school', tree: 'tree', river: 'river' },
      parts: [
        { id: 'river', name: 'the river and road', good: 'Yes. The river and the road are easy to follow.', other: 'These are clear. Look at the goal again.' },
        { id: 'trees', name: 'the trees', good: 'Yes. Every tree has the same sign.', other: 'The signs are good. Look at the goal again.' },
        { id: 'key', name: 'the empty key box', no: 'The box is still empty.' },
        { id: 'school', name: 'the school', no: 'The school is drawn crooked. It is not a strength yet.', other: 'A straight school is nice, but readers still cannot read the signs.' }],
      say: say('Beautiful map!', 'mark', 'Seven out of ten.', 'I will fill the key for you.', 'Colour it all, use a ruler, add north, draw houses and fill the key.', 'Your signs are the same each time. Now draw each one in the key with its name.'),
      done: 'Now a stranger could read Gul’s map.' },
    { who: 'Kiki', kind: 'graph', goal: 'Goal: draw a graph and name both axes.', gap: 'axes',
      text: { title: 'Fruit we like', a: 'mango', b: 'banana', c: 'apple', side: 'children', bottom: 'fruit' },
      parts: [
        { id: 'bars', name: 'the bars', good: 'Yes. Each bar stops at the right number.', other: 'The bars are right. Look at the goal again.' },
        { id: 'scale', name: 'the numbers at the side', good: 'Yes. The numbers go up in equal steps.', other: 'The numbers are right. Look at the goal again.' },
        { id: 'axes', name: 'the empty places for axis names', no: 'There is no name here yet.' },
        { id: 'title', name: 'the crooked title', no: 'The title is crooked. It is not a strength yet.', other: 'A straight title is nice, but we still do not know what the axes show.' }],
      say: say('Good graph!', 'neat', 'Use a ruler next time.', 'I will write the names for you.', 'Colour the bars, use a ruler, write bigger and name the axes.', 'Your bars are right. Now write what the side counts and what the bottom shows.'),
      done: 'The graph now says what it is counting.' },
    { who: 'Bobo', kind: 'reason', goal: 'Goal: answer the question and say why.', gap: 'why',
      text: { q: 'Will a stone float or sink?', a: 'It will sink.', why: 'because it is heavy for its size.' },
      parts: [
        { id: 'a', name: 'the answer', good: 'Yes. The stone will sink. That is correct.', other: 'The answer is right. Look at the goal again.' },
        { id: 'q', name: 'the question', good: 'Yes. You copied the whole question, so we know what you answer.', other: 'The question is fine. Look at the goal again.' },
        { id: 'why', name: 'the space after the answer', no: 'The reason is not here yet.' },
        { id: 'art', name: 'the drawing', no: 'The drawing is not finished, and it does not give a reason.', other: 'Colour is nice, but the goal asks why.' }],
      say: say('Correct! Well done!', 'mark', 'Five out of ten.', 'I will write the reason for you.', 'Write longer, draw water, colour the stone, check spelling and say why.', 'Sink is right. Now add “because” and tell what you know about the stone.'),
      done: 'A reason shows what Bobo understands.' },
  ],
]

export const WHY: Record<Effect, string> = {
  praise: 'Kind words, but no next step. The work stays the same.',
  mark: 'A mark says how it went, not what to do next.',
  neat: 'Neater now, but what the goal asks for is still missing.',
  doit: 'The work changed, but the pupil did not learn how.',
  all: 'Too much at once. The pupil does not know where to start.',
  next: 'About the work, one clear step, and the pupil can do it now.',
}
export const REPLY: Record<Effect, string> = { praise: 'Thank you!', mark: 'Oh… is that bad?', neat: 'I made it neat.', doit: 'Okay. You did it.', all: 'So many things…', next: 'I can do that!' }

export const ROOM = {
  desk: 'Works', steps: ['What works', 'One change', 'Say it'], ask1: 'Tap one thing that already works.', ask2: 'Tap the one place where a small change helps most.', ask3: 'What will you say?',
  says: 'Read the goal. Then look at the work.',
  first: 'Good feedback is about the work. First find what already works, so the pupil knows what to keep.',
  second: 'Now find one change. One is enough for today.',
  third: 'Careful. The pupil will do exactly what your words allow.',
  last: 'Last work. No help this time.',
  mark: '{n} out of 10', teacher: 'Teacher', pupil: 'Pupil',
  win4: 'Four works, all better.', winN: '{n} of 4 works got better your way.', win0: 'The work had to wait for the right words.',
  newShape: 'You can now become a pencil. Hold it and walk to draw on the planet.', had: 'Say the next step, not just “Good”.', need: 'Do two works cleanly and you can keep the pencil shape.',
  missed: 'It took more than one try.',
  line: 'Feedback that changes work is about the work, is specific, and gives one step the pupil can take now.',
  tryIt: 'Tomorrow, on one pupil’s work, say one thing that works and one next step. Then wait and watch them do it.',
  again: 'New works', writes: '{who} is writing…',
}
/** a lantern: both taps right the first time, and the useful sentence first */
export const lit = (w: Work, works: string[], changes: string[], says: Effect[]) => works.length === 1 && changes.length === 1 && says.length === 1 && !!w.parts.find((p) => p.id === works[0])?.good && changes[0] === w.gap && says[0] === 'next'
