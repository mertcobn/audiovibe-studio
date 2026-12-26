// Writes a recording of the USB recorder into its file beside the page, so that encoding never holds up the screen.
import { SongFile } from './songFile'

export type ToSongWorker = { t: 'open'; format: string; from: number; rate: number } | { t: 'add'; l: Float32Array; r: Float32Array } | { t: 'end' }
let file: Promise<SongFile>
// one after another, also while the encoder is still being fetched
let last: Promise<unknown> = Promise.resolve()
const scope = self as unknown as { onmessage: (e: MessageEvent<ToSongWorker>) => void; postMessage(m: ArrayBuffer | null, move: Transferable[]): void }
scope.onmessage = ({ data: m }) => {
  if (m.t === 'open') file = SongFile.open(m.format, m.from, m.rate)
  last = last.then(async () => {
    if (m.t === 'add') (await file).add(m.l, m.r)
    if (m.t === 'end') { const data = (await file).end(); scope.postMessage(data, [data]) }
  }).catch((err: unknown) => { console.error('PM7 recorder: the file could not be written', err); if (m.t === 'end') scope.postMessage(null, []) })
}
