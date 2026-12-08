import { emptyWorkspace } from '../domain/workspace'
import { localRepo, memoryStorage } from './repo'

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
