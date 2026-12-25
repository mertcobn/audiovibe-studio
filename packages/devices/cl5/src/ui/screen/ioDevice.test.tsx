// @vitest-environment jsdom
// I/O DEVICE screen: CONFLICT / DUPLICATE under a device (RM p154) and the LED identify hold (RM p156).
import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { onIdentify, resetState, setIoDevices } from '../../device'
import { useStore } from '../store'
import { IoDeviceScreen } from './IoDeviceScreen'

const tab = (t: 'dante' | 'io') => act(() => useStore.getState().editSurface((s) => void (s.io.tab = t)))
beforeEach(() => resetState())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  setIoDevices([{ unit: 1, model: 'Rio3224-D' }])
})

it('two devices with one UNIT ID: CONFLICT for two models, DUPLICATE for one', () => {
  render(<IoDeviceScreen />)
  tab('dante')
  expect(screen.queryByText('CONFLICT')).toBeNull()
  act(() => setIoDevices([{ unit: 1, model: 'Rio3224-D' }, { unit: 1, model: 'Rio3224-D2' }]))
  expect(screen.getAllByText('CONFLICT')).toHaveLength(1)
  act(() => setIoDevices([{ unit: 1, model: 'Rio3224-D' }, { unit: 1, model: 'Rio3224-D' }]))
  expect(screen.queryByText('CONFLICT')).toBeNull()
  expect(screen.getAllByText('DUPLICATE')).toHaveLength(1)
  tab('io')
  expect(screen.getAllByText('DUPLICATE')).toHaveLength(1)
})

it('holding a Rio\'s button blinks its LEDs; a short press only shows it', () => {
  vi.useFakeTimers()
  const seen: number[] = []
  const off = onIdentify((u) => seen.push(u))
  render(<IoDeviceScreen />)
  tab('io')
  const btn = document.querySelector('.rio-devbtn')!
  fireEvent.pointerDown(btn)
  vi.advanceTimersByTime(300)
  fireEvent.pointerUp(btn)
  vi.advanceTimersByTime(2000)
  expect(seen).toEqual([])
  fireEvent.pointerDown(btn)
  vi.advanceTimersByTime(1100)
  expect(seen).toEqual([1])
  off()
})
