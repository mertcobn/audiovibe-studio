import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { isFixedDest, isPanLinked, isStereoDest, sendPan, linkedDests, sendDestId, sendRole, sendSlot, setAllSendPoint, setPairStereo, setPairType, stepDest, togglePanLink } from './buses'

describe('bus setup', () => {
  const c = createInitialConsole()

  it('factory: every MIX and MATRIX pair is MONOx2 VARI [PRE FADER] (RM p223)', () => {
    expect(c.buses.mix).toHaveLength(12)
    expect(c.buses.matrix).toHaveLength(4)
    for (const p of [...c.buses.mix, ...c.buses.matrix]) {
      expect(p.stereo).toBe(false)
      expect(p.type).toBe('VARI_PRE_FADER')
    }
  })

  it('pairs odd/even buses', () => {
    const d = produce(c, (x) => {
      x.buses.mix[1].stereo = true // MIX 3/4
      x.buses.mix[2].type = 'FIXED' // MIX 5/6
    })
    expect(isStereoDest(d.buses, 2)).toBe(true)
    expect(isStereoDest(d.buses, 3)).toBe(true)
    expect(isStereoDest(d.buses, 4)).toBe(false)
    expect(isFixedDest(d.buses, 4)).toBe(true)
    expect(isFixedDest(d.buses, 5)).toBe(true)
    expect(isFixedDest(d.buses, 24)).toBe(false) // MATRIX buses are always VARI
  })

  it('names destinations', () => {
    expect(sendDestId(0)).toBe('MIX1')
    expect(sendDestId(23)).toBe('MIX24')
    expect(sendDestId(24)).toBe('MTRX1')
    expect(sendDestId(31)).toBe('MTRX8')
  })

  it('steps through destinations with wrap-around', () => {
    expect(stepDest(0, 1)).toBe(1)
    expect(stepDest(23, 1)).toBe(24)
    expect(stepDest(0, -1)).toBe(31)
    expect(stepDest(31, 1)).toBe(0)
  })
})

describe('send slots', () => {
  it('inputs send to MIX and MATRIX, MIX/STEREO/MONO only to MATRIX, MATRIX to none', () => {
    expect(sendSlot('CH1', 0)).toBe(0)
    expect(sendSlot('STIN1L', 30)).toBe(30)
    expect(sendSlot('MIX1', 0)).toBeUndefined()
    expect(sendSlot('MIX1', 24)).toBe(0)
    expect(sendSlot('STL', 31)).toBe(7)
    expect(sendSlot('MONO', 25)).toBe(1)
    expect(sendSlot('MTRX1', 24)).toBeUndefined()
  })

  it('factory send points: MIX sends PRE, MATRIX sends POST (OM p20, RM p38)', () => {
    const c = createInitialConsole()
    expect(c.channels.CH1.sends[0].pre).toBe(true)
    expect(c.channels.CH1.sends[24].pre).toBe(false)
    expect(c.channels.MIX1.sends[0].pre).toBe(false)
  })

  it('ALL PRE / ALL POST set the send point of every source to one destination (RM p38)', () => {
    const c = createInitialConsole()
    const pre = produce(c, (x) => setAllSendPoint(x, 24, true))
    expect(pre.channels.CH1.sends[24].pre).toBe(true)
    expect(pre.channels.STIN8R.sends[24].pre).toBe(true)
    expect(pre.channels.MIX5.sends[0].pre).toBe(true)
    expect(pre.channels.STL.sends[0].pre).toBe(true)
    expect(pre.channels.CH1.sends[25].pre).toBe(false) // other destinations untouched
    const post = produce(c, (x) => setAllSendPoint(x, 3, false))
    expect(post.channels.CH72.sends[3].pre).toBe(false)
    expect(post.channels.CH72.sends[2].pre).toBe(true)
  })
})

describe('BUS SETUP edits (RM p223) and send knob roles (RM p37-38)', () => {
  it('a STEREO pair links its sends; the left knob becomes PAN', () => {
    const c = createInitialConsole()
    const d = produce(c, (x) => {
      x.channels.CH1.sends[2].level = 500
      x.channels.CH1.sends[2].on = false
      setPairStereo(x, 3, true) // MIX 3/4
    })
    expect(d.buses.mix[1].stereo).toBe(true)
    expect(d.channels.CH1.sends[3].level).toBe(500) // MIX4 took MIX3's send
    expect(d.channels.CH1.sends[3].on).toBe(false)
    expect(linkedDests(d.buses, 3)).toEqual([2, 3])
    expect(linkedDests(d.buses, 4)).toEqual([4])
    expect(sendRole(d.buses, 2)).toBe('pan')
    expect(sendRole(d.buses, 3)).toBe('level')
    expect(sendRole(d.buses, 4)).toBe('level')
  })

  it('FIXED MIX pairs show a gray circle; MATRIX cannot be FIXED', () => {
    const c = createInitialConsole()
    const d = produce(c, (x) => {
      setPairType(x.buses, 5, 'FIXED')
      setPairType(x.buses, 24, 'FIXED')
    })
    expect(sendRole(d.buses, 4)).toBe('fixed')
    expect(sendRole(d.buses, 5)).toBe('fixed')
    expect(d.buses.matrix[0].type).toBe('VARI_PRE_FADER')
  })

  it('PAN LINK toggles per pair', () => {
    const d = produce(createInitialConsole(), (x) => togglePanLink(x.buses, 0))
    expect(d.buses.mix[0].panLink).toBe(true)
  })
})

import { applySurround, surroundOf, SURROUND_CHS } from './buses'

describe('SURROUND SETUP (RM p187)', () => {
  it('Stereo mode at the factory', () => {
    expect(surroundOf(createInitialConsole().buses).on).toBe(false)
  })
  it('to Surround: MIX1-6 MONOx2, STEREO and MONO inserts off; back to Stereo keeps MONOx2', () => {
    const c = createInitialConsole()
    c.buses.mix[0].stereo = true
    c.channels.STL.insertOn = true
    applySurround(c, true, SURROUND_CHS)
    expect(c.buses.mix[0].stereo).toBe(false)
    expect(c.channels.STL.insertOn).toBe(false)
    applySurround(c, false, SURROUND_CHS)
    expect(c.buses.mix[0].stereo).toBe(false)
    expect(surroundOf(c.buses).on).toBe(false)
  })
})

// Mert, 8 Oct 2026: with PAN LINK on, the send pan knobs did not follow the channel's pan
describe('PAN LINK (RM p223)', () => {
  const c = produce(createInitialConsole(), (x) => {
    setPairStereo(x, 0, true)
    x.channels.CH5.pan = -40
    x.channels.CH5.sends[0].pan = 10
  })
  it('off: the send pan knob is the send\'s own pan', () => {
    expect(isPanLinked(c.buses, 0)).toBe(false)
    expect(sendPan(c, 'CH5', 0)).toBe(10)
  })
  it('on: the send pan of the STEREO pair is the channel\'s TO STEREO pan, for both buses', () => {
    const on = produce(c, (x) => togglePanLink(x.buses, 0))
    expect(isPanLinked(on.buses, 0) && isPanLinked(on.buses, 1)).toBe(true)
    expect(sendPan(on, 'CH5', 0)).toBe(-40)
    expect(isPanLinked(on.buses, 2)).toBe(false)
  })
  it('a MONO pair has no PAN LINK even if the button was left on', () => {
    const mono = produce(c, (x) => { togglePanLink(x.buses, 0); setPairStereo(x, 0, false) })
    expect(isPanLinked(mono.buses, 0)).toBe(false)
  })
})
