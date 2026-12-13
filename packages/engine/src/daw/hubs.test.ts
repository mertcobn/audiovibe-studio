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
    h.filter(47410, f(0, [5]))
    h.filter(47411, f(0, [5, 6]))
    expect(h.inUse()).toEqual([5])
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
})
