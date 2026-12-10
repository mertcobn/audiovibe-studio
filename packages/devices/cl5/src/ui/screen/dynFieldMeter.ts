// The meter of the DYNAMICS fields of SELECTED CHANNEL VIEW and OVERVIEW (RM p13, p64): the level
// after the dynamics (green) and, while the processor is on, its gain reduction (orange: what was
// taken away, drawn above the level), on the -72 … 0 dB scale of the threshold line.

const FLOOR = -72

const pos = (db: number) => (db === -Infinity ? 0 : Math.min(1, Math.max(0, (db - FLOOR) / -FLOOR)))

/** Bar ends as fractions of the meter width; gr null when there is nothing to show. */
export function dynMeterBars(levelDb: number, grDb: number, on: boolean): { level: number; gr: [number, number] | null } {
  const level = pos(levelDb)
  if (!on || !(grDb < 0) || levelDb === -Infinity) return { level, gr: null }
  return { level, gr: [level, pos(levelDb - grDb)] }
}

/** Threshold line position (the same scale). */
export const dynThresholdPos = (threshold: number): number => pos(threshold)
