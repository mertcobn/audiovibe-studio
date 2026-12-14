// The DAW worker (spec §6.2): owns the sockets to the plugin's hubs, so the page's main thread only
// gets a few status messages a second. Logic in link.ts.
import { createDawLink } from './link'
import type { FromDaw, FromWorkletLive, ToDaw, ToWorkletLive } from './protocol'

let live: MessagePort | null = null

const link = createDawLink({
  post: (m: FromDaw) => self.postMessage(m),
  postWorklet: (m: ToWorkletLive, transfer: Transferable[] = []) => live?.postMessage(m, transfer),
  loopbackDenied: async () => {
    try {
      const p = await navigator.permissions.query({ name: 'loopback-network' as PermissionName })
      return p.state === 'denied'
    } catch {
      return false // not Chrome, or no such permission
    }
  },
})

self.onmessage = (e: MessageEvent<ToDaw>) => {
  const m = e.data
  switch (m.t) {
    case 'port':
      live = m.port
      live.onmessage = (ev: MessageEvent<FromWorkletLive>) => {
        if (ev.data.t === 'liveFill') link.workletFill(ev.data.fill, ev.data.written, ev.data.starved)
      }
      break
    case 'start':
      link.start(m.direct)
      break
    case 'stop':
      link.stop()
      break
    case 'relay':
      link.relay(m.hubPort, m.data)
      break
    case 'relayState':
      link.relayState(m.hubPort, m.open)
      break
  }
}
