/**
 * Sahnenin metre cinsinden noktasını ekrana çevirir (sahne tasarımı §4, Mert'in seçimi 2): `room` salondan,
 * FOH'un arkasından ve yukarıdan bakış (perspektif); `plan` kuşbakışı. `s`: o noktada bir metrenin piksel boyu.
 */
import type { Pt } from '../../../domain/stageLayout'

export type ViewKind = 'room' | 'plan'

/** Kamera: sahnenin ortasında, ön kenardan CAM_Y metre geride ve CAM_H metre yukarıda. */
const CAM_Y = 16
const CAM_H = 5.5
const FOCAL = 1400
/** Salondan bakışta görünen en ön çizgi (seyircinin ilk sıraları); FOH bunun gerisinde, kameranın olduğu yerde. */
export const ROOM_NEAR_Y = 4
const PLAN_SCALE = 40
const HOUSE_Y = 3
const HOUSE_K = 0.2

export function project(view: ViewKind, p: Pt, h = 0): { x: number; y: number; s: number } {
  // planda salon kısaltılır: FOH sahnenin hemen altında görünür (uzaklıklar dinlemede gerçek kalır)
  if (view === 'plan') return { x: p.x * PLAN_SCALE, y: (p.y > HOUSE_Y ? HOUSE_Y + (p.y - HOUSE_Y) * HOUSE_K : p.y) * PLAN_SCALE, s: PLAN_SCALE }
  const z = CAM_Y - p.y
  const s = FOCAL / z
  return { x: p.x * s, y: (CAM_H - h) * s, s }
}
