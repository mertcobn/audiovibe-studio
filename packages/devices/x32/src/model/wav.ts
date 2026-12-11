// The USB recorder's files: 16-bit stereo WAV (the X32 records 16-bit WAV at the console's rate; UM 5.17).

export function encodeWav(l: Float32Array, r: Float32Array, rate: number): ArrayBuffer {
  const n = Math.min(l.length, r.length)
  const buf = new ArrayBuffer(44 + n * 4)
  const v = new DataView(buf)
  const text = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)))
  text(0, 'RIFF')
  v.setUint32(4, 36 + n * 4, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 2, true)
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * 4, true)
  v.setUint16(32, 4, true)
  v.setUint16(34, 16, true)
  text(36, 'data')
  v.setUint32(40, n * 4, true)
  const s16 = (x: number) => Math.round(Math.max(-1, Math.min(1, x)) * 32767)
  for (let i = 0; i < n; i++) {
    v.setInt16(44 + i * 4, s16(l[i]), true)
    v.setInt16(46 + i * 4, s16(r[i]), true)
  }
  return buf
}

/** Reads a 16-bit PCM WAV (mono or stereo); null if it is anything else. */
export function decodeWav(buf: ArrayBuffer): { l: Float32Array; r: Float32Array; rate: number } | null {
  if (buf.byteLength < 44) return null
  const v = new DataView(buf)
  const tag = (o: number) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3))
  if (tag(0) !== 'RIFF' || tag(8) !== 'WAVE') return null
  let o = 12
  let ch = 0
  let rate = 0
  let bits = 0
  let fmt = 0
  while (o + 8 <= buf.byteLength) {
    const id = tag(o)
    const size = v.getUint32(o + 4, true)
    if (id === 'fmt ') {
      fmt = v.getUint16(o + 8, true)
      ch = v.getUint16(o + 10, true)
      rate = v.getUint32(o + 12, true)
      bits = v.getUint16(o + 22, true)
    } else if (id === 'data') {
      if (fmt !== 1 || bits !== 16 || (ch !== 1 && ch !== 2)) return null
      const n = Math.floor(Math.min(size, buf.byteLength - o - 8) / (2 * ch))
      const l = new Float32Array(n)
      const r = new Float32Array(n)
      for (let i = 0; i < n; i++) {
        l[i] = v.getInt16(o + 8 + i * 2 * ch, true) / 32768
        r[i] = ch === 2 ? v.getInt16(o + 10 + i * 4, true) / 32768 : l[i]
      }
      return { l, r, rate }
    }
    o += 8 + size + (size & 1)
  }
  return null
}

/** "R_20261211-1530.wav": the name of a new recording. */
export function recordingName(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `R_${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.wav`
}
