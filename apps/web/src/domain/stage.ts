/**
 * Sahne (tasarım `docs/superpowers/specs/2026-12-13-sahne-design.md`): PA, sub, side fill, wedge ve IEM'in sahnedeki
 * düzeni. Cihazlar ve kablolar `ws.devices`/`ws.cables`'ta kalır; burada yalnız kullanıcının seçtikleri durur
 * (PA türü, sub dizilimi, wedge/IEM sırası, durduğu yer). Konumlar saklanmaz: `stageLayout.ts` hesaplar.
 * Eklenen hiçbir şey kabloyla gelmez (Mert, 13 Aralık 2026: kabloyu kullanıcı çeker).
 */
import { deviceType, findDeviceType } from './catalog'
import { listenOf, type Side } from './listen'
import { addDevice, removeDevice, type Device, type Workspace } from './workspace'

export type SubKind = 'stacks' | 'center' | 'endfire' | 'cardioid'
export interface SubArray { kind: SubKind; boxes: number }
/** point: zemine konan kutu (sub'ların üstünde) · array: asılı line array. */
export type PaKind = 'point' | 'array'

export interface Stage {
  pa: PaKind
  subs: SubArray
  /** Wedge ve IEM yerlerinin soldan sağa sırası (cihaz kimlikleri). */
  order: string[]
  /** Dinleyenin durduğu yer: 'foh', 'side' (yan sahne) ya da bir wedge/IEM kimliği. */
  at: string
  /** Durduğun IEM yerinde IEM kulakta mı (yalnız o duyulur). */
  ears?: boolean
  /** Kuşbakışı plan açık mı. */
  plan?: boolean
}

export type StageKind = 'pa' | 'sub' | 'sidefill' | 'wedge' | 'iem' | 'tonmeister'
export const STAGE_TYPES: readonly StageKind[] = ['pa', 'sub', 'sidefill', 'wedge', 'iem', 'tonmeister']
export const SUB_KINDS: readonly SubKind[] = ['stacks', 'center', 'endfire', 'cardioid']
export const PA_KINDS: readonly PaKind[] = ['point', 'array']

/** Dizilimin kutu aralığı ve kaç tarafı (giriş) olduğu (tasarım §6.2). */
export const SUB_BOXES: Record<SubKind, { min: number; max: number; sides: 1 | 2 }> = {
  stacks: { min: 2, max: 8, sides: 2 },
  center: { min: 2, max: 8, sides: 1 },
  endfire: { min: 2, max: 4, sides: 1 },
  cardioid: { min: 6, max: 8, sides: 2 },
}

export const STAGE_LIMITS = { wedge: 16, subBoxes: 8 } as const

const PAIRS = ['pa', 'sidefill']
const SLOTTED = ['wedge', 'iem', 'tonmeister']

export function isStageType(type: string): boolean {
  return (STAGE_TYPES as readonly string[]).includes(type)
}

const ofType = (ws: Workspace, type: string) => ws.devices.filter((d) => d.type === type)
const slotted = (ws: Workspace) => ws.devices.filter((d) => SLOTTED.includes(d.type)).map((d) => d.id)

/** Dizilimin kutu sayısını aralığa sokar; iki taraflıda kutular eşit bölünür. */
export function clampSubs(subs: SubArray): SubArray {
  const r = SUB_BOXES[subs.kind]
  let boxes = Math.max(r.min, Math.min(r.max, Math.round(subs.boxes) || r.min))
  if (r.sides === 2 && boxes % 2) boxes = Math.min(r.max, boxes + 1)
  return { kind: subs.kind, boxes }
}

/** Kayıtlı sahne ya da eski projeler için açılış (tasarım §10). */
export function stageOf(ws: Workspace): Stage {
  if (ws.stage) {
    // sırada olmayan (başka yoldan eklenen) wedge/IEM sona, artık olmayanlar dışarı
    const have = slotted(ws)
    const s = ws.stage
    if (s.order.length === have.length && s.order.every((id) => have.includes(id))) return s
    const kept = s.order.filter((id) => have.includes(id))
    return { ...s, order: [...kept, ...have.filter((id) => !kept.includes(id))] }
  }
  const subs = ofType(ws, 'sub').length
  return { pa: 'point', subs: clampSubs({ kind: 'stacks', boxes: subs || 2 }), order: slotted(ws), at: 'foh' }
}

function withStage(ws: Workspace, patch: Partial<Stage>): Workspace {
  return { ...ws, stage: { ...stageOf(ws), ...patch } }
}

/** Dosyadan ya da veritabanından gelen sahne; bozuksa undefined (açılış kullanılır). */
export function parseStage(x: unknown, ws: Workspace): Stage | undefined {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return undefined
  const { pa, subs, order, at, ears, plan } = x as Record<string, unknown>
  if (!PA_KINDS.includes(pa as PaKind) || !subs || typeof subs !== 'object') return undefined
  const { kind, boxes } = subs as Record<string, unknown>
  if (!SUB_KINDS.includes(kind as SubKind) || typeof boxes !== 'number') return undefined
  const have = slotted(ws)
  const kept = Array.isArray(order) ? order.filter((id, i): id is string => typeof id === 'string' && have.includes(id) && order.indexOf(id) === i) : []
  const spot = typeof at === 'string' && (at === 'foh' || at === 'side' || have.includes(at)) ? at : 'foh'
  return {
    pa: pa as PaKind,
    subs: clampSubs({ kind: kind as SubKind, boxes }),
    order: [...kept, ...have.filter((id) => !kept.includes(id))],
    at: spot,
    ...(ears === true && { ears: true }),
    ...(plan === true && { plan: true }),
  }
}

/** Kaç tane eklenebilir: çiftler ve sub bir kez; wedge ve IEM katalog sınırına kadar. */
export function canAddStage(ws: Workspace, kind: StageKind): boolean {
  if (kind === 'pa' || kind === 'sidefill' || kind === 'sub') return ofType(ws, kind).length === 0
  return addDevice(ws, kind).ok
}

function relabel(ws: Workspace, id: string, label: string): Workspace {
  return { ...ws, devices: ws.devices.map((d) => (d.id === id ? { ...d, label } : d)) }
}

function setSides(ws: Workspace, sides: Record<string, Side>): Workspace {
  const l = listenOf(ws)
  return { ...ws, listen: { ...l, side: { ...l.side, ...sides } } }
}

/** Bir tane ekler ve adını verir; sınırda null. */
function addOne(ws: Workspace, type: string, label?: string): { ws: Workspace; id: string } | null {
  const r = addDevice(ws, type)
  if (!r.ok) return null
  return { ws: label ? relabel(r.ws, r.device.id, label) : r.ws, id: r.device.id }
}

/** L/R çifti (PA, side fill, iki taraflı sub dizisi). */
function addPair(ws: Workspace, type: string, name: string): Workspace {
  const a = addOne(ws, type, `${name} L`)
  if (!a) return ws
  const b = addOne(a.ws, type, `${name} R`)
  if (!b) return ws
  return setSides(b.ws, { [a.id]: 'L', [b.id]: 'R' })
}

/**
 * Sahneye ekler (tasarım §6.1): PA ve side fill L/R çifti, sub dizilimine göre bir ya da iki giriş, wedge ve IEM
 * birer tane (sıranın sonuna). Sınırdaysa aynı çalışma alanı döner.
 */
export function addStageItem(ws: Workspace, kind: StageKind, opt: { pa?: PaKind; subs?: SubArray } = {}): Workspace {
  if (!canAddStage(ws, kind)) return ws
  const name = deviceType(kind).name
  if (kind === 'pa') return withStage(addPair(ws, 'pa', name), { pa: opt.pa ?? stageOf(ws).pa })
  if (kind === 'sidefill') return addPair(ws, 'sidefill', name)
  if (kind === 'sub') {
    const subs = clampSubs(opt.subs ?? stageOf(ws).subs)
    if (SUB_BOXES[subs.kind].sides === 2) return withStage(addPair(ws, 'sub', name), { subs })
    const one = addOne(ws, 'sub', name)
    return one ? withStage(setSides(one.ws, { [one.id]: 'C' }), { subs }) : ws
  }
  const one = addOne(ws, kind)
  if (!one) return ws
  const order = stageOf(ws).order
  return withStage(one.ws, { order: [...order, one.id] })
}

/** Sahneden çıkarır: çiftin ikisi ve sub dizisinin bütün girişleri birlikte gider, kablolarıyla. */
export function removeStageItem(ws: Workspace, deviceId: string): Workspace {
  const d = ws.devices.find((x) => x.id === deviceId)
  if (!d) return ws
  const group = PAIRS.includes(d.type) || d.type === 'sub' ? ofType(ws, d.type) : [d]
  return group.reduce((w, g) => removeDevice(w, g.id), ws)
}

/** `removeDevice`'ın sahne kısmı: sıradan düşer, orada duruluyorsa FOH'a dönülür. */
export function forgetInStage(ws: Workspace, deviceId: string): Workspace {
  if (!ws.stage) return ws
  const s = ws.stage
  if (!s.order.includes(deviceId) && s.at !== deviceId) return ws
  return { ...ws, stage: { ...s, order: s.order.filter((id) => id !== deviceId), ...(s.at === deviceId && { at: 'foh', ears: undefined }) } }
}

/**
 * Sub dizilimini değiştirir. İki girişten bire inince `Sub L`'nin kablosu kalan `Sub`'da kalır, `Sub R` kablosuyla
 * çıkar; birden ikiye çıkınca yeni `Sub R` kablosuz eklenir (tasarım §6.1).
 */
export function setSubArray(ws: Workspace, subs: SubArray): Workspace {
  const next = clampSubs(subs)
  const list = ofType(ws, 'sub')
  const name = deviceType('sub').name
  let out = withStage(ws, { subs: next })
  if (!list.length) return out
  const sides = SUB_BOXES[next.kind].sides
  const [first, ...rest] = list
  if (sides === 1) {
    out = rest.reduce((w, d) => removeDevice(w, d.id), out)
    return setSides(relabel(out, first.id, name), { [first.id]: 'C' })
  }
  out = relabel(out, first.id, `${name} L`)
  out = setSides(out, { [first.id]: 'L' })
  if (rest.length) return setSides(relabel(out, rest[0].id, `${name} R`), { [rest[0].id]: 'R' })
  const b = addOne(out, 'sub', `${name} R`)
  return b ? setSides(b.ws, { [b.id]: 'R' }) : out
}

export function setPaKind(ws: Workspace, pa: PaKind): Workspace {
  return withStage(ws, { pa })
}

/** Wedge ya da IEM yerini sıranın `toIndex`'ine taşır (sınırlara sıkıştırılır). */
export function moveSlot(ws: Workspace, deviceId: string, toIndex: number): Workspace {
  const order = stageOf(ws).order
  if (!order.includes(deviceId)) return ws
  const rest = order.filter((id) => id !== deviceId)
  rest.splice(Math.max(0, Math.min(toIndex, rest.length)), 0, deviceId)
  return withStage(ws, { order: rest })
}

export function setStandAt(ws: Workspace, at: string): Workspace {
  const ok = at === 'foh' || at === 'side' || stageOf(ws).order.includes(at)
  return withStage(ws, { at: ok ? at : 'foh', ears: undefined })
}

export function setEars(ws: Workspace, on: boolean): Workspace {
  return withStage(ws, { ears: on || undefined })
}

export function setPlan(ws: Workspace, on: boolean): Workspace {
  return withStage(ws, { plan: on || undefined })
}

/** Hoparlörün tarafı: elle verilen (listen.side), yoksa tek numaralı sol, çift sağ; tek girişli sub ortada. */
export function sideOf(ws: Workspace, deviceId: string): Side {
  const set = listenOf(ws).side[deviceId]
  if (set) return set
  const d = ws.devices.find((x) => x.id === deviceId)
  if (!d) return 'C'
  if (d.type === 'sub' && SUB_BOXES[stageOf(ws).subs.kind].sides === 1) return 'C'
  return Number(/-(\d+)$/.exec(d.id)?.[1] ?? 1) % 2 ? 'L' : 'R'
}

/** Sahnede çizilen cihazlar (kategori hoparlör ya da IEM). */
export function stageDevices(ws: Workspace): Device[] {
  return ws.devices.filter((d) => isStageType(d.type) && !!findDeviceType(d.type))
}
