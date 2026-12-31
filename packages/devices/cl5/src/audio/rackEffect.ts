// The effect of an EFFECT rack as the mixer runs it: a reverb (reverbDsp.ts) or one of the other
// effect types (fxTypes.ts), behind one face. Pure code: the mixing worklet (mixWorklet.ts) runs it.

import { Reverb, type ReverbSettings } from './reverbDsp'
import { makeFx, type FxBase, type FxSettings } from './fxTypes'

/** What the model sends for an EFFECT rack: reverb settings, or an effect type and its parameters. */
export type RackEffectSettings = ReverbSettings | FxSettings

export const isFxSettings = (s: RackEffectSettings): s is FxSettings => 'kind' in s && s.kind === 'fx'

/** One rack's effect: stereo in (a mono effect listens to L), stereo out. */
export interface EffectUnit {
  /** True while there is anything to compute (input or a ringing tail). */
  readonly active: boolean
  configure(s: RackEffectSettings): void
  reset(): void
  process(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number, silentIn: boolean): void
  /** Gain reduction since the last read (fxTypes.ts FxBase.takeGr); empty when the type has no meter. */
  takeGr(): number[]
}

class ReverbUnit implements EffectUnit {
  private dsp: Reverb
  private mono = new Float32Array(128)
  constructor(fs: number) {
    this.dsp = new Reverb(fs)
  }
  get active(): boolean {
    return this.dsp.active
  }
  configure(s: RackEffectSettings): void {
    if (!isFxSettings(s)) this.dsp.configure(s)
  }
  reset(): void {
    this.dsp.reset()
  }
  /** The reverb is mono in: two different inputs are heard as their middle. */
  process(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number, silentIn: boolean): void {
    let x = inL
    if (inR !== inL) {
      if (this.mono.length < frames) this.mono = new Float32Array(frames)
      x = this.mono
      for (let i = 0; i < frames; i++) x[i] = (inL[i] + inR[i]) * 0.5
    }
    this.dsp.process(x.length === frames ? x : x.subarray(0, frames), outL, outR, silentIn)
  }
  takeGr(): number[] {
    return []
  }
}

class FxUnit implements EffectUnit {
  private fx: FxBase
  constructor(fx: FxBase) {
    this.fx = fx
  }
  get active(): boolean {
    return this.fx.active
  }
  configure(s: RackEffectSettings): void {
    if (isFxSettings(s)) this.fx.configure(s)
  }
  reset(): void {
    this.fx.reset()
  }
  process(inL: Float32Array, inR: Float32Array, outL: Float32Array, outR: Float32Array, frames: number, silentIn: boolean): void {
    this.fx.process(inL, inR, outL, outR, frames, silentIn)
  }
  takeGr(): number[] {
    return this.fx.takeGr()
  }
}

/** A new unit for the settings (configured), or null for an unknown effect type. */
export function makeEffectUnit(s: RackEffectSettings, fs: number): EffectUnit | null {
  let u: EffectUnit
  if (isFxSettings(s)) {
    const fx = makeFx(s.type, fs)
    if (!fx) return null
    u = new FxUnit(fx)
  } else u = new ReverbUnit(fs)
  u.configure(s)
  return u
}

/**
 * Does going from `a` to `b` need a new unit (the old one rings out while the new one fades in)?
 * Another effect type, or a reverb's tone or size; other knobs change in place.
 */
export function needsNewUnit(a: RackEffectSettings, b: RackEffectSettings): boolean {
  if (isFxSettings(a) || isFxSettings(b)) return !(isFxSettings(a) && isFxSettings(b) && a.type === b.type)
  return a.tone !== b.tone || (a.size ?? 1) !== (b.size ?? 1)
}
