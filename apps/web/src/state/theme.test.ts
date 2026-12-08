import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useTheme } from './theme'

function mockPrefersDark(dark: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('dark') ? dark : !dark,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

describe('useTheme', () => {
  beforeEach(() => {
    localStorage.clear()
    delete document.documentElement.dataset.theme
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('system follows prefers-color-scheme dark', () => {
    mockPrefersDark(true)
    const { result } = renderHook(() => useTheme())
    expect(result.current.choice).toBe('system')
    expect(result.current.resolved).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('setChoice light sets html data-theme and stores it', () => {
    mockPrefersDark(true)
    const { result } = renderHook(() => useTheme())
    act(() => result.current.setChoice('light'))
    expect(result.current.resolved).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem('av.theme')).toBe('light')
  })

  it('reads a stored choice', () => {
    mockPrefersDark(false)
    localStorage.setItem('av.theme', 'dark')
    const { result } = renderHook(() => useTheme())
    expect(result.current.choice).toBe('dark')
    expect(result.current.resolved).toBe('dark')
  })

  it('does not crash when localStorage throws', () => {
    mockPrefersDark(false)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked') })
    const { result } = renderHook(() => useTheme())
    expect(result.current.resolved).toBe('light')
    act(() => result.current.setChoice('dark'))
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('two hooks stay in sync', () => {
    mockPrefersDark(false)
    const a = renderHook(() => useTheme())
    const b = renderHook(() => useTheme())
    act(() => a.result.current.setChoice('dark'))
    expect(b.result.current.choice).toBe('dark')
  })
})
