// @vitest-environment jsdom
// DANTE SETUP: APPLY restarts the network module (RM p226-228): no Dante audio for about 30 seconds.
import { act } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { resetState } from '../../device'
import { createFrontPanel } from '../../model/frontPanel'
import type { Popup } from '../../model/surface'
import { UNITY_STEP } from '../../model/fader'
import { mixArgs } from '../audioBridge'
import { endReboot, useNetwork } from '../network'
import { useStore } from '../store'
import { DanteSetupWindow } from './popups/DanteSetupWindow'
import { InsertWindow } from './popups/InsertWindow'

beforeEach(() => resetState())
afterEach(() => {
  cleanup()
  endReboot()
  vi.useRealTimers()
})

it('SECONDARY PORT and APPLY: the setting changes, Dante is silent for 30 seconds, then sounds again', () => {
  vi.useFakeTimers()
  act(() => useStore.getState().openPopup({ kind: 'DANTE_SETUP', tab: 'SETUP', pending: null, confirm: false } as never))
  const Win = () => <DanteSetupWindow p={useStore((s) => s.surface.popup) as Extract<Popup, { kind: 'DANTE_SETUP' }>} />
  const { container } = render(<Win />)
  expect(container.querySelectorAll('.ds-led.on')).toHaveLength(2)
  fireEvent.click(screen.getByText('REDUNDANT'))
  expect(useNetwork.getState().rebooting).toBe(false)
  fireEvent.click(screen.getByText('APPLY'))
  fireEvent.click(screen.getByText('OK'))
  expect(useStore.getState().console.system.danteSetup.secondary).toBe('REDUNDANT')
  expect(useNetwork.getState().rebooting).toBe(true)
  expect(container.querySelectorAll('.ds-led.on')).toHaveLength(0)
  act(() => void vi.advanceTimersByTime(29_000))
  expect(useNetwork.getState().rebooting).toBe(true)
  act(() => void vi.advanceTimersByTime(1_500))
  expect(useNetwork.getState().rebooting).toBe(false)
  expect(container.querySelectorAll('.ds-led.on')).toHaveLength(2)
})

it('while the module restarts nothing goes to the Rio jacks; the console\'s own jacks play on', () => {
  const c = structuredClone(useStore.getState().console)
  c.patch.output.DANTE1 = 'STL'
  c.patch.output.OMNIOUT1 = 'STL'
  c.dante.outputPatch[1][0] = 1
  c.channels.CH1.fader = c.channels.STL.fader = UNITY_STEP
  const loud = (rows: number[][]) => rows.some((r) => r.some((g) => g !== 0))
  const up = mixArgs(c, createFrontPanel(), 'stage', [])
  const down = mixArgs(c, createFrontPanel(), 'stage', [], [], undefined, true)
  expect([loud(up.taps.rioOut), up.dante!.down]).toEqual([true, false])
  expect([loud(down.taps.rioOut), loud(down.taps.omniOut), down.dante!.down]).toEqual([false, true, true])
})

it('INSERT IN on a DANTE port: its Rio head amp shows in the INSERT IN HA field and +48V works', () => {
  act(() => useStore.getState().editConsole((c) => void ((c.channels.CH1.insertIn[0] = 'DANTE5'))))
  act(() => useStore.getState().openPopup({ kind: 'INSERT_DO', tab: '1ch' } as never))
  const { container } = render(<InsertWindow />)
  const ha = container.querySelector('.ins-ha-col')!
  const was = useStore.getState().console.dante.ha[1][4].phantom
  const btn = [...ha.querySelectorAll('button')].find((b) => b.textContent === '+48V')!
  fireEvent.click(btn)
  expect(useStore.getState().console.dante.ha[1][4].phantom).toBe(!was)
})
