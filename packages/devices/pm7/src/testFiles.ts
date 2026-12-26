// For tests: files of the USB recorder written in place, and WAV 16 bit read back, as worker and browser do it.
import { SongFile } from './audio/songFile'
import type { RecorderBackend } from './recorder'

export const fakeFiles: Pick<RecorderBackend, 'file' | 'decode'> = {
  file: (format, rate) => {
    const f = SongFile.open(format, 48000, rate)
    let last: Promise<unknown> = f
    return { add: (l, r) => { last = f.then((x) => x.add(l, r)) }, end: async () => { await last; return (await f).end() } }
  },
  decode: (data) => {
    const v = new DataView(data)
    const n = (data.byteLength - 44) / 4
    const side = (k: number) => Float32Array.from({ length: n }, (_, i) => v.getInt16(44 + i * 4 + k * 2, true) / 32768)
    return Promise.resolve({ numberOfChannels: 2, length: n, duration: n / 48000, sampleRate: 48000, getChannelData: side } as unknown as AudioBuffer)
  },
}
