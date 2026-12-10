// How long the console mixer (audio/mixWorklet.ts) takes to make 10 s of sound, in Node, for a
// few console states. The browser runs the same code; compare runs on the same machine only.
// Run from packages/devices/cl5: npx vitest run --config scripts/bench/vitest.config.ts
// Writes the numbers to stdout and to BENCH_OUT if set.
import { beforeAll, it } from 'vitest'
import { produce } from 'immer'
import { appendFileSync } from 'node:fs'
import { createInitialConsole, type ConsoleState } from '../../src/model/console'
import { createFrontPanel } from '../../src/model/frontPanel'
import { applyLineCheck } from '../../src/model/lineCheck'
import { mixArgs } from '../../src/ui/audioBridge'
import { newSent, processingMessages } from '../../src/audio/engine'
import { NODE_IDS, RACK_OUT_SOURCES } from '../../src/model/consoleSources'
import { scenarios } from './scenarios'

const FS = 44100
const Q = 128
let Ctor: any
beforeAll(async () => {
  const g = globalThis as any
  g.sampleRate = FS
  g.AudioWorkletProcessor = class {
    port = { onmessage: null, postMessage: () => {} }
  }
  g.registerProcessor = (_: string, c: any) => (Ctor = c)
  await import('../../src/audio/mixWorklet')
})

const sparse = (row: number[] | null) => {
  const o: number[] = []
  row?.forEach((g, c) => g && o.push(c, g))
  return o
}

/** A mixer set up as engine.ts postMix does, with the inputs on their own columns. */
export function mixerFor(c: ConsoleState) {
  const m = mixArgs(c, createFrontPanel(), 'phones', [])
  const width = m.taps.speakers[0].length
  const nodes = NODE_IDS.length
  const reverbs = m.reverbs.length
  const racks = RACK_OUT_SOURCES.length / 2
  const inputs = width - 2 * nodes - 2 * reverbs - 2 * racks
  const p = new Ctor({ processorOptions: { inputs, reverbs, racks, nodes, buses: m.stages.length } })
  const send = (d: unknown) => p.port.onmessage({ data: d })
  send({ t: 'nodes', rows: m.graph.rows.map(sparse), order: m.graph.order })
  for (const msg of processingMessages(m.graph, newSent())) send(msg)
  send({ t: 'racks', settings: [], rows: m.rackRows.map(([l, r]) => [sparse(l), sparse(r)]) })
  send({ t: 'stages', stages: m.stages })
  const t = m.taps
  const rows = [...t.rioOut, ...t.omniOut, ...t.cue, ...t.monitor, ...t.speakers, ...t.subs]
  const k = rows.length
  send({ t: 'taps', taps: rows.map(sparse), play: [k - 4, k - 3, k - 2, k - 1] })
  send({ t: 'delays', nodes: m.graph.delays, taps: [...m.taps.rioDelays, ...m.taps.omniDelays] })
  send({ t: 'reverbs', reverbs: m.reverbs.map((r) => (r ? { settings: r.settings, row: sparse(r.row), ...(r.rowR ? { rowR: sparse(r.rowR) } : {}) } : null)) })
  return { p, inputs }
}

function noise(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return (s / 2 ** 32 - 0.5) * 0.2
  }
}

it('mixer CPU', () => {
  const base = produce(createInitialConsole(), applyLineCheck)
  const lines: string[] = []
  for (const [name, fn] of Object.entries(scenarios)) {
    const c = produce(base, (d) => void fn(d))
    const { p, inputs } = mixerFor(c)
    const blocks = Math.round((10 * FS) / Q)
    const ins = Array.from({ length: inputs }, (_, i) => {
      const r = noise(i + 1)
      return [Float32Array.from({ length: Q }, r)]
    })
    const outs = [
      [new Float32Array(Q), new Float32Array(Q)],
      [new Float32Array(Q), new Float32Array(Q)],
    ]
    for (let b = 0; b < 200; b++) p.process(ins, outs) // warm up
    const t0 = performance.now()
    for (let b = 0; b < blocks; b++) p.process(ins, outs)
    const ms = performance.now() - t0
    lines.push(`${name.padEnd(40)} ${ms.toFixed(0)} ms / 10 s of sound (${((ms / 10000) * 100).toFixed(1)}% of one core)`)
  }
  console.log(lines.join('\n'))
  if (process.env.BENCH_OUT) appendFileSync(process.env.BENCH_OUT, lines.join('\n') + '\n')
})
