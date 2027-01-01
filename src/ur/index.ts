// One file per room, merged here. Keys are the exact English sentences used in the code.
import world from './world.ts'
import shape from './shape.ts'
export const UR: Record<string, string> = { ...world, ...shape }
