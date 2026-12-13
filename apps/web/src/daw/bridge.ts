// Safari köprüsü (spec 2026-12-13-daw-eklentisi §5): Safari https sayfadan 127.0.0.1'e bağlanmaz; eklentinin
// küçük sayfası (http://127.0.0.1:4741x/bridge) ayrı pencerede bağlanır ve gelenleri bu sayfaya postMessage ile yollar.
import { HUB_PORTS } from '@audiovibe/engine'

export const BRIDGE_URL = `http://127.0.0.1:${HUB_PORTS[0]}/bridge`
const BRIDGE_ORIGIN = new URL(BRIDGE_URL).origin
const ORIGINS = new Set(HUB_PORTS.map((p) => `http://127.0.0.1:${p}`))

let hello: ReturnType<typeof setInterval> | null = null
const stopHello = () => {
  if (hello) clearInterval(hello)
  hello = null
}

/**
 * Opens the bridge window (from a click). The page waits for our {av:'hello'} (it learns the site's
 * origin from it, packages/daw-plugin/core/BridgePage.cpp), so hello goes until it answers ready.
 */
export function openBridge(): Window | null {
  const win = window.open(BRIDGE_URL, 'avbridge', 'width=280,height=120')
  stopHello()
  if (!win) return null
  hello = setInterval(() => {
    if (win.closed) return stopHello()
    win.postMessage({ av: 'hello' }, BRIDGE_ORIGIN)
  }, 500)
  return win
}

/** Relays the bridge window's messages (only from the plugin's own pages). */
export function listenBridge(onData: (hubPort: number, data: ArrayBuffer | string) => void, onState: (hubPort: number, open: boolean) => void): () => void {
  const on = (e: MessageEvent) => {
    if (!ORIGINS.has(e.origin)) return
    const m = e.data as { av?: string; port?: number; data?: ArrayBuffer | string; state?: string } | null
    if (!m || typeof m !== 'object') return
    if (m.av === 'ready') return stopHello()
    if (m.av !== 'daw' || typeof m.port !== 'number') return
    if (m.state === 'open' || m.state === 'close') onState(m.port, m.state === 'open')
    else if (typeof m.data === 'string' || m.data instanceof ArrayBuffer) onData(m.port, m.data)
  }
  window.addEventListener('message', on)
  return () => {
    window.removeEventListener('message', on)
    stopHello()
  }
}
