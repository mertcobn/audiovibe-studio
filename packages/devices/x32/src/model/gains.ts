// The X32's levels as linear gains (spec 2026-12-11, UM p63 block diagram): faders, pans, sends, DCAs
// and mutes are worked out here, on the main thread; the mixer worklet only multiplies.
//
// A strip's processed signal (low cut, gate, EQ, compressor) goes to main LR (fader, pan), the mono
// bus (fader, M/C level) and every mix bus (send level; pre-fader buses before the fader). Mute,
// a muted DCA or an active mute group silences all of them (TODO(verify) pre-fader sends when muted).
// A send leaves the strip where its tap says (SEND_TAPS); into a linked bus pair it has a pan.
// Solo is PFL for strips, AFL for buses and masters (TODO(verify) the console's default).

import { BUSES, DCAS, MON_SOURCES, OFF_DB, OUT_TAPS, type Dca, type Eq, type Dyn, type Master, type SendTap, type Strip, type X32State } from './state'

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
  /** Per mix bus: level, and where it is taken (TAP: a subgroup and post-fader sends read 'pre' and
   * carry the fader in their gain). */
  sends: number[]
  taps: number[]
  /** Direct out: after the fader (mono), and 0 while muted. */
  out: number
  on: number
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
  on: number
}

export interface MasterGains {
  /** Main LR: L and R output; main C and matrices use `l` only. */
  l: number
  r: number
  matrix: number[]
  solo: number
  on: number
}

/** What a tap plays: a bus, main L/R/C, a matrix, a channel's direct out or the monitor. */
export type TapSource = `bus${number}` | 'mainL' | 'mainR' | 'mainC' | `mtx${number}` | `ch${number}` | `aux${number}` | `fx${number}` | 'monL' | 'monR' | 'off'

/** Tap points inside a channel, as the worklet keeps them (protocol.ts TAP). */
export const TAP = { in: 0, preEq: 1, postEq: 2, pre: 3, post: 4 } as const

/** An output's tap point (OUT_TAPS) as a worklet tap, and whether the channel's mute mutes it. */
export function outTap(name: string): { tap: number; mute: boolean } {
  const i = Math.max(0, (OUT_TAPS as readonly string[]).indexOf(name))
  return { tap: i >> 1, mute: i % 2 === 1 }
}

/** Where a strip's send to bus b comes from: its own tap, else the bus's; a linked pair follows its odd bus. */
export function sendTap(s: X32State, c: Strip, b: number): SendTap {
  const k = s.buses[b & ~1].link ? b & ~1 : b
  return c.sends[k].tap ?? s.buses[k].tap
}

export interface MixGains {
  strips: StripGains[]
  buses: BusGains[]
  main: MasterGains
  mainC: MasterGains
  matrices: MasterGains[]
  /** Source of each output jack, in OUTPUT_JACKS order (OUT 1-16, AUX OUT 1-6, MONITOR L/R). */
  outputs: TapSource[]
  outTaps: { tap: number; mute: boolean }[]
  /** Anything soloed: the monitor plays the solo bus instead of main LR. */
  soloActive: boolean
  /** Monitor (MONITOR OUT) and phones levels, linear; mono sums L and R. */
  monitor: number
  phones: number
  monitorMono: boolean
  /** What the monitor plays while nothing is soloed (MON_SOURCES index) and its trim, linear. */
  monSource: number
  monTrim: number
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
  return { l: on * bl, r: on * br, matrix: m.matrix.map((x) => (x.on ? on * dbToGain(x.level) : 0)), solo: m.solo ? (afl ? on : 1) : 0, on: m.mute ? 0 : 1 }
}

/** The DCAs a channel belongs to that are soloed. */
const dcaSoloed = (s: X32State, groups: boolean[]) => groups.some((on, i) => on && i < DCAS && s.dcas[i].solo)

/** A gate's or compressor's key is on the solo bus (UM 7.2.3, 7.2.4). */
const keySoloed = (s: X32State) => s.strips.some((c) => c.gate.key.solo) || ([...s.strips, ...s.buses, s.main, s.mainC, ...s.matrices] as { eq: Eq; dyn: Dyn }[]).some((c) => c.dyn.key.solo)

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
      sends: c.sends.map((own, b) => {
        if (b >= BUSES) return 0
        const linked = s.buses[b & ~1].link
        const x = linked ? c.sends[b & ~1] : own
        if (!x.on || x.level <= OFF_DB) return 0
        const tap = sendTap(s, c, b)
        const side = linked ? panGains(x.pan ?? c.pan)[b & 1] : 1
        return on * side * (tap === 'grp' ? f : dbToGain(x.level) * (tap === 'post' ? f : 1))
      }),
      taps: c.sends.map((_, b) => {
        const tap = b < BUSES ? sendTap(s, c, b) : 'post'
        return tap === 'post' || tap === 'grp' ? TAP.pre : TAP[tap]
      }),
      out: on * f,
      on,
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
      on,
      // Bus Solo AFL (MONITOR, UM 7.10.1): after the bus fader, else before it
      solo: b.solo || dcaSoloed(s, b.dca) ? ((b.solo ? s.setup.busAfl : s.setup.dcaAfl) ? out : 1) : 0,
    }
  })
  const soloActive = s.strips.some((c) => c.solo) || s.buses.some((b) => b.solo) || s.main.solo || s.mainC.solo || s.matrices.some((m) => m.solo) || s.dcas.some((d) => d.solo) || keySoloed(s)
  // ROUTING: OUT 1-16, AUX OUT 1-6; MONITOR L/R always play the monitor
  const outputs = [...s.routing.out, ...s.routing.aux, 'monL', 'monR'] as TapSource[]
  // talkback dims the monitor like DIM (TODO(verify) the X32's talkback dim)
  const dim = s.monitor.dim || s.talk.a || s.talk.b ? s.setup.dim : 0
  // Use Master Fader (UM 7.10.1): the main fader and mute turn the monitor; LR is then taken before them
  const fdr = s.setup.masterFader ? (s.main.mute ? 0 : dbToGain(s.main.fader)) : 1
  const source = Math.max(0, (MON_SOURCES as readonly string[]).indexOf(s.monitor.source))
  return {
    strips,
    buses,
    main: master(s.main, true),
    mainC: master(s.mainC, false),
    matrices: s.matrices.map((m) => master(m, false, s.setup.busAfl)),
    outputs,
    outTaps: [...s.routing.outTap, ...s.routing.auxTap, 'Post Fader', 'Post Fader'].map(outTap),
    soloActive,
    monitor: fdr * dbToGain(s.monitor.level <= OFF_DB ? OFF_DB : s.monitor.level + dim),
    phones: fdr * dbToGain(s.monitor.phones),
    monitorMono: s.monitor.mono,
    monSource: s.setup.masterFader && (MON_SOURCES[source] === 'LR' || MON_SOURCES[source] === 'LR AFL') ? MON_SOURCES.indexOf('LR PFL') : source,
    monTrim: dbToGain(s.monitor.trim),
  }
}
