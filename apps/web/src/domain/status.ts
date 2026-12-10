import { findDeviceType } from './catalog'
import type { Msg } from './message'
import { cableInto, type Workspace } from './workspace'

export type LedState = 'ok' | 'warn' | 'error' | 'off'
export interface StatusLine { led: LedState; msg: Msg; deviceId?: string }

const rank: Record<LedState, number> = { off: 0, ok: 1, warn: 2, error: 3 }

/**
 * Kurulum durumu: yalnızca kablolardan kesin bilinen şeyler (Mert: "gain kırpıyor" gibi
 * bilemeyeceğimiz şeyleri yazma). Ses olmadığı için `error` üretilmez.
 */
export function setupStatus(ws: Workspace): { overall: LedState; lines: StatusLine[] } {
  if (ws.devices.length === 0) return { overall: 'off', lines: [{ led: 'off', msg: { key: 'status.empty' } }] }

  const lines: StatusLine[] = []
  let listeners = 0
  for (const d of ws.devices) {
    const t = findDeviceType(d.type)
    if (!t) continue
    if (t.category === 'iem' || t.category === 'speaker') {
      listeners++
      const inputs = t.jacks.filter((j) => j.direction === 'in' && j.enabled)
      const missing = inputs.filter((j) => !cableInto(ws, `${d.id}:${j.id}`))
      if (missing.length === 0) lines.push({ led: 'ok', msg: { key: 'status.connected', params: { name: d.label } }, deviceId: d.id })
      else if (missing.length === inputs.length) lines.push({ led: 'warn', msg: { key: 'status.noCable', params: { name: d.label } }, deviceId: d.id })
      else lines.push({ led: 'warn', msg: { key: 'status.missing', params: { name: d.label, jacks: missing.map((j) => j.label).join(', ') } }, deviceId: d.id })
    }
  }
  if (listeners === 0) lines.push({ led: 'off', msg: { key: 'status.noListener' } })

  const overall = lines.reduce<LedState>((worst, l) => (rank[l.led] > rank[worst] ? l.led : worst), 'off')
  return { overall, lines }
}
