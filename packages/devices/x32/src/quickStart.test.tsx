// The top panel against the X32 Quick Start Guide (QSG, English part, booklet p12-19) and the user
// manual's callouts and overview (UM ch. 1-2, p5-18) and global screen elements (UM p44).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { X32View } from './device'
import { editX32, loadX32, x32Live } from './live'
import { startupState } from './model/startup'
import { CONFIG_PREFS, OFF_DB } from './model/state'
import { busPreFed } from './model/banks'

const state = () => x32Live.getState().state!
const btn = (name: string) => screen.getByRole('button', { name })

beforeEach(() => loadX32('x32-1', startupState('lineCheck')))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  loadX32(null, null)
})

describe('Sends on Faders (QSG p16, UM p8)', () => {
  it('a bus selected: the input faders are the sends to it, and follow the next bus picked', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(btn('BUS 1-8'))
    fireEvent.click(btn('SELECT B03'))
    fireEvent.click(btn('SENDS ON FADER'))
    const cap = screen.getByRole('slider', { name: 'SEND 3 01' })
    fireEvent.keyDown(cap, { key: 'ArrowUp' })
    expect(state().strips[0].sends[2].level).toBeGreaterThan(OFF_DB)
    fireEvent.click(btn('SELECT B05'))
    expect(screen.getByRole('slider', { name: 'SEND 5 01' })).toBeTruthy()
  })

  it('an input selected: the bus faders are its sends to buses 1-8 or 9-16', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(btn('SELECT 02'))
    fireEvent.click(btn('SENDS ON FADER'))
    fireEvent.click(btn('BUS 9-16'))
    const cap = screen.getByRole('slider', { name: 'SEND FROM 02 B10' })
    fireEvent.keyDown(cap, { key: 'ArrowUp' })
    expect(state().strips[1].sends[9].level).toBeGreaterThan(OFF_DB)
    // the input faders stay the channels' own
    expect(screen.getByRole('slider', { name: '01' })).toBeTruthy()
  })

  it('a short press blinks; held over a second it stays lit', () => {
    vi.useFakeTimers()
    render(<X32View label="FOH" jacks={{}} />)
    const sof = btn('SENDS ON FADER')
    fireEvent.pointerDown(sof)
    fireEvent.pointerUp(sof)
    fireEvent.click(sof)
    expect(sof.className).toContain('is-blink')
    fireEvent.pointerDown(sof)
    fireEvent.pointerUp(sof)
    fireEvent.click(sof)
    expect(sof.className).not.toContain('is-lit')
    fireEvent.pointerDown(sof)
    act(() => void vi.advanceTimersByTime(1100))
    fireEvent.pointerUp(sof)
    fireEvent.click(sof)
    expect(sof.className).toContain('is-lit')
    expect(sof.className).not.toContain('is-blink')
  })
})

describe('meters and LCDs', () => {
  it('a bus meter\'s Pre LED: the selected channel feeds that bus before its fader (UM p16, QSG p15)', () => {
    editX32((d) => {
      d.ui.selected = 'ch1'
      d.buses[0].tap = 'pre'
      d.buses[1].tap = 'post'
      d.strips[0].sends[1].tap = 'preEq'
    })
    expect(busPreFed(state(), 0)).toBe(true)
    expect(busPreFed(state(), 1)).toBe(true)
    expect(busPreFed(state(), 2)).toBe(false)
  })

  it('the scribble strip names a source that is not the channel\'s own (QSG p13: Ch01, Aux5)', () => {
    editX32((d) => void (d.strips[0].source = 'AUXIN5'))
    render(<X32View label="FOH" jacks={{}} />)
    expect(screen.getAllByText('Aux5').length).toBeGreaterThan(0)
  })

  it('the status bar: AES50 A, B, the clock source and rate, the card (UM p44)', () => {
    const { container } = render(<X32View label="FOH" jacks={{}} />)
    const texts = [...container.querySelectorAll('svg text')].map((t) => t.textContent)
    expect(texts).toContain('A: -')
    expect(texts).toContain('B: -')
    expect(texts).toContain('L: 48K')
    expect(texts).toContain('C: X-USB')
  })

  it('CLEAR SOLO lights while anything is soloed', () => {
    render(<X32View label="FOH" jacks={{}} />)
    expect(btn('CLEAR SOLO').className).not.toContain('is-lit')
    fireEvent.click(btn('SOLO 01'))
    expect(btn('CLEAR SOLO').className).toContain('is-lit')
  })
})

describe('held keys (mouse: Shift + click holds a key)', () => {
  it('SELECT held + UTILITY opens the naming screen of that channel (QSG p12)', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.pointerDown(btn('SELECT 04'), { shiftKey: true })
    fireEvent.click(screen.getByRole('button', { name: 'UTILITY' }))
    expect(state().ui.page).toBe('setup')
    expect(state().ui.nameEdit).not.toBeNull()
    expect(state().ui.selected).toBe('ch4')
  })

  it('a DCA SELECT held: the channels pressed join it (QSG p15)', () => {
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.pointerDown(btn('SELECT 3'), { shiftKey: true })
    fireEvent.click(btn('SELECT 05'))
    expect(state().strips[4].dca[2]).toBe(true)
    fireEvent.pointerDown(btn('SELECT 3'))
    fireEvent.click(btn('SELECT 06'))
    expect(state().strips[5].dca[2]).toBe(false)
  })

  it('SET A held + a Jump to Page key: it jumps to the open screen; pressed later it goes there (QSG p15)', () => {
    editX32((d) => {
      d.assign.buttons[0] = 'jump:home:0'
      d.assign.buttons[1] = 'fx2mute'
    })
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'ROUTING' }))
    fireEvent.pointerDown(btn('SET A'), { shiftKey: true })
    fireEvent.click(btn('ASSIGN 5'))
    expect(state().assign.buttons[0]).toBe('jump:routing:0')
    // a key with another target is not a Jump to Page key: it does its own job
    fireEvent.click(btn('ASSIGN 6'))
    expect(state().assign.buttons[1]).toBe('fx2mute')
    fireEvent.pointerDown(btn('SET A'))
    fireEvent.click(screen.getByRole('button', { name: 'METERS' }))
    fireEvent.click(btn('ASSIGN 5'))
    expect(state().ui.page).toBe('routing')
  })
})

describe('start-up (QSG p19)', () => {
  it('Safe Main Levels: the main faders start at -oo', () => {
    vi.useFakeTimers()
    editX32((d) => {
      d.setup.prefs[CONFIG_PREFS.indexOf('Safe Main Levels')] = true
      d.main.fader = 0
      d.ui.power = 'off'
    })
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'POWER ON' }))
    act(() => void vi.advanceTimersByTime(3000))
    expect(state().ui.power).toBe('on')
    expect(state().main.fader).toBe(OFF_DB)
  })

  it('UNDO held while it starts: factory settings; UNDO then brings the last ones back', () => {
    vi.useFakeTimers()
    editX32((d) => {
      d.strips[0].name = 'Mine'
      d.ui.power = 'off'
    })
    render(<X32View label="FOH" jacks={{}} />)
    fireEvent.click(screen.getByRole('button', { name: 'POWER ON' }))
    // while it starts the panel is dead but for the keys read at start-up (the last match)
    const undo = screen.getAllByRole('button', { name: 'UNDO' }).at(-1)!
    fireEvent.pointerDown(undo)
    act(() => void vi.advanceTimersByTime(3000))
    fireEvent.pointerUp(undo)
    expect(state().ui.power).toBe('on')
    expect(state().strips[0].name).toBe('')
    fireEvent.click(btn('UNDO'))
    expect(state().strips[0].name).toBe('Mine')
  })
})
