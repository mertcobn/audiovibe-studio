import { createStore } from 'zustand/vanilla'

/** The two SIGNAL lamps of MIDI SETUP. */
export const midiLamps = createStore<{ tx: boolean; rx: boolean }>(() => ({ tx: false, rx: false }))
