import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { mountRack } from './rack'
import {
  applyGeq,
  assignedBand,
  availableBands,
  bandsOf,
  canPasteGeq,
  FADER_GROUPS,
  flatGeq,
  gainToStep,
  GEQ_FREQS,
  geqName,
  linkGeq,
  linkPair,
  linkPartner,
  pressBandOn,
  setBand,
  stepToGain,
  toggleGeqOn,
  unlinkGeq,
} from './geq'

const c = createInitialConsole()
const g1 = { kind: 'geq', n: 1, u: 0 } as const
const g2 = { kind: 'geq', n: 2, u: 0 } as const

describe('GEQ bands (RM p128-130)', () => {
  it('31 bands, ±15 dB, six FADER ASSIGN groups of eight', () => {
    expect(GEQ_FREQS).toHaveLength(31)
    expect(FADER_GROUPS.map((g) => GEQ_FREQS[g.first])).toEqual(['20', '63', '200', '630', '2k', '4k'])
    expect(FADER_GROUPS.map((g) => GEQ_FREQS[g.first + 7])).toEqual(['100', '315', '1k', '3.15k', '10k', '20k'])
    const d = produce(c, (x) => void setBand(x, g1, 3, 20))
    expect(bandsOf(d, g1)[3]).toBe(15)
  })

  it('Centralogic fader center is flat; group 2 fader 1 is 200 Hz', () => {
    expect(stepToGain(gainToStep(0))).toBe(0)
    expect(stepToGain(gainToStep(-6))).toBe(-6)
    expect(GEQ_FREQS[assignedBand(2, 0)]).toBe('200')
  })

  it('FLAT and GEQ ON', () => {
    const d = produce(c, (x) => {
      setBand(x, g1, 3, 6)
      flatGeq(x, g1)
      toggleGeqOn(x, g1)
    })
    expect(bandsOf(d, g1).every((g) => g === 0)).toBe(true)
    expect(d.racks.geq[0].on[0]).toBe(false)
  })

  it('band [ON] key: lit key flattens, pressing again restores; another key cancels (RM p130 NOTE)', () => {
    let mem = null as ReturnType<typeof pressBandOn>
    const d = produce(c, (x) => {
      setBand(x, g1, 5, 4)
      mem = pressBandOn(x, g1, 5, null)
    })
    expect(bandsOf(d, g1)[5]).toBe(0)
    const e = produce(d, (x) => void pressBandOn(x, g1, 5, mem))
    expect(bandsOf(e, g1)[5]).toBe(4)
    const f = produce(d, (x) => {
      mem = pressBandOn(x, g1, 6, mem)
      pressBandOn(x, g1, 5, mem)
    })
    expect(bandsOf(f, g1)[5]).toBe(0)
  })
})

describe('Flex15GEQ (RM p128, p131)', () => {
  const flex = produce(c, (x) => mountRack(x, 'geq', 3, 'Flex15GEQ'))
  const a = { kind: 'geq', n: 3, u: 0 } as const
  it('names A and B; a 16th band stays flat', () => {
    expect(geqName(flex, a)).toBe('GEQ 3A')
    const d = produce(flex, (x) => {
      for (let i = 0; i < 15; i++) setBand(x, a, i, 3)
    })
    expect(availableBands(bandsOf(d, a))).toBe(0)
    let ok = true
    const e = produce(d, (x) => void (ok = setBand(x, a, 20, 3)))
    expect(ok).toBe(false)
    expect(bandsOf(e, a)[20]).toBe(0)
    // an adjusted band can still change
    const f = produce(d, (x) => void setBand(x, a, 2, -3))
    expect(bandsOf(f, a)[2]).toBe(-3)
  })

  it('31BandGEQ settings with more than 15 bands cannot be pasted to a Flex15GEQ', () => {
    const many = Array(31).fill(1)
    expect(canPasteGeq(flex, a, many)).toBe(false)
    expect(canPasteGeq(flex, a, [1, 2, 3, ...Array(28).fill(0)])).toBe(true)
    const d = produce(flex, (x) => applyGeq(x, a, many))
    expect(bandsOf(d, a).every((g) => g === 0)).toBe(true)
  })
})

describe('RACK LINK (RM p129)', () => {
  it('31BandGEQ links odd/even racks; GEQ 1→2 copies then links', () => {
    expect(linkPair(c, g2)?.map((r) => r.n)).toEqual([1, 2])
    const d = produce(c, (x) => {
      setBand(x, g1, 0, 5)
      linkGeq(x, g2, 'xy')
    })
    expect(bandsOf(d, g2)[0]).toBe(5)
    expect(linkPartner(d, g1)).toEqual(g2)
    const e = produce(d, (x) => void setBand(x, g2, 1, -2))
    expect(bandsOf(e, g1)[1]).toBe(-2)
    const f = produce(e, (x) => unlinkGeq(x, g1))
    expect(linkPartner(f, g1)).toBeNull()
  })

  it('RESET BOTH initializes both; no link when the neighbor is not a 31BandGEQ', () => {
    const d = produce(c, (x) => {
      setBand(x, g1, 0, 5)
      linkGeq(x, g1, 'reset')
    })
    expect(bandsOf(d, g1)[0]).toBe(0)
    const e = produce(c, (x) => mountRack(x, 'geq', 2, 'Flex15GEQ'))
    expect(linkPair(e, g1)).toBeNull()
  })

  it('Flex15GEQ links A and B in the same rack', () => {
    const flex = produce(c, (x) => mountRack(x, 'geq', 3, 'Flex15GEQ'))
    const d = produce(flex, (x) => {
      linkGeq(x, { kind: 'geq', n: 3, u: 1 }, 'yx')
      setBand(x, { kind: 'geq', n: 3, u: 0 }, 4, 2)
    })
    expect(bandsOf(d, { kind: 'geq', n: 3, u: 1 })[4]).toBe(2)
  })
})

describe('GEQ library (RM p153)', () => {
  it('000 is a read-only preset; items go between 31BandGEQ and Flex15GEQ when ≤15 bands', async () => {
    const { storeEntry, LIB_RANGE } = await import('./library')
    expect(LIB_RANGE.geq).toEqual([0, 199])
    expect(c.libraries.geq[0].readOnly).toBe(true)
    const d = produce(c, (x) => {
      storeEntry(x.libraries, 'geq', 1, 'Few', { module: '31BandGEQ', bands: [3, ...Array(30).fill(0)] })
      expect(storeEntry(x.libraries, 'geq', 0, 'X', { module: '31BandGEQ', bands: Array(31).fill(0) })).toBe(false)
    })
    const flex = produce(d, (x) => mountRack(x, 'geq', 3, 'Flex15GEQ'))
    const a = { kind: 'geq', n: 3, u: 0 } as const
    expect(canPasteGeq(flex, a, d.libraries.geq[1].data.bands)).toBe(true)
    expect(canPasteGeq(flex, a, Array(31).fill(2))).toBe(false)
  })
})
