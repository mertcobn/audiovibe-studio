// The other CL5s of a project have an oscillator, the talkback mic and jack meters of their own.
import { beforeAll, expect, it, vi } from 'vitest'

type Msg = { t: string; [k: string]: unknown }
class FakeNode {
  to: { node: unknown; out: number; input: number }[] = []
  gain = { value: 1, setTargetAtTime: () => {} }
  delayTime = { value: 0 }
  connect(node: unknown, out = 0, input = 0) {
    this.to.push({ node, out, input })
    return node
  }
  disconnect(node?: unknown) {
    this.to = node ? this.to.filter((x) => x.node !== node) : []
  }
}
const worklets: FakeWorklet[] = []
class FakeWorklet extends FakeNode {
  sent: Msg[] = []
  port = { postMessage: (m: Msg) => void this.sent.push(m), onmessage: null as null | ((e: { data: unknown }) => void), close: () => {} }
  name: string
  constructor(_: unknown, name: string) {
    super()
    this.name = name
    worklets.push(this)
  }
}
const mic = new FakeNode()
const node = () => new FakeNode()
const ctx = {
  sampleRate: 48000, currentTime: 0, audioWorklet: { addModule: async () => {} },
  createGain: node, createDelay: node, createChannelSplitter: node, createWaveShaper: () => mic, createMediaStreamSource: node,
}
const holds = new Map<string, boolean>()
vi.stubGlobal('AudioWorkletNode', FakeWorklet)
vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: async () => ({}) } })
vi.mock('@audiovibe/engine', async (orig) => ({
  ...(await orig<object>()),
  startEngine: async () => {},
  engineGraph: () => ({ ctx, tracks: new FakeNode(), main: new FakeNode(), sub: new FakeNode() }),
  setSoundHold: (k: string, on: boolean) => void holds.set(k, on),
}))

const { connectMic, initAudio, rioOutMeters, setExtraMix, setOtherMix } = await import('./engine')
const { mixArgs } = await import('../ui/audioBridge')
const { createInitialConsole } = await import('../model/console')
const { createFrontPanel } = await import('../model/frontPanel')

const args = (edit: (c: ReturnType<typeof createInitialConsole>) => void = () => {}) => {
  const c = structuredClone(createInitialConsole())
  edit(c)
  return mixArgs(c, createFrontPanel(), 'phones', [])
}
const mixers = () => worklets.filter((w) => w.name === 'console-mix')
const oscsInto = (m: FakeWorklet) => worklets.filter((w) => w.name === 'console-oscillator' && w.to.some((x) => x.node === m))
const oscOn = (c: ReturnType<typeof createInitialConsole>) => void Object.assign(c.monitor.oscillator, { output: true, freq: 440 })

beforeAll(async () => {
  await initAudio()
  await connectMic()
})

it('the oscillator of the other console plays into its own mixer with its own settings', () => {
  setOtherMix(args(oscOn))
  const other = mixers().at(-1)!
  const [osc] = oscsInto(other)
  expect(osc.sent.at(-1)).toMatchObject({ t: 'params', params: { running: true, freq: 440 } })
  expect(oscsInto(mixers()[0])).not.toContain(osc)
  // it sounds while the source is paused; not after it is switched off
  expect(holds.get('cl5-other-osc')).toBe(true)
  setOtherMix(args())
  expect(osc.sent.at(-1)).toMatchObject({ params: { running: false } })
  expect(holds.get('cl5-other-osc')).toBe(false)
})

it('the talkback mic is on the TALKBACK jack of every console, one that joins later too', () => {
  setExtraMix(args())
  const at = mic.to.find((x) => x.node === mixers()[0])!.input
  for (const m of mixers()) expect(mic.to).toContainEqual({ node: m, out: 0, input: at })
})

it('the other console measures its jacks, and is quiet again when it leaves', () => {
  const m = args()
  setOtherMix({ ...m, id: 'cl5-2' })
  const other = mixers()[1]
  const taps = Array<number>(m.taps.rioJacks.length + m.taps.omniOut.length + 40).fill(0)
  taps[m.taps.rioJacks.indexOf('Y1.OUT3')] = 0.5
  taps[m.taps.rioJacks.length] = 0.5
  other.port.onmessage!({ data: { t: 'peak', peaks: [], taps, nodes: [], gr: [], eqOut: [], racks: [] } })
  expect(rioOutMeters.getState().jacks['Y1.OUT3']).toBeCloseTo(-6, 1)
  expect(rioOutMeters.getState().jacks['cl5-2:OMNIOUT1']).toBeCloseTo(-6, 1)
  expect(holds.get('cl5-other-taps')).toBe(true)
  setOtherMix(null)
  expect(rioOutMeters.getState().jacks['Y1.OUT3']).toBe(undefined)
  expect(rioOutMeters.getState().jacks['cl5-2:OMNIOUT1']).toBe(undefined)
  expect(holds.get('cl5-other-taps')).toBe(false)
  expect(mic.to.some((x) => x.node === other)).toBe(false)
})
