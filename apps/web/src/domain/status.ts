import { findDeviceType, RACK_TYPE } from './catalog'
import { listenOf } from './listen'
import type { Msg } from './message'
import { cableInto, cablesFrom, sourceOutputs, type Workspace } from './workspace'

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
  lines.push(...rioLines(ws))
  // Sahne boşken mikserin PHONES'u duyulur: "Dinleme cihazı yok" yalnız sahne dinleniyorsa doğru
  const phones = listenOf(ws).hear === 'phones' && ws.devices.some((d) => findDeviceType(d.type)?.category === 'mixer')
  if (listeners === 0) lines.push({ led: 'off', msg: { key: phones ? 'status.phones' : 'status.noListener' } })

  const overall = lines.reduce<LedState>((worst, l) => (rank[l.led] > rank[worst] ? l.led : worst), 'off')
  return { overall, lines }
}

/** Kaynağı varsayılan olarak Rio'dan gelen mikserler (Mert, 19 Aralık 2026; CL5'in satırları değişmedi). */
const RIO_FED = new Set(['dm7', 'pm7'])

/**
 * Rio'dan beslenen mikser (DM7, PM7): kaynak var ama Rio yok ve kaynak arkaya da elle takılmamışsa "Rio yok";
 * Rio'ların girişi kaynağa yetmiyorsa açıkta kalan kanal sayısı.
 */
export function rioLines(ws: Workspace): StatusLine[] {
  const mixer = ws.devices.find((d) => RIO_FED.has(d.type))
  const outs = sourceOutputs(ws)
  if (!mixer || !outs.length) return []
  const open = outs.filter((o) => cablesFrom(ws, o).length === 0).length
  if (!open) return []
  const rios = ws.devices.some((d) => findDeviceType(d.type)?.category === 'stagebox' && (d.type !== RACK_TYPE || mixer.type === 'pm7'))
  if (!rios) return open === outs.length ? [{ led: 'warn', msg: { key: 'status.noRio', params: { name: mixer.label } }, deviceId: mixer.id }] : []
  return [{ led: 'warn', msg: { key: 'status.rioShort', params: { name: mixer.label, n: open } }, deviceId: mixer.id }]
}
