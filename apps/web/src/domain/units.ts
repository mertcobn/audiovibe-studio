// UNIT ID of the Rios (Mert, 9 Aralık 2026: "hepsi device listte gösterilecek"): every Rio is a Dante
// device of the mixer, "Y001", "Y002"… A real Rio keeps its UNIT ID itself: the D2 and D3 in their
// SETUP menu (setup.unitId), the Rio3224-D on a rotary switch (here `unitId` in its saved state).
// Two Rios with one UNIT ID cannot both be on the network, so a Rio added to a project, or one that
// clashes in an old project, gets the first free UNIT ID.

import type { UnitIdPlace } from '@audiovibe/device-kit'
import { findDeviceType, RACK_TYPE } from './catalog'
import { deviceModel } from './deviceModels'
import type { Device, Workspace } from './workspace'

/** UNIT ID 1-127 (Rio3224-D2 OM p.18, Rio3224-D3 RM p.25). */
const MAX_UNIT = 127

/** The RPio622 is on the PM7's TWINLANe, not on Dante: it has unit IDs of its own (M1-M8, S1-S8). */
const isRack = (d: Device) => d.type === RACK_TYPE
const isRio = (d: Device) => findDeviceType(d.type)?.category === 'stagebox' && !isRack(d)
/** M1-M8, then S1-S8; a CSD-R7 sees M1-M8 (RIVAGE PM7 System Setup Guide p.36). */
const MAX_RACK = 16
const SEEN_RACKS = 8
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === 'object' ? (x as Record<string, unknown>) : {})

/** Where the Rio keeps its UNIT ID: its model says (D `unitId`, D2 / D3 `setup.unitId`); without one, `unitId`. */
const FALLBACK: UnitIdPlace = { get: (raw) => obj(raw).unitId, set: (raw, unit) => ({ ...obj(raw), unitId: unit }) }
const placeOf = (d: Device): UnitIdPlace => deviceModel(d.type)?.unitId ?? FALLBACK
const storedUnit = (ws: Workspace, d: Device): unknown => placeOf(d).get(ws.deviceState?.[d.id])

/** The Rio's UNIT ID: its own setting, 1 when it has none yet. */
export function rioUnit(ws: Workspace, d: Device): number {
  const v = storedUnit(ws, d)
  return typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= MAX_UNIT ? v : 1
}

function setUnit(ws: Workspace, d: Device, unit: number): Workspace {
  const next = placeOf(d).set(ws.deviceState?.[d.id], unit)
  return { ...ws, deviceState: { ...ws.deviceState, [d.id]: next } }
}

/** Every Rio and every RPio622 with a UNIT ID of its own, no two alike (the first keeps it, the next gets the first free one). The same object when nothing changes. */
export function withUnits(ws: Workspace): Workspace {
  return ownUnits(ownUnits(ws, isRio, MAX_UNIT), isRack, MAX_RACK)
}
function ownUnits(ws: Workspace, of: (d: Device) => boolean, max: number): Workspace {
  let out = ws
  const used = new Set<number>()
  for (const d of ws.devices.filter(of)) {
    const stored = storedUnit(ws, d)
    let unit = rioUnit(ws, d)
    if (used.has(unit)) {
      unit = 1
      while (used.has(unit) && unit < max) unit++
    }
    if (stored !== unit) out = setUnit(out, d, unit)
    used.add(unit)
  }
  return out
}

/** A Rio switched off on its own panel (Rio3224-D2 `power`) passes no signal, in or out. */
export function deviceOn(ws: Workspace, deviceId: string): boolean {
  const s = ws.deviceState?.[deviceId]
  return !(s && typeof s === 'object' && (s as { power?: unknown }).power === false)
}

/** Every switched-on Rio on the cable, clashing UNIT IDs included: the CL5 marks those (CONFLICT, DUPLICATE). */
export function cabledRios(ws: Workspace, on: (id: string) => boolean): { device: Device; unit: number }[] {
  return ws.devices.filter((d) => isRio(d) && on(d.id)).map((d) => ({ device: d, unit: rioUnit(ws, d) }))
}

/** The Rios on the mixer's network: switched on, one per UNIT ID (a clashing one stays off the network). */
export function networkRios(ws: Workspace, on: (id: string) => boolean): { device: Device; unit: number }[] {
  const seen = new Set<number>()
  return cabledRios(ws, on).filter((r) => !seen.has(r.unit) && seen.add(r.unit))
}

/** The RPio622s a PM7 of the project finds on TWINLANe: switched on, M1-M8, one per unit ID; none without a PM7. */
export function networkRacks(ws: Workspace, on: (id: string) => boolean): { device: Device; unit: number }[] {
  if (!ws.devices.some((d) => d.type === 'pm7')) return []
  const seen = new Set<number>()
  return ws.devices.filter((d) => isRack(d) && on(d.id)).map((d) => ({ device: d, unit: rioUnit(ws, d) }))
    .filter((r) => r.unit <= SEEN_RACKS && !seen.has(r.unit) && seen.add(r.unit))
}

/** Every stage box on a mixer's network and what the engine puts before its ports: 'Y2' a Rio, 'M1' an RPio622. */
export function networkBoxes(ws: Workspace, on: (id: string) => boolean): Map<string, string> {
  return new Map([...networkRios(ws, on).map((r) => [r.device.id, `Y${r.unit}`] as const), ...networkRacks(ws, on).map((r) => [r.device.id, `M${r.unit}`] as const)])
}
