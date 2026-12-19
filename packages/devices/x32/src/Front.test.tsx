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

  it('SOLO on DCA, bus and matrix strips lights and solos (CLEAR SOLO clears them all)', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'SOLO 1' }))
    expect(state().dcas[0].solo).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'BUS 1-8' }))
    fireEvent.click(screen.getByRole('button', { name: 'SOLO B01' }))
    expect(state().buses[0].solo).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: /^MATRIX 1-6/ }))
    fireEvent.click(screen.getByRole('button', { name: 'SOLO M1' }))
    expect(state().matrices[0].solo).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'CLEAR SOLO' }))
    expect([state().dcas[0].solo, state().buses[0].solo, state().matrices[0].solo]).toEqual([false, false, false])
  })

  it('a fader moves with the keyboard (and only from its cap)', () => {
    render(<X32View label="FOH" jacks={{}} />)
    const cap = screen.getByRole('slider', { name: '01' })
    fireEvent.keyDown(cap, { key: 'ArrowDown' })
    expect(state().strips[0].fader).toBeLessThan(0)
  })

  it('a fader is held only by its cap (as the CL5): the slot takes nothing, the wheel works over the cap', () => {
    const { container } = render(<X32View label="FOH" jacks={{}} />)
    const f = state().strips[0].fader
    const slot = container.querySelector('.x32-fader-slot')!
    fireEvent.pointerDown(slot, { clientY: 10, pointerId: 1, button: 0 })
    fireEvent.pointerMove(slot, { clientY: 0, pointerId: 1 })
    fireEvent.wheel(slot, { deltaY: -100 })
    expect(state().strips[0].fader).toBe(f)
    const cap = screen.getByRole('slider', { name: '01' })
    expect(cap.hasAttribute('data-wheel')).toBe(true)
    fireEvent.wheel(cap, { deltaY: -100 })
    expect(state().strips[0].fader).toBeGreaterThan(f)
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

  it('ROUTING: encoders 1-4 connect 8-channel blocks; out 1-16 picks category, source, connect', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'ROUTING' }))
    expect(state().ui.page).toBe('routing')
    fireEvent.keyDown(enc(1), { key: 'ArrowUp' })
    expect(state().strips[0].source).toBe('IN1')
    fireEvent.keyDown(enc(1), { key: 'Enter' })
    expect(state().strips[0].source).toBe('IN9')
    expect(state().strips[7].source).toBe('IN16')
    fireEvent.click(screen.getByRole('button', { name: 'PAGE RIGHT' }))
    expect(state().ui.tab).toBe(1)
    fireEvent.keyDown(enc(1), { key: 'ArrowUp' })
    fireEvent.keyDown(enc(1), { key: 'ArrowUp' })
    expect(state().ui.row).toBe(2)
    fireEvent.keyDown(enc(4), { key: 'ArrowDown' })
    fireEvent.keyDown(enc(4), { key: 'Enter' })
    expect(state().routing.out[2]).toBe('bus2')
  })

  it('EFFECTS: encoder 5 picks a type and its push assigns it; encoder 6 opens the slot\'s fx tab', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'EFFECTS' }))
    fireEvent.keyDown(enc(5), { key: 'ArrowUp' })
    expect(state().fx[0].type).toBe('HALL')
    fireEvent.keyDown(enc(5), { key: 'Enter' })
    expect(state().fx[0].type).toBe('PLAT')
    fireEvent.keyDown(enc(6), { key: 'Enter' })
    expect(state().ui.tab).toBe(1)
    const before = state().fx[0].params[1]
    fireEvent.keyDown(enc(2), { key: 'ArrowUp' })
    expect(state().fx[0].params[1]).toBeGreaterThan(before)
    fireEvent.keyDown(enc(6), { key: 'Enter' })
    expect(state().ui.tab).toBe(0)
  })

  it('SCENES: save, change, GO, UNDO', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'SCENES VIEW' }))
    expect(state().ui.page).toBe('scenes')
    fireEvent.click(screen.getByRole('button', { name: 'PAGE RIGHT' }))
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
    fireEvent.click(screen.getByRole('button', { name: 'MONITOR VIEW' }))
    fireEvent.keyDown(enc(2), { key: 'Enter' })
    expect(state().setup.soloExclusive).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'SOLO 01' }))
    fireEvent.click(screen.getByRole('button', { name: 'SOLO 02' }))
    expect(state().strips[0].solo).toBe(false)
    expect(state().strips[1].solo).toBe(true)
  })
})

describe('X32 pages added from the manual (UM 7.5.5, 7.10, 7.11, 7.12)', () => {
  const enc = (n: number) => screen.getByRole('button', { name: `ENCODER ${n}` })
  const page = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

  it('SETUP scribble strip: the name pop-up types with the encoders and the keyboard', () => {
    render(<X32View label="FOH" jacks={{}} />)
    page('SETUP')
    for (let i = 0; i < 4; i++) page('PAGE RIGHT')
    expect(state().ui.tab).toBe(4)
    fireEvent.keyDown(enc(1), { key: 'ArrowUp' })
    expect(state().ui.row).toBe(1)
    fireEvent.keyDown(enc(5), { key: 'Enter' })
    expect(state().ui.nameEdit).not.toBeNull()
    const start = state().strips[1].name
    fireEvent.keyDown(enc(4), { key: 'Enter' })
    expect(state().strips[1].name).toBe(start.slice(0, -1))
    fireEvent.keyDown(enc(5), { key: 'ArrowUp' })
    fireEvent.keyDown(enc(5), { key: 'Enter' })
    expect(state().strips[1].name).toBe(start.slice(0, -1) + 'B')
    fireEvent.keyDown(window, { key: 'x' })
    expect(state().strips[1].name).toBe(start.slice(0, -1) + 'Bx')
    fireEvent.keyDown(enc(6), { key: 'Enter' })
    expect(state().ui.nameEdit).toBeNull()
    expect(screen.getAllByText(start.slice(0, -1) + 'Bx').length).toBeGreaterThan(0)
  })

  it('MONITOR VIEW opens the monitor page; the oscillator turns on into a bus', () => {
    render(<X32View label="FOH" jacks={{}} />)
    page('MONITOR VIEW')
    expect(state().ui.page).toBe('monitor')
    for (let i = 0; i < 3; i++) fireEvent.keyDown(enc(2), { key: 'ArrowUp' })
    fireEvent.keyDown(enc(2), { key: 'Enter' })
    expect(state().setup.soloAfl).toBe(true)
    page('PAGE RIGHT')
    page('PAGE RIGHT')
    page('PAGE RIGHT')
    fireEvent.keyDown(enc(1), { key: 'Enter' })
    expect(state().osc.on).toBe(true)
    fireEvent.keyDown(enc(6), { key: 'ArrowUp' })
    fireEvent.keyDown(enc(6), { key: 'Enter' })
    expect(state().osc.dest).toBe('mainC')
  })

  it('TALKBACK VIEW opens talk A; a destination turns on', () => {
    render(<X32View label="FOH" jacks={{}} />)
    page('TALKBACK VIEW')
    expect(state().ui.page).toBe('monitor')
    expect(state().ui.tab).toBe(1)
    fireEvent.keyDown(enc(4), { key: 'Enter' })
    expect(state().talk.destA[0]).toBe(true)
  })

  it('USB RECORDER VIEW opens the recorder; config picks the record source', () => {
    render(<X32View label="FOH" jacks={{}} />)
    page('USB RECORDER VIEW')
    expect(state().ui.page).toBe('usb')
    expect(screen.getByText(/USB Recorder/)).toBeTruthy()
    page('PAGE RIGHT')
    fireEvent.keyDown(enc(3), { key: 'ArrowUp' })
    fireEvent.keyDown(enc(4), { key: 'ArrowUp' })
    fireEvent.keyDown(enc(4), { key: 'Enter' })
    expect(state().usb.src[0]).toBe('bus2')
  })

  it('ASSIGN VIEW: a control gets a new target and the knob follows it', () => {
    render(<X32View label="FOH" jacks={{}} />)
    page('ASSIGN VIEW')
    expect(state().ui.page).toBe('assign')
    fireEvent.keyDown(enc(6), { key: 'Enter' })
    expect(state().ui.tab).toBe(1)
    fireEvent.keyDown(enc(4), { key: 'ArrowUp' })
    fireEvent.keyDown(enc(4), { key: 'Enter' })
    expect(state().assign.knobs[0]).toBe('fx2p')
    fireEvent.click(screen.getByRole('button', { name: 'LAYER DOWN' }))
    fireEvent.keyDown(enc(3), { key: 'ArrowDown' })
    fireEvent.keyDown(enc(3), { key: 'ArrowDown' })
    fireEvent.keyDown(enc(4), { key: 'Enter' })
    expect(state().assign.knobs[1]).toBe('none')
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
