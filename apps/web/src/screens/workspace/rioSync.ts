import type { HeadAmp, HeadAmpState } from '@audiovibe/device-kit'
import { deviceModel } from '../../domain/deviceModels'
import { deviceOn } from '../../domain/listen'
import { networkRios } from '../../domain/units'
import type { Workspace } from '../../domain/workspace'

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

/** A Rio3224-D3's analog OUTPUT settings (RM p.27); other Rios have none. */
interface OutParams { gain: number; phase: boolean }
const outsOf = (raw: unknown): OutParams[] | undefined => {
  const out = (raw as { out?: unknown } | undefined)?.out
  return Array.isArray(out) ? (out as OutParams[]) : undefined
}

/**
 * The level each Rio sets on its own OUTPUT jacks ("Y2.OUT3"), linear: a D3's OUTPUT GAIN (−96…+24 dB) and PHS
 * (RM p.27). Only jacks that differ from 1 are listed. TODO(verify): DLY (output delay) is not heard yet.
 */
export function rioOutTrims(ws: Workspace): Record<string, number> {
  const trims: Record<string, number> = {}
  for (const { device, unit } of networkRios(ws, (id) => deviceOn(ws, id))) {
    const st = rioState(device.type, ws.deviceState?.[device.id])
    const outs = st && outsOf(st)
    if (!outs) continue
    outs.slice(0, 16).forEach((o, k) => {
      const t = 10 ** (o.gain / 20) * (o.phase ? -1 : 1)
      if (t !== 1) trims[`Y${unit}.OUT${k + 1}`] = t
    })
  }
  return trims
}
