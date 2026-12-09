import { addDevice, connect, emptyWorkspace, renameDevice, type Workspace } from '../domain/workspace'

/** Yalnızca testler için örnek veri. Uygulama hiçbir zaman örnek proje eklemez (Mert, 8 Aralık 2026). */
export function fixtureWorkspaces(now: Date, newId: () => string): Workspace[] {
  const at = (daysAgo: number) => new Date(now.getTime() - daysAgo * 86_400_000).toISOString()

  function build(kind: Workspace['kind'], name: string, notes: string, daysAgo: number, types: string[], wire: (ws: Workspace) => Workspace = (w) => w) {
    let ws = emptyWorkspace({ id: newId(), kind, name, notes, now: at(daysAgo) })
    for (const t of types) {
      const r = addDevice(ws, t)
      if (r.ok) ws = r.ws
    }
    return wire(ws)
  }

  const plug = (ws: Workspace, pairs: [string, string][]) =>
    pairs.reduce((w, [from, to]) => {
      const r = connect(w, from, to)
      return r.ok ? r.ws : w
    }, ws)

  const concert = build(
    'project', '13 Aralık 2026 · XX grubu konseri',
    'Davul 8 kanal, bas DI, 2 gitar amfi. Vokalist kendi IEM\'ini getiriyor.\nSoundcheck 15:00.',
    2,
    ['cl5', 'rio3224d3', 'rio3224d3', 'iem', 'iem', 'wedge', 'wedge', 'pa', 'pa'],
    (ws) => {
      ws = renameDevice(ws, 'iem-1', 'Vokal IEM')
      return plug(ws, [
        ['rio3224d3-1:OUT1', 'iem-1:L'], ['rio3224d3-1:OUT2', 'iem-1:R'],
        ['rio3224d3-1:OUT3', 'iem-2:L'], ['rio3224d3-1:OUT4', 'iem-2:R'],
        ['rio3224d3-2:OUT1', 'pa-1:IN'], ['rio3224d3-2:OUT2', 'pa-2:IN'],
        ['rio3224d3-1:OUT5', 'wedge-1:IN'],
      ])
    },
  )
  const rehearsal = build('project', 'Cumartesi provası', '', 5, ['cl5', 'rio3224d', 'iem'])
  const festival = build('project', 'Festival B sahnesi', '', 12, ['cl5', 'cl5', 'splitter32', 'rio3224d2', 'rio3224d3'])
  const work = build('work', 'Matrix denemesi', '', 1, ['cl5'])
  return [{ ...concert, sources: ['builtin'] }, { ...rehearsal, sources: ['silent'] }, { ...festival, sources: ['silent'] }, { ...work, sources: ['silent'] }]
}
