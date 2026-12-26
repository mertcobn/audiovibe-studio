import { beforeEach, describe, expect, it } from 'vitest'
import { editX32, loadX32, x32Live } from '../live'
import { createX32State } from './state'

const s = () => x32Live.getState().state!

describe('channel and bus link', () => {
  beforeEach(() => loadX32('x32-1', createX32State()))

  it('linking pairs both sides: hard left and right, processing alike', () => {
    editX32((d) => void (d.strips[0].eq.bands[0].gain = 6))
    editX32((d) => void (d.strips[0].link = true))
    expect(s().strips[1].link).toBe(true)
    expect(s().strips[1].eq.bands[0].gain).toBe(6)
    expect([s().strips[0].pan, s().strips[1].pan]).toEqual([-100, 100])
  })

  it('an edit of either side is repeated on the other; gain only with Delay + HA', () => {
    editX32((d) => void (d.strips[2].link = true))
    editX32((d) => void (d.strips[3].fader = -5))
    editX32((d) => void (d.strips[2].mute = true))
    editX32((d) => void (d.strips[2].dyn.on = true))
    editX32((d) => void (d.strips[2].gain = 20))
    editX32((d) => void (d.strips[2].name = 'Keys L'))
    expect([s().strips[2].fader, s().strips[3].mute, s().strips[3].dyn.on]).toEqual([-5, true, true])
    expect([s().strips[3].gain, s().strips[3].name]).toEqual([0, ''])
    editX32((d) => void (d.setup.linkPrefs[0] = true))
    editX32((d) => void (d.strips[2].gain = 25))
    expect(s().strips[3].gain).toBe(25)
    editX32((d) => void (d.setup.linkPrefs[3] = false))
    editX32((d) => void (d.strips[2].fader = 3))
    expect(s().strips[3].fader).toBe(-5)
  })

  it('unlinking frees both; buses link too', () => {
    editX32((d) => void (d.buses[5].link = true))
    editX32((d) => void (d.buses[4].fader = -3))
    expect(s().buses[5].fader).toBe(-3)
    editX32((d) => void (d.buses[4].link = false))
    editX32((d) => void (d.buses[4].fader = 0))
    expect([s().buses[5].link, s().buses[5].fader]).toEqual([false, -3])
  })
})
