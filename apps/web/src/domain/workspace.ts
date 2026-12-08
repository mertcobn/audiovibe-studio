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
  /** Seslerin nereden geldiği (ekipman sayfasında seçilir). Band artık cihaz değil (Mert, 9 Aralık 2026). */
  sources: SourceKind[]
  /** Cihazların kendi kayıtları (ör. CL5 konsolunun kayıt dosyası), cihaz kimliğine göre. */
  deviceState?: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

/** builtin: sitenin sesleri · daw: sanal ses kartıyla DAW'dan · upload: kullanıcının yüklediği sesler (ileride, kanal başı süre sınırıyla). */
export type SourceKind = 'builtin' | 'daw' | 'upload'
export const SOURCE_KINDS: readonly SourceKind[] = ['builtin', 'daw', 'upload']

export interface Limit { scope: 'type' | 'category'; max: number }
export type ConnectError = 'used' | 'direction' | 'disabled' | 'unknown'

export function emptyWorkspace(o: { id: string; kind: Workspace['kind']; name: string; now: string; notes?: string }): Workspace {
  return { id: o.id, kind: o.kind, name: o.name, notes: o.notes ?? '', devices: [], cables: [], sources: [], createdAt: o.now, updatedAt: o.now }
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
  return { ok: true, ws: { ...ws, devices: [...ws.devices, device] }, device }
}

export function toggleSource(ws: Workspace, kind: SourceKind): Workspace {
  const on = ws.sources.includes(kind)
  return { ...ws, sources: SOURCE_KINDS.filter((k) => (k === kind ? !on : ws.sources.includes(k))) }
}

/** Sekme sırası = cihaz sırası. Hedef sıra sınırların dışındaysa başa/sona taşır. */
export function moveDevice(ws: Workspace, deviceId: string, toIndex: number): Workspace {
  const from = ws.devices.findIndex((d) => d.id === deviceId)
  if (from < 0) return ws
  const devices = ws.devices.filter((d) => d.id !== deviceId)
  devices.splice(Math.max(0, Math.min(toIndex, devices.length)), 0, ws.devices[from])
  return { ...ws, devices }
}

const LEGACY_BAND = 'band-multitrack'

/** Eski kayıtları bugünkü biçime getirir: kaynak listesi yoksa ekler, eski band cihazını "sitenin sesleri" kaynağına çevirir. */
export function normalizeWorkspace(ws: Workspace): Workspace {
  const bands = ws.devices.filter((d) => d.type === LEGACY_BAND).map((d) => `${d.id}:`)
  if (Array.isArray(ws.sources) && bands.length === 0) return ws
  const sources = Array.isArray(ws.sources) ? ws.sources.filter((k) => SOURCE_KINDS.includes(k)) : []
  return {
    ...ws,
    devices: ws.devices.filter((d) => d.type !== LEGACY_BAND),
    cables: ws.cables.filter((c) => !bands.some((b) => c.from.startsWith(b) || c.to.startsWith(b))),
    sources: bands.length && !sources.includes('builtin') ? SOURCE_KINDS.filter((k) => k === 'builtin' || sources.includes(k)) : sources,
  }
}

/** Kullanıcı cihaza kendi adını verir ("Vokal monitörü"). Kimlik ve kablolar değişmez. */
export function renameDevice(ws: Workspace, deviceId: string, label: string): Workspace {
  const clean = label.trim().slice(0, MAX_LABEL_LENGTH)
  if (!clean) return ws
  return { ...ws, devices: ws.devices.map((d) => (d.id === deviceId ? { ...d, label: clean } : d)) }
}

export function setDeviceState(ws: Workspace, deviceId: string, state: unknown): Workspace {
  if (!ws.devices.some((d) => d.id === deviceId)) return ws
  return { ...ws, deviceState: { ...ws.deviceState, [deviceId]: state } }
}

export function removeDevice(ws: Workspace, deviceId: string): Workspace {
  const p = `${deviceId}:`
  const { [deviceId]: _gone, ...deviceState } = ws.deviceState ?? {}
  return {
    ...ws,
    ...(ws.deviceState && { deviceState }),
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
