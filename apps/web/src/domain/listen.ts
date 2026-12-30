// What the computer's speakers play (plan 3b): the mixer hears the source through its Rio, and the
// panel listens either to the mixer's PHONES or to the speakers and in-ears on stage.
import type { Feed, Listener, Place } from '@audiovibe/engine'
import { findDeviceType } from './catalog'
import { networkBoxes } from './units'
import { cableInto, cablesFrom, sourceOutputs, type Device, type Workspace } from './workspace'

export type Hear = 'phones' | 'stage'
/** Where a PA, sub or side fill plays in the computer's stereo image. */
export type Side = 'L' | 'C' | 'R'

export interface Listen {
  hear: Hear
  /** Listened devices (speakers, in-ears). */
  on: string[]
  /** PA / sub / side fill placed by hand. */
  side: Record<string, Side>
  /** With several mixers: whose PHONES is heard (device id); missing: FOH's. A Rio3224-D3: its own PHONES (RM p.16). */
  phones?: string
  /** With a Rio's PHONES picked (`phones`): the mixer last opened. It plays, stays on screen and feeds the Rio; missing: FOH. */
  mixer?: string
}

/** The mixers of a project in tab order (Mert, 9 and 26 Aralık 2026): FOH, the monitor console, the recording console. */
export type MixerRole = 'foh' | 'mon' | 'rec'
const ROLES: readonly MixerRole[] = ['foh', 'mon', 'rec']

const mixers = (ws: Workspace) => ws.devices.filter((d) => categoryOf(d) === 'mixer')

/** FOH, monitor or recording; null for a lone mixer and for any other device. */
export function mixerRole(ws: Workspace, deviceId: string): MixerRole | null {
  const list = mixers(ws)
  if (list.length < 2) return null
  return ROLES[list.findIndex((d) => d.id === deviceId)] ?? null
}

/** The mixer whose PHONES the computer plays: the one picked, else (a Rio's picked) the one last opened, else FOH (the first mixer). */
export function phonesMixer(ws: Workspace): string | undefined {
  const list = mixers(ws)
  const { phones, mixer } = listenOf(ws)
  return (list.find((d) => d.id === phones) ?? list.find((d) => d.id === mixer) ?? list[0])?.id
}

/** Rios with a PHONES output of their own (Rio3224-D3 RM p.16, p.27-28). */
export const PHONES_RIOS: readonly string[] = ['rio3224d3']

const isPhonesRio = (ws: Workspace, id?: string) => ws.devices.some((d) => d.id === id && PHONES_RIOS.includes(d.type))

/** The Rio whose own PHONES the computer plays, if one is picked. */
export function phonesRio(ws: Workspace): string | undefined {
  const l = listenOf(ws)
  return l.hear === 'phones' && isPhonesRio(ws, l.phones) ? l.phones : undefined
}

/** PHONES of the mixer again (no Rio's PHONES picked). */
export function mixerPhones(ws: Workspace): Workspace {
  const l = listenOf(ws)
  if (!isPhonesRio(ws, l.phones)) return setHear(ws, 'phones')
  const { phones: _, mixer: _m, ...rest } = l
  return { ...ws, listen: { ...rest, hear: 'phones' } }
}

/**
 * Listen to a mixer's PHONES (like a stage hand plugging into FOH or monitor), or to a Rio's own: where the mixers cannot
 * sound together, the one that plays stays (Mert, 30 Aralık 2026: "en son hangi mixerdeyse o kalsın").
 */
export function setPhones(ws: Workspace, deviceId: string): Workspace {
  const { mixer: _, ...l } = listenOf(ws)
  const mixer = isPhonesRio(ws, deviceId) && !soundTogether(ws) ? phonesMixer(ws) : undefined
  return { ...ws, listen: { ...l, hear: 'phones', phones: deviceId, ...(mixer && { mixer }) } }
}

/**
 * Can the project's mixers sound at the same time: CL5s can (the others play from their saved state,
 * cl5 `setOtherConsole`); a CL5 and an X32 cannot: only the one that plays sounds (AudioHost).
 */
export function soundTogether(ws: Workspace): boolean {
  const list = mixers(ws)
  return list.length < 2 || list.every((d) => d.type === 'cl5')
}

/**
 * A mixer tab opened (or picked as FOH / MON) where the mixers cannot sound together (CL5 + X32, Mert
 * 11 Aralık 2026): its PHONES is the one heard from now on. Two CL5s keep the PHONES picked by hand.
 * A Rio's PHONES picked stays the one heard: the opened mixer only becomes the one that plays.
 */
export function followMixer(ws: Workspace, mixerId: string): Workspace {
  if (soundTogether(ws) || !mixers(ws).some((d) => d.id === mixerId) || phonesMixer(ws) === mixerId) return ws
  const { mixer: _, ...l } = listenOf(ws)
  return { ...ws, listen: isPhonesRio(ws, l.phones) ? { ...l, mixer: mixerId } : { ...l, phones: mixerId } }
}

/**
 * What one mixer gives the computer's speakers: on the stage, the listened speakers plugged into its
 * jacks (both mixers sound); on PHONES, its PHONES if it is the picked one, else nothing (a stage with
 * no listeners is silent).
 */
export function mixerHearing(ws: Workspace, mixerId: string): { hear: Hear; listeners: Listener[] } {
  const hear = listenOf(ws).hear
  // a Rio's own PHONES: the mixers only feed the Rio output stage (rioOut.ts), the speakers play nothing of theirs
  if (phonesRio(ws)) return { hear: 'stage', listeners: [] }
  // CL5 + X32: only the mixer that plays sounds, so its PHONES is the one heard; a CL5 next to the CL5 that plays is silent
  const typeOf = (id?: string) => ws.devices.find((d) => d.id === id)?.type
  const phones = phonesMixer(ws)
  const besides = soundTogether(ws) || (typeOf(mixerId) === 'cl5' && typeOf(phones) === 'cl5')
  if (hear === 'phones' && besides && phones !== mixerId) return { hear: 'stage', listeners: [] }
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
  if (heard) on = l.on.filter((id) => id !== deviceId)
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

/** AES/EBU IN of an RPio622 after its 64 inputs: 'AESIN12' (1/2) is 65, 'AESIN1516' 79 (@audiovibe/pm7 model/patch.ts). */
export function aesNumber(jack: string): number | null {
  const pair = /^AESIN(\d+)$/.exec(jack)?.[1]
  return pair ? 64 + Number(pair.slice(0, Math.floor(pair.length / 2))) : null
}

/**
 * Where the site's tracks play in (Mert, 9 Aralık 2026: every Rio of the project is the mixer's): each
 * track plugged into a Rio input, directly or through a splitter (A and B both), is a feed "Y<unit>.<input>".
 * A track plugged into the playing mixer's OMNI IN n (`mixerId`) is a feed "OMNI<n>" (OM p16); into the
 * playing X32's IN n / AUX IN n, a feed named by the cable end ('x32-1:IN5').
 * On a PM7's RPio622 the feed is "M<unit>.<input>". A switched-off Rio, a Rio off the network (its UNIT ID taken) and an unplugged track give none.
 */
export function trackFeeds(ws: Workspace, mixerId?: string): Feed[] {
  const outs = sourceOutputs(ws)
  if (!outs.length) return []
  const boxes = networkBoxes(ws, (id) => deviceOn(ws, id))
  const portOf = (end: string): string | null => {
    // the playing mixer's own OMNI IN n (OM p16)
    const omni = /^OMNIIN(\d+)$/.exec(jackPart(end))
    if (omni) return mixerId && devicePart(end) === mixerId ? `OMNI${omni[1]}` : null
    // an input on the back of the playing mixer itself (X32): the port is the cable end
    if (mixerId && devicePart(end) === mixerId) return /^(AUX|AES)?IN\d+$/.test(jackPart(end)) ? end : null
    const box = boxes.get(devicePart(end))
    const n = inputNumber(jackPart(end)) ?? aesNumber(jackPart(end))
    return box !== undefined && n !== null ? `${box}.${n}` : null
  }
  const out: Feed[] = []
  // through any splitters on the way; a jack takes one cable, so a path never comes back to where it was
  const follow = (track: number, from: string) => {
    for (const c of cablesFrom(ws, from)) {
      const direct = portOf(c.to)
      if (direct) out.push({ track, port: direct })
      const dev = ws.devices.find((d) => d.id === devicePart(c.to))
      const n = inputNumber(jackPart(c.to))
      if (!dev || categoryOf(dev) !== 'splitter' || n === null) continue
      follow(track, `${dev.id}:A${n}`)
      follow(track, `${dev.id}:B${n}`)
    }
  }
  for (const [track, from] of outs.entries()) follow(track, from)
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
 * ID u is the mixer's 'Y<u>.OUT<n>' (an RPio622's 'M<u>.OUT<n>'), a mixer's OMNI OUT n its 'OMNIOUTn' (`mixerId`: the mixer that plays).
 */
export function listeners(ws: Workspace, mixerId?: string): Listener[] {
  const boxes = networkBoxes(ws, (id) => deviceOn(ws, id))
  const on = listenOf(ws).on
  const source = (end: string): string | null => {
    const from = cableInto(ws, end)?.from
    if (!from) return null
    const dev = devicePart(from)
    const jack = jackPart(from)
    const box = boxes.get(dev)
    if (/^(AES)?OUT\d+$/.test(jack) && box !== undefined) return `${box}.${jack}`
    if (mixerId && dev === mixerId && /^(OMNIOUT|OUT|AUXOUT|AESOUT)\d+$|^MON[LR]$|^DIGOUT$/.test(jack)) return jack
    return null
  }
  return ws.devices
    .filter((d) => isListener(d) && on.includes(d.id))
    .map((d) => {
      const ins = findDeviceType(d.type)!.jacks.filter((j) => j.direction === 'in')
      return { place: listenerPlace(ws, d.id), sub: d.type === 'sub', inputs: ins.map((j) => source(`${d.id}:${j.id}`)) }
    })
}

/** Saved listening from a file or a database row; anything broken gives the opening listening (undefined). */
export function parseListen(x: unknown, ws: Workspace): Listen | undefined {
  if (!x || typeof x !== 'object') return undefined
  const { hear, on, side, phones, mixer } = x as Record<string, unknown>
  // 'room' (listening from where you stand) was on main for a few hours on 13 Dec 2026: read as the stage
  if ((hear !== 'phones' && hear !== 'stage' && hear !== 'room') || !Array.isArray(on)) return undefined
  const known = (id: unknown): id is string => typeof id === 'string' && ws.devices.some((d) => d.id === id)
  const sides: Record<string, Side> = {}
  if (side && typeof side === 'object') {
    for (const [id, v] of Object.entries(side)) if (known(id) && (v === 'L' || v === 'C' || v === 'R')) sides[id] = v
  }
  return { hear: hear === 'phones' ? 'phones' : 'stage', on: on.filter(known), side: sides, ...(known(phones) && { phones }), ...(known(mixer) && { mixer }) }
}
