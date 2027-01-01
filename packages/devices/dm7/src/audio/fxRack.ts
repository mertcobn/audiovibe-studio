// Runs in the AudioWorkletGlobalScope, so it may not import anything with side effects.
import { makeFx, type FxBase } from '@audiovibe/cl5/dsp/fxTypes'
import { Reverb } from '@audiovibe/cl5/dsp/reverbDsp'
import { makeDm7Fx } from './ownFx'
import type { FxRun } from './protocol'

const Q = 128
const NOTHING = new Float32Array(Q)

/** An FX rack: a reverb (reverbDsp) or another type (fxTypes), mono in, stereo out. */
export class Fx {
  rev: Reverb | null = null
  fx: FxBase | null = null
  type = ''
  src = -1
  ret = 0
  private mix = 1
  private left = false
  outL = new Float32Array(Q)
  outR = new Float32Array(Q)
  private readonly fs: number
  constructor(fs: number) {
    this.fs = fs
  }
  set(r: FxRun) {
    this.mix = r.mix ?? 1
    this.left = r.left ?? false
    if (r.kind === 'rev') {
      this.fx = null
      if (!this.rev) this.rev = new Reverb(this.fs)
      this.rev.configure(r.settings)
      this.type = 'rev'
    } else {
      this.rev = null
      if (!this.fx || this.type !== r.settings.type) this.fx = makeDm7Fx(r.settings.type, this.fs) ?? makeFx(r.settings.type, this.fs)
      this.fx?.configure(r.settings)
      this.type = r.settings.type
    }
  }
  run(input: Float32Array, silent: boolean) {
    if (this.rev) this.rev.process(input, this.outL, this.outR, silent)
    else if (this.fx) this.fx.process(input, this.left ? NOTHING : input, this.outL, this.outR, Q, silent)
    else {
      this.outL.fill(0)
      this.outR.fill(0)
    }
    if (this.mix < 1) for (const o of [this.outL, this.outR]) for (let i = 0; i < Q; i++) o[i] = input[i] + (o[i] - input[i]) * this.mix
  }
}
