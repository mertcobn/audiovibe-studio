// The DM7's levels as linear gains (spec 2026-12-19-dm7-design.md §Ses): faders, pans, sends, DCAs
// and mutes are worked out here, on the main thread; the mixer worklet only multiplies.
//
// A channel's processed signal goes to STEREO (fader, pan) and every MIX (send level; pre-fader sends
// before the fader). Mute, a muted DCA or an active mute group silences all of them
// (TODO(verify) pre-fader sends when muted, RM). MIX and STEREO feed MATRIX 1-12 through their sends.
//
// STEREO PAIR (SETUP › BUS SETUP, RM p.257): MIX 2k-1/2k become one stereo MIX. The odd bus holds the
// settings: a channel's send level, on and pre/post, and the bus's fader, mute, pan (balance) and matrix
// sends; the send follows the channel's pan (equal power, centre −3 dB a side, as a CL's stereo MIX with
// PAN LINK). The odd bus is the left side, the even one the right.

import { lcrGains } from './lcr'
import { digitalDb } from './eq'
import { DCAS, FACTORY_OUTPUT_PATCH, MIXES, OFF_DB, type Dm7State, type MatrixSend } from './state'
import { OUTPUT_SOURCES } from './patch'
import { soloed } from './cue'

export function dbToGain(db: number): number {
  return db <= OFF_DB ? 0 : Math.pow(10, db / 20)
}

/** Equal-power pan, −63 (L) … +63 (R): centre is −3 dB a side. */
export function panGains(pan: number): [number, number] {
  const a = ((Math.max(-63, Math.min(63, pan)) + 63) / 126) * (Math.PI / 2)
  const l = Math.cos(a)
  const r = Math.sin(a)
  return [Math.abs(l) < 1e-12 ? 0 : l, Math.abs(r) < 1e-12 ? 0 : r]
}

export interface StripGains {
  l: number
  r: number
  /** Per MIX 1-48. */
  sends: number[]
  /** Into STEREO B L/R (same fader and TO ST PAN as STEREO A, its own on/off). */
  bl: number
  br: number
  /** Per MATRIX 1-12. */
  matrix: number[]
  /** Direct Out, after its point. */
  direct: number
}

export interface BusGains {
  /** Into STEREO L/R. */
  l: number
  r: number
  /** Into STEREO B L/R. */
  bl: number
  br: number
  /** Its output (the OUT jacks it is patched to). */
  out: number
  /** Per MATRIX 1-12. */
  matrix: number[]
}

/** What an output jack plays: a MIX, STEREO L/R, a MATRIX or nothing. */
export type TapSource = `ch${number}` | `mix${number}` | 'stL' | 'stR' | 'stbL' | 'stbR' | `mtx${number}` | 'monAL' | 'monAR' | 'monBL' | 'monBR' | 'cueL' | 'cueR' | 'cueBL' | 'cueBR' | 'monAML' | 'monAMR' | 'monBML' | 'monBMR' | 'off'

export interface MixGains {
  strips: StripGains[]
  mixes: BusGains[]
  /** STEREO out L/R and its matrix sends. */
  stereo: { l: number; r: number; matrix: number[] }
  /** STEREO B out L/R, and MONO (both sides L + R). */
  stereoB: { l: number; r: number; mono: boolean }
  /** MATRIX 1-12 out. */
  matrices: number[]
  /** Source of each output jack, in OUTPUT_JACKS order (OMNI OUT 1-16, AES/EBU OUT 1/2, 3/4). */
  outputs: TapSource[]
  phones: number
}

function dcaOf(s: Dm7State, member: boolean[]): { db: number; mute: boolean } {
  let db = 0
  let mute = false
  member.forEach((on, i) => {
    if (!on || i >= DCAS) return
    const d = s.dcas[i]
    db += d.fader
    if (d.mute || d.fader <= OFF_DB) mute = true
  })
  return { db, mute }
}

const sendGains = (list: MatrixSend[], out: number) => list.map((x) => (x.on ? out * dbToGain(x.level) : 0))

/** Factory output patch (TODO(verify) RM PATCH): OMNI OUT 1-16 = MIX 1-16, AES/EBU OUT off. */
export const FACTORY_OUTPUTS = FACTORY_OUTPUT_PATCH as TapSource[]

/** The saved output port patch, anything unknown silent. */
const outputsOf = (s: Dm7State): TapSource[] => s.patch.outputs.map((o) => (OUTPUT_SOURCES.includes(o) ? (o as TapSource) : 'off'))

/** Balance of a stereo MIX (its odd bus's pan): the far side fades, centre is unity on both. */
export function balanceGains(pan: number): [number, number] {
  const p = Math.max(-63, Math.min(63, pan))
  return [p <= 0 ? 1 : Math.cos((p / 63) * (Math.PI / 2)), p >= 0 ? 1 : Math.cos((-p / 63) * (Math.PI / 2))]
}

/** Per MIX, whether it is the left (odd) or right (even) side of a STEREO PAIR. */
export function pairSide(s: Dm7State, b: number): 'L' | 'R' | null {
  if (!s.setup.pair[b >> 1]) return null
  return b & 1 ? 'R' : 'L'
}

export function mixGains(s: Dm7State): MixGains {
  const solo = soloed(s)
  const strips = s.channels.map((c, ch): StripGains => {
    const dca = dcaOf(s, c.dca)
    const silent = c.mute || dca.mute || (!c.over && !c.muteSafe && c.muteGroups.some((on, i) => on && s.muteGroups[i]))
    const dig = dbToGain(digitalDb(c))
    const on = silent || (solo && !solo[ch]) ? 0 : dig
    const f = c.fader <= OFF_DB ? 0 : dbToGain(c.fader + dca.db)
    const [pl, pr] = panGains(c.pan)
    const send = (b: number) => {
      const side = pairSide(s, b)
      const x = c.sends[side === 'R' ? b - 1 : b]
      if (!x?.on || b >= MIXES) return 0
      const g = on * (s.setup.fixed[side === 'R' ? b - 1 : b] ? 1 : dbToGain(x.level)) * (x.pre ? 1 : f)
      return side === null || !s.setup.panLink[b >> 1] ? g : g * (side === 'L' ? pl : pr)
    }
    // LCR mode (p.330): STEREO A L/R and STEREO B as the centre, one switch, CSR sets the ratio
    const lcr = c.lcr ? lcrGains(c.pan, c.csr) : null
    return {
      l: c.toStereo ? on * f * (lcr ? lcr.l : pl) : 0,
      r: c.toStereo ? on * f * (lcr ? lcr.r : pr) : 0,
      sends: c.sends.map((_, b) => send(b)),
      bl: lcr ? (c.toStereo ? on * f * lcr.c : 0) : c.toStereoB ? on * f * pl : 0,
      br: lcr ? (c.toStereo ? on * f * lcr.c : 0) : c.toStereoB ? on * f * pr : 0,
      matrix: sendGains(c.mtx, on).map((g, k) => (c.mtx[k].pre ? g : g * f)),
      direct: c.direct.on ? dbToGain(c.direct.level) * (c.direct.point === 'POST ON' ? on * f : dig) : 0,
    }
  })
  const mixes = s.mixes.map((own, k): BusGains => {
    const side = pairSide(s, k)
    const b = side === 'R' ? s.mixes[k - 1] : own
    const out = b.mute ? 0 : dbToGain(b.fader)
    if (side) {
      // one side of a stereo MIX: into its own side of STEREO, balanced by the odd bus's pan
      const [bl, br] = balanceGains(b.pan)
      const l = side === 'L' ? out * bl : 0
      const r = side === 'R' ? out * br : 0
      return { l: b.toStereo ? l : 0, r: b.toStereo ? r : 0, bl: b.toStereoB ? l : 0, br: b.toStereoB ? r : 0, out: out * (side === 'L' ? bl : br), matrix: sendGains(b.matrix, out * Math.SQRT1_2) }
    }
    const [pl, pr] = panGains(b.pan)
    return { l: b.toStereo ? out * pl : 0, r: b.toStereo ? out * pr : 0, bl: b.toStereoB ? out * pl : 0, br: b.toStereoB ? out * pr : 0, out, matrix: sendGains(b.matrix, out) }
  })
  const st = s.stereo.mute ? 0 : dbToGain(s.stereo.fader)
  const stb = s.mono.mute || s.mono.fader <= OFF_DB ? 0 : dbToGain(s.mono.fader)
  return {
    strips,
    mixes,
    stereo: { l: st, r: st, matrix: sendGains(s.stereo.matrix, st) },
    stereoB: { l: stb, r: stb, mono: s.mono.monoSum },
    matrices: s.matrices.map((m) => (m.mute ? 0 : dbToGain(m.fader))),
    outputs: outputsOf(s),
    phones: dbToGain(s.monitor.phones),
  }
}
