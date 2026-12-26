import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { setGc } from './gainComp'
import { createInitialConsole } from './console'
import { applyLineCheck, applyPlainStart, clearLineCheck, fillLineCheck, LINE_CHECK } from './lineCheck'
import { headAmpOf, HA_GAIN_MAX, HA_GAIN_MIN } from './headamp'
import { CHANNEL_ICONS, CHANNEL_NAME_MAX } from './icons'
import { UNITY_STEP } from './fader'

describe('startup line check', () => {
  const c = produce(createInitialConsole(), applyLineCheck)

  it('names CH1-26 after the source tracks and leaves the rest factory', () => {
    expect(LINE_CHECK).toHaveLength(26)
    expect(c.channels.CH1.name).toBe('Kick In')
    expect(c.channels.CH26.name).toBe('Vox Harm')
    expect(c.channels.CH27.name).toBe('ch27')
    for (const l of LINE_CHECK) expect(l.name.length).toBeLessThanOrEqual(CHANNEL_NAME_MAX)
  })

  it('sets the Rio head amps feeding CH1-26 and keeps the others at the factory gain', () => {
    expect(headAmpOf(c, 'CH1')?.gain).toBe(13)
    expect(headAmpOf(c, 'CH25')?.gain).toBe(28)
    expect(headAmpOf(c, 'CH27')?.gain).toBe(-6)
    for (const l of LINE_CHECK) {
      expect(l.gain).toBeGreaterThanOrEqual(HA_GAIN_MIN)
      expect(l.gain).toBeLessThanOrEqual(HA_GAIN_MAX)
    }
  })

  it('pushes CH1-26 faders to 0 dB and leaves the others at -∞', () => {
    expect(c.channels.CH1.fader).toBe(UNITY_STEP)
    expect(c.channels.CH26.fader).toBe(UNITY_STEP)
    expect(c.channels.CH27.fader).toBe(0)
  })

  it('pushes the STEREO master to 0 dB and leaves MONO and the MIX buses at -∞', () => {
    expect(c.channels.STL.fader).toBe(UNITY_STEP)
    expect(c.channels.STR.fader).toBe(UNITY_STEP)
    expect(c.channels.MONO.fader).toBe(0)
    expect(c.channels.MIX1.fader).toBe(0)
  })

  it('gives CH1-26 the icon of their source (RM p28 icons) and leaves the rest factory', () => {
    expect(c.channels.CH1.icon).toBe('Kick')
    expect(c.channels.CH3.icon).toBe('Snare')
    expect(c.channels.CH16.icon).toBe('BassAmp')
    expect(c.channels.CH25.icon).toBe('Dynamic')
    expect(c.channels.CH27.icon).toBe(createInitialConsole().channels.CH27.icon)
    for (const l of LINE_CHECK) expect(CHANNEL_ICONS).toContain(l.icon)
  })

  it('does not change Scene 000 itself', () => {
    expect(createInitialConsole().channels.CH1.name).toBe('ch 1')
    expect(createInitialConsole().channels.CH1.icon).toBe('Dynamic')
  })
})

describe('plain start: the user\'s own sounds (audiovibe studio, Mert 10 Aralık 2026)', () => {
  const factory = createInitialConsole()
  const c = produce(createInitialConsole(), applyPlainStart)

  it('keeps factory names, icons and head amps, with every mono input channel and STEREO at 0 dB', () => {
    expect(c.channels.CH1.name).toBe(factory.channels.CH1.name)
    expect(c.channels.CH1.icon).toBe(factory.channels.CH1.icon)
    expect(headAmpOf(c, 'CH1')?.gain).toBe(-6)
    expect(c.channels.CH1.fader).toBe(UNITY_STEP)
    expect(c.channels.CH72.fader).toBe(UNITY_STEP)
    expect(c.channels.STL.fader).toBe(UNITY_STEP)
    expect(c.channels.MIX1.fader).toBe(factory.channels.MIX1.fader)
  })

  it('a console opened with the site\'s line check takes back the factory name and icon where they are still the line check\'s', () => {
    const lc = produce(createInitialConsole(), (d) => {
      applyLineCheck(d)
      d.channels.CH2.name = 'My Kick'
    })
    const plain = produce(lc, clearLineCheck)
    expect(plain.channels.CH1.name).toBe(factory.channels.CH1.name)
    expect(plain.channels.CH1.icon).toBe(factory.channels.CH1.icon)
    expect(plain.channels.CH2.name).toBe('My Kick')
    expect(plain.channels.CH1.fader).toBe(UNITY_STEP)
  })

  it('and back: factory-named CH1-26 take the line check names and icons', () => {
    const back = produce(produce(createInitialConsole(), applyPlainStart), fillLineCheck)
    expect(back.channels.CH1.name).toBe('Kick In')
    expect(back.channels.CH1.icon).toBe('Kick')
    expect(back.channels.CH27.name).toBe(factory.channels.CH27.name)
  })

  it('the microphone gains go back to the factory on every Rio (a DAW at line level would be far too hot); a gain the user set stays', () => {
    const lc = produce(createInitialConsole(), (d) => {
      applyLineCheck(d)
      d.dante.ha[1][1].gain = 12
      d.dante.ha[2] = d.dante.ha[1].map((h) => ({ ...h }))
    })
    const plain = produce(lc, clearLineCheck)
    for (const unit of [1, 2]) {
      expect(plain.dante.ha[unit][0].gain).toBe(-6)
      expect(plain.dante.ha[unit][24].gain).toBe(-6)
      expect(plain.dante.ha[unit][1].gain).toBe(12)
    }
  })

  it('GAIN COMPENSATION kept at the microphone gain goes back too', () => {
    const lc = produce(createInitialConsole(), (d) => {
      applyLineCheck(d)
      setGc(d, 'CH1', true)
    })
    expect(produce(lc, clearLineCheck).channels.CH1.gcGain).toBe(-6)
  })

  it('and back: factory head amps take the line check gains, a gain the user set stays', () => {
    const plain = produce(createInitialConsole(), (d) => {
      applyPlainStart(d)
      d.dante.ha[1][1].gain = 12
    })
    const back = produce(plain, fillLineCheck)
    expect(back.dante.ha[1][0].gain).toBe(13)
    expect(back.dante.ha[1][1].gain).toBe(12)
  })
})
