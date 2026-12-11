// Signal through the virtual racks (build step 6). A rack output carries what is patched to its
// inputs, except where a unit processes: an EFFECT rack (rackEffect.ts) carries the input ×
// (1 − MIX BAL) and the effect sound (a source column) × MIX BAL; GEQ, PEQ, Automixer and premium
// units (rackProc.ts) carry their own output column.
//
//   EFFECT, 2 IN/2 OUT    both inputs patched: L → L, R → R (STEREO type effects, RM p138).
//                         One input patched: mono in, stereo out, to both outputs (RM p138).
//   EFFECT, 1 IN/2 OUT    its input to both outputs; L and R inputs are summed into it. TODO(verify)
//   8BandPEQ, Flex15GEQ,  unit A (L) → A, B (R) → B; a STEREO Premium Rack L → L, R → R.
//   Premium Rack
//   31BandGEQ             one unit per rack: L → L only.
//   Automixer, BLANK      no signal (Automixer is not modelled yet).
//
// Rack inputs are output ports (FXIN1L ← MIX17, RM p16) and rack outputs are input ports
// (ST IN 1L ← FX1L), so a send and return through a rack is: buses → rack input (portFeeds) →
// rack output → input channel → buses again. consoleFeeds() goes round that loop a few times;
// an effect return fed back into its own effect (RM p138 NOTE: "possibly causing oscillation")
// stops after those passes instead of growing for ever.

import type { Source } from './sourceBasis'
import type { ConsoleState } from './console'
import { effectType } from './effect'
import { portFeeds } from './outputPorts'
import { coveredBy, rackModule, type RackKind } from './rack'
import { rackOutColumn, rackSideProc, RACK_SLOTS } from './rackProc'
import { FX_INPUT_PORTS, fx, GEQ_INPUT_PORTS, GEQ_OUTPUT_PORTS, pr, PR_INPUT_PORTS } from './patch'
import { busFeeds, type BusFeeds } from './signalPath'
import { fxWetColumn, zeroRow } from './consoleSources'
import { rackMixBal } from './reverb'
import { rackEffect } from './rackEffect'
import { isFxSettings, type RackEffectSettings } from '../audio/rackEffect'

type Row = number[]

/** The rack output ports: FX1L-FX8R, PR1L-PR8R, GEQ1L-GEQ16R (patch.ts). */
const RACK_OUT = /^(FX|PR|GEQ)(\d+)([LR])$/

const KIND: Record<string, RackKind> = { FX: 'fx', PR: 'premium', GEQ: 'geq' }

/** Input port of a rack side: FX1L → FXIN1L. */
const inPort = (prefix: string, n: number, side: string) => `${prefix}IN${n}${side}`

/** Is a rack output port? */
export const isRackOutput = (port: string | null | undefined): boolean => !!port && RACK_OUT.test(port)

/** The rack input ports whose signal a rack output carries (rules above). */
export function rackThrough(c: ConsoleState, out: string): string[] {
  const m = RACK_OUT.exec(out)
  if (!m) return []
  const [, prefix, num, side] = m
  const n = Number(num)
  const kind = KIND[prefix]
  if (coveredBy(c, kind, n) !== null) return []
  const module = rackModule(c, kind, n)
  const L = inPort(prefix, n, 'L')
  const R = inPort(prefix, n, 'R')
  const own = inPort(prefix, n, side)
  if (module === 'BLANK' || module === '16chAutomixer' || module === '8chAutomixer') return []
  if (module === '31BandGEQ') return side === 'L' ? [L] : []
  if (kind === 'fx' && module === 'EFFECT') {
    if (effectType(c.racks.fx[n - 1].effect).ins === 1) return [L, R]
    const patched = (p: string) => !!c.patch.output[p]
    // One input of a two-input effect: mono in, stereo out (RM p138)
    if (patched(L) !== patched(R)) return [patched(L) ? L : R]
    return [own]
  }
  return [own]
}

/** Rack outputs that an input channel listens to: only those need a signal. */
function usedRackOutputs(c: ConsoleState): string[] {
  return [...new Set(Object.values(c.patch.input).filter((p): p is string => isRackOutput(p)))]
}

/**
 * What every used rack output carries, from the rack inputs' feeds (portFeeds of FXIN… ports)
 * on the given bus feeds.
 */
export function rackReturns(c: ConsoleState, device: Source, inputs: number, bus: BusFeeds): Record<string, Row> {
  const outs = usedRackOutputs(c)
  const through = Object.fromEntries(outs.map((o) => [o, rackThrough(c, o)]))
  const ins = portFeeds(c, device, inputs, [...new Set(Object.values(through).flat())], bus)
  const out: Record<string, Row> = {}
  for (const o of outs) out[o] = rackOutputRow(c, o, ins, inputs)
  return out
}

/**
 * The signal of a rack output from its inputs' rows: the input (rackThrough), and for an EFFECT
 * rack making a reverb the reverb sound mixed by MIX BAL (reverb.ts).
 */
function rackOutputRow(c: ConsoleState, out: string, ins: Record<string, Row>, inputs: number): Row {
  const row = zeroRow(inputs)
  const m = RACK_OUT.exec(out)
  // a unit that processes: its output is made in the mixer (rackProc.ts)
  if (m && rackSideProc(c, KIND[m[1]], Number(m[2]), m[3] as 'L' | 'R')) {
    row[rackOutColumn(inputs, KIND[m[1]], Number(m[2]), m[3] as 'L' | 'R')] = 1
    return row
  }
  let dry = 1
  if (m && m[1] === 'FX' && rackEffect(c, Number(m[2]))) {
    const n = Number(m[2])
    const wet = rackMixBal(c, n)
    dry = 1 - wet
    row[fxWetColumn(inputs, n, m[3] as 'L' | 'R')] = wet
  }
  if (dry > 0) for (const p of rackThrough(c, out)) ins[p]?.forEach((g, i) => (row[i] += g * dry))
  return row
}

/** What one rack output (FX1L, PR3R…) carries on the given bus feeds: what the CUE button of the rack's window hears (RM p141, p146). */
export function rackOutRow(c: ConsoleState, device: Source, inputs: number, bus: BusFeeds, out: string): Row {
  return rackOutputRow(c, out, portFeeds(c, device, inputs, rackThrough(c, out), bus), inputs)
}

/** What goes into the effect of each EFFECT rack 1-8 (null: none), on the final bus feeds. */
export interface RackReverbFeed {
  settings: RackEffectSettings
  /** The effect's input: a mono effect (1 IN, and the reverbs) hears the rack's inputs as rackThrough routes them, summed; a 2 IN effect's L input. */
  row: Row
  /** The R input of a 2 IN effect other than a reverb (with one input patched: the same as L, RM p138). */
  rowR?: Row
}

export function reverbFeeds(c: ConsoleState, device: Source, inputs: number, bus: BusFeeds): (RackReverbFeed | null)[] {
  const racks = Array.from({ length: 8 }, (_, i) => i + 1)
  const settings = racks.map((n) => rackEffect(c, n))
  const stereo = racks.map((n, k) => !!settings[k] && isFxSettings(settings[k]) && effectType(c.racks.fx[n - 1].effect).ins === 2)
  const sidePorts = racks.map((n, k) => (settings[k] ? [rackThrough(c, fx(n, 'L')), rackThrough(c, fx(n, 'R'))] : [[], []]))
  const ports = sidePorts.map(([l, r]) => [...new Set([...l, ...r])])
  const rows = portFeeds(c, device, inputs, [...new Set(ports.flat())], bus)
  const sum = (list: string[], scale: number) => {
    const row = zeroRow(inputs)
    for (const p of list) rows[p].forEach((g, i) => (row[i] += g * scale))
    return row
  }
  return racks.map((n, k) => {
    const s = settings[k]
    if (!s) return null
    if (stereo[k]) return { settings: s, row: sum(sidePorts[k][0], 1), rowR: sum(sidePorts[k][1], 1) }
    // both inputs of a 2 IN reverb: L and R summed at half level each (a mono reverb); one input or a 1 IN effect: as they are
    const scale = effectType(c.racks.fx[n - 1].effect).ins === 2 && ports[k].length === 2 ? 0.5 : 1
    return { settings: s, row: sum(ports[k], scale) }
  })
}

/**
 * The input of every rack unit that processes (rackProc.ts), per slot L and R (null: none), on the
 * final bus feeds: what its patch sends it (rackThrough of its output).
 */
export function rackProcFeeds(c: ConsoleState, device: Source, inputs: number, bus: BusFeeds): [Row | null, Row | null][] {
  const sides = RACK_SLOTS.map(({ kind, n }) => (['L', 'R'] as const).map((side) => (rackSideProc(c, kind, n, side) ? rackThrough(c, `${PREFIX[kind]}${n}${side}`) : null)))
  const rows = portFeeds(c, device, inputs, [...new Set(sides.flat(2).filter((p): p is string => !!p))], bus)
  return sides.map((pair) =>
    pair.map((ports) => {
      if (!ports) return null
      const row = zeroRow(inputs)
      for (const p of ports) rows[p]?.forEach((g, i) => (row[i] += g))
      return row
    }),
  ) as [Row | null, Row | null][]
}

const PREFIX: Record<RackKind, string> = { geq: 'GEQ', fx: 'FX', premium: 'PR' }

const rackOuts = (f: (n: number, side: 'L' | 'R') => string) => Array.from({ length: 8 }, (_, i) => [f(i + 1, 'L'), f(i + 1, 'R')]).flat()

/** Every rack input and output port, in a fixed order: the meters of the racks and of the return channels. */
export const RACK_METER_PORTS: string[] = [...FX_INPUT_PORTS, ...rackOuts(fx), ...PR_INPUT_PORTS, ...rackOuts(pr), ...GEQ_INPUT_PORTS, ...GEQ_OUTPUT_PORTS]

/** The signal at every rack input and output port (RACK_METER_PORTS), on the final bus feeds. */
export function rackPortRows(c: ConsoleState, device: Source, inputs: number, bus: BusFeeds): number[][] {
  const ins = RACK_METER_PORTS.filter((p) => !isRackOutput(p))
  const rows = portFeeds(c, device, inputs, ins, bus)
  return RACK_METER_PORTS.map((p) => rows[p] ?? rackOutputRow(c, p, rows, inputs))
}

function sameRows(a: Record<string, Row>, b: Record<string, Row>): boolean {
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) return false
  return keys.every((k) => b[k] && a[k].every((v, i) => v === b[k][i]))
}

/** Trips round the bus → rack → channel → bus loop: an effect return into another effect still arrives. */
export const RACK_PASSES = 3

/**
 * The whole console's bus feeds with the racks in the loop: what every bus hears from each
 * device input, effect returns included. Use this, not busFeeds(), wherever rack returns count.
 * In graph mode (signalPath.ts) a return reads the node columns of what feeds the rack, so a
 * return fed back into its own effect is a loop the mixer runs with one render quantum of delay.
 */
export function consoleFeeds(c: ConsoleState, device: Source, inputs: number, graph = false): BusFeeds {
  let feeds = busFeeds(c, device, inputs, {}, graph)
  if (!usedRackOutputs(c).length) return feeds
  let last: Record<string, Row> | null = null
  for (let k = 0; k < RACK_PASSES; k++) {
    const returns = rackReturns(c, device, inputs, feeds)
    // the returns no longer change: another pass would give the same feeds
    if (last && sameRows(last, returns)) break
    last = returns
    feeds = busFeeds(c, device, inputs, returns, graph)
  }
  return feeds
}
