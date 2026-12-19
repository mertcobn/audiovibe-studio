import { useEffect, useRef } from 'react'
import { trackFeeds } from '../../domain/listen'
import { gainsToSet } from '../../domain/uploads'
import { mixerStartup, setDeviceState, type Workspace } from '../../domain/workspace'
import { usePanelStore } from '../../state/PanelProvider'
/** Like the CL5 (AudioHost CL5_SAVE_MS): a change is written at most this long after. */
const SAVE_MS = 1500

/** jsdom'da (testler) ses yok. */
const canPlay = typeof AudioContext !== 'undefined'

/**
 * Çalan mikser DM7 olduğunda (AudioHost; X32Host'un kopyası): konsolu kaydından (yoksa açılış listesiyle) ekrana yükler,
 * sesini açar, değişiklikleri biraz sonra projeye yazar; başka mikser çalınca ya da çıkınca kaydedip susar.
 * Yüklediğim seslerin başlangıç gain'i DM7'nin INPUT'larına (elle arkasına takılmışsa) bir kez yazılır.
 */
export function Dm7Host({ ws, deviceId }: { ws: Workspace; deviceId: string }) {
  const store = usePanelStore()
  const latest = useRef(ws)
  latest.current = ws
  const mod = useRef<typeof import('@audiovibe/dm7/host') | null>(null)
  const wsId = ws.id

  const stored = () => {
    const s = store.getState()
    return s.draft?.id === wsId ? s.draft : s.workspaces.find((w) => w.id === wsId)
  }

  const applyUploadGains = () => {
    const dm7 = mod.current
    const w = stored()
    if (!dm7 || !w?.sources.includes('upload') || !w.uploads?.length) return
    const feeds = trackFeeds(w, deviceId)
    const todo = gainsToSet(w.uploads, feeds, (p) => p.startsWith(`${deviceId}:`))
    if (!todo.length) return
    dm7.editDm7((d) => {
      for (const t of todo) {
        for (const port of t.ports) {
          const jack = port.slice(deviceId.length + 1)
          const ch = /^IN(\d+)$/.exec(jack)
          const k = ch ? Number(ch[1]) - 1 : -1
          // the Rio's scale: engine gain = DM7 gain
          if (k >= 0 && d.channels[k]) d.channels[k].gain = Math.max(dm7.GAIN_MIN, Math.min(dm7.GAIN_MAX, t.gain))
        }
      }
    })
    const done = new Set(todo.map((t) => t.id))
    const portsOf = (track: number) => feeds.filter((f) => f.track === track && f.port.startsWith(`${deviceId}:`)).map((f) => f.port)
    store.getState().update(w.id, (x) => ({ ...x, uploads: x.uploads?.map((c, i) => (done.has(c.id) ? { ...c, gainAt: portsOf(i) } : c)) }))
  }

  useEffect(() => {
    let alive = true
    let stop: (() => void) | null = null
    void import('@audiovibe/dm7/host').then((dm7) => {
      if (!alive) return
      const saved = latest.current.deviceState?.[deviceId]
      dm7.loadDm7(deviceId, saved === undefined ? dm7.startupState(mixerStartup(latest.current)) : dm7.parseDm7State(saved))
      if (canPlay) void dm7.startDm7Audio()
      mod.current = dm7
      let timer: ReturnType<typeof setTimeout> | null = null
      const save = () => {
        if (!timer) return
        clearTimeout(timer)
        timer = null
        const s = store.getState()
        // Taslak atıldıysa ya da proje silindiyse yazılacak yer yok.
        if (s.draft?.id !== wsId && !s.workspaces.some((w) => w.id === wsId)) return
        const state = dm7.dm7Live.getState().state
        if (state) s.update(wsId, (w) => setDeviceState(w, deviceId, state))
      }
      const off = dm7.onDm7Edit(() => {
        if (!timer) timer = setTimeout(save, SAVE_MS)
      })
      applyUploadGains()
      stop = () => {
        off()
        save()
        mod.current = null
        if (canPlay) dm7.stopDm7Audio()
        dm7.loadDm7(null, null)
      }
    })
    return () => {
      alive = false
      stop?.()
    }
    // oxlint-disable-next-line exhaustive-deps
  }, [store, wsId, deviceId])

  useEffect(() => {
    applyUploadGains()
    // oxlint-disable-next-line exhaustive-deps
  }, [ws])

  return null
}
