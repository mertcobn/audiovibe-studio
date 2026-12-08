// Fader and level helpers.
// Faders: 1024 steps, -∞, -138 dB to +10 dB (RM p299, OM p56).
// Pan/balance: L63 to R63 (RM p299).

export const FADER_STEPS = 1024 // RM p299
export const LEVEL_MAX_DB = 10 // RM p299
export const LEVEL_MIN_DB = -138 // RM p299
export const PAN_LIMIT = 63 // RM p299

/**
 * Fader scale marks printed next to every fader on the top panel (OM p10).
 * `pos` is the travel position from 0 (bottom, -∞) to 1 (top, +10 dB).
 * TODO(verify): the positions are measured from the panel illustration on
 * OM p10. The real fader law of the CL5 is not published in the manuals.
 */
export const FADER_SCALE: ReadonlyArray<{ db: number; pos: number }> = [
  { db: 10, pos: 1.0 },
  { db: 5, pos: 0.88 },
  { db: 0, pos: 0.76 },
  { db: -5, pos: 0.64 },
  { db: -10, pos: 0.52 },
  { db: -20, pos: 0.4 },
  { db: -30, pos: 0.28 },
  { db: -40, pos: 0.16 },
  { db: -50, pos: 0.108 },
  { db: -60, pos: 0.052 },
  { db: LEVEL_MIN_DB, pos: 1 / FADER_STEPS },
]

/** Fader step 0 … 1023. Step 0 is -∞. */
export type FaderStep = number

export const FADER_TOP_STEP = FADER_STEPS - 1

export function stepToDb(step: FaderStep): number {
  const pos = clamp(step, 0, FADER_TOP_STEP) / FADER_TOP_STEP
  if (pos <= 0) return -Infinity
  // The step nearest to a scale mark reads exactly the mark (0 dB shows "0.00", not "-0.02").
  for (const m of FADER_SCALE) if (Math.round(m.pos * FADER_TOP_STEP) === step && m.db > LEVEL_MIN_DB) return m.db
  for (let i = 0; i < FADER_SCALE.length - 1; i++) {
    const hi = FADER_SCALE[i]
    const lo = FADER_SCALE[i + 1]
    if (pos >= lo.pos) {
      const t = (pos - lo.pos) / (hi.pos - lo.pos)
      return lo.db + t * (hi.db - lo.db)
    }
  }
  return LEVEL_MIN_DB
}

export function dbToStep(db: number): FaderStep {
  if (db === -Infinity || db < LEVEL_MIN_DB) return 0
  if (db >= LEVEL_MAX_DB) return FADER_TOP_STEP
  for (let i = 0; i < FADER_SCALE.length - 1; i++) {
    const hi = FADER_SCALE[i]
    const lo = FADER_SCALE[i + 1]
    if (db >= lo.db) {
      const t = (db - lo.db) / (hi.db - lo.db)
      const pos = lo.pos + t * (hi.pos - lo.pos)
      return Math.max(1, Math.round(pos * FADER_TOP_STEP))
    }
  }
  return 1
}

/** Step that sits exactly on the 0 dB mark. */
export const UNITY_STEP = dbToStep(0)

export function formatDb(db: number): string {
  if (db === -Infinity) return '-∞'
  const r = Math.round(db * 100) / 100
  const s = Math.abs(r) < 10 ? r.toFixed(2) : r.toFixed(1)
  return r > 0 ? `+${s}` : s
}

export function formatStep(step: FaderStep): string {
  return formatDb(stepToDb(step))
}

/** Pan display: "C", "L12", "R63". */
export function formatPan(pan: number): string {
  if (pan === 0) return 'C'
  return pan < 0 ? `L${-pan}` : `R${pan}`
}

export function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v))
}
