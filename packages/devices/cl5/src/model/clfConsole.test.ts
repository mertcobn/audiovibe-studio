/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ClfScene, clfFaderToDb, currentScene, dbToClfFader, sceneChecksumOk } from './clf'
import { clfToConsole, consoleToClf, isClf } from './clfConsole'
import { createInitialConsole } from './console'
import { storeScenes } from './scene'
import { dbToStep, stepToDb } from './fader'

const load = (n: string) => new Uint8Array(readFileSync(new URL(`./clf-fixtures/${n}`, import.meta.url)))

describe('fader values in a .CLF', () => {
  it('matches the CL Editor samples', () => {
    const seen: [number, number][] = [[10, 1023], [0, 823], [-5, 723], [-10, 623], [-12, 583], [-15, 523], [-20, 423], [-25, 373], [-30, 323], [-40, 223], [-50, 173], [-60, 123], [-78, 33], [-96, 15], [-138, 1]]
    for (const [db, v] of seen) {
      expect(dbToClfFader(db)).toBe(v)
      expect(clfFaderToDb(v)).toBe(db)
    }
    expect(dbToClfFader(-Infinity)).toBe(0)
    expect(clfFaderToDb(0)).toBe(-Infinity)
  })
})

describe('CL Editor file → site console', () => {
  it('reads the sample with every checked change (17-stin)', () => {
    const c = clfToConsole(createInitialConsole(), load('17-stin.CLF'))
    expect(stepToDb(c.channels.CH1.fader)).toBeCloseTo(-20, 0)
    expect(c.channels.CH1.on).toBe(false)
    expect(c.channels.CH1.pan).toBe(63)
    expect(c.channels.CH1.name).toBe('ABCD')
    expect(c.channels.CH3.name).toBe('WXYZ1234')
    expect(c.channels.CH3.on).toBe(false)
    expect(c.channels.CH3.pan).toBe(-63)
    expect(stepToDb(c.channels.CH7.fader)).toBe(10)
    expect(stepToDb(c.channels.CH8.fader)).toBe(0)
    expect(stepToDb(c.channels.STIN1L.fader)).toBeCloseTo(-12, 0)
    // EQ: the site counts bands HIGH (0) … LOW (3)
    const eq = c.channels.CH1.eq.bands
    expect(eq[3].gain).toBe(-3)
    expect(eq[2]).toMatchObject({ gain: 6, freq: 2000, q: 2 })
    expect(eq[1].gain).toBe(9)
    expect(eq[0].gain).toBe(12)
    expect(c.channels.CH3.eq.bands[2].gain).toBe(6)
    expect(stepToDb(c.channels.CH1.sends[0].level)).toBeCloseTo(-10, 0)
    expect(stepToDb(c.channels.CH1.sends[1].level)).toBeCloseTo(-20, 0)
    expect(stepToDb(c.channels.CH3.sends[0].level)).toBeCloseTo(-30, 0)
    expect(stepToDb(c.channels.MIX1.fader)).toBeCloseTo(-15, 0)
    expect(stepToDb(c.channels.STL.fader)).toBeCloseTo(-25, 0)
  })

  it('round trips the processing, sends and outputs of the site', () => {
    const c = createInitialConsole()
    const ch = c.channels.CH20
    Object.assign(ch, { insertOn: true, insertPoint: 'POST ON', directOutOn: true, directOutPoint: 'PRE EQ' })
    ch.hpf = { ...ch.hpf, on: true, freq: 200 }
    ch.delay = { on: true, ms: 10 }
    ch.eq.on = false
    ch.eq.att = -20
    ch.dynamics[0] = { ...ch.dynamics[0], on: true, type: 'EXPANDER', attack: 50, range: -40 }
    ch.dynamics[1] = { ...ch.dynamics[1], on: true, outGain: 6, knee: 5 }
    ch.sends[5] = { ...ch.sends[5], on: false, pre: true }
    ch.dca[2] = true
    ch.mute[3] = true
    c.channels.MIX3.on = false
    c.channels.MIX4.name = 'MIXDORT'
    c.channels.MTRX2.on = false
    c.channels.MONO.name = 'MONOX'
    c.dcas[1].name = 'DCAIKI'
    c.dcas[4].on = false
    c.muteGroups[1].on = true
    c.omniHa[1] = { ...c.omniHa[1], gain: 20, phantom: true }
    c.patch.input.CH20 = 'OMNI3'
    c.patch.input.CH21 = 'SLOT2-5'
    c.patch.input.CH22 = null
    const back = clfToConsole(createInitialConsole(), consoleToClf(c, load('01-bos.CLF')))
    const b = back.channels.CH20
    expect([b.insertOn, b.insertPoint, b.directOutOn, b.directOutPoint]).toEqual([true, 'POST ON', true, 'PRE EQ'])
    expect([b.hpf.on, b.hpf.freq, b.delay.on, b.delay.ms, b.eq.on, b.eq.att]).toEqual([true, 200, true, 10, false, -20])
    expect([b.dynamics[0].on, b.dynamics[0].type, b.dynamics[0].attack, b.dynamics[0].range]).toEqual([true, 'EXPANDER', 50, -40])
    expect([b.dynamics[1].on, b.dynamics[1].outGain, b.dynamics[1].knee]).toEqual([true, 6, 5])
    expect([b.sends[5].on, b.sends[5].pre, b.dca[2], b.mute[3]]).toEqual([false, true, true, true])
    expect([back.channels.MIX3.on, back.channels.MIX4.name, back.channels.MTRX2.on, back.channels.MONO.name]).toEqual([false, 'MIXDORT', false, 'MONOX'])
    expect([back.dcas[1].name, back.dcas[4].on, back.dcas[0].on, back.muteGroups[1].on]).toEqual(['DCAIKI', false, true, true])
    expect([back.omniHa[1].gain, back.omniHa[1].phantom]).toEqual([20, true])
    expect([back.patch.input.CH20, back.patch.input.CH21, back.patch.input.CH22, back.patch.input.STIN1L]).toEqual(['OMNI3', 'SLOT2-5', null, 'FX1L'])
  })

  it('reads the last sample (24-kalan): dynamics, LPF, Dante head amp, colour', () => {
    const c = clfToConsole(createInitialConsole(), load('24-kalan.CLF'))
    const ch = (n: number) => c.channels[`CH${n}`]
    expect(ch(41).dynamics[0].threshold).toBe(-50)
    expect(ch(42).dynamics[1].threshold).toBe(-30)
    expect(ch(43).dynamics[1].ratio).toBe(12) // 8:1
    expect(ch(44).dynamics[1].attack).toBe(80)
    expect(ch(45).dynamics[1].release).toBeCloseTo(496, 0) // 500 ms on the ladder
    expect(ch(46).eq.bands[0].type).toBe('lpf')
    expect(ch(49).color).toBe('red')
    const b = load('24-kalan.CLF')
    const s = new ClfScene(b, currentScene(b))
    expect(b[s.rec + s.extGainAt(46)]).toBe(26) // DANTE 47 +20 dB
    const [byte, bit] = s.extPhantomAt(47)
    expect(s.bit(byte, bit)).toBe(true) // DANTE 48 +48V
    expect(b[s.rec + s.extGainAt(0)]).toBe(0) // DANTE 1 -6 dB (18-gain)
    expect(b[s.rec + s.extGainAt(2)]).toBe(56) // DANTE 3 +50 dB (14-ch3)
  })

  it('round trips the output side: pairs, processing, matrix sends, output patch', () => {
    const c = createInitialConsole()
    c.buses.mix[2].stereo = true
    const mix = c.channels.MIX3
    mix.toStereo = true
    mix.eq.att = -6
    mix.eq.bands[1] = { ...mix.eq.bands[1], gain: 4, freq: 2500, q: 2 }
    mix.dynamics[0] = { ...mix.dynamics[0], on: true, threshold: -20, attack: 15, ratio: 9, outGain: 2, knee: 3 }
    mix.sends[4] = { ...mix.sends[4], on: true, pre: true, level: dbToStep(-5) }
    mix.dca[6] = true
    c.channels.MTRX2.eq.bands[3].gain = -3
    c.channels.MTRX2.dca[0] = true
    c.channels.STL.sends[0] = { ...c.channels.STL.sends[0], on: true, level: dbToStep(0) }
    c.channels.MONO.dynamics[0].threshold = -12
    c.patch.output.DANTE5 = 'MTRX3'
    c.patch.output['SLOT3-1'] = 'MIX7'
    c.patch.output.OMNIOUT2 = null
    const back = clfToConsole(createInitialConsole(), consoleToClf(c, load('01-bos.CLF')))
    const m = back.channels.MIX3
    expect([back.buses.mix[2].stereo, m.toStereo, m.eq.att]).toEqual([true, true, -6])
    expect(m.eq.bands[1]).toMatchObject({ gain: 4, freq: 2500, q: 2 })
    expect([m.dynamics[0].on, m.dynamics[0].threshold, m.dynamics[0].attack, m.dynamics[0].ratio, m.dynamics[0].outGain, m.dynamics[0].knee]).toEqual([true, -20, 15, 9, 2, 3])
    expect([m.sends[4].on, m.sends[4].pre, stepToDb(m.sends[4].level)]).toEqual([true, true, stepToDb(dbToStep(-5))])
    expect([m.dca[6], back.channels.MTRX2.eq.bands[3].gain, back.channels.MTRX2.dca[0]]).toEqual([true, -3, true])
    expect([back.channels.STL.sends[0].on, back.channels.MONO.dynamics[0].threshold]).toEqual([true, -12])
    expect([back.patch.output.DANTE5, back.patch.output['SLOT3-1'], back.patch.output.OMNIOUT2, back.patch.output.DANTE1]).toEqual(['MTRX3', 'MIX7', null, 'MIX1'])
  })

  it('writes and reads stored scenes', () => {
    const c = createInitialConsole()
    c.channels.CH1.name = 'SONG1'
    storeScenes(c, c.scenes, [1], 'INTRO', '', new Date())
    c.channels.CH1.name = 'SONG2'
    c.channels.CH2.on = false
    storeScenes(c, c.scenes, [150], 'ENCORE', '', new Date())
    const out = consoleToClf(c, load('01-bos.CLF'))
    expect(out.length).toBe(load('01-bos.CLF').length + 2 * 44644)
    const back = clfToConsole(createInitialConsole(), out)
    expect([back.scenes.scenes[1].title, back.scenes.scenes[1].data.channels.CH1.name, back.scenes.scenes[1].data.channels.CH2.on]).toEqual(['INTRO', 'SONG1', true])
    expect([back.scenes.scenes[150].title, back.scenes.scenes[150].data.channels.CH1.name, back.scenes.scenes[150].data.channels.CH2.on]).toEqual(['ENCORE', 'SONG2', false])
    expect(back.scenes.scenes[2]).toBeUndefined()
  })

  it('is a CL file; a JSON save is not', () => {
    expect(isClf(load('01-bos.CLF'))).toBe(true)
    expect(isClf(new TextEncoder().encode('{"app":"cl5"}'))).toBe(false)
  })
})

describe('site console → .CLF', () => {
  it('writes the console into the template with a valid checksum, and reads back the same', () => {
    const c = clfToConsole(createInitialConsole(), load('17-stin.CLF'))
    const out = consoleToClf(c, load('01-bos.CLF'))
    expect(sceneChecksumOk(out, currentScene(out))).toBe(true)
    const back = clfToConsole(createInitialConsole(), out)
    for (const id of ['CH1', 'CH3', 'CH7', 'STIN1L', 'MIX1', 'STL']) {
      expect(back.channels[id].fader).toBe(c.channels[id].fader)
      expect(back.channels[id].name).toBe(c.channels[id].name)
      expect(back.channels[id].on).toBe(c.channels[id].on)
      expect(back.channels[id].pan).toBe(c.channels[id].pan)
    }
    expect(back.channels.CH1.eq.bands).toEqual(c.channels.CH1.eq.bands.map((b) => ({ ...b })))
  })

  // the site's fader has fewer steps than the file between -10 and -60 dB, so a level may move by up to 0.1 dB
  const near = (a: number, b: number) => (a === 0 || b === 0 ? expect(a).toBe(b) : expect(Math.abs(clfFaderToDb(a) - clfFaderToDb(b))).toBeLessThanOrEqual(0.1))

  it('a saved CH1/CH3 matches the bytes CL Editor wrote for the same values', () => {
    const cl = load('17-stin.CLF')
    const out = consoleToClf(clfToConsole(createInitialConsole(), cl), load('01-bos.CLF'))
    const a = new ClfScene(cl, currentScene(cl))
    const b = new ClfScene(out, currentScene(out))
    for (const i of [0, 2, 6, 72]) {
      near(b.fader(i), a.fader(i))
      expect(b.pan(i)).toBe(a.pan(i))
      expect(b.on(i)).toBe(a.on(i))
      expect(b.inputName(i)).toBe(a.inputName(i))
      for (let k = 0; k < 4; k++) expect([b.eqGain(i, k), b.eqFreq(i, k), b.eqQ(i, k)]).toEqual([a.eqGain(i, k), a.eqFreq(i, k), a.eqQ(i, k)])
      near(b.send(i, 0), a.send(i, 0))
      near(b.send(i, 1), a.send(i, 1))
    }
  })
})
