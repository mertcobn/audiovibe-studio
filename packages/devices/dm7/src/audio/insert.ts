// A Premium Rack processor on a channel: the CL5's, the RIVAGE PM's (packages/devices/pm7, the same Yamaha plug-ins) or DaNSe.
// The effects among them have two inputs; a channel is one, so both take it and the left output goes on.

import { makeFx, type FxBase } from '@audiovibe/cl5/dsp/fxTypes'
import { makePremium } from '@audiovibe/cl5/dsp/premiumDsp'
import { makeOwnFx, makeOwnProc } from '@audiovibe/pm7/dsp/plugDsp'
import { Danse } from './danse'

export interface Insert {
  configure(p: Record<string, number | string>): void
  process(x: Float32Array, out: Float32Array, frames: number): void
  /** The external KEY IN of this quantum (set only where the rack message has a `key`: DaNSe's own `key` and `heard` are other things), and what KEY IN CUE sends to the cue (null: off). Only the Dynamic EQ4 has them. */
  key?: Float32Array | null
  heard?: Float32Array | null
}
const THROUGH: Insert = { configure: () => {}, process: (x, out) => out.set(x) }

class FxInsert implements Insert {
  private l = new Float32Array(128)
  private r = new Float32Array(128)
  private mix = 1
  private fx: FxBase
  private type: string
  constructor(fx: FxBase, type: string) { this.fx = fx; this.type = type }
  configure(p: Record<string, number | string>): void {
    this.mix = typeof p['MIX BAL'] === 'number' ? p['MIX BAL'] / 100 : 1
    this.fx.configure({ kind: 'fx', type: this.type, params: p })
  }
  process(x: Float32Array, out: Float32Array, frames: number): void {
    this.fx.process(x, x, this.l, this.r, frames, false)
    for (let i = 0; i < frames; i++) out[i] = x[i] + (this.l[i] - x[i]) * this.mix
  }
}

const OWN: Record<string, string> = { 'Dynamic EQ4': 'DynamicEQ4', 'Portico 5045': 'Portico5045', MBC4: 'MBC4' }
const FX: Record<string, string> = { Equalizer601: 'EQUALIZER601', Comp276: 'COMP276S', 'HQ. Pitch': 'HQ.PITCH' }

export function makeInsert(type: string, fs: number): Insert {
  if (type === 'DaNSe') return new Danse(fs) as unknown as Insert
  if (OWN[type]) return makeOwnProc(OWN[type], fs) ?? THROUGH
  const fx = type === 'Vintage Phaser' || type === 'Analog Delay' ? makeOwnFx(type, fs) : FX[type] ? makeFx(FX[type], fs) : null
  return fx ? new FxInsert(fx, FX[type] ?? type) : makePremium(type, fs) ?? THROUGH
}
