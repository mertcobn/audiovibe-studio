// The USB recorder inside the mixer worklet (RM p.201-206): plays a song that the main thread handed over, or hands
// over what is recorded piece by piece. It keeps no list and no files; recorder.ts does.

export type Pcm = [Int16Array | Float32Array, Int16Array | Float32Array]
/** Samples of a piece of a recording. */
export const PIECE = 9600

export class Tape {
  readonly out: [Float32Array, Float32Array]
  playing = false
  recording = false
  /** Of the song, in samples. */
  pos = 0
  private song: Pcm | null = null
  private piece: [Float32Array, Float32Array] = [new Float32Array(PIECE), new Float32Array(PIECE)]
  private n = 0
  private q: number
  private put: (l: Float32Array, r: Float32Array) => void
  constructor(q: number, put: (l: Float32Array, r: Float32Array) => void) {
    this.q = q
    this.put = put
    this.out = [new Float32Array(q), new Float32Array(q)]
  }
  load(song: Pcm | null) { this.song = song; this.pos = 0 }
  /** The next block of the song into `out`; true at its end. */
  play(): boolean {
    for (const x of this.out) x.fill(0)
    if (!this.playing || !this.song) return false
    this.song.forEach((x, k) => {
      const g = x instanceof Int16Array ? 1 / 32768 : 1
      for (let i = 0; i < this.q && this.pos + i < x.length; i++) this.out[k][i] = x[this.pos + i] * g
    })
    this.pos += this.q
    if (this.pos < this.song[0].length) return false
    this.pos = this.song[0].length
    this.playing = false
    return true
  }
  record(l: Float32Array, r: Float32Array): void {
    if (!this.recording) return
    this.piece[0].set(l, this.n)
    this.piece[1].set(r, this.n)
    this.n += this.q
    if (this.n + this.q > PIECE) this.flush()
  }
  /** What is left of a recording that stops. */
  flush(): void {
    if (this.n) this.put(this.piece[0].slice(0, this.n), this.piece[1].slice(0, this.n))
    this.n = 0
  }
}
