import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { pressCue } from './monitor'
import { statusText } from './status'

const base = createInitialConsole()
describe('Function Access Area status (OM p20)', () => {
  it('nothing on: the logged-in user', () => expect(statusText(base, false)).toBe('ADMIN'))
  it('oscillator OUTPUT on: OSC', () => expect(statusText(produce(base, (c) => void (c.monitor.oscillator.output = true)), false)).toBe('OSC'))
  it('talkback on: TALKBACK', () => expect(statusText(produce(base, (c) => void (c.monitor.talkback.on = true)), false)).toBe('TALKBACK'))
  it('a cue on: CUE', () => expect(statusText(produce(base, (c) => pressCue(c, ['CH1'])), false)).toBe('CUE'))
  it('ALTERNATE mode: ALT, whatever else is on', () => expect(statusText(produce(base, (c) => void (c.monitor.oscillator.output = true)), true)).toBe('ALT'))
})
