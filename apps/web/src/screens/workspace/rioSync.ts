import type { HeadAmp, HeadAmpState } from '@audiovibe/device-kit'
import { deviceModel } from '../../domain/deviceModels'

/** The head amp settings the Rio and the mixer share (gain, +48V, HPF on/off). */
export type SharedHa = HeadAmp

/** What the panel needs of a Rio that keeps its own settings (D2, D3): power and the head amps. */
export type RioState = HeadAmpState

/** The Rio's settings (broken or missing data: factory state), or undefined for a model that shares no head amps (Rio3224-D: the mixer alone sets it). */
export function rioState(type: string, raw: unknown): RioState | undefined {
  const m = deviceModel(type)
  return m?.headAmps && m.settings ? (m.settings.parse(raw) as RioState) : undefined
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

/**
 * Meter levels as the LEDs of the Rio with UNIT ID `unit` take them: IN n from the engine's input "Y<unit>.n",
 * OUT n from the mixer's jack "Y<unit>.OUTn".
 */
export function rioLevels(inputs: Record<string, number>, jacks: Record<string, number>, unit: number): Record<string, number> {
  const out: Record<string, number> = {}
  const pre = `Y${unit}.`
  for (const [port, l] of Object.entries(inputs)) if (port.startsWith(pre) && Number.isFinite(l)) out[`IN${port.slice(pre.length)}`] = l
  for (const [jack, l] of Object.entries(jacks)) if (jack.startsWith(`${pre}OUT`) && Number.isFinite(l)) out[jack.slice(pre.length)] = l
  return out
}
