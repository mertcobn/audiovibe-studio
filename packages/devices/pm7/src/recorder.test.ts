import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeFiles } from './testFiles'
import { SongFile } from './audio/songFile'
import { createPm7State } from './model/state'
import { addFile, ask, freeText, listChanged, listed, pm7Usb, setRecorderBackend, takePiece, tapeAt, timeText } from './recorder'

const base = createPm7State().recorder
const calls: object[] = []
const go = (cmd: string, set = {}) => ask(cmd, { ...base, ...set })
const s = () => pm7Usb.getState()
const files = () => listed(s()).map((x) => x.file)
const take = (n = 48000) => { takePiece(new Float32Array(n).fill(0.5), new Float32Array(n), false) }
const recorded = () => { go('recstart'); take(); go('stop'); takePiece(new Float32Array(0), new Float32Array(0), true) }

beforeEach(() => {
  setRecorderBackend(null)
  pm7Usb.setState(pm7Usb.getInitialState(), true)
  calls.length = 0
  setRecorderBackend({ rate: 48000, tape: (m) => calls.push(m), ...fakeFiles })
})

describe('USB recorder', () => {
  it('REC is standby, PLAY starts and pauses it, STOP closes the file', () => {
    go('rec')
    expect(s().mode).toBe('ready')
    go('play')
    take()
    go('play')
    expect(s().mode).toBe('recpause')
    takePiece(new Float32Array(0), new Float32Array(0), true)
    expect(s().items).toHaveLength(0)
    go('play')
    take()
    expect(s().pos).toBe(2)
    go('stop')
    takePiece(new Float32Array(0), new Float32Array(0), true)
    expect(s().items[0]).toMatchObject({ file: 'REC_0001.wav', secs: 2, format: 'WAV 16bit 48kHz', check: true })
    expect(s()).toMatchObject({ mode: 'stop', cur: s().items[0].id })
  })
  it('a recording stopped while it pauses is kept', () => {
    go('recstart'); take(); go('play'); takePiece(new Float32Array(0), new Float32Array(0), true); go('stop')
    expect(files()).toEqual(['REC_0001.wav'])
  })
  it('the format and rate chosen are those of the file; its size is the real one', async () => {
    go('recstart', { format: 'MP3 192kbps', rate: '44.1kHz' }); take(); go('stop'); takePiece(new Float32Array(0), new Float32Array(0), true)
    expect(s().items[0]).toMatchObject({ file: 'REC_0001.mp3', format: 'MP3 192kbps 44.1kHz', secs: 1 })
    await vi.waitFor(() => expect(s().items[0].bytes).toBeGreaterThan(0))
    expect(Math.abs(s().items[0].bytes - 24000)).toBeLessThan(3000)
  })
  it('a brought MP3 shows the title and artist of its ID3 tag, and its own rate', async () => {
    const f = await SongFile.open('MP3 320kbps', 48000, 44100)
    f.add(new Float32Array(48000), new Float32Array(48000))
    const text = (id: string, v: string) => [...id].map((c) => c.charCodeAt(0)).concat([0, 0, 0, v.length + 1, 0, 0, 0], [...v].map((c) => c.charCodeAt(0)))
    const frames = [...text('TIT2', 'Intro'), ...text('TPE1', 'Band')]
    await addFile(new File([Uint8Array.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, frames.length, ...frames]), f.end()], 'x01.mp3'))
    expect(s().items[0]).toMatchObject({ title: 'Intro', artist: 'Band', file: 'x01.mp3', format: 'MP3 320kbps 44.1kHz' })
  })
  it('AUTO REC closes the file and goes on in a new one', () => {
    go('autorec'); take(); go('autorec')
    takePiece(new Float32Array(0), new Float32Array(0), true)
    expect(files()).toEqual(['REC_0001.wav'])
    expect(s().mode).toBe('rec')
  })
  it('SINGLE and REPEAT decide what plays at the end of a song', () => {
    recorded(); recorded(); recorded()
    const [a, b, c] = s().items.map((x) => x.id)
    go(`check ${b}`)
    const after = (from: number, set: object) => { go(`pick ${from}`); go('stop', set); go(`pick ${from}`); go('play', set); tapeAt(1, true); return s().now }
    expect(after(a, {})).toBe(c)
    expect(after(c, {})).toBe(-1)
    expect(s().mode).toBe('stop')
    expect(after(c, { repeat: true })).toBe(a)
    expect(after(a, { single: true })).toBe(-1)
    expect(after(a, { single: true, repeat: true })).toBe(a)
  })
  it('REW goes to the start, then to the song before; FF to the next; held they wind', () => {
    vi.useFakeTimers()
    recorded(); recorded()
    const [a, b] = s().items.map((x) => x.id)
    go(`pick ${b}`); go('play'); tapeAt(0.8, false)
    go('rew')
    expect([s().now, s().pos]).toEqual([b, 0])
    go('rew')
    expect(s().now).toBe(a)
    go('ff')
    expect(s().now).toBe(b)
    go('wind 1'); vi.advanceTimersByTime(50); go('wind 1')
    expect(s().pos).toBe(0)
    go('wind 1'); vi.advanceTimersByTime(110); go('wind 1')
    expect(s().pos).toBe(1)
    vi.useRealTimers()
  })
  it('orders, sorts, saves and reloads the list; folders hold recordings', () => {
    recorded(); recorded()
    go('save')
    expect(listChanged(s())).toBe(false)
    go('shift -1')
    expect(files()).toEqual(['REC_0002.wav', 'REC_0001.wav'])
    expect(listChanged(s())).toBe(true)
    go('reload')
    expect(files()).toEqual(['REC_0001.wav', 'REC_0002.wav'])
    go('sort file'); go('sort file')
    expect(files()).toEqual(['REC_0002.wav', 'REC_0001.wav'])
    go('title ' + 'Opening song')
    expect(s().items.some((x) => x.title === 'Opening song')).toBe(true)
    go('mkdir LIVE')
    go(`open ${s().items.find((x) => x.dir)!.id}`)
    expect(s().path).toBe('/YPE/SONGS/LIVE/')
    recorded()
    expect(files()).toEqual(['REC_0003.wav'])
    go('up'); go('up')
    expect(s().path).toBe('/YPE/SONGS/')
    go(`pick ${s().items.find((x) => x.dir)!.id}`); go('delete')
    expect(s().items).toHaveLength(2)
  })
  it('PLAYBACK LINK plays its file once after the offset, whatever the PLAY MODE', () => {
    vi.useFakeTimers()
    recorded(); recorded()
    const [a, b] = s().items.map((x) => x.id)
    go(`pick ${b}`); go('play')
    go('link 1.5 REC_0001.wav', { repeat: true })
    expect(s().mode).toBe('stop')
    vi.advanceTimersByTime(1600)
    expect(s()).toMatchObject({ mode: 'play', now: a })
    tapeAt(1, true)
    expect(s().mode).toBe('stop')
    vi.useRealTimers()
  })
  it('writes times and free size as the screen does', () => {
    expect(timeText(3671)).toBe('01:01:11')
    expect(freeText(s())).toBe('7.49GB (100%)')
  })
})
