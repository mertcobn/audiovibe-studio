import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { storeScenes, toggleProtect } from './scene'
import { createGlobalPaste, globalPaste, toggleGpParam } from './globalPaste'

const now = new Date(2026, 9, 5)
const three = produce(createInitialConsole(), (x) => {
  for (const n of [1, 2, 3]) storeScenes(x, x.scenes, [n], `S${n}`, '', now)
})

describe('GLOBAL PASTE (RM p93-94)', () => {
  it('chosen parameters of chosen channels go into the scene range', () => {
    const sel = createGlobalPaste()
    sel.input.units = ['CH1', 'CH2']
    toggleGpParam(sel.input, 'FADER')
    expect(sel.input.all).toBe(false)
    const c = produce(three, (x) => {
      x.channels.CH1.fader = 777
      x.channels.CH2.fader = 666
      x.channels.CH1.on = false
      x.channels.CH3.fader = 555
      globalPaste(x, x.scenes, sel, 'INPUT', 2, 3)
    })
    for (const n of [2, 3]) {
      const d = c.scenes.scenes[n].data
      expect(d.channels.CH1.fader).toBe(777)
      expect(d.channels.CH2.fader).toBe(666)
      expect(d.channels.CH1.on).toBe(true) // CH ON not chosen
      expect(d.channels.CH3.fader).toBe(three.channels.CH3.fader) // CH3 not chosen
    }
    expect(c.scenes.scenes[1].data.channels.CH1.fader).toBe(three.channels.CH1.fader)
  })

  it('ALL copies the whole channel with its patching; protected and read-only scenes are skipped', () => {
    const sel = createGlobalPaste()
    sel.input.units = ['CH4']
    const c = produce(three, (x) => {
      toggleProtect(x.scenes, 3)
      x.channels.CH4.name = 'KICK'
      x.patch.input.CH4 = 'DANTE9'
      globalPaste(x, x.scenes, sel, 'INPUT', 0, 3)
    })
    expect(c.scenes.scenes[2].data.channels.CH4.name).toBe('KICK')
    expect(c.scenes.scenes[2].data.patch.input.CH4).toBe('DANTE9')
    expect(c.scenes.scenes[3].data.channels.CH4.name).not.toBe('KICK')
    expect(c.scenes.scenes[0].data.channels.CH4.name).not.toBe('KICK')
  })

  it('MIX SEND only for the buses of SEND PARAMETER', () => {
    const sel = createGlobalPaste()
    sel.input.units = ['CH1']
    toggleGpParam(sel.input, 'MIX SEND')
    sel.buses = [0]
    const c = produce(three, (x) => {
      x.channels.CH1.sends[0].level = 500
      x.channels.CH1.sends[1].level = 500
      globalPaste(x, x.scenes, sel, 'INPUT', 1, 1)
    })
    expect(c.scenes.scenes[1].data.channels.CH1.sends[0].level).toBe(500)
    expect(c.scenes.scenes[1].data.channels.CH1.sends[1].level).toBe(three.channels.CH1.sends[1].level)
  })

  it('DCA LEVEL/ON, PATCH/OTHERs MUTE GROUP NAME, RACK units', () => {
    const sel = createGlobalPaste()
    sel.dca = { units: [0], all: false, levelOn: true, name: false }
    sel.others = ['MUTE GROUP NAME']
    sel.rack.premium[0] = true
    const c = produce(three, (x) => {
      x.dcas[0].fader = 600
      x.dcas[0].name = 'VOX'
      x.muteGroups[0].name = 'BAND'
      x.racks.premium[0].bypass[0] = true
      globalPaste(x, x.scenes, sel, 'DCA', 1, 1)
      globalPaste(x, x.scenes, sel, 'PATCH/OTHERs', 1, 1)
      globalPaste(x, x.scenes, sel, 'RACK', 1, 1)
    })
    const d = c.scenes.scenes[1].data
    expect(d.dcas[0].fader).toBe(600)
    expect(d.dcas[0].name).not.toBe('VOX')
    expect(d.muteGroups[0].name).toBe('BAND')
    expect(d.racks.premium[0].bypass[0]).toBe(true)
  })

  it('OUTPUT WITH SEND copies the sends into that bus', () => {
    const sel = createGlobalPaste()
    sel.output.units = ['MIX3']
    toggleGpParam(sel.output, 'WITH SEND')
    const c = produce(three, (x) => {
      x.channels.CH9.sends[2].level = 400
      globalPaste(x, x.scenes, sel, 'OUTPUT', 1, 1)
    })
    expect(c.scenes.scenes[1].data.channels.CH9.sends[2].level).toBe(400)
  })

  it('CUSTOM FADER BANK pastes the custom fader bank settings (RM p93, p210)', () => {
    const sel = createGlobalPaste()
    sel.others = ['CUSTOM FADER BANK']
    const c = produce(three, (x) => {
      x.users.admin.custom.A1[0] = 'CH9'
      globalPaste(x, x.scenes, sel, 'PATCH/OTHERs', 2, 2)
    })
    expect(c.scenes.scenes[2].data.custom?.A1[0]).toBe('CH9')
    expect(c.scenes.scenes[3].data.custom?.A1[0]).toBe('')
  })
})
