// Which parts of the song the worklet should hold while streaming (roadmap B4): the next AHEAD
// seconds from the playhead (across the loop point when looping) and a little behind it, in
// segments of SEG frames. The rest is dropped, so memory stays small however long the song is.
import { BLOCK } from '../source'

/** Blocks per segment: what the worker decodes in one go (~0.74 s). */
export const SEG_BLOCKS = 8
export const SEG = BLOCK * SEG_BLOCKS

/** Decoded ahead of the playhead and kept behind it, in frames at 44.1 kHz. */
export const AHEAD = 20 * 44100
export const BEHIND = 2 * 44100

/** Segments to hold, nearest the playhead first (ahead before behind). `song`: longest track, in frames. */
export function wantedSegments(pos: number, song: number, loop: boolean, ahead = AHEAD, behind = BEHIND): number[] {
  if (song <= 0) return []
  const last = Math.ceil(song / SEG) - 1
  const at = Math.min(Math.max(0, Math.floor(pos / SEG)), last)
  const out: number[] = []
  const seen = new Set<number>()
  const add = (s: number) => {
    if (!seen.has(s)) {
      seen.add(s)
      out.push(s)
    }
  }
  const aheadSegs = Math.ceil(ahead / SEG)
  for (let k = 0; k <= aheadSegs; k++) {
    let s = at + k
    if (s > last) {
      if (!loop) break
      s -= last + 1
      if (s > last) break
    }
    add(s)
  }
  const behindSegs = Math.ceil(behind / SEG)
  for (let k = 1; k <= behindSegs && at - k >= 0; k++) add(at - k)
  return out
}
