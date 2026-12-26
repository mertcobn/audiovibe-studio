// Sahte "audiovibe Send" hub'ı: eklentinin protokolünü (packages/daw-plugin/core, spec 2026-12-13-daw-eklentisi §4)
// konuşur, kanal başına 1 kHz −18 dBFS sinüs yollar, adları "Fake N". Tarayıcı turları ve ölçüm için.
// Komut satırı: node apps/web/e2e/fakeHub.mjs --channels=8 --seconds=60 [--port=47410]
import { createServer } from 'node:http'
import { createRequire } from 'node:module'

const require = createRequire(new URL('../../../packages/engine/package.json', import.meta.url))
const { WebSocketServer } = require('ws')

const RATE = 44100
const FRAMES = 220 // 5 ms
const AMP = Math.round(32767 * 10 ** (-18 / 20))

// Multiples of 100 Hz repeat exactly every 441 samples: one period table, looked up (the hub must not be the slow part)
/** One period of the tones (Hz, multiples of 100), each at −18 dBFS. */
const period = (tones) => Int16Array.from({ length: 441 }, (_, i) => Math.round(AMP * tones.reduce((v, f) => v + Math.sin((2 * Math.PI * f * i) / RATE), 0)))

function frame(channels, pos, seq, table) {
  const count = channels.length
  const at = 20 + count + (count & 1)
  const buf = Buffer.alloc(at + count * FRAMES * 2)
  buf.writeUInt8(1, 0)
  buf.writeUInt8(1, 1) // playing
  buf.writeUInt16LE(count, 2)
  buf.writeUInt32LE(RATE, 4)
  buf.writeBigUInt64LE(BigInt(pos), 8)
  buf.writeUInt16LE(FRAMES, 16)
  buf.writeUInt16LE(seq & 0xffff, 18)
  channels.forEach((c, i) => buf.writeUInt8(c, 20 + i))
  const one = new Int16Array(FRAMES)
  for (let i = 0; i < FRAMES; i++) one[i] = table[(pos + i) % 441]
  const bytes = Buffer.from(one.buffer)
  for (let k = 0; k < count; k++) bytes.copy(buf, at + k * FRAMES * 2)
  return buf
}

/** Starts a hub on 127.0.0.1:port sending `channels` channels (wire 0..n-1), every one the `tones`. Resolves to { stop, stats }. */
export function startFakeHub({ channels = 8, port = 47410, tones = [1000] } = {}) {
  const table = period(tones)
  const list = Array.from({ length: channels }, (_, i) => i)
  const meta = JSON.stringify({ t: 'meta', channels: list.map((ch) => ({ ch, name: `Fake ${ch + 1}`, color: '#808080' })) })
  const cors = (req) => ({ 'Access-Control-Allow-Origin': req.headers.origin ?? '*', 'Access-Control-Allow-Private-Network': 'true', Vary: 'Origin' })
  const http = createServer((req, res) => {
    if (req.method === 'OPTIONS') { res.writeHead(204, { ...cors(req), 'Access-Control-Allow-Methods': 'GET' }); return res.end() }
    if (req.url === '/hello') {
      res.writeHead(200, { ...cors(req), 'Content-Type': 'application/json' })
      return res.end(JSON.stringify({ app: 'audiovibe-send', v: 1, port, instances: channels }))
    }
    res.writeHead(404)
    res.end()
  })
  const wss = new WebSocketServer({ server: http })
  const stats = { clients: 0, frames: 0, maxLagMs: 0 }
  wss.on('connection', (s) => { stats.clients++; s.send(meta) })
  // a fixed clock: frames follow real time however late the timer fires
  const t0 = performance.now()
  let sent = 0
  let last = performance.now()
  const timer = setInterval(() => {
    const now = performance.now()
    stats.maxLagMs = Math.max(stats.maxLagMs, now - last)
    last = now
    const due = Math.floor(((performance.now() - t0) / 1000) * RATE / FRAMES)
    for (; sent < due; sent++) {
      const buf = frame(list, sent * FRAMES, sent, table)
      for (const c of wss.clients) if (c.readyState === 1) c.send(buf)
      stats.frames++
    }
  }, 5)
  return new Promise((resolve, reject) => {
    http.once('error', reject)
    http.listen(port, '127.0.0.1', () => resolve({
      stats,
      stop: () => new Promise((r) => { clearInterval(timer); for (const c of wss.clients) c.terminate(); wss.close(); http.close(() => r()) }),
    }))
  })
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const arg = (k, d) => Number(process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d)
  const hub = await startFakeHub({ channels: arg('channels', 8), port: arg('port', 47410) })
  console.log(`fake hub: ${arg('channels', 8)} channels on 127.0.0.1:${arg('port', 47410)}`)
  setTimeout(() => hub.stop().then(() => process.exit(0)), arg('seconds', 60) * 1000)
}
