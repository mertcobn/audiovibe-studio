import { useEffect, useRef } from 'react'
import { deviceOn, trackFeeds } from '../../domain/listen'
import { networkRios } from '../../domain/units'
import { haKey, rioHa, rioState, withMixerHa } from './rioSync'
import { dm7ToRio, rioToDm7 } from './dm7Rio'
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
 * Yüklediğim seslerin başlangıç gain'i kanalın girişine (Rio ya da arkadaki INPUT) bir kez yazılır.
 * Rio'lar DM7'nin Dante ağıdır (Mert, 19 Aralık 2026: Rio'lu mikserde kaynak Rio'dan): DM7 Rio'ların head
 * amp'ını yönetir, Rio'nun kendi panelinde çevrilen gain de DM7 kanalına gelir.
 */
export function Dm7Host({ ws, deviceId }: { ws: Workspace; deviceId: string }) {
  const store = usePanelStore()
  const latest = useRef(ws)
  latest.current = ws
  const mod = useRef<typeof import('@audiovibe/dm7/host') | null>(null)
  const wsId = ws.id
  /** Per Rio (device id): the head amps last seen in sync with the DM7. */
  const rioSeen = useRef(new Map<string, string>())

  const unitsOf = (w: Workspace) => networkRios(w, (id) => deviceOn(w, id)).map((r) => r.unit)
  /** Each DM7 channel's port on this project's network. */
  const portsOf = (w: Workspace) => (() => { const m = mod.current; const st = m?.dm7Live.getState().state; return m?.channelPorts(deviceId, unitsOf(w), st ? m.activeInputs(st.patch) : undefined) ?? [] })()

  /** The DM7 sets the head amps of its Rios (D2 / D3 keep their own copy, shown on their panel). */
  const pushToRio = (only?: string) => {
    const dm7 = mod.current
    const w = stored()
    const state = dm7?.dm7Live.getState().state
    if (!dm7 || !w || !state) return
    const ports = portsOf(w)
    for (const { device: rio, unit } of networkRios(w, (id) => deviceOn(w, id))) {
      if (only && rio.id !== only) continue
      const cur = rioState(rio.type, w.deviceState?.[rio.id])
      if (!cur) continue
      const ha = dm7ToRio(state.channels, ports, unit, rioHa(cur))
      rioSeen.current.set(rio.id, haKey(ha))
      const next = withMixerHa(cur, ha)
      if (next !== cur) store.getState().update(wsId, (x) => setDeviceState(x, rio.id, next))
    }
  }

  /** The network → DM7; a Rio's own panel change → DM7; a Rio that joins takes the DM7's head amps. */
  const syncRios = () => {
    const dm7 = mod.current
    const w = stored()
    if (!dm7 || !w) return
    const rios = networkRios(w, (id) => deviceOn(w, id))
    dm7.setDm7Network(rios.map((r) => r.unit))
    for (const id of rioSeen.current.keys()) if (!rios.some((r) => r.device.id === id)) rioSeen.current.delete(id)
    const ports = portsOf(w)
    for (const { device: rio, unit } of rios) {
      const cur = rioState(rio.type, w.deviceState?.[rio.id])
      if (!cur) continue
      if (!rioSeen.current.has(rio.id)) {
        pushToRio(rio.id)
        continue
      }
      const ha = rioHa(cur)
      const key = haKey(ha)
      if (key === rioSeen.current.get(rio.id)) continue
      rioSeen.current.set(rio.id, key)
      const edits = rioToDm7(ports, unit, ha)
      const state = dm7.dm7Live.getState().state
      if (!state || edits.every((e) => state.channels[e.ch].gain === e.gain && state.channels[e.ch].phantom === e.phantom)) continue
      dm7.editDm7((d) => {
        for (const e of edits) {
          d.channels[e.ch].gain = e.gain
          d.channels[e.ch].phantom = e.phantom
        }
      })
    }
  }

  const stored = () => {
    const s = store.getState()
    return s.draft?.id === wsId ? s.draft : s.workspaces.find((w) => w.id === wsId)
  }

  const applyUploadGains = () => {
    const dm7 = mod.current
    const w = stored()
    if (!dm7 || !w?.sources.includes('upload') || !w.uploads?.length) return
    const feeds = trackFeeds(w, deviceId)
    // the ports the DM7's channels take: a Rio input over Dante or a rear INPUT
    const ports = portsOf(w)
    const taken = (p: string) => ports.includes(p)
    const todo = gainsToSet(w.uploads, feeds, taken)
    if (!todo.length) return
    dm7.editDm7((d) => {
      for (const t of todo) {
        for (const port of t.ports) {
          const k = ports.indexOf(port)
          // the Rio's scale: engine gain = DM7 gain
          if (k >= 0 && d.channels[k]) d.channels[k].gain = Math.max(dm7.GAIN_MIN, Math.min(dm7.GAIN_MAX, t.gain))
        }
      }
    })
    const done = new Set(todo.map((t) => t.id))
    const gainAt = (track: number) => feeds.filter((f) => f.track === track && taken(f.port)).map((f) => f.port)
    store.getState().update(w.id, (x) => ({ ...x, uploads: x.uploads?.map((c, i) => (done.has(c.id) ? { ...c, gainAt: gainAt(i) } : c)) }))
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
        pushToRio()
      })
      syncRios()
      applyUploadGains()
      stop = () => {
        off()
        save()
        mod.current = null
        rioSeen.current.clear()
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
    syncRios()
    applyUploadGains()
    // oxlint-disable-next-line exhaustive-deps
  }, [ws])

  return null
}
