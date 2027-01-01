import { useEffect, useRef } from 'react'
import { trackFeeds } from '../../domain/listen'
import { gainsToSet } from '../../domain/uploads'
import { markStartup, mixerStartup, savedStartup, setDeviceState, stickOf, type Workspace } from '../../domain/workspace'
import { usePanelStore } from '../../state/PanelProvider'
/** Like the CL5 (AudioHost CL5_SAVE_MS): a change is written at most this long after. */
const SAVE_MS = 1500

/** jsdom'da (testler) ses yok. */
const canPlay = typeof AudioContext !== 'undefined'

/**
 * Çalan mikser X32 olduğunda (AudioHost): konsolu kaydından (yoksa açılış listesiyle) ekrana yükler,
 * sesini açar, değişiklikleri biraz sonra projeye yazar; başka mikser çalınca ya da çıkınca kaydedip susar.
 * Yüklediğim seslerin başlangıç gain'i X32'nin kendi girişlerine bir kez yazılır.
 */
export function X32Host({ ws, deviceId }: { ws: Workspace; deviceId: string }) {
  const store = usePanelStore()
  const latest = useRef(ws)
  latest.current = ws
  const mod = useRef<typeof import('@audiovibe/x32') | null>(null)
  /** The startup (line check / plain) the open console follows. */
  const startup = useRef(mixerStartup(ws))
  const wsId = ws.id

  const stored = () => {
    const s = store.getState()
    return s.draft?.id === wsId ? s.draft : s.workspaces.find((w) => w.id === wsId)
  }

  const applyUploadGains = () => {
    const x32 = mod.current
    const w = stored()
    if (!x32 || !w?.sources.includes('upload') || !w.uploads?.length) return
    const feeds = trackFeeds(w, deviceId)
    const todo = gainsToSet(w.uploads, feeds, (p) => p.startsWith(`${deviceId}:`))
    if (!todo.length) return
    x32.editX32((d) => {
      for (const t of todo) {
        for (const port of t.ports) {
          const jack = port.slice(deviceId.length + 1)
          const ch = /^IN(\d+)$/.exec(jack)
          const aux = /^AUXIN(\d+)$/.exec(jack)
          const k = ch ? Number(ch[1]) - 1 : aux ? 32 + Number(aux[1]) - 1 : -1
          if (k >= 0 && d.strips[k]) d.strips[k].gain = Math.max(x32.GAIN_MIN, Math.min(x32.GAIN_MAX, t.gain - x32.X32_GAIN_OFFSET))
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
    void import('@audiovibe/x32').then((x32) => {
      if (!alive) return
      const saved = latest.current.deviceState?.[deviceId]
      x32.setStick(stickOf(latest.current, deviceId))
      x32.loadX32(deviceId, saved === undefined ? x32.startupState(mixerStartup(latest.current)) : x32.parseX32State(saved))
      startup.current = mixerStartup(latest.current)
      if (canPlay) void x32.startX32Audio()
      const stopMidi = canPlay ? x32.startX32Midi() : null
      mod.current = x32
      let timer: ReturnType<typeof setTimeout> | null = null
      const save = () => {
        if (!timer) return
        clearTimeout(timer)
        timer = null
        const s = store.getState()
        // Taslak atıldıysa ya da proje silindiyse yazılacak yer yok.
        if (s.draft?.id !== wsId && !s.workspaces.some((w) => w.id === wsId)) return
        const state = x32.x32Live.getState().state
        if (state) s.update(wsId, (w) => setDeviceState(w, deviceId, markStartup(state, startup.current)))
      }
      const off = x32.onX32Edit(() => {
        if (!timer) timer = setTimeout(save, SAVE_MS)
      })
      // saved with the other kind of source: the line check's names and microphone gains go, or come
      if (saved !== undefined && savedStartup(saved) !== startup.current) x32.editX32((d) => x32.convertStartup(d, startup.current))
      applyUploadGains()
      stop = () => {
        off()
        save()
        mod.current = null
        stopMidi?.()
        if (canPlay) x32.stopX32Audio()
        x32.loadX32(null, null)
      }
    })
    return () => {
      alive = false
      stop?.()
    }
    // oxlint-disable-next-line exhaustive-deps
  }, [store, wsId, deviceId])

  useEffect(() => {
    const mode = mixerStartup(ws)
    if (mod.current && mode !== startup.current) {
      startup.current = mode
      mod.current.editX32((d) => mod.current!.convertStartup(d, mode))
    }
    applyUploadGains()
    // oxlint-disable-next-line exhaustive-deps
  }, [ws])

  return null
}
