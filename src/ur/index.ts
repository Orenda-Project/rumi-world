// One file per room, merged here. Keys are the exact English sentences used in the code. The planet's own words win when two files disagree.
import folk from './folk.ts'
import games from './games.ts'
import glide from './glide.ts'
import shape from './shape.ts'
import world from './world.ts'
export const PARTS: Record<string, Record<string, string>> = { glide, shape, games, folk, world }
export const UR: Record<string, string> = Object.assign({}, ...Object.values(PARTS))
