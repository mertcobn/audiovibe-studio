import { afterEach, describe, expect, it, vi } from 'vitest'
import { BRIDGE_URL, listenBridge, openBridge } from './bridge'

const post = (origin: string, data: unknown) => window.dispatchEvent(new MessageEvent('message', { origin, data }))

describe('Safari bridge (spec 2026-12-13-daw-eklentisi §5)', () => {
  let off: (() => void) | null = null
  afterEach(() => { off?.(); off = null; vi.restoreAllMocks() })

  it('bridge: message from https://evil.example is ignored', () => {
    const data = vi.fn(), state = vi.fn()
    off = listenBridge(data, state)
    post('https://evil.example', { av: 'daw', port: 47410, data: 'x' })
    post('http://127.0.0.1:47420', { av: 'daw', port: 47420, data: 'x' })
    expect(data).not.toHaveBeenCalled()
    expect(state).not.toHaveBeenCalled()
  })

  it("bridge: message from 127.0.0.1:47413 with av:'daw' is relayed", () => {
    const data = vi.fn(), state = vi.fn()
    off = listenBridge(data, state)
    const buf = new ArrayBuffer(8)
    post('http://127.0.0.1:47413', { av: 'daw', port: 47411, data: buf })
    post('http://127.0.0.1:47413', { av: 'daw', port: 47411, state: 'open' })
    post('http://127.0.0.1:47413', { av: 'daw', port: 47411, state: 'close' })
    post('http://127.0.0.1:47413', { av: 'other', port: 47411, data: 'x' })
    expect(data).toHaveBeenCalledExactlyOnceWith(47411, buf)
    expect(state.mock.calls).toEqual([[47411, true], [47411, false]])
  })

  it('openBridge opens the bridge page and says hello until it answers ready', () => {
    vi.useFakeTimers()
    const win = { postMessage: vi.fn(), closed: false }
    const open = vi.spyOn(window, 'open').mockReturnValue(win as unknown as Window)
    off = listenBridge(vi.fn(), vi.fn())
    expect(openBridge()).toBe(win)
    expect(open).toHaveBeenCalledWith(BRIDGE_URL, 'avbridge', 'width=280,height=120')
    vi.advanceTimersByTime(1000)
    expect(win.postMessage).toHaveBeenCalledWith({ av: 'hello' }, 'http://127.0.0.1:47410')
    const n = win.postMessage.mock.calls.length
    post('http://127.0.0.1:47410', { av: 'ready' })
    vi.advanceTimersByTime(2000)
    expect(win.postMessage.mock.calls.length).toBe(n)
    vi.useRealTimers()
  })
})
