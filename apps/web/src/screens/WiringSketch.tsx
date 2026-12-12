import { useTranslation } from 'react-i18next'
import { wiringSketch, type SketchNode } from '../domain/sketch'
import type { Workspace } from '../domain/workspace'

const H = 22
const GAP_Y = 8
const GAP_X = 18

/** Proje kartındaki küçük kablolama çizimi (renkler token'lardan). */
export function WiringSketch({ ws }: { ws: Workspace }) {
  const { t } = useTranslation()
  const { columns, edges } = wiringSketch(ws)
  const label = (n: SketchNode) => (n.kind === 'source' ? t('home.source') : n.label)
  if (columns.length === 0) return null

  const width = (n: SketchNode) => Math.max(40, Math.round(label(n).length * 5.8) + 16)
  const colW = columns.map((c) => Math.max(...c.map(width)))
  const colH = columns.map((c) => c.length * H + (c.length - 1) * GAP_Y)
  const height = Math.max(...colH) + 8
  const pos = new Map<string, { x: number; y: number; w: number }>()
  let x = 4
  columns.forEach((c, i) => {
    let y = (height - colH[i]) / 2
    for (const n of c) {
      const w = width(n)
      pos.set(n.id, { x: x + (colW[i] - w) / 2, y, w })
      y += H + GAP_Y
    }
    x += colW[i] + GAP_X
  })
  const total = x - GAP_X + 4

  return (
    <svg role="img" aria-label={columns.map((c) => c.map(label).join(', ')).join(' → ')} viewBox={`0 0 ${total} ${height}`} width={total} height={height} className="h-auto max-w-full">
      {edges.map((e) => {
        const a = pos.get(e.from)!
        const b = pos.get(e.to)!
        const x1 = a.x + a.w
        const y1 = a.y + H / 2
        const x2 = b.x
        const y2 = b.y + H / 2
        const mid = (x1 + x2) / 2
        return (
          <path key={`${e.from}>${e.to}`} d={`M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`} fill="none"
            style={{ stroke: 'var(--ink-soft)' }} strokeWidth={1.3} strokeDasharray={e.dashed ? '3 3' : undefined} />
        )
      })}
      {columns.flat().map((n) => {
        const p = pos.get(n.id)!
        return (
          <g key={n.id}>
            <rect x={p.x} y={p.y} width={p.w} height={H} rx={4} style={{ fill: 'var(--card)', stroke: 'var(--border-strong)' }} />
            <text x={p.x + p.w / 2} y={p.y + H / 2 + 3.5} textAnchor="middle" fontSize={10} style={{ fill: 'var(--ink-soft)' }}>{label(n)}</text>
          </g>
        )
      })}
    </svg>
  )
}
