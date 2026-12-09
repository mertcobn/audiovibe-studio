// A dropped sound file → channels in the engine's form. The browser decodes any format it plays
// (wav, mp3, m4a, flac, ogg…) and resamples it to the engine's rate; each channel of the file is a
// mono track, kept as 16-bit blocks without its silent parts ("formatı hafifletip": like the site's
// tracks once loaded).
import { BLOCK, SAMPLE_RATE, toBlocks, type TrackData } from '@audiovibe/engine'
import { channelNames, MAX_CHANNEL_SECONDS, peakDb, SILENT_PEAK } from '../domain/uploads'

/** Larger files are not read (a 5-minute 24-bit 96 kHz stereo wav is about 170 MB). */
export const MAX_FILE_BYTES = 400 * 1024 * 1024

export interface DecodedChannel {
  name: string
  seconds: number
  sounding: number
  /** dBFS, at least SILENT_PEAK. */
  peak: number
  track: TrackData
}

export type DecodeResult = { ok: true; channels: DecodedChannel[] } | { ok: false; error: 'unreadable' | 'tooLong' | 'tooBig' }

export async function decodeUpload(file: File): Promise<DecodeResult> {
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: 'tooBig' }
  let audio: AudioBuffer
  try {
    const ctx = new OfflineAudioContext(1, 1, SAMPLE_RATE)
    audio = await ctx.decodeAudioData(await file.arrayBuffer())
  } catch {
    return { ok: false, error: 'unreadable' }
  }
  const seconds = audio.length / SAMPLE_RATE
  if (seconds > MAX_CHANNEL_SECONDS) return { ok: false, error: 'tooLong' }
  const names = channelNames(file.name, audio.numberOfChannels)
  return {
    ok: true,
    channels: names.map((name, c) => {
      const blocks = toBlocks(audio.getChannelData(c))
      const kept = blocks.filter((b) => b !== null).length
      const buffers = blocks.map((b) => (b ? b.buffer : null))
      return { name, seconds, sounding: Math.min(seconds, (kept * BLOCK) / SAMPLE_RATE), peak: Math.max(SILENT_PEAK, peakDb(buffers)), track: { blocks: buffers, length: audio.length } }
    }),
  }
}
