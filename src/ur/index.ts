// One file per room, merged here. Keys are the exact English sentences used in the code.
import world from './world.ts'
export const UR: Record<string, string> = { ...world }
import life from './life.ts'; Object.assign(UR, life)
