// "DAW" ses kaynağı (spec 2026-12-13-daw-eklentisi §6.1): audiovibe Send eklentisinin kanalları. Jakları
// DAW 1…N (kimlik D1…); N projeye göre (workspace.ts `dawChannelCount`). Kanal adları canlı gelir,
// projeye yazılmaz.
import type { JackSpec } from './catalog'

/** "DAW" kaynağının kablo uçlarındaki kimliği: 'daw:D5'. */
export const DAW_DEVICE_ID = 'daw'
/** Eklentinin kanal sayısı (iki CL5'in 72 girişi). */
export const MAX_DAW_CHANNELS = 144
/** Mikser yokken gösterilen kanal sayısı. */
export const DEFAULT_DAW_CHANNELS = 32

export function dawJacks(n: number): JackSpec[] {
  return Array.from({ length: n }, (_, i) => ({ id: `D${i + 1}`, label: `DAW ${i + 1}`, direction: 'out' as const, kind: 'line' as const, enabled: true }))
}
