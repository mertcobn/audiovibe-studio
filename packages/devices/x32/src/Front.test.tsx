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

describe('X32 display pages and encoders', () => {
  const enc = (n: number) => screen.getByRole('button', { name: `ENCODER ${n}` })

  it('ROUTING: encoder 1 picks the channel, encoder 2 its input', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'ROUTING' }))
    expect(state().ui.page).toBe('routing')
    fireEvent.keyDown(enc(1), { key: 'ArrowUp' })
    expect(state().ui.row).toBe(1)
    fireEvent.keyDown(enc(2), { key: 'ArrowUp' })
    expect(state().strips[1].source).toBe('IN3')
    fireEvent.click(screen.getByRole('button', { name: 'PAGE RIGHT' }))
    expect(state().ui.tab).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'LAYER DOWN' }))
    fireEvent.keyDown(enc(2), { key: 'ArrowDown' })
    expect(state().routing.out[2]).toBe('bus2')
  })

  it('EFFECTS: the type turns and the edit tab edits its parameters', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'EFFECTS' }))
    fireEvent.keyDown(enc(2), { key: 'ArrowUp' })
    expect(state().fx[0].type).toBe('PLAT')
    fireEvent.keyDown(enc(6), { key: 'Enter' })
    expect(state().ui.tab).toBe(1)
    const before = state().fx[0].params[1]
    fireEvent.keyDown(enc(2), { key: 'ArrowUp' })
    expect(state().fx[0].params[1]).toBeGreaterThan(before)
  })

  it('SCENES: save, change, GO, UNDO', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'SCENES VIEW' }))
    expect(state().ui.page).toBe('scenes')
    fireEvent.keyDown(enc(2), { key: 'Enter' })
    expect(state().scenes[0]).not.toBeNull()
    const f = state().strips[0].fader
    fireEvent.click(screen.getByRole('button', { name: 'MUTE 01' }))
    fireEvent.click(screen.getByRole('button', { name: 'GO' }))
    expect(state().strips[0].mute).toBe(false)
    expect(state().strips[0].fader).toBe(f)
    fireEvent.click(screen.getByRole('button', { name: 'UNDO' }))
    expect(state().strips[0].mute).toBe(true)
  })

  it('HOME tabs: the gate VIEW opens the gate tab; encoder 1 pushed turns the gate on', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'GATE VIEW' }))
    expect(state().ui.tab).toBe(2)
    fireEvent.keyDown(enc(1), { key: 'Enter' })
    expect(state().strips[0].gate.on).toBe(true)
  })

  it('ASSIGN set B mutes bus 1; exclusive solo leaves one solo', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'SET B' }))
    fireEvent.click(screen.getByRole('button', { name: 'ASSIGN 5' }))
    expect(state().buses[0].mute).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'SETUP' }))
    fireEvent.keyDown(enc(2), { key: 'Enter' })
    expect(state().setup.soloExclusive).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'SOLO 01' }))
    fireEvent.click(screen.getByRole('button', { name: 'SOLO 02' }))
    expect(state().strips[0].solo).toBe(false)
    expect(state().strips[1].solo).toBe(true)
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
