// UNIT ID of the Rios (Mert, 9 Aralık 2026: "hepsi device listte gösterilecek"): every Rio is a Dante
// device of the mixer, "Y001", "Y002"… A real Rio keeps its UNIT ID itself: the D2 and D3 in their
// SETUP menu (setup.unitId), the Rio3224-D on a rotary switch (here `unitId` in its saved state).
// Two Rios with one UNIT ID cannot both be on the network, so a Rio added to a project, or one that
// clashes in an old project, gets the first free UNIT ID.

import { findDeviceType } from './catalog'
import type { Device, Workspace } from './workspace'

/** The engine's name of a Rio input (@audiovibe/engine rioPort): "Y2.5". */
export const rioPort = (unit: number, input: number): string => `Y${unit}.${input}`

/** UNIT ID 1-127 (Rio3224-D2 OM p.18, Rio3224-D3 RM p.25). */
const MAX_UNIT = 127

const isRio = (d: Device) => findDeviceType(d.type)?.category === 'stagebox'
const keepsSetup = (type: string) => type === 'rio3224d2' || type === 'rio3224d3'
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})

/** The Rio's UNIT ID: its own setting, 1 when it has none yet. */
export function rioUnit(ws: Workspace, d: Device): number {
  const s = obj(ws.deviceState?.[d.id])
  const v = keepsSetup(d.type) ? obj(s.setup).unitId : s.unitId
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_UNIT ? v : 1
}

function setUnit(ws: Workspace, d: Device, unit: number): Workspace {
  const s = obj(ws.deviceState?.[d.id])
  const next = keepsSetup(d.type) ? { ...s, setup: { ...obj(s.setup), unitId: unit } } : { ...s, unitId: unit }
  return { ...ws, deviceState: { ...ws.deviceState, [d.id]: next } }
}

/** Every Rio with a UNIT ID of its own, no two alike (the first keeps it, the next gets the first free one). The same object when nothing changes. */
export function withUnits(ws: Workspace): Workspace {
  let out = ws
  const used = new Set<number>()
  for (const d of ws.devices.filter(isRio)) {
    const s = obj(ws.deviceState?.[d.id])
    const stored = keepsSetup(d.type) ? obj(s.setup).unitId : s.unitId
    let unit = rioUnit(ws, d)
    if (used.has(unit)) {
      unit = 1
      while (used.has(unit) && unit < MAX_UNIT) unit++
    }
    if (stored !== unit) out = setUnit(out, d, unit)
    used.add(unit)
  }
  return out
}

/** The Rios on the mixer's network: switched on, one per UNIT ID (a clashing one stays off the network). */
export function networkRios(ws: Workspace, on: (id: string) => boolean): { device: Device; unit: number }[] {
  const seen = new Set<number>()
  const out: { device: Device; unit: number }[] = []
  for (const d of ws.devices.filter(isRio)) {
    const unit = rioUnit(ws, d)
    if (!on(d.id) || seen.has(unit)) continue
    seen.add(unit)
    out.push({ device: d, unit })
  }
  return out
}
