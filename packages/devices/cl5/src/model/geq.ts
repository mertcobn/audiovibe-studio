// GEQ EDIT (RM p129-131): 31BandGEQ and Flex15GEQ units, FLAT, GEQ ON, RACK LINK, FADER ASSIGN
// on the Centralogic faders and the band [ON] keys. The mixer runs it (audio/rackDsp.ts, rackProc.ts).

import type { ConsoleState } from './console'
import { FADER_TOP_STEP, type FaderStep } from './fader'
import { GEQ_BANDS, rackModule, type EqUnits } from './rack'
import { createPeqUnit } from './peq'
import { deepCopy } from './clone'

/** Band centers on the GEQ EDIT window (RM p129 screenshot). */
export const GEQ_FREQS = ['20', '25', '31.5', '40', '50', '63', '80', '100', '125', '160', '200', '250', '315', '400', '500', '630', '800', '1k', '1.25k', '1.6k', '2k', '2.5k', '3.15k', '4k', '5k', '6.3k', '8k', '10k', '12.5k', '16k', '20k']

/** Gain range ±15 dB (RM p128). */
export const GEQ_GAIN_MAX = 15
/** Gain step. TODO(verify) */
export const GEQ_GAIN_STEP = 0.5
/** A Flex15GEQ adjusts at most 15 bands (RM p128). */
export const FLEX_BANDS = 15

/** FADER ASSIGN groups: eight bands each, from the first band (RM p130). */
export const FADER_GROUPS = [
  { label: '20-100', first: 0 },
  { label: '63-315', first: 5 },
  { label: '200-1k', first: 10 },
  { label: '630-3.15k', first: 15 },
  { label: '2k-10k', first: 20 },
  { label: '4k-20k', first: 23 },
]

/** A GEQ unit: rack kind, rack number and unit (0 = A, 1 = B). */
export interface GeqRef {
  kind: 'geq' | 'fx'
  n: number
  u: 0 | 1
}

export function unitsOf(c: ConsoleState, r: Pick<GeqRef, 'kind' | 'n'>): EqUnits & { module: string } {
  return r.kind === 'geq' ? c.racks.geq[r.n - 1] : c.racks.fx[r.n - 1]
}

export function isGeqModule(m: string): boolean {
  return m === '31BandGEQ' || m === 'Flex15GEQ'
}

export function bandsOf(c: ConsoleState, r: GeqRef): number[] {
  return unitsOf(c, r).bands[r.u]
}

/** Display name: "GEQ 1", "GEQ 1A" for a Flex15GEQ, "FX 3" in an effect rack. */
export function geqName(c: ConsoleState, r: GeqRef): string {
  const flex = unitsOf(c, r).module !== '31BandGEQ'
  return `${r.kind === 'geq' ? 'GEQ' : 'FX'} ${r.n}${flex ? (r.u === 0 ? 'A' : 'B') : ''}`
}

/** Bands still free on a Flex15GEQ (AVAILABLE BANDS, RM p131). */
export function availableBands(bands: number[]): number {
  return FLEX_BANDS - bands.filter((g) => g !== 0).length
}

/** The unit linked to this one (RM p129 4), or null. */
export function linkPartner(c: ConsoleState, r: GeqRef): GeqRef | null {
  const units = unitsOf(c, r)
  if (units.module === '31BandGEQ') {
    const odd = r.n % 2 === 1 ? r.n : r.n - 1
    const other = odd === r.n ? r.n + 1 : odd
    const count = r.kind === 'geq' ? c.racks.geq.length : c.racks.fx.length
    if (other > count) return null
    if (!unitsOf(c, { kind: r.kind, n: odd }).link || rackModule(c, r.kind, other) !== '31BandGEQ' || rackModule(c, r.kind, odd) !== '31BandGEQ') return null
    return { kind: r.kind, n: other, u: 0 }
  }
  return units.link ? { kind: r.kind, n: r.n, u: r.u === 0 ? 1 : 0 } : null
}

/**
 * The pair the RACK LINK button offers, x then y (RM p129): the odd/even 31BandGEQ racks, or A and
 * B of a Flex15GEQ. Null when linking is not possible (the button is then hidden).
 */
export function linkPair(c: ConsoleState, r: GeqRef): [GeqRef, GeqRef] | null {
  const m = unitsOf(c, r).module
  if (m === '31BandGEQ') {
    const odd = r.n % 2 === 1 ? r.n : r.n - 1
    const count = r.kind === 'geq' ? c.racks.geq.length : c.racks.fx.length
    if (odd + 1 > count || rackModule(c, r.kind, odd) !== '31BandGEQ' || rackModule(c, r.kind, odd + 1) !== '31BandGEQ') return null
    return [
      { kind: r.kind, n: odd, u: 0 },
      { kind: r.kind, n: odd + 1, u: 0 },
    ]
  }
  return [
    { kind: r.kind, n: r.n, u: 0 },
    { kind: r.kind, n: r.n, u: 1 },
  ]
}

export function isLinked(c: ConsoleState, r: GeqRef): boolean {
  return linkPartner(c, r) !== null
}

/** RACK LINK window: copy x → y, y → x, or reset both, then link (RM p129, PEQ RM p133 9). */
export function linkGeq(c: ConsoleState, r: GeqRef, how: 'xy' | 'yx' | 'reset'): void {
  const pair = linkPair(c, r)
  if (!pair) return
  const [x, y] = pair
  if (how === 'reset') {
    for (const t of pair) {
      unitsOf(c, t).bands[t.u] = Array(GEQ_BANDS).fill(0)
      unitsOf(c, t).peq[t.u] = createPeqUnit()
    }
  } else {
    const [from, to] = how === 'xy' ? [x, y] : [y, x]
    unitsOf(c, to).bands[to.u] = [...bandsOf(c, from)]
    unitsOf(c, to).peq[to.u] = deepCopy(unitsOf(c, from).peq[from.u])
    unitsOf(c, to).on[to.u] = unitsOf(c, from).on[from.u]
  }
  unitsOf(c, x).link = true
}

/** Pressing LINK while linked cancels the link. TODO(verify) */
export function unlinkGeq(c: ConsoleState, r: GeqRef): void {
  const pair = linkPair(c, r)
  if (pair) unitsOf(c, pair[0]).link = false
}

/** Apply an edit to a unit and to the unit linked to it. */
function editLinked(c: ConsoleState, r: GeqRef, fn: (bands: number[], units: EqUnits, u: 0 | 1) => void): void {
  const targets = [r, linkPartner(c, r)].filter((t): t is GeqRef => t !== null)
  for (const t of targets) fn(unitsOf(c, t).bands[t.u], unitsOf(c, t), t.u)
}

export function roundGain(db: number): number {
  const v = Math.round(db / GEQ_GAIN_STEP) * GEQ_GAIN_STEP
  return Math.max(-GEQ_GAIN_MAX, Math.min(GEQ_GAIN_MAX, v)) || 0
}

/**
 * Set a band. On a Flex15GEQ a 16th band cannot leave flat until another band is reset (RM p128);
 * returns false when refused.
 */
export function setBand(c: ConsoleState, r: GeqRef, band: number, db: number): boolean {
  const g = roundGain(db)
  const flex = unitsOf(c, r).module === 'Flex15GEQ'
  const targets = [r, linkPartner(c, r)].filter((t): t is GeqRef => t !== null)
  if (flex && g !== 0 && targets.some((t) => bandsOf(c, t)[band] === 0 && availableBands(bandsOf(c, t)) <= 0)) return false
  editLinked(c, r, (bands) => void (bands[band] = g))
  return true
}

/** FLAT button: every band of the unit to 0 dB (RM p129 5). */
export function flatGeq(c: ConsoleState, r: GeqRef): void {
  editLinked(c, r, (bands) => bands.fill(0))
}

/** GEQ ON/OFF button (RM p129 6). */
export function toggleGeqOn(c: ConsoleState, r: GeqRef): void {
  const now = unitsOf(c, r).on[r.u]
  editLinked(c, r, (_b, units, u) => void (units.on[u] = !now))
}

// ---------------------------------------------------------------------------
// Centralogic faders and [ON] keys (RM p130-131)
// ---------------------------------------------------------------------------

/** The band a Centralogic fader controls under a FADER ASSIGN group. */
export function assignedBand(group: number, fader: number): number {
  return FADER_GROUPS[group].first + fader
}

/** Fader position for a gain: the center is flat. */
export function gainToStep(db: number): FaderStep {
  return Math.round(((db + GEQ_GAIN_MAX) / (2 * GEQ_GAIN_MAX)) * FADER_TOP_STEP)
}

export function stepToGain(step: FaderStep): number {
  return roundGain((step / FADER_TOP_STEP) * 2 * GEQ_GAIN_MAX - GEQ_GAIN_MAX)
}

/** Restore memory of the band [ON] keys (CL V2.0, RM p130 NOTE). */
export interface BandOnMemory {
  unit: string
  band: number
  db: number
}

/**
 * Band [ON] key. A lit key (band not flat) returns the band to flat and remembers the gain;
 * pressing it again restores the gain. Pressing another band's key cancels the memory (RM p130).
 * Returns the new memory.
 */
export function pressBandOn(c: ConsoleState, r: GeqRef, band: number, memory: BandOnMemory | null): BandOnMemory | null {
  const unit = geqName(c, r)
  const g = bandsOf(c, r)[band]
  if (g !== 0) {
    setBand(c, r, band, 0)
    return { unit, band, db: g }
  }
  if (memory && memory.unit === unit && memory.band === band) {
    setBand(c, r, band, memory.db)
    return null
  }
  return null
}

export type GeqSettings = number[]

/** COPY (OM p26): the bands of the unit. */
export function geqSettings(c: ConsoleState, r: GeqRef): GeqSettings {
  return [...bandsOf(c, r)]
}

/** Only 31BandGEQ settings with fifteen bands or less go to a Flex15GEQ (RM p131 NOTE). */
export function canPasteGeq(c: ConsoleState, r: GeqRef, s: GeqSettings): boolean {
  return unitsOf(c, r).module !== 'Flex15GEQ' || availableBands(s) >= 0
}

export function applyGeq(c: ConsoleState, r: GeqRef, s: GeqSettings): void {
  if (!canPasteGeq(c, r, s)) return
  editLinked(c, r, (bands) => s.forEach((g, i) => (bands[i] = g)))
}
