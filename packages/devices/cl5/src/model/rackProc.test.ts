// Which rack units process the sound, where their outputs sit in a signal row, and the inserts
// through them (rackProc.ts).
import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck } from './lineCheck'
import { UNITY_STEP } from './fader'
import { mountRack } from './rack'
import { channelInserts, rackOutColumn, rackProcs, RACK_SLOTS, rackSideProc, rackSlotIndex } from './rackProc'
import { consoleGraph } from './nodeGraph'
import { rackPortRows, RACK_METER_PORTS } from './rackPath'
import { nodeIndex, rowWidth } from './consoleSources'

const N = 32
const start = produce(createInitialConsole(), applyLineCheck)

describe('rack units that process (rackProc.ts)', () => {
  it('32 slots: GEQ 1-16, EFFECT 1-8, PREMIUM 1-8; columns inside a row', () => {
    expect(RACK_SLOTS).toHaveLength(32)
    expect(rackSlotIndex('geq', 1)).toBe(0)
    expect(rackSlotIndex('fx', 1)).toBe(16)
    expect(rackSlotIndex('premium', 8)).toBe(31)
    expect(rackOutColumn(N, 'premium', 8, 'R')).toBeLessThan(rowWidth(N))
  })

  it('factory: nothing processes (GEQs ON but flat, reverbs run elsewhere, premium racks blank)', () => {
    expect(rackProcs(start).flat().every((p) => p === null)).toBe(true)
  })

  it('a 31BandGEQ with a band moved processes on L only; GEQ OFF passes', () => {
    const c = produce(start, (x) => void (x.racks.geq[2].bands[0][17] = -6))
    expect(rackSideProc(c, 'geq', 3, 'L')).toEqual({ kind: 'geq', bands: c.racks.geq[2].bands[0] })
    expect(rackSideProc(c, 'geq', 3, 'R')).toBeNull()
    const off = produce(c, (x) => void (x.racks.geq[2].on[0] = false))
    expect(rackSideProc(off, 'geq', 3, 'L')).toBeNull()
  })

  it('Flex15GEQ and 8BandPEQ: unit B on the R side', () => {
    const c = produce(start, (x) => {
      mountRack(x, 'geq', 4, 'Flex15GEQ')
      x.racks.geq[3].on = [true, true]
      x.racks.geq[3].bands[1][5] = 4
      mountRack(x, 'geq', 5, '8BandPEQ')
      x.racks.geq[4].on = [true, true]
      x.racks.geq[4].peq[1].bands[2].gain = 3
    })
    expect(rackSideProc(c, 'geq', 4, 'L')).toBeNull()
    expect(rackSideProc(c, 'geq', 4, 'R')?.kind).toBe('geq')
    expect(rackSideProc(c, 'geq', 5, 'R')?.kind).toBe('peq')
  })

  it('a processing GEQ: its output port reads its own column, not its input', () => {
    const c = produce(start, (x) => {
      x.racks.geq[0].bands[0][17] = -6
      x.patch.output.GEQIN1L = 'MIX1'
    })
    const g = consoleGraph(c, 1, N)
    const rows = rackPortRows(c, 1, N, g.feeds)
    const out = rows[RACK_METER_PORTS.indexOf('GEQ1L')]
    expect(out[rackOutColumn(N, 'geq', 1, 'L')]).toBe(1)
    expect(out.filter((v) => v !== 0)).toHaveLength(1)
  })

  it('an insert through a processing GEQ: the channel lists it with its point; a flat one is not listed', () => {
    const c = produce(start, (x) => {
      x.channels.MIX3.insertOn = true
      x.channels.MIX3.insertPoint = 'PRE EQ'
      x.patch.output.GEQIN2L = 'INS1:MIX3'
      x.channels.MIX3.insertIn[0] = 'GEQ2L'
      x.channels.MIX3.fader = UNITY_STEP
    })
    expect(channelInserts(c, 'MIX3')).toEqual([])
    const p = produce(c, (x) => void (x.racks.geq[1].bands[0][10] = 5))
    expect(channelInserts(p, 'MIX3')).toEqual([{ slot: rackSlotIndex('geq', 2), side: 0, pre: true }])
    expect(consoleGraph(p, 1, N).inserts[nodeIndex('MIX3')]).toEqual([{ slot: rackSlotIndex('geq', 2), side: 0, pre: true }])
    const post = produce(p, (x) => void (x.channels.MIX3.insertPoint = 'PRE FADER'))
    expect(channelInserts(post, 'MIX3')[0].pre).toBe(false)
  })
})
