// The DM7's settings in the worklet's terms (dm7Worklet.ts): channel processing (CL5 DSP), flat gains,
// which feeds each channel sums and the head amp of each input port.

import { designEq } from '@audiovibe/cl5/dsp/eqDsp'
import type { DynSettings } from '@audiovibe/cl5/dsp/dynDsp'
import { mixGains, type TapSource } from '../model/gains'
import type { Dm7State, Dynamics } from '../model/state'
import { MATRIX0, MIX0, N_STRIPS, ST_L, ST_R, type StripProc, type WorkletGains } from './protocol'

/** Inputs on the back (INPUT 1-32): factory patch CH n = INPUT n (TODO(verify) RM PATCH p.159-168). */
export const LOCAL_INPUTS = 32

const sec = (ms: number) => ms / 1000

/** Dynamics 1: a gate (TODO(verify) the DM7's factory type and range). */
export function gateSettings(d: Dynamics): DynSettings | null {
  if (!d.on) return null
  return { type: 'GATE', threshold: d.threshold, range: -60, ratio: 1, knee: 0, width: 0, outGain: 0, attack: sec(d.attack), hold: 0.02, decay: sec(d.release), release: sec(d.release), filter: null }
}

/** Dynamics 2: a compressor. */
export function compSettings(d: Dynamics): DynSettings | null {
  if (!d.on) return null
  return { type: 'COMPRESSOR', threshold: d.threshold, range: 0, ratio: d.ratio, knee: 2, width: 0, outGain: 0, attack: sec(d.attack), hold: 0, decay: sec(d.release), release: sec(d.release), filter: null }
}

/** Every channel's processing: invert → HPF → Dynamics 1 → 4-band PEQ → Dynamics 2. */
export function stripProcs(s: Dm7State, fs: number): StripProc[] {
  return s.channels.map((c) => {
    const d = designEq(fs, {
      hpf: { on: c.hpf.on, freq: c.hpf.freq, slope: -12 },
      eq: { on: c.eq.on, type: 'I', att: 0, bands: c.eq.bands.map((b) => ({ type: 'peak', freq: b.freq, gain: b.gain, q: b.q })) },
    })
    return { invert: c.invert, pre: d.hpf, gate: gateSettings(c.dyn1), eq: { gain: d.gain, bands: d.bands }, dyn: compSettings(c.dyn2) }
  })
}

function tapNode(t: TapSource): number {
  if (t === 'stL') return ST_L
  if (t === 'stR') return ST_R
  const mix = /^mix(\d+)$/.exec(t)
  if (mix) return MIX0 + Number(mix[1]) - 1
  const mtx = /^mtx(\d+)$/.exec(t)
  if (mtx) return MATRIX0 + Number(mtx[1]) - 1
  return -1
}

export function stateGains(s: Dm7State): WorkletGains {
  const g = mixGains(s)
  return {
    strips: g.strips.flatMap((c) => [c.l, c.r, ...c.sends]),
    mixes: g.mixes.flatMap((b) => [b.l, b.r, b.out, ...b.matrix]),
    stereo: [g.stereo.l, g.stereo.r, ...g.stereo.matrix],
    matrices: g.matrices,
    jacks: g.outputs.map(tapNode),
    phones: g.phones,
  }
}

/** Which feeds each channel sums: CH n plays INPUT n (a feed named by its cable end, 'dm7-1:IN5'). */
export function inputMap(deviceId: string, ports: (string | undefined)[]): number[][] {
  const byJack = new Map<string, number[]>()
  ports.forEach((p, k) => {
    if (!p || !p.startsWith(`${deviceId}:`)) return
    const jack = p.slice(deviceId.length + 1)
    byJack.set(jack, [...(byJack.get(jack) ?? []), k])
  })
  return Array.from({ length: N_STRIPS }, (_, s) => (s < LOCAL_INPUTS ? (byJack.get(`IN${s + 1}`) ?? []).slice() : []))
}

/** Head amp of each input port: the Rio's scale, so engine gain = DM7 gain. */
export function portGains(deviceId: string, s: Dm7State): Record<string, number> {
  const out: Record<string, number> = {}
  for (let n = 1; n <= LOCAL_INPUTS; n++) out[`${deviceId}:IN${n}`] = s.channels[n - 1].gain
  return out
}
