import { describe, expect, it, vi } from 'vitest'
import { dm7Recorder, recPlay, recRecord, recStop, setRecorderBackend } from './recorder'

describe('RECORDER (2-track, STEREO)', () => {
  it('record → stop keeps a take; play plays it through the backend', async () => {
    const play = vi.fn()
    setRecorderBackend({ start: () => {}, stop: async () => ({ url: 'blob:x', seconds: 3 }), play, pause: () => {} })
    recRecord()
    expect(dm7Recorder.getState().mode).toBe('rec')
    await recStop()
    expect(dm7Recorder.getState().takes).toEqual([{ name: 'REC001', url: 'blob:x', seconds: 3 }])
    recPlay(0)
    expect(play).toHaveBeenCalledWith('blob:x')
    expect(dm7Recorder.getState().mode).toBe('play')
  })
  it('without the mixer running nothing records', () => {
    dm7Recorder.setState({ mode: 'stop' })
    setRecorderBackend(null)
    recRecord()
    expect(dm7Recorder.getState().mode).toBe('stop')
  })
})
