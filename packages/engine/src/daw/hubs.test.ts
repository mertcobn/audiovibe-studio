import { describe, expect, it } from 'vitest'
import { encodeFrame, decodeFrame } from './frame'
import { HubSet } from './hubs'

const f = (pos: number, channels: number[]) =>
  decodeFrame(encodeFrame({ pos, frames: 2, seq: 0, channels: new Uint8Array(channels), data: Int16Array.from({ length: channels.length * 2 }, (_, i) => i + 1) }))!

describe('HubSet: several hubs (DAW processes) at once', () => {
  it('the first hub to send a channel owns it', () => {
    const h = new HubSet()
    expect([...h.filter(47410, f(0, [1, 2])).channels]).toEqual([1, 2])
    const g = h.filter(47411, f(0, [2, 3]))
    expect([...g.channels]).toEqual([3])
    expect([...g.data]).toEqual([3, 4]) // channel 3's samples, not channel 2's
  })

  it('duplicate channel across hubs is reported as in use', () => {
    const h = new HubSet()
    h.filter(47410, f(0, [5]), 0)
    h.filter(47411, f(0, [5, 6]), 0)
    expect(h.inUse(0)).toEqual([5])
  })

  it('removing a hub frees its channels for the other', () => {
    const h = new HubSet()
    h.filter(47410, f(0, [5]))
    h.filter(47411, f(0, [5]))
    h.remove(47410)
    expect([...h.filter(47411, f(220, [5])).channels]).toEqual([5])
    expect(h.inUse()).toEqual([])
  })

  it('names from each hub are merged; a removed hub takes its names along', () => {
    const h = new HubSet()
    h.meta(47410, { t: 'meta', channels: [{ ch: 4, name: 'Kick In', color: '#ff0000' }] })
    h.meta(47411, { t: 'meta', channels: [{ ch: 9, name: 'Vox', color: '#00ff00' }] })
    expect(h.names()).toEqual({ 4: 'Kick In', 9: 'Vox' })
    h.remove(47411)
    expect(h.names()).toEqual({ 4: 'Kick In' })
  })

  it('a claim lapses after 0.5 s without frames: the channel moves to the hub that sends it now', () => {
    const h = new HubSet()
    h.filter(47410, f(0, [5, 6]), 0)
    expect([...h.filter(47411, f(0, [5]), 100).channels]).toEqual([])
    expect(h.inUse(100)).toEqual([5])
    // hub A keeps sending 6 only (the track with 5 moved to hub B's process)
    h.filter(47410, f(2, [6]), 700)
    expect([...h.filter(47411, f(2, [5]), 700).channels]).toEqual([5])
    expect(h.inUse(700)).toEqual([])
  })
})

describe('HubSet.place: each hub on the shared timeline', () => {
  it('hubs whose positions agree (one DAW) stay sample-aligned', () => {
    const h = new HubSet()
    expect(h.place(47410, 10000, 220, 0, -1)).toBe(10000)
    expect(h.place(47411, 10000, 220, 0, 10220)).toBe(10000)
    expect(h.place(47411, 10220, 220, 5, 10220)).toBe(10220)
  })

  it('a hub far from the others (another DAW, no position) is glued to where the timeline is now', () => {
    const h = new HubSet()
    h.place(47410, 10000, 220, 0, -1)
    const at = h.place(47411, 500000, 220, 0, 10220)
    expect(at).toBe(10220)
    // it keeps its own offset while it plays on
    expect(h.place(47411, 500220, 220, 5, 10440)).toBe(10440)
    // and the first hub is untouched
    expect(h.place(47410, 10220, 220, 5, 10440)).toBe(10220)
  })

  it('a lone hub that seeks keeps its own position (the buffer restarts there)', () => {
    const h = new HubSet()
    h.place(47410, 10000, 220, 0, -1)
    expect(h.place(47410, 900000, 220, 10, 10220)).toBe(900000)
  })

  it('hubs of one DAW seeking together land on the same offset', () => {
    const h = new HubSet()
    h.place(47410, 10000, 220, 0, -1)
    h.place(47411, 10000, 220, 0, 10220)
    const a = h.place(47410, 900000, 220, 10, 10220)
    const b = h.place(47411, 900000, 220, 10, a + 220)
    expect(b).toBe(a)
  })
})
