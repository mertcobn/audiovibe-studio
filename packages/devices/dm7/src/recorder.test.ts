import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createDm7State } from './model/state'

const settings = (over = {}) => ({ ...createDm7State().recorder, ...over })
// each import is a visit: the page is opened again, the browser's store stays
const visit = async () => {
  vi.resetModules()
  const r = await import('./recorder')
  const calls: { song?: unknown; play?: boolean; pos?: number; record?: boolean }[] = []
  await r.openStick()
  r.setRecorderBackend({ rate: 48000, tape: (m) => calls.push(m), decode: () => Promise.reject(new Error()) })
  return { ...r, calls, go: (cmd: string, over = {}) => r.ask(cmd, settings(over)), at: () => r.dm7Usb.getState() }
}
type Visit = Awaited<ReturnType<typeof visit>>
const written = () => new Promise((r) => setTimeout(r, 30))
const record = (r: Visit, level: number) => {
  r.go('rec')
  r.go('play')
  r.takePiece(new Float32Array(480).fill(level), new Float32Array(480), false)
  r.go('stop')
  r.takePiece(new Float32Array(0), new Float32Array(0), true)
}

beforeEach(() => { indexedDB = new IDBFactory() })

describe('RECORDER between visits', () => {
  it('a recording is still there, with its sound, when the page is opened again', async () => {
    const a = await visit()
    record(a, 0.5)
    await written()
    const b = await visit()
    expect(b.at().items.map((x) => x.title)).toEqual(['REC_0001'])
    b.go(`pick ${b.at().items[0].id}`)
    b.go('play')
    await written()
    expect(b.at().mode).toBe('play')
    const song = b.calls.at(-1)!.song as Float32Array[]
    expect([song[0].length, song[0][0]]).toEqual([480, 0.5])
  })
  it('a deleted one is gone, folders and Save List stay', async () => {
    const a = await visit()
    record(a, 0.5)
    record(a, 0.25)
    a.go('mkdir Show')
    a.go('save')
    a.go(`pick ${a.at().items[0].id}`)
    a.go('delete')
    await written()
    const b = await visit()
    expect(b.at().items.map((x) => x.title)).toEqual(['REC_0002', 'Show'])
    expect(b.at().saved[b.SONGS]).toHaveLength(2)
  })
})

describe('RECORDER transport (RM p.205-206)', () => {
  it('REC is standby, PLAY starts, PLAY pauses and goes on, STOP keeps one file', async () => {
    const r = await visit()
    r.go('rec')
    expect(r.at().mode).toBe('ready')
    r.go('play')
    expect(r.at().mode).toBe('rec')
    r.takePiece(new Float32Array(480), new Float32Array(480), false)
    r.go('play')
    expect(r.at().mode).toBe('recpause')
    r.takePiece(new Float32Array(0), new Float32Array(0), true)
    r.go('play')
    r.takePiece(new Float32Array(480), new Float32Array(480), false)
    r.go('stop')
    r.takePiece(new Float32Array(0), new Float32Array(0), true)
    expect(r.at().items).toHaveLength(1)
    expect(r.at().items[0].secs).toBeCloseTo(960 / 48000)
  })
  it('without the mixer running nothing records', async () => {
    const r = await visit()
    r.setRecorderBackend(null)
    r.go('rec')
    expect(r.at().mode).toBe('stop')
  })
  it('at the end: the next song with a Play check; Single stops; Single + Repeat plays it again', async () => {
    const r = await visit()
    record(r, 0.1); record(r, 0.2); record(r, 0.3)
    const [a, b, c] = r.at().items.map((x) => x.id)
    r.go(`check ${b}`)
    r.go(`pick ${a}`)
    const all = { single: false }
    r.go('play', all)
    r.tapeAt(1, true)
    expect(r.at().now).toBe(c)
    r.tapeAt(1, true)
    expect(r.at().mode).toBe('stop')
    r.go(`pick ${a}`)
    r.go('play', { single: true })
    r.tapeAt(1, true)
    expect(r.at().mode).toBe('stop')
    r.go('play', { single: true, repeat: true })
    r.tapeAt(1, true)
    expect([r.at().mode, r.at().now]).toEqual(['play', a])
  })
  it('PLAYBACK LINK plays its song once, after its offset', async () => {
    const r = await visit()
    record(r, 0.1); record(r, 0.2)
    r.go(`link 0.02 ${r.at().items[1].file}`, { single: false })
    expect(r.at().mode).toBe('stop')
    await written()
    expect([r.at().mode, r.at().now]).toEqual(['play', r.at().items[1].id])
    r.tapeAt(1, true)
    expect(r.at().mode).toBe('stop')
  })
  it('USB 2 is a stick of its own', async () => {
    const r = await visit()
    record(r, 0.1)
    r.go('usb 2')
    expect(r.listed(r.at())).toHaveLength(0)
    expect(r.pathText(r.at())).toBe('/YPE/SONGS')
    record(r, 0.2)
    expect(r.listed(r.at())).toHaveLength(1)
    r.go('up')
    expect(r.usbOf(r.at())).toBe(2)
    r.go('usb 1')
    expect(r.listed(r.at()).map((x) => x.title)).toEqual(['REC_0001'])
  })
})
