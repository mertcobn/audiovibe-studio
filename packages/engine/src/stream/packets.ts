// A compressed track as the stream worker reads it (roadmap B3/B4): the encoded packets of one mono
// channel, where they are in `bytes`, and when they start. The site's m4a files (mp4.ts) and the
// user's uploads (Opus, encoded once when added) both come in this form.

export interface PacketTrack {
  /** WebCodecs decoder settings ('mp4a.40.2', 'opus'). */
  codec: string
  /** The codec's own rate (Opus: always 48000). */
  rate: number
  /** AudioSpecificConfig / OpusHead. */
  description?: ArrayBuffer
  bytes: ArrayBuffer
  offsets: Uint32Array
  sizes: Uint32Array
  /** Start of each packet, in frames at `rate`, on the track's timeline (negative: before the start, priming). */
  starts: Float64Array
  /** Frames per packet at `rate` (AAC 1024, Opus 960 at 20 ms). */
  packetFrames: number
  /** Length of the track at `rate`. */
  frames: number
  /** Packets decoded and thrown away before the wanted one: the decoder needs them to start cleanly. */
  preroll: number
}

/** The packet holding frame `f` (at the track's rate), or the first one after it. */
export function packetAt(p: Pick<PacketTrack, 'starts'>, f: number): number {
  const s = p.starts
  let lo = 0
  let hi = s.length - 1
  if (hi < 0 || f < s[0]) return 0
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (s[mid] <= f) lo = mid
    else hi = mid - 1
  }
  return lo
}
