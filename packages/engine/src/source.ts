// The sound source: multitrack files that play into the virtual Rio3224-D inputs.
// Pure helpers shared by the engine, the worklet and the tests.
//
// Decoded audio is kept as 16-bit blocks; blocks of digital silence are not stored
// at all (null). 26 tracks of 3:44 would take about 1 GB as float32.

/** Frames per stored block. A power of two so the worklet can index with a shift. */
export const BLOCK_SHIFT = 12
export const BLOCK = 1 << BLOCK_SHIFT

export interface SourceChannel {
  /** Rio3224-D input number (1-32). */
  input: number
  file: string
  name: string
  /** Head amp gain (dB) at which the file plays at its recorded level. */
  refGain: number
}

export interface SourceList {
  version: number
  source: string
  channels: SourceChannel[]
}

/** Quantize to 16 bit and split into blocks; all-silent blocks become null. */
export function toBlocks(samples: Float32Array): (Int16Array<ArrayBuffer> | null)[] {
  const blocks: (Int16Array<ArrayBuffer> | null)[] = []
  for (let start = 0; start < samples.length; start += BLOCK) {
    const blk = new Int16Array(BLOCK)
    let silent = true
    const end = Math.min(start + BLOCK, samples.length)
    for (let i = start; i < end; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]))
      const v = Math.round(s * 32767)
      // ±1 LSB (about -90 dBFS) counts as silence.
      if (v > 1 || v < -1) silent = false
      blk[i - start] = v
    }
    blocks.push(silent ? null : blk)
  }
  return blocks
}

/** Sample of a block list at a frame, as float. */
export function sampleAt(blocks: (Int16Array | null)[], frame: number): number {
  const blk = blocks[frame >> BLOCK_SHIFT]
  return blk ? blk[frame & (BLOCK - 1)] / 32767 : 0
}

/**
 * Linear gain applied to a file for a head amp setting. At refGain the file plays
 * as recorded; every dB of head amp gain is one dB of level.
 */
export function headAmpFactor(gainDb: number, refGainDb: number): number {
  return Math.pow(10, (gainDb - refGainDb) / 20)
}

/**
 * The head amp factor of a feed. A live source (the DAW) arrives at line level, not from a microphone:
 * a mixer whose own inputs name the gain that passes it unchanged (`liveUnity`, setPortGains) decides
 * there; a port without one (a Rio's) keeps the source's refGain. Files always use their refGain.
 */
export function feedFactor(gainDb: number | undefined, refGainDb: number, live: boolean, liveUnityDb: number | undefined): number {
  return headAmpFactor(gainDb ?? -Infinity, live ? (liveUnityDb ?? refGainDb) : refGainDb)
}

/** Position after a jump (skip back/forward), kept inside the song. */
export function seekPosition(position: number, delta: number, duration: number): number {
  return Math.max(0, Math.min(duration, position + delta))
}

/** "1:05" */
export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** Meter release: how fast a peak meter falls back (dB per second). TODO(verify) against a CL5. */
export const METER_FALL_DB_PER_S = 30

/** How long OVER stays lit after a clip, so a short clip can be seen. TODO(verify) against a CL5. */
export const OVER_HOLD_MS = 500

/** Peak meter: jumps up at once, falls back by `fall` dB per update. */
export function meterBallistics(previous: number, peak: number, fall: number): number {
  const decayed = previous - fall
  return peak >= decayed ? peak : decayed < -120 ? -Infinity : decayed
}
