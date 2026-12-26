import type { Listen } from './listen'
import { withUnits } from './units'
import { DANTE_MIXERS, deviceType, FEEDS, findDeviceType, RACK_TYPE, shortName, type JackSpec } from './catalog'
import { CATEGORY_LIMITS, MAX_LABEL_LENGTH } from './limits'
import { uploadJacks, type UploadChannel } from './uploads'
import { DAW_DEVICE_ID, DEFAULT_DAW_CHANNELS, MAX_DAW_CHANNELS, dawJacks } from './daw'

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
  /** "Yüklediğim sesler"in kanalları (sesleri bu tarayıcıda, `data/audioStore.ts`); kaynak kapanınca da kalır. */
  uploads?: UploadChannel[]
  /** Bilgisayarın hoparlöründen ne dinlenir (listen.ts); yoksa açılış: PHONES, PA ve Sub. */
  listen?: Listen
  createdAt: string
  updatedAt: string
}

/**
 * builtin: sitenin sesleri · daw: DAW eklentisinden canlı (audiovibe Send) · upload: kullanıcının yüklediği sesler (ileride,
 * kanal başı süre sınırıyla) · silent: ses yok, yalnız mikser ve cihazlarla çalışmak için (diğerleriyle birlikte seçilmez).
 */
export type SourceKind = 'builtin' | 'daw' | 'upload' | 'silent'
export const SOURCE_KINDS: readonly SourceKind[] = ['builtin', 'daw', 'upload', 'silent']

/** Listede görünür ama seçilemez, "Yakında" (Mert, 10 Aralık 2026: DAW henüz ses vermiyor). */
export const SOON_SOURCES: readonly SourceKind[] = []

/** Seçilemeyen kaynakları düşer; geriye bir şey kalmazsa Sessiz. Değişiklik yoksa aynı liste döner. */
export function withoutSoonSources(sources: SourceKind[]): SourceKind[] {
  if (!sources.some((k) => SOON_SOURCES.includes(k))) return sources
  const kept = sources.filter((k) => !SOON_SOURCES.includes(k))
  return kept.length ? kept : ['silent']
}

/** Çalışma alanı açılabilir mi: en az bir mikser ve seçilmiş bir ses kaynağı (Sessiz de seçimdir) (Mert, 9 Aralık 2026). */
export function isReady(ws: Workspace): boolean {
  return ws.sources.length > 0 && ws.devices.some((d) => findDeviceType(d.type)?.category === 'mixer')
}

export interface Limit { scope: 'type' | 'category'; max: number }
/** wrong: sinyal o yöne gitmez (ör. Rio'dan Rio'ya), `FEEDS`. */
export type ConnectError = 'used' | 'direction' | 'disabled' | 'unknown' | 'wrong'

/** "Sitenin sesleri"nin kablo uçlarındaki kimliği: 'builtin:CH1'. */
export const SOURCE_DEVICE_ID = 'builtin'

/** "Yüklediğim sesler"in kablo uçlarındaki kimliği: 'upload:<kanal kimliği>'. */
export const UPLOAD_DEVICE_ID = 'upload'

/** Seçili kaynakların kablo alan cihaz hâli: sitenin sesleri ya da yüklediğim sesler (ikisi birlikte seçilmez). */
export function sourceDevices(ws: Workspace): Device[] {
  if (ws.sources.includes('builtin')) return [{ id: SOURCE_DEVICE_ID, type: 'builtin', label: 'Sitenin sesleri' }]
  if (ws.sources.includes('upload')) return [{ id: UPLOAD_DEVICE_ID, type: 'upload', label: 'Yüklediğim sesler' }]
  if (ws.sources.includes('daw')) return [{ id: DAW_DEVICE_ID, type: 'daw', label: 'DAW' }]
  return []
}

/** Bir cihazın jakları; yüklediğim seslerinki kanal listesinden gelir. */
export function jacksOf(ws: Workspace, device: Device): JackSpec[] {
  if (device.type === 'upload') return uploadJacks(ws.uploads)
  if (device.type === 'daw') return dawJacks(dawChannelCount(ws))
  return findDeviceType(device.type)?.jacks ?? []
}

/** Kablo alan kaynağın çıkışları, çalma sırasıyla (motorun parça sırası). */
export function sourceOutputs(ws: Workspace): string[] {
  const src = sourceDevices(ws)[0]
  return src ? jacksOf(ws, src).map((j) => `${src.id}:${j.id}`) : []
}

/**
 * Mikserin kayıtsız açılışı (Mert, 10 Aralık 2026): sitenin sesleriyle "line check" (CH1-26 onların
 * adları, düşük gain'ler); başka kaynakla fabrika ayarı, fader'lar 0 dB.
 */
export function mixerStartup(ws: Workspace): 'lineCheck' | 'plain' {
  return ws.sources.includes('builtin') ? 'lineCheck' : 'plain'
}

/**
 * The startup a mixer's saved state follows, kept in the state itself: 'plain' is marked, no mark means the
 * line check. A state opened with the other kind of source is converted once (its package's convertStartup).
 */
export function savedStartup(state: unknown): 'lineCheck' | 'plain' {
  return (state as { startup?: unknown } | null | undefined)?.startup === 'plain' ? 'plain' : 'lineCheck'
}
export function markStartup(state: unknown, mode: 'lineCheck' | 'plain'): unknown {
  const { startup: _was, ...rest } = state as { startup?: unknown }
  return mode === 'plain' ? { ...rest, startup: mode } : rest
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
  const next = { ...ws, devices: [...ws.devices, device], ...(listen && { listen }) }
  return { ok: true, ws: withUnits(wireSource(shareSource(next))), device }
}

/** Sitenin sesleri, yüklediğim sesler ve DAW birlikte seçilmez: biri seçilince öteki kalkar (Mert, 9 Aralık 2026). */
const EXCLUSIVE: SourceKind[] = ['builtin', 'upload', 'daw']

export function toggleSource(ws: Workspace, kind: SourceKind): Workspace {
  if (SOON_SOURCES.includes(kind)) return ws
  const on = ws.sources.includes(kind)
  const sources = kind === 'silent'
    ? (on ? [] : ['silent' as const])
    : SOURCE_KINDS.filter((k) => k !== 'silent' && (k === kind ? !on : ws.sources.includes(k) && !(!on && EXCLUSIVE.includes(kind) && EXCLUSIVE.includes(k))))
  const keep = sourceDevices({ ...ws, sources }).map((d) => `${d.id}:`)
  const cables = ws.cables.filter((c) => !isSourceEnd(c.from) || keep.some((p) => c.from.startsWith(p)))
  return wireSource(shareSource({ ...ws, sources, cables }))
}

const isSourceEnd = (e: string) => e.startsWith(`${SOURCE_DEVICE_ID}:`) || e.startsWith(`${UPLOAD_DEVICE_ID}:`) || e.startsWith(`${DAW_DEVICE_ID}:`)

/**
 * Mikserlerin gördüğü stage box'lar: RPio622 yalnız PM7 varken (TWINLANe). Projede Dante'li başka bir mikser de varsa
 * Rio'lar önce gelir: kaynağı ikisi de Rio'dan duyar.
 */
function stageboxes(ws: Workspace): Device[] {
  // girişi olmayan (Ro8-D) kaynağa yer değildir
  const all = ws.devices.filter((d) => findDeviceType(d.type)?.category === 'stagebox' && jacksOf(ws, d).some((j) => j.direction === 'in'))
  const racks = all.filter((d) => d.type === RACK_TYPE)
  if (!racks.length) return all
  const rios = all.filter((d) => d.type !== RACK_TYPE)
  if (!ws.devices.some((d) => d.type === 'pm7')) return rios
  return ws.devices.some((d) => d.type !== 'pm7' && DANTE_MIXERS.has(d.type)) ? [...rios, ...racks] : all
}
/**
 * Girişi arkasında olan Dante'siz mikser (X32): Rio'suz, kaynak doğrudan ona takılır. Dante'li mikserin (DM7)
 * arkası elle bağlanır; kaynağı Rio'dan gelir.
 */
const directMixers = (ws: Workspace) => ws.devices.filter((d) => findDeviceType(d.type)?.category === 'mixer' && !DANTE_MIXERS.has(d.type) && jacksOf(ws, d).some((j) => j.direction === 'in' && j.id === 'IN1'))

/** Kaynağın kendiliğinden takıldığı cihazlar: Rio'lar; Rio yoksa girişi arkasında olan mikser (X32). */
function inputDevices(ws: Workspace): Device[] {
  const rios = stageboxes(ws)
  if (rios.length) return rios
  return directMixers(ws).slice(0, 1)
}

const inputsOf = (ws: Workspace, list: Device[]) =>
  list.flatMap((d) => jacksOf(ws, d).filter((j) => j.direction === 'in' && j.enabled && /^IN\d+$/.test(j.id)).map((j) => `${d.id}:${j.id}`))

/** Rio girişleri sırayla: ilk Rio'nun IN 1, 2, 3…, sonra sonraki Rio. Rio yoksa X32'nin IN 1, 2, 3… */
function rioInputs(ws: Workspace): string[] {
  return inputsOf(ws, inputDevices(ws))
}

/** DAW kaynağının kanal sayısı: kaynağın kendiliğinden takılabildiği girişler (en çok 144; mikser yoksa 32). */
export function dawChannelCount(ws: Workspace): number {
  const n = rioInputs(ws).length
  return n ? Math.min(MAX_DAW_CHANNELS, n) : DEFAULT_DAW_CHANNELS
}

const SPLITTER = 'splitter32'
const splittersOf = (ws: Workspace) => ws.devices.filter((d) => d.type === SPLITTER)
const hasCables = (ws: Workspace, deviceId: string) => ws.cables.some((c) => c.from.startsWith(`${deviceId}:`) || c.to.startsWith(`${deviceId}:`))
/** Bu cihazlardan birinin girişine kablo gelmiş mi. */
const isFed = (ws: Workspace, list: Device[]) => ws.cables.some((c) => list.some((d) => c.to.startsWith(`${d.id}:`)))
const mixerCount = (ws: Workspace) => ws.devices.filter((d) => findDeviceType(d.type)?.category === 'mixer').length

/**
 * Kaynağın ayrı ayrı gitmesi gereken yerler: stage box'lar (Dante'li mikserlerin hepsi oradan duyar) ve girişi
 * arkasında olan her mikser (X32). PM7 kaynağı RPio622'den alırken öbür mikserler için Rio da varsa ikisi ayrı yerdir.
 */
function sourceTargets(ws: Workspace): Device[][] {
  const boxes = stageboxes(ws)
  const racks = boxes.filter((d) => d.type === RACK_TYPE)
  const rios = boxes.filter((d) => d.type !== RACK_TYPE)
  const split = racks.length > 0 && rios.length > 0 && ws.devices.some((d) => d.type !== 'pm7' && DANTE_MIXERS.has(d.type))
    && isFed(ws, racks) && (!isFed(ws, rios) || ws.cables.some((c) => isSplitterEnd(ws, c.from) && racks.some((r) => c.to.startsWith(`${r.id}:`))))
  const groups = split ? [racks, rios] : boxes.length ? [boxes] : []
  return [...groups, ...directMixers(ws).map((d) => [d])]
}

const isSplitterEnd = (ws: Workspace, end: string) => splittersOf(ws).some((s) => end.startsWith(`${s.id}:`))

/** Kaynağı bütün yerlerine vermek için gereken splitter sayısı: her splitter bir yer daha açar. */
const splittersNeeded = (ws: Workspace) => Math.max(0, sourceTargets(ws).length - 1)

/**
 * Kaynağın gideceği birden çok yer varsa (Rio'lu CL5 ile X32, iki X32…) splitter zorunlu (Mert, 11 Aralık 2026:
 * "kullanıcı bilmeyebilir, seçmek zorunlu olsun").
 */
export function needsSplitter(ws: Workspace): boolean {
  return splittersNeeded(ws) > 0
}

/** Bu cihaz projeye gereken splitter'lardan biri, fazlası yok: çıkarılamaz. */
export function isRequiredSplitter(ws: Workspace, deviceId: string): boolean {
  const splitters = splittersOf(ws)
  return splitters.some((d) => d.id === deviceId) && splitters.length <= splittersNeeded(ws)
}

function addSplitter(ws: Workspace): Workspace {
  const t = deviceType(SPLITTER)
  const n = nextNumber(ws, t.idPrefix)
  return { ...ws, devices: [...ws.devices, { id: `${t.idPrefix}-${n}`, type: SPLITTER, label: `${shortName(t)} ${n}` }] }
}

const plugIf = (ws: Workspace, from: string, to: string | undefined): Workspace => {
  const r = to === undefined ? null : connect(ws, from, to)
  return r?.ok ? r.ws : ws
}

/** Bir yerin n. girişi; doluysa ilk boş girişi. */
function inputFor(ws: Workspace, target: Device[], n: number): string | undefined {
  const ins = inputsOf(ws, target)
  const same = ins[n - 1]
  return same && !cableInto(ws, same) ? same : ins.find((e) => !cableInto(ws, e))
}

/** Splitter'ların n. kanalında hiç kablo yok. */
const channelFree = (ws: Workspace, chain: Device[], n: number) =>
  chain.every((s) => !cableInto(ws, `${s.id}:IN${n}`) && !cablesFrom(ws, `${s.id}:A${n}`).length && !cablesFrom(ws, `${s.id}:B${n}`).length)

/**
 * Bir kaynak çıkışı, splitter'ların n. kanalından bütün yerlere: kaynak → IN, A → ilk yer, B → sonraki splitter'ın
 * IN'i, sonuncunun B'si → son yer. Kanalın devamı zaten takılıysa yalnız kaynak takılır.
 */
function feedChannel(ws: Workspace, from: string, n: number, chain: Device[], targets: Device[][]): Workspace {
  if (!channelFree(ws, chain, n)) {
    const head = chain.find((s) => !cableInto(ws, `${s.id}:IN${n}`) && (cablesFrom(ws, `${s.id}:A${n}`).length || cablesFrom(ws, `${s.id}:B${n}`).length))
    return head ? plugIf(ws, from, `${head.id}:IN${n}`) : ws
  }
  const used = chain.slice(0, targets.length - 1)
  if (used.length < targets.length - 1) return ws
  let out = plugIf(ws, from, `${used[0].id}:IN${n}`)
  used.forEach((s, k) => {
    out = plugIf(out, `${s.id}:A${n}`, inputFor(out, targets[k], n))
    const next = used[k + 1]
    out = plugIf(out, `${s.id}:B${n}`, next ? `${next.id}:IN${n}` : inputFor(out, targets[k + 1], n))
  })
  return out
}

/** Boş splitter zincirin sonuna girer: son splitter'ın B'sindeki kablo A'sından yerine sürer, B'si yeni yere gider. */
function extendChain(ws: Workspace, splitter: Device, target: Device[]): Workspace {
  const last = splittersOf(ws).filter((s) => hasCables(ws, s.id) && !ws.cables.some((c) => c.from.startsWith(`${s.id}:B`) && isSplitterEnd(ws, c.to))).at(-1)
  if (!last) return ws
  let out = ws
  for (let n = 1; n <= SPLITTER_CHANNELS; n++) {
    const dest = cablesFrom(out, `${last.id}:B${n}`)[0]?.to
    if (!dest && !cableInto(out, `${last.id}:IN${n}`)) continue
    if (dest) out = disconnect(out, dest)
    out = plugIf(out, `${last.id}:B${n}`, `${splitter.id}:IN${n}`)
    if (dest) out = plugIf(out, `${splitter.id}:A${n}`, dest)
    out = plugIf(out, `${splitter.id}:B${n}`, inputFor(out, target, n))
  }
  return out
}

const SPLITTER_CHANNELS = 32

/**
 * Splitter zorunluysa (`needsSplitter`) eksik olanlar eklenir. Boş splitter'lar kaynağı devralır (`feedChannel`);
 * yalnız kaynağın kabloları kendiliğinden takılmış hâldeyse (her biri bir Rio'nun ya da X32'nin IN n'ine). Kaynak
 * zaten splitter'dan geçiyorsa yeni mikser zincirin sonuna eklenir. Elle taşınmış kablolar yerinde kalır.
 */
function shareSource(ws: Workspace): Workspace {
  const targets = sourceTargets(ws)
  if (targets.length < 2) return ws
  let out = ws
  while (splittersOf(out).length < targets.length - 1) out = addSplitter(out)
  const outs = sourceOutputs(out)
  const chain = splittersOf(out)
  const empty = chain.filter((s) => !hasCables(out, s.id))
  const sourceCables = out.cables.filter((c) => isSourceEnd(c.from))
  const auto = (to: string) => /^IN\d+$/.test(to.slice(to.indexOf(':') + 1)) && targets.flat().some((d) => to.startsWith(`${d.id}:`))
  if (outs.length && empty.length >= targets.length - 1 && sourceCables.every((c) => auto(c.to))) {
    out = { ...out, cables: out.cables.filter((c) => !isSourceEnd(c.from)) }
    outs.slice(0, SPLITTER_CHANNELS).forEach((from, i) => { out = feedChannel(out, from, i + 1, empty, targets) })
    return out
  }
  for (const t of targets) {
    const spare = splittersOf(out).find((s) => !hasCables(out, s.id))
    if (spare && !isFed(out, t)) out = extendChain(out, spare, t)
  }
  // Kaynak değişti: splitter'dan sonrası takılı, yeni kaynak splitter'ın girişlerine gelir
  if (!sourceCables.length) outs.slice(0, SPLITTER_CHANNELS).forEach((from, i) => { out = feedChannel(out, from, i + 1, chain, targets) })
  return out
}

/** Splitter çıkarken kaynağı onun gittiği yerlere (zincirdeki öbür splitter üzerinden) bağlı bırakır. */
function bypassSplitter(ws: Workspace, id: string): Workspace {
  let out = ws
  for (let n = 1; n <= SPLITTER_CHANNELS; n++) {
    const from = cableInto(ws, `${id}:IN${n}`)?.from
    const dests = ['A', 'B'].flatMap((o) => cablesFrom(ws, `${id}:${o}${n}`).map((c) => c.to))
    if (!from || !dests.length) continue
    for (const to of [`${id}:IN${n}`, ...dests]) out = disconnect(out, to)
    const next = dests.find((d) => isSplitterEnd(ws, d)) ?? dests[0]
    out = plugIf(out, from, next)
    const other = dests.find((d) => d !== next)
    const via = /^(.*):IN(\d+)$/.exec(next)
    if (!other || !via || !isSplitterEnd(ws, next)) continue
    const free = ['A', 'B'].map((o) => `${via[1]}:${o}${via[2]}`).find((e) => !cablesFrom(out, e).length)
    if (free) out = plugIf(out, free, other)
  }
  return out
}

/** Bu kaynak çıkışlarını boş Rio girişlerine sırayla takar. */
function plugInOrder(ws: Workspace, outs: string[]): Workspace {
  let out = ws
  const free = rioInputs(ws).filter((e) => !cableInto(ws, e))
  for (const from of outs) {
    const to = free.shift()
    if (!to) break
    const r = connect(out, from, to)
    if (r.ok) out = r.ws
  }
  return out
}

/**
 * Seçili kaynağın hiç kablosu yoksa kanalları ilk Rio'nun (Rio yoksa X32'nin) girişlerine sırayla takılır. Sitenin
 * sesleri: CH k → IN k; küçük rack'e (Rio1608-D, Ri8-D) sığmayanlar sonraki Rio'ya. Yüklediğim sesler: boş girişlere sırayla, ilk Rio
 * dolunca sonraki Rio'ya. Kullanıcının taşıdığı kablolara dokunulmaz.
 */
export function wireSource(ws: Workspace): Workspace {
  if (ws.cables.some((c) => isSourceEnd(c.from))) return ws
  if ((ws.sources.includes('upload') || ws.sources.includes('daw')) && !ws.sources.includes('builtin')) return plugInOrder(ws, sourceOutputs(ws))
  if (!ws.sources.includes('builtin')) return ws
  const rio = inputDevices(ws)[0]
  if (!rio) return ws
  let out = ws
  for (const j of deviceType('builtin').jacks) {
    const r = connect(out, `${SOURCE_DEVICE_ID}:${j.id}`, `${rio.id}:IN${j.id.slice(2)}`)
    if (r.ok) out = r.ws
  }
  return plugInOrder(out, sourceOutputs(out).filter((from) => !cablesFrom(out, from).length))
}

/** Yüklenen kanallar listenin sonuna eklenir; kaynak seçiliyse boş Rio girişlerine sırayla takılır. */
export function addUploads(ws: Workspace, list: UploadChannel[]): Workspace {
  const have = ws.uploads ?? []
  const fresh = list.filter((c) => !have.some((x) => x.id === c.id))
  const next = { ...ws, uploads: [...have, ...fresh] }
  if (!sourceDevices(next).some((d) => d.id === UPLOAD_DEVICE_ID)) return next
  const ends = fresh.map((c) => `${UPLOAD_DEVICE_ID}:${c.id}`)
  let out = shareSource(next)
  const targets = sourceTargets(out)
  if (targets.length > 1) {
    const chain = splittersOf(out)
    for (const from of ends) {
      if (cablesFrom(out, from).length) continue
      for (let n = 1; n <= SPLITTER_CHANNELS; n++) {
        if (!channelFree(out, chain, n)) continue
        out = feedChannel(out, from, n, chain, targets)
        break
      }
    }
  }
  return plugInOrder(out, ends.filter((from) => !cablesFrom(out, from).length))
}

/** Kanal listeden çıkar, kablosu düşer. */
export function removeUpload(ws: Workspace, id: string): Workspace {
  const from = `${UPLOAD_DEVICE_ID}:${id}`
  return { ...ws, uploads: (ws.uploads ?? []).filter((c) => c.id !== id), cables: ws.cables.filter((c) => c.from !== from) }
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

/** Elle bozulmuş kayıt: sınırı aşan cihazlar (ve kabloları) düşer; ilk eklenenler kalır. */
export function dropOverLimit(ws: Workspace): Workspace {
  let kept: Workspace = { ...ws, devices: [] }
  const gone: string[] = []
  for (const d of ws.devices) {
    if (findDeviceType(d.type) && limitFor(kept, d.type)) gone.push(d.id)
    else kept = { ...kept, devices: [...kept.devices, d] }
  }
  if (!gone.length) return ws
  const of = (end: string) => gone.includes(end.slice(0, end.indexOf(':')))
  const deviceState = ws.deviceState && Object.fromEntries(Object.entries(ws.deviceState).filter(([id]) => !gone.includes(id)))
  return { ...kept, cables: ws.cables.filter((c) => !of(c.from) && !of(c.to)), ...(deviceState ? { deviceState } : {}) }
}

/** Eski kayıtları bugünkü biçime getirir: kaynak listesi yoksa ekler, eski band cihazını "sitenin sesleri" kaynağına çevirir. */
export function normalizeWorkspace(ws: Workspace): Workspace {
  const bands = ws.devices.filter((d) => d.type === LEGACY_BAND).map((d) => `${d.id}:`)
  let out = dropOverLimit(dropRetired(ws))
  if (!Array.isArray(ws.sources) || bands.length > 0) {
    const sources = Array.isArray(ws.sources) ? ws.sources.filter((k) => SOURCE_KINDS.includes(k)) : []
    out = {
      ...ws,
      devices: ws.devices.filter((d) => d.type !== LEGACY_BAND),
      cables: ws.cables.filter((c) => !bands.some((b) => c.from.startsWith(b) || c.to.startsWith(b))),
      sources: bands.length && !sources.includes('builtin') ? SOURCE_KINDS.filter((k) => k === 'builtin' || sources.includes(k)) : sources,
    }
  }
  const sources = withoutSoonSources(out.sources)
  if (sources !== out.sources) out = { ...out, sources }
  // İkisi birlikte seçilmez: sitenin sesleri kalır.
  // Only one of the exclusive sources (the first in EXCLUSIVE's order) stays.
  const first = EXCLUSIVE.find((k) => out.sources.includes(k))
  if (first && out.sources.some((k) => k !== first && EXCLUSIVE.includes(k)))
    out = { ...out, sources: out.sources.filter((k) => k === first || !EXCLUSIVE.includes(k)) }
  // Sinyal kuralına aykırı eski kablolar (Rio'dan Rio'ya…), seçili olmayan kaynağın ve listede olmayan kanalın kabloları düşer.
  const known = (e: string) => categoryOf(out, e) !== undefined
  const cables = out.cables.filter((c) => (isSourceEnd(c.from) ? !!findJack(out, c.from) : true) && (!known(c.from) || !known(c.to) || feeds(out, c.from, c.to)))
  if (cables.length !== out.cables.length) out = { ...out, cables }
  // İki mikserli eski kayıt bırakıldığı gibi açılır: yalnız Rio ile X32 arasındaki splitter tamamlanır (11 Aralık 2026)
  const complete = mixerCount(out) > 2 || (stageboxes(out).length > 0 && directMixers(out).length === 1 && !splittersOf(out).some((s) => hasCables(out, s.id)))
  return withUnits(wireSource(complete ? shareSource(out) : out))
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
  if (isRequiredSplitter(ws, deviceId)) return ws
  if (ws.devices.some((d) => d.id === deviceId && d.type === SPLITTER)) ws = bypassSplitter(ws, deviceId)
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
  return jacksOf(ws, device).find((j) => j.id === end.slice(i + 1))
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
  // splitter'dan splitter'a, ama kendine değil
  return !!a && !!b && FEEDS[a].includes(b) && from.slice(0, from.indexOf(':')) !== to.slice(0, to.indexOf(':'))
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
