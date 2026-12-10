import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { X32RearView, X32View } from './device'
import { loadX32, x32Live } from './live'
import { startupState } from './model/startup'

const state = () => x32Live.getState().state!

beforeEach(() => loadX32('x32-1', startupState('lineCheck')))
afterEach(() => {
  cleanup()
  loadX32(null, null)
})

describe('X32 top panel', () => {
  it('draws nothing until a console is loaded', () => {
    loadX32(null, null)
    const { container } = render(<X32View label="FOH" jacks={{}} />)
    expect(container.innerHTML).toBe('')
  })

  it('SELECT picks the channel the strip edits, and the scribble strips show the names', () => {
    render(<X32View label="FOH" jacks={{}} />)
    expect(screen.getAllByText('Kick In').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: 'SELECT 03' }))
    expect(state().ui.selected).toBe('ch3')
    fireEvent.click(screen.getByRole('button', { name: '48V' }))
    expect(state().strips[2].phantom).toBe(true)
  })

  it('MUTE and the layer buttons work', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'MUTE 01' }))
    expect(state().strips[0].mute).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'CH 17-32' }))
    expect(state().ui.inputLayer).toBe(1)
    expect(screen.getByRole('button', { name: 'SELECT 17' })).toBeTruthy()
  })

  it('a fader moves with the keyboard (and only from its cap)', () => {
    render(<X32View label="FOH" jacks={{}} />)
    const cap = screen.getByRole('slider', { name: '01' })
    fireEvent.keyDown(cap, { key: 'ArrowDown' })
    expect(state().strips[0].fader).toBeLessThan(0)
  })

  it('a mute group mutes its members', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'MUTE GRP' }))
    fireEvent.click(screen.getByRole('button', { name: 'MUTE GROUP 2' }))
    fireEvent.click(screen.getByRole('button', { name: 'SELECT 05' }))
    expect(state().strips[4].muteGroups[1]).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'MUTE GRP' }))
    fireEvent.click(screen.getByRole('button', { name: 'MUTE GROUP 2' }))
    expect(state().muteGroups[1]).toBe(true)
  })
})

describe('X32 rear panel', () => {
  it('reports clicks on its jacks and draws plugs', () => {
    const onJack = vi.fn()
    const { container } = render(<X32RearView label="FOH" jacks={{ IN5: { plugged: true } }} onJack={onJack} />)
    fireEvent.click(screen.getByRole('button', { name: 'IN 5' }))
    expect(onJack).toHaveBeenCalledWith('IN5')
    expect(container.querySelectorAll('[data-plug]')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'AUX OUT 6' })).toBeTruthy()
  })
})
