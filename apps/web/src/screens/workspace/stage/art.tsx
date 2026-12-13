/**
 * Sahnedeki cihazların çizimleri (sahne tasarımı §4, §7). Her şey metre cinsinden kutulardan kurulur ve
 * `project` ile ekrana çevrilir: salondan bakışta önü, üstü ve kameraya dönük yanı çizilir; planda yukarıdan
 * dikdörtgen. Renkler yalnız `--stage-*` token'larından.
 */
import { memo } from 'react'
import { DEPTH, type Layout, type Pt, type StageItem } from '../../../domain/stageLayout'
import { project, ROOM_NEAR_Y, type ViewKind } from './project'

const pts = (list: { x: number; y: number }[]) => list.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

type Face = '+y' | '-y' | '+x' | '-x'
/** Hoparlörün baktığı yüz: 0 seyirciye (+y), π arkaya, π/2 sağa. */
export function faceOf(facing: number): Face {
  const f = ((facing % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)
  if (f < Math.PI / 4 || f > (7 * Math.PI) / 4) return '+y'
  if (f < (3 * Math.PI) / 4) return '+x'
  if (f < (5 * Math.PI) / 4) return '-y'
  return '-x'
}

interface BoxProps {
  view: ViewKind
  at: Pt
  /** Genişlik (x), derinlik (y), metre. */
  w: number
  d: number
  /** Alt ve üst yükseklik, metre. */
  h0: number
  h1: number
  /** Izgaranın olduğu yüz (hoparlörün önü); yoksa düz kutu. */
  grille?: Face
  fill?: string
  /** Kutunun önüne ince bir LED şeridi (rack cihazları). */
  leds?: number
}

/** Bir kutu: salondan bakışta görünen üç yüzü, planda üstten dikdörtgen. */
export function Box({ view, at, w, d, h0, h1, grille, fill = 'var(--stage-box)', leds = 0 }: BoxProps) {
  const P = (x: number, y: number, h: number) => project(view, { x, y }, h)
  const x0 = at.x - w / 2
  const x1 = at.x + w / 2
  const yF = at.y + d / 2
  const yB = at.y - d / 2
  if (view === 'plan') {
    const a = P(x0, yB, 0)
    const b = P(x1, yF, 0)
    const edge = grille && {
      '+y': [P(x0, yF, 0), P(x1, yF, 0)], '-y': [P(x0, yB, 0), P(x1, yB, 0)],
      '+x': [P(x1, yB, 0), P(x1, yF, 0)], '-x': [P(x0, yB, 0), P(x0, yF, 0)],
    }[grille]
    return (
      <g>
        <rect x={a.x} y={a.y} width={b.x - a.x} height={b.y - a.y} fill={fill} stroke="var(--stage-box-edge)" strokeWidth={1} />
        {edge && <line x1={edge[0].x} y1={edge[0].y} x2={edge[1].x} y2={edge[1].y} stroke="var(--stage-metal)" strokeWidth={3} />}
      </g>
    )
  }
  const front = [P(x0, yF, h0), P(x1, yF, h0), P(x1, yF, h1), P(x0, yF, h1)]
  const top = [P(x0, yF, h1), P(x1, yF, h1), P(x1, yB, h1), P(x0, yB, h1)]
  // the camera stands in the middle: a box on the right shows its left side, on the left its right side
  const sideX = at.x - w / 2 > 0.05 ? x0 : at.x + w / 2 < -0.05 ? x1 : null
  const side = sideX === null ? null : [P(sideX, yF, h0), P(sideX, yB, h0), P(sideX, yB, h1), P(sideX, yF, h1)]
  const sideFace: Face | null = sideX === null ? null : sideX === x0 ? '-x' : '+x'
  const inset = (q: { x: number; y: number }[], k: number) => {
    const cx = q.reduce((s, p) => s + p.x, 0) / 4
    const cy = q.reduce((s, p) => s + p.y, 0) / 4
    return q.map((p) => ({ x: cx + (p.x - cx) * k, y: cy + (p.y - cy) * k }))
  }
  const ledRow = leds > 0 && Array.from({ length: leds }, (_, i) => {
    const t = (i + 0.5) / leds
    const p = P(x0 + w * (0.12 + 0.76 * t), yF, h0 + (h1 - h0) * 0.78)
    return <circle key={i} cx={p.x} cy={p.y} r={Math.max(0.8, p.s * 0.018)} fill="var(--stage-led)" />
  })
  return (
    <g>
      {side && <polygon points={pts(side)} fill={sideFace === grille ? 'var(--stage-grille)' : 'var(--stage-box-side)'} stroke="var(--stage-box-edge)" strokeWidth={0.6} />}
      <polygon points={pts(top)} fill="var(--stage-box-side)" stroke="var(--stage-box-edge)" strokeWidth={0.6} />
      <polygon points={pts(front)} fill={grille === '-y' ? 'var(--stage-rear)' : fill} stroke="var(--stage-box-edge)" strokeWidth={0.6} />
      {grille === '+y' && <polygon points={pts(inset(front, 0.84))} fill="var(--stage-grille)" />}
      {grille === '-y' && <polygon points={pts(inset(front, 0.4))} fill="var(--stage-box-side)" />}
      {ledRow}
    </g>
  )
}

/** Bir sahne öğesinin çizimi. `stackH`: altındaki sub yığınının yüksekliği (point PA onun üstünde durur). */
export function ItemArt({ item, view, stackH = 0 }: { item: StageItem; view: ViewKind; stackH?: number }) {
  const face = faceOf(item.facing)
  switch (item.kind) {
    case 'wedge':
      return <Box view={view} at={item.at} w={0.65} d={0.45} h0={0} h1={0.38} grille={face} />
    case 'pa':
      if (item.flown) {
        // asılı line array: 8 eleman, aşağı doğru kıvrılır; üstünde askı
        const P = (h: number) => project(view, item.at, h)
        const top = P(8.6)
        const hang = P(7.6)
        return (
          <g>
            {view === 'room' && <line x1={top.x} y1={top.y} x2={hang.x} y2={hang.y} stroke="var(--stage-metal)" strokeWidth={1} />}
            {Array.from({ length: 8 }, (_, i) => (
              <Box key={i} view={view} at={{ x: item.at.x, y: item.at.y + i * 0.04 * i * 0.25 }} w={1.1} d={0.5} h0={7.6 - (i + 1) * 0.36} h1={7.6 - i * 0.36 - 0.02} grille="+y" />
            ))}
          </g>
        )
      }
      return <Box view={view} at={item.at} w={0.6} d={0.5} h0={stackH} h1={stackH + 1.05} grille="+y" />
    case 'sidefill':
      return <Box view={view} at={item.at} w={0.6} d={0.6} h0={0} h1={1.7} grille={face} />
    case 'sub': {
      const boxes = item.boxes ?? [item.at]
      // aynı noktadaki kutular üst üste (yığın), farklı noktadakiler yan yana ya da arka arkaya
      const stacked = boxes.every((b) => b.x === boxes[0].x && b.y === boxes[0].y)
      const order = stacked ? boxes.map((b, i) => ({ b, i })) : boxes.map((b, i) => ({ b, i })).sort((p, q) => p.b.y - q.b.y)
      return (
        <g>
          {order.map(({ b, i }) => (
            <Box key={i} view={view} at={b} w={1.1} d={0.75} h0={stacked ? i * 0.6 : 0} h1={stacked ? (i + 1) * 0.6 - 0.02 : 0.58}
              grille={item.reversed?.includes(i) ? '-y' : '+y'} />
          ))}
        </g>
      )
    }
    case 'iem': {
      // müzisyenin yeri: mikrofon sehpası ve belinde bodypack
      const base = project(view, item.at, 0)
      const topP = project(view, item.at, 1.55)
      const pack = project(view, { x: item.at.x + 0.35, y: item.at.y }, 1.0)
      return (
        <g>
          {view === 'room' ? (
            <>
              <line x1={base.x} y1={base.y} x2={topP.x} y2={topP.y} stroke="var(--stage-metal)" strokeWidth={1.2} />
              <ellipse cx={base.x} cy={base.y} rx={base.s * 0.25} ry={base.s * 0.06} fill="var(--stage-metal)" opacity={0.6} />
            </>
          ) : (
            <circle cx={base.x} cy={base.y} r={base.s * 0.18} fill="none" stroke="var(--stage-metal)" strokeWidth={1.2} />
          )}
          <rect x={pack.x - pack.s * 0.09} y={pack.y - pack.s * 0.14} width={pack.s * 0.18} height={pack.s * 0.26} rx={2} fill="var(--stage-box)" stroke="var(--stage-metal)" strokeWidth={0.8} />
        </g>
      )
    }
    case 'tx':
      return <Box view={view} at={item.at} w={0.55} d={0.45} h0={0.9} h1={1.0} leds={2} />
    case 'rio':
      return <Box view={view} at={item.at} w={0.55} d={0.5} h0={0} h1={0.75} leds={4} />
    case 'splitter':
      return <Box view={view} at={item.at} w={0.55} d={0.5} h0={0} h1={0.45} leds={2} />
    case 'mixer':
      return (
        <g>
          <Box view={view} at={item.at} w={2.2} d={1.0} h0={0} h1={0.8} fill="var(--stage-desk)" />
          <Box view={view} at={{ x: item.at.x, y: item.at.y - 0.25 }} w={2.1} d={0.45} h0={0.8} h1={0.98} fill="var(--stage-desk)" leds={10} />
        </g>
      )
    case 'riser': {
      const kit: [number, number, number][] = [[0, -0.2, 0.32], [-0.55, 0.1, 0.2], [0.55, 0.1, 0.22], [-0.9, -0.4, 0.26], [0.95, -0.35, 0.28]]
      return (
        <g>
          <Box view={view} at={item.at} w={3.2} d={2.4} h0={0} h1={0.4} fill="var(--stage-riser)" />
          {kit.map(([dx, dy, r], i) => {
            const c = project(view, { x: item.at.x + dx, y: item.at.y + dy }, 0.4 + (i ? 0.55 : 0.3))
            return <ellipse key={i} cx={c.x} cy={c.y} rx={c.s * r} ry={view === 'room' ? c.s * r * 0.35 : c.s * r} fill="var(--stage-drum)" opacity={0.75} />
          })}
        </g>
      )
    }
  }
}

/** Sahnenin kendisi: kanatlar, deck, ön etek, arka perde, ışık, seyirci. Değişmedikçe yeniden çizilmez. */
export const Scenery = memo(function Scenery({ view, width, crowd }: { view: ViewKind; width: number; crowd: boolean }) {
  const half = width / 2
  const P = (x: number, y: number, h = 0) => project(view, { x, y }, h)
  const deck = [P(-half, 0), P(half, 0), P(half, -DEPTH), P(-half, -DEPTH)]
  const wings = [P(-half - 5.5, 0.4), P(half + 5.5, 0.4), P(half + 5.5, -DEPTH - 0.5), P(-half - 5.5, -DEPTH - 0.5)]
  const planks = Array.from({ length: Math.floor(width / 1.2) - 1 }, (_, i) => -half + (i + 1) * 1.2)
  const heads: Pt[] = []
  if (crowd) for (let y = 1.6; y <= ROOM_NEAR_Y + 0.5; y += 1.1) for (let x = -half + 0.6; x <= half - 0.6; x += 1.3) heads.push({ x: x + ((y * 7) % 3) * 0.2, y })
  return (
    <g aria-hidden="true">
      <polygon points={pts(wings)} fill="var(--stage-wing)" />
      {view === 'room' && (
        <>
          <polygon points={pts([P(-half - 5.5, -DEPTH - 0.5, 0), P(half + 5.5, -DEPTH - 0.5, 0), P(half + 5.5, -DEPTH - 0.5, 7.5), P(-half - 5.5, -DEPTH - 0.5, 7.5)])} fill="var(--stage-wall)" />
          <polygon points={pts([P(-half, 0, 0), P(half, 0, 0), P(half, 0, -1), P(-half, 0, -1)])} fill="var(--stage-edge)" />
        </>
      )}
      <polygon points={pts(deck)} fill={view === 'plan' ? 'var(--stage-plan-floor)' : 'var(--stage-floor)'} stroke="var(--stage-edge)" strokeWidth={1.5} />
      {planks.map((x) => {
        const a = P(x, 0)
        const b = P(x, -DEPTH)
        return <line key={x} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={view === 'plan' ? 'var(--stage-plan-grid)' : 'var(--stage-floor-line)'} strokeWidth={0.8} />
      })}
      {view === 'room' && <ellipse cx={P(0, -DEPTH / 2).x} cy={P(0, -DEPTH / 2).y} rx={P(0, -DEPTH / 2).s * half * 0.9} ry={P(0, -DEPTH / 2).s * 2.4} fill="var(--stage-light)" />}
      {heads.map((h, i) => {
        // the house floor is a metre below the deck: heads at 1.6 m stand at deck height + 0.6
        const p = P(h.x, h.y, view === 'room' ? 0.6 : 0)
        return <ellipse key={i} cx={p.x} cy={p.y} rx={p.s * 0.2} ry={p.s * (view === 'room' ? 0.24 : 0.2)} fill="var(--stage-crowd)" />
      })}
    </g>
  )
})

/** Durduğun yer: baş ve omuz; planda bir halka. */
export function Listener({ view, at }: { view: ViewKind; at: Pt }) {
  const p = project(view, at, view === 'room' ? 1.55 : 0)
  const s = p.s
  if (view === 'plan') return <circle cx={p.x} cy={p.y} r={s * 0.35} fill="none" stroke="var(--stage-spot)" strokeWidth={2.5} />
  return (
    <g fill="var(--stage-spot)">
      <circle cx={p.x} cy={p.y - s * 0.12} r={s * 0.13} />
      <path d={`M ${p.x - s * 0.3} ${p.y + s * 0.42} Q ${p.x} ${p.y - s * 0.05} ${p.x + s * 0.3} ${p.y + s * 0.42} Z`} />
    </g>
  )
}

/** Görünümün kutusu: sahnenin bütün noktaları (asılı dizilerle) ve biraz boşluk. */
export function viewBoxOf(view: ViewKind, layout: Layout): string {
  // salondan bakışta FOH kameranın yanında: görüntü seyircinin ilk sıralarında kesilir
  const b = view === 'room' ? { ...layout.bounds, maxY: Math.min(layout.bounds.maxY, ROOM_NEAR_Y) } : layout.bounds
  // the top of the picture: the flown arrays when there are any, otherwise just above the back line
  const top = view === 'room' ? (layout.items.some((i) => i.flown) ? 8.8 : 4.6) : 0
  const corners = [
    project(view, { x: b.minX - 1, y: b.minY - 0.6 }, top),
    project(view, { x: b.maxX + 1, y: b.minY - 0.6 }, top),
    project(view, { x: b.minX - 1, y: b.maxY + 1 }, 0),
    project(view, { x: b.maxX + 1, y: b.maxY + 1 }, 0),
  ]
  const xs = corners.map((c) => c.x)
  const ys = corners.map((c) => c.y)
  const minX = Math.min(...xs) - 20
  const minY = Math.min(...ys) - 20
  return `${minX.toFixed(0)} ${minY.toFixed(0)} ${(Math.max(...xs) - minX + 20).toFixed(0)} ${(Math.max(...ys) - minY + 30).toFixed(0)}`
}
