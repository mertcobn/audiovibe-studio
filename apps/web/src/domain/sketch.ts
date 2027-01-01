import { DANTE_MIXERS, RACK_TYPE, findDeviceType, shortName, type Category } from './catalog'
import { sourceDevices, type Workspace } from './workspace'

/** Kablolama çiziminde bir kutu. `source`: seçili ses kaynağı (adı arayüzde çevrilir); `more`: sığmayanlar ("+n"). */
export interface SketchNode { id: string; kind: 'source' | 'device' | 'more'; label: string }
export interface SketchEdge { from: string; to: string; dashed: boolean }
export interface Sketch { columns: SketchNode[][]; edges: SketchEdge[] }

/** Sinyal yönünde kolonlar. */
const COLUMN: Record<Exclude<Category, 'controller'>, number> = { source: 0, splitter: 1, stagebox: 2, mixer: 3, iem: 4, speaker: 4 }
const MAX_PER_COLUMN = 3

/**
 * Ana ekrandaki proje kartının kablolama çizimi: cihazlar sinyal sırasıyla kolonlara dizilir,
 * kablolar cihazdan cihaza tek çizgi olur. Aynı türden IEM/hoparlörler tek kutuda toplanır.
 * Rio ile CL5 arasında kablo yoktur (Dante): kesikli çizgiyle gösterilir.
 */
export function wiringSketch(ws: Workspace): Sketch {
  const cols: SketchNode[][] = [[], [], [], [], []]
  const nodeOf = new Map<string, string>()

  for (const src of sourceDevices(ws)) {
    cols[0].push({ id: 'source', kind: 'source', label: '' })
    nodeOf.set(src.id, 'source')
  }
  for (const d of ws.devices) {
    const t = findDeviceType(d.type)
    // DM7 Control, DM7'sinin parçası: ayrı kutusu yok
    if (!t || t.category === 'controller') continue
    const col = cols[COLUMN[t.category]]
    if (t.category === 'iem' || t.category === 'speaker') {
      nodeOf.set(d.id, d.type)
      const n = ws.devices.filter((x) => x.type === d.type).length
      if (!col.some((x) => x.id === d.type)) col.push({ id: d.type, kind: 'device', label: n > 1 ? `${shortName(t)} ×${n}` : shortName(t) })
    } else {
      nodeOf.set(d.id, d.id)
      col.push({ id: d.id, kind: 'device', label: t.category === 'splitter' ? 'Splitter' : shortName(t) })
    }
  }

  const columns = cols
    .filter((c) => c.length > 0)
    .map((c) => (c.length > MAX_PER_COLUMN ? [...c.slice(0, MAX_PER_COLUMN), { id: `more-${c[0].id}`, kind: 'more' as const, label: `+${c.length - MAX_PER_COLUMN}` }] : c))
  const shown = new Set(columns.flat().map((n) => n.id))

  const edges: SketchEdge[] = []
  const push = (e: SketchEdge) => {
    if (e.from === e.to || !shown.has(e.from) || !shown.has(e.to)) return
    if (!edges.some((x) => x.from === e.from && x.to === e.to)) edges.push(e)
  }
  for (const c of ws.cables) {
    const from = nodeOf.get(c.from.split(':')[0])
    const to = nodeOf.get(c.to.split(':')[0])
    if (from && to) push({ from, to, dashed: false })
  }
  const boxes = ws.devices.filter((d) => findDeviceType(d.type)?.category === 'stagebox')
  for (const box of boxes) for (const m of ws.devices) if (box.type === RACK_TYPE ? m.type === 'pm7' : DANTE_MIXERS.has(m.type)) push({ from: box.id, to: m.id, dashed: true })
  return { columns, edges }
}
