import { seekTo, setAudioBase, setEngineActive, setFeeds, setListening, setRioStage, setSource, stageFor, startEngine, transport, type TrackSource } from '@audiovibe/engine'
import { loadTrack } from '../../data/audioStore'
import { gainsToSet, peakDb, SILENT_PEAK, UPLOAD_REF_GAIN, type UploadChannel } from '../../domain/uploads'
import { useEffect, useRef, useState } from 'react'
import { deviceType } from '../../domain/catalog'
import { deviceOn, followMixer, mixerHearing, mixerRole, phonesMixer, phonesRio, soundTogether, trackFeeds } from '../../domain/listen'
import { cabledRios, networkRios } from '../../domain/units'
import { identify } from '../../domain/identify'
import { controlOwner, dawChannelCount, markStartup, mixerStartup, savedStartup, setDeviceState, type Workspace } from '../../domain/workspace'
import { dawSource } from '../../domain/daw'
import { usePanelStore } from '../../state/PanelProvider'
import { setLiveCl5 } from './cl5Live'
import { haKey, rioHa, rioHpfHz, rioOutSettings, rioPhones, rioState, withMixerHa } from './rioSync'
import { X32Host } from './X32Host'
import { Dm7Host } from './Dm7Host'
import { Pm7Host } from './Pm7Host'
import { setDawWanted } from '../../daw/useDaw'

/** Konsoldaki değişiklik en geç bu kadar sonra projeye yazılır; CL5 değişince ya da çıkınca hemen. */
export const CL5_SAVE_MS = 1500

/**
 * The site's source tracks. The engine keeps them in the browser's cache after the first visit
 * (packages/engine/src/soundCache.ts); raise `version` in channels.json when the files change.
 */
const AUDIO_BASE = `${import.meta.env.BASE_URL}cl5/audio/`
/** Where each project's song was left (this visit of the site): a new project starts at 0:00. */
const placeOf = new Map<string, number>()

/** A silent source (Sessiz, DAW): the CL5 still starts the engine, but nothing is loaded. */
const NO_TRACKS: TrackSource = { key: 'none', channels: [], load: async () => null }

/** "Yüklediğim sesler": the channels in list order, their sound from this browser (silent where missing). */
function uploadSource(list: UploadChannel[]): TrackSource {
  return {
    key: list.map((c) => c.id).join(','),
    channels: list.map((c, i) => ({ input: i + 1, file: c.id, name: c.name, refGain: UPLOAD_REF_GAIN })),
    load: (i) => loadTrack(list[i].id).catch(() => null),
  }
}

/** jsdom'da (testler) ses yok. */
const canPlay = typeof AudioContext !== 'undefined'

/**
 * Çalışma alanı açıkken sesin sahibi (Plan 3b): ortak motoru açar, sekmeler arasında sesi sürdürür,
 * çalan mikseri (son açılan mikser sekmesi, yoksa ilk mikser; X32 ise X32Host) konsola yükleyip kaydını tutar, kablolardan
 * kaynağın Rio girişlerini ve dinlenen hoparlörleri motora verir. Çıkınca kaydeder ve susar.
 */
export function AudioHost({ ws, tab: opened }: { ws: Workspace; tab: string }) {
  // DM7 Control'ün sekmesi DM7'sinindir
  const tab = controlOwner(ws, opened)?.id ?? opened
  const store = usePanelStore()
  // The mixer that plays: the last opened mixer tab (CL5 or X32), else the first mixer.
  const mixers = ws.devices.filter((d) => deviceType(d.type).category === 'mixer')
  const [picked, setPicked] = useState(() => (mixers.some((d) => d.id === tab) ? tab : null))
  const isMixerTab = ws.devices.some((d) => d.id === tab && deviceType(d.type).category === 'mixer')
  useEffect(() => {
    if (!isMixerTab) return
    setPicked(tab)
    // CL5 + X32 (they cannot sound together): the opened mixer's PHONES is heard, FOH / MON show it
    const s = store.getState()
    const id = latest.current.id
    const w = s.draft?.id === id ? s.draft : s.workspaces.find((x) => x.id === id)
    if (w && followMixer(w, tab) !== w) s.update(id, (x) => followMixer(x, tab))
  }, [tab, isMixerTab, store])
  // CL5 + X32: FOH / MON picked on the player bar is the mixer that plays; a Rio's PHONES picked leaves the last one playing
  const followed = soundTogether(ws) ? null : (phonesMixer(ws) ?? null)
  useEffect(() => {
    if (followed) setPicked(followed)
  }, [followed])
  const playingMixer = mixers.find((d) => d.id === picked) ?? mixers.find((d) => d.id === phonesMixer(ws)) ?? mixers[0] ?? null
  /** The CL5 that plays (none while an X32 plays: one mixer on screen sounds). */
  const active = playingMixer?.type === 'cl5' ? playingMixer.id : null
  const x32 = playingMixer?.type === 'x32' ? playingMixer.id : null
  const dm7 = playingMixer?.type === 'dm7' ? playingMixer.id : null
  const pm7 = playingMixer?.type === 'pm7' ? playingMixer.id : null
  const mixerId = playingMixer?.id ?? null
  const latest = useRef(ws)
  latest.current = ws
  /** The tracks that play: the site's, the user's (never both, `toggleSource`), or none. */
  const playing = ws.sources.includes('builtin') ? 'builtin' : ws.sources.includes('upload') ? 'upload' : null
  /** DAW: as many tracks as DAW jacks (their gains follow the head amps like any source). */
  const dawChannels = ws.sources.includes('daw') ? dawChannelCount(ws) : 0
  const uploadKey = playing === 'upload' ? (ws.uploads ?? []).map((c) => c.id).join(',') : ''
  /** The loaded CL5 module, for the Rio ↔ CL5 head amp sync. */
  const mixer = useRef<typeof import('@audiovibe/cl5') | null>(null)
  /** Per Rio (device id): the head amps last seen in sync with the CL5. */
  const rioSeen = useRef(new Map<string, string>())
  /** Writes the CL5's head amps to every Rio that keeps its own (set while a CL5 is loaded). */
  const pushRio = useRef<((only?: string) => void) | null>(null)
  /** Per Rio: was it switched on at the last look. */
  const rioWasOn = useRef(new Map<string, boolean>())
  /** The startup (lineCheck / plain) the loaded CL5 follows. */
  const startupSent = useRef<string | null>(null)
  /** The network last told to the CL5. */
  const netSent = useRef('')

  /** The project as stored now (a click a moment ago included). */
  const stored = () => {
    const s = store.getState()
    return s.draft?.id === ws.id ? s.draft : s.workspaces.find((w) => w.id === ws.id)
  }
  /**
   * Yüklediğim sesler: each channel's starting gain (uploads.ts `startGain`, by its own peak) on the Rio
   * input it is plugged into, once per input, through the loaded CL5 (it passes it on to the Rio).
   */
  const applyUploadGains = (mixerId: string | null) => {
    const cl5 = mixer.current
    const w = stored()
    if (!cl5 || !w?.sources.includes('upload') || !w.uploads?.length) return
    const feeds = trackFeeds(w, mixerId ?? undefined)
    const todo = gainsToSet(w.uploads, feeds)
    if (!todo.length) return
    const set = new Set<string>()
    for (const t of todo) {
      for (const port of t.ports) {
        const [unit, n] = port.slice(1).split('.').map(Number)
        const ha = cl5.getHeadAmps(unit)
        // a Rio the console has not mounted yet: next time
        if (!ha[n - 1]) continue
        ha[n - 1] = { ...ha[n - 1], gain: t.gain }
        cl5.setHeadAmps(ha, unit, true)
        set.add(t.id)
      }
    }
    if (!set.size) return
    const portsOf = (track: number) => feeds.filter((f) => f.track === track && f.port.startsWith('Y')).map((f) => f.port)
    store.getState().update(w.id, (x) => ({ ...x, uploads: x.uploads?.map((c, i) => (set.has(c.id) ? { ...c, gainAt: portsOf(i) } : c)) }))
  }

  // Motor: çalışma alanı açıkken uyanık, çıkınca susar.
  useEffect(() => {
    setEngineActive(true)
    return () => setEngineActive(false)
  }, [])
  // Her projenin şarkısı kendi yerinden sürer (Mert, 9 Aralık 2026).
  useEffect(() => {
    seekTo(placeOf.get(ws.id) ?? 0)
    const id = ws.id
    return () => { placeOf.set(id, transport.getState().position) }
  }, [ws.id])
  useEffect(() => {
    if (playing === 'builtin') setAudioBase(AUDIO_BASE)
    setSource(playing === 'builtin' ? null : playing === 'upload' ? uploadSource(latest.current.uploads ?? []) : dawChannels ? dawSource(dawChannels) : NO_TRACKS)
    if (playing && canPlay) void startEngine()
  }, [playing, uploadKey, dawChannels])

  // DAW: the plugin's channels play live into the Rio inputs (no player); off when the source changes or the page closes
  const daw = ws.sources.includes('daw')
  useEffect(() => {
    if (!daw || !canPlay) return
    void startEngine()
    setDawWanted(true)
    return () => setDawWanted(false)
  }, [daw])

  // Çalan CL5: yükle, değişince kaydet, değişince/çıkınca son durumu yaz.
  const wsId = ws.id
  useEffect(() => {
    if (!active) return
    let alive = true
    let stop: (() => void) | null = null
    void import('@audiovibe/cl5').then((cl5) => {
      if (!alive) return
      // The Rios of the project are the CL5's Dante network (DEVICE MOUNT, REMOTE HA ASSIGN): told
      // before the console is loaded, so it mounts this project's Rios, not the last project's.
      netSent.current = ''
      sendNetwork(cl5, latest.current, netSent)
      const initial = latest.current.deviceState?.[active]
      // the site's sounds: line check; the user's own or none: factory names, faders at 0 dB
      cl5.setStartup(mixerStartup(latest.current))
      startupSent.current = mixerStartup(latest.current)
      if (initial === undefined) cl5.resetState()
      else cl5.importState(initial)
      // CL5s on the same Rios have the same head amps: the monitor or recording console (or a new one) takes the first one's.
      const others = otherCl5s(latest.current, active).map((id) => latest.current.deviceState?.[id]).find((s) => s !== undefined)
      if (others !== undefined && (initial === undefined || mixerRole(latest.current, active) !== 'foh')) cl5.takeHeadAmps(others)
      setLiveCl5({ wsId, deviceId: active })
      if (canPlay) cl5.startAudio(AUDIO_BASE)
      mixer.current = cl5
      // Saved from here on: what the panel sets as the console opens (the starting gains of the user's
      // own sounds, a Rio's head amps) is the console's too; unsaved, the next visit lost it.
      let timer: ReturnType<typeof setTimeout> | null = null
      const save = () => {
        if (!timer) return
        clearTimeout(timer)
        timer = null
        const s = store.getState()
        // Taslak atıldıysa ya da proje silindiyse yazılacak yer yok.
        if (s.draft?.id !== wsId && !s.workspaces.some((w) => w.id === wsId)) return
        s.update(wsId, (w) => {
          let next = setDeviceState(w, active, markStartup(cl5.exportState(), startupSent.current === 'plain' ? 'plain' : 'lineCheck'))
          for (const id of otherCl5s(w, active)) {
            const others = w.deviceState?.[id]
            const shared = cl5.shareHeadAmps(others)
            if (shared !== others) next = setDeviceState(next, id, shared)
          }
          return next
        })
      }
      const off = cl5.onStateChange(() => {
        if (!timer) timer = setTimeout(save, CL5_SAVE_MS)
      })
      // saved with the other kind of source: CH1-26 names and gains follow, in the saved states too
      // (another CL5's too: its head amps are this one's)
      const mode = mixerStartup(latest.current)
      if ([initial, others].some((x) => x !== undefined && savedStartup(x) !== mode)) cl5.convertStartup(mode)
      // The mixer drives the head amps of its Rios (a real CL sets the Rios it controls): CL5 → D2 / D3.
      const pushToRio = (only?: string) => {
        const s = store.getState()
        // From the stored project, not the last render: a click on the Rio a moment ago is kept.
        const stored = s.draft?.id === wsId ? s.draft : s.workspaces.find((w) => w.id === wsId)
        if (!stored) return
        for (const { device: rio, unit } of networkRios(stored, (id) => deviceOn(stored, id))) {
          if (only && rio.id !== only) continue
          const cur = rioState(rio.type, stored.deviceState?.[rio.id])
          if (!cur) continue
          cl5.setHeadAmpHpfHz(unit, rioHpfHz(rio.type, cur))
          const ha = cl5.getHeadAmps(unit)
          if (!ha.length) continue
          const next = withMixerHa(cur, ha)
          rioSeen.current.set(rio.id, haKey(rioHa(next)))
          if (next !== cur) s.update(wsId, (x) => setDeviceState(x, rio.id, next))
        }
      }
      pushRio.current = pushToRio
      pushToRio()
      const offIdentify = cl5.onIdentify((unit) => {
        const w = latest.current
        for (const r of cabledRios(w, (id) => deviceOn(w, id))) if (r.unit === unit) identify(r.device.id)
      })
      const offHa = cl5.onHeadAmpChange(() => pushToRio())
      // after the subscription: the Rios follow the starting gains
      applyUploadGains(active)
      stop = () => {
        offHa()
        offIdentify()
        pushRio.current = null
        mixer.current = null
        off()
        save()
        setLiveCl5(null)
        cl5.suspendAudio()
      }
    })
    return () => {
      alive = false
      stop?.()
    }
  }, [store, wsId, active])

  // Rio'ların ağı ve her D2 / D3'ün kendi panelinde değişen head amp → CL5 (eşitse hiçbir şey yazılmaz).
  useEffect(() => {
    const cl5 = mixer.current
    if (!cl5) return
    // Rios the console has not synced yet: ones that join its network now
    const known = new Set(rioSeen.current.keys())
    sendNetwork(cl5, ws, netSent)
    for (const { device: rio, unit } of networkRios(ws, () => true)) {
      const state = rioState(rio.type, ws.deviceState?.[rio.id])
      if (!state) continue
      cl5.setHeadAmpHpfHz(unit, rioHpfHz(rio.type, state))
      // A Rio that joins the network (added while the CL5 plays) takes the console's head amps, as
      // REMOTE HA WITH RECALL does (RM p234): its own factory settings do not overwrite the console's.
      if (state.power && !known.has(rio.id)) {
        rioWasOn.current.set(rio.id, true)
        pushRio.current?.(rio.id)
        if (rioSeen.current.has(rio.id)) continue
      }
      const turnedOn = state.power && rioWasOn.current.get(rio.id) === false
      rioWasOn.current.set(rio.id, state.power)
      if (!state.power) continue
      // Switched on: a REFRESH start resets its head amps; the mixer sends its own again (it controls the Rio).
      if (turnedOn) {
        pushRio.current?.(rio.id)
        continue
      }
      const ha = rioHa(state)
      const key = haKey(ha)
      if (key === rioSeen.current.get(rio.id)) continue
      rioSeen.current.set(rio.id, key)
      cl5.setHeadAmps(ha, unit)
    }
    // the source changed while the console is open: CH1-26 names and gains follow
    const startup = mixerStartup(ws)
    if (startupSent.current !== startup) {
      startupSent.current = startup
      cl5.convertStartup(startup)
    }
    applyUploadGains(active)
  }, [ws])

  // Uploads made before peaks were measured (10 Aralık 2026): measured once from this browser's copy.
  const unmeasured = playing === 'upload' ? (ws.uploads ?? []).filter((c) => c.peak === undefined).map((c) => c.id).join(',') : ''
  useEffect(() => {
    if (!unmeasured) return
    let alive = true
    void (async () => {
      const peaks = new Map<string, number>()
      for (const id of unmeasured.split(',')) {
        const t = await loadTrack(id).catch(() => null)
        if (t && 'blocks' in t) peaks.set(id, Math.max(SILENT_PEAK, peakDb(t.blocks)))
      }
      if (!alive || !peaks.size) return
      store.getState().update(wsId, (x) => ({ ...x, uploads: x.uploads?.map((c) => (peaks.has(c.id) && c.peak === undefined ? { ...c, peak: peaks.get(c.id) } : c)) }))
    })()
    return () => { alive = false }
  }, [unmeasured, store, wsId])

  // Kablolar ve dinleme → motor (yalnız değişince: CL5 her seferinde mix'ini yeniden hesaplar).
  const sent = useRef({ inputs: '', listen: '' })
  useEffect(() => {
    const feeds = trackFeeds(ws, mixerId ?? undefined)
    const key = JSON.stringify(feeds)
    if (key !== sent.current.inputs) {
      sent.current.inputs = key
      setFeeds(feeds)
    }
    // The console on screen; the other CL5s sound too, from its saved state (FOH and monitor).
    const h = mixerId ? mixerHearing(ws, mixerId) : { hear: 'phones' as const, listeners: [] }
    // The Rio output stage first (the mixers read it with the listening): the listened Rio OUT jacks with a Rio3224-D3's own
    // OUTPUT GAIN, PHS and DLY, and a D3's PHONES when it is the one heard (engine rioOut.ts)
    const rioPh = phonesRio(ws)
    const ph = rioPh ? rioPhones(ws, rioPh) : null
    // every mixer's listened jacks (a monitor wedge on a Rio OUT the other CL5 drives), each listener once
    const heard = new Map(mixers.flatMap((d) => mixerHearing(ws, d.id).listeners).map((l) => [JSON.stringify(l), l]))
    setRioStage({ jacks: stageFor([...heard.values()], rioOutSettings(ws), ph?.jacks), phones: ph?.stage ?? null })
    const lkey = JSON.stringify([h.hear, h.listeners])
    if (lkey !== sent.current.listen) {
      sent.current.listen = lkey
      setListening(h.hear, h.listeners)
    }
  }, [ws, mixerId])

  // The other CL5 (FOH ↔ monitor): its own mixer, from its saved state. Of three, the one whose PHONES is
  // picked, else the first; the third one sounds only while something on the stage is plugged into it.
  const beside = active ? otherCl5s(ws, active) : []
  const other = (ws.listen?.hear !== 'stage' && beside.find((id) => id === phonesMixer(ws))) || (beside[0] ?? null)
  const otherState = other ? ws.deviceState?.[other] : undefined
  const place = (id: string) => mixers.findIndex((d) => d.id === id)
  // foh: the other CL5 comes before this one and keeps a Rio output both consoles patch (cl5 yieldedJacks)
  const hearingOf = (id: string) => ({ id, ...mixerHearing(ws, id), foh: place(id) < place(active!), ...(mixers.length > 2 && { seat: place(id) + 1, mySeat: place(active!) + 1 }) })
  const otherHearing = other ? JSON.stringify(hearingOf(other)) : ''
  const third = beside.find((id) => id !== other)
  const thirdHearing = third ? hearingOf(third) : null
  const extra = third && thirdHearing?.listeners.some((l) => l.inputs.some((j) => j !== null)) ? third : null
  const extraState = extra ? ws.deviceState?.[extra] : undefined
  const extraHearing = extra ? JSON.stringify(thirdHearing) : ''
  useEffect(() => {
    if (!other || !canPlay) return
    let alive = true
    void import('@audiovibe/cl5').then((cl5) => {
      if (!alive) return
      cl5.setOtherConsole({ state: otherState ?? cl5.factoryState(mixerStartup(latest.current)), ...JSON.parse(otherHearing) })
    })
    return () => { alive = false }
  }, [other, otherState, otherHearing])
  useEffect(() => {
    if (!other || !canPlay) return
    return () => { void import('@audiovibe/cl5').then((cl5) => cl5.setOtherConsole(null)) }
  }, [other])
  useEffect(() => {
    if (!extra || !canPlay) return
    let alive = true
    void import('@audiovibe/cl5').then((cl5) => {
      if (!alive) return
      cl5.setExtraConsole({ state: extraState ?? cl5.factoryState(mixerStartup(latest.current)), ...JSON.parse(extraHearing) })
    })
    return () => { alive = false }
  }, [extra, extraState, extraHearing])
  useEffect(() => {
    if (!extra || !canPlay) return
    return () => { void import('@audiovibe/cl5').then((cl5) => cl5.setExtraConsole(null)) }
  }, [extra])

  if (dm7) return <Dm7Host key={dm7} ws={ws} deviceId={dm7} />
  if (pm7) return <Pm7Host key={pm7} ws={ws} deviceId={pm7} />
  return x32 ? <X32Host key={x32} ws={ws} deviceId={x32} /> : null
}

/** The project's other CL5s, in tab order. */
const otherCl5s = (ws: Workspace, active: string): string[] => ws.devices.filter((d) => d.type === 'cl5' && d.id !== active).map((d) => d.id)

/** Tells the CL5 which Rios are on its network: UNIT ID and model of every switched-on Rio, two with one UNIT ID too (only when that changes). */
function sendNetwork(cl5: typeof import('@audiovibe/cl5'), ws: Workspace, sent: { current: string }) {
  const list = cabledRios(ws, (id) => deviceOn(ws, id)).map((r) => ({ unit: r.unit, model: deviceType(r.device.type).model }))
  const key = JSON.stringify(list)
  if (key === sent.current) return
  sent.current = key
  cl5.setIoDevices(list)
}
