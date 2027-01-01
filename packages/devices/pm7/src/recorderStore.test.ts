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

describe('a stick for each mixer of each project', () => {
  it('another project starts with an empty stick, the first one keeps its own', async () => {
    const a = await visit()
    a.setStick('p1/pm7-1/0')
    await a.openStick()
    record(a, 0.5)
    await written()
    a.setStick('p2/pm7-1/0')
    await a.openStick()
    expect(a.pm7Usb.getState().items).toEqual([])
    record(a, 0.1)
    await written()
    a.setStick('p1/pm7-1/0')
    await a.openStick()
    const { items } = a.pm7Usb.getState()
    expect(items).toHaveLength(1)
    a.go(`pick ${items[0].id}`)
    a.go('play')
    await written()
    expect((a.calls.at(-1)!.song as Int16Array[])[0][0]).toBe(16384)
  })
  it('a recording that ends after the project was left goes to that project', async () => {
    const a = await visit()
    a.setStick('p3/pm7-1/0')
    await a.openStick()
    a.go('recstart')
    a.takePiece(new Float32Array(480).fill(0.5), new Float32Array(480), false)
    a.setStick('p4/pm7-1/0')
    a.takePiece(new Float32Array(0), new Float32Array(0), true)
    await written()
    expect(a.pm7Usb.getState().items).toEqual([])
    a.setStick('p3/pm7-1/0')
    await a.openStick()
    expect(a.pm7Usb.getState().items).toMatchObject([{ title: 'REC_0001', bytes: 44 + 480 * 4 }])
  })
})
