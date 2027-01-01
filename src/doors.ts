// The echo doors of the Crystal Cave. Each door has one question that makes people think; the others need a single word.
export interface Ask { q: string; echo: string[] }
export interface Door { topic: string; asks: Ask[]; best: number; why: string }
const d = (topic: string, best: [string, string[]], yes: [string, string], fact: [string, string], why: string): Door => ({ topic, best: 0, why, asks: [{ q: best[0], echo: best[1] }, { q: yes[0], echo: [yes[1]] }, { q: fact[0], echo: [fact[1]] }] })
export const DOORS: Door[][] = [
  [
    d('A seed in the soil', ['What could we change to help it grow?', ['More sun?', 'Maybe less water.', 'Softer soil!']], ['Is this a seed?', 'Yes.'], ['What is this called?', 'Seed.'], '“What could we change” has many answers. Everybody can try one.'),
    d('7 + 5', ['How did you work it out?', ['I made a ten first.', 'I counted on from 7.', '7 and 3, then 2 more.']], ['Is it 12?', 'Yes.'], ['What is 7 + 5?', '12.'], '“How did you” shows the thinking, not only the answer.'),
    d('The goat ran away', ['Why do you think the goat left?', ['It was hungry.', 'The gate was open!', 'It was lonely.']], ['Was the goat white?', 'Yes.'], ['What was its name?', 'Moti.'], '“Why do you think” asks for a reason, and there is more than one.'),
    d('Ice in a warm cup', ['What will happen, and why?', ['It melts. The cup is warm.', 'It gets smaller first.', 'The water stays cold!']], ['Do you understand?', 'Yes, miss.'], ['Is ice cold?', 'Yes.'], 'Everybody says yes to “Do you understand?”. A guess with a reason shows who really does.'),
  ],
  [
    d('A shape on the board', ['How can you prove it is a triangle?', ['It has three sides.', 'I can count the corners.', 'The sides are straight.']], ['Is it a triangle?', 'Yes.'], ['How many sides?', 'Three.'], '“How can you prove it” asks for the reason behind the answer.'),
    d('Our river', ['What would change if it dried up?', ['No fish.', 'We would walk far for water.', 'The fields would turn yellow.']], ['Is the river long?', 'Yes.'], ['What is it called?', 'Hingol.'], '“What would change if” sends people looking in many directions.'),
    d('Somebody wrote: a quarter is more than a half', ['What were they thinking?', ['4 is more than 2!', 'They looked at the numbers.', 'Maybe they drew it wrong.']], ['Is that right?', 'No.'], ['Who wrote this?', '…'], 'Asking what somebody was thinking turns a mistake into something to explore.'),
    d('12 sweets, 3 children', ['How many ways can we share them?', ['4 each!', 'The small one gets more.', 'Keep 3 for later.']], ['Did you like it?', 'Yes.'], ['How many sweets?', '12.'], '“How many ways” tells everyone that one answer is not the end.'),
  ],
]
/** the cave seen from the side: height of the floor at x; -99 is the deep gap */
export const LEN = 78, POOL = [13, 22], ARCH = [15, 20], LEDGE = 32, UP = 3.7, GAP = [44, 57], GATES = [9.5, 27, 40, 62]
export const floorAt = (x: number) => (x > POOL[0] && x < POOL[1] ? -2.9 + 2.9 * Math.max(0, 1 - Math.min(x - POOL[0], POOL[1] - x) / 1.2) ** 2 : x < LEDGE ? 0 : x > GAP[0] && x < GAP[1] ? -99 : UP)
