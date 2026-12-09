import { parseRio3224D2State } from '@audiovibe/rio3224d2'
import { parseRio3224D3State } from '@audiovibe/rio3224d3'

/** The head amp settings the Rio and the mixer share (gain, +48V, HPF on/off). */
export interface SharedHa {
  gain: number
  phantom: boolean
  hpf: boolean
}

/** What the panel needs of a Rio that keeps its own settings (D2, D3): power and the head amps. */
export interface RioState {
  power: boolean
  ha: SharedHa[]
}

/** Rio models with their own settings, and how to read them (broken or missing data: factory state). */
const PARSERS: Record<string, (raw: unknown) => RioState> = {
  rio3224d2: parseRio3224D2State,
  rio3224d3: parseRio3224D3State,
}

/** The Rio's settings, or undefined for a model without its own (Rio3224-D: the mixer alone sets it). */
export function rioState(type: string, raw: unknown): RioState | undefined {
  return PARSERS[type]?.(raw)
}

export function rioHa(state: RioState): SharedHa[] {
  return state.ha.map(({ gain, phantom, hpf }) => ({ gain, phantom, hpf }))
}

/** The Rio's settings with the mixer's head amps; the same object when nothing differs (no save, no loop). */
export function withMixerHa<S extends RioState>(state: S, ha: SharedHa[]): S {
  const differs = (i: number) => {
    const h = state.ha[i]
    return !!ha[i] && (h.gain !== ha[i].gain || h.phantom !== ha[i].phantom || h.hpf !== ha[i].hpf)
  }
  if (!state.ha.some((_, i) => differs(i))) return state
  return { ...state, ha: state.ha.map((h, i) => (differs(i) ? { ...h, gain: ha[i].gain, phantom: ha[i].phantom, hpf: ha[i].hpf } : h)) }
}

export const haKey = (ha: SharedHa[]) => JSON.stringify(ha)

/** Meter levels as the Rio's LEDs take them: IN n from the Rio's inputs, OUT n from its output jacks. */
export function rioLevels(inputs: number[], outputs: number[]): Record<string, number> {
  const out: Record<string, number> = {}
  inputs.forEach((l, i) => Number.isFinite(l) && (out[`IN${i + 1}`] = l))
  outputs.forEach((l, i) => Number.isFinite(l) && (out[`OUT${i + 1}`] = l))
  return out
}
