import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { fakeFiles } from './testFiles'
import { createPm7State } from './model/state'

// each import is a visit: the page is opened again, the browser's store stays
const visit = async () => {
  vi.resetModules()
  const r = await import('./recorder')
  const calls: { song?: unknown; play?: boolean }[] = []
  await r.openStick()
  r.setRecorderBackend({ rate: 48000, tape: (m) => calls.push(m), ...fakeFiles })
  return { ...r, calls, go: (cmd: string) => r.ask(cmd, createPm7State().recorder) }
}
const written = () => new Promise((r) => setTimeout(r, 30))
const record = (r: Awaited<ReturnType<typeof visit>>, level: number) => {
  r.go('recstart')
  r.takePiece(new Float32Array(480).fill(level), new Float32Array(480), false)
  r.go('stop')
  r.takePiece(new Float32Array(0), new Float32Array(0), true)
}

describe('the stick between visits', () => {
  it('keeps the list and the songs, and a deleted one is gone', async () => {
    const a = await visit()
    record(a, 0.5)
    record(a, 0.25)
    a.go('title Intro')
    a.go('save')
    await written()

    const b = await visit()
    const items = () => b.pm7Usb.getState().items
    expect(items().map((x) => x.title)).toEqual(['REC_0001', 'Intro'])
    expect(b.listChanged(b.pm7Usb.getState())).toBe(false)
    b.go(`pick ${items()[1].id}`)
    b.go('play')
    await written()
    expect(b.pm7Usb.getState().mode).toBe('play')
    const song = b.calls.at(-1)!.song as Int16Array[]
    expect([song[0].length, song[0][0]]).toEqual([480, 8192])
    expect(items()[1].bytes).toBe(44 + 480 * 4)
    record(b, 0.1)
    expect(items().at(-1)!.file).toBe('REC_0003.wav')
    b.go(`pick ${items()[0].id}`)
    b.go('delete')
    await written()

    const c = await visit()
    expect(c.pm7Usb.getState().items.map((x) => x.title)).toEqual(['Intro', 'REC_0003'])
  })
  it('a recording of the first version, kept as samples, still plays', async () => {
    const a = await visit()
    record(a, 0.5)
    await written()
    const { id } = a.pm7Usb.getState().items.at(-1)!
    const old = [new Int16Array(10).fill(7), new Int16Array(10)]
    await (await import('./recorderStore')).writeSong(id, old as never)
    const b = await visit()
    b.go(`pick ${id}`)
    b.go('play')
    await written()
    expect((b.calls.at(-1)!.song as Int16Array[])[0][0]).toBe(7)
  })
  it('a song that comes late from the stick does not start over a STOP', async () => {
    const a = await visit()
    const id = a.pm7Usb.getState().items[0]?.id ?? (record(a, 0.5), a.pm7Usb.getState().items[0].id)
    await written()
    const b = await visit()
    b.go(`pick ${id}`)
    b.go('play')
    b.go('stop')
    await written()
    expect(b.pm7Usb.getState().mode).toBe('stop')
  })
})
