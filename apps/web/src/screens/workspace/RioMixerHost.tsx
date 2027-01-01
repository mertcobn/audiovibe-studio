import { useEffect, useRef } from 'react'
import { deviceOn, trackFeeds } from '../../domain/listen'
import { networkBoxes, networkRacks, networkRios } from '../../domain/units'
import { setHeadAmpHpf } from '@audiovibe/engine'
import { identify } from '../../domain/identify'
import { setRemoteOnly } from '../../domain/remoteOnly'
import { haKey, rioHa, rioHpfHz, rioState, withMixerHa, type RioState } from './rioSync'
import { dm7ToRio, putRioHa, rioToDm7, type Dm7Ha } from './dm7Rio'
import { gainsToSet } from '../../domain/uploads'
import { markStartup, mixerStartup, pm7Moves, savedStartup, setDeviceState, sourceDevices, stickOf, type Workspace } from '../../domain/workspace'
import { usePanelStore } from '../../state/PanelProvider'
/** Like the CL5 (AudioHost CL5_SAVE_MS): a change is written at most this long after. */
const SAVE_MS = 1500

/** jsdom'da (testler) ses yok. */
const canPlay = typeof AudioContext !== 'undefined'

/** Rio'dan beslenen bir mikserin (DM7, PM7) paneldeki yüzü; paketinin `host` modülünden kurulur. */
export interface RioMixer<S extends { channels: Dm7Ha[] }> {
  state: () => S | null
  load: (deviceId: string | null, state: S | null) => void
  /** The USB stick of this project's mixer. */
  setStick: (key: string) => void
  setNetwork: (units: number[]) => void
  /** The Rios on the network with their device types (DEVICE LIST). */
  setDevices?: (list: { unit: number; type: string }[]) => void
  /** RPio622'ler (yalnız PM7): TWINLANe'deki birim numarası ve kayıtlı ayarları. */
  setRacks?: (racks: { unit: number; state: unknown }[]) => void
  /** Mikserin bir kutuya kanalların head amp'ları dışında yazdığı. */
  toBox?: (state: S, box: string, own: RioState) => RioState
  /** What the mixer keeps of a Rio besides its channels' head amps (HPF and FREQUENCY), from the Rio; `learn`: only what the mixer does not know yet, no edit. */
  fromBox?: (box: string, own: RioState, type: string, learn: boolean) => void
  /** HPF cutoffs the mixer alone keeps, by input from 0 (a Rio3224-D). */
  boxHpf?: (state: S, box: string) => Record<number, number>
  /** HPFs of the mixer's own rear inputs, port → Hz (yalnız DM7: OMNI IN). */
  rearHpf?: (state: S, deviceId: string) => Record<string, number>
  /** REMOTE ONLY of the Rios by UNIT ID. */
  remoteOnly?: (state: S) => Map<number, boolean>
  /** DEVICE IDENTIFY: the UNIT ID of the Rio to show. */
  onIdentify?: (cb: (unit: number) => void) => () => void
  /** The source went to another stage box by itself (yalnız PM7: Rio ↔ RPio622): the input patch goes with it. */
  follow?: (moves: ReadonlyMap<string, string>) => void
  /** The opening patch also hears the tracks that come in elsewhere (yalnız PM7). */
  strays?: (state: S, tracks: (string | null)[]) => S
  edit: (fn: (d: { channels: Dm7Ha[] }) => void) => void
  onEdit: (cb: () => void) => () => void
  /** Her kanalın aldığı giriş ('Y1.5', 'dm7-1:IN5'). */
  ports: (deviceId: string, units: number[], state: S | null) => (string | null)[]
  /** `rack`: kaynağın takılı olduğu RPio622'nin birim numarası, yoksa null. `patched`: PM7 patch'i hazır açılır. */
  startup: (mode: ReturnType<typeof mixerStartup>, rack: number | null, patched: boolean) => S
  /** The source changed: what the opening list set and the user left follows it. */
  convert: (mode: ReturnType<typeof mixerStartup>) => void
  parse: (raw: unknown) => S
  start: () => Promise<void>
  stop: () => void
  gainMin: number
  gainMax: number
}

/**
 * Çalan mikser Rio'dan beslenen bir mikser olduğunda (AudioHost; X32Host'un kopyası): konsolu kaydından (yoksa açılış listesiyle) ekrana yükler,
 * sesini açar, değişiklikleri biraz sonra projeye yazar; başka mikser çalınca ya da çıkınca kaydedip susar.
 * Yüklediğim seslerin başlangıç gain'i kanalın girişine (Rio ya da arkadaki INPUT) bir kez yazılır.
 * Rio'lar mikserin Dante ağıdır (Mert, 19 Aralık 2026: Rio'lu mikserde kaynak Rio'dan): mikser Rio'ların head
 * amp'ını yönetir, Rio'nun kendi panelinde çevrilen gain de mikserin kanalına gelir.
 */
export function RioMixerHost<S extends { channels: Dm7Ha[] }>({ ws, deviceId, mixer }: { ws: Workspace; deviceId: string; mixer: () => Promise<RioMixer<S>> }) {
  const store = usePanelStore()
  const latest = useRef(ws)
  latest.current = ws
  const mod = useRef<RioMixer<S> | null>(null)
  const wsId = ws.id
  /** Per Rio (device id): the head amps last seen in sync with the mixer. */
  const rioSeen = useRef(new Map<string, string>())

  const unitsOf = (w: Workspace) => networkRios(w, (id) => deviceOn(w, id)).map((r) => r.unit)
  /** Stage boxes this mixer sets the head amps of: its Rios, a PM7's RPio622s too. */
  const boxesOf = (w: Workspace) => {
    const racks = !!mod.current?.setRacks
    return [...networkBoxes(w, (id) => deviceOn(w, id))].filter(([, box]) => racks || box[0] !== 'M').map(([id, box]) => ({ device: w.devices.find((d) => d.id === id)!, box }))
  }
  /** The RPio622 the source is cabled into, for the opening patch. */
  const sourceRack = (w: Workspace): number | null => {
    const feeds = trackFeeds(w, deviceId)
    const port = feeds.find((f) => f.track === feeds[0].track && f.port.startsWith('M'))?.port
    return port ? Number(port.slice(1).split('.')[0]) : null
  }
  /** Every source is heard at once; with none (Sessiz) a PM7 opens unpatched, as from the factory. */
  const wantsPatch = (w: Workspace) => sourceDevices(w).length > 0
  const freshNow = (w: Workspace) => ({ rack: sourceRack(w), patched: wantsPatch(w) })
  const opening = (mix: RioMixer<S>, w: Workspace) => {
    const s = mix.startup(mixerStartup(w), mix.setRacks ? sourceRack(w) : null, wantsPatch(w))
    if (!mix.strays) return s
    const tracks: (string | null)[] = []
    for (const f of trackFeeds(w, deviceId)) if (/^[YM]/.test(f.port) && !(tracks[f.track]?.[0] === 'M')) tracks[f.track] = f.port
    return mix.strays(s, Array.from(tracks, (p) => p ?? null))
  }
  /** A console opened from its opening list and not edited yet follows the source to another stage box, and is patched when a source is chosen. */
  const untouched = useRef<{ rack: number | null; patched: boolean } | null>(null)
  /** The startup (line check / plain) the open console follows. */
  const startup = useRef(mixerStartup(ws))
  /** The source changed while the console is open. */
  const followSource = () => {
    const mix = mod.current
    const w = stored()
    if (!mix || !w || mixerStartup(w) === startup.current) return
    startup.current = mixerStartup(w)
    // Not edited yet, back to the site's sounds: the whole opening list, its patch too. Otherwise the console
    // stays as it is patched, or the DAW would fall silent on a PM7.
    if (untouched.current && startup.current === 'lineCheck') {
      mix.load(deviceId, opening(mix, w))
      untouched.current = freshNow(w)
    } else mix.convert(startup.current)
  }
  /** Each mixer channel's port on this project's network. */
  const portsOf = (w: Workspace) => mod.current?.ports(deviceId, unitsOf(w), mod.current.state()) ?? []

  const following = useRef(false)
  /** What of a Rio the mixer follows: its head amps, and where the mixer has FREQUENCY the cutoffs too. */
  const seenKey = (type: string, cur: RioState) => haKey(rioHa(cur)) + (mod.current?.fromBox ? rioHpfHz(type, cur).join() : '')
  /** The Rios' panels know whether the mixer leaves them their head amps. */
  const showRemoteOnly = () => {
    const mix = mod.current
    const w = stored()
    const state = mix?.state()
    const only = state && mix?.remoteOnly?.(state)
    setRemoteOnly(only && w ? networkRios(w, (id) => deviceOn(w, id)).flatMap((r) => (only.has(r.unit) ? [[r.device.id, only.get(r.unit)!] as const] : [])) : [])
  }
  /** HPFs of the head amps, heard before the channels: a Rio's own, or the mixer's for a Rio without a panel of its own. */
  const hearHpf = (w: Workspace) => {
    const state = mod.current?.state()
    const hpf: Record<string, number> = { ...(state && mod.current?.rearHpf?.(state, deviceId)) }
    for (const { device: rio, box } of boxesOf(w)) {
      const cur = rioState(rio.type, w.deviceState?.[rio.id])
      if (!cur) {
        if (state) for (const [i, hz] of Object.entries(mod.current?.boxHpf?.(state, box) ?? {})) hpf[`${box}.${Number(i) + 1}`] = hz
        continue
      }
      if (!cur.power) continue
      const hz = rioHpfHz(rio.type, cur)
      cur.ha.forEach((h, i) => {
        if (h.hpf && hz[i]) hpf[`${box}.${i + 1}`] = hz[i]
      })
    }
    setHeadAmpHpf(hpf)
  }

  /** The mixer sets the head amps of its Rios (D2 / D3 keep their own copy, shown on their panel). */
  const pushToRio = (only?: string) => {
    const mix = mod.current
    const w = stored()
    const state = mix?.state()
    if (!mix || !w || !state) return
    const ports = portsOf(w)
    const mixed = (cur: RioState, box: string) => withMixerHa(cur, dm7ToRio(state.channels, ports, box, rioHa(cur)))
    for (const { device: rio, box } of boxesOf(w)) {
      if (only && rio.id !== only) continue
      const cur = rioState(rio.type, w.deviceState?.[rio.id])
      if (!cur) continue
      const next = mix.toBox?.(state, box, mixed(cur, box)) ?? mixed(cur, box)
      rioSeen.current.set(rio.id, seenKey(rio.type, next))
      if (next !== cur) store.getState().update(wsId, (x) => setDeviceState(x, rio.id, next))
    }
  }

  /** The project as the console last followed it. */
  const followed = useRef(ws)
  /** A device or a source added or taken out moved the source: the console on screen is patched after it (cables moved by hand are not followed). */
  const followBox = () => {
    const mix = mod.current
    const w = stored()
    const was = followed.current
    if (!mix || !w) return
    followed.current = w
    if (mix.follow && !untouched.current && (was.devices !== w.devices || was.sources !== w.sources)) mix.follow(pm7Moves(was, w))
  }

  /** The network → mixer; a Rio's own panel change → mixer; a Rio that joins takes the mixer's head amps. */
  const syncRios = () => {
    const mix = mod.current
    const w = stored()
    if (!mix || !w) return
    const rios = boxesOf(w)
    mix.setNetwork(unitsOf(w))
    mix.setDevices?.(networkRios(w, (id) => deviceOn(w, id)).map((r) => ({ unit: r.unit, type: r.device.type })))
    mix.setRacks?.(networkRacks(w, (id) => deviceOn(w, id)).map((r) => ({ unit: r.unit, state: w.deviceState?.[r.device.id] })))
    const fresh = untouched.current
    if (fresh && mix.setRacks && (sourceRack(w) !== fresh.rack || (wantsPatch(w) && !fresh.patched))) {
      mix.load(deviceId, opening(mix, w))
      untouched.current = freshNow(w)
    }
    followBox()
    // following wrote the console's head amps to the box the source is in now: what was read before is old
    const now = stored() ?? w
    for (const id of rioSeen.current.keys()) if (!rios.some((r) => r.device.id === id)) rioSeen.current.delete(id)
    const ports = portsOf(now)
    // The HPF of a Rio's head amp is the Rio's own (set on its panel): it filters what the mixer takes over Dante.
    hearHpf(now)
    showRemoteOnly()
    for (const { device: rio, box } of rios) {
      const cur = rioState(rio.type, now.deviceState?.[rio.id])
      if (!cur) continue
      if (!rioSeen.current.has(rio.id)) {
        mix.fromBox?.(box, cur, rio.type, true)
        pushToRio(rio.id)
        continue
      }
      const ha = rioHa(cur)
      const key = seenKey(rio.type, cur)
      if (key === rioSeen.current.get(rio.id)) continue
      rioSeen.current.set(rio.id, key)
      const edits = rioToDm7(ports, box, ha)
      const state = mix.state()
      if (!state) continue
      // the head amps and the HPFs are two edits: the Rio gets the mixer's settings back after both
      following.current = true
      mix.fromBox?.(box, cur, rio.type, false)
      if (edits.some((e) => putRioHa({ ...state.channels[e.ch] }, e))) {
        mix.edit((d) => {
          for (const e of edits) putRioHa(d.channels[e.ch], e)
        })
      }
      following.current = false
      pushToRio()
    }
  }

  const stored = () => {
    const s = store.getState()
    return s.draft?.id === wsId ? s.draft : s.workspaces.find((w) => w.id === wsId)
  }

  const applyUploadGains = () => {
    const mix = mod.current
    const w = stored()
    if (!mix || !w?.sources.includes('upload') || !w.uploads?.length) return
    const feeds = trackFeeds(w, deviceId)
    // the ports the mixer's channels take: a Rio input over Dante or a rear INPUT
    const ports = portsOf(w)
    const taken = (p: string) => ports.includes(p)
    const todo = gainsToSet(w.uploads, feeds, taken)
    if (!todo.length) return
    mix.edit((d) => {
      for (const t of todo) {
        for (const port of t.ports) {
          const k = ports.indexOf(port)
          // the Rio's scale: engine gain = mixer gain
          if (k >= 0 && d.channels[k]) d.channels[k].gain = Math.max(mix.gainMin, Math.min(mix.gainMax, t.gain))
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
    void mixer().then((mix) => {
      if (!alive) return
      const saved = latest.current.deviceState?.[deviceId]
      mix.setStick(stickOf(latest.current, deviceId))
      mix.load(deviceId, saved === undefined ? opening(mix, latest.current) : mix.parse(saved))
      startup.current = mixerStartup(latest.current)
      followed.current = latest.current
      if (canPlay) void mix.start()
      mod.current = mix
      let timer: ReturnType<typeof setTimeout> | null = null
      const save = () => {
        if (!timer) return
        clearTimeout(timer)
        timer = null
        const s = store.getState()
        // Taslak atıldıysa ya da proje silindiyse yazılacak yer yok.
        if (s.draft?.id !== wsId && !s.workspaces.some((w) => w.id === wsId)) return
        const state = mix.state()
        if (state) s.update(wsId, (w) => setDeviceState(w, deviceId, markStartup(state, startup.current)))
      }
      untouched.current = saved === undefined ? freshNow(latest.current) : null
      const off = mix.onEdit(() => {
        untouched.current = null
        if (!timer) timer = setTimeout(save, SAVE_MS)
        if (!following.current) pushToRio()
        showRemoteOnly()
        const w = mix.boxHpf && stored()
        if (w) hearHpf(w)
      })
      const offIdentify = mix.onIdentify?.((unit) => {
        for (const r of networkRios(latest.current, (id) => deviceOn(latest.current, id))) if (r.unit === unit) identify(r.device.id)
      })
      // saved with the other kind of source
      if (saved !== undefined && savedStartup(saved) !== startup.current) mix.convert(startup.current)
      syncRios()
      applyUploadGains()
      stop = () => {
        off()
        offIdentify?.()
        save()
        mod.current = null
        setRemoteOnly([])
        rioSeen.current.clear()
        if (canPlay) mix.stop()
        mix.load(null, null)
      }
    })
    return () => {
      alive = false
      stop?.()
    }
    // oxlint-disable-next-line exhaustive-deps
  }, [store, wsId, deviceId])

  useEffect(() => {
    followSource()
    syncRios()
    applyUploadGains()
    // oxlint-disable-next-line exhaustive-deps
  }, [ws])

  return null
}
