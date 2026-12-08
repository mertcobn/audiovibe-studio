// Helpers shared by the VIRTUAL RACK screen and its windows.

import type { ConsoleState } from '../../model/console'
import { sourceButtonText } from '../../model/patch'
import { rackModule, type RackKind } from '../../model/rack'
import { geqName, type GeqRef } from '../../model/geq'
import { useStore } from '../store'
import { knobOf, PREMIUM_KNOBS, type PremiumRef } from '../../model/premium'

/** Name of a rack on its MOUNT button and in CH SELECT (RM p125, p145 screenshots). */
export function rackTitle(kind: RackKind): string {
  return kind === 'geq' ? 'GEQ' : kind === 'fx' ? 'FX' : 'PR'
}

/** Recall Safe flags of a rack kind: two per rack, A and B (RM p125 3). */
export function safeList(c: ConsoleState, kind: RackKind): boolean[] {
  return kind === 'geq' ? c.recallSafe.geq : kind === 'fx' ? c.recallSafe.effect : c.recallSafe.premium
}

export function safeIndex(n: number, ab: number): number {
  return (n - 1) * 2 + ab
}

/** Two-line channel button text in a rack CH SELECT ("CH" / "5", "MTRX" / "3", "ST IN" / "1L"). */
export function channelButtonText(id: string): [string, string] {
  let m: RegExpExecArray | null
  if ((m = /^CH(\d+)$/.exec(id))) return ['CH', m[1]]
  if ((m = /^STIN(\d[LR])$/.exec(id))) return ['ST IN', m[1]]
  return sourceButtonText(id)
}

/** Rack select tabs of GEQ EDIT (RM p129 1): the bank of the unit; a Flex15GEQ splits into xA and xB. */
export function geqTabs(c: ConsoleState, r: GeqRef): { shown: { n: number; u: 0 | 1; label: string; split: boolean }[]; all: GeqRef[] } {
  const first = r.kind === 'geq' && r.n > 8 ? 9 : 1
  const shown: { n: number; u: 0 | 1; label: string; split: boolean }[] = []
  const prefix = r.kind === 'geq' ? 'GEQ' : 'FX'
  for (let n = first; n < first + 8; n++) {
    const m = rackModule(c, r.kind, n)
    if (m === 'Flex15GEQ' || m === '8BandPEQ') {
      shown.push({ n, u: 0, label: `${n}A`, split: true }, { n, u: 1, label: `${n}B`, split: true })
    } else shown.push({ n, u: 0, label: `${prefix} ${n}`, split: false })
  }
  // − / + step through every GEQ unit of this rack kind
  const all: GeqRef[] = []
  const count = r.kind === 'geq' ? c.racks.geq.length : c.racks.fx.length
  for (let n = 1; n <= count; n++) {
    const m = rackModule(c, r.kind, n)
    if (m === '31BandGEQ') all.push({ kind: r.kind, n, u: 0 })
    if (m === 'Flex15GEQ') all.push({ kind: r.kind, n, u: 0 }, { kind: r.kind, n, u: 1 })
  }
  return { shown, all }
}

/**
 * Show a GEQ unit in GEQ EDIT. Switching units defeats the Centralogic fader assignment; showing
 * a unit again brings back the group it had (RM p130 NOTE).
 */
export function openGeqUnit(ref: GeqRef): void {
  const { surface, openPopup, editPopup, console: c } = useStore.getState()
  const name = geqName(c, ref)
  if (surface.popup?.kind === 'GEQ_EDIT') {
    editPopup((x) => {
      if (x.kind !== 'GEQ_EDIT') return
      x.ref = ref
      x.assign = x.memory[name] ?? null
      x.bandOn = null
      x.rackLink = false
      x.lib = null
    })
    return
  }
  openPopup({ kind: 'GEQ_EDIT', ref, assign: null, memory: {}, bandOn: null, rta: false, hold: false, rackLink: false, lib: null })
}


/** PEQ EDIT for an 8BandPEQ unit (RM p132). */
export function openPeqUnit(ref: GeqRef): void {
  const { surface, openPopup, editPopup } = useStore.getState()
  if (surface.popup?.kind === 'PEQ_EDIT') {
    editPopup((x) => {
      if (x.kind !== 'PEQ_EDIT') return
      x.ref = ref
      x.rackLink = false
      x.lib = null
    })
    return
  }
  openPopup({ kind: 'PEQ_EDIT', ref, page: 'peq', rta: false, hold: false, rackLink: false, lib: null, confirm: false })
}

/** A rack select tab or − / + of GEQ EDIT or PEQ EDIT: the window that fits the unit's module. */
export function openEqUnit(ref: GeqRef): void {
  const m = rackModule(useStore.getState().console, ref.kind, ref.n)
  if (m === '8BandPEQ') openPeqUnit(ref)
  else if (m === '31BandGEQ' || m === 'Flex15GEQ') openGeqUnit(ref)
}

/** Every GEQ and PEQ unit of a rack kind, in rack order (− / + of the edit windows). */
export function eqUnits(c: ConsoleState, kind: 'geq' | 'fx'): GeqRef[] {
  const out: GeqRef[] = []
  const count = kind === 'geq' ? c.racks.geq.length : c.racks.fx.length
  for (let n = 1; n <= count; n++) {
    const m = rackModule(c, kind, n)
    if (m === '31BandGEQ') out.push({ kind, n, u: 0 })
    if (m === 'Flex15GEQ' || m === '8BandPEQ') out.push({ kind, n, u: 0 }, { kind, n, u: 1 })
  }
  return out
}

/** Multifunction knob row of a Premium Rack knob group (RM p146 4). */
export const premiumRow = (group: number) => `pr:${group}`

/**
 * PREMIUM RACK window of a processor unit (RM p146). The first knob group is assigned to the
 * multifunction knobs when the window opens, its first knob selected. TODO(verify)
 */
export function openPremiumUnit(ref: PremiumRef): void {
  const { surface, openPopup, editPopup, editSurface, console: c } = useStore.getState()
  const m = c.racks.premium[ref.n - 1].module
  if (m === 'BLANK') return
  if (surface.popup?.kind === 'PREMIUM_EDIT') editPopup((x) => x.kind === 'PREMIUM_EDIT' && ((x.ref = ref), (x.lib = null), (x.confirm = false)))
  else openPopup({ kind: 'PREMIUM_EDIT', ref, lib: null, confirm: false })
  const first = PREMIUM_KNOBS[m][0].findIndex((k) => k !== null)
  const k = knobOf(m, PREMIUM_KNOBS[m][0][first]!)!
  editSurface((s) => void ((s.overviewFocus = premiumRow(0)), (s.focusKnob = `${premiumRow(0)}@${k.knob}`)))
}
