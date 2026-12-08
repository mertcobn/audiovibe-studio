import { deviceType, findDeviceType, shortName, type JackSpec } from './catalog'
import { CATEGORY_LIMITS, MAX_LABEL_LENGTH } from './limits'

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

export interface Limit { scope: 'type' | 'category'; max: number }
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

/** Bu tür eklenemiyorsa hangi sınıra takıldığı; eklenebiliyorsa null. */
export function limitFor(ws: Workspace, type: string): Limit | null {
  const t = deviceType(type)
  const sameType = ws.devices.filter((d) => d.type === type).length
  if (t.maxPerWorkspace !== undefined && sameType >= t.maxPerWorkspace) return { scope: 'type', max: t.maxPerWorkspace }
  const catMax = CATEGORY_LIMITS[t.category]
  if (catMax !== undefined) {
    const sameCat = ws.devices.filter((d) => findDeviceType(d.type)?.category === t.category).length
    if (sameCat >= catMax) return { scope: 'category', max: catMax }
  }
  return null
}

export function addDevice(
  ws: Workspace,
  type: string,
): { ok: true; ws: Workspace; device: Device } | { ok: false; error: 'limit'; limit: Limit } {
  const t = deviceType(type)
  const limit = limitFor(ws, type)
  if (limit) return { ok: false, error: 'limit', limit }
  const n = nextNumber(ws, t.idPrefix)
  const device: Device = { id: `${t.idPrefix}-${n}`, type, label: `${shortName(t)} ${n}` }
  const grown = { ...ws, devices: [...ws.devices, device] }
  const next = t.category === 'source' || t.category === 'stagebox' ? autoWire(grown) : grown
  return { ok: true, ws: next, device }
}

/** Kaynak (band) ile ilk stage box arasında OUT n → IN n bağlar; band zaten bir yere bağlıysa dokunmaz (spec §6.3). */
function autoWire(ws: Workspace): Workspace {
  const band = ws.devices.find((d) => deviceType(d.type).category === 'source')
  const box = ws.devices.find((d) => deviceType(d.type).category === 'stagebox')
  if (!band || !box) return ws
  if (ws.cables.some((c) => c.from.startsWith(`${band.id}:`))) return ws
  const cables = [...ws.cables]
  const boxInputs = deviceType(box.type).jacks.filter((j) => j.direction === 'in').length
  for (let n = 1; n <= Math.min(AUTO_WIRE_CHANNELS, boxInputs); n++) {
    const to = `${box.id}:IN${n}`
    if (!cables.some((c) => c.to === to)) cables.push({ from: `${band.id}:OUT${n}`, to })
  }
  return { ...ws, cables }
}

/** Kullanıcı cihaza kendi adını verir ("Vokal monitörü"). Kimlik ve kablolar değişmez. */
export function renameDevice(ws: Workspace, deviceId: string, label: string): Workspace {
  const clean = label.trim().slice(0, MAX_LABEL_LENGTH)
  if (!clean) return ws
  return { ...ws, devices: ws.devices.map((d) => (d.id === deviceId ? { ...d, label: clean } : d)) }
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
  // Bir jaka tek kablo: girişe de çıkışa da. Bir kaynağı iki yere vermek için splitter kullanılır.
  if (cableInto(ws, to) || cablesFrom(ws, from).length > 0) return 'used'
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
