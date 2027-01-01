// One file per room, merged here. Keys are the exact English sentences used in the code.
import world from './world.ts'
import level from './level.ts'
import teach from './teach.ts'
export const UR: Record<string, string> = { ...world, ...level, ...teach }
