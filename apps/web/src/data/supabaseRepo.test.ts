import { emptyWorkspace, type Workspace } from '../domain/workspace'
import { fakeSupabase } from '../test/fakeSupabase'
import { isPacked } from './pack'
import { localRepo, memoryStorage } from './repo'
import { moveLocalToAccount, supabaseRepo, type SupabaseLike } from './supabaseRepo'

const ws = (id: string, updatedAt: string, extra: Partial<Workspace> = {}): Workspace => ({
  ...emptyWorkspace({ id, kind: 'project', name: id, now: '2026-12-01T00:00:00.000Z' }),
  updatedAt,
  ...extra,
})

const setup = () => {
  const fake = fakeSupabase()
  return { ...fake, repo: supabaseRepo(fake.client as unknown as SupabaseLike) }
}

it('save writes one row per workspace with content in data; list reads newest first', async () => {
  const { repo, rows } = setup()
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z', { devices: [{ id: 'iem-1', type: 'iem', label: 'IEM 1' }], sources: ['upload'] }))
  await repo.save(ws('b', '2026-12-03T00:00:00.000Z'))
  expect(rows.get('a')).toMatchObject({
    id: 'a', kind: 'project', name: 'a', notes: '', format_version: 2,
    data: { devices: [{ id: 'iem-1', type: 'iem', label: 'IEM 1' }], cables: [], sources: ['upload'] },
    created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-01T00:00:00.000Z',
  })
  expect(rows.get('a')).not.toHaveProperty('user_id')
  const list = await repo.list()
  expect(list.map((w) => w.id)).toEqual(['b', 'a'])
  expect(list[1].devices).toHaveLength(1)
  expect(list[1].sources).toEqual(['upload'])
  expect(await repo.get('a')).toEqual(list[1])
})

it('save replaces the same id; remove deletes it', async () => {
  const { repo, rows } = setup()
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z'))
  await repo.save(ws('a', '2026-12-02T00:00:00.000Z', { name: 'Yeni ad' }))
  expect(rows.size).toBe(1)
  expect((await repo.list())[0].name).toBe('Yeni ad')
  await repo.remove('a')
  expect(rows.size).toBe(0)
})

it('network error: list is empty, available goes false, and comes back on the next success', async () => {
  const { repo, state } = setup()
  state.fail = true
  expect(await repo.list()).toEqual([])
  expect(repo.available).toBe(false)
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z'))
  expect(repo.available).toBe(false)
  state.fail = false
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z'))
  expect(repo.available).toBe(true)
})

it('old rows with a band device are normalized on read', async () => {
  const { repo, rows } = setup()
  rows.set('old', {
    id: 'old', kind: 'project', name: 'Eski', notes: '', format_version: 1,
    data: { devices: [{ id: 'band-1', type: 'band-multitrack', label: 'Band' }], cables: [] },
    created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-01T00:00:00.000Z',
  })
  expect((await repo.list())[0]).toMatchObject({ devices: [], sources: ['builtin'] })
})

it('local preview work moves to the account once', async () => {
  const { repo, rows } = setup()
  const local = localRepo(memoryStorage())
  await local.save(ws('a', '2026-12-01T00:00:00.000Z'))
  await local.save(ws('b', '2026-12-02T00:00:00.000Z', { kind: 'work' }))
  expect(await moveLocalToAccount(local, repo)).toBe(2)
  expect([...rows.keys()].sort()).toEqual(['a', 'b'])
  expect(await local.list()).toEqual([])
  expect(await moveLocalToAccount(local, repo)).toBe(0)
})

it('local work stays local if the account write fails', async () => {
  const { repo, state } = setup()
  const local = localRepo(memoryStorage())
  await local.save(ws('a', '2026-12-01T00:00:00.000Z'))
  state.fail = true
  expect(await moveLocalToAccount(local, repo)).toBe(0)
  expect(await local.list()).toHaveLength(1)
})

it('device state rides in data, gzip-packed (a CL5 save is ~800 KB raw)', async () => {
  const { repo, rows } = setup()
  const cl5 = { scenes: Array.from({ length: 300 }, (_, i) => ({ n: i, name: `Scene ${i}`, fader: -96, on: false })) }
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z', { devices: [{ id: 'cl5-1', type: 'cl5', label: 'CL5 1' }], deviceState: { 'cl5-1': cl5 } }))
  const stored = (rows.get('a') as { data: { deviceState: unknown } }).data.deviceState
  expect(isPacked(stored)).toBe(true)
  expect(JSON.stringify(rows.get('a')).length).toBeLessThan(JSON.stringify(cl5).length / 5)
  expect((await repo.list())[0].deviceState).toEqual({ 'cl5-1': cl5 })
  expect((await repo.get('a'))?.deviceState).toEqual({ 'cl5-1': cl5 })
})

it('old rows with plain device state still open', async () => {
  const { repo, rows } = setup()
  rows.set('old', {
    id: 'old', kind: 'project', name: 'Eski', notes: '', format_version: 1,
    data: { devices: [{ id: 'cl5-1', type: 'cl5', label: 'CL5 1' }], cables: [], sources: ['silent'], deviceState: { 'cl5-1': { v: 1 } } },
    created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-01T00:00:00.000Z',
  })
  expect((await repo.list())[0].deviceState).toEqual({ 'cl5-1': { v: 1 } })
})

it('a broken packed device state opens the project without it', async () => {
  const { repo, rows } = setup()
  rows.set('bad', {
    id: 'bad', kind: 'project', name: 'Bozuk', notes: '', format_version: 2,
    data: { devices: [{ id: 'cl5-1', type: 'cl5', label: 'CL5 1' }], cables: [], sources: ['silent'], deviceState: 'gz1:bozuk' },
    created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-01T00:00:00.000Z',
  })
  const back = (await repo.list())[0]
  expect(back.devices).toHaveLength(1)
  expect(back.deviceState).toBeUndefined()
})

it('the uploaded channel list rides in data, with its cables (the sounds stay in the browser)', async () => {
  const { repo, rows } = setup()
  const uploads = [{ id: 'a1', name: 'Kick', seconds: 60, sounding: 50 }]
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z', {
    devices: [{ id: 'rio3224d2-1', type: 'rio3224d2', label: 'Rio 1' }], sources: ['upload'], uploads,
    cables: [{ from: 'upload:a1', to: 'rio3224d2-1:IN1' }],
  }))
  expect(rows.get('a')).toMatchObject({ data: { uploads } })
  const back = (await repo.list())[0]
  expect(back.uploads).toEqual(uploads)
  expect(back.cables).toEqual([{ from: 'upload:a1', to: 'rio3224d2-1:IN1' }])
})

it('listening rides in data', async () => {
  const { repo } = setup()
  const listen = { hear: 'stage' as const, on: ['pa-1'], side: { 'pa-1': 'C' as const } }
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z', { devices: [{ id: 'pa-1', type: 'pa', label: 'PA 1' }], listen }))
  expect((await repo.list())[0].listen).toEqual(listen)
})

it('two saves of one project land in order (packing takes time)', async () => {
  const { repo } = setup()
  const big = { x: Array.from({ length: 20000 }, (_, i) => i) }
  const first = repo.save(ws('a', '2026-12-01T00:00:00.000Z', { name: 'eski', devices: [{ id: 'cl5-1', type: 'cl5', label: 'CL5 1' }], deviceState: { 'cl5-1': big } }))
  const second = repo.save(ws('a', '2026-12-02T00:00:00.000Z', { name: 'yeni' }))
  await Promise.all([first, second])
  expect((await repo.get('a'))?.name).toBe('yeni')
})

it('the stage rides in data', async () => {
  const { repo } = setup()
  const stage = { pa: 'array' as const, subs: { kind: 'stacks' as const, boxes: 4 }, order: ['wedge-1'], at: 'foh' }
  await repo.save(ws('a', '2026-12-01T00:00:00.000Z', { devices: [{ id: 'wedge-1', type: 'wedge', label: 'Wedge 1' }], stage }))
  expect((await repo.list())[0].stage).toEqual(stage)
})
