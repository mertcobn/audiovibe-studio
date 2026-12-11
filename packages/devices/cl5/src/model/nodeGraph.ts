// The mixer's processing nodes (OM p63 Block Diagram): every input channel and every bus is a node
// that sums its input row, runs it through its HPF and EQ (audio/eqDsp.ts) and gives two columns,
// PRE EQ and POST EQ (consoleSources.ts nodeColumn). Everything after the EQ reads those columns:
// sends, TO ST, buses, direct and insert outs, cue, output ports (signalPath.ts graph mode).
//
//   input channel  row = its patched signal (lrMono.ts channelInputRow, rack returns included)
//                  PRE EQ = after the HPF, POST EQ = after ATT and the 4 bands
//   bus            row = the bus sum (signalPath.ts busFeeds: the channels and buses feeding it)
//                  PRE EQ = the sum, POST EQ = after ATT and the 4 bands
//
// The mixer runs the nodes in `order`: a node after the nodes it reads. A loop (an effect return
// fed back into its own effect, RM p138 NOTE) reads the last render quantum of the node that has
// not run yet, so it is delayed by 128 samples and never hangs.

import type { Source } from './sourceBasis'
import type { ConsoleState } from './console'
import { isInput } from './ids'
import { consoleFeeds } from './rackPath'
import { inputRow, type BusFeeds } from './signalPath'
import { BUS_IDS, nodeBase, nodeColumn, NODE_IDS } from './consoleSources'
import type { EqParams } from '../audio/eqDsp'
import { KEY_SELF_EQ, KEY_SELF_PRE } from '../audio/dynDsp'
import type { DynamicsState } from './dynamics'
import { channelInserts, type ChannelInsert } from './rackProc'

export interface ConsoleGraph {
  /** Graph-mode bus feeds: the base of every tap row (outputPorts.ts, monitorPath.ts, rackPath.ts). */
  feeds: BusFeeds
  /** Input row of each node, NODE_IDS order; null when nothing reaches it. */
  rows: (number[] | null)[]
  /** HPF and EQ settings of each node. */
  eq: EqParams[]
  /** Dynamics of each node, after its EQ: two on input channels, one on output channels (RM p61). */
  dyn: DynamicsState[][]
  /** KEY IN of each processor: a node's POST EQ column, KEY_SELF_PRE or KEY_SELF_EQ (RM p62-63). */
  keys: number[][]
  /** Inserts of each node through a rack unit that processes (rackProc.ts). */
  inserts: ChannelInsert[][]
  /** Order in which the mixer runs the nodes (node indexes). */
  order: number[]
}

/** The HPF (input channels only) and EQ settings of a channel, as the DSP takes them. */
export function eqParams(c: ConsoleState, id: string): EqParams {
  const ch = c.channels[id]
  return {
    hpf: isInput(id) ? { on: ch.hpf.on, freq: ch.hpf.freq, slope: ch.hpf.slope } : null,
    eq: { on: ch.eq.on, type: ch.eq.type, att: ch.eq.att, bands: ch.eq.bands.map((b) => ({ ...b })) },
  }
}

/**
 * A running order for the nodes: each node after every node whose columns its row reads.
 * Nodes in a loop keep their NODE_IDS order (the first one reads the others one quantum late).
 */
export function nodeOrder(rows: (number[] | null)[], inputs: number, keys: number[][] = []): number[] {
  const base = nodeBase(inputs)
  const n = rows.length
  const deps: number[][] = rows.map((row, k) => {
    const d: number[] = []
    if (row)
      for (let j = 0; j < n; j++) if (j !== k && (row[base + 2 * j] || row[base + 2 * j + 1])) d.push(j)
    // a processor keyed by another node runs after it
    for (const col of keys[k] ?? []) {
      const j = Math.floor((col - base) / 2)
      if (col >= base && j !== k && j < n && !d.includes(j)) d.push(j)
    }
    return d
  })
  const done = new Array<boolean>(n).fill(false)
  const order: number[] = []
  while (order.length < n) {
    let progress = false
    for (let k = 0; k < n; k++) {
      if (done[k] || !deps[k].every((j) => done[j])) continue
      done[k] = true
      order.push(k)
      progress = true
    }
    if (!progress) {
      // a loop: run its first node now
      const k = done.indexOf(false)
      done[k] = true
      order.push(k)
    }
  }
  return order
}

/** KEY IN of a processor as the mixer reads it: SELF PRE/POST EQ, or a channel's POST EQ column. */
export function keyColumn(inputs: number, keyIn: string): number {
  if (keyIn === 'SELF PRE EQ') return KEY_SELF_PRE
  if (keyIn === 'SELF POST EQ' || !NODE_IDS.includes(keyIn)) return KEY_SELF_EQ
  return nodeColumn(inputs, keyIn, 'POST EQ')
}

/** The whole console as the mixer runs it. */
export function consoleGraph(c: ConsoleState, device: Source, inputs: number): ConsoleGraph {
  const feeds = consoleFeeds(c, device, inputs, true)
  const rows = NODE_IDS.map((id) => (BUS_IDS.includes(id) ? feeds[id] : inputRow(c, feeds, id, device, inputs)))
  const dyn = NODE_IDS.map((id) => c.channels[id].dynamics.slice(0, isInput(id) ? 2 : 1))
  const keys = dyn.map((ds) => ds.map((d) => keyColumn(inputs, d.keyIn)))
  // only a processor that is on makes its key node run first
  const deps = keys.map((ks, k) => ks.filter((col, d) => dyn[k][d].on && col >= 0))
  return { feeds, rows, eq: NODE_IDS.map((id) => eqParams(c, id)), dyn, keys, inserts: NODE_IDS.map((id) => channelInserts(c, id, device)), order: nodeOrder(rows, inputs, deps) }
}
