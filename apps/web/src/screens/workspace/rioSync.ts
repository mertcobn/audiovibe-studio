import type { HeadAmp, HeadAmpState } from '@audiovibe/device-kit'
import { phonesGain, type OutSettings, type StagePhones } from '@audiovibe/engine'
import { DANTE_MIXERS } from '../../domain/catalog'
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
interface OutParams { gain: number; phase: boolean; delay?: boolean; delayMs?: number }
const outsOf = (raw: unknown): OutParams[] | undefined => {
  const out = (raw as { out?: unknown } | undefined)?.out
  return Array.isArray(out) ? (out as OutParams[]) : undefined
}

/**
 * IMPEDANCE on a D3's SETUP (RM p.20): the load on its analog outputs, 10K or 600 Ω. Its outputs have a 75 Ω source
 * (RM p.41), so a 600 Ω load hears 1.0 dB less than the open output, a 10 kΩ one 0.1 dB less; set to 600 the Rio makes
 * up for that. What the site plugs in (active speakers, in-ears) is a high load: set to 600 it plays 0.96 dB louder.
 * TODO(verify) the manual only says "specifies the output load impedance", not what the unit does with it.
 */
const SOURCE_OHM = 75
const LOAD_600 = (1 + SOURCE_OHM / 600) / (1 + SOURCE_OHM / 10_000)
const loadTrim = (raw: unknown): number => ((raw as { setup?: { impedance?: number } } | undefined)?.setup?.impedance === 1 ? LOAD_600 : 1)

/**
 * What each Rio does on its own OUTPUT jacks ("Y2.OUT3"), for the Rio output stage (engine rioOut.ts): a D3's OUTPUT
 * GAIN (−96…+24 dB), PHS and DLY (RM p.27). Only jacks with a setting are listed. AES/EBU 17-24 have the same
 * settings on the METER AES screen (RM p.27).
 */
export function rioOutSettings(ws: Workspace): Record<string, OutSettings> {
  const outs: Record<string, OutSettings> = {}
  for (const { device, unit } of networkRios(ws, (id) => deviceOn(ws, id))) {
    const list = outsOf(ws.deviceState?.[device.id])
    if (!list) continue
    const load = loadTrim(ws.deviceState?.[device.id])
    list.slice(0, 24).forEach((o, k) => {
      // the load is an analog matter: AES/EBU 17-24 have none
      const trim = 10 ** (o.gain / 20) * (o.phase ? -1 : 1) * (k < 16 ? load : 1)
      const delayMs = o.delay ? (o.delayMs ?? 0) : 0
      if (trim !== 1 || delayMs > 0) outs[`Y${unit}.OUT${k + 1}`] = { trim, delayMs }
    })
  }
  return outs
}

/** A PHONES source of a D3 (state.ts PhonesSource) on its network UNIT: an input port, an output jack, or nothing. */
function phonesSource(src: string, unit: number): { port: string } | { jack: string } | null {
  const m = /^(IN|OUT|AES)(\d+)$/.exec(src)
  if (!m) return null
  const n = Number(m[2])
  if (m[1] === 'IN') return { port: `Y${unit}.${n}` }
  return { jack: `Y${unit}.OUT${m[1] === 'AES' ? 16 + n : n}` }
}

interface PhonesState { power?: boolean; phonesLevel?: number; phones?: { l?: string; r?: string }; setup?: { startUp?: number } }

/**
 * A Rio3224-D3's PHONES (RM p.16, p.27-28): its L and R sources, R = MONO plays the L source on both sides, and the
 * [PHONES] level. Silent while it is off, or off a mixer's network in REFRESH with MUTE (RM p.29).
 */
export function rioPhones(ws: Workspace, rioId: string): { stage: StagePhones; jacks: [string, [number, number]][] } | null {
  const rio = networkRios(ws, (id) => deviceOn(ws, id)).find((r) => r.device.id === rioId)
  const st = ws.deviceState?.[rioId] as PhonesState | undefined
  if (!rio || !st || st.power === false) return null
  const mixer = ws.devices.some((d) => DANTE_MIXERS.has(d.type) && deviceOn(ws, d.id))
  if (!mixer && (st.setup?.startUp ?? 0) === 0) return null
  const l = st.phones?.l ?? '-'
  const r = st.phones?.r ?? 'MONO'
  const sides: [string, number][] = r === 'MONO' ? [[l, 0], [l, 1]] : [[l, 0], [r, 1]]
  const ports: [string[], string[]] = [[], []]
  const jacks: [string, [number, number]][] = []
  for (const [src, side] of sides) {
    const s = phonesSource(src, rio.unit)
    if (!s) continue
    if ('port' in s) ports[side].push(s.port)
    else {
      const j = jacks.find((x) => x[0] === s.jack)
      if (j) j[1][side] = 1
      else jacks.push([s.jack, side === 0 ? [1, 0] : [0, 1]])
    }
  }
  return { stage: { ports, gain: phonesGain(st.phonesLevel ?? 0) }, jacks }
}
