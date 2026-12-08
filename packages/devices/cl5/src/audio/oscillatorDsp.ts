// The oscillator's waveforms (RM p117-118): SINE WAVE, SINE WAVE 2CH, PINK NOISE and BURST NOISE,
// with the noise's HPF and LPF. The LEVEL knobs and OUTPUT are gains in the console model
// (model/oscillator.ts), so this makes the waveforms at full level: a sine peaks at 0 dBFS.
// Output 0 is ODD(L), output 1 EVEN(R) (only SINE WAVE 2CH plays on it).
//
// Pure code without side effects: the oscillator worklet (oscWorklet.ts) runs it.

import type { OscMode } from '../model/monitor'

export interface OscParams {
  mode: OscMode
  freq: number
  freqR: number
  hpf: { on: boolean; freq: number }
  lpf: { on: boolean; freq: number }
  /** BURST NOISE, seconds. */
  width: number
  interval: number
  /** False while OUTPUT is off: silence, nothing computed. */
  running: boolean
}

/**
 * Pink noise level: the same RMS as a sine at the same LEVEL (-3 dB under the sine's peak).
 * TODO(verify): the manual does not say how the noise level relates to the LEVEL knob.
 */
export const PINK_RMS = Math.SQRT1_2
/** Paul Kellet's pink filter on uniform white noise has an RMS of about this, measured (oscillatorDsp.test.ts). */
const KELLET_RMS = 1.773

/** A 12 dB/oct Butterworth biquad (RBJ cookbook). TODO(verify): the slope of the noise HPF/LPF. */
class Biquad {
  private b0 = 1
  private b1 = 0
  private b2 = 0
  private a1 = 0
  private a2 = 0
  private x1 = 0
  private x2 = 0
  private y1 = 0
  private y2 = 0

  set(type: 'highpass' | 'lowpass', freq: number, rate: number) {
    const w = (2 * Math.PI * Math.min(freq, rate * 0.45)) / rate
    const cos = Math.cos(w)
    const alpha = Math.sin(w) / (2 * Math.SQRT1_2)
    const a0 = 1 + alpha
    const k = type === 'lowpass' ? (1 - cos) / 2 : (1 + cos) / 2
    this.b0 = k / a0
    this.b1 = (type === 'lowpass' ? 1 - cos : -(1 + cos)) / a0
    this.b2 = k / a0
    this.a1 = (-2 * cos) / a0
    this.a2 = (1 - alpha) / a0
  }

  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2
    this.x2 = this.x1
    this.x1 = x
    this.y2 = this.y1
    this.y1 = y
    return y
  }
}

export class OscGenerator {
  private p: OscParams = {
    mode: 'PINK NOISE',
    freq: 1000,
    freqR: 400,
    hpf: { on: false, freq: 80 },
    lpf: { on: false, freq: 10000 },
    width: 0.1,
    interval: 1,
    running: false,
  }
  private phase = [0, 0]
  private pink = [0, 0, 0, 0, 0, 0, 0]
  private hpf = new Biquad()
  private lpf = new Biquad()
  /** BURST NOISE: samples since the burst started. */
  private burstPos = 0
  private readonly rate: number
  private readonly random: () => number

  constructor(rate: number, random: () => number = Math.random) {
    this.rate = rate
    this.random = random
    this.set(this.p)
  }

  set(p: OscParams) {
    if (p.mode === 'BURST NOISE' && this.p.mode !== 'BURST NOISE') this.burstPos = 0
    this.p = p
    this.hpf.set('highpass', p.hpf.freq, this.rate)
    this.lpf.set('lowpass', p.lpf.freq, this.rate)
  }

  /** Paul Kellet's refined pink filter, scaled to PINK_RMS. */
  private pinkSample(): number {
    const b = this.pink
    const w = this.random() * 2 - 1
    b[0] = 0.99886 * b[0] + w * 0.0555179
    b[1] = 0.99332 * b[1] + w * 0.0750759
    b[2] = 0.969 * b[2] + w * 0.153852
    b[3] = 0.8665 * b[3] + w * 0.3104856
    b[4] = 0.55 * b[4] + w * 0.5329522
    b[5] = -0.7616 * b[5] - w * 0.016898
    const out = b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * 0.5362
    b[6] = w * 0.115926
    return (out / KELLET_RMS) * PINK_RMS
  }

  private noiseSample(): number {
    let v = this.pinkSample()
    if (this.p.hpf.on) v = this.hpf.run(v)
    if (this.p.lpf.on) v = this.lpf.run(v)
    return v
  }

  private sine(k: 0 | 1, freq: number): number {
    const v = Math.sin(2 * Math.PI * this.phase[k])
    this.phase[k] = (this.phase[k] + freq / this.rate) % 1
    return v
  }

  /** Fills ODD(L) and EVEN(R) with the next samples. */
  render(odd: Float32Array, even: Float32Array) {
    const { mode, running } = this.p
    if (!running) {
      odd.fill(0)
      even.fill(0)
      return
    }
    const width = Math.max(1, Math.round(this.p.width * this.rate))
    const period = width + Math.round(this.p.interval * this.rate)
    for (let n = 0; n < odd.length; n++) {
      if (mode === 'SINE WAVE') odd[n] = this.sine(0, this.p.freq)
      else if (mode === 'SINE WAVE 2CH') {
        odd[n] = this.sine(0, this.p.freq)
        even[n] = this.sine(1, this.p.freqR)
        continue
      } else if (mode === 'PINK NOISE') odd[n] = this.noiseSample()
      else {
        // BURST NOISE: WIDTH of noise, then INTERVAL of silence (RM p118 illustration)
        const v = this.noiseSample()
        odd[n] = this.burstPos < width ? v : 0
        this.burstPos = (this.burstPos + 1) % period
      }
      even[n] = 0
    }
  }
}
