// One file per room, merged here. Keys are the exact English sentences used in the code.
import games from './games.ts'
import folk from './folk.ts'
import world from './world.ts'
export const UR: Record<string, string> = { ...world, ...folk, ...games }
