import { emptyWorkspace } from '../domain/workspace'
import { isPacked } from './pack'
import { isWorkspaceKey, localRepo, memoryStorage, WORKSPACES_KEY } from './repo'

const ws = (id: string, updatedAt: string) => ({ ...emptyWorkspace({ id, kind: 'project' as const, name: id, now: updatedAt }) })

it('save then list newest first', async () => {
  const repo = localRepo(memoryStorage())
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z'))
  await repo.save(ws('b', '2026-12-05T00:00:00.000Z'))
  await repo.save(ws('c', '2026-12-03T00:00:00.000Z'))
  expect((await repo.list()).map((w) => w.id)).toEqual(['b', 'c', 'a'])
  expect((await repo.get('c'))?.name).toBe('c')
  await repo.remove('c')
  expect(await repo.get('c')).toBeNull()
})

it('save replaces the same id', async () => {
  const repo = localRepo(memoryStorage())
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z'))
  await repo.save({ ...ws('a', '2026-12-02T00:00:00.000Z'), name: 'yeni' })
  expect(await repo.list()).toHaveLength(1)
  expect((await repo.get('a'))?.name).toBe('yeni')
})

it('repo survives storage errors', async () => {
  const broken = {
    getItem: () => { throw new Error('SecurityError') },
    setItem: () => { throw new Error('QuotaExceededError') },
    removeItem: () => { throw new Error('x') },
  } as unknown as Storage
  const repo = localRepo(broken)
  expect(repo.available).toBe(false)
  expect(await repo.list()).toEqual([])
  // Kayıt bu oturumda bellekte kalır, çökmez.
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z'))
  expect(await repo.list()).toHaveLength(1)
})

it('corrupt stored data reads as empty', async () => {
  const s = memoryStorage()
  s.setItem('av.workspaces.v1', '{not json')
  expect(await localRepo(s).list()).toEqual([])
})

it('repo survives a blocked localStorage getter (site data blocked)', async () => {
  const desc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('SecurityError') } })
  try {
    const repo = localRepo()
    expect(repo.available).toBe(false)
    await repo.save(ws('a', '2026-12-01T00:00:00.000Z'))
    expect(await repo.list()).toHaveLength(1)
  } finally {
    if (desc) Object.defineProperty(globalThis, 'localStorage', desc)
  }
})

it('two tabs on one storage: a save keeps what the other tab saved or removed', async () => {
  const s = memoryStorage()
  const a = localRepo(s)
  const b = localRepo(s)
  await a.save(ws('p1', '2026-12-01T00:00:00.000Z'))
  await b.save(ws('p2', '2026-12-02T00:00:00.000Z'))
  await a.save({ ...ws('p1', '2026-12-03T00:00:00.000Z'), name: 'yeni' })
  expect((await localRepo(s).list()).map((w) => w.id).sort()).toEqual(['p1', 'p2'])
  await b.remove('p1')
  await a.save(ws('p3', '2026-12-04T00:00:00.000Z'))
  expect((await localRepo(s).list()).map((w) => w.id).sort()).toEqual(['p2', 'p3'])
  expect((await a.list()).map((w) => w.id).sort()).toEqual(['p2', 'p3'])
})

it('an old single-key record with a broken item: the good ones move to their own keys, the broken one stays', async () => {
  const storage = memoryStorage()
  const good = { id: 'a', kind: 'project', name: 'A', notes: '', devices: [], cables: [], sources: ['silent'], createdAt: '2026-12-09T00:00:00.000Z', updatedAt: '2026-12-09T00:00:00.000Z' }
  storage.setItem(WORKSPACES_KEY, JSON.stringify([good, null, { id: 'b', devices: 'abc' }, [1, 'x']]))
  const repo = localRepo(storage)
  expect((await repo.list()).map((w) => w.id)).toEqual(['a'])
  await repo.save({ ...(await repo.get('a'))!, name: 'A2' })
  const kept = JSON.parse(storage.getItem(WORKSPACES_KEY)!)
  expect(kept).toHaveLength(3)
  expect(kept).toContainEqual({ id: 'b', devices: 'abc' })
  expect((await localRepo(storage).get('a'))?.name).toBe('A2')
})

it('old single-key storage moves to one key per project and the old key goes away', async () => {
  const storage = memoryStorage()
  const cl5 = { big: Array.from({ length: 3000 }, (_, i) => ({ i, name: 'ch' })) }
  const p1 = { ...ws('p1', '2026-12-01T00:00:00.000Z'), devices: [{ id: 'cl5-1', type: 'cl5', label: 'CL5 1' }], deviceState: { 'cl5-1': cl5 } }
  storage.setItem(WORKSPACES_KEY, JSON.stringify([p1, ws('p2', '2026-12-02T00:00:00.000Z')]))
  const before = storage.getItem(WORKSPACES_KEY)!.length
  const repo = localRepo(storage)
  expect((await repo.list()).map((w) => w.id)).toEqual(['p2', 'p1'])
  expect(storage.getItem(WORKSPACES_KEY)).toBeNull()
  expect(storage.getItem('av.ws.p1')).not.toBeNull()
  expect(storage.getItem('av.ws.p2')).not.toBeNull()
  // The console state is packed on the way, so the move frees space.
  expect(storage.getItem('av.ws.p1')!.length + storage.getItem('av.ws.p2')!.length).toBeLessThan(before / 5)
  expect((await repo.get('p1'))?.deviceState).toEqual({ 'cl5-1': cl5 })
})

it('saving one project writes only its own key', async () => {
  const storage = memoryStorage()
  const repo = localRepo(storage)
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z'))
  await repo.save(ws('b', '2026-12-02T00:00:00.000Z'))
  const written: string[] = []
  const set = storage.setItem.bind(storage)
  storage.setItem = (k, v) => { written.push(k); set(k, v) }
  await repo.save({ ...ws('a', '2026-12-03T00:00:00.000Z'), name: 'yeni' })
  expect(written).toEqual(['av.ws.a'])
})

it('device state is stored packed and reads back the same', async () => {
  const storage = memoryStorage()
  const repo = localRepo(storage)
  const state = { 'cl5-1': { scenes: Array.from({ length: 500 }, (_, i) => ({ i, on: false })) } }
  await repo.save({ ...ws('a', '2026-12-01T00:00:00.000Z'), devices: [{ id: 'cl5-1', type: 'cl5', label: 'CL5 1' }], deviceState: state })
  expect(isPacked(JSON.parse(storage.getItem('av.ws.a')!).deviceState)).toBe(true)
  expect((await localRepo(storage).list())[0].deviceState).toEqual(state)
})

it('a broken project key hides only itself and is left in storage', async () => {
  const storage = memoryStorage()
  storage.setItem('av.ws.x', '{bozuk')
  const repo = localRepo(storage)
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z'))
  expect((await repo.list()).map((w) => w.id)).toEqual(['a'])
  expect(storage.getItem('av.ws.x')).toBe('{bozuk')
})

it('two saves of one project land in order', async () => {
  const storage = memoryStorage()
  const repo = localRepo(storage)
  const big = { x: Array.from({ length: 20000 }, (_, i) => i) }
  await Promise.all([
    repo.save({ ...ws('a', '2026-12-01T00:00:00.000Z'), name: 'eski', devices: [{ id: 'cl5-1', type: 'cl5', label: 'CL5 1' }], deviceState: { 'cl5-1': big } }),
    repo.save({ ...ws('a', '2026-12-02T00:00:00.000Z'), name: 'yeni' }),
  ])
  expect((await localRepo(storage).get('a'))?.name).toBe('yeni')
})

it('knows which storage keys are projects (other tabs reload on them)', () => {
  expect(isWorkspaceKey('av.ws.abc')).toBe(true)
  expect(isWorkspaceKey(WORKSPACES_KEY)).toBe(true)
  expect(isWorkspaceKey(null)).toBe(true)
  expect(isWorkspaceKey('av.theme')).toBe(false)
})

it('a full storage says so', async () => {
  const storage = memoryStorage()
  storage.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }
  const repo = localRepo(storage)
  await repo.save(ws('a', '2026-12-09T00:00:00.000Z'))
  expect(repo.available).toBe(false)
  expect(repo.full).toBe(true)
  expect((await repo.list()).map((w) => w.id)).toEqual(['a'])
})
