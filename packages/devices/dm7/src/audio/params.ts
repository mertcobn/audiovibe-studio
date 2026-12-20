// The DM7's settings in the worklet's terms (dm7Worklet.ts): channel processing (CL5 DSP), flat gains,
// which feeds each channel sums and the head amp of each input port.

import { monitorLevel, monitorOut, monitorSel, monitorSources } from '../model/monitor'
import type { DynSettings } from '@audiovibe/cl5/dsp/dynDsp'
import { dbToGain, mixGains, type TapSource } from '../model/gains'
import type { Dm7State, Dynamics } from '../model/state'
import { activeInputs, channelPorts, rioOutJacks } from '../model/patch'
import { designChannelEq } from '../model/eq'
import { OUTPUT_JACKS } from '../layout'
import { MONA_ML, MONA_MR, MONB_ML, MONB_MR, CUE_BL, CUE_BR, CUE_L, CUE_R, MATRIX0, MIX0, MONA_L, MONA_R, MONB_L, MONB_R, N_JACKS, ST_L, ST_R, STB_L, STB_R, type StripProc, type WorkletGains } from './protocol'

export { LOCAL_INPUTS } from '../model/patch'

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

/** Every channel's processing: invert → HPF → Dynamics 1 → 4-band PEQ (its TYPE, model/eq.ts) → Dynamics 2. */
export function stripProcs(s: Dm7State, fs: number): StripProc[] {
  return s.channels.map((c) => {
    const d = designChannelEq(fs, c)
    return { invert: c.invert, pre: d.hpf, gate: gateSettings(c.dyn1), eq: { gain: d.gain, bands: d.bands }, dyn: compSettings(c.dyn2) }
  })
}

function tapNode(t: TapSource): number {
  if (t === 'stL') return ST_L
  if (t === 'stR') return ST_R
  if (t === 'stbL') return STB_L
  if (t === 'stbR') return STB_R
  const virt: Record<string, number> = { monAL: MONA_L, monAR: MONA_R, monBL: MONB_L, monBR: MONB_R, cueL: CUE_L, cueR: CUE_R, cueBL: CUE_BL, cueBR: CUE_BR, monAML: MONA_ML, monAMR: MONA_MR, monBML: MONB_ML, monBMR: MONB_MR }
  if (t in virt) return virt[t]
  const mix = /^mix(\d+)$/.exec(t)
  if (mix) return MIX0 + Number(mix[1]) - 1
  const mtx = /^mtx(\d+)$/.exec(t)
  if (mtx) return MATRIX0 + Number(mtx[1]) - 1
  return -1
}

/** CUE A / CUE B (RM CUE Settings): a cued channel feeds the bus(es) its cue destination names; outputs and DCAs feed CUE A. */
export function cueDestGains(s: Dm7State): { cueA: number; cueB: number } {
  const d = s.ui.cue >= 0 ? s.monitor.cueDest[s.ui.cue] ?? 'A' : 'A'
  const c = s.monitor.cues
  const a = c?.[0]?.out === false ? 0 : 1
  // CUE B rides on CUE A's signal (already at CUE A's level): its own Level is applied on top
  const b = c?.[1]?.out === false ? 0 : dbToGain((c?.[1]?.level ?? 0) - s.monitor.cueLevel)
  return { cueA: d.includes('A') ? a : 0, cueB: d.includes('B') ? b : 0 }
}

/** The cued output or DCA strip (ui.cueOut) as the worklet takes it. */
export function cueOutOf(s: Dm7State): { cueStrips: number[]; cueNode: number } {
  const o = s.ui.cueOut
  if (s.ui.cue >= 0 || !o) return { cueStrips: [], cueNode: -1 }
  const mix = /^mix (\d+)$/.exec(o)
  if (mix) return { cueStrips: [], cueNode: MIX0 + Number(mix[1]) - 1 }
  const dca = /^dca (\d+)$/.exec(o)
  if (dca) return { cueStrips: s.channels.flatMap((c, k) => (c.dca[Number(dca[1]) - 1] ? [k] : [])), cueNode: -1 }
  if (o === 'st') return { cueStrips: [], cueNode: ST_L }
  if (o === 'mono') return { cueStrips: [], cueNode: STB_L }
  return { cueStrips: [], cueNode: -1 }
}

export function stateGains(s: Dm7State): WorkletGains {
  const g = mixGains(s)
  return {
    strips: g.strips.flatMap((c) => [c.l, c.r, ...c.sends, c.bl, c.br]),
    mixes: g.mixes.flatMap((b) => [b.l, b.r, b.out, ...b.matrix, b.bl, b.br]),
    stereo: [g.stereo.l, g.stereo.r, ...g.stereo.matrix],
    stereoB: [g.stereoB.l, g.stereoB.r, g.stereoB.mono ? 1 : 0],
    matrices: g.matrices,
    jacks: g.outputs.map(tapNode),
    phones: g.phones,
    mon: {
      srcsA: monitorSources(s, 'A').map((id) => tapNode(id as TapSource)).filter((n) => n >= 0),
      srcsB: monitorSources(s, 'B').map((id) => tapNode(id as TapSource)).filter((n) => n >= 0),
      sel: monitorSel(s) === 'B' ? 1 : 0,
      outA: monitorOut(s, 'A') ? dbToGain(monitorLevel(s, 'A')) : 0,
      outB: monitorOut(s, 'B') ? dbToGain(monitorLevel(s, 'B')) : 0,
      cue: s.ui.cue,
      ...cueOutOf(s),
      cueGain: dbToGain(s.monitor.cueLevel),
      cuePost: s.monitor.cuePost,
      ...cueDestGains(s),
      mono: s.monitor.mono,
      dim: s.monitor.dim ? dbToGain(s.monitor.dimLevel) : 1,
    },
    osc: {
      gain: s.monitor.osc.on ? dbToGain(s.monitor.osc.level) : 0,
      type: s.monitor.osc.type === 'pink' ? 1 : 0,
      freq: s.monitor.osc.freq,
      mixes: s.monitor.osc.mixes.map((on) => (on ? 1 : 0)),
      st: s.monitor.osc.st ? 1 : 0,
    },
    tb: {
      gain: s.ui.talkback ? dbToGain(s.monitor.talkback.level) : 0,
      src: s.monitor.talkback.src,
      mixes: s.monitor.talkback.mixes.map((on) => (on ? 1 : 0)),
      st: s.monitor.talkback.st ? 1 : 0,
      jacks: Array.from({ length: N_JACKS }, (_, j) => (s.monitor.talkback.outs[j] ? 1 : 0)),
    },
    rta: s.ui.rta ? s.ui.selected : -1,
  }
}

/**
 * Which feeds each channel sums: the feeds playing into its port (model/patch.ts), a Rio input over Dante
 * ('Y1.5', `units`: the Rios on the network) or the rear INPUT ('dm7-1:IN5', the cable end).
 */
export function inputMap(deviceId: string, ports: (string | undefined)[], units: readonly number[] = [], patch: readonly string[] = [], talkback = 0): number[][] {
  const byPort = new Map<string, number[]>()
  ports.forEach((p, k) => {
    if (p) byPort.set(p, [...(byPort.get(p) ?? []), k])
  })
  const tb = talkback > 0 ? (byPort.get(`${deviceId}:IN${talkback}`) ?? []).slice() : []
  return [...channelPorts(deviceId, units, patch).map((p) => (p ? (byPort.get(p) ?? []).slice() : [])), tb]
}

/**
 * Head amp of each port a channel takes (the Rio's scale, so engine gain = DM7 gain): the DM7 sets the
 * head amps of its Rios over Dante (a real DM7 controls the Rio's HA) and of its rear INPUTs.
 */
export function portGains(deviceId: string, s: Dm7State, units: readonly number[] = []): Record<string, number> {
  const out: Record<string, number> = {}
  channelPorts(deviceId, units, activeInputs(s.patch)).forEach((p, k) => {
    if (p) out[p] = s.channels[k].gain
  })
  return out
}

/** Each jack a listener can hear, as a row over the mixer's jacks: OMNI OUT / AES OUT, then the Rio OUTPUTs (model/patch.ts). */
export function listenJacks(units: readonly number[]): Record<string, number[]> {
  const jacks: Record<string, number[]> = Object.fromEntries(OUTPUT_JACKS.map((j, k) => [j, Array.from({ length: N_JACKS }, (_, i) => (i === k ? 1 : 0))]))
  for (const r of rioOutJacks(units)) jacks[r.jack] = Array.from({ length: N_JACKS }, (_, i) => (i === r.port ? 1 : 0))
  return jacks
}
