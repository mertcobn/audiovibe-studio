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
