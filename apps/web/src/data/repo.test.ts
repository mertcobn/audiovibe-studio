import { emptyWorkspace } from '../domain/workspace'
import { localRepo, memoryStorage, WORKSPACES_KEY } from './repo'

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

it('a broken record hides only itself and stays in storage', async () => {
  const storage = memoryStorage()
  const good = { id: 'a', kind: 'project', name: 'A', notes: '', devices: [], cables: [], sources: ['silent'], createdAt: '2026-12-09T00:00:00.000Z', updatedAt: '2026-12-09T00:00:00.000Z' }
  storage.setItem(WORKSPACES_KEY, JSON.stringify([good, null, { id: 'b', devices: 'abc' }, [1, 'x']]))
  const repo = localRepo(storage)
  expect((await repo.list()).map((w) => w.id)).toEqual(['a'])
  await repo.save({ ...(await repo.get('a'))!, name: 'A2' })
  const kept = JSON.parse(storage.getItem(WORKSPACES_KEY)!)
  expect(kept).toHaveLength(4)
  expect(kept).toContainEqual({ id: 'b', devices: 'abc' })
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
