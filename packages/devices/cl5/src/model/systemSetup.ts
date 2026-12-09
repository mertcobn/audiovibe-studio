// SETUP screen settings outside the scene (RM p186-188, p224-226): the internal clock and its
// display format (DATE/TIME), the network address (NETWORK) and the brightness banks.
// The site has no clock chip or network port: the clock is the computer's plus an offset, the
// network address is only kept (decision 22).

import { createCascade, type CascadeSetup } from './cascade'
import { createMidiSetup, type MidiSetup } from './midi'
import { createGpi, type GpiSetup } from './gpi'
import { createDanteSetup, type DanteSetupState } from './danteSetup'
import { createRecorder, type RecorderState } from './recorder'

export type DateFormat = 'MM/DD/YYYY' | 'DD/MM/YYYY' | 'YYYY/MM/DD' // RM p225 3
export const DATE_FORMATS: DateFormat[] = ['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY/MM/DD']

export interface ClockSetup {
  /** Internal clock minus the computer's clock, in ms. */
  offsetMs: number
  dateFormat: DateFormat
  time24: boolean
}

export interface NetworkSetup {
  ip: number[]
  gateway: number[]
  mask: number[]
}

/** CONTRAST NAME and the five BRIGHTNESS knobs of one bank (RM p224 2-7). */
export interface Brightness {
  contrastName: number
  name: number
  chColor: number
  screen: number
  panel: number
  lamp: number
}
export const BRIGHTNESS_KEYS: (keyof Brightness)[] = ['contrastName', 'name', 'chColor', 'screen', 'panel', 'lamp']
/** TODO(verify): the range and factory value of the brightness knobs */
export const BRIGHTNESS_MIN = 1
export const BRIGHTNESS_MAX = 10

/** MASTER CLOCK SELECT sources (RM p219 2): "INT 48k" … "SLOT1 1/2" … */
export const SLOT_PAIRS = ['1/2', '3/4', '5/6', '7/8', '9/10', '11/12', '13/14', '15/16']

export type ClockStatus = 'LOCKED' | 'NOT SYNCED' | 'SRC ON' | 'UNLOCKED' | 'UNKNOWN'

/**
 * Clock status of each source on the site: the internal clocks run, the Rio sends a 48 kHz Dante
 * clock, nothing is connected to WORD CLOCK IN or the empty slots. Taken from the RM p219
 * screenshot (DANTE 48k selected). TODO(verify) the colours with another source selected
 */
export function clockStatus(source: string, selected: string): ClockStatus {
  if (source.startsWith('SLOT')) return 'UNKNOWN'
  if (source === 'WORD CLOCK IN' || source === 'DANTE 44.1k') return 'UNLOCKED'
  if (source === selected) return 'LOCKED'
  return 'NOT SYNCED'
}

/** Master clock frequency display: "UNLOCK" when not synchronised (RM p219 1). */
export function masterFrequency(selected: string): string {
  const st = clockStatus(selected, selected)
  if (st !== 'LOCKED') return 'UNLOCK'
  return selected.endsWith('44.1k') ? '44.1kHz' : '48kHz'
}

export interface SystemSetup {
  /** WORD CLOCK/SLOT SETUP: the master clock source. */
  wordClock: string
  cascade: CascadeSetup
  midi: MidiSetup
  gpi: GpiSetup
  danteSetup: DanteSetupState
  recorder: RecorderState
  clock: ClockSetup
  network: NetworkSetup
  brightness: [Brightness, Brightness]
}

/** Factory settings. The network defaults are the RM p225 recommendation (and screenshot). TODO(verify) the formats */
export function createSystemSetup(): SystemSetup {
  const b = (): Brightness => ({ contrastName: 5, name: 7, chColor: 7, screen: 7, panel: 7, lamp: 7 })
  return {
    wordClock: 'DANTE 48k', // factory setting since V2.03 (RM p219 NOTE)
    cascade: createCascade(),
    midi: createMidiSetup(),
    gpi: createGpi(),
    danteSetup: createDanteSetup(),
    recorder: createRecorder(),
    clock: { offsetMs: 0, dateFormat: 'MM/DD/YYYY', time24: true },
    network: { ip: [192, 168, 0, 128], gateway: [192, 168, 0, 1], mask: [255, 255, 255, 0] },
    brightness: [b(), b()],
  }
}

export function consoleNow(clock: ClockSetup, real = Date.now()): Date {
  return new Date(real + clock.offsetMs)
}

const p2 = (n: number) => String(n).padStart(2, '0')

export function formatDate(d: Date, f: DateFormat): string {
  const [y, m, day] = [String(d.getFullYear()), p2(d.getMonth() + 1), p2(d.getDate())]
  return f === 'MM/DD/YYYY' ? `${m}/${day}/${y}` : f === 'DD/MM/YYYY' ? `${day}/${m}/${y}` : `${y}/${m}/${day}`
}

/** 24-Hour: 0-23; 12-Hour: 0am-11am and 0pm-11pm (RM p225 3). */
export function formatTime(d: Date, time24: boolean): string {
  const h = d.getHours()
  const ms = `${p2(d.getMinutes())}:${p2(d.getSeconds())}`
  return time24 ? `${h}:${ms}` : `${h % 12}:${ms}${h < 12 ? 'am' : 'pm'}`
}

/** DATE/TIME fields being edited: year, month, day, hour, minute, second. */
export interface ClockFields {
  y: number
  mo: number
  d: number
  h: number
  mi: number
  s: number
}

export function clockFields(d: Date): ClockFields {
  return { y: d.getFullYear(), mo: d.getMonth() + 1, d: d.getDate(), h: d.getHours(), mi: d.getMinutes(), s: d.getSeconds() }
}

/** Knob order of the DATE field follows the format (RM p225 screenshot: 06 / 01 / 2012 in MM/DD/YYYY). */
export function dateKnobs(f: DateFormat): (keyof ClockFields)[] {
  return f === 'MM/DD/YYYY' ? ['mo', 'd', 'y'] : f === 'DD/MM/YYYY' ? ['d', 'mo', 'y'] : ['y', 'mo', 'd']
}

const daysIn = (y: number, mo: number) => new Date(y, mo, 0).getDate()

/** Turn one field. TODO(verify): the year range and whether fields wrap around */
export function turnClockField(f: ClockFields, k: keyof ClockFields, detents: number): ClockFields {
  const lim: Record<keyof ClockFields, [number, number]> = { y: [2000, 2099], mo: [1, 12], d: [1, daysIn(f.y, f.mo)], h: [0, 23], mi: [0, 59], s: [0, 59] }
  const [lo, hi] = lim[k]
  const next = { ...f, [k]: Math.max(lo, Math.min(hi, f[k] + detents)) }
  next.d = Math.min(next.d, daysIn(next.y, next.mo))
  return next
}

/** OK of the DATE/TIME window: the new clock offset. */
export function offsetFor(f: ClockFields, real = Date.now()): number {
  return new Date(f.y, f.mo - 1, f.d, f.h, f.mi, f.s).getTime() - real
}

export function turnAddressByte(v: number, detents: number): number {
  return Math.max(0, Math.min(255, v + detents))
}

export function turnBrightness(v: number, detents: number): number {
  return Math.max(BRIGHTNESS_MIN, Math.min(BRIGHTNESS_MAX, v + detents))
}

/**
 * Turn one BRIGHTNESS knob. The NAME knob also changes the CH COLOR brightness; the CH COLOR knob then
 * adjusts the channel colours alone (RM p225 3-4).
 */
export function turnBrightnessKnob(b: Brightness, key: keyof Brightness, detents: number): void {
  const before = b[key]
  b[key] = turnBrightness(before, detents)
  if (key === 'name') b.chColor = turnBrightness(b.chColor, b.name - before)
}
