import { produce } from 'immer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { editPm7, loadPm7, pm7Live } from './live'
import { startPm7Midi, stopPm7Midi } from './midi'
import { midiLamps } from './midiLamps'
import { createPm7State } from './model/state'

vi.mock('./audio/ltcWorklet.ts?worker&url', () => ({ default: '' }))
const input = { onmidimessage: null as ((e: { data: Uint8Array; timeStamp: number }) => void) | null }
const sent: number[][] = []
const ask = vi.fn(async () => ({ inputs: new Map([['a', input]]), outputs: new Map([['b', { send: (b: number[]) => sent.push(b) }]]) }))
const come = (...b: number[]) => input.onmidimessage?.({ data: Uint8Array.from(b), timeStamp: 0 })
const state = () => pm7Live.getState().state!

beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('navigator', { requestMIDIAccess: ask }); sent.length = 0 })
afterEach(() => { stopPm7Midi(); vi.useRealTimers(); vi.unstubAllGlobals() })

describe('the MIDI jacks', () => {
  it('asks once the console uses MIDI, hears and sends, never sends back what came', async () => {
    loadPm7('pm7-1', createPm7State())
    startPm7Midi()
    expect(ask).not.toHaveBeenCalled()
    editPm7((d) => { Object.assign(d.setup.midi, { ccRx: true, ccTx: true }); d.setup.cc[7] = 'CH1|CH ON|ON' })
    expect(ask).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(0)
    const was = state().channels[0].on
    come(0xb0, 7, was ? 0 : 127)
    expect(state().channels[0].on).toBe(!was)
    expect(sent).toEqual([])
    expect(midiLamps.getState().rx).toBe(true)
    editPm7((d) => { d.channels[0].on = was })
    expect(sent).toEqual([[0xb0, 7, was ? 127 : 0]])
    editPm7((d) => { d.setup.midi.ccEcho = true })
    come(0xb0, 99, 5)
    expect(sent.at(-1)).toEqual([0xb0, 99, 5])
  })
  it('MTC runs the time code and stops it when it is gone', () => {
    loadPm7('pm7-1', produce(createPm7State(), (d) => { d.events.source = 'MTC CONSOLE' }))
    startPm7Midi()
    come(0xf0, 0x7f, 0x7f, 1, 1, 0x60, 0, 5, 0, 0xf7)
    expect(state().ui.ev.play).toBe(true)
    vi.advanceTimersByTime(400)
    expect(state().ui.ev.play).toBe(false)
  })
  it('a pulse of FADER START ends by itself', () => {
    loadPm7('pm7-1', produce(createPm7State(), (d) => { d.channels[0].fader = -100; d.setup.fstart.mode[0] = 'FADER START'; d.setup.fstart.on[0] = { 'ch 1': true } }))
    editPm7((d) => { d.channels[0].fader = 0 })
    expect(state().ui.gpo[0]).toBeGreaterThan(0)
    vi.advanceTimersByTime(300)
    expect(state().ui.gpo[0]).toBe(0)
  })
})
