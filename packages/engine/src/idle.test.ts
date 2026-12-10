import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { IDLE_MS, idleGate } from './idle'

let calls: string[]
let gate: ReturnType<typeof idleGate>
beforeEach(() => {
  vi.useFakeTimers()
  calls = []
  gate = idleGate({ run: () => calls.push('run'), rest: () => calls.push('rest') })
})
afterEach(() => vi.useRealTimers())

it('paused with nothing else sounding: the audio rests after IDLE_MS, not at once', () => {
  gate.set({ active: true, playing: true })
  expect(calls).toEqual(['run'])
  gate.set({ playing: false })
  vi.advanceTimersByTime(IDLE_MS - 1)
  expect(calls).toEqual(['run'])
  vi.advanceTimersByTime(1)
  expect(calls).toEqual(['run', 'rest'])
})

it('play again before IDLE_MS keeps it running; after resting, play runs it again', () => {
  gate.set({ active: true, playing: false })
  vi.advanceTimersByTime(IDLE_MS / 2)
  gate.set({ playing: true })
  vi.advanceTimersByTime(IDLE_MS * 2)
  expect(calls).not.toContain('rest')
  gate.set({ playing: false })
  vi.advanceTimersByTime(IDLE_MS)
  gate.set({ playing: true })
  expect(calls.slice(-2)).toEqual(['rest', 'run'])
})

it('a hold (oscillator, talkback, a reverb tail) keeps it running while paused', () => {
  gate.set({ active: true, playing: false })
  gate.hold('osc', true)
  vi.advanceTimersByTime(IDLE_MS * 3)
  expect(calls).not.toContain('rest')
  gate.hold('osc', false)
  vi.advanceTimersByTime(IDLE_MS)
  expect(calls.at(-1)).toBe('rest')
})

it('leaving the workspace rests at once, whatever plays; holds do not wake it', () => {
  gate.set({ active: true, playing: true })
  gate.set({ active: false })
  expect(calls.at(-1)).toBe('rest')
  gate.hold('osc', true)
  expect(calls.at(-1)).toBe('rest')
  expect(gate.wanted()).toBe(false)
})

it('repeated calls with the same state do nothing', () => {
  gate.set({ active: true, playing: true })
  gate.set({ playing: true })
  gate.hold('tail', true)
  gate.hold('tail', true)
  expect(calls).toEqual(['run'])
})
