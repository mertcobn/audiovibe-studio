import 'fake-indexeddb/auto'
import { expect, it, vi } from 'vitest'
import { clearSticks, readFile, readList, writeFile, writeList } from '@audiovibe/device-kit/stick'
import { localRepo } from '../data/repo'
import { addDevice, removeDevice, sticksOf } from '../domain/workspace'
import { createPanelStore } from './store'

const put = async (key: string) => { await writeList(key, ['a']); await writeFile(key, 'a', new ArrayBuffer(4)) }
const gone = async (key: string) => (await readList(key)) === undefined && (await readFile(key, 'a')) === undefined

it('the recordings leave the browser with their mixer or project; others stay', async () => {
  const store = createPanelStore({ repo: localRepo() })
  const make = async () => {
    const { id } = await store.getState().createProject('A')
    store.getState().update(id, (w) => { const r = addDevice(w, 'x32'); return r.ok ? r.ws : w })
    const ws = store.getState().workspaces.find((w) => w.id === id)!
    await put(sticksOf(ws)[0])
    return { ws, key: sticksOf(ws)[0], x32: ws.devices.find((d) => d.type === 'x32')!.id }
  }
  const a = await make()
  const b = await make()
  const c = await make()
  store.getState().update(a.ws.id, (w) => removeDevice(w, a.x32))
  await store.getState().flush()
  await vi.waitFor(async () => expect(await gone(a.key)).toBe(true))
  await store.getState().remove(b.ws.id)
  await vi.waitFor(async () => expect(await gone(b.key)).toBe(true))
  expect(await gone(c.key)).toBe(false)
  await clearSticks()
  expect(await gone(c.key)).toBe(true)
})
