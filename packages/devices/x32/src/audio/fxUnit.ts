// One effect slot of the X32: what fxParams.ts made of its knobs, run on 128 stereo frames. A type is one
// processor, or several joined: `dual` (one per side), `pair` (two side by side) and `chain`.

import { makeFx, type FxBase } from '@audiovibe/cl5/dsp/fxTypes'
import { Reverb } from '@audiovibe/cl5/dsp/reverbDsp'
import type { FxRun } from './fxParams'
import { makeInsert, type InsertFx } from './insertFx'

const Q = 128
const partsOf = (r: FxRun): FxRun[] => (r.kind === 'dual' || r.kind === 'pair' ? [r.a, r.b] : r.kind === 'chain' ? r.runs : [])

export class FxUnit {
  readonly outL = new Float32Array(Q)
  readonly outR = new Float32Array(Q)
  private readonly fs: number
  private rev: Reverb | null = null
  private fx: FxBase | null = null
  private ins: InsertFx | null = null
  private parts: FxUnit[] = []
  private r: FxRun | null = null
  private type = ''
  private mono = new Float32Array(Q)
  private a = new Float32Array(Q)
  private b = new Float32Array(Q)
  constructor(fs: number) {
    this.fs = fs
  }

  set(r: FxRun) {
    const parts = partsOf(r)
    const type = parts.length ? `${r.kind}${parts.length}` : r.kind === 'rev' ? 'rev' : r.kind === 'ins' && r.settings.type === 'premium' ? r.settings.name : 'settings' in r && 'type' in r.settings ? r.settings.type : ''
    if (!this.r || this.r.kind !== r.kind || this.type !== type) {
      this.rev = r.kind === 'rev' ? new Reverb(this.fs) : null
      this.fx = r.kind === 'fx' ? makeFx(r.settings.type, this.fs) : null
      this.ins = r.kind === 'ins' ? makeInsert(r.settings, this.fs) : null
      this.parts = parts.map(() => new FxUnit(this.fs))
    }
    this.r = r
    this.type = type
    if (r.kind === 'rev') this.rev!.configure(r.settings)
    else if (r.kind === 'fx') this.fx?.configure(r.settings)
    else if (r.kind === 'ins') this.ins!.configure(r.settings)
    parts.forEach((p, k) => this.parts[k].set(p))
  }

  /** Runs on its left and right input; silent: nothing came in. A reverb hears both summed. */
  run(input: Float32Array, right: Float32Array, silent: boolean) {
    const { outL, outR, r } = this
    if (this.rev) {
      if (right !== input) for (let i = 0; i < Q; i++) this.mono[i] = (input[i] + right[i]) * 0.5
      this.rev.process(right === input ? input : this.mono, outL, outR, silent)
    } else if (this.fx) {
      // a type of one input hears both sides
      const one = r?.kind === 'fx' && r.mono && right !== input
      if (one) for (let i = 0; i < Q; i++) this.mono[i] = (input[i] + right[i]) * 0.5
      this.fx.process(one ? this.mono : input, one ? this.mono : right, outL, outR, Q, silent)
    } else if (this.ins) this.ins.process(input, right, outL, outR, Q)
    else if (r?.kind === 'dual') this.dual(r, input, right, silent)
    else if (r?.kind === 'pair') this.pair(r, input, right, silent)
    else if (r?.kind === 'chain') {
      let l = input
      let rt = right
      for (const p of this.parts) {
        p.run(l, rt, silent && l === input)
        l = p.outL
        rt = p.outR
      }
      outL.set(l)
      outR.set(rt)
    } else {
      outL.fill(0)
      outR.fill(0)
    }
    if (!r) return
    if (r.level) {
      const g = Math.pow(10, r.level / 20)
      for (let i = 0; i < Q; i++) {
        outL[i] *= g
        outR[i] *= g
      }
    }
    const m = r.mix ?? 1
    if (m < 1) for (let i = 0; i < Q; i++) {
      outL[i] = input[i] * (1 - m) + outL[i] * m
      outR[i] = right[i] * (1 - m) + outR[i] * m
    }
  }

  /** The first on the left side, the second on the right; `ms`: on their sum and their difference. */
  private dual(r: Extract<FxRun, { kind: 'dual' }>, input: Float32Array, right: Float32Array, silent: boolean) {
    const [a, b] = this.parts
    let l = input
    let rt = right
    if (r.ms) {
      l = this.a
      rt = this.b
      for (let i = 0; i < Q; i++) {
        l[i] = (input[i] + right[i]) * 0.5
        rt[i] = (input[i] - right[i]) * 0.5
      }
    }
    a.run(l, l, silent)
    b.run(rt, rt, silent)
    if (r.ms) for (let i = 0; i < Q; i++) {
      this.outL[i] = a.outL[i] + b.outL[i]
      this.outR[i] = a.outL[i] - b.outL[i]
    }
    else {
      this.outL.set(a.outL)
      this.outR.set(b.outL)
    }
  }

  /** Both on the sound, the second also (or only) on what the first made. */
  private pair(r: Extract<FxRun, { kind: 'pair' }>, input: Float32Array, right: Float32Array, silent: boolean) {
    const [a, b] = this.parts
    a.run(input, right, silent)
    for (let i = 0; i < Q; i++) {
      this.a[i] = input[i] * r.dry + a.outL[i] * r.feed
      this.b[i] = right[i] * r.dry + a.outR[i] * r.feed
    }
    b.run(this.a, this.b, false)
    for (let i = 0; i < Q; i++) {
      this.outL[i] = a.outL[i] * r.ga + b.outL[i] * r.gb
      this.outR[i] = a.outR[i] * r.ga + b.outR[i] * r.gb
    }
  }

  /** As an insert: the signal replaced by the effect. `side` 0: a mono channel hears both sides summed
   * (of a dual type the left); 1 / 2: the slot's left / right side, of the first / second channel it is
   * inserted into. */
  insert(b: Float32Array, side: number) {
    this.keep.set(b)
    this.run(this.keep, this.keep, false)
    if (side || this.r?.kind === 'dual') b.set(side === 2 ? this.outR : this.outL)
    else for (let i = 0; i < Q; i++) b[i] = (this.outL[i] + this.outR[i]) * 0.5
  }
  private keep = new Float32Array(Q)
}
