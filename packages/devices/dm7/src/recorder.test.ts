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

describe('a stick for each mixer of each project', () => {
  it('another project starts with an empty stick, the first one keeps its own', async () => {
    const a = await visit()
    a.setStick('p1/dm7-1/0')
    await a.openStick()
    record(a, 0.5)
    await written()
    a.setStick('p2/dm7-1/0')
    await a.openStick()
    expect(a.dm7Usb.getState().items).toEqual([])
    record(a, 0.1)
    await written()
    a.setStick('p1/dm7-1/0')
    await a.openStick()
    const { items } = a.dm7Usb.getState()
    expect(items).toHaveLength(1)
    a.go(`pick ${items[0].id}`)
    a.go('play')
    await written()
    expect((a.calls.at(-1)!.song as Float32Array[])[0][0]).toBe(0.5)
  })
  it('a recording that ends after the project was left goes to that project', async () => {
    const a = await visit()
    a.setStick('p3/dm7-1/0')
    await a.openStick()
    a.go('rec')
    a.go('play')
    a.takePiece(new Float32Array(480).fill(0.5), new Float32Array(480), false)
    a.setStick('p4/dm7-1/0')
    a.takePiece(new Float32Array(0), new Float32Array(0), true)
    await written()
    expect(a.dm7Usb.getState().items).toEqual([])
    a.setStick('p3/dm7-1/0')
    await a.openStick()
    expect(a.dm7Usb.getState().items).toMatchObject([{ title: 'REC_0001' }])
  })
})

describe('Save File: a recording as a file of its Rec Format', () => {
  const save = async (format: string) => {
    const r = await visit()
    r.go('rec', { format })
    r.go('play', { format })
    // a second of 1 kHz at the console's 48 kHz
    const x = Float32Array.from({ length: 48000 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 1000 * i) / 48000))
    r.takePiece(x, new Float32Array(48000), false)
    r.go('stop', { format })
    r.takePiece(new Float32Array(0), new Float32Array(0), true)
    const f = (await r.fileOf(r.at().items[0].id))!
    return { name: f.name, v: new DataView(f.data), size: f.data.byteLength - 44 }
  }
  it('96 kHz 24 bit: the header, twice the frames, the same sound', async () => {
    const { name, v, size } = await save('WAV 96kHz 24bit')
    expect(name).toBe('REC_0001.wav')
    expect([v.getUint32(24, true), v.getUint16(34, true)]).toEqual([96000, 24])
    expect(size / 6).toBeCloseTo(96000, -2)
    // a quarter period of 1 kHz is 24 frames at 96 kHz; well inside, the sine is at its peak there
    const at = (i: number) => { const o = 44 + i * 6; return ((v.getUint8(o) | (v.getUint8(o + 1) << 8) | (v.getInt8(o + 2) << 16)) / 2 ** 23) }
    const peak = Math.max(...Array.from({ length: 960 }, (_, i) => at(40000 + i)))
    expect(peak).toBeCloseTo(0.5, 2)
    const up = Array.from({ length: 960 }, (_, i) => i).filter((i) => at(40000 + i) < 0 && at(40001 + i) >= 0)
    expect(up).toHaveLength(10)
  })
  it('48 kHz 16 bit stays at the console\'s rate', async () => {
    const { v, size } = await save('WAV 48kHz 16bit')
    expect([v.getUint32(24, true), v.getUint16(34, true), size / 4]).toEqual([48000, 16, 48000])
  })
})
