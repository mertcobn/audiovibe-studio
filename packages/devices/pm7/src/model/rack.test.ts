import { produce, type Draft } from 'immer'
import { describe, expect, it } from 'vitest'
import { modeNow, pressAuto } from './automix'
import {
  applyTempo, blockOf, blockTitle, clearBlock, clearUnused, copyPlug, flatGeq, fits, followTempo, linkGeq, maxSize, mountAuto, mounted, mountGeq, mountPlug, nextGeq, nextPlace, outputOf, pasteGeq, copyGeq, pastePlug, pasteUnit,
  plugText, pressPlug, rackList, rackPort, setBand, setLimit, setPlug, setSource, setTempo, sourceText, stripBlock, tapTempo, turnPlug, unitName, unmount, usedGeq, usedUnits,
} from './rack'
import { createPm7State, parsePm7State, type Pm7State } from './state'

const make = (fn: (d: Draft<Pm7State>) => void, s = createPm7State()) => produce(s, (d) => { fn(d) })

describe('plug-in rack (OM p.261-265)', () => {
  it('mounts on the units of a rack, never over the end of a row or another plug-in', () => {
    const s = make((d) => { mountPlug(d, 0, 'REV-X', ''); expect(mountPlug(d, 4, 'Echo', '')).toBe(false); expect(mountPlug(d, 13, 'Echo', '')).toBe(false); mountPlug(d, 6, 'RupertEQ810', 'DUAL') })
    expect(mounted(s.rack).map(([k, u]) => [unitName(k), u.type, u.params.length])).toEqual([['a1', 'REV-X', 1], ['a7', 'RupertEQ810', 2]])
    expect(usedUnits(s.rack)).toBe(9)
    expect(nextPlace(s.rack, 0, 8)).toBe(16)
    expect(fits(s.rack, 9, 7)).toBe(true)
    expect(maxSize(s.rack)).toBe(16)
  })
  it('the TC reverbs cannot be mounted', () => { make((d) => { expect(mountPlug(d, 0, 'VSS4HD', '')).toBe(false) }) })
  it('goes into an INSERT block; on a stereo bus both sides, on a channel one', () => {
    const s = make((d) => {
      d.buses.stereo[0] = true
      mountPlug(d, 192, 'U76', 'STEREO', 'ins 0 1 mix 1')
      mountPlug(d, 200, 'Portico5043', 'DUAL', 'ins 0 0 ch 3')
      mountPlug(d, 208, 'Portico5033', 'STEREO', 'ins 1 3 st a')
    })
    expect(s.rack.units[192].src).toEqual(['ins 0 1 mix 1', 'ins 0 1 mix 2'])
    expect(s.rack.units[200].src).toEqual(['ins 0 0 ch 3', ''])
    expect(blockTitle(s.rack, blockOf(s.rack, 0, 1, 'mix 2'))).toBe('U76')
    expect(blockTitle(s.rack, stripBlock(s, 'st a', 1, 3))).toBe('Portico5033')
    expect(rackList(s.rack, true)).toHaveLength(3)
    expect(sourceText('ins 1 3 st a l')).toContain('STA L')
    // another in the same block takes its place
    const t = make((d) => { mountPlug(d, 0, 'Opt-2A', 'STEREO', 'ins 0 0 ch 3') }, s)
    expect(t.rack.units[200]).toBeUndefined()
    expect(make((d) => { clearBlock(d, 0, 1, 'mix 1') }, t).rack.units[192]).toBeUndefined()
  })
  it('as a send its outputs are ports the channels play; CLEAR UNUSED PATCH takes them off when it is gone', () => {
    const s = make((d) => { mountPlug(d, 0, 'Echo', ''); setSource(d, { kind: 'plug', at: 0, side: 0 }, 'mix 1'); d.patch.inputs[4] = 'PLUG 1 L' })
    expect(rackPort(s.rack, 'PLUG 1 L')).toEqual({ kind: 'plug', at: 0, side: 0 })
    expect(outputOf(s, 'PLUG 1 L')).toBe('CH5A')
    const t = make((d) => { unmount(d, 0) }, s)
    expect(t.patch.inputs[4]).toBe('PLUG 1 L')
    expect(make(clearUnused, t).patch.inputs[4]).toBe('')
  })
  it('knobs, buttons and what goes with them', () => {
    const s = make((d) => {
      mountPlug(d, 0, 'Echo', ''); turnPlug(d, 0, 0, 'DELAY L', 3, true)
      mountPlug(d, 16, 'Analog Delay', ''); pressPlug(d, 16, 0, 'RANGE', '1-200')
      mountPlug(d, 32, 'H3000 Live', ''); pressPlug(d, 32, 0, 'PROGRAM', 'Y102 Slap Back')
      mountPlug(d, 48, 'MBC4', 'STEREO'); setPlug(d, 48, 0, 'XOVER LOW', 5000)
    })
    expect(s.rack.units[0].params[0]['DELAY L']).toBeCloseTo(176.3)
    expect(s.rack.units[16].params[0].DELAY).toBe(200)
    expect(s.rack.units[32].params[0]['L DELAY']).toBe(90)
    expect(s.rack.units[48].params[0]['XOVER LOW']).toBe(1000)
    expect(plugText(s.rack.units[0], 0, 'HPF')).toBe('Thru')
  })
  it('TAP TEMPO reaches those that follow it: DELAY = NOTE × 4 × 60 / TEMPO', () => {
    const s = make((d) => {
      mountPlug(d, 0, 'Mono Delay', ''); followTempo(d, 0, 'TEMPO 1'); setPlug(d, 0, 0, 'SYNC', 'ON'); setPlug(d, 0, 0, 'NOTE', '1/8')
      mountPlug(d, 16, 'Max100', ''); setPlug(d, 16, 0, 'SYNC', 'ON'); setPlug(d, 16, 0, 'BPM', 60)
      for (const t of [10000, 10400, 10800]) tapTempo(d, 0, t)
    })
    expect(s.rack.tempo[0]).toBe(150)
    expect(s.rack.units[0].params[0].DELAY).toBe(200)
    expect(s.rack.units[16].params[0].SPEED).toBe(1)
    const own = make((d) => { d.rack.units[0].tempo = 'OFF'; setTempo(d, 0, 60); applyTempo(d.rack.units[0]) }, s)
    expect(own.rack.units[0].params[0].DELAY).toBe(200)
  })
  it('COPY, PASTE and COMPARE between plug-ins of one type; ALLOCATION pastes a whole unit', () => {
    const s = make((d) => {
      mountPlug(d, 0, 'U76', 'DUAL'); setPlug(d, 0, 0, 'INPUT', -10); copyPlug(d, 0, 0); expect(pastePlug(d, 0, 1)).toBe(true)
      mountPlug(d, 16, 'Echo', ''); expect(pastePlug(d, 16, 0)).toBe(false)
      expect(pasteUnit(d, 32)).toBe(true)
    })
    expect(s.rack.units[0].params[1].INPUT).toBe(-10)
    expect(s.rack.units[32].src).toEqual(['', ''])
  })
})

describe('GEQ rack (OM p.247-256)', () => {
  it('a 31BandGEQ takes a whole one of the 48, Flex15GEQ and 8BandPEQ a half', () => {
    const s = make((d) => { mountGeq(d, 0, '31BandGEQ'); mountGeq(d, 2, 'Flex15GEQ'); mountGeq(d, 3, 'Flex15GEQ'); expect(mountGeq(d, 5, '31BandGEQ')).toBe(false) })
    expect(usedGeq(s.rack)).toBe(2)
    expect(nextGeq(s.rack, 0, 2)).toBe(4)
  })
  it('on a stereo strip two of them, linked', () => {
    const s = make((d) => { mountGeq(d, 4, '31BandGEQ', 'ins 0 0 st a'); setBand(d, 4, 10, 6) })
    expect(s.rack.geq[6].src).toBe('ins 0 0 st a r')
    expect(s.rack.geq[6].gain[10]).toBe(6)
  })
  it('limits, the 15 bands of the Flex15GEQ, FLAT, link and paste', () => {
    const s = make((d) => {
      mountGeq(d, 0, 'Flex15GEQ'); mountGeq(d, 1, 'Flex15GEQ')
      for (let i = 0; i < 31; i++) setBand(d, 0, i, 20)
    })
    expect(s.rack.geq[0].gain.filter((g) => g === 15)).toHaveLength(15)
    const t = make((d) => { setLimit(d, 0, -24); copyGeq(d, 1); linkGeq(d, 0, 'A'); setBand(d, 1, 0, -30) }, s)
    expect([t.rack.geq[0].gain[0], t.rack.geq[1].gain[0], t.rack.geq[1].limit]).toEqual([-24, -24, -24])
    const u = make((d) => { expect(pasteGeq(d, 0)).toBe(true); setBand(d, 0, 3, 5); flatGeq(d, 0) }, t)
    expect(u.rack.geq[1].gain.every((g) => g === 0)).toBe(true)
  })
  it('the Automixer goes on GEQ 1 when its place is free; groups, OVERRIDE, PRESET and MUTE', () => {
    const s = make((d) => { mountGeq(d, 40, 'Flex15GEQ'); expect(mountAuto(d, 64)).toBe(false); expect(mountAuto(d, 32)).toBe(true); expect(mountGeq(d, 3, 'Flex15GEQ')).toBe(false) })
    expect(usedGeq(s.rack)).toBe(17)
    const t = make((d) => { pressAuto(d, 'override', 0); pressAuto(d, 'OVERRIDE', 0); pressAuto(d, 'group', 2) }, s)
    const a = t.rack.auto
    expect([modeNow(a, a.ch[0]), modeNow(a, a.ch[1]), modeNow(a, a.ch[2])]).toEqual(['man', 'mute', 'auto'])
  })
})

it('a saved rack opens again; a damaged one as far as it fits', () => {
  const s = make((d) => { mountPlug(d, 0, 'Echo', ''); setPlug(d, 0, 0, 'HI. RATIO', 0.7); mountGeq(d, 40, '8BandPEQ'); mountAuto(d, 32) })
  expect(parsePm7State(JSON.parse(JSON.stringify(s))).rack).toEqual(s.rack)
  const raw = JSON.parse(JSON.stringify(s))
  raw.rack.units = { 0: raw.rack.units[0], 2: raw.rack.units[0], 14: { type: 'Echo' }, 20: { type: 'Echo', params: [{ LPF: 'x' }], bypass: 3 }, x: { type: 'Nope' } }
  raw.rack.geq[1] = { type: '31BandGEQ' }
  expect(Object.keys(parsePm7State(raw).rack.units)).toEqual(['0', '20'])
  expect(Object.keys(parsePm7State(raw).rack.geq)).toEqual(['40'])
  expect(parsePm7State({ ...raw, rack: 5 }).rack).toEqual(createPm7State().rack)
})
