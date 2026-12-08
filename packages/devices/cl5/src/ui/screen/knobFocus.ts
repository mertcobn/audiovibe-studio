// Touch-and-turn for on-screen knobs (OM p18). Touching a knob assigns its row to the
// multifunction knobs: every knob of the row gets a white frame, the touched one a pink frame
// (OM p20, RM p13, p19, p30 screenshots). Turning multifunction knob n then edits the knob
// above it.

import { useStore } from '../store'

/** Turns the knob's own parameter (detents, fine). */
export type KnobTurn = (detents: number, fine: boolean) => void

/** Turn handlers of the knobs on screen, keyed by row and knob id; filled while rendering. */
const turners = new Map<string, KnobTurn>()
const turnerKey = (row: string, knob: string) => `${row}\u0000${knob}`

/** The turn handler of a knob, if it registered one. */
export function knobTurner(row: string | null, knob: string | null): KnobTurn | undefined {
  return row === null || knob === null ? undefined : turners.get(turnerKey(row, knob))
}

export interface KnobFocus {
  assigned: boolean
  selected: boolean
  onPress: () => void
}

/**
 * Props for a knob in `row` with its own id `knob`. `onAgain` runs when a knob of an
 * already-assigned row is pressed again (opens the matching window, RM p13). `turn` lets
 * TOUCH AND TURN and the multifunction knobs reach the knob directly.
 * Components using this must subscribe to surface.overviewFocus and surface.focusKnob.
 */
export function knobFocus(row: string, knob: string, onAgain?: () => void, turn?: KnobTurn): KnobFocus {
  const s = useStore.getState().surface
  if (turn) turners.set(turnerKey(row, knob), turn)
  return {
    assigned: s.overviewFocus === row,
    selected: s.overviewFocus === row && s.focusKnob === knob,
    onPress: () => {
      const cur = useStore.getState().surface
      if (onAgain && cur.overviewFocus === row) onAgain()
      else
        useStore.getState().editSurface((d) => {
          d.overviewFocus = row
          d.focusKnob = knob
        })
    },
  }
}

/** Subscribe a component to the knob focus so its frames redraw. */
export function useKnobFocusSubscription(): void {
  useStore((s) => s.surface.overviewFocus)
  useStore((s) => s.surface.focusKnob)
}
