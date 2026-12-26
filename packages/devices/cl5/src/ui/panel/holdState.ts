// A panel key that acts while held is down. With one mouse pointer the second control is reached by
// holding the key and releasing the button over it; controls read this to take that release as their
// press (Key in controls.tsx, Encoder, ScreenKnob).
//   any   a USER DEFINED key: any key or knob takes the release (RM p197-203)
//   sel   a [SEL] key held for SEL_HOLD_MS: only another [SEL] (channel link, RM p78) or a fader cap
//         (RM p80, p96) takes it, so a finger sliding off [SEL] still presses nothing
export const keyHold: { by: 'any' | 'sel' | null; since: number } = { by: null, since: 0 }

export const SEL_HOLD_MS = 300

export const anyKeyHeld = () => keyHold.by === 'any'
export const selKeyHeld = () => keyHold.by === 'sel' && Date.now() - keyHold.since >= SEL_HOLD_MS

// Two controls with one job when pressed together (their `chord`): EQ [Q] and [GAIN] (OM p12), SCENE
// MEMORY [INC] and [DEC] (RM p87). With one mouse button: press one, slide to the other.
const chords = new Map<string, { down: Set<object>; done: boolean }>()

/** `me` goes down; true when its partner is down already: the pair is pressed. */
export function chordDown(chord: string, me: object): boolean {
  const c = chords.get(chord) ?? { down: new Set(), done: false }
  chords.set(chord, c)
  c.down.add(me)
  if (c.done || c.down.size < 2) return false
  c.done = true
  return true
}
/** The pair was pressed: neither control does its own work. */
export const chordDone = (chord: string | undefined) => !!chord && !!chords.get(chord)?.done
export function chordUp(chord: string, me: object): void {
  const c = chords.get(chord)
  c?.down.delete(me)
  if (!c?.down.size) chords.delete(chord)
}
