import type { Listen } from './listen'
import { withUnits } from './units'
import { deviceType, FEEDS, findDeviceType, shortName, type JackSpec } from './catalog'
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
  /** Bilgisayarın hoparlöründen ne dinlenir (listen.ts); yoksa açılış: PHONES, PA ve Sub. */
  listen?: Listen
  createdAt: string
  updatedAt: string
}

/**
 * builtin: sitenin sesleri · daw: sanal ses kartıyla DAW'dan · upload: kullanıcının yüklediği sesler (ileride,
 * kanal başı süre sınırıyla) · silent: ses yok, yalnız mikser ve cihazlarla çalışmak için (diğerleriyle birlikte seçilmez).
 */
export type SourceKind = 'builtin' | 'daw' | 'upload' | 'silent'
export const SOURCE_KINDS: readonly SourceKind[] = ['builtin', 'daw', 'upload', 'silent']

/** Çalışma alanı açılabilir mi: en az bir mikser ve seçilmiş bir ses kaynağı (Sessiz de seçimdir) (Mert, 9 Aralık 2026). */
export function isReady(ws: Workspace): boolean {
  return ws.sources.length > 0 && ws.devices.some((d) => findDeviceType(d.type)?.category === 'mixer')
}

export interface Limit { scope: 'type' | 'category'; max: number }
/** wrong: sinyal o yöne gitmez (ör. Rio'dan Rio'ya), `FEEDS`. */
export type ConnectError = 'used' | 'direction' | 'disabled' | 'unknown' | 'wrong'

/** "Sitenin sesleri"nin kablo uçlarındaki kimliği: 'builtin:CH1'. */
export const SOURCE_DEVICE_ID = 'builtin'

/** Seçili kaynakların kablo alan cihaz hâli (şimdilik yalnız sitenin sesleri). */
export function sourceDevices(ws: Workspace): Device[] {
  return ws.sources.includes('builtin') ? [{ id: SOURCE_DEVICE_ID, type: 'builtin', label: 'Sitenin sesleri' }] : []
}

/** Kablo takılabilen her şey: seçili kaynaklar, sonra ekipman. */
export function allDevices(ws: Workspace): Device[] {
  return [...sourceDevices(ws), ...ws.devices]
}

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
  // Yeni PA ve Sub, açılıştaki gibi dinlenir.
  const listen = ws.listen && (type === 'pa' || type === 'sub') ? { ...ws.listen, on: [...ws.listen.on, device.id] } : ws.listen
  return { ok: true, ws: withUnits(wireSource({ ...ws, devices: [...ws.devices, device], ...(listen && { listen }) })), device }
}

export function toggleSource(ws: Workspace, kind: SourceKind): Workspace {
  const on = ws.sources.includes(kind)
  const sources = kind === 'silent'
    ? (on ? [] : ['silent' as const])
    : SOURCE_KINDS.filter((k) => k !== 'silent' && (k === kind ? !on : ws.sources.includes(k)))
  const cables = sources.includes('builtin') ? ws.cables : ws.cables.filter((c) => !isSourceEnd(c.from))
  return wireSource({ ...ws, sources, cables })
}

const isSourceEnd = (e: string) => e.startsWith(`${SOURCE_DEVICE_ID}:`)

/**
 * Sitenin sesleri seçiliyse ve hiç kablosu yoksa, 26 kanal ilk Rio'nun girişlerine sırayla takılır
 * (CH k → IN k; boş girişlere, Rio1608'de ilk 16). Kullanıcının taşıdığı kablolara dokunulmaz.
 */
export function wireSource(ws: Workspace): Workspace {
  if (!ws.sources.includes('builtin') || ws.cables.some((c) => isSourceEnd(c.from))) return ws
  const rio = ws.devices.find((d) => findDeviceType(d.type)?.category === 'stagebox')
  if (!rio) return ws
  let out = ws
  for (const j of deviceType('builtin').jacks) {
    const r = connect(out, `${SOURCE_DEVICE_ID}:${j.id}`, `${rio.id}:IN${j.id.slice(2)}`)
    if (r.ok) out = r.ws
  }
  return out
}

/** Sekme sırası = cihaz sırası. Hedef sıra sınırların dışındaysa başa/sona taşır. */
export function moveDevice(ws: Workspace, deviceId: string, toIndex: number): Workspace {
  const from = ws.devices.findIndex((d) => d.id === deviceId)
  if (from < 0) return ws
  const devices = ws.devices.filter((d) => d.id !== deviceId)
  devices.splice(Math.max(0, Math.min(toIndex, devices.length)), 0, ws.devices[from])
  return { ...ws, devices }
}

export const LEGACY_BAND = 'band-multitrack'

/** Sitede artık olmayan cihazlar (Mert, 9 Aralık 2026: Rio1608'ler kalktı). */
export const RETIRED = ['rio1608d', 'rio1608d2', 'rio1608d3']

/** Kalkan cihazlar, kabloları ve kayıtları düşer. */
function dropRetired(ws: Workspace): Workspace {
  const gone = ws.devices.filter((d) => RETIRED.includes(d.type)).map((d) => d.id)
  if (!gone.length) return ws
  const of = (end: string) => gone.includes(end.slice(0, end.indexOf(':')))
  const deviceState = ws.deviceState && Object.fromEntries(Object.entries(ws.deviceState).filter(([id]) => !gone.includes(id)))
  return {
    ...ws,
    devices: ws.devices.filter((d) => !gone.includes(d.id)),
    cables: ws.cables.filter((c) => !of(c.from) && !of(c.to)),
    ...(deviceState ? { deviceState } : {}),
  }
}

/** Eski kayıtları bugünkü biçime getirir: kaynak listesi yoksa ekler, eski band cihazını "sitenin sesleri" kaynağına çevirir. */
export function normalizeWorkspace(ws: Workspace): Workspace {
  const bands = ws.devices.filter((d) => d.type === LEGACY_BAND).map((d) => `${d.id}:`)
  let out = dropRetired(ws)
  if (!Array.isArray(ws.sources) || bands.length > 0) {
    const sources = Array.isArray(ws.sources) ? ws.sources.filter((k) => SOURCE_KINDS.includes(k)) : []
    out = {
      ...ws,
      devices: ws.devices.filter((d) => d.type !== LEGACY_BAND),
      cables: ws.cables.filter((c) => !bands.some((b) => c.from.startsWith(b) || c.to.startsWith(b))),
      sources: bands.length && !sources.includes('builtin') ? SOURCE_KINDS.filter((k) => k === 'builtin' || sources.includes(k)) : sources,
    }
  }
  // Sinyal kuralına aykırı eski kablolar (Rio'dan Rio'ya…) ve seçili olmayan kaynağın kabloları düşer.
  const known = (e: string) => categoryOf(out, e) !== undefined
  const cables = out.cables.filter((c) => (isSourceEnd(c.from) ? known(c.from) : true) && (!known(c.from) || !known(c.to) || feeds(out, c.from, c.to)))
  if (cables.length !== out.cables.length) out = { ...out, cables }
  return withUnits(wireSource(out))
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
  return wireSource({
    ...ws,
    ...(ws.deviceState && { deviceState }),
    ...(ws.listen && { listen: { ...ws.listen, on: ws.listen.on.filter((id) => id !== deviceId) } }),
    devices: ws.devices.filter((d) => d.id !== deviceId),
    cables: ws.cables.filter((c) => !c.from.startsWith(p) && !c.to.startsWith(p)),
  })
}

export function findJack(ws: Workspace, end: string): JackSpec | undefined {
  const i = end.indexOf(':')
  if (i < 0) return undefined
  const device = allDevices(ws).find((d) => d.id === end.slice(0, i))
  if (!device) return undefined
  return findDeviceType(device.type)?.jacks.find((j) => j.id === end.slice(i + 1))
}

export function canConnect(ws: Workspace, from: string, to: string): ConnectError | null {
  const a = findJack(ws, from)
  const b = findJack(ws, to)
  if (!a || !b) return 'unknown'
  if (a.direction !== 'out' || b.direction !== 'in') return 'direction'
  if (!a.enabled || !b.enabled) return 'disabled'
  if (!feeds(ws, from, to)) return 'wrong'
  // Bir jaka tek kablo: girişe de çıkışa da. Bir kaynağı iki yere vermek için splitter kullanılır.
  if (cableInto(ws, to) || cablesFrom(ws, from).length > 0) return 'used'
  return null
}

const categoryOf = (ws: Workspace, end: string) => {
  const d = allDevices(ws).find((x) => x.id === end.slice(0, end.indexOf(':')))
  return d && findDeviceType(d.type)?.category
}

/** Bu çıkıştan bu girişe sinyal gider mi (`FEEDS`). */
export function feeds(ws: Workspace, from: string, to: string): boolean {
  const a = categoryOf(ws, from)
  const b = categoryOf(ws, to)
  return !!a && !!b && FEEDS[a].includes(b)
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
