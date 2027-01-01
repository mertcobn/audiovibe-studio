import { findDeviceType } from './catalog'
import { parseListen } from './listen'
import { MAX_LABEL_LENGTH, NOTES_MAX } from './limits'
import { parseUploads } from './uploads'
import { connect, LEGACY_BAND, parseSticks, RETIRED, SOURCE_KINDS, type Workspace } from './workspace'

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isStr = (v: unknown): v is string => typeof v === 'string'

/**
 * Depodan okunan bir kayıt: biçimi bozuksa null (liste onsuz açılır, kayıt depoda olduğu gibi kalır).
 * Bilinmeyen cihaz tipi (ör. daha yeni bir sürümün cihazı) kablolarıyla atlanır; var olmayan bir
 * cihaza ya da jaka giden, aynı girişe ikinci kez takılan kablo düşer.
 */
export function readStored(raw: unknown): Workspace | null {
  if (!isObj(raw)) return null
  const { id, kind, name, notes, createdAt, updatedAt } = raw
  if (!isStr(id) || (kind !== 'project' && kind !== 'work') || !isStr(name) || !isStr(createdAt) || !isStr(updatedAt)) return null
  if (!Array.isArray(raw.devices) || !Array.isArray(raw.cables)) return null

  const seen = new Set<string>()
  const devices: Workspace['devices'] = []
  for (const d of raw.devices) {
    if (!isObj(d) || !isStr(d.id) || !isStr(d.type) || seen.has(d.id)) continue
    if (!findDeviceType(d.type) && d.type !== LEGACY_BAND && !RETIRED.includes(d.type)) continue
    seen.add(d.id)
    devices.push({ id: d.id, type: d.type, label: (isStr(d.label) ? d.label.trim().slice(0, MAX_LABEL_LENGTH) : '') || d.id })
  }
  const sources = Array.isArray(raw.sources) ? raw.sources.filter((k): k is Workspace['sources'][number] => SOURCE_KINDS.includes(k as never)) : []
  let ws: Workspace = {
    id, kind, name, notes: isStr(notes) ? notes.slice(0, NOTES_MAX) : '', devices, cables: [], sources, createdAt, updatedAt,
  }
  const uploads = parseUploads(raw.uploads)
  if (uploads.length) ws = { ...ws, uploads }
  if (raw.rackSource === true) ws = { ...ws, rackSource: true }
  const sticks = parseSticks(raw.sticks)
  if (sticks) ws = { ...ws, sticks }
  // eski band cihazının kabloları normalizeWorkspace'te kaynağa çevrilir: onlara dokunulmaz
  const legacy = new Set(devices.filter((d) => d.type === LEGACY_BAND || RETIRED.includes(d.type)).map((d) => `${d.id}:`))
  const old = (end: string) => [...legacy].some((p) => end.startsWith(p))
  for (const c of raw.cables) {
    if (!isObj(c) || !isStr(c.from) || !isStr(c.to)) continue
    if (old(c.from) || old(c.to)) {
      ws = { ...ws, cables: [...ws.cables, { from: c.from, to: c.to }] }
      continue
    }
    const r = connect(ws, c.from, c.to)
    if (r.ok) ws = r.ws
  }
  if (isObj(raw.deviceState)) {
    const kept = Object.fromEntries(Object.entries(raw.deviceState).filter(([k]) => seen.has(k)))
    if (Object.keys(kept).length) ws = { ...ws, deviceState: kept }
  }
  const listen = parseListen(raw.listen, ws)
  if (listen) ws = { ...ws, listen }
  return ws
}
