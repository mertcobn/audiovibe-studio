// The graphs on the panels of the EQs and dynamics: the answer of the plug-in's own filters.

import { Biquad } from '@audiovibe/cl5/dsp/fxBlocks'

const FS = 96000
export type Shape = Parameters<Biquad['set']>
/** Gain of one filter in dB over the frequency. */
export function answer(...shape: Shape): (hz: number) => number {
  const q = new Biquad(FS)
  q.set(...shape)
  return (hz) => {
    const w = (2 * Math.PI * hz) / FS
    const [a, b, c, d] = [Math.cos(w), Math.sin(w), Math.cos(2 * w), Math.sin(2 * w)]
    const up = (q.b0 + q.b1 * a + q.b2 * c) ** 2 + (q.b1 * b + q.b2 * d) ** 2
    const down = (1 + q.a1 * a + q.a2 * c) ** 2 + (q.a1 * b + q.a2 * d) ** 2
    return 10 * Math.log10(Math.max(1e-9, up / down))
  }
}
export interface Axes { x: (hz: number) => number; y: (db: number) => number; from: number; to: number; top: number; bottom: number }
/** Frequencies between two pixels, dB `per` pixels each round the pixel of 0 dB. */
export const axes = (x0: number, x1: number, from: number, to: number, zero: number, per: number, top: number, bottom: number): Axes => ({
  x: (hz) => x0 + ((x1 - x0) * Math.log(hz / from)) / Math.log(to / from), y: (db) => Math.min(bottom, Math.max(top, zero - db * per)), from, to, top, bottom,
})
export const trace = (a: Axes, f: (hz: number) => number, n = 150) => `M${Array.from({ length: n + 1 }, (_, i) => { const hz = a.from * (a.to / a.from) ** (i / n); return `${a.x(hz).toFixed(1)} ${a.y(f(hz)).toFixed(1)}` }).join('L')}`
/** The room between a curve and 0 dB. */
export const filled = (a: Axes, f: (hz: number) => number) => `${trace(a, f)}L${a.x(a.to).toFixed(1)} ${a.y(0)}L${a.x(a.from).toFixed(1)} ${a.y(0)}Z`
/** Lines at 1, 2, … 9 of each decade. */
export function Decades({ a, ink, strong = ink, w = 0.7 }: { a: Axes; ink: string; strong?: string; w?: number }) {
  const all = [10, 100, 1000, 10000].flatMap((d) => [1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => k * d)).filter((f) => f > a.from && f < a.to)
  const at = (list: number[]) => list.map((f) => `M${a.x(f).toFixed(1)} ${a.top}V${a.bottom}`).join('')
  const ten = (f: number) => [100, 1000, 10000].includes(f)
  return <><path d={at(all.filter((f) => !ten(f)))} stroke={ink} strokeWidth={w} /><path d={at(all.filter(ten))} stroke={strong} strokeWidth={w} /></>
}
