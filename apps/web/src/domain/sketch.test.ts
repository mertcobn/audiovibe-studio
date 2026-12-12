import { wiringSketch, type SketchNode } from './sketch'
import { addDevice, connect, emptyWorkspace, toggleSource, type Workspace } from './workspace'

const base = () => emptyWorkspace({ id: 'w', kind: 'project', name: 'T', now: '2026-12-12T00:00:00.000Z' })
function add(ws: Workspace, ...types: string[]) {
  for (const t of types) { const r = addDevice(ws, t); if (!r.ok) throw new Error(t); ws = r.ws }
  return ws
}
const name = (n: SketchNode) => (n.kind === 'source' ? 'Kaynak' : n.label)
function plug(ws: Workspace, from: string, to: string) { const r = connect(ws, from, to); if (!r.ok) throw new Error(r.error); return r.ws }

it('empty project has no columns', () => {
  expect(wiringSketch(base()).columns).toEqual([])
})

it('columns follow the signal: source, stagebox, mixer, listeners; same listeners grouped', () => {
  let ws = toggleSource(add(base(), 'cl5', 'rio3224d3', 'iem', 'iem'), 'builtin')
  ws = plug(ws, 'rio3224d3-1:OUT1', 'iem-1:L')
  ws = plug(ws, 'rio3224d3-1:OUT2', 'iem-2:L')
  const s = wiringSketch(ws)
  expect(s.columns.map((c) => c.map(name))).toEqual([['Kaynak'], ['Rio3224-D3'], ['CL5'], ['IEM ×2']])
  // kaynak → Rio kabloyla, Rio ↔ CL5 Dante (kesikli), Rio → IEM kabloyla (tek çizgi)
  expect(s.edges).toEqual([
    { from: 'source', to: 'rio3224d3-1', dashed: false },
    { from: 'rio3224d3-1', to: 'iem', dashed: false },
    { from: 'rio3224d3-1', to: 'cl5-1', dashed: true },
  ])
})

it('X32 has no Dante line; splitter sits between source and mixers', () => {
  const ws = toggleSource(add(base(), 'x32', 'rio3224d', 'cl5'), 'builtin')
  const s = wiringSketch(ws)
  expect(s.columns.map((c) => c.map(name))).toEqual([['Kaynak'], ['Splitter'], ['Rio3224-D'], ['X32', 'CL5']])
  expect(s.edges.filter((e) => e.dashed)).toEqual([{ from: 'rio3224d-1', to: 'cl5-1', dashed: true }])
  expect(s.edges).toContainEqual({ from: 'splitter-1', to: 'x32-1', dashed: false })
})

it('a long column is cut to 3 boxes plus "+n"', () => {
  const ws = add(base(), 'pa', 'sub', 'wedge', 'sidefill', 'iem')
  const col = wiringSketch(ws).columns[0]
  expect(col.map((n) => n.label)).toEqual(['PA', 'Sub', 'Wedge', '+2'])
})
