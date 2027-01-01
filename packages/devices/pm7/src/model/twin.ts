// TWINLANe in SYSTEM CONFIG (OM p.111-112): an empty M1-M8 button opens I/O SELECT, where an I/O rack can be set
// before it is connected (on the CSD-R7 only M1-M8). The site's racks come from the panel; a rack set here offline
// is drawn in its place and makes no sound until one with that UNIT ID is on the network.

import type { Draft } from 'immer'
import type { Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>

/** What I/O SELECT offers (OM p.124, online manual p.283). */
export const RACK_TYPES = ['BLANK', 'RPio622', 'RPio222'] as const

/** M1-M8 set offline with no rack of the network there. */
export const offlineRacks = (s: Pm7State): number[] => s.offRacks.filter((u) => !s.racks.some((r) => r.unit === u))

/** The model set offline at M`u`; BLANK where none is. */
export const rackModel = (s: Pm7State | Draft<Pm7State>, u: number): (typeof RACK_TYPES)[number] => (!s.offRacks.includes(u) ? 'BLANK' : s.off222.includes(u) ? 'RPio222' : 'RPio622')

// ---- the cards set offline (OM p.125-127)

/** What the three CARD SELECT windows offer, as the manual's pictures show them (p.126-127). */
export const RY_SELECT = ['RY16-ML-SILK', 'RY16-DA', 'RY16-AE'] as const
export const MY_SELECT = [
  ['MY4-AD', 'MY8-AD24', 'MY8-AD96', 'MY4-DA', 'MY8-DA96', 'MY8-ADDA96'],
  ['MY8-AE', 'MY8-AEB', 'MY8-AE96', 'MY8-AE96S', 'MY16-AE'],
  ['MY16-AT', 'MY8-TD', 'MY16-TD', 'MY16-CII', 'MY16-ES64'],
  ['MY16-MD64', 'MY16-EX', 'MY8-SDI-D', 'MY8-SDI-ED', 'MY8-LAKE'],
] as const
export const HY_SELECT = ['HY144-D'] as const
export const BLANK = 'BLANK'
/** A slot set offline: 'V2:RY3' of the rack at M2 (apart from the cards of a real rack there, 'M2:RY3'), 'CS1:MY1' of the console. */
const SLOT = /^(?:V[1-8]:(?:RY[1-6]|MY[12]|HY2)|CS1:MY[12])$/
const offers = (slot: string): readonly string[] => (slot.includes(':RY') ? RY_SELECT : slot.includes(':MY') ? MY_SELECT.flat() : HY_SELECT)
/** The RPio222 has two RY slots, the RPio622 six (OM p.11-12). */
export const rySlots = (s: S, u: number) => (rackModel(s, u) === 'RPio222' ? 2 : 6)
export const offCard = (s: S, slot: string): string => s.offCards[slot] ?? BLANK
/** The input channels a card brings to TWINLANe; an output card none (OM p.113). */
export const cardIns = (name: string): number => (name === 'RY16-DA' || /-DA\d*$/.test(name) ? 0 : Number(/^[RM]Y(\d+)/.exec(name)?.[1] ?? 0))
/** Channels on TWINLANe of the rack set offline at M`u`: a card's are off until its button puts them on. */
export const offUses = (s: S, u: number) => Object.entries(s.offCards).reduce((n, [slot, name]) => n + (slot.startsWith(`V${u}:`) && s.io.twin[slot] === true ? cardIns(name) : 0), 0)
/** The saved cards that can stand where they are. */
export const repairCards = (raw: unknown, s: S): Record<string, string> => Object.fromEntries(Object.entries(raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {})
  .filter((x): x is [string, string] => SLOT.test(x[0]) && offers(x[0]).includes(x[1] as string) && stands(s, x[0])))
function stands(s: S, slot: string): boolean {
  if (slot.startsWith('CS1')) return true
  const u = Number(slot[1])
  return s.offRacks.includes(u) && (!slot.includes(':RY') || Number(slot.slice(-1)) <= rySlots(s, u))
}
function setCard(d: Draft<Pm7State>, slot: string, name: string): void {
  if (name === BLANK) delete d.offCards[slot]
  else d.offCards[slot] = name
  if (!cardIns(name)) delete d.io.twin[slot]
  d.ui.ioDraft = d.ui.ioDraft.split(',').filter((x) => x && x !== slot).join(',')
}

export function pressTwin(d: Draft<Pm7State>, verb: string, a: string): boolean {
  switch (verb) {
    // CARD SELECT: 'cs-sel|<slot>|<chosen>|<page>'
    case 'cs-sel': if (SLOT.test(a) && stands(d, a)) d.ui.sub = `cs-sel|${a}|${offCard(d, a)}|0`; return true
    case 'cs-pick': case 'cs-page': {
      const [v, slot, name, page] = d.ui.sub.split('|')
      if (v === 'cs-sel') d.ui.sub = ['cs-sel', slot, verb === 'cs-pick' ? a : name, verb === 'cs-page' ? a : page].join('|')
      return true
    }
    case 'cs-ok': {
      const [v, slot, name] = d.ui.sub.split('|')
      if (v !== 'cs-sel') return true
      if (name === BLANK || offers(slot).includes(name)) setCard(d, slot, name)
      d.ui.sub = ''
      return true
    }
    case 'tw-sel': {
      const u = Number(a)
      if (!(u >= 1 && u <= 8)) return true
      d.ui.sub = `tw-sel|${u}`
      d.ui.dt.pick = RACK_TYPES.indexOf(rackModel(d, u))
      return true
    }
    case 'tw-pick':
      d.ui.dt.pick = Math.max(0, Math.min(RACK_TYPES.length - 1, Number(a) || 0))
      return true
    case 'tw-ok': {
      const [v, b] = d.ui.sub.split('|')
      const u = Number(b)
      if (v !== 'tw-sel' || !(u >= 1 && u <= 8)) return true
      d.offRacks = d.offRacks.filter((x) => x !== u)
      d.off222 = d.off222.filter((x) => x !== u)
      if (RACK_TYPES[d.ui.dt.pick] === 'RPio222') d.off222 = [...d.off222, u].sort((x, y) => x - y)
      if (d.ui.dt.pick > 0) d.offRacks = [...d.offRacks, u].sort((x, y) => x - y)
      for (const slot of Object.keys(d.offCards)) if (!stands(d, slot)) setCard(d, slot, BLANK)
      d.ui.sub = ''
      // its settings window goes with it
      if (d.ui.dt.pick === 0 && d.ui.popup === `setup/io/M${u}`) { d.ui.popup = 'setup/config'; d.ui.ioDraft = '' }
      return true
    }
  }
  return false
}
