import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { localRepo, memoryStorage } from '../data/repo'
import { exportWorkspace } from '../domain/fileFormat'
import { addDevice, emptyWorkspace, type Workspace } from '../domain/workspace'
import { createPanelStore } from './store'

let n = 0
function setup(storage = memoryStorage()) {
  const repo = localRepo(storage)
  const store = createPanelStore({ repo, newId: () => `id-${++n}`, now: () => new Date() })
  return { repo, store, storage }
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-08T12:00:00.000Z'))
})
afterEach(() => vi.useRealTimers())

it('load starts empty: no sample projects', async () => {
  const { store } = setup()
  await store.getState().load()
  expect(store.getState().workspaces).toEqual([])
})

it('load removes the sample projects an earlier version added, keeps the user\'s own', async () => {
  const storage = memoryStorage()
  const repo = localRepo(storage)
  const legacy = (name: string, notes: string) => ({ ...emptyWorkspace({ id: name, kind: 'project' as const, name, now: '2026-12-01T00:00:00.000Z' }), notes })
  await repo.save(legacy('13 Aralık 2026 · XX grubu konseri', 'Örnek proje: silebilirsin.\nDavul 8 kanal'))
  await repo.save(legacy('Cumartesi provası', 'Örnek proje.'))
  await repo.save({ ...legacy('Matrix denemesi', 'Örnek çalışma.'), kind: 'work' })
  await repo.save({ ...legacy('Cumartesi provası', 'Benim notum'), id: 'mine' })
  const { store } = setup(storage)
  await store.getState().load()
  expect(store.getState().workspaces.map((w) => w.notes)).toEqual(['Benim notum'])
  expect(await localRepo(storage).list()).toHaveLength(1)
})

it('createProject starts with empty equipment and is saved', async () => {
  const { store, repo } = setup()
  const ws = await store.getState().createProject('  Cumartesi  ')
  expect(ws).toMatchObject({ kind: 'project', name: 'Cumartesi', devices: [], cables: [] })
  expect(await repo.get(ws.id)).not.toBeNull()
  expect(store.getState().workspaces[0].id).toBe(ws.id)
})

it('update autosaves project after 800 ms', async () => {
  const { store, repo } = setup()
  const ws = await store.getState().createProject('P')
  vi.setSystemTime(new Date('2026-12-08T12:05:00.000Z'))
  store.getState().update(ws.id, (w) => ({ ...w, notes: 'Soundcheck 15:00' }))
  expect(store.getState().workspaces[0].notes).toBe('Soundcheck 15:00')
  expect(store.getState().workspaces[0].updatedAt).toBe('2026-12-08T12:05:00.000Z')
  expect((await repo.get(ws.id))?.notes).toBe('')
  await vi.advanceTimersByTimeAsync(799)
  expect((await repo.get(ws.id))?.notes).toBe('')
  await vi.advanceTimersByTimeAsync(1)
  expect((await repo.get(ws.id))?.notes).toBe('Soundcheck 15:00')
})

it('steady updates cannot hold the autosave back: it still saves within 2 s', async () => {
  const { store, repo } = setup()
  const ws = await store.getState().createProject('P')
  store.getState().update(ws.id, (w) => ({ ...w, notes: 'a' }))
  for (let i = 0; i < 6; i++) {
    await vi.advanceTimersByTimeAsync(300)
    store.getState().update(ws.id, (w) => ({ ...w, notes: w.notes + 'a' }))
  }
  await vi.advanceTimersByTimeAsync(200)
  expect((await repo.get(ws.id))?.notes.length).toBeGreaterThan(1)
})

it('draft is not persisted until saveDraft', async () => {
  const { store, repo } = setup()
  const draft = store.getState().openBlank()
  expect(draft.kind).toBe('work')
  expect(store.getState().draftDirty).toBe(false)
  store.getState().update(draft.id, (w) => {
    const r = addDevice(w, 'cl5')
    return r.ok ? r.ws : w
  })
  expect(store.getState().draftDirty).toBe(true)
  await vi.advanceTimersByTimeAsync(2000)
  expect(await repo.list()).toEqual([])
  const saved = await store.getState().saveDraft('Matrix denemesi')
  expect(saved).toMatchObject({ kind: 'work', name: 'Matrix denemesi' })
  expect(saved.devices).toHaveLength(1)
  expect(store.getState().draft).toBeNull()
  expect(await repo.get(saved.id)).not.toBeNull()
})

it('duplicate makes a named copy, remove deletes', async () => {
  const { store, repo } = setup()
  const ws = await store.getState().createProject('Konser')
  const copy = await store.getState().duplicate(ws.id)
  expect(copy.name).toBe('Konser (kopya)')
  expect(copy.id).not.toBe(ws.id)
  await store.getState().remove(ws.id)
  expect(await repo.get(ws.id)).toBeNull()
  expect(store.getState().workspaces.map((w) => w.id)).toEqual([copy.id])
})

it('remove cancels a pending autosave', async () => {
  const { store, repo } = setup()
  const ws = await store.getState().createProject('P')
  store.getState().update(ws.id, (w) => ({ ...w, notes: 'x' }))
  await store.getState().remove(ws.id)
  await vi.advanceTimersByTimeAsync(1000)
  expect(await repo.get(ws.id)).toBeNull()
})

it('importFile adds a new copy', async () => {
  const { store } = setup()
  const ws = await store.getState().createProject('Paylaşılan')
  const r = await store.getState().importFile(exportWorkspace(ws))
  expect(r.ok).toBe(true)
  if (!r.ok) return
  expect(r.ws.id).not.toBe(ws.id)
  expect(store.getState().workspaces).toHaveLength(2)
  expect(await store.getState().importFile('{')).toEqual({ ok: false, error: { key: 'importError.unreadable' } })
})

it('storageOk is false when the browser storage is blocked', async () => {
  const broken = { getItem: () => { throw new Error() }, setItem: () => { throw new Error() }, removeItem: () => {} } as unknown as Storage
  const { store } = setup(broken)
  await store.getState().load()
  expect(store.getState().storageOk).toBe(false)
  const ws = await store.getState().createProject('Yine de çalışır')
  expect(store.getState().workspaces.map((w) => w.id)).toContain(ws.id)
})

it('editing a saved work stays in memory until Kaydet, then overwrites the same work', async () => {
  const { store, repo } = setup()
  store.getState().openBlank()
  const saved = await store.getState().saveDraft('Matrix')
  const draft = store.getState().editWork(saved.id)
  expect(draft.id).toBe(saved.id)
  expect(store.getState().draftDirty).toBe(false)
  store.getState().update(saved.id, (w) => ({ ...w, notes: 'değişti' }))
  expect(store.getState().draftDirty).toBe(true)
  await vi.advanceTimersByTimeAsync(2000)
  expect((await repo.get(saved.id))?.notes).toBe('')
  const again = await store.getState().saveDraft()
  expect(again).toMatchObject({ id: saved.id, name: 'Matrix', notes: 'değişti', createdAt: saved.createdAt })
  expect(store.getState().workspaces.filter((w) => w.kind === 'work')).toHaveLength(1)
  expect((await repo.get(saved.id))?.notes).toBe('değişti')
})

it('load turns an old band device into the built-in source and saves it', async () => {
  const storage = memoryStorage()
  const repo = localRepo(storage)
  await repo.save({
    id: 'old', kind: 'project', name: 'Eski', notes: '', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
    devices: [{ id: 'band-1', type: 'band-multitrack', label: 'Band' }], cables: [],
  } as unknown as Workspace)
  const store = createPanelStore({ repo })
  await store.getState().load()
  expect(store.getState().workspaces[0]).toMatchObject({ devices: [], sources: ['builtin'] })
  expect((await localRepo(storage).get('old'))?.sources).toEqual(['builtin'])
})

it('openBlankWith: fresh blank page with the device, no cables; an unsaved blank page gets it added', async () => {
  const { store, repo } = setup()
  const a = store.getState().openBlankWith('cl5')
  expect(a.devices.map((d) => d.type)).toEqual(['cl5'])
  expect(a.cables).toEqual([])
  expect(store.getState().draftDirty).toBe(true)
  const b = store.getState().openBlankWith('iem')
  expect(b.id).toBe(a.id)
  expect(b.devices.map((d) => d.type)).toEqual(['cl5', 'iem'])
  // kaydedilmiş bir çalışma düzenleniyorsa ona eklenmez, yeni boş sayfa açılır
  const saved = await store.getState().saveDraft('Deneme')
  store.getState().editWork(saved.id)
  const c = store.getState().openBlankWith('x32')
  expect(c.id).not.toBe(saved.id)
  expect(c.devices.map((d) => d.type)).toEqual(['x32'])
  expect((await repo.get(saved.id))?.devices).toHaveLength(2)
})

// Kullanıcı testi (13 Aralık 2026): hızlı çıkınca son değişiklik kayboluyordu.
it('pending tells whether a change is still on its way to storage', async () => {
  const { store } = setup()
  const ws = await store.getState().createProject('P')
  expect(store.getState().pending).toBe(false)
  store.getState().update(ws.id, (w) => ({ ...w, notes: 'x' }))
  expect(store.getState().pending).toBe(true)
  await vi.advanceTimersByTimeAsync(800)
  expect(store.getState().pending).toBe(false)
})

it('flush writes the pending change at once and clears pending', async () => {
  const { store, repo } = setup()
  const ws = await store.getState().createProject('P')
  store.getState().update(ws.id, (w) => ({ ...w, notes: 'son' }))
  await store.getState().flush()
  expect((await repo.get(ws.id))?.notes).toBe('son')
  expect(store.getState().pending).toBe(false)
})

// Depo dolunca içe aktarılan proje yalnız bellekte kalıyor, yenileyince "bulunamadı" oluyordu.
it('an import that cannot be saved is refused, not kept in memory only', async () => {
  const storage = memoryStorage()
  const { store } = setup(storage)
  await store.getState().load()
  storage.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }
  const text = exportWorkspace(emptyWorkspace({ id: 'src', kind: 'project', name: 'Konser', now: '2026-12-01T00:00:00.000Z' }))
  const r = await store.getState().importFile(text)
  expect(r).toEqual({ ok: false, error: { key: 'importError.notSaved' } })
  expect(store.getState().workspaces).toEqual([])
  expect(store.getState().storageFull).toBe(true)
})
