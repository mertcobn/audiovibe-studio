/**
 * Sahnede durduğun yerden dinlemek (sahne tasarımı §8): her ses veren cihaz uzaklığına, sana göre yönüne,
 * arkası mı önü mü olduğuna ve sub diziliminin sahneye ne kadar bas verdiğine göre sol/sağ kazanç alır.
 * Sayılar bir site tahmini (TODO(verify)); hepsi bu dosyanın başında. Gecikme yok (motor bir kazanç tablosu).
 */
import type { Listener } from '@audiovibe/engine'
import { listenerInputs, listenOf } from './listen'
import { stageOf, type SubKind } from './stage'
import { layoutStage, type Layout, type Pt, type Spot, type StageItem } from './stageLayout'
import type { Workspace } from './workspace'

/** Sub diziliminin sahneye (yanına ve arkasına) verdiği bas, FOH'a göre (tasarım §6.2). TODO(verify) */
export const SUB_STAGE_DB: Record<SubKind, number> = { stacks: 0, center: -3, endfire: -12, cardioid: -15 }
/** Hoparlörün arkasında durmak. TODO(verify) */
export const BEHIND_DB = -10
/** PA'nın sahnenin içine düşen sesi (kutular seyirciye bakar, sahne kenarı dışında kalır). TODO(verify) */
export const PA_ONSTAGE_DB = -12
/** Türün kendi seviyesi: PA ve sub salonu doldurur, wedge yakına çalar. TODO(verify) */
export const LEVEL_DB: Record<string, number> = { pa: 12, sub: 12, sidefill: 6, wedge: 0 }

const fromDb = (db: number) => 10 ** (db / 20)
const SPEAKERS = ['pa', 'sub', 'sidefill', 'wedge']

export function setRoom(ws: Workspace): Workspace {
  return { ...ws, listen: { ...listenOf(ws), hear: 'room' } }
}

/** Durulan yer; artık olmayan bir yer FOH olur. */
function spotOf(layout: Layout, at: string): Spot {
  return layout.spots.find((s) => s.id === at) ?? layout.spots[0]
}

const onStage = (s: Spot) => s.id !== 'foh'

/** Kutuların ortası (dizideki sub'lar tek bir kaynak gibi). */
function centre(item: StageItem): Pt {
  const b = item.boxes?.length ? item.boxes : [item.at]
  return { x: b.reduce((a, p) => a + p.x, 0) / b.length, y: b.reduce((a, p) => a + p.y, 0) / b.length }
}

function rawGain(ws: Workspace, item: StageItem, type: string, spot: Spot): { g: number; pos: Pt } {
  const pos = centre(item)
  const vx = spot.at.x - pos.x
  const vy = spot.at.y - pos.y
  const dist = Math.max(1, Math.hypot(vx, vy))
  let db = LEVEL_DB[type] ?? 0
  if (type === 'sub') {
    if (onStage(spot)) db += SUB_STAGE_DB[stageOf(ws).subs.kind]
  } else if (type === 'pa' && onStage(spot)) {
    db += PA_ONSTAGE_DB
  } else {
    // önünde mi: hoparlörün baktığı yön ile hoparlörden sana giden yön
    const front = Math.sin(item.facing) * vx + Math.cos(item.facing) * vy
    if (front < 0) db += BEHIND_DB
  }
  return { g: fromDb(db) / dist, pos }
}

/** Eşit güçlü pan: sana göre sağdaki hoparlör sağ kulağa. */
function pan(spot: Spot, pos: Pt): [number, number] {
  const vx = pos.x - spot.at.x
  const vy = pos.y - spot.at.y
  const len = Math.hypot(vx, vy)
  if (len < 1e-6) return [Math.SQRT1_2, Math.SQRT1_2]
  const p = (-Math.cos(spot.facing) * vx + Math.sin(spot.facing) * vy) / len
  const a = ((p + 1) * Math.PI) / 4
  return [Math.cos(a), Math.sin(a)]
}

/**
 * Durulan yerde (`at`) her hoparlörün sol/sağ kazancı. En yüksek olan 1 olur, böylece nerede durursan dur ses
 * kısılmaz; aradaki farklar kalır.
 */
export function speakerGains(ws: Workspace, at: string): Map<string, [number, number]> {
  const layout = layoutStage(ws)
  const spot = spotOf(layout, at)
  const raw: { id: string; g: number; pos: Pt }[] = []
  for (const item of layout.items) {
    const d = item.deviceId && ws.devices.find((x) => x.id === item.deviceId)
    if (!d || !SPEAKERS.includes(d.type) || item.kind === 'tx') continue
    raw.push({ id: d.id, ...rawGain(ws, item, d.type, spot) })
  }
  const top = Math.max(0, ...raw.map((r) => r.g))
  const out = new Map<string, [number, number]>()
  for (const r of raw) {
    const [l, rr] = pan(spot, r.pos)
    const k = top ? r.g / top : 0
    out.set(r.id, [l * k, rr * k])
  }
  return out
}

/**
 * Durduğun yerden duyulanlar: kablosu olan bütün hoparlörler kendi kazancıyla. Bir IEM yerindeysen ve IEM
 * kulaktaysa yalnız o IEM duyulur (bugünkü kural).
 */
export function roomListeners(ws: Workspace, mixerId?: string): Listener[] {
  const stage = stageOf(ws)
  const inputs = listenerInputs(ws, mixerId)
  const worn = stage.ears && ws.devices.find((d) => d.id === stage.at && (d.type === 'iem' || d.type === 'tonmeister'))
  if (worn) {
    const ins = inputs(worn)
    return ins.some(Boolean) ? [{ place: 'ST', sub: false, inputs: ins, gains: [1, 1] }] : []
  }
  const gains = speakerGains(ws, stage.at)
  const out: Listener[] = []
  for (const d of ws.devices) {
    const g = gains.get(d.id)
    if (!g) continue
    const ins = inputs(d)
    if (!ins.some(Boolean)) continue
    out.push({ place: 'C', sub: d.type === 'sub', inputs: ins, gains: g })
  }
  return out
}
