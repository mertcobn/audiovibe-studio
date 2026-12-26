import { afterEach, describe, expect, it, vi } from 'vitest'
import { useStore } from './store'

afterEach(() => void vi.useRealTimers())

describe('scene FADE in the store (RM p96-97)', () => {
  // Break session, 7 Oct 2026: [UNDO] during a fade restored the mix, then the running fade kept
  // moving the faders and left them on the undone scene's values.
  it('RECALL UNDO during a fade: the faders go back to the mix before the recall and stay', () => {
    vi.useFakeTimers()
    const s = () => useStore.getState()
    s().editConsole((c) => void (c.channels.CH1.fader = 0))
    s().storeScene([20], 'LOW', '')
    s().editConsole((c) => void (c.channels.CH1.fader = 1000))
    s().storeScene([21], 'HIGH', '')
    s().editScenes((c) => void (c.scenes.scenes[20].fade = { on: true, time: 3, targets: ['CH1'] }))
    s().recallScene(21)
    s().recallScene(20)
    vi.advanceTimersByTime(1000)
    const mid = s().console.channels.CH1.fader
    expect(mid).toBeGreaterThan(0)
    expect(mid).toBeLessThan(1000)
    s().recallUndo()
    expect(s().console.channels.CH1.fader).toBe(1000)
    vi.advanceTimersByTime(4000)
    expect(s().console.channels.CH1.fader).toBe(1000)
  })

  it('recalling the scene again while it fades: the faders go straight to their targets (RM p96 NOTE)', () => {
    vi.useFakeTimers()
    const s = () => useStore.getState()
    s().recallScene(21)
    s().recallScene(20)
    vi.advanceTimersByTime(500)
    s().recallScene(20)
    expect(s().console.channels.CH1.fader).toBe(0)
  })
})

describe('ALTERNATE FUNCTION LATCH (RM p197)', () => {
  it('ends when the screen changes or a window opens; a held UNLATCH key keeps it', () => {
    const s = () => useStore.getState()
    s().editSurface((x) => void ((x.userKeys.alt = true), (x.userKeys.held = null)))
    s().editSurface((x) => void (x.popup = null))
    expect(s().surface.userKeys.alt).toBe(true)
    s().functionButton(s().surface.screen === 'OVERVIEW' ? 'SELECTED_CHANNEL_VIEW' : 'OVERVIEW')
    expect(s().surface.userKeys.alt).toBe(false)
    s().editSurface((x) => void (x.userKeys.alt = true))
    s().openPopup({ kind: 'INPUT_DELAY', tab: '8ch' })
    expect(s().surface.userKeys.alt).toBe(false)
    s().editSurface((x) => void ((x.popup = null), (x.userKeys.alt = true), (x.userKeys.held = 0)))
    s().openPopup({ kind: 'INPUT_DELAY', tab: '8ch' })
    expect(s().surface.userKeys.alt).toBe(true)
    s().editSurface((x) => void ((x.popup = null), (x.userKeys.alt = false), (x.userKeys.held = null)))
  })
})

describe('two controls together (OM p12, p14)', () => {
  it('EQ [Q] and [GAIN]: the band goes back to 0 dB', async () => {
    const { resetEqGain } = await import('./panel/eqReset')
    const s = () => useStore.getState()
    s().editSurface((x) => void (x.selected = 'STIN1L'))
    s().editChannels(['STIN1L', 'STIN1R'], (ch) => void ((ch.eq.bands[1].gain = 6), (ch.eq.bands[2].gain = 3)))
    resetEqGain(1)
    for (const id of ['STIN1L', 'STIN1R']) expect(s().console.channels[id].eq.bands.map((b) => b.gain).slice(1, 3)).toEqual([0, 3])
  })
  it('[INC] and [DEC]: the number goes back to the current scene', async () => {
    const { backToCurrentScene } = await import('./screen/sceneUi')
    const s = () => useStore.getState()
    s().sceneSelect(7)
    expect(s().surface.scene.selectNumber).not.toBe(s().console.scenes.current)
    backToCurrentScene()
    expect(s().surface.scene.selectNumber).toBe(s().console.scenes.current)
  })
})
