import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import '../../i18n'
import { dawStore } from '../../daw/useDaw'
import { DawStatus } from './DawStatus'
import { endLabel } from './JackBoard'
import { toggleSource, type Workspace } from '../../domain/workspace'

afterEach(() => { act(() => dawStore.reset()); vi.restoreAllMocks() })

it('DawStatus shows Bağlı · 3 kanal', () => {
  render(<DawStatus />)
  expect(screen.getByText('Kapalı')).toBeInTheDocument()
  act(() => dawStore.receive({ t: 'status', status: 'connected', hubs: 1, channels: [0, 1, 4] }))
  expect(screen.getByText('Bağlı · 3 kanal')).toBeInTheDocument()
  expect(screen.queryByRole('button')).toBeNull()
})

it('denied shows Bağlan', () => {
  render(<DawStatus />)
  act(() => dawStore.receive({ t: 'status', status: 'denied', hubs: 0, channels: [] }))
  expect(screen.getByText('İzin gerekiyor')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Bağlan' })).toBeInTheDocument()
})

it('needBridge shows Köprüyü aç and clicking opens the bridge window', async () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null)
  render(<DawStatus />)
  act(() => dawStore.receive({ t: 'status', status: 'needBridge', hubs: 0, channels: [] }))
  expect(screen.getByText('Köprü kapalı')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Köprüyü aç' }))
  expect(open).toHaveBeenCalledWith('http://127.0.0.1:47410/bridge', 'avbridge', 'width=280,height=120')
})

it('jack label shows DAW name', () => {
  const ws = toggleSource({ id: 'w', name: 'p', devices: [], cables: [], sources: [] } as unknown as Workspace, 'daw')
  act(() => dawStore.receive({ t: 'names', names: { 4: 'Kick In' } }))
  expect(endLabel(ws, 'daw:D5')).toBe('DAW 5 · Kick In')
  expect(endLabel(ws, 'daw:D6')).toBe('DAW 6')
})

it('buffer stats ride on the status element (for measurements), inUse is kept apart', () => {
  const { container } = render(<DawStatus />)
  act(() => dawStore.receive({ t: 'inUse', channels: [2] }))
  act(() => dawStore.receive({ t: 'stats', underruns: 1, fillMs: 61, starved: 4 }))
  const el = container.querySelector('[data-daw-underruns]')!
  expect(el.getAttribute('data-daw-underruns')).toBe('1')
  expect(el.getAttribute('data-daw-fill')).toBe('61')
  expect(el.getAttribute('data-daw-starved')).toBe('4')
  expect(dawStore.get().inUse).toEqual([2])
})
