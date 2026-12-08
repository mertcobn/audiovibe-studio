import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialSurface, type SurfaceState } from './surface'
import { createInitialConsole } from './console'
import { centralogicKeyOfDest, destOfChannel, enterSof, exitSof, selectSofDest, sofButtons, sofSlot, toggleSofBank } from './sendsOnFader'

const s0 = createInitialSurface()

describe('SENDS ON FADER (OM p30, RM p39)', () => {
  it('starts off, on MIX 1', () => {
    expect(s0.sof).toEqual({ active: false, bank: 0, dest: 0 })
  })

  it('entering assigns the bus group to the Centralogic faders', () => {
    const s = produce(s0, enterSof)
    expect(s.sof.active).toBe(true)
    expect(s.centralogic.mode).toBe('output')
    expect(s.centralogic.faderBank).toEqual({ mode: 'output', key: 2 }) // MIX 1-8
    expect(produce(s, exitSof).sof.active).toBe(false)
  })

  it('maps destinations to Centralogic bank keys', () => {
    expect(centralogicKeyOfDest(0)).toBe(2)
    expect(centralogicKeyOfDest(9)).toBe(3)
    expect(centralogicKeyOfDest(23)).toBe(4)
    expect(centralogicKeyOfDest(27)).toBe(5) // MATRIX
  })

  it('selecting a bus moves the switch and the Centralogic group; the same bus again asks for cue', () => {
    let again = false
    const s = produce(produce(s0, enterSof), (d: SurfaceState) => void (again = selectSofDest(d, 26)))
    expect(again).toBe(false)
    expect(s.sof).toMatchObject({ dest: 26, bank: 1 })
    expect(s.centralogic.faderBank.key).toBe(5)
    produce(s, (d: SurfaceState) => void (again = selectSofDest(d, 26)))
    expect(again).toBe(true)
  })

  it('the ON FADER switch flips between MIX1-16 and MIX17-24/MATRIX', () => {
    expect(produce(s0, toggleSofBank).sof.bank).toBe(1)
  })

  it('strip faders follow the send to the destination, other strips stay normal', () => {
    const on = produce(s0, enterSof).sof
    expect(sofSlot(on, 'CH5')).toBe(0)
    expect(sofSlot(on, 'STIN2')).toBe(0)
    expect(sofSlot(on, 'MIX3')).toBeUndefined() // MIX has no MIX send
    expect(sofSlot(on, 'DCA1')).toBeUndefined()
    expect(sofSlot({ ...on, dest: 24 }, 'MIX3')).toBe(0) // MIX 3 → MATRIX 1
    expect(sofSlot(s0.sof, 'CH5')).toBeUndefined() // mode off
  })

  it('MIX/MATRIX ids map to destinations', () => {
    expect(destOfChannel('MIX24')).toBe(23)
    expect(destOfChannel('MTRX1')).toBe(24)
    expect(destOfChannel('CH1')).toBeUndefined()
  })

  it('stereo pairs share one bus select button', () => {
    const c = createInitialConsole()
    expect(sofButtons(c.buses, 0)).toHaveLength(16)
    const st = produce(c, (x) => void (x.buses.mix[0].stereo = true))
    const b = sofButtons(st.buses, 0)
    expect(b).toHaveLength(15)
    expect(b[0]).toEqual({ dests: [0, 1], id: 'MIX1' })
  })
})
