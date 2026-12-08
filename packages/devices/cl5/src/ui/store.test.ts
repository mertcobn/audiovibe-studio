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
