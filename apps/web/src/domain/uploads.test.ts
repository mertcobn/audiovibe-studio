import { trackFeeds } from './listen'
import { channelNames, fitUpload, MAX_CHANNEL_SECONDS, MAX_TOTAL_SECONDS, MAX_UPLOAD_CHANNELS, parseUploads, type UploadChannel } from './uploads'
import { addDevice, addUploads, allDevices, emptyWorkspace, findJack, normalizeWorkspace, removeUpload, toggleSource, UPLOAD_DEVICE_ID, type Workspace } from './workspace'
import { readStored } from './stored'
import { exportWorkspace, importWorkspace } from './fileFormat'

const base = () => emptyWorkspace({ id: 'w1', kind: 'project', name: 'Test', now: '2026-12-08T00:00:00.000Z' })
function add(ws: Workspace, ...types: string[]) {
  for (const type of types) {
    const r = addDevice(ws, type)
    if (!r.ok) throw new Error(r.error)
    ws = r.ws
  }
  return ws
}
const ch = (id: string, name = id, seconds = 60, sounding = seconds): UploadChannel => ({ id, name, seconds, sounding })
const into = (ws: Workspace, rio: string) => ws.cables.filter((c) => c.to.startsWith(`${rio}:`)).map((c) => `${c.from}>${c.to.split(':')[1]}`)

describe('the site sounds and my sounds', () => {
  it('cannot both be chosen: choosing one drops the other and its cables', () => {
    let ws = add(base(), 'cl5', 'rio3224d2')
    ws = toggleSource(ws, 'builtin')
    expect(ws.cables).toHaveLength(26)
    ws = toggleSource(ws, 'upload')
    expect(ws.sources).toEqual(['upload'])
    expect(ws.cables).toEqual([])
    ws = toggleSource(ws, 'builtin')
    expect(ws.sources).toEqual(['builtin'])
    ws = toggleSource(ws, 'daw')
    expect(ws.sources).toEqual(['builtin', 'daw'])
  })
})

describe('my sounds', () => {
  it('are a source device while chosen; each channel is an output named after its file', () => {
    let ws = toggleSource(base(), 'upload')
    ws = addUploads(ws, [ch('a', 'Kick'), ch('b', 'Snare')])
    expect(allDevices(ws)[0]).toEqual({ id: UPLOAD_DEVICE_ID, type: 'upload', label: 'Yüklediğim sesler' })
    expect(findJack(ws, 'upload:b')).toMatchObject({ label: '2 Snare', direction: 'out' })
    expect(findJack(ws, 'upload:zzz')).toBeUndefined()
  })

  it('plug themselves into the first Rio IN 1, 2, 3…, then the next Rio, skipping used inputs', () => {
    let ws = toggleSource(add(base(), 'cl5', 'rio3224d2', 'rio3224d'), 'upload')
    ws = addUploads(ws, Array.from({ length: 30 }, (_, i) => ch(`c${i + 1}`)))
    expect(into(ws, 'rio3224d2-1').slice(0, 2)).toEqual(['upload:c1>IN1', 'upload:c2>IN2'])
    ws = addUploads(ws, Array.from({ length: 4 }, (_, i) => ch(`d${i + 1}`)))
    expect(into(ws, 'rio3224d2-1')).toHaveLength(32)
    expect(into(ws, 'rio3224d-1')).toEqual(['upload:d3>IN1', 'upload:d4>IN2'])
  })

  it('wire themselves when the source is chosen or the first Rio comes later', () => {
    let ws = addUploads(toggleSource(base(), 'upload'), [ch('a'), ch('b')])
    expect(ws.cables).toEqual([])
    ws = add(ws, 'rio3224d2')
    expect(into(ws, 'rio3224d2-1')).toEqual(['upload:a>IN1', 'upload:b>IN2'])
    ws = toggleSource(ws, 'builtin')
    expect(ws.uploads).toHaveLength(2)
    ws = toggleSource(ws, 'upload')
    expect(into(ws, 'rio3224d2-1')).toEqual(['upload:a>IN1', 'upload:b>IN2'])
  })

  it('removing a channel pulls its cable; the others stay where they are', () => {
    let ws = toggleSource(add(base(), 'rio3224d2'), 'upload')
    ws = addUploads(ws, [ch('a'), ch('b'), ch('c')])
    ws = removeUpload(ws, 'b')
    expect(ws.uploads?.map((u) => u.id)).toEqual(['a', 'c'])
    expect(into(ws, 'rio3224d2-1')).toEqual(['upload:a>IN1', 'upload:c>IN3'])
    expect(findJack(ws, 'upload:c')?.label).toBe('2 c')
  })

  it('play into the mixer as tracks in list order', () => {
    let ws = toggleSource(add(base(), 'cl5', 'rio3224d2'), 'upload')
    ws = addUploads(ws, [ch('a'), ch('b')])
    expect(trackFeeds(ws)).toEqual([{ track: 0, port: 'Y1.1' }, { track: 1, port: 'Y1.2' }])
    expect(trackFeeds(toggleSource(ws, 'builtin')).length).toBe(26)
  })

  it('survive saving, reading back and the project file (the sound itself stays in this browser)', () => {
    let ws = toggleSource(add(base(), 'cl5', 'rio3224d2'), 'upload')
    ws = addUploads(ws, [ch('a', 'Kick'), ch('b', 'Snare')])
    const back = readStored(JSON.parse(JSON.stringify(ws)))
    expect(back?.uploads).toEqual(ws.uploads)
    expect(back?.cables).toEqual(ws.cables)
    const file = importWorkspace(exportWorkspace(ws), new Date('2026-12-09T00:00:00Z'), 'w2')
    expect(file.ok && file.ws.uploads).toEqual(ws.uploads)
    expect(file.ok && file.ws.cables).toEqual(ws.cables)
  })

  it('a record with both sources keeps the site sounds', () => {
    const ws = normalizeWorkspace({ ...add(base(), 'rio3224d2'), sources: ['builtin', 'upload'] })
    expect(ws.sources).toEqual(['builtin'])
  })
})

describe('upload limits', () => {
  it('a channel up to 5 minutes, up to 144 channels (two CL5s), a sounding total the browser can hold', () => {
    expect(MAX_CHANNEL_SECONDS).toBe(300)
    expect(MAX_UPLOAD_CHANNELS).toBe(144)
    expect(fitUpload([], [ch('a', 'a', 301)])).toBe('tooLong')
    expect(fitUpload([], [ch('a', 'a', 300)])).toBe(null)
    expect(fitUpload(Array.from({ length: 143 }, (_, i) => ch(`c${i}`, '', 1)), [ch('x', 'x', 1), ch('y', 'y', 1)])).toBe('tooMany')
    expect(fitUpload([ch('a', 'a', 300, MAX_TOTAL_SECONDS - 10)], [ch('b', 'b', 60, 11)])).toBe('full')
    expect(fitUpload([ch('a', 'a', 300, MAX_TOTAL_SECONDS - 10)], [ch('b', 'b', 60, 10)])).toBe(null)
  })

  it('names the channels of a file: mono by its name, stereo L and R', () => {
    expect(channelNames('Kick In.wav', 1)).toEqual(['Kick In'])
    expect(channelNames('Keys.mp3', 2)).toEqual(['Keys L', 'Keys R'])
    expect(channelNames('Room.wav', 3)).toEqual(['Room 1', 'Room 2', 'Room 3'])
    expect(channelNames('.wav', 1)).toEqual(['?'])
  })

  it('reads stored channels, dropping broken ones and duplicates', () => {
    expect(parseUploads([ch('a'), { id: 'a', name: 'x', seconds: 1, sounding: 1 }, { id: 'b:c', name: 'x', seconds: 1, sounding: 1 }, { id: 'd' }, 5])).toEqual([ch('a')])
    expect(parseUploads('x')).toEqual([])
  })
})
