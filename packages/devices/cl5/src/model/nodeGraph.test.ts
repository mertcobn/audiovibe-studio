import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck } from './lineCheck'
import { UNITY_STEP } from './fader'
import { consoleGraph, eqParams, nodeOrder } from './nodeGraph'
import { KEY_SELF_EQ, KEY_SELF_PRE } from '../audio/dynDsp'
import { consoleFeeds, rackPortRows, reverbFeeds } from './rackPath'
import { portFeeds } from './outputPorts'
import { monitorFeeds } from './monitorPath'
import { BUS_IDS, nodeBase, nodeColumn, nodeIndex, NODE_IDS, rowWidth } from './consoleSources'

const N = 32
const start = produce(createInitialConsole(), applyLineCheck)
type C = typeof start
type Row = number[]

/**
 * A graph-mode row expanded down to the device inputs with every node flat (its PRE EQ and POST EQ
 * columns carry its input row): what flat mode computes.
 */
function flatten(rows: (Row | null)[], row: Row, depth = 0): Row {
  const base = nodeBase(N)
  const out = row.slice()
  if (depth > 8) throw new Error('loop')
  for (let k = 0; k < NODE_IDS.length; k++) {
    const g = out[base + 2 * k] + out[base + 2 * k + 1]
    out[base + 2 * k] = out[base + 2 * k + 1] = 0
    if (g === 0 || !rows[k]) continue
    flatten(rows, rows[k]!, depth + 1).forEach((v, i) => (out[i] += v * g))
  }
  return out
}

const close = (a: Row, b: Row) => {
  expect(a).toHaveLength(b.length)
  a.forEach((v, i) => expect(v, `column ${i}`).toBeCloseTo(b[i], 9))
}

const PORTS = ['DANTE1', 'DANTE2', 'DANTE25', 'DANTE33', 'DANTE34', 'DANTE41', 'DANTE42', 'DANTE43', 'DANTE44', 'OMNIOUT1', 'OMNIOUT7', 'FXIN1L']

/** Graph mode, expanded, must equal flat mode everywhere while every EQ is flat. */
function sameAsFlat(c: C) {
  const g = consoleGraph(c, 1, N)
  const flat = consoleFeeds(c, 1, N)
  const fl = (r: Row) => flatten(g.rows, r)
  for (const b of BUS_IDS) close(fl(g.feeds[b]), flat[b])
  const pg = portFeeds(c, 1, N, PORTS, g.feeds)
  const pf = portFeeds(c, 1, N, PORTS, flat)
  for (const p of PORTS) close(fl(pg[p]), pf[p])
  const mg = monitorFeeds(c, 1, N, g.feeds)
  const mf = monitorFeeds(c, 1, N, flat)
  for (const k of ['cue', 'cueOut', 'monitor', 'phones', 'monitorOut'] as const) mg[k].forEach((r, i) => close(fl(r), mf[k][i]))
  rackPortRows(c, 1, N, g.feeds).forEach((r, i) => close(fl(r), rackPortRows(c, 1, N, flat)[i]))
  const rf = reverbFeeds(c, 1, N, flat)
  reverbFeeds(c, 1, N, g.feeds).forEach((r, i) => (r ? close(fl(r.row), rf[i]!.row) : expect(rf[i]).toBeNull()))
}

describe('mixer nodes: every channel and bus runs its HPF and EQ (nodeGraph.ts)', () => {
  it('node columns follow the sources and the rack outputs: 88 input channels, then 35 buses, PRE EQ and POST EQ each', () => {
    expect(NODE_IDS).toHaveLength(123)
    expect(nodeColumn(N, 'CH1', 'PRE EQ')).toBe(115)
    expect(nodeColumn(N, 'CH1', 'POST EQ')).toBe(116)
    expect(nodeColumn(N, 'STL', 'PRE EQ')).toBe(115 + 2 * 88)
    expect(nodeColumn(N, 'MTRX8', 'POST EQ')).toBe(rowWidth(N) - 1)
  })

  it('factory with line check: the same as the flat path', () => sameAsFlat(start))

  const sends = produce(start, (x) => {
    x.buses.mix[0].type = 'VARI_PRE_EQ'
    x.buses.mix[2].type = 'FIXED'
    for (const id of ['CH1', 'CH2', 'CH3', 'CH4', 'CH5']) {
      const ch = x.channels[id]
      ch.sends[0] = { ...ch.sends[0], on: true, pre: true, level: UNITY_STEP }
      ch.sends[1] = { ...ch.sends[1], on: true, pre: false, level: UNITY_STEP }
      ch.sends[4] = { ...ch.sends[4], on: true, level: UNITY_STEP }
      ch.sends[24] = { ...ch.sends[24], on: true, level: UNITY_STEP }
    }
    x.channels.MIX1.fader = x.channels.MIX2.fader = x.channels.MIX5.fader = UNITY_STEP
    x.channels.MIX1.toStereo = true
    x.channels.MIX1.sends[0] = { ...x.channels.MIX1.sends[0], on: true, level: UNITY_STEP }
    x.channels.MTRX1.fader = UNITY_STEP
  })

  it('sends (VARI PRE EQ, PRE FADER, FIXED, MATRIX), MIX → STEREO and MIX → MATRIX: the same as flat', () => sameAsFlat(sends))

  it('a VARI [PRE EQ] pre send reads the channel PRE EQ, a post send POST EQ; MIX → STEREO reads MIX POST EQ', () => {
    const g = consoleGraph(sends, 1, N)
    expect(g.feeds.MIX1[nodeColumn(N, 'CH1', 'PRE EQ')]).toBeGreaterThan(0)
    expect(g.feeds.MIX1[nodeColumn(N, 'CH1', 'POST EQ')]).toBe(0)
    expect(g.feeds.MIX2[nodeColumn(N, 'CH1', 'POST EQ')]).toBeGreaterThan(0)
    expect(g.feeds.MIX2[nodeColumn(N, 'CH1', 'PRE EQ')]).toBe(0)
    expect(g.feeds.STL[nodeColumn(N, 'MIX1', 'POST EQ')]).toBeGreaterThan(0)
    expect(g.feeds.MTRX1[nodeColumn(N, 'MIX1', 'POST EQ')]).toBeGreaterThan(0)
    // no bus reads a device input directly: every channel goes through its node
    for (const b of BUS_IDS) for (let i = 0; i < N; i++) expect(g.feeds[b][i]).toBe(0)
    // a channel node's row is its patched signal: CH5 ← Rio input 5
    expect(g.rows[nodeIndex('CH5')]![4]).toBe(1)
  })

  const outs = produce(sends, (x) => {
    x.patch.output.DANTE41 = 'DO:CH5'
    x.channels.CH5.directOutOn = true
    x.patch.output.DANTE42 = 'INS1:CH6'
    x.patch.output.DANTE43 = 'INS1:MIX2'
    x.patch.output.DANTE44 = 'DO:CH7'
    x.channels.CH7.directOutOn = true
    x.channels.CH7.directOutPoint = 'PRE EQ'
  })

  it('direct outs and insert outs at every point: the same as flat', { timeout: 30000 }, () => {
    for (const point of ['PRE HPF', 'PRE EQ', 'PRE FADER', 'POST ON'] as const)
      for (const ins of ['PRE EQ', 'PRE FADER', 'POST ON'] as const)
        sameAsFlat(
          produce(outs, (x) => {
            x.channels.CH5.directOutPoint = point
            x.channels.CH6.insertPoint = ins
            x.channels.MIX2.insertPoint = ins
          }),
        )
  })

  it('direct out PRE HPF reads the patched signal, PRE EQ the PRE EQ column, PRE FADER after the EQ', () => {
    const port = (c: C) => portFeeds(c, 1, N, ['DANTE41'], consoleGraph(c, 1, N).feeds).DANTE41
    const at = (p: 'PRE HPF' | 'PRE EQ' | 'PRE FADER') => port(produce(outs, (x) => void (x.channels.CH5.directOutPoint = p)))
    expect(at('PRE HPF')[4]).toBe(1)
    expect(at('PRE EQ')[nodeColumn(N, 'CH5', 'PRE EQ')]).toBe(1)
    expect(at('PRE FADER')[nodeColumn(N, 'CH5', 'POST EQ')]).toBe(1)
  })

  it('effect send and return (dry and with the reverb), and cues and DEFINE monitoring: the same as flat', () => {
    const fx = produce(start, (x) => {
      x.channels.CH5.sends[16].level = UNITY_STEP
      x.channels.MIX17.fader = UNITY_STEP
      x.channels.STIN1L.fader = x.channels.STIN1R.fader = UNITY_STEP
    })
    sameAsFlat(fx)
    sameAsFlat(produce(fx, (x) => void (x.racks.fx[0].bypass = true)))
    sameAsFlat(
      produce(sends, (x) => {
        x.channels.CH3.cue = true
      }),
    )
    sameAsFlat(
      produce(sends, (x) => {
        x.channels.MIX1.cue = true
        x.monitor.monitor.source = 'DEFINE'
        x.monitor.monitor.define = ['MIX1', 'STEREO', 'MTRX1']
      }),
    )
  })

  it('running order: a node after the nodes it reads; channels before MIX, MIX before STEREO, both before MATRIX', () => {
    const g = consoleGraph(sends, 1, N)
    const pos = (id: string) => g.order.indexOf(nodeIndex(id))
    expect([...g.order].sort((a, b) => a - b)).toEqual(NODE_IDS.map((_, k) => k))
    expect(pos('CH1')).toBeLessThan(pos('MIX1'))
    expect(pos('MIX1')).toBeLessThan(pos('STL'))
    expect(pos('MIX1')).toBeLessThan(pos('MTRX1'))
    // STEREO → MATRIX 2 at 0 dB: MATRIX 2 runs after STEREO L
    const st = consoleGraph(produce(sends, (x) => void (x.channels.STL.sends[1] = { ...x.channels.STL.sends[1], on: true, level: UNITY_STEP })), 1, N)
    expect(st.order.indexOf(nodeIndex('STL'))).toBeLessThan(st.order.indexOf(nodeIndex('MTRX2')))
  })

  it('an effect return fed back into its own effect is a loop: the order still holds every node once', () => {
    const loop = produce(start, (x) => {
      x.channels.STIN1L.sends[16] = { ...x.channels.STIN1L.sends[16], on: true, level: UNITY_STEP }
      x.channels.STIN1L.fader = UNITY_STEP
      x.channels.MIX17.fader = UNITY_STEP
      x.racks.fx[0].bypass = true
    })
    const g = consoleGraph(loop, 1, N)
    expect(g.rows[nodeIndex('STIN1L')]![nodeColumn(N, 'MIX17', 'POST EQ')]).toBeGreaterThan(0)
    expect(g.feeds.MIX17[nodeColumn(N, 'STIN1L', 'POST EQ')]).toBeGreaterThan(0)
    expect(new Set(g.order).size).toBe(NODE_IDS.length)
    expect(nodeOrder([[0, 0, 0, 1], [0, 0, 1, 0]], 0)).toEqual([0, 1])
  })

  it('EQ settings per node: input channels with their HPF, output channels without', () => {
    const c = produce(start, (x) => {
      x.channels.CH3.hpf.on = true
      x.channels.CH3.eq.bands[1].gain = 6
    })
    expect(eqParams(c, 'CH3').hpf).toEqual({ on: true, freq: 80, slope: -12 })
    expect(eqParams(c, 'CH3').eq.bands[1].gain).toBe(6)
    expect(eqParams(c, 'MIX1').hpf).toBeNull()
    expect(consoleGraph(c, 1, N).eq[nodeIndex('CH3')].eq.bands[1].gain).toBe(6)
  })

  it('dynamics per node: two on input channels, one on output channels; KEY IN as a column, and the key node runs first', () => {
    const c = produce(start, (x) => {
      Object.assign(x.channels.CH5.dynamics[0], { on: true, type: 'DUCKING', keyIn: 'CH2' })
      Object.assign(x.channels.CH5.dynamics[1], { on: true, keyIn: 'SELF PRE EQ' })
      Object.assign(x.channels.MIX1.dynamics[0], { on: true, keyIn: 'MIX21' })
    })
    const g = consoleGraph(c, 1, N)
    expect(g.dyn[nodeIndex('CH5')]).toHaveLength(2)
    expect(g.dyn[nodeIndex('MIX1')]).toHaveLength(1)
    expect(g.dyn[nodeIndex('CH5')][0].type).toBe('DUCKING')
    expect(g.keys[nodeIndex('CH5')]).toEqual([nodeColumn(N, 'CH2', 'POST EQ'), KEY_SELF_PRE])
    expect(g.keys[nodeIndex('MIX1')]).toEqual([nodeColumn(N, 'MIX21', 'POST EQ')])
    expect(g.keys[nodeIndex('CH1')]).toEqual([KEY_SELF_EQ, KEY_SELF_EQ])
    expect(g.order.indexOf(nodeIndex('CH2'))).toBeLessThan(g.order.indexOf(nodeIndex('CH5')))
    expect(g.order.indexOf(nodeIndex('MIX21'))).toBeLessThan(g.order.indexOf(nodeIndex('MIX1')))
  })
})
