// Peak meter ballistics shared by the engine and the devices (source.ts holds the numbers).

import { meterBallistics, METER_FALL_DB_PER_S, OVER_HOLD_MS } from './source'

/** A meter's level from the peaks of one report: ballistics and OVER hold. */
export class MeterPoint {
  private last = 0
  /** Per meter: time until which a clip keeps the meter at OVER. */
  private overUntil: number[] = []

  /** dB the meter falls since the last report. */
  fall(now: number): number {
    const f = (Math.min(now - this.last, 200) / 1000) * METER_FALL_DB_PER_S
    this.last = now
    return f
  }

  /** `over`: a clip holds the meter at OVER (not for levels the meters offset later). */
  level(k: number, peak: number, prev: number, now: number, fall: number, over = true): number {
    const db = peak > 0 ? 20 * Math.log10(peak) : -Infinity
    if (over && db >= 0) this.overUntil[k] = now + OVER_HOLD_MS
    return (this.overUntil[k] ?? 0) > now ? 0 : meterBallistics(prev, db, fall)
  }
}
