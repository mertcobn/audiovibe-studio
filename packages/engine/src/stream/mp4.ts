// Reads the packet table of a one-track AAC .m4a (the site's source files) so the stream worker can
// decode any part of it with WebCodecs, without decoding the whole file first (roadmap B4).
// Boxes: moov/trak/(edts/elst, mdia/(mdhd, minf/stbl/(stsd/mp4a/esds, stts, stsz, stsc, stco|co64))).
import type { PacketTrack } from './packets'

interface Box {
  type: string
  start: number
  end: number
}

function boxes(v: DataView, start: number, end: number): Box[] {
  const out: Box[] = []
  let o = start
  while (o + 8 <= end) {
    let size = v.getUint32(o)
    const type = String.fromCharCode(v.getUint8(o + 4), v.getUint8(o + 5), v.getUint8(o + 6), v.getUint8(o + 7))
    let head = 8
    if (size === 1) {
      size = Number(v.getBigUint64(o + 8))
      head = 16
    } else if (size === 0) size = end - o
    if (size < head || o + size > end) break
    out.push({ type, start: o + head, end: o + size })
    o += size
  }
  return out
}

function find(v: DataView, b: Box, path: string[]): Box | null {
  let cur: Box | null = b
  for (const t of path) {
    if (!cur) return null
    const skip = t === 'mp4a' ? 8 : 0 // stsd: version/flags + entry count
    const parent: Box = cur
    cur = boxes(v, parent.start + skip, parent.end).find((x) => x.type === t) ?? null
  }
  return cur
}

/** ES descriptor → DecoderSpecificInfo (the AudioSpecificConfig WebCodecs wants as `description`). */
function audioSpecificConfig(v: DataView, esds: Box): ArrayBuffer | undefined {
  let o = esds.start + 4
  const len = () => {
    let n = 0
    for (let k = 0; k < 4; k++) {
      const b = v.getUint8(o++)
      n = (n << 7) | (b & 0x7f)
      if (!(b & 0x80)) break
    }
    return n
  }
  while (o < esds.end) {
    const tag = v.getUint8(o++)
    const n = len()
    if (tag === 0x03) {
      const flags = v.getUint8(o + 2)
      o += 3
      if (flags & 0x80) o += 2
      if (flags & 0x40) o += 1 + v.getUint8(o)
      if (flags & 0x20) o += 2
    } else if (tag === 0x04) o += 13
    else if (tag === 0x05) return v.buffer.slice(v.byteOffset + o, v.byteOffset + o + n) as ArrayBuffer
    else o += n
  }
  return undefined
}

/** The packets of the first audio track of an m4a file. Throws on anything else. */
export function readMp4(bytes: ArrayBuffer): PacketTrack {
  const v = new DataView(bytes)
  const top = { type: '', start: 0, end: bytes.byteLength }
  const trak = find(v, top, ['moov', 'trak'])
  if (!trak) throw new Error('mp4: no track')
  const mdhd = find(v, trak, ['mdia', 'mdhd'])
  const stbl = find(v, trak, ['mdia', 'minf', 'stbl'])
  const stsd = stbl && find(v, stbl, ['stsd'])
  const mp4a = stsd && find(v, stsd, ['mp4a'])
  const esds = mp4a && boxes(v, mp4a.start + 28, mp4a.end).find((b) => b.type === 'esds')
  const stts = stbl && find(v, stbl, ['stts'])
  const stsz = stbl && find(v, stbl, ['stsz'])
  const stsc = stbl && find(v, stbl, ['stsc'])
  const stco = stbl && (find(v, stbl, ['stco']) ?? find(v, stbl, ['co64']))
  if (!mdhd || !mp4a || !esds || !stts || !stsz || !stsc || !stco) throw new Error('mp4: not an AAC track')
  const ver = v.getUint8(mdhd.start)
  const rate = v.getUint32(mdhd.start + (ver === 1 ? 20 : 12))
  // sizes
  const fixed = v.getUint32(stsz.start + 4)
  const count = v.getUint32(stsz.start + 8)
  const sizes = new Uint32Array(count)
  for (let i = 0; i < count; i++) sizes[i] = fixed || v.getUint32(stsz.start + 12 + 4 * i)
  // chunk offsets
  const wide = stco.end - stco.start > 8 && find(v, stbl, ['co64']) === stco
  const chunks = v.getUint32(stco.start + 4)
  const chunkAt = (k: number) => (wide ? Number(v.getBigUint64(stco.start + 8 + 8 * k)) : v.getUint32(stco.start + 8 + 4 * k))
  // samples per chunk → offset of every sample
  const offsets = new Uint32Array(count)
  const runs = v.getUint32(stsc.start + 4)
  let s = 0
  for (let r = 0; r < runs; r++) {
    const first = v.getUint32(stsc.start + 8 + 12 * r) - 1
    const per = v.getUint32(stsc.start + 12 + 12 * r)
    const next = r + 1 < runs ? v.getUint32(stsc.start + 8 + 12 * (r + 1)) - 1 : chunks
    for (let c = first; c < next && s < count; c++) {
      let o = chunkAt(c)
      for (let k = 0; k < per && s < count; k++) {
        offsets[s] = o
        o += sizes[s++]
      }
    }
  }
  // the edit list: priming frames before the track's first frame
  const elst = find(v, trak, ['edts', 'elst'])
  let priming = 0
  if (elst && v.getUint32(elst.start + 4) > 0) {
    priming = v.getUint8(elst.start) === 1 ? Number(v.getBigInt64(elst.start + 16)) : v.getInt32(elst.start + 12)
    if (priming < 0) priming = 0
  }
  const segDuration = elst && v.getUint32(elst.start + 4) > 0 ? (v.getUint8(elst.start) === 1 ? Number(v.getBigUint64(elst.start + 8)) : v.getUint32(elst.start + 8)) : 0
  // decode times
  const starts = new Float64Array(count)
  const entries = v.getUint32(stts.start + 4)
  let t = -priming
  let i = 0
  for (let e = 0; e < entries; e++) {
    const n = v.getUint32(stts.start + 8 + 8 * e)
    const d = v.getUint32(stts.start + 12 + 8 * e)
    for (let k = 0; k < n && i < count; k++) {
      starts[i++] = t
      t += d
    }
  }
  const total = t
  // elst segment duration is in the movie timescale (mvhd)
  const mvhd = find(v, top, ['moov', 'mvhd'])
  const movieScale = mvhd ? v.getUint32(mvhd.start + (v.getUint8(mvhd.start) === 1 ? 20 : 12)) : rate
  const frames = segDuration ? Math.min(total, Math.round((segDuration * rate) / movieScale)) : total
  return {
    codec: 'mp4a.40.2',
    rate,
    description: audioSpecificConfig(v, esds),
    bytes,
    offsets,
    sizes,
    starts,
    packetFrames: 1024,
    frames,
    preroll: 2,
  }
}
