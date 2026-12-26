import { describe, expect, it } from 'vitest'
import { BLOCK, feedFactor, formatTime, headAmpFactor, meterBallistics, sampleAt, seekPosition, toBlocks } from './source'

describe('source blocks', () => {
  it('stores silent blocks as null and keeps the rest', () => {
    const s = new Float32Array(BLOCK * 3)
    s[BLOCK + 5] = 0.5
    const blocks = toBlocks(s)
    expect(blocks.length).toBe(3)
    expect(blocks[0]).toBeNull()
    expect(blocks[1]).not.toBeNull()
    expect(blocks[2]).toBeNull()
    expect(sampleAt(blocks, BLOCK + 5)).toBeCloseTo(0.5, 3)
    expect(sampleAt(blocks, 3)).toBe(0)
  })

  it('treats ±1 LSB as silence and clamps overs', () => {
    const s = new Float32Array(BLOCK).fill(1 / 32767)
    expect(toBlocks(s)[0]).toBeNull()
    s[0] = 2
    expect(sampleAt(toBlocks(s), 0)).toBe(1)
  })

  it('pads a short last block', () => {
    const blocks = toBlocks(new Float32Array(BLOCK + 10).fill(0.25))
    expect(blocks.length).toBe(2)
    expect(sampleAt(blocks, BLOCK + 9)).toBeCloseTo(0.25, 3)
    expect(sampleAt(blocks, BLOCK + 10)).toBe(0)
  })
})

describe('head amp gain on the source', () => {
  it('plays the file as recorded at its reference gain', () => {
    expect(headAmpFactor(30, 30)).toBe(1)
  })
  it('follows the head amp dB for dB', () => {
    expect(headAmpFactor(36, 30)).toBeCloseTo(1.995, 3)
    expect(headAmpFactor(-6, 30)).toBeCloseTo(0.0158, 4) // factory gain: 36 dB below
  })
  it('is silent without a head amp', () => {
    expect(headAmpFactor(-Infinity, 30)).toBe(0)
  })
})

describe('transport helpers', () => {
  it('keeps skips inside the song', () => {
    expect(seekPosition(5, -10, 224)).toBe(0)
    expect(seekPosition(220, 10, 224)).toBe(224)
    expect(seekPosition(100, 10, 224)).toBe(110)
  })
  it('formats time as m:ss', () => {
    expect(formatTime(0)).toBe('0:00')
    expect(formatTime(65.9)).toBe('1:05')
    expect(formatTime(224.47)).toBe('3:44')
  })
})

describe('feedFactor (what a feed is multiplied with)', () => {
  it('a file plays as recorded at its refGain, whatever the port says about live sound', () => {
    expect(feedFactor(25, 25, false, 7)).toBeCloseTo(1)
  })
  it('the DAW passes unchanged at the port’s own unity gain, 10 dB lower 10 dB softer', () => {
    expect(feedFactor(7, -6, true, 7)).toBeCloseTo(1)
    expect(20 * Math.log10(feedFactor(-3, -6, true, 7))).toBeCloseTo(-10)
  })
  it('a port without a unity (a Rio’s) keeps the source’s refGain; without a gain it is silent', () => {
    expect(feedFactor(-6, -6, true, undefined)).toBeCloseTo(1)
    expect(feedFactor(undefined, -6, true, 7)).toBe(0)
  })
})

describe('meter ballistics', () => {
  it('rises at once and falls slowly', () => {
    expect(meterBallistics(-40, -10, 1)).toBe(-10)
    expect(meterBallistics(-10, -40, 1)).toBe(-11)
    expect(meterBallistics(-10, -Infinity, 1)).toBe(-11)
  })
  it('drops to no signal far below the scale', () => {
    expect(meterBallistics(-120, -Infinity, 1)).toBe(-Infinity)
  })
})
