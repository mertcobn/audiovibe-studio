// TC IN: listens for SMPTE time code in the sound of the computer's input and tells the console each frame.
import { LtcReader } from '../model/timeCode'

declare const sampleRate: number
declare class AudioWorkletProcessor {
  readonly port: MessagePort
}
declare function registerProcessor(name: string, ctor: new () => AudioWorkletProcessor): void

class LtcIn extends AudioWorkletProcessor {
  private reader = new LtcReader(sampleRate)
  process(inputs: Float32Array[][]) {
    const x = inputs[0]?.[0]
    if (x) this.reader.feed(x, (parts) => this.port.postMessage(parts))
    return true
  }
}
registerProcessor('pm7-ltc', LtcIn)
