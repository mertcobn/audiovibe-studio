// 4-band EQ, attenuator and HPF of a channel (RM p58-60, p299), plus the EQ tool buttons
// (DEFAULT, COPY, PASTE, COMPARE, OM p22, p26-27). Processors do not change the sound
// (plan §4.2): these are settings only.

import { deepCopy } from './clone'
import { createChannel, type ChannelState, type EqBand } from './console'
import { clamp } from './fader'
import { isInput } from './ids'

// Ranges from RM p299.
export const EQ_GAIN_LIMIT = 18
export const EQ_Q_MIN = 0.1
export const EQ_Q_MAX = 10
export const EQ_FREQ_MIN = 20
export const EQ_FREQ_MAX = 20000
export const HPF_FREQ_MIN = 20
export const HPF_FREQ_MAX = 600
export const ATT_MIN = -96
export const ATT_MAX = 0

/** Band indexes of ChannelState.eq.bands. */
export const HIGH = 0
export const LOW = 3
export const EQ_BAND_NAMES = ['HIGH', 'HIGH MID', 'LOW MID', 'LOW']

/** TYPE I: earlier Yamaha algorithm; TYPE II: less interference between bands (RM p59). */
export type EqType = 'I' | 'II'
/** HPF slope of input channels, dB/oct (RM p59, p299). */
export type HpfSlope = -12 | -6

/**
 * Move a frequency or Q by 1/12 octave steps (1/48 fine) on a log grid starting at `min`, so
 * steps do not drift. TODO(verify): the console's step table
 */
export function logStep(v: number, detents: number, fine: boolean, min: number, max: number): number {
  const perOct = fine ? 48 : 12
  const n = Math.round(Math.log2(v / min) * perOct) + detents
  return Number(clamp(min * Math.pow(2, n / perOct), min, max).toPrecision(3))
}

/**
 * Frequency steps of the EQ bands and the HPF: 1/12 octave on the preferred numbers (ISO R40:
 * 1.00, 1.06, 1.12 … 9.50). All 70 different frequencies of the 40 EQ presets are among them
 * (RM p255-256), the factory 80.0 Hz HPF too (OM p20). The knob turns one step per detent.
 */
const R40 = [1, 1.06, 1.12, 1.18, 1.25, 1.32, 1.4, 1.5, 1.6, 1.7, 1.8, 1.9, 2, 2.12, 2.24, 2.36, 2.5, 2.65, 2.8, 3, 3.15, 3.35, 3.55, 3.75, 4, 4.25, 4.5, 4.75, 5, 5.3, 5.6, 6, 6.3, 6.7, 7.1, 7.5, 8, 8.5, 9, 9.5]
export const EQ_FREQ_STEPS: readonly number[] = [10, 100, 1000, 10000]
  .flatMap((d) => R40.map((m) => Math.round(m * d * 100) / 100))
  .filter((f) => f >= EQ_FREQ_MIN && f <= EQ_FREQ_MAX)
export const HPF_FREQ_STEPS: readonly number[] = EQ_FREQ_STEPS.filter((f) => f <= HPF_FREQ_MAX)

/**
 * Q steps, 0.10 to 10.0 in about 1/6 octave. The 33 Q values of the EQ presets (RM p255-256) are all
 * here; the others (0.22, 0.25, 0.32, 0.35, 0.80, 1.1, 2.5, 3.2) are TODO(verify).
 */
export const EQ_Q_STEPS: readonly number[] = [
  0.1, 0.11, 0.125, 0.14, 0.16, 0.18, 0.2, 0.22, 0.25, 0.28, 0.32, 0.35, 0.4, 0.45, 0.5, 0.56, 0.63, 0.7, 0.8, 0.9, 1, 1.1, 1.25, 1.4, 1.6, 1.8, 2, 2.2,
  2.5, 2.8, 3.2, 3.5, 4, 4.5, 5, 5.6, 6.3, 7, 8, 9, 10,
]

/** Move `detents` steps along a table, from the step nearest to `v` (a file may hold a value between steps). */
export function tableStep(v: number, detents: number, table: readonly number[]): number {
  let i = 0
  for (let k = 1; k < table.length; k++) if (Math.abs(Math.log(table[k] / v)) < Math.abs(Math.log(table[i] / v))) i = k
  return table[clamp(i + detents, 0, table.length - 1)]
}

/** EQ gain and attenuator: 0.5 dB per detent, 0.1 dB fine. TODO(verify): step size */
export function dbStep(v: number, detents: number, fine: boolean, min: number, max: number): number {
  return clamp(Math.round((v + detents * (fine ? 0.1 : 0.5)) * 10) / 10, min, max)
}

/**
 * Filter buttons of the HPF/EQ 1ch window (RM p58-59): LOW SHELVING and, on output channels,
 * HPF for the LOW band; HIGH SHELVING and LPF for the HIGH band. The buttons of a band
 * exclude each other; turning the lit one off returns the band to PEAKING.
 */
export type BandFilter = 'lshelf' | 'hpf' | 'hshelf' | 'lpf'

export function bandFilterAvailable(id: string, f: BandFilter): boolean {
  return f !== 'hpf' || !isInput(id) // HPF button: output channels only (RM p58)
}

export function toggleBandFilter(ch: ChannelState, f: BandFilter): void {
  const band = ch.eq.bands[f === 'lshelf' || f === 'hpf' ? LOW : HIGH]
  band.type = band.type === f ? 'peak' : f
  // a filter that is just selected works (preset 02 "Bass Drum 2" reads LPF "ON", RM p255). TODO(verify)
  if (band.type === 'lpf' || band.type === 'hpf') band.filterOff = false
}

/** True for an LPF/HPF band: its GAIN knob is the filter's on/off switch (RM p9 NOTE). */
export function isPassFilter(b: EqBand): boolean {
  return b.type === 'lpf' || b.type === 'hpf'
}

/** The GAIN knob of a band (RM p9): cut/boost, or on an LPF/HPF band on (clockwise) / off (counter-clockwise). TODO(verify) the direction */
export function turnBandGain(b: EqBand, detents: number, fine: boolean): void {
  if (isPassFilter(b)) b.filterOff = detents < 0
  else b.gain = dbStep(b.gain, detents, fine, -EQ_GAIN_LIMIT, EQ_GAIN_LIMIT)
}

/** What a band's GAIN knob shows: dB, or ON/OFF for an LPF/HPF band (RM p255 "ON"). */
export function bandGainText(b: EqBand): string {
  return isPassFilter(b) ? (b.filterOff ? 'OFF' : 'ON') : b.gain.toFixed(1)
}

/**
 * The Q knob of a band. Turned while pressed (fine) past the end of its range it sets the filter
 * type (RM p9 NOTE): HIGH fully counter-clockwise → LPF, fully clockwise → H.SHELF; LOW fully
 * clockwise → L.SHELF, on an output channel fully counter-clockwise → HPF. Turned back (pressed)
 * the band is PEAKING again at that end of the range. TODO(verify): the way back. While a filter
 * type is set the Q knob is hidden (RM p9) and turning it alone does nothing.
 */
export function turnBandQ(ch: ChannelState, band: number, detents: number, fine: boolean, input: boolean): void {
  const b = ch.eq.bands[band]
  const ends: { ccw?: EqBand['type']; cw?: EqBand['type'] } = band === HIGH ? { ccw: 'lpf', cw: 'hshelf' } : band === LOW ? { cw: 'lshelf', ccw: input ? undefined : 'hpf' } : {}
  if (b.type !== 'peak') {
    if (!fine) return
    if (b.type === ends.ccw && detents > 0) Object.assign(b, { type: 'peak', q: EQ_Q_MIN })
    else if (b.type === ends.cw && detents < 0) Object.assign(b, { type: 'peak', q: EQ_Q_MAX })
    return
  }
  const end = detents < 0 ? ends.ccw : ends.cw
  if (fine && end && b.q === (detents < 0 ? EQ_Q_MIN : EQ_Q_MAX)) {
    b.type = end
    if (isPassFilter(b)) b.filterOff = false
    return
  }
  b.q = tableStep(b.q, detents, EQ_Q_STEPS)
}

/** EQ FLAT: every band gain to 0 dB (RM p59). */
export function flatEq(ch: ChannelState): void {
  for (const b of ch.eq.bands) b.gain = 0
}

/** True if the band shows a Q knob: not for shelving, LPF or HPF (RM p59 NOTE). */
export function hasQ(b: EqBand): boolean {
  return b.type === 'peak'
}

/** What the EQ tool buttons copy, paste and reset: "all EQ/filter parameters" (RM p59). */
export interface EqSettings {
  input: boolean
  eq: ChannelState['eq']
  hpf: ChannelState['hpf']
}

export function eqSettings(ch: ChannelState, id: string): EqSettings {
  return deepCopy({ input: isInput(id), eq: ch.eq, hpf: ch.hpf })
}

/** Copy/paste works between input channel EQs or between output channel EQs (OM p26). */
export function canPasteEq(buf: EqSettings | null, id: string): buf is EqSettings {
  return buf !== null && buf.input === isInput(id)
}

export function applyEq(ch: ChannelState, buf: EqSettings): void {
  ch.eq = deepCopy(buf.eq)
  if (buf.input) ch.hpf = deepCopy(buf.hpf)
}

/** DEFAULT: EQ and filters back to their initial values (RM p59, OM p26). */
export function defaultEq(ch: ChannelState, id: string): void {
  const d = createChannel(id)
  ch.eq = d.eq
  ch.hpf = d.hpf
}
