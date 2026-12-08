import { deviceType, findDeviceType, shortName, type JackSpec } from './catalog'

export interface Device { id: string; type: string; label: string }
/** Uçlar 'cihazId:jakId' biçiminde: 'rio-1:OUT1' → 'iem-1:L'. Kablo her zaman çıkıştan girişe. */
export interface Cable { from: string; to: string }

export interface Workspace {
  id: string
  kind: 'project' | 'work'
  name: string
  notes: string
  devices: Device[]
  cables: Cable[]
  createdAt: string
  updatedAt: string
}

export type ConnectError = 'used' | 'direction' | 'disabled' | 'unknown'

const AUTO_WIRE_CHANNELS = 26

export function emptyWorkspace(o: { id: string; kind: Workspace['kind']; name: string; now: string; notes?: string }): Workspace {
  return { id: o.id, kind: o.kind, name: o.name, notes: o.notes ?? '', devices: [], cables: [], createdAt: o.now, updatedAt: o.now }
}

function nextNumber(ws: Workspace, prefix: string): number {
  let max = 0
  for (const d of ws.devices) {
    const m = d.id.match(/^(.*)-(\d+)$/)
    if (m && m[1] === prefix) max = Math.max(max, Number(m[2]))
  }
  return max + 1
}

export function addDevice(ws: Workspace, type: string): { ok: true; ws: Workspace; device: Device } | { ok: false; error: 'limit' } {
  const t = deviceType(type)
  const count = ws.devices.filter((d) => d.type === type).length
  if (t.maxPerWorkspace !== undefined && count >= t.maxPerWorkspace) return { ok: false, error: 'limit' }
  const n = nextNumber(ws, t.idPrefix)
  const device: Device = { id: `${t.idPrefix}-${n}`, type, label: `${shortName(t)} ${n}` }
  const next = autoWire({ ...ws, devices: [...ws.devices, device] })
  return { ok: true, ws: next, device }
}

/** Kaynak (band) ile ilk stage box arasında OUT n → IN n bağlar; band zaten bir yere bağlıysa dokunmaz (spec §6.3). */
function autoWire(ws: Workspace): Workspace {
  const band = ws.devices.find((d) => deviceType(d.type).category === 'source')
  const box = ws.devices.find((d) => deviceType(d.type).category === 'stagebox')
  if (!band || !box) return ws
  if (ws.cables.some((c) => c.from.startsWith(`${band.id}:`))) return ws
  const cables = [...ws.cables]
  for (let n = 1; n <= AUTO_WIRE_CHANNELS; n++) {
    const to = `${box.id}:IN${n}`
    if (!cables.some((c) => c.to === to)) cables.push({ from: `${band.id}:OUT${n}`, to })
  }
  return { ...ws, cables }
}

export function removeDevice(ws: Workspace, deviceId: string): Workspace {
  const p = `${deviceId}:`
  return {
    ...ws,
    devices: ws.devices.filter((d) => d.id !== deviceId),
    cables: ws.cables.filter((c) => !c.from.startsWith(p) && !c.to.startsWith(p)),
  }
}

export function findJack(ws: Workspace, end: string): JackSpec | undefined {
  const i = end.indexOf(':')
  if (i < 0) return undefined
  const device = ws.devices.find((d) => d.id === end.slice(0, i))
  if (!device) return undefined
  return findDeviceType(device.type)?.jacks.find((j) => j.id === end.slice(i + 1))
}

export function canConnect(ws: Workspace, from: string, to: string): ConnectError | null {
  const a = findJack(ws, from)
  const b = findJack(ws, to)
  if (!a || !b) return 'unknown'
  if (a.direction !== 'out' || b.direction !== 'in') return 'direction'
  if (!a.enabled || !b.enabled) return 'disabled'
  if (cableInto(ws, to)) return 'used'
  return null
}

export function connect(ws: Workspace, from: string, to: string): { ok: true; ws: Workspace } | { ok: false; error: ConnectError } {
  const error = canConnect(ws, from, to)
  if (error) return { ok: false, error }
  return { ok: true, ws: { ...ws, cables: [...ws.cables, { from, to }] } }
}

export function disconnect(ws: Workspace, to: string): Workspace {
  return { ...ws, cables: ws.cables.filter((c) => c.to !== to) }
}

export function cableInto(ws: Workspace, to: string): Cable | undefined {
  return ws.cables.find((c) => c.to === to)
}

export function cablesFrom(ws: Workspace, from: string): Cable[] {
  return ws.cables.filter((c) => c.from === from)
}
