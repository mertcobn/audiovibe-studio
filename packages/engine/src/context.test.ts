import { describe, expect, it, vi } from 'vitest'

describe('audio context', () => {
  it('asks for the playback buffer size: a busy computer (a DAW beside it) must not crackle; latency matters less', async () => {
    const seen: AudioContextOptions[] = []
    vi.stubGlobal(
      'AudioContext',
      class {
        constructor(o: AudioContextOptions) {
          seen.push(o)
          throw new Error('stop here')
        }
      },
    )
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { startEngine, SAMPLE_RATE } = await import('./context')
    await startEngine()
    expect(seen[0]).toEqual({ sampleRate: SAMPLE_RATE, latencyHint: 'playback' })
    vi.unstubAllGlobals()
  })
})
