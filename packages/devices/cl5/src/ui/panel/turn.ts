// How far the hand moves for one encoder detent (Mert, Plan 4: "dönme hızını arttır").

/** Drag: one detent every 2 px of mouse travel. */
export const DRAG_PX_PER_DETENT = 2
/** Wheel: one detent every 50 px, so a mouse notch (100 px) turns two. */
export const WHEEL_PX_PER_DETENT = 50
/** Lists and scene numbers (`steps`): one row per mouse notch, and a slower drag. */
export const LIST_DRAG_PX = 10
export const LIST_WHEEL_PX = 100

/** Whole detents in `acc` pixels and what is left over. */
export function takeDetents(acc: number, perDetent: number): { detents: number; rest: number } {
  const detents = Math.trunc(acc / perDetent)
  return { detents, rest: acc - detents * perDetent }
}

/** A wheel event's delta in pixels (deltaMode 1 = lines, 2 = pages). */
export function wheelPixels(deltaY: number, deltaMode: number): number {
  return deltaMode === 1 ? deltaY * 33 : deltaMode === 2 ? deltaY * 800 : deltaY
}
