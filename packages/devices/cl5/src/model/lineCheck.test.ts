import { describe, expect, it } from 'vitest'
import { produce } from 'immer'
import { createInitialConsole } from './console'
import { applyLineCheck, LINE_CHECK } from './lineCheck'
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
