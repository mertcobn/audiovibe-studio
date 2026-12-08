// AudioWorklet: the console's oscillator (RM p117-118). Output 0 = ODD(L), output 1 = EVEN(R),
// full level; the mixing engine (mixWorklet.ts) takes them as its last two inputs and applies the
// LEVEL knobs and the ASSIGN field with the gains of model/oscillator.ts.
//
// Runs in the AudioWorkletGlobalScope, so it may not import anything with side effects.

import { OscGenerator, type OscParams } from './oscillatorDsp'

declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void
declare const sampleRate: number

export type ToOscWorklet = { t: 'params'; params: OscParams }

class OscillatorProcessor extends AudioWorkletProcessor {
  private gen = new OscGenerator(sampleRate)

  constructor() {
    super()
    this.port.onmessage = (e: MessageEvent<ToOscWorklet>) => this.gen.set(e.data.params)
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    this.gen.render(outputs[0][0], outputs[1][0])
    return true
  }
}

registerProcessor('console-oscillator', OscillatorProcessor)
