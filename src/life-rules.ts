// The animals of Rumi World: what they are and how they behave. Pure functions, no rendering.
export interface Kind { id: string; name: string; land: string; does: string; fact: string }
const K = (id: string, land: string, name: string, does: string, fact: string): Kind => ({ id, land, name, does, fact })
export const KINDS: Kind[] = [
  K('rabbit', 'meadow', 'Rabbit', 'Rabbit: it hops about and dives into its burrow.', 'A rabbit’s teeth never stop growing.'),
  K('butterfly', 'meadow', 'Butterfly', 'Butterflies: they dance over the grass by day.', 'Butterflies taste with their feet.'),
  K('bee', 'meadow', 'Honeybee', 'Honeybees: they are busy at the flowers.', 'A honeybee tells her sisters where the flowers are by dancing.'),
  K('bird', 'meadow', 'Bluebird', 'Bluebirds: the flock circles, then lands to peck.', 'Many birds can sense the Earth’s magnetic field to find their way.'),
  K('chicken', 'meadow', 'Hen', 'Hens: they scratch about the farm.', 'A chick starts peeping to its mother before it hatches.'),
  K('cow', 'meadow', 'Cow', 'Cows: they chew and watch you calmly.', 'A cow has one stomach with four parts.'),
  K('sheep', 'meadow', 'Sheep', 'Sheep: they graze close together.', 'Sheep can remember the faces of other sheep for two years.'),
  K('deer', 'forest', 'Deer', 'Deer: they graze between the trees and run if you rush.', 'Most male deer grow a whole new pair of antlers every year.'),
  K('fox', 'forest', 'Fox', 'Fox: it trots after rabbits but never catches one.', 'A fox can hear a mouse moving under the snow.'),
  K('owl', 'forest', 'Owl', 'Owls: they sleep all day and watch all night.', 'An owl cannot move its eyes, so it turns its head.'),
  K('firefly', 'forest', 'Firefly', 'Fireflies: tiny lamps in the night.', 'A firefly’s light gives off almost no heat.'),
  K('penguin', 'snow', 'Penguin', 'Penguins: they waddle in a line and slide on their tummies.', 'An emperor penguin father keeps the egg warm on his feet for two months.'),
  K('seal', 'snow', 'Seal', 'Seals: they flop about and clap.', 'Some seals can sleep with half of their brain awake.'),
  K('snowfox', 'snow', 'Arctic fox', 'Arctic fox: a white fox that is curious about you.', 'An Arctic fox is white in winter and darker in summer.'),
  K('camel', 'desert', 'Camel', 'Camels: a caravan walking over the dunes.', 'A camel’s hump stores fat, not water.'),
  K('lizard', 'desert', 'Lizard', 'Lizards: they bask, then dash away.', 'Many lizards can drop their tail to escape and grow a new one.'),
  K('fennec', 'desert', 'Fennec fox', 'Fennec fox: a tiny fox with very big ears.', 'A fennec fox’s big ears help it lose heat.'),
  K('monkey', 'jungle', 'Monkey', 'Monkeys: they hop from perch to perch.', 'Spider monkeys can hang by their tails.'),
  K('parrot', 'jungle', 'Parrot', 'Parrots: bright and noisy.', 'Parrots can hold food in one foot, like a hand.'),
  K('frog', 'swamp', 'Frog', 'Frogs: they sing together in a chorus.', 'Most frogs do not drink with their mouths. They soak up water through their skin.'),
  K('tiger', 'jungle', 'Tiger', 'Tiger: sleepy and friendly if you stand still.', 'A tiger’s skin is striped, not only its fur.'),
  K('dragonfly', 'swamp', 'Dragonfly', 'Dragonflies: they zip over the water.', 'Dragonflies can fly backwards.'),
  K('croc', 'swamp', 'Crocodile', 'Crocodile: only its eyes show. Snap! Just air.', 'A crocodile cannot stick out its tongue.'),
  K('fish', 'sea', 'Reef fish', 'Reef fish: a school in bright colours.', 'Clownfish can change from male to female.'),
  K('dolphin', 'sea', 'Dolphin', 'Dolphins: they leap out of the waves.', 'Each dolphin has its own whistle, a bit like a name.'),
  K('whale', 'sea', 'Blue whale', 'A blue whale comes up to breathe and blows!', 'A blue whale’s heart weighs about as much as two grown men.'),
  K('turtle', 'sea', 'Turtle', 'Turtles: slow on the sand, quick in the water.', 'For many sea turtles, warm or cool sand decides if a baby is a girl or a boy.'),
  K('crab', 'sea', 'Crab', 'Crabs: they scuttle sideways on the beach.', 'A crab that loses a leg can grow a new one.'),
  K('salamander', 'lava', 'Fire salamander', 'Fire salamanders: their spots glow by the lava.', 'Some salamanders can grow back a lost leg.'),
  K('dragonling', 'lava', 'Baby dragon', 'Baby dragons: they puff warm sparks by the lava.', 'The Komodo dragon is the biggest lizard alive today.'),
  K('skydragon', 'meadow', 'Sky Dragon', 'Look up! The Sky Dragon is passing. It comes only now and then.', 'In old Chinese stories, dragons bring the rain.'),
  K('stardeer', 'meadow', 'Star deer', 'You found the Star Deer! Few ever see it.', 'A reindeer’s eyes turn from gold in summer to blue in winter.'),
  K('pet', 'meadow', 'Puffling', 'The egg hatched! Your Puffling will follow you.', 'Some baby birds follow the first moving thing they see.'),
]
export const EXTRA = {
  growl: 'Grrr! The tiger does not like to be rushed.', calm: 'The tiger blinks at you and lets you stay.',
  leave: 'The birds are flying to the jungle for winter.', back: 'It is spring. The birds are back!',
}

// ---- clock
const hash = (n: number) => { const s = Math.sin(n * 91.7 + 47.3) * 43758.5453; return s - Math.floor(s) }
export { hash }
export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
/** who is awake: 'day' animals sleep at night, 'night' animals sleep by day */
export const asleep = (when: 'day' | 'night' | 'any', night: number) => when === 'day' ? night > 0.6 : when === 'night' ? night < 0.4 : false
/** eggs in spring, hatched in summer, bigger in autumn. `baby` is the size beside a parent (0 = not born) */
export const brood = (s: Season) => ({ eggs: s === 'spring', baby: s === 'spring' ? 0 : s === 'summer' ? 0.48 : s === 'autumn' ? 0.7 : 0.8 })
export const birdsAway = (s: Season) => s === 'winter'
/** the star deer comes out for a short part of the night, in one of `spots` places that changes every day */
export const STAR_FROM = 0.76, STAR_TO = 0.9
export const starDeer = (d: number, day: number, spots: number) => ({ on: d >= STAR_FROM && d < STAR_TO, spot: Math.floor(hash(day) * spots) % spots })

/** the Sky Dragon circles the village for a minute, once every seven; each visit starts somewhere new. SKY_LOOP is the circle's angle from the landing ring */
export const SKY_EVERY = 420, SKY_FOR = 60, SKY_LOOP = 0.36
export const skyDragon = (t: number) => { const k = Math.floor(t / SKY_EVERY), u = t - k * SKY_EVERY; return { on: u < SKY_FOR, u, bearing: hash(k) * 6.283 } }

// ---- wandering: the same path for everybody, because it only depends on the clock
export interface Way { x: number; z: number; moving: boolean }
/** walk to a new point near home, then stand a while. `rest` is the share of each step spent standing */
export function stroll(seed: number, t: number, radius: number, step: number, rest: number, out: Way): Way {
  const u = t / step + hash(seed) * 97, k = Math.floor(u), f = u - k, go = 1 - rest, p = Math.min(1, f / go), e = p * p * (3 - 2 * p)
  const ax = hash(seed + k * 1.31) * 6.283, ar = Math.sqrt(hash(seed + k * 2.17)) * radius, bx = hash(seed + (k + 1) * 1.31) * 6.283, br = Math.sqrt(hash(seed + (k + 1) * 2.17)) * radius
  const x0 = Math.cos(ax) * ar, z0 = Math.sin(ax) * ar
  out.x = x0 + (Math.cos(bx) * br - x0) * e; out.z = z0 + (Math.sin(bx) * br - z0) * e; out.moving = f < go
  return out
}

// ---- reactions
export type Mood = 'calm' | 'flee' | 'come' | 'sleep'
export type Nature = 'shy' | 'curious' | 'still'
export interface Sense { dist: number; speed: number; form: string; sleeping: boolean }
/** what an animal wants, given the player. Nobody is ever hurt: the worst that happens is running off */
export function mood(nature: Nature, s: Sense): Mood {
  if (s.form === 'heart' && s.dist < 9) return 'come'
  if (s.sleeping) return 'sleep'
  if (nature === 'shy' && s.dist < (s.speed > 2 ? 4.2 : 1.9)) return 'flee'
  if (nature === 'curious' && s.dist < 6 && s.dist > 1.8) return 'come'
  return 'calm'
}
/** the megaphone makes them jump */
export const startles = (form: string, dist: number) => form === 'megaphone' && dist < 9

// ---- the chase: a rabbit is always faster than the fox and the burrow always wins
export const RABBIT_RUN = 4.6, FOX_TROT = 2.4, FOX_STOPS = 1.3
export interface P2 { x: number; z: number }
export function toward(p: P2, q: P2, step: number) { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d <= step || d < 1e-6) { p.x = q.x; p.z = q.z; return true } p.x += (dx / d) * step; p.z += (dz / d) * step; return false }
/** one step of the chase. Returns true once the rabbit is safe underground */
export function chaseStep(fox: P2, rabbit: P2, burrow: P2, dt: number): boolean {
  const safe = toward(rabbit, burrow, RABBIT_RUN * dt)
  const d = Math.hypot(rabbit.x - fox.x, rabbit.z - fox.z)
  if (!safe && d > FOX_STOPS) toward(fox, rabbit, Math.min(FOX_TROT * dt, d - FOX_STOPS))
  return safe
}

// ---- the egg: stand beside it for three seconds
export const HATCH = 3
export const warmEgg = (warm: number, dist: number, dt: number) => dist < 1.6 ? warm + dt : Math.max(0, warm - dt * 2)
