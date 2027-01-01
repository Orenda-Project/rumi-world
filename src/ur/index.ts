// One file per room, merged here. Keys are the exact English sentences used in the code.
import world from './world.ts'
import three from './three.ts'
import forty from './forty.ts'
export const UR: Record<string, string> = { ...world, ...three, ...forty }
