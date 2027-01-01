import { produce } from 'immer'
import { describe, expect, it } from 'vitest'
import { inputGains, inputMap, portGains, rearHpf, stateGains } from '../audio/params'
import { ASSIGN_MAX, assigned, haOf, setHa, sideText, toggleAssign, turnPort } from './ports'
import { createDm7State, parseDm7State, type Dm7State } from './state'

const edit = (fn: (d: Dm7State) => void, s = createDm7State()) => produce(s, fn as never) as Dm7State
const feeds = ['dm7-1:IN1', 'dm7-1:IN2', 'dm7-1:AESIN12']
const rows = (s: Dm7State) => [inputMap('dm7-1', feeds, [], s.patch.inputs, s), inputGains('dm7-1', feeds, [], s.patch.inputs, s)]

describe('OMNI IN (RM p.183-184)', () => {
  it('the head amp is the one of the channels that take the port; else the port\'s own', () => {
    let s = edit((d) => { d.patch.inputs[40] = 'OMNI 1'; setHa(d, 1, { gain: 20, phantom: true }) })
    expect([s.channels[0].gain, s.channels[40].gain, s.channels[40].phantom]).toEqual([20, 20, true])
    s = edit((d) => { d.patch.inputs[4] = 'NONE'; setHa(d, 5, { gain: 33 }) })
    expect(s.channels[4].gain).toBe(-6)
    expect(haOf(s, 5).gain).toBe(33)
    expect(portGains('dm7-1', s)['dm7-1:IN5']).toBe(33)
  })
  it('phase turns the port round before the channel', () => {
    const [map, gains] = rows(edit((d) => { d.io.in[0].inv = true }))
    expect([map[0], gains[0]]).toEqual([[0], [-1]])
    expect(gains[1]).toEqual([1])
  })
  it('M/S: M + S on the odd port, M - S on the even one, S by S-Gain', () => {
    const [map, gains] = rows(edit((d) => { d.io.in[0].ms = true; d.io.in[0].sGain = -20 }))
    expect([map[0], map[1]]).toEqual([[0, 1], [0, 1]])
    expect(gains[0][1]).toBeCloseTo(0.1)
    expect(gains[1][1]).toBeCloseTo(-0.1)
  })
  it('S-Gain reads STEREO at 0 dB', () => {
    expect([sideText(0), sideText(-90.1), sideText(10), sideText(-3)]).toEqual(['STEREO', 'MONO', 'EXP.ST', '-3.0'])
  })
  it('HPF of a port is the engine\'s, before the channel', () => {
    expect(rearHpf('dm7-1', edit((d) => { d.io.in[2].hpf = true; turnPort(d, 'io:freq:2', 12) }))).toEqual({ 'dm7-1:IN3': 160 })
  })
})

describe('OMNI OUT, AES/EBU and DANTE OUT (RM p.185-190)', () => {
  it('Gain and phase of OMNI OUT; the delay needs Assign', () => {
    let s = edit((d) => { d.io.out[0].gain = -6; d.io.out[0].inv = true; d.io.out[0].on = true; d.io.out[0].ms = 10 })
    expect(stateGains(s).out.gain[0]).toBeCloseTo(-0.501, 2)
    expect(stateGains(s).out.ms[0]).toBe(0)
    s = edit((d) => toggleAssign(d, 0), s)
    expect(stateGains(s).out.ms[0]).toBe(10)
  })
  it('DANTE OUT takes its gain from the assign too', () => {
    const s = edit((d) => { d.io.out[18].gain = -6 })
    expect(stateGains(s).out.gain[18]).toBe(1)
    expect(stateGains(edit((d) => toggleAssign(d, 18), s)).out.gain[18]).toBeCloseTo(0.501, 2)
  })
  it(`up to ${ASSIGN_MAX} ports have a delay; an AES/EBU pair counts for two`, () => {
    const s = edit((d) => { for (let k = 0; k < 40; k++) toggleAssign(d, k) })
    expect(assigned(s)).toBe(ASSIGN_MAX)
    expect(s.io.out[17].assign).toBe(true)
    expect(s.io.out[18].assign).toBe(false)
  })
  it('600 ohm on the OMNI OUTs', () => {
    const g = stateGains(edit((d) => { d.io.load600 = true })).out.gain
    expect(20 * Math.log10(g[0])).toBeCloseTo(0.96, 1)
    expect(g[16]).toBe(1)
  })
  it('AES/EBU IN phase', () => {
    const [map, gains] = rows(edit((d) => { d.patch.inputs[7] = 'AES 2'; d.io.aesInv[1] = true }))
    expect([map[7], gains[7]]).toEqual([[2], [-1]])
  })
  it('broken saves are repaired', () => {
    const s = parseDm7State({ ...createDm7State(), io: { in: [{ sGain: 99, freq: 5, gain: 999 }], out: [{ gain: -500, ms: 9999 }], aesFs: ['x', '44.1k'] } })
    expect(s.io.in[0]).toMatchObject({ sGain: 10, freq: 20, gain: 66 })
    expect(s.io.out[0]).toMatchObject({ gain: -96, ms: 1000 })
    expect(s.io.aesFs).toEqual(['SAME AS INPUT', '44.1k'])
    expect(s.io.out).toHaveLength(82)
  })
})
