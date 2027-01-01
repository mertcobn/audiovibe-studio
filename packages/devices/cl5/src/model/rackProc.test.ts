// Which rack units process the sound, where their outputs sit in a signal row, and the inserts
// through them (rackProc.ts).
import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck } from './lineCheck'
import { UNITY_STEP } from './fader'
import { mountPremium, mountRack } from './rack'
import { makeBasis } from './sourceBasis'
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

  it('an insert through a processing GEQ: the channel lists it with its point; a flat one too (it still delays, OM p54), BLANK not', () => {
    const c = produce(start, (x) => {
      x.channels.MIX3.insertOn = true
      x.channels.MIX3.insertPoint = 'PRE EQ'
      x.patch.output.GEQIN2L = 'INS1:MIX3'
      x.channels.MIX3.insertIn[0] = 'GEQ2L'
      x.channels.MIX3.fader = UNITY_STEP
    })
    expect(channelInserts(c, 'MIX3')).toEqual([{ slot: rackSlotIndex('geq', 2), side: 0, pre: true }])
    expect(channelInserts(produce(c, (x) => void (x.racks.geq[1].module = 'BLANK')), 'MIX3')).toEqual([])
    const p = produce(c, (x) => void (x.racks.geq[1].bands[0][10] = 5))
    expect(channelInserts(p, 'MIX3')).toEqual([{ slot: rackSlotIndex('geq', 2), side: 0, pre: true }])
    expect(consoleGraph(p, 1, N).inserts[nodeIndex('MIX3')]).toEqual([{ slot: rackSlotIndex('geq', 2), side: 0, pre: true }])
    const post = produce(p, (x) => void (x.channels.MIX3.insertPoint = 'PRE FADER'))
    expect(channelInserts(post, 'MIX3')[0].pre).toBe(false)
  })

  it('an insert returning from an OMNI IN jack: the channel lists the jack column, in insert order (RM p21)', () => {
    const basis = makeBasis(['Y1.1', 'Y1.2', 'OMNI1', 'OMNI2', 'OMNI3'])
    const c = produce(start, (x) => {
      x.channels.CH1.insertOn = true
      x.channels.CH1.insertPoint = 'PRE FADER'
      x.patch.output.OMNIOUT1 = 'INS1:CH1'
      x.channels.CH1.insertIn[0] = 'OMNI3'
    })
    expect(channelInserts(c, 'CH1', basis)).toEqual([{ slot: -1, side: 0, pre: false, col: 4 }])
    // the CL5 on its own (one device, no OMNI columns): the return is silent
    expect(channelInserts(c, 'CH1', 1)).toEqual([{ slot: -1, side: 0, pre: false, col: -1 }])
  })

  it('an insert returning from a DANTE port: the I/O device input patched to that port; an unpatched port is silent', () => {
    const basis = makeBasis(['Y1.1', 'Y1.2', 'Y1.3'])
    const c = produce(start, (x) => {
      x.channels.CH1.insertOn = true
      x.patch.output.DANTE9 = 'INS1:CH1'
      x.channels.CH1.insertIn[0] = 'DANTE40'
      x.dante.inputPatch[39] = { device: 1, ch: 3 }
    })
    expect(channelInserts(c, 'CH1', basis)[0].col).toBe(2)
    expect(channelInserts(produce(c, (x) => void (x.dante.inputPatch[39] = null)), 'CH1', basis)[0].col).toBe(-1)
  })

  it('PREMIUM RACK: DUAL runs unit A on L and B on R; STEREO unit A on both; BYPASS passes (RM p145)', () => {
    const d = produce(start, (x) => {
      mountPremium(x, 1, 'Portico5043', 'DUAL')
      x.racks.premium[0].units[1].THRESHOLD = -40
    })
    expect(rackSideProc(d, 'premium', 1, 'L')).toMatchObject({ kind: 'premium', type: 'Portico5043', params: { THRESHOLD: -20 } })
    expect(rackSideProc(d, 'premium', 1, 'R')).toMatchObject({ params: { THRESHOLD: -40 } })
    const st = produce(d, (x) => void (x.racks.premium[0].mount = 'STEREO'))
    expect(rackSideProc(st, 'premium', 1, 'R')).toMatchObject({ params: { THRESHOLD: -20 } })
    const by = produce(d, (x) => void (x.racks.premium[0].bypass[1] = true))
    expect(rackSideProc(by, 'premium', 1, 'R')).toBeNull()
    expect(rackSideProc(by, 'premium', 1, 'L')).not.toBeNull()
    // a U76 takes two spaces: the lower one is no unit of its own
    const u = produce(start, (x) => mountPremium(x, 1, 'U76', 'DUAL'))
    expect(rackSideProc(u, 'premium', 1, 'L')).not.toBeNull()
    expect(rackSideProc(u, 'premium', 2, 'L')).toBeNull()
  })

  it('Automixer: channel k is GEQ rack k/2 + 1, L then R, with its mode, group, weight and the group MUTE (RM p135-137)', () => {
    const d = produce(start, (x) => {
      mountRack(x, 'geq', 1, '8chAutomixer')
      x.racks.automix.ch[3].weight = -6
      x.racks.automix.ch[3].group = 'b'
      x.racks.automix.ch[0].mode = 'man'
      x.racks.automix.mute[1] = true
    })
    expect(rackSideProc(d, 'geq', 1, 'L')).toEqual({ kind: 'automix', ch: 0, group: 0, mode: 'man', weight: 0, mute: false })
    expect(rackSideProc(d, 'geq', 2, 'R')).toEqual({ kind: 'automix', ch: 3, group: 1, mode: 'auto', weight: -6, mute: true })
    // the 8ch module covers racks 1-4 only
    expect(rackSideProc(d, 'geq', 5, 'L')).toBeNull()
    // master OVERRIDE: channels without override go to mute
    const ov = produce(d, (x) => void (x.racks.automix.override[0] = true))
    expect(rackSideProc(ov, 'geq', 1, 'R')).toMatchObject({ mode: 'mute' })
  })
})
