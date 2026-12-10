// The X32 fader law: position 0…1 ↔ dB (the console's remote protocol law, TODO(verify) on a console):
// +10 dB at the top, 0 dB at 3/4, −10 at 1/2, −30 at 1/4, −60 at 1/16, −∞ at the bottom.

import { OFF_DB } from './state'

export function faderDb(pos: number): number {
  const f = Math.max(0, Math.min(1, pos))
  const db = f >= 0.5 ? f * 40 - 30 : f >= 0.25 ? f * 80 - 50 : f >= 0.0625 ? f * 160 - 70 : f * 480 - 90
  return db <= OFF_DB + 1e-9 ? OFF_DB : db
}

export function faderPos(db: number): number {
  if (db <= OFF_DB) return 0
  const d = Math.min(10, db)
  if (d >= -10) return (d + 30) / 40
  if (d >= -30) return (d + 50) / 80
  if (d >= -60) return (d + 70) / 160
  return (d + 90) / 480
}

/** "−∞", "−10.5", "+3.0". */
export function formatDb(db: number): string {
  if (db <= OFF_DB) return '-∞'
  return `${db > 0 ? '+' : ''}${db.toFixed(1)}`
}
