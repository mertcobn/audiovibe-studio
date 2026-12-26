import type { HeadAmp, HeadAmpState } from '@audiovibe/device-kit'
import { deviceModel } from '../../domain/deviceModels'

/** The head amp settings the Rio and the mixer share (gain, +48V, HPF on/off, GC). */
export type SharedHa = HeadAmp

/** What the panel needs of a Rio that keeps its own settings (D2, D3): power and the head amps. */
export type RioState = HeadAmpState

/** The Rio's settings (broken or missing data: factory state), or undefined for a model that shares no head amps (Rio3224-D: the mixer alone sets it). */
export function rioState(type: string, raw: unknown): RioState | undefined {
  const m = deviceModel(type)
  return m?.headAmps && m.settings ? (m.settings.parse(raw) as RioState) : undefined
}

export function rioHa(state: RioState): SharedHa[] {
  return state.ha.map(({ gain, phantom, hpf, gc, gcGain }) => ({ gain, phantom, hpf, ...(gc !== undefined && { gc, gcGain }) }))
}

/** The HPF cutoffs set on the Rio's own panel, in Hz; empty for a model without the setting. */
export function rioHpfHz(type: string, state: RioState): number[] {
  return deviceModel(type)?.haHpfHz?.(state) ?? []
}

/** GC as the mixer sets it, where both know it (a Rio3224-D or a mixer without GC says nothing). */
const gcDiffers = (h: SharedHa, to: SharedHa) => h.gc !== undefined && to.gc !== undefined && (h.gc !== to.gc || (to.gc && h.gcGain !== to.gcGain))

/** The Rio's settings with the mixer's head amps; the same object when nothing differs (no save, no loop). */
export function withMixerHa<S extends RioState>(state: S, ha: SharedHa[]): S {
  const differs = (i: number) => {
    const h = state.ha[i]
    return !!ha[i] && (h.gain !== ha[i].gain || h.phantom !== ha[i].phantom || h.hpf !== ha[i].hpf || gcDiffers(h, ha[i]))
  }
  if (!state.ha.some((_, i) => differs(i))) return state
  return { ...state, ha: state.ha.map((h, i) => (differs(i) ? { ...h, gain: ha[i].gain, phantom: ha[i].phantom, hpf: ha[i].hpf, ...(gcDiffers(h, ha[i]) && { gc: ha[i].gc, gcGain: ha[i].gcGain ?? ha[i].gain }) } : h)) }
}

export const haKey = (ha: SharedHa[]) => JSON.stringify(ha)

const inputJack = (box: string, n: number) => (box[0] === 'M' && n > 64 ? `AESIN${n - 64}${n - 63}` : `IN${n}`)

/**
 * Meter levels as the LEDs of stage box `box` ('Y2' a Rio, 'M1' an RPio622) take them: IN n from the engine's input "Y2.n",
 * OUT n from the mixer's jack "Y2.OUTn"; from 65 on the AES/EBU INs of an RPio622.
 */
export function rioLevels(inputs: Record<string, number>, jacks: Record<string, number>, box: string): Record<string, number> {
  const out: Record<string, number> = {}
  const pre = `${box}.`
  for (const [port, l] of Object.entries(inputs)) if (port.startsWith(pre) && Number.isFinite(l)) out[inputJack(box, Number(port.slice(pre.length)))] = l
  for (const [jack, l] of Object.entries(jacks)) if ((jack.startsWith(`${pre}OUT`) || jack.startsWith(`${pre}AESOUT`)) && Number.isFinite(l)) out[jack.slice(pre.length)] = l
  return out
}
