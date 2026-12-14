// The DAW worker's logic (spec §6.2), kept free of the Worker global so tests run it in Node: finds the
// plugin's hubs on 127.0.0.1 (or takes what the Safari bridge window relays), lines their frames up in
// a LiveBuffer, and feeds the worklet's live rings whenever the worklet says how full they are.
import { decodeFrame } from './frame'
import { HubSet } from './hubs'
import { LiveBuffer } from './liveBuffer'
import { HUB_PORTS, type DawStatus, type FromDaw, type HubMeta, type ToWorkletLive } from './protocol'

/** Samples the worklet should hold (~30 ms); it reports every ~6 ms. */
const WORKLET_TARGET = 1323
/** The worklet is topped up in ~10 ms packets (spec §6.3): fewer, larger messages. */
const MIN_PULL = 441

export interface DawLinkDeps {
  post(m: FromDaw): void
  postWorklet(m: ToWorkletLive, transfer?: Transferable[]): void
  /** Chrome's loopback-network permission was refused. */
  loopbackDenied(): Promise<boolean>
  ports?: readonly number[]
  scanMs?: number
  fetchHello?(port: number): Promise<boolean>
  openSocket?(url: string): WebSocket
}

export interface DawLink {
  start(direct: boolean): void
  stop(): void
  relay(hubPort: number, data: ArrayBuffer | string): void
  relayState(hubPort: number, open: boolean): void
  /** The worklet's report: queued samples, and all it has received (what was sent beyond that is in flight). */
  workletFill(fill: number, written: number, starved: number): void
}

const defaultHello = async (port: number) => {
  try {
    const r = await fetch(`http://127.0.0.1:${port}/hello`, { signal: AbortSignal.timeout(1500) })
    return r.ok && ((await r.json()) as { app?: string }).app === 'audiovibe-send'
  } catch {
    return false
  }
}

export function createDawLink(deps: DawLinkDeps): DawLink {
  const ports = deps.ports ?? HUB_PORTS
  const scanMs = deps.scanMs ?? 2000
  const hello = deps.fetchHello ?? defaultHello
  const openSocket = deps.openSocket ?? ((url: string) => new WebSocket(url))

  let running = false
  let direct = true
  let denied = false
  let buffer = new LiveBuffer()
  let hubs = new HubSet()
  const sockets = new Map<number, WebSocket>()
  const trying = new Set<number>()
  const bridged = new Set<number>()
  let scanTimer: ReturnType<typeof setInterval> | undefined
  let statusTimer: ReturnType<typeof setInterval> | undefined
  let lastStatus = ''
  /** Samples sent to the worklet since start (it counts what it received the same way). */
  let sent = 0
  /** The worklet's drop-out count, from its last report. */
  let starved = 0
  let lastInUse = ''
  let lastNames = ''

  const open = () => [...sockets.values()].filter((s) => s.readyState === 1).length + bridged.size

  function status(): void {
    let s: DawStatus = 'off'
    if (running) s = open() ? 'connected' : denied ? 'denied' : direct ? 'searching' : 'needBridge'
    const m: FromDaw = { t: 'status', status: s, hubs: open(), channels: running ? buffer.activeChannels() : [] }
    const key = JSON.stringify(m)
    if (key !== lastStatus) {
      lastStatus = key
      deps.post(m)
    }
  }

  function dropHub(port: number): void {
    const s = sockets.get(port)
    sockets.delete(port)
    bridged.delete(port)
    if (s && s.readyState <= 1) s.close()
    hubs.remove(port)
    report()
    status()
  }

  function report(): void {
    const inUse = JSON.stringify(hubs.inUse())
    if (inUse !== lastInUse) {
      lastInUse = inUse
      deps.post({ t: 'inUse', channels: hubs.inUse() })
    }
    const names = hubs.names()
    const n = JSON.stringify(names)
    if (n !== lastNames) {
      lastNames = n
      deps.post({ t: 'names', names })
    }
  }

  function handle(port: number, data: ArrayBuffer | string): void {
    if (!running) return
    if (typeof data === 'string') {
      try {
        const m = JSON.parse(data) as HubMeta
        if (m.t === 'meta' && Array.isArray(m.channels)) hubs.meta(port, m)
      } catch {
        /* not ours */
      }
      report()
      return
    }
    const f = decodeFrame(data)
    if (!f) return
    if (f.closing) return dropHub(port)
    const now = Date.now()
    const g = hubs.filter(port, f, now)
    // one timeline for every hub: a second DAW is glued on, it never restarts the first one's sound
    buffer.push({ ...g, pos: hubs.place(port, f.pos, f.frames, now, buffer.end()) }, now)
    // inUse / names are looked at on the status tick (4×/s), not 200× a second per hub
  }

  async function connect(port: number): Promise<void> {
    if (sockets.has(port) || trying.has(port)) return
    trying.add(port)
    try {
      if (!(await hello(port)) || !running || !direct) return
      const ws = openSocket(`ws://127.0.0.1:${port}`)
      ws.binaryType = 'arraybuffer'
      sockets.set(port, ws)
      ws.onopen = () => status()
      ws.onmessage = (e: MessageEvent) => handle(port, e.data as ArrayBuffer | string)
      ws.onclose = () => {
        if (sockets.get(port) === ws) dropHub(port)
      }
    } finally {
      trying.delete(port)
    }
  }

  function scan(): void {
    if (!running || !direct || denied) return
    for (const p of ports) void connect(p)
  }

  return {
    start(d) {
      if (running) this.stop()
      running = true
      sent = 0
      starved = 0
      direct = d
      denied = false
      deps.postWorklet({ t: 'live', on: true })
      status()
      if (direct) {
        void deps.loopbackDenied().then((no) => {
          denied = no
          status()
        })
        scan()
        scanTimer = setInterval(scan, scanMs)
      }
      let ticks = 0
      statusTimer = setInterval(() => {
        status()
        report()
        // the jitter buffer's health, once a second (the panel shows it to tests and measurements)
        if (++ticks % 4 === 0) deps.post({ t: 'stats', underruns: buffer.underruns, fillMs: Math.round(buffer.fillMs()), starved })
      }, 250)
    },
    stop() {
      running = false
      clearInterval(scanTimer)
      clearInterval(statusTimer)
      for (const s of sockets.values()) s.close()
      sockets.clear()
      bridged.clear()
      buffer = new LiveBuffer()
      hubs = new HubSet()
      lastInUse = lastNames = ''
      deps.postWorklet({ t: 'live', on: false })
      status()
    },
    relay(hubPort, data) {
      if (!running) return
      const fresh = !bridged.has(hubPort)
      bridged.add(hubPort)
      handle(hubPort, data)
      if (fresh) status()
    },
    relayState(hubPort, isOpen) {
      if (!running) return
      if (isOpen) bridged.add(hubPort)
      else return dropHub(hubPort)
      status()
    },
    workletFill(fill, written, dry) {
      if (!running) return
      starved = dry
      // Reports queued behind a busy moment would each ask for a full top-up: count what is on its way.
      const want = WORKLET_TARGET - fill - Math.max(0, sent - written)
      if (want < MIN_PULL) return
      const out = buffer.pull(want)
      if (!out) return
      sent += want
      deps.postWorklet({ t: 'liveBlocks', frames: want, channels: out.channels, data: out.data }, [out.data.buffer])
    },
  }
}
