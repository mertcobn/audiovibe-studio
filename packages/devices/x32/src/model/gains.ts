// The X32's levels as linear gains (spec 2026-12-11, UM p63 block diagram): faders, pans, sends, DCAs
// and mutes are worked out here, on the main thread; the mixer worklet only multiplies.
//
// A strip's processed signal (low cut, gate, EQ, compressor) goes to main LR (fader, pan), the mono
// bus (fader, M/C level) and every mix bus (send level; pre-fader buses before the fader). Mute,
// a muted DCA or an active mute group silences all of them (TODO(verify) pre-fader sends when muted).
// Solo is PFL for strips, AFL for buses and masters (TODO(verify) the console's default).

import { BUSES, DCAS, OFF_DB, type Dca, type Master, type X32State } from './state'

export function dbToGain(db: number): number {
  return db <= OFF_DB ? 0 : Math.pow(10, db / 20)
}

/** Equal-power pan, −100 (L) … +100 (R): centre is −3 dB a side. */
export function panGains(pan: number): [number, number] {
  const a = ((Math.max(-100, Math.min(100, pan)) + 100) / 200) * (Math.PI / 2)
  const l = Math.cos(a)
  const r = Math.sin(a)
  return [Math.abs(l) < 1e-12 ? 0 : l, Math.abs(r) < 1e-12 ? 0 : r]
}

/** Main LR balance: the far side falls, the near side stays at unity. */
export function balanceGains(pan: number): [number, number] {
  const p = Math.max(-100, Math.min(100, pan)) / 100
  return [p > 0 ? 1 - p : 1, p < 0 ? 1 + p : 1]
}

export interface StripGains {
  l: number
  r: number
  mono: number
  /** Per mix bus. */
  sends: number[]
  /** PFL into the solo bus, a side. */
  solo: number
}

export interface BusGains {
  l: number
  r: number
  mono: number
  matrix: number[]
  /** Its output (the OUT jacks it is patched to). */
  out: number
  solo: number
}

export interface MasterGains {
  /** Main LR: L and R output; main C and matrices use `l` only. */
  l: number
  r: number
  matrix: number[]
  solo: number
}

/** What a tap plays: a bus, main L/R/C, a matrix or the monitor. */
export type TapSource = `bus${number}` | 'mainL' | 'mainR' | 'mainC' | `mtx${number}` | 'monL' | 'monR' | 'off'

export interface MixGains {
  strips: StripGains[]
  buses: BusGains[]
  main: MasterGains
  mainC: MasterGains
  matrices: MasterGains[]
  /** Source of each output jack, in OUTPUT_JACKS order (OUT 1-16, AUX OUT 1-6, MONITOR L/R). */
  outputs: TapSource[]
  /** Anything soloed: the monitor plays the solo bus instead of main LR. */
  soloActive: boolean
  /** Monitor (MONITOR OUT) and phones levels, linear; mono sums L and R. */
  monitor: number
  phones: number
  monitorMono: boolean
}

function memberOf(s: X32State, dca: boolean[]): { db: number; mute: boolean } {
  let db = 0
  let mute = false
  dca.forEach((on, i) => {
    if (!on || i >= DCAS) return
    const d: Dca = s.dcas[i]
    db += d.fader
    if (d.mute || d.fader <= OFF_DB) mute = true
  })
  return { db, mute }
}

const grouped = (s: X32State, groups: boolean[]) => groups.some((on, i) => on && s.muteGroups[i])

function master(m: Master, stereo: boolean, afl = false): MasterGains {
  const on = m.mute ? 0 : dbToGain(m.fader)
  const [bl, br] = stereo ? balanceGains(m.pan) : [1, 1]
  return { l: on * bl, r: on * br, matrix: m.matrix.map((x) => (x.on ? on * dbToGain(x.level) : 0)), solo: m.solo ? (afl ? on : 1) : 0 }
}

/** The DCAs a channel belongs to that are soloed. */
const dcaSoloed = (s: X32State, groups: boolean[]) => groups.some((on, i) => on && i < DCAS && s.dcas[i].solo)

export function mixGains(s: X32State): MixGains {
  const strips = s.strips.map((c): StripGains => {
    const dca = memberOf(s, c.dca)
    const silent = c.mute || dca.mute || grouped(s, c.muteGroups)
    const on = silent ? 0 : 1
    const f = c.fader <= OFF_DB ? 0 : dbToGain(c.fader + dca.db)
    const [pl, pr] = panGains(c.pan)
    return {
      l: c.lr ? on * f * pl : 0,
      r: c.lr ? on * f * pr : 0,
      mono: c.mono ? on * f * dbToGain(c.monoLevel) : 0,
      sends: c.sends.map((x, b) => (x.on && b < BUSES ? on * dbToGain(x.level) * (s.buses[b].tap === 'pre' ? 1 : f) : 0)),
      // PFL (before the fader) or, with Channel Solo AFL, after the fader (UM 7.10.1); a soloed DCA solos
      // its members, PFL or (DCA AFL) after their faders and the DCA level
      solo: c.solo
        ? (s.setup.soloAfl ? on * f * Math.SQRT1_2 : Math.SQRT1_2)
        : dcaSoloed(s, c.dca) ? (s.setup.dcaAfl ? on * f * Math.SQRT1_2 : Math.SQRT1_2) : 0,
    }
  })
  const buses = s.buses.map((b): BusGains => {
    const dca = memberOf(s, b.dca)
    const on = b.mute || dca.mute || grouped(s, b.muteGroups) ? 0 : 1
    const out = b.fader <= OFF_DB ? 0 : on * dbToGain(b.fader + dca.db)
    const [pl, pr] = panGains(b.pan)
    return {
      l: b.lr ? out * pl : 0,
      r: b.lr ? out * pr : 0,
      mono: b.mono ? out * dbToGain(b.monoLevel) : 0,
      matrix: b.matrix.map((x) => (x.on ? out * dbToGain(x.level) : 0)),
      out,
      // Bus Solo AFL (MONITOR, UM 7.10.1): after the bus fader, else before it
      solo: b.solo || dcaSoloed(s, b.dca) ? ((b.solo ? s.setup.busAfl : s.setup.dcaAfl) ? out : 1) : 0,
    }
  })
  const soloActive = s.strips.some((c) => c.solo) || s.buses.some((b) => b.solo) || s.main.solo || s.mainC.solo || s.matrices.some((m) => m.solo) || s.dcas.some((d) => d.solo)
  // ROUTING: OUT 1-16, AUX OUT 1-6; MONITOR L/R always play the monitor
  const outputs = [...s.routing.out, ...s.routing.aux, 'monL', 'monR'] as TapSource[]
  // talkback dims the monitor like DIM (TODO(verify) the X32's talkback dim)
  const dim = s.monitor.dim || s.talk.a || s.talk.b ? s.setup.dim : 0
  return {
    strips,
    buses,
    main: master(s.main, true),
    mainC: master(s.mainC, false),
    matrices: s.matrices.map((m) => master(m, false, s.setup.busAfl)),
    outputs,
    soloActive,
    monitor: dbToGain(s.monitor.level <= OFF_DB ? OFF_DB : s.monitor.level + dim),
    phones: dbToGain(s.monitor.phones),
    monitorMono: s.monitor.mono,
  }
}
