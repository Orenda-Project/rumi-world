// The games behind the doors. Each one is loaded when somebody first walks in.
import type * as THREE from 'three'
import type { Room } from './room.ts'
export type RoomClass = new (env: THREE.Texture, color: string, hi: boolean) => Room
export const ROOMS: Record<string, () => Promise<RoomClass>> = {
  quiet: () => import('./classroom.ts').then((m) => m.Classroom),
  mistake: () => import('./detective.ts').then((m) => m.Detective),
  exact: () => import('./workshop.ts').then((m) => m.Workshop),
  calm: () => import('./calm.ts').then((m) => m.Calm),
  better: () => import('./better.ts').then((m) => m.Better),
}
