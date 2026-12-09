import { describe, expect, it } from 'vitest'
import { clockStatus, masterFrequency, clockFields, consoleNow, createSystemSetup, dateKnobs, formatDate, formatTime, offsetFor, turnAddressByte, turnBrightness, turnClockField, BRIGHTNESS_MAX } from './systemSetup'

describe('DATE/TIME, NETWORK, brightness (RM p224-226)', () => {
  const d = new Date(2012, 5, 1, 13, 5, 9)
  it('formats the date in the three formats', () => {
    expect(formatDate(d, 'MM/DD/YYYY')).toBe('06/01/2012')
    expect(formatDate(d, 'DD/MM/YYYY')).toBe('01/06/2012')
    expect(formatDate(d, 'YYYY/MM/DD')).toBe('2012/06/01')
  })
  it('24-Hour 0-23, 12-Hour 0am-11am and 0pm-11pm', () => {
    expect(formatTime(d, true)).toBe('13:05:09')
    expect(formatTime(d, false)).toBe('1:05:09pm')
    expect(formatTime(new Date(2012, 0, 1, 0, 0, 0), false)).toBe('0:00:00am')
    expect(formatTime(new Date(2012, 0, 1, 12, 0, 0), false)).toBe('0:00:00pm')
  })
  it('the date knobs follow the format', () => {
    expect(dateKnobs('MM/DD/YYYY')).toEqual(['mo', 'd', 'y'])
    expect(dateKnobs('YYYY/MM/DD')).toEqual(['y', 'mo', 'd'])
  })
  it('turning keeps a valid date', () => {
    let f = clockFields(new Date(2024, 0, 31, 0, 0, 0))
    f = turnClockField(f, 'mo', 1) // February: 31 becomes 29 (leap year)
    expect([f.mo, f.d]).toEqual([2, 29])
    expect(turnClockField(f, 'h', -5).h).toBe(0)
    expect(turnClockField(f, 'mi', 100).mi).toBe(59)
  })
  it('OK sets the clock offset', () => {
    const real = new Date(2026, 9, 5, 10, 0, 0).getTime()
    const f = clockFields(new Date(2026, 9, 5, 11, 30, 0))
    const offsetMs = offsetFor(f, real)
    expect(consoleNow({ offsetMs, dateFormat: 'MM/DD/YYYY', time24: true }, real).getHours()).toBe(11)
  })
  it('network defaults (RM p225) and byte range', () => {
    const s = createSystemSetup()
    expect(s.network.ip).toEqual([192, 168, 0, 128])
    expect(s.network.gateway).toEqual([192, 168, 0, 1])
    expect(s.network.mask).toEqual([255, 255, 255, 0])
    expect(turnAddressByte(250, 10)).toBe(255)
    expect(turnAddressByte(3, -10)).toBe(0)
  })
  it('brightness stays in range', () => {
    expect(turnBrightness(BRIGHTNESS_MAX, 3)).toBe(BRIGHTNESS_MAX)
  })
})

describe('WORD CLOCK (RM p219)', () => {
  it('factory DANTE 48k, locked at 48 kHz', () => {
    expect(createSystemSetup().wordClock).toBe('DANTE 48k')
    expect(masterFrequency('DANTE 48k')).toBe('48kHz')
    expect(masterFrequency('INT 44.1k')).toBe('44.1kHz')
  })
  it('nothing on WORD CLOCK IN or the slots: UNLOCK', () => {
    expect(masterFrequency('WORD CLOCK IN')).toBe('UNLOCK')
    expect(clockStatus('SLOT1 1/2', 'DANTE 48k')).toBe('UNKNOWN')
    expect(masterFrequency('SLOT2 3/4')).toBe('UNLOCK')
  })
})

describe('turnBrightnessKnob (RM p225)', () => {
  it('NAME also moves CH COLOR; CH COLOR moves alone', async () => {
    const { turnBrightnessKnob } = await import('./systemSetup')
    const b = { contrastName: 5, name: 7, chColor: 5, screen: 7, panel: 7, lamp: 7 }
    turnBrightnessKnob(b, 'name', -2)
    expect([b.name, b.chColor]).toEqual([5, 3])
    turnBrightnessKnob(b, 'chColor', 1)
    expect([b.name, b.chColor]).toEqual([5, 4])
  })
})
