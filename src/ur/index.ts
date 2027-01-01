// One file per room, merged here. Keys are the exact English sentences used in the code.
import world from './world.ts'
import calm from './calm.ts'
import better from './better.ts'
export const UR: Record<string, string> = { ...world, ...calm, ...better }
