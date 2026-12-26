import { afterEach, describe, expect, it } from 'vitest'
import { holdSel, liveConsole, releaseSel, useStore } from './store'
import { runScene } from './screen/sceneUi'

const s = () => useStore.getState()
afterEach(() => {
  if (s().preview) s().togglePreview()
  releaseSel()
})

function twoScenes() {
  s().editUsers((u) => void (u.admin.custom.A1[0] = 'CH9'))
  s().editSurface((x) => void ((x.blockABank = 1), (x.blockCBank = 2)))
  s().editConsole((c) => void ((c.channels.CH1.fader = 100), (c.channels.CH2.fader = 100)))
  s().editConsole((c) => void (c.recallSafe.faderBank = [false, false, false]))
  s().storeScene([31], 'A', '')
  s().editUsers((u) => void (u.admin.custom.A1[0] = 'CH5'))
  s().editSurface((x) => void ((x.blockABank = 3), (x.blockCBank = 4)))
  s().editConsole((c) => void ((c.channels.CH1.fader = 700), (c.channels.CH2.fader = 700)))
}

describe('RECALL UNDO (RM p89)', () => {
  it('brings the fader banks back too', () => {
    twoScenes()
    s().recallScene(31)
    expect([s().surface.blockABank, s().surface.blockCBank]).toEqual([1, 2])
    s().recallUndo()
    expect([s().surface.blockABank, s().surface.blockCBank]).toEqual([3, 4])
    expect(s().console.users.admin.custom.A1[0]).toBe('CH5')
  })
})

describe('leaving PREVIEW (RM p100 step 6)', () => {
  it('custom fader banks, fader banks and external head amps go back to the current scene', () => {
    twoScenes()
    const exHa = s().console.exHa
    s().togglePreview()
    s().recallScene(31)
    s().editConsole((c) => void (c.exHa = JSON.parse(JSON.stringify(c.exHa))))
    expect(s().console.users.admin.custom.A1[0]).toBe('CH9')
    expect(liveConsole(s()).users.admin.custom.A1[0]).toBe('CH5')
    s().togglePreview()
    expect(s().console.users.admin.custom.A1[0]).toBe('CH5')
    expect([s().surface.blockABank, s().surface.blockCBank]).toEqual([3, 4])
    expect(s().console.exHa).toBe(exHa)
  })
})

describe('recall while a [SEL] is held (RM p73 NOTE)', () => {
  it('the channel is Recall Safe for that recall only', () => {
    twoScenes()
    holdSel('CH1')
    s().recallScene(31)
    releaseSel()
    expect(s().console.channels.CH1.fader).toBe(700)
    expect(s().console.channels.CH2.fader).not.toBe(700)
    expect(s().console.recallSafe.channels.CH1.safe).toBe(false)
    s().recallScene(31)
    expect(s().console.channels.CH1.fader).toBe(100)
  })
  it('the RECALL CONFIRMATION window remembers it', () => {
    twoScenes()
    runScene('recall', [31], ['CH1'])
    expect(s().console.channels.CH1.fader).toBe(700)
  })
})
