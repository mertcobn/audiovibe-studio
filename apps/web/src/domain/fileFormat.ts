import { parseListen } from './listen'
import type { Msg } from './message'
import { findDeviceType } from './catalog'
import { MAX_LABEL_LENGTH, NOTES_MAX } from './limits'
import { parseUploads } from './uploads'
import { connect, dropOverLimit, exceedsLimit, normalizeWorkspace, SOURCE_KINDS, wireSource, withoutSoonSources, type SourceKind, type Workspace } from './workspace'

/** Paylaşım dosyası (spec §8). İçe aktarma her zaman yeni bir kopya oluşturur. */
export const FORMAT = { app: 'audiovibe-workspace', version: 1 } as const

export const IMPORT_ERRORS = {
  unreadable: { key: 'importError.unreadable' },
  foreign: { key: 'importError.foreign' },
  newer: { key: 'importError.newer' },
  broken: { key: 'importError.broken' },
  tooMany: { key: 'importError.tooMany' },
  notSaved: { key: 'importError.notSaved' },
  unknownDevice: (type: string): Msg => ({ key: 'importError.unknownDevice', params: { type } }),
} satisfies Record<string, Msg | ((type: string) => Msg)>

export function exportWorkspace(ws: Workspace): string {
  const { app, version } = FORMAT
  return JSON.stringify(
    { app, version, kind: ws.kind, name: ws.name, notes: ws.notes, devices: ws.devices, cables: ws.cables, sources: ws.sources, ...(ws.uploads?.length && { uploads: ws.uploads }), deviceState: ws.deviceState ?? {}, ...(ws.listen && { listen: ws.listen }), ...(ws.rackSource && { rackSource: true }), exportedAt: new Date().toISOString() },
    null,
    2,
  )
}

export function exportFileName(ws: Workspace): string {
  const safe = ws.name.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'calisma'
  return `${safe}.audiovibe.json`
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'

export function importWorkspace(
  text: string,
  now: Date,
  newId: string = crypto.randomUUID(),
): { ok: true; ws: Workspace } | { ok: false; error: Msg } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, error: IMPORT_ERRORS.unreadable }
  }
  if (!isObj(data) || data.app !== FORMAT.app) return { ok: false, error: IMPORT_ERRORS.foreign }
  if (typeof data.version !== 'number' || data.version > FORMAT.version) return { ok: false, error: IMPORT_ERRORS.newer }

  const { kind, name, notes, sources } = data
  if ((kind !== 'project' && kind !== 'work') || !isStr(name) || !Array.isArray(data.devices) || !Array.isArray(data.cables)) {
    return { ok: false, error: IMPORT_ERRORS.broken }
  }
  if (!data.devices.every(isObj) || !data.cables.every(isObj)) return { ok: false, error: IMPORT_ERRORS.broken }

  const raw = { devices: data.devices, cables: [], sources: [] } as unknown as Workspace
  if (data.devices.every((d) => isStr(d.type) && isStr(d.id)) && dropOverLimit(raw) !== raw) return { ok: false, error: IMPORT_ERRORS.tooMany }
  // Eski dosyalar: band cihazı → sitenin sesleri kaynağı.
  // Kaynak ve ses listesi de verilir: yoksa kaynağın elle taşınmış kabloları düşer, yerlerine baştan takılırdı.
  const legacy = normalizeWorkspace({ devices: data.devices, cables: data.cables, sources: Array.isArray(sources) ? sources : [], uploads: parseUploads(data.uploads), rackSource: true } as unknown as Workspace)
  const devices: unknown[] = legacy.devices
  const cables: unknown[] = legacy.cables
  const picked = new Set<unknown>([...legacy.sources, ...(Array.isArray(sources) ? sources : [])])

  const iso = now.toISOString()
  let ws: Workspace = {
    id: newId, kind, name: name.trim().slice(0, 120) || 'Adsız', notes: isStr(notes) ? notes.slice(0, NOTES_MAX) : '',
    devices: [], cables: [], sources: withoutSoonSources(SOURCE_KINDS.filter((k): k is SourceKind => picked.has(k))), createdAt: iso, updatedAt: iso,
  }
  // Yüklediğim seslerin listesi (sesler dosyada değil, bu tarayıcıda olabilir ya da olmayabilir).
  const uploads = parseUploads(data.uploads)
  if (uploads.length) ws = { ...ws, uploads }
  // Only one of site sounds / uploads / DAW (in that order of preference).
  const first = (['builtin', 'upload', 'daw'] as const).find((k) => ws.sources.includes(k))
  if (first) ws = { ...ws, sources: ws.sources.filter((k) => k === first || !['builtin', 'upload', 'daw'].includes(k)) }

  const seen = new Set<string>()
  for (const d of devices) {
    if (!isObj(d) || !isStr(d.id) || !isStr(d.type) || !isStr(d.label) || seen.has(d.id)) return { ok: false, error: IMPORT_ERRORS.broken }
    if (!findDeviceType(d.type)) return { ok: false, error: IMPORT_ERRORS.unknownDevice(d.type) }
    if (exceedsLimit(ws, d.type)) return { ok: false, error: IMPORT_ERRORS.tooMany }
    seen.add(d.id)
    const label = d.label.trim().slice(0, MAX_LABEL_LENGTH) || d.id
    ws = { ...ws, devices: [...ws.devices, { id: d.id, type: d.type, label }] }
  }

  // Kablolar aynı kurallarla yeniden takılır: bozuk ya da kurala aykırı kablo dosyayı reddeder.
  // Sinyal yönüne aykırı eski kablolar (Rio'dan Rio'ya…) yalnızca atlanır (10 Aralık 2026 kuralı).
  for (const c of cables) {
    if (!isObj(c) || !isStr(c.from) || !isStr(c.to)) return { ok: false, error: IMPORT_ERRORS.broken }
    const r = connect(ws, c.from, c.to)
    if (!r.ok && r.error === 'wrong') continue
    if (!r.ok) return { ok: false, error: IMPORT_ERRORS.broken }
    ws = r.ws
  }
  if (data.rackSource === true) ws = { ...ws, rackSource: true }
  ws = wireSource(ws)
  // Cihaz kayıtları: yalnızca dosyadaki cihazlarınki. İçeriği cihaz kendisi denetler (bozuksa fabrika durumu açar).
  if (isObj(data.deviceState)) {
    const kept = Object.fromEntries(Object.entries(data.deviceState).filter(([id]) => ws.devices.some((d) => d.id === id)))
    if (Object.keys(kept).length) ws = { ...ws, deviceState: kept }
  }
  const listen = parseListen(data.listen, ws)
  if (listen) ws = { ...ws, listen }
  // PM7'nin kaynağı RPio622'den: eski dosyada da bir kez
  const home = normalizeWorkspace(ws)
  return { ok: true, ws: home.rackSource && !ws.rackSource ? home : ws }
}
