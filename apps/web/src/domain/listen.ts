// What the computer's speakers play (plan 3b): the mixer hears the source through its Rio, and the
// panel listens either to the mixer's PHONES or to the speakers and in-ears on stage.
import type { Feed, Listener, Place } from '@audiovibe/engine'
import { findDeviceType } from './catalog'
import { roomListeners } from './stageListen'
import { networkRios, rioPort } from './units'
import { cableInto, cablesFrom, sourceOutputs, type Device, type Workspace } from './workspace'

/** phones: the mixer's PHONES · stage: the devices listened to by hand · room: the stage from where you stand (stageListen.ts). */
export type Hear = 'phones' | 'stage' | 'room'
/** Where a PA, sub or side fill plays in the computer's stereo image. */
export type Side = 'L' | 'C' | 'R'

export interface Listen {
  hear: Hear
  /** Listened devices (speakers, in-ears). */
  on: string[]
  /** PA / sub / side fill placed by hand. */
  side: Record<string, Side>
  /** With two mixers: whose PHONES is heard (device id); missing: FOH's. */
  phones?: string
}

/** Two mixers in a project (Mert, 9 Aralık 2026): the first one is FOH, the second the monitor console. */
export type MixerRole = 'foh' | 'mon'

const mixers = (ws: Workspace) => ws.devices.filter((d) => categoryOf(d) === 'mixer')

/** FOH or monitor; null for a lone mixer and for any other device. */
export function mixerRole(ws: Workspace, deviceId: string): MixerRole | null {
  const list = mixers(ws)
  if (list.length < 2) return null
  const k = list.findIndex((d) => d.id === deviceId)
  return k === 0 ? 'foh' : k === 1 ? 'mon' : null
}

/** The mixer whose PHONES the computer plays: the one picked, else FOH (the first mixer). */
export function phonesMixer(ws: Workspace): string | undefined {
  const list = mixers(ws)
  const picked = listenOf(ws).phones
  return list.find((d) => d.id === picked)?.id ?? list[0]?.id
}

/** Listen to a mixer's PHONES (like a stage hand plugging into FOH or monitor). */
export function setPhones(ws: Workspace, deviceId: string): Workspace {
  return { ...ws, listen: { ...listenOf(ws), hear: 'phones', phones: deviceId } }
}

/**
 * Can the project's mixers sound at the same time: two CL5s can (the other one plays from its saved state,
 * cl5 `setOtherConsole`); a CL5 and an X32 cannot: only the one that plays sounds (AudioHost).
 */
export function soundTogether(ws: Workspace): boolean {
  const list = mixers(ws)
  return list.length < 2 || list.every((d) => d.type === 'cl5')
}

/**
 * A mixer tab opened (or picked as FOH / MON) where the mixers cannot sound together (CL5 + X32, Mert
 * 11 Aralık 2026): its PHONES is the one heard from now on. Two CL5s keep the PHONES picked by hand.
 */
export function followMixer(ws: Workspace, mixerId: string): Workspace {
  if (soundTogether(ws) || !mixers(ws).some((d) => d.id === mixerId) || phonesMixer(ws) === mixerId) return ws
  return { ...ws, listen: { ...listenOf(ws), phones: mixerId } }
}

/**
 * What one mixer gives the computer's speakers: on the stage, the listened speakers plugged into its
 * jacks (both mixers sound); on PHONES, its PHONES if it is the picked one, else nothing (a stage with
 * no listeners is silent).
 */
export function mixerHearing(ws: Workspace, mixerId: string): { hear: 'phones' | 'stage'; listeners: Listener[] } {
  const hear = listenOf(ws).hear
  // where you stand: the engine plays it as stage listening, every speaker with its own L/R gains
  if (hear === 'room') return { hear: 'stage', listeners: roomListeners(ws, mixerId) }
  // CL5 + X32: only the mixer that plays sounds, so its PHONES is the one heard
  if (hear === 'phones' && soundTogether(ws) && phonesMixer(ws) !== mixerId) return { hear: 'stage', listeners: [] }
  return { hear, listeners: listeners(ws, mixerId) }
}

const categoryOf = (d: Device) => findDeviceType(d.type)?.category
const isListener = (d: Device) => categoryOf(d) === 'speaker' || categoryOf(d) === 'iem'
/** Types with a left and a right box; the others sit in the middle (wedge) or in stereo (in-ears). */
const SIDED = ['pa', 'sub', 'sidefill']

/** Saved listening, or the opening one: PHONES, the PA and the subs listened to. */
export function listenOf(ws: Workspace): Listen {
  if (ws.listen) return ws.listen
  return { hear: 'phones', on: ws.devices.filter((d) => d.type === 'pa' || d.type === 'sub').map((d) => d.id), side: {} }
}

export function setHear(ws: Workspace, hear: Hear): Workspace {
  return { ...ws, listen: { ...listenOf(ws), hear } }
}

/**
 * Dinle (Mert, 9 Aralık 2026: "dinle basıyorum ses kesilmiyor"): PHONES dinlenirken basmak sahneye geçer ve
 * o cihazı dinletir; sahnedeyken açar / kapatır. IEM kulağa takılır: o duyulurken başka hiçbir şey duyulmaz,
 * bir hoparlör açılınca da IEM'ler kapanır. Dinlenen hiçbir şey kalmayınca kulaklığa (PHONES) döner.
 */
export function toggleListen(ws: Workspace, deviceId: string): Workspace {
  const l = listenOf(ws)
  const device = ws.devices.find((d) => d.id === deviceId)
  if (!device) return ws
  const iem = (id: string) => ws.devices.some((d) => d.id === id && categoryOf(d) === 'iem')
  const heard = l.hear === 'stage' && l.on.includes(deviceId)
  let on: string[]
  // from where you stand, Dinle listens to that one device alone
  if (l.hear === 'room') on = [deviceId]
  else if (heard) on = l.on.filter((id) => id !== deviceId)
  else if (iem(deviceId)) on = [deviceId]
  else on = [...l.on.filter((id) => id !== deviceId && !iem(id)), deviceId]
  return { ...ws, listen: { ...l, hear: on.length ? 'stage' : 'phones', on } }
}

/** Is this device what the computer's speakers play now. */
export function isHeard(ws: Workspace, deviceId: string): boolean {
  const l = listenOf(ws)
  return l.hear === 'stage' && l.on.includes(deviceId)
}

export function setSide(ws: Workspace, deviceId: string, side: Side): Workspace {
  const l = listenOf(ws)
  return { ...ws, listen: { ...l, side: { ...l.side, [deviceId]: side } } }
}

/** The Rio the mixer listens to: the first stage box (the one the source wires itself to). */
export function mixerRio(ws: Workspace): Device | undefined {
  return ws.devices.find((d) => categoryOf(d) === 'stagebox')
}

/** A Rio switched off on its own panel (Rio3224-D2 `power`) passes no signal, in or out. */
export function deviceOn(ws: Workspace, deviceId: string): boolean {
  const s = ws.deviceState?.[deviceId]
  return !(s && typeof s === 'object' && (s as { power?: unknown }).power === false)
}

const devicePart = (end: string) => end.slice(0, end.indexOf(':'))
const jackPart = (end: string) => end.slice(end.indexOf(':') + 1)
const inputNumber = (jack: string) => (/^IN(\d+)$/.exec(jack) ? Number(jack.slice(2)) : null)

/**
 * Where the site's tracks play in (Mert, 9 Aralık 2026: every Rio of the project is the mixer's): each
 * track plugged into a Rio input, directly or through a splitter (A and B both), is a feed "Y<unit>.<input>".
 * A track plugged into the playing mixer's OMNI IN n (`mixerId`) is a feed "OMNI<n>" (OM p16); into the
 * playing X32's IN n / AUX IN n, a feed named by the cable end ('x32-1:IN5').
 * A switched-off Rio, a Rio off the network (its UNIT ID taken) and an unplugged track give none.
 */
export function trackFeeds(ws: Workspace, mixerId?: string): Feed[] {
  const outs = sourceOutputs(ws)
  if (!outs.length) return []
  const units = new Map(networkRios(ws, (id) => deviceOn(ws, id)).map((r) => [r.device.id, r.unit]))
  const portOf = (end: string): string | null => {
    // the playing mixer's own OMNI IN n (OM p16)
    const omni = /^OMNIIN(\d+)$/.exec(jackPart(end))
    if (omni) return mixerId && devicePart(end) === mixerId ? `OMNI${omni[1]}` : null
    // an input on the back of the playing mixer itself (X32): the port is the cable end
    if (mixerId && devicePart(end) === mixerId) return /^(AUX)?IN\d+$/.test(jackPart(end)) ? end : null
    const unit = units.get(devicePart(end))
    const n = inputNumber(jackPart(end))
    return unit !== undefined && n !== null ? rioPort(unit, n) : null
  }
  const out: Feed[] = []
  for (const [track, from] of outs.entries()) {
    for (const c of cablesFrom(ws, from)) {
      const direct = portOf(c.to)
      if (direct) out.push({ track, port: direct })
      const dev = ws.devices.find((d) => d.id === devicePart(c.to))
      const n = inputNumber(jackPart(c.to))
      if (!dev || categoryOf(dev) !== 'splitter' || n === null) continue
      for (const split of [`${dev.id}:A${n}`, `${dev.id}:B${n}`]) {
        for (const c2 of cablesFrom(ws, split)) {
          const p = portOf(c2.to)
          if (p) out.push({ track, port: p })
        }
      }
    }
  }
  return out
}

/** Where a listener sits: in-ears stereo, wedges centre, PA/sub/side fill odd left, even right (or by hand). */
export function listenerPlace(ws: Workspace, deviceId: string): Place {
  const d = ws.devices.find((x) => x.id === deviceId)
  if (!d) return 'C'
  if (categoryOf(d) === 'iem') return 'ST'
  if (!SIDED.includes(d.type)) return 'C'
  const side = listenOf(ws).side[deviceId]
  if (side) return side
  return Number(/-(\d+)$/.exec(d.id)?.[1] ?? 1) % 2 ? 'L' : 'R'
}

/**
 * The listened speakers and in-ears, with the mixer jack each input hears: OUT n of the Rio with UNIT
 * ID u is the mixer's 'Y<u>.OUT<n>', a mixer's OMNI OUT n its 'OMNIOUTn' (`mixerId`: the mixer that plays).
 */
export function listeners(ws: Workspace, mixerId?: string): Listener[] {
  const on = listenOf(ws).on
  const inputs = listenerInputs(ws, mixerId)
  return ws.devices
    .filter((d) => isListener(d) && on.includes(d.id))
    .map((d) => ({ place: listenerPlace(ws, d.id), sub: d.type === 'sub', inputs: inputs(d) }))
}

/** For each input of a speaker or in-ear, the mixer jack its cable hears (see `listeners`). */
export function listenerInputs(ws: Workspace, mixerId?: string): (d: Device) => (string | null)[] {
  const units = new Map(networkRios(ws, (id) => deviceOn(ws, id)).map((r) => [r.device.id, r.unit]))
  const source = (end: string): string | null => {
    const from = cableInto(ws, end)?.from
    if (!from) return null
    const dev = devicePart(from)
    const jack = jackPart(from)
    const unit = units.get(dev)
    if (/^OUT\d+$/.test(jack) && unit !== undefined) return `Y${unit}.${jack}`
    if (mixerId && dev === mixerId && /^(OMNIOUT|OUT|AUXOUT)\d+$|^MON[LR]$/.test(jack)) return jack
    return null
  }
  return (d) => findDeviceType(d.type)!.jacks.filter((j) => j.direction === 'in').map((j) => source(`${d.id}:${j.id}`))
}

/** Saved listening from a file or a database row; anything broken gives the opening listening (undefined). */
export function parseListen(x: unknown, ws: Workspace): Listen | undefined {
  if (!x || typeof x !== 'object') return undefined
  const { hear, on, side, phones } = x as Record<string, unknown>
  if ((hear !== 'phones' && hear !== 'stage' && hear !== 'room') || !Array.isArray(on)) return undefined
  const known = (id: unknown): id is string => typeof id === 'string' && ws.devices.some((d) => d.id === id)
  const sides: Record<string, Side> = {}
  if (side && typeof side === 'object') {
    for (const [id, v] of Object.entries(side)) if (known(id) && (v === 'L' || v === 'C' || v === 'R')) sides[id] = v
  }
  return { hear, on: on.filter(known), side: sides, ...(known(phones) && { phones }) }
}
