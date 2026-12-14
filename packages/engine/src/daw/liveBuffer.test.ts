import { describe, expect, it } from 'vitest'
import type { DawFrame } from './frame'
import { LiveBuffer, TARGET_MS } from './liveBuffer'

const RATE = 44100
const FRAME = 220

function frame(pos: number, channels: number[], sample: (ch: number, at: number) => number, frames = FRAME): DawFrame {
  const data = new Int16Array(channels.length * frames)
  channels.forEach((c, k) => {
    for (let i = 0; i < frames; i++) data[k * frames + i] = sample(c, pos + i)
  })
  return { playing: true, closing: false, pos, frames, seq: 0, channels: new Uint8Array(channels), data }
}

const sine = (at: number) => Math.round(16000 * Math.sin((2 * Math.PI * 1000 * at) / RATE))

/**
 * Producer at RATE*(1+ppm) sends 220-sample frames, consumer pulls 441 every 10 ms of its own clock.
 * Returns fill samples (ms) every second and every ratio seen.
 */
function simulate(ppm: number, seconds: number, buf = new LiveBuffer()) {
  const fills: number[] = []
  const ratios: number[] = []
  let produced = 0
  let t = 0 // consumer time, ms
  for (let step = 0; step < seconds * 100; step++) {
    t += 10
    const want = Math.floor((t / 1000) * RATE * (1 + ppm * 1e-6))
    while (produced + FRAME <= want) {
      buf.push(frame(produced, [0], (_c, at) => sine(at)), t)
      produced += FRAME
    }
    buf.pull(441)
    ratios.push(buf.ratio())
    if (step % 100 === 99) fills.push(buf.fillMs())
  }
  return { fills, ratios, buf }
}

describe('LiveBuffer: jitter buffer with drift correction (spec §6.3)', () => {
  it("rides out the plugin's longest wait for a late track (150 ms without frames, then a burst)", () => {
    const b = new LiveBuffer()
    let produced = 0
    let skipped = false
    for (let step = 0; step < 300; step++) {
      // frames arrive on time, except nothing from 1.0 s to 1.15 s, then all of it at once
      const t = (step + 1) * 10
      const due = t >= 1000 && t < 1150 ? 0 : Math.floor((t / 1000) * RATE)
      while (due && produced + FRAME <= due) {
        b.push(frame(produced, [0], (_c, at) => sine(at)), t)
        produced += FRAME
      }
      const before = b.fillMs()
      b.pull(441)
      if (b.fillMs() < before - 50) skipped = true // the backlog was thrown away
    }
    expect(b.underruns).toBe(0)
    expect(skipped).toBe(false)
  })

  it('two hubs whose frames share a position come out aligned in one pull', () => {
    const b = new LiveBuffer({ targetMs: 10 })
    for (let p = 0; p < 4410; p += FRAME) {
      b.push(frame(p, [2], (_c, at) => sine(at)), 0)
      b.push(frame(p, [9], (_c, at) => sine(at)), 0)
    }
    const out = b.pull(441)!
    expect([...out.channels]).toEqual([2, 9])
    const a = out.data.subarray(0, 441)
    const c = out.data.subarray(441, 882)
    expect([...a]).toEqual([...c])
  })

  it('with 0 ppm the sound passes unchanged (error < 2 LSB)', () => {
    const b = new LiveBuffer()
    let produced = 0
    const got: number[] = []
    for (let step = 0; step < 300; step++) {
      while (produced < (step + 1) * 441) {
        b.push(frame(produced, [0], (_c, at) => sine(at)), step * 10)
        produced += FRAME
      }
      const out = b.pull(441)
      if (out) got.push(...out.data)
    }
    expect(got.length).toBeGreaterThan(441 * 200)
    // Find where the output starts on the timeline (first sample after the start fade) and compare.
    const start = b.debugFirstPos()
    let maxErr = 0
    for (let i = 300; i < got.length; i++) maxErr = Math.max(maxErr, Math.abs(got[i] - sine(start + i)))
    expect(maxErr).toBeLessThan(2)
  })

  it('fill converges to the target ±6 ms when the producer is 150 ppm fast', () => {
    const { fills } = simulate(150, 600)
    for (const f of fills.slice(-60)) expect(Math.abs(f - TARGET_MS)).toBeLessThanOrEqual(6) // 4 ms deadband + read granularity
  })

  it('fill converges to the target ±6 ms when the producer is 150 ppm slow', () => {
    const { fills } = simulate(-150, 600)
    for (const f of fills.slice(-60)) expect(Math.abs(f - TARGET_MS)).toBeLessThanOrEqual(6) // 4 ms deadband + read granularity
  })

  it('ratio stays within ±200 ppm', () => {
    const { ratios } = simulate(300, 120)
    for (const r of ratios) expect(Math.abs(r - 1)).toBeLessThanOrEqual(200e-6 + 1e-12)
  })

  it('underrun fades out, gives nothing until the target is back, then fades in', () => {
    const b = new LiveBuffer({ targetMs: 60 })
    const dc = () => 10000
    for (let p = 0; p < 4410; p += FRAME) b.push(frame(p, [0], dc), 0) // 100 ms
    const outs = [] as Int16Array[]
    for (let i = 0; i < 12; i++) {
      const o = b.pull(441)
      if (o) outs.push(o.data)
      else break
    }
    const last = outs[outs.length - 1]
    expect(Math.abs(last[last.length - 1])).toBeLessThan(100) // faded out, no click
    expect(b.pull(441)).toBeNull()
    for (let p = 4410; p < 4410 + 1320; p += FRAME) b.push(frame(p, [0], dc), 0) // 30 ms: below target
    expect(b.pull(441)).toBeNull()
    for (let p = 5730; p < 4410 + 4410; p += FRAME) b.push(frame(p, [0], dc), 0) // now 100 ms
    const back = b.pull(441)!
    expect(Math.abs(back.data[0])).toBeLessThan(100) // fades in
    expect(back.data[440]).toBeGreaterThan(9000)
  })

  it('underruns counts each drop-out while playing, not the first fill', () => {
    const b = new LiveBuffer({ targetMs: 60 })
    const dc = () => 10000
    expect(b.pull(441)).toBeNull()
    for (let p = 0; p < 4410; p += FRAME) b.push(frame(p, [0], dc), 0)
    while (b.pull(441)) { /* drain */ }
    expect(b.underruns).toBe(1)
    expect(b.pull(441)).toBeNull()
    expect(b.underruns).toBe(1)
  })

  it('a steady producer never underruns (60 s, 150 ppm fast)', () => {
    expect(simulate(150, 60).buf.underruns).toBe(0)
  })

  it('long gap resets instead of bursting', () => {
    const b = new LiveBuffer()
    const start = Math.ceil((TARGET_MS / 1000) * RATE / FRAME) * FRAME + 441
    for (let p = 0; p < start; p += FRAME) b.push(frame(p, [0], (_c, at) => sine(at)), 0)
    for (let i = 0; i < 20; i++) b.pull(441)
    // 5 s of nothing, then 5 s worth at once.
    for (let p = start; p < start + 5 * RATE; p += FRAME) b.push(frame(p, [0], (_c, at) => sine(at)), 5000)
    expect(b.pull(441)).not.toBeNull()
    expect(b.fillMs()).toBeLessThanOrEqual(TARGET_MS + 5)
  })

  it('a channel that stops sending goes silent and drops out', () => {
    const b = new LiveBuffer({ targetMs: 20 })
    for (let p = 0; p < 4410; p += FRAME) b.push(frame(p, [1, 3], () => 5000), 0)
    for (let p = 4410; p < 4410 + RATE; p += FRAME) b.push(frame(p, [1], () => 5000), 0)
    const out = b.pull(441)! // 1 s arrived at once: the buffer skips to the newest 20 ms
    expect([...out.channels]).toEqual([1])
    expect(b.activeChannels()).toEqual([1])
  })

  it('a jump in position (DAW seek) restarts at the new place', () => {
    const b = new LiveBuffer({ targetMs: 60 })
    for (let p = 0; p < 4410; p += FRAME) b.push(frame(p, [0], () => 1000), 0)
    b.pull(441)
    for (let p = 10 * RATE; p < 10 * RATE + 4410; p += FRAME) b.push(frame(p, [0], () => 2000), 0)
    let out = b.pull(441)!
    for (let i = 0; i < 3; i++) out = b.pull(441)!
    expect(out.data[400]).toBe(2000)
  })
})
