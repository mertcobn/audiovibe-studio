// The DAW link against real local servers speaking the hub protocol (Node's fetch and WebSocket).
// @ts-expect-error: node's types are not part of this browser package (the test runs in node)
import { createServer } from 'node:http'
import { afterEach, describe, expect, it } from 'vitest'
// @ts-expect-error: no types for ws here (dev dependency for this test only)
import { WebSocketServer } from 'ws'
import { encodeFrame } from './frame'
import { createDawLink, type DawLinkDeps } from './link'
import type { FromDaw, ToWorkletLive } from './protocol'

interface FakeHub {
  port: number
  send(buf: ArrayBuffer | string): void
  close(): Promise<void>
}

const open: FakeHub[] = []
afterEach(async () => {
  await Promise.all(open.splice(0).map((h) => h.close()))
})

async function fakeHub(port: number): Promise<FakeHub> {
  const http = createServer((req: { url: string }, res: { setHeader(k: string, v: string): void; end(b?: string): void; writeHead(c: number): { end(): void } }) => {
    res.setHeader('Access-Control-Allow-Origin', '*')
    if (req.url === '/hello') res.end(JSON.stringify({ app: 'audiovibe-send', v: 1, port, instances: 1 }))
    else res.writeHead(404).end()
  })
  const wss = new WebSocketServer({ server: http })
  await new Promise<void>((r) => http.listen(port, '127.0.0.1', r))
  const hub: FakeHub = {
    port,
    send: (b) => wss.clients.forEach((c: { send(x: unknown): void }) => c.send(b)),
    close: () =>
      new Promise((r) => {
        wss.clients.forEach((c: { terminate(): void }) => c.terminate())
        wss.close()
        http.close(() => r())
      }),
  }
  open.push(hub)
  return hub
}

function harness(o: Partial<DawLinkDeps> = {}) {
  const statuses: FromDaw[] = []
  const toWorklet: ToWorkletLive[] = []
  const link = createDawLink({
    scanMs: 200,
    ports: [47430, 47431, 47432],
    post: (m) => statuses.push(m),
    postWorklet: (m) => toWorklet.push(m),
    loopbackDenied: async () => false,
    ...o,
  })
  const last = () => [...statuses].reverse().find((m) => m.t === 'status') as Extract<FromDaw, { t: 'status' }> | undefined
  return { link, statuses, toWorklet, last }
}

const until = async (f: () => boolean, ms = 3000) => {
  const end = Date.now() + ms
  while (!f()) {
    if (Date.now() > end) throw new Error('timed out')
    await new Promise((r) => setTimeout(r, 20))
  }
}

const tone = (pos: number, channels: number[]) =>
  encodeFrame({ pos, frames: 220, seq: 0, channels: new Uint8Array(channels), data: new Int16Array(channels.length * 220).fill(8000) })

describe('DAW link (worker logic)', () => {
  it('finds a hub, reports connected, and feeds the worklet when it asks', async () => {
    const hub = await fakeHub(47431)
    const h = harness()
    h.link.start(true)
    await until(() => h.last()?.status === 'connected')
    for (let p = 0; p < 4410 * 2; p += 220) hub.send(tone(p, [0, 3]))
    await until(() => h.last()?.channels.length === 2)
    h.link.workletFill(0, 0, 0)
    await until(() => h.toWorklet.some((m) => m.t === 'liveBlocks'))
    const blk = h.toWorklet.find((m) => m.t === 'liveBlocks') as Extract<ToWorkletLive, { t: 'liveBlocks' }>
    expect([...blk.channels]).toEqual([0, 3])
    expect(blk.frames).toBeGreaterThanOrEqual(128)
    h.link.stop()
    expect(h.last()?.status).toBe('off')
  })

  it('reports buffer stats (fill, underruns) about once a second while running', async () => {
    const hub = await fakeHub(47432)
    const h = harness()
    h.link.start(true)
    await until(() => h.last()?.status === 'connected')
    for (let p = 0; p < 4410 * 2; p += 220) hub.send(tone(p, [1]))
    await until(() => h.statuses.some((m) => m.t === 'stats'), 2500)
    const s = h.statuses.find((m) => m.t === 'stats') as Extract<FromDaw, { t: 'stats' }>
    expect(s.underruns).toBe(0)
    expect(s.fillMs).toBeGreaterThan(0)
    expect(s.starved).toBe(0)
    h.link.stop()
  })

  it("passes on the worklet's drop-out count in the stats", async () => {
    await fakeHub(47432)
    const h = harness()
    h.link.start(true)
    await until(() => h.last()?.status === 'connected')
    h.link.workletFill(0, 0, 3)
    await until(() => h.statuses.some((m) => m.t === 'stats'), 2500)
    const s = h.statuses.find((m) => m.t === 'stats') as Extract<FromDaw, { t: 'stats' }>
    expect(s.starved).toBe(3)
    h.link.stop()
  })

  it('stale fill reports do not over-pull: what is still on its way to the worklet counts', async () => {
    const hub = await fakeHub(47430)
    const h = harness()
    h.link.start(true)
    await until(() => h.last()?.status === 'connected')
    for (let p = 0; p < 4410 * 4; p += 220) hub.send(tone(p, [0]))
    await until(() => h.last()?.channels.length === 1)
    const blocks = () => h.toWorklet.filter((m) => m.t === 'liveBlocks') as Extract<ToWorkletLive, { t: 'liveBlocks' }>[]
    h.link.workletFill(0, 0, 0)
    expect(blocks().length).toBe(1)
    const sent = blocks()[0].frames
    // queued reports from before that block arrived: nothing more is needed
    h.link.workletFill(0, 0, 0)
    h.link.workletFill(0, 0, 0)
    expect(blocks().length).toBe(1)
    // the block arrived and was half played
    h.link.workletFill(sent / 2, sent, 0)
    expect(blocks().length).toBe(2)
    h.link.stop()
  })

  it('two hubs at unrelated positions (two DAWs) both keep sounding', async () => {
    const a = await fakeHub(47430)
    const b = await fakeHub(47432)
    const h = harness()
    h.link.start(true)
    await until(() => h.last()?.hubs === 2)
    a.send(tone(10000, [0]))
    await until(() => h.last()?.channels.length === 1)
    b.send(tone(5_000_000, [1]))
    await until(() => h.last()?.channels.length === 2)
    for (let k = 1; k < 60; k++) {
      a.send(tone(10000 + k * 220, [0]))
      b.send(tone(5_000_000 + k * 220, [1]))
    }
    await new Promise((r) => setTimeout(r, 300))
    const blocks = () => h.toWorklet.filter((m) => m.t === 'liveBlocks') as Extract<ToWorkletLive, { t: 'liveBlocks' }>[]
    let written = 0
    for (let k = 0; k < 4; k++) {
      h.link.workletFill(0, written, 0)
      written = blocks().reduce((n, m) => n + m.frames, 0)
    }
    const blk = blocks()[blocks().length - 1]
    expect([...blk.channels]).toEqual([0, 1])
    // both channels carry sound: the second DAW did not wipe the first one's timeline
    const n = blk.frames
    expect(blk.data.subarray(n - 10, n).some((v) => v !== 0)).toBe(true)
    expect(blk.data.subarray(2 * n - 10, 2 * n).some((v) => v !== 0)).toBe(true)
    h.link.stop()
  })

  it('meta JSON updates names', async () => {
    const hub = await fakeHub(47430)
    const h = harness()
    h.link.start(true)
    await until(() => h.last()?.status === 'connected')
    hub.send(JSON.stringify({ t: 'meta', channels: [{ ch: 4, name: 'Kick In', color: '#ff0000' }] }))
    await until(() => h.statuses.some((m) => m.t === 'names' && m.names[4] === 'Kick In'))
    h.link.stop()
  })

  it('hub restart is rediscovered', async () => {
    const hub = await fakeHub(47430)
    const h = harness()
    h.link.start(true)
    await until(() => h.last()?.status === 'connected')
    await hub.close()
    await until(() => h.last()?.status === 'searching')
    await fakeHub(47432)
    await until(() => h.last()?.status === 'connected', 2500)
    h.link.stop()
  })

  it('a closing frame removes that hub at once', async () => {
    const hub = await fakeHub(47430)
    const h = harness()
    h.link.start(true)
    await until(() => h.last()?.status === 'connected')
    hub.send(encodeFrame({ pos: 0, frames: 0, seq: 0, channels: new Uint8Array(0), data: new Int16Array(0), flags: 2 }))
    await until(() => h.last()?.status === 'searching')
    h.link.stop()
  })

  it('duplicate channel across hubs is reported', async () => {
    const a = await fakeHub(47430)
    const b = await fakeHub(47431)
    const h = harness()
    h.link.start(true)
    await until(() => h.last()?.hubs === 2)
    a.send(tone(0, [5]))
    await new Promise((r) => setTimeout(r, 50))
    b.send(tone(0, [5, 6]))
    await until(() => h.statuses.some((m) => m.t === 'inUse' && m.channels.includes(5)))
    h.link.stop()
  })

  it('loopback permission denied (Chrome) is reported as denied', async () => {
    const h = harness({ loopbackDenied: async () => true })
    h.link.start(true)
    await until(() => h.last()?.status === 'denied')
    h.link.stop()
  })

  it('without direct access (Safari) it waits for the bridge, and relayed frames connect it', async () => {
    const h = harness()
    h.link.start(false)
    await until(() => h.last()?.status === 'needBridge')
    h.link.relay(47410, tone(0, [2]))
    await until(() => h.last()?.status === 'connected')
    expect(h.last()?.channels).toEqual([2])
    h.link.stop()
  })
})
