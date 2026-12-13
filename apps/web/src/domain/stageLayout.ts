/**
 * Sahnenin yerleşimi, metre cinsinden (sahne tasarımı §5.2, §5.3). Konumlar saklanmaz: aynı çalışma alanı her
 * zaman aynı düzeni verir, sahne cihaz eklendikçe kurallarla büyür. Eksenler: x sağa (seyirciden bakınca),
 * y seyirciye doğru; sahnenin ön kenarı y = 0, arka duvar y = −DEPTH. Yön (`facing`, radyan): 0 seyirciye,
 * π/2 sağa (+x), π sahnenin arkasına, −π/2 sola.
 */
import { findDeviceType } from './catalog'
import { sideOf, stageOf, SUB_BOXES } from './stage'
import type { Workspace } from './workspace'

export interface Pt { x: number; y: number }
export type ItemKind = 'pa' | 'sub' | 'sidefill' | 'wedge' | 'iem' | 'tx' | 'rio' | 'splitter' | 'mixer' | 'riser'
export interface StageItem {
  id: string
  deviceId?: string
  kind: ItemKind
  at: Pt
  facing: number
  /** Dizideki kutular (sub). */
  boxes?: Pt[]
  /** Ters çevrilmiş kutuların sırası (cardioid, alttan). */
  reversed?: number[]
  /** Asılı (line array). */
  flown?: boolean
}
/** Dinleyenin durabildiği yer: 'foh', 'side' ya da bir wedge/IEM kimliği. */
export interface Spot { id: string; at: Pt; facing: number }
export interface Layout { width: number; depth: number; items: StageItem[]; spots: Spot[]; bounds: { minX: number; maxX: number; minY: number; maxY: number } }

export const DEPTH = 8
/** Bir müzisyen yerinin istenen genişliği. */
export const SLOT = 1.6
/** Sahne en kalabalıkken bile iki wedge arası. */
export const MIN_GAP = 1.3
export const MIN_WIDTH = 10
export const MAX_WIDTH = 24
export const WEDGE_Y = -0.8
export const MUSICIAN_Y = -1.8
export const IEM_Y = -2.6
const BOX_GAP = 1.8
export const FOH: Pt = { x: 0, y: 18 }

const BACK = Math.PI
const RIGHT = Math.PI / 2
const LEFT = -Math.PI / 2

/** n yeri sahnenin iç genişliğine eşit aralıkla dağıtır. */
function spread(n: number, width: number): number[] {
  const inner = width - 2
  return Array.from({ length: n }, (_, i) => round(-inner / 2 + (inner * (i + 0.5)) / n))
}

const round = (v: number) => Math.round(v * 1000) / 1000

export function stageWidth(ws: Workspace): number {
  const order = stageOf(ws).order
  const kinds = order.map((id) => ws.devices.find((d) => d.id === id)?.type)
  const wedges = kinds.filter((t) => t === 'wedge').length
  const iems = kinds.filter((t) => t === 'iem' || t === 'tonmeister').length
  return Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, round(Math.max(wedges, iems) * SLOT + 2)))
}

export function layoutStage(ws: Workspace): Layout {
  const stage = stageOf(ws)
  const width = stageWidth(ws)
  const half = width / 2
  const items: StageItem[] = []
  const spots: Spot[] = [
    { id: 'foh', at: FOH, facing: BACK },
    { id: 'side', at: { x: -(half + 2.5), y: -2 }, facing: RIGHT },
  ]
  const monX = -(half + 3.5)

  // ön sıra wedge'ler, ikinci sıra IEM'ler (stage.order sırasıyla)
  const typeOf = (id: string) => ws.devices.find((d) => d.id === id)?.type
  const wedges = stage.order.filter((id) => typeOf(id) === 'wedge')
  const iems = stage.order.filter((id) => typeOf(id) === 'iem' || typeOf(id) === 'tonmeister')
  const wx = spread(wedges.length, width)
  const ix = spread(iems.length, width)
  wedges.forEach((id, i) => items.push({ id, deviceId: id, kind: 'wedge', at: { x: wx[i], y: WEDGE_Y }, facing: BACK }))
  iems.forEach((id, i) => {
    items.push({ id, deviceId: id, kind: 'iem', at: { x: ix[i], y: IEM_Y }, facing: 0 })
    items.push({ id: `tx:${id}`, deviceId: id, kind: 'tx', at: { x: monX, y: round(-3.4 - i * 0.18) }, facing: RIGHT })
  })
  for (const id of stage.order) {
    const it = items.find((x) => x.id === id)!
    spots.push({ id, at: it.kind === 'wedge' ? { x: it.at.x, y: MUSICIAN_Y } : it.at, facing: 0 })
  }

  // kanatlar: PA, side fill, sub yığınları; her tarafın fazlası (eski projeler) dışarı doğru
  const perSide = new Map<string, number>()
  const nextOnSide = (type: string, side: string) => {
    const k = `${type}/${side}`
    const n = perSide.get(k) ?? 0
    perSide.set(k, n + 1)
    return n
  }
  const subs = stage.subs
  const sides = SUB_BOXES[subs.kind].sides
  for (const d of ws.devices) {
    const side = sideOf(ws, d.id)
    const sign = side === 'R' ? 1 : -1
    if (d.type === 'pa') {
      const k = nextOnSide('pa', side)
      items.push({ id: d.id, deviceId: d.id, kind: 'pa', at: { x: sign * (half + 1.5 + k * 1.2), y: -1 }, facing: 0, flown: stage.pa === 'array' })
    } else if (d.type === 'sidefill') {
      const k = nextOnSide('sidefill', side)
      items.push({ id: d.id, deviceId: d.id, kind: 'sidefill', at: { x: sign * (half + 0.6 + k * 0.9), y: -3 }, facing: sign < 0 ? RIGHT : LEFT })
    } else if (d.type === 'sub') {
      const k = nextOnSide('sub', side === 'C' ? 'C' : side)
      if (sides === 1 && k === 0) {
        const n = subs.boxes
        const boxes = subs.kind === 'endfire'
          ? Array.from({ length: n }, (_, i) => ({ x: 0, y: round(0.8 + i * 0.9) }))
          : Array.from({ length: n }, (_, i) => ({ x: round((i - (n - 1) / 2) * 0.8), y: 0.8 }))
        items.push({ id: d.id, deviceId: d.id, kind: 'sub', at: boxes[0], facing: 0, boxes })
      } else if (sides === 2 && k === 0 && side !== 'C') {
        const at = { x: sign * (half + 1.5), y: -1 }
        const n = subs.boxes / 2
        items.push({ id: d.id, deviceId: d.id, kind: 'sub', at, facing: 0, boxes: Array.from({ length: n }, () => at), ...(subs.kind === 'cardioid' && { reversed: [1] }) })
      } else {
        // fazladan sub (eski proje ya da dizilime uymayan): yanına tek kutu
        const s = side === 'C' ? (k % 2 ? 1 : -1) : sign
        const at = { x: s * (half + 2.7 + k * 0.8), y: -1 }
        items.push({ id: d.id, deviceId: d.id, kind: 'sub', at, facing: 0, boxes: [at] })
      }
    }
  }

  // eski projelerde sırada olmayan wedge/IEM'ler (stage.order onları tutmuyorsa) ön kenarın dışında
  let extra = 0
  for (const d of ws.devices) {
    if ((d.type === 'wedge' || d.type === 'iem' || d.type === 'tonmeister') && !items.some((i) => i.deviceId === d.id)) {
      items.push({ id: d.id, deviceId: d.id, kind: d.type === 'wedge' ? 'wedge' : 'iem', at: { x: round(half + 0.6), y: round(-5 + extra * 0.7) }, facing: BACK })
      extra++
    }
  }

  // mikserler: ilki FOH'ta, ikincisi monitör dünyasında
  const mixers = ws.devices.filter((d) => findDeviceType(d.type)?.category === 'mixer')
  mixers.forEach((d, i) => items.push({ id: d.id, deviceId: d.id, kind: 'mixer', at: i === 0 ? { x: FOH.x, y: FOH.y - 0.8 } : { x: monX, y: -1 + (i - 1) * 1.2 }, facing: i === 0 ? BACK : RIGHT }))

  // stage box'lar ve splitter'lar arka duvarın önünde, iki köşeden içeri doğru
  // a label is about 1.6 m wide at the back line: boxes stand that far apart so names don't overlap
  const boxes = ws.devices.filter((d) => ['stagebox', 'splitter'].includes(findDeviceType(d.type)?.category ?? ''))
  boxes.forEach((d, i) => {
    const sign = i % 2 ? 1 : -1
    items.push({
      id: d.id, deviceId: d.id, kind: findDeviceType(d.type)?.category === 'splitter' ? 'splitter' : 'rio',
      at: { x: round(sign * (half - 0.8 - Math.floor(i / 2) * BOX_GAP)), y: -DEPTH + 0.5 }, facing: 0,
    })
  })

  items.push({ id: 'riser', kind: 'riser', at: { x: 0, y: -DEPTH + 2.6 }, facing: 0 })
  // çizim sırası: arkadakiler önce (eğik görünümde öndekiler üstte kalır)
  items.sort((a, b) => a.at.y - b.at.y)

  const xs = [...items.map((i) => i.at.x), ...spots.map((s) => s.at.x), -half, half]
  const ys = [...items.flatMap((i) => [i.at.y, ...(i.boxes ?? []).map((b) => b.y)]), ...spots.map((s) => s.at.y), -DEPTH]
  return { width, depth: DEPTH, items, spots, bounds: { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) } }
}

/**
 * Kablonun yerdeki yolu: çıkışın olduğu cihazdan (Rio, splitter, mikser) hedefin tarafındaki kenar şeridine,
 * şeritten hedefin sırasının hemen arkasına, oradan hedefe. `lane`: aynı şeritte kaçıncı kablo (demet).
 * IEM'in kablosu monitör dünyasındaki vericiye gider.
 */
export function cablePath(layout: Layout, fromDevice: string, toDevice: string, lane = 0): Pt[] {
  const host = layout.items.find((i) => i.deviceId === fromDevice && ['rio', 'splitter', 'mixer'].includes(i.kind))
  const target = layout.items.find((i) => i.deviceId === toDevice && i.kind === 'tx') ?? layout.items.find((i) => i.deviceId === toDevice)
  if (!host || !target) return []
  const A = host.at
  const B = target.at
  const side = B.x < 0 || (B.x === 0 && A.x <= 0) ? -1 : 1
  const off = lane * 0.09
  const laneX = round(side * (layout.width / 2 + 0.35 + off))
  // hedef sahnenin içindeyse sırasının arkasından yaklaşır, değilse kendi hizasından
  const onStage = Math.abs(B.x) < layout.width / 2 && B.y <= 0
  const approachY = round(onStage ? B.y - 0.4 - off : B.y)
  const pts: Pt[] = [A, { x: laneX, y: A.y }, { x: laneX, y: approachY }, { x: B.x, y: approachY }, B]
  // ardışık aynı noktaları at
  return pts.filter((p, i) => i === 0 || p.x !== pts[i - 1].x || p.y !== pts[i - 1].y)
}
