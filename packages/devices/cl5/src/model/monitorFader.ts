// FADER ASSIGN indicator of the MONITOR FADER field (RM p104, p106): which faders of the logged-in
// user's MASTER section and custom fader banks carry the MONITOR fader.

import { isMonitor } from './banks'
import type { UserSettings } from './userSetup'

export function monitorFaderAssign(u: Pick<UserSettings, 'master' | 'custom'>): string {
  const [a, b] = u.master.map(isMonitor)
  const custom = Object.values(u.custom).flat().filter(isMonitor).length
  if (a) return b || custom ? 'MASTER A+' : 'MASTER A'
  if (b) return custom ? 'MASTER B+' : 'MASTER B'
  return custom === 0 ? '----' : custom === 1 ? 'CUSTOM' : 'CUSTOMs'
}
