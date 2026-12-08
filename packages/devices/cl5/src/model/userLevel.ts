// USER LEVEL restrictions (RM p193-195): which edits the logged-in Guest or User may make.
// An edit is checked by comparing the console before and after it; a restricted change is
// refused and "This operation is not allowed." appears at the bottom of the screen (RM p195 NOTE).

import type { ChannelState, ConsoleState } from './console'
import { isInput, MIX_COUNT, MIX_IDS, MATRIX_IDS } from './ids'
import { safeUnitOf } from './recallSafe'
import type { UserLevel } from './userSetup'

export const NOT_ALLOWED = 'This operation is not allowed.' // RM p195 NOTE

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

/** Send destination index → bus unit (MIX1-24, then MTRX1-8). */
const destUnit = (i: number) => (i < MIX_COUNT ? MIX_IDS[i] : MATRIX_IDS[i - MIX_COUNT])

type ChPerm = keyof UserLevel['ch'][string]

/** Channel fields restricted by something other than PROCESSING (RM p194 1-2). */
const FADER_ON: (keyof ChannelState)[] = ['on', 'fader']
const NAME: (keyof ChannelState)[] = ['name', 'color', 'icon']
const FREE: (keyof ChannelState)[] = ['cue', 'tempUnmute']

function chAllowed(l: UserLevel, unit: string, k: ChPerm): boolean {
  return l.ch[unit]?.[k] ?? true
}

function channelOk(l: UserLevel, id: string, a: ChannelState, b: ChannelState): boolean {
  if (a === b) return true
  const unit = safeUnitOf(id)
  const input = isInput(id)
  for (const k of Object.keys(b) as (keyof ChannelState)[]) {
    if (same(a[k], b[k]) || FREE.includes(k)) continue
    if (FADER_ON.includes(k)) {
      if (!chAllowed(l, unit, 'faderOn')) return false
    } else if (NAME.includes(k)) {
      if (!l.scene[input ? 'INPUT NAME' : 'OUTPUT NAME']) return false
    } else if (k === 'dca') {
      // DCA GROUP ASSIGN of each DCA whose assignment changed
      for (let i = 0; i < b.dca.length; i++) if (a.dca[i] !== b.dca[i] && !chAllowed(l, `DCA${i + 1}`, 'dcaAssign')) return false
    } else if (k === 'mute' || k === 'muteSafe') {
      if (!l.scene['MUTE GROUP ASSIGN']) return false
    } else if (k === 'sends') {
      for (let i = 0; i < b.sends.length; i++) {
        const x = a.sends[i]
        const y = b.sends[i]
        if (same(x, y)) continue
        // the send level and on/off belong to FADER/ON (RM p194 1); every send parameter into a bus to its WITH SEND
        if ((x.level !== y.level || x.on !== y.on) && !chAllowed(l, unit, 'faderOn')) return false
        if ((x.pre !== y.pre || x.pan !== y.pan) && !chAllowed(l, unit, 'processing')) return false
        if (!chAllowed(l, destUnit(i), 'withSend')) return false
      }
    } else if (!chAllowed(l, unit, 'processing')) return false
  }
  return true
}

/** Input channels fed by a port ("DANTE5", "OMNI2"). */
function channelsOnPort(c: ConsoleState, port: string): string[] {
  return Object.entries(c.patch.input)
    .filter(([, p]) => p === port)
    .map(([id]) => id)
}

/** HA: a head amp change needs the HA permission of every channel it is patched to (RM p194 1). */
function haOk(l: UserLevel, a: ConsoleState, b: ConsoleState): boolean {
  const ports: string[] = []
  for (const dev of Object.keys(b.dante.ha)) {
    const x = a.dante.ha[+dev] ?? []
    b.dante.ha[+dev].forEach((ha, i) => {
      if (same(x[i], ha)) return
      b.dante.inputPatch.forEach((src, n) => src && src.device === +dev && src.ch === i + 1 && ports.push(`DANTE${n + 1}`))
    })
  }
  b.omniHa.forEach((ha, i) => !same(a.omniHa[i], ha) && ports.push(`OMNI${i + 1}`))
  return ports.every((port) => channelsOnPort(b, port).every((id) => chAllowed(l, safeUnitOf(id), 'ha')))
}

/** Is the change from `a` to `b` permitted for the user level `l`? */
export function editAllowed(l: UserLevel | null, a: ConsoleState, b: ConsoleState): boolean {
  if (!l || a === b) return true
  if (a.channels !== b.channels) for (const id of Object.keys(b.channels)) if (!channelOk(l, id, a.channels[id], b.channels[id])) return false
  if (a.dcas !== b.dcas)
    for (let i = 0; i < b.dcas.length; i++) {
      const x = a.dcas[i]
      const y = b.dcas[i]
      if (same({ ...x, cue: false }, { ...y, cue: false })) continue
      if (!chAllowed(l, `DCA${i + 1}`, 'dcaMaster')) return false
    }
  if (!same(a.muteGroups, b.muteGroups) && !l.scene['MUTE GROUP MASTER']) return false
  if (!same(a.patch.input, b.patch.input) && !l.scene['INPUT PATCH']) return false
  if (!same(a.patch.output, b.patch.output) && !l.scene['OUTPUT PATCH']) return false
  if (!same(a.patch.outPort, b.patch.outPort) && !l.system['OUTPUT PORT']) return false
  if (!same(a.buses, b.buses) && !l.scene['BUS SETUP']) return false
  // DANTE SETUP covers the Dante input and output patch and device mounting (RM p195 NOTE)
  if ((!same(a.dante.inputPatch, b.dante.inputPatch) || !same(a.dante.outputPatch, b.dante.outputPatch) || !same(a.dante.devices, b.dante.devices)) && !l.system.DANTE) return false
  if ((a.dante.ha !== b.dante.ha || a.omniHa !== b.omniHa) && !haOk(l, a, b)) return false
  if (a.racks !== b.racks) {
    const racks: ['geq' | 'fx' | 'premium', 'geq' | 'effect' | 'premium'][] = [
      ['geq', 'geq'],
      ['fx', 'effect'],
      ['premium', 'premium'],
    ]
    for (const [k, perm] of racks) for (let i = 0; i < b.racks[k].length; i++) if (!same(a.racks[k][i], b.racks[k][i]) && !(l.racks[perm][i] ?? true)) return false
    // the automixer sits in GEQ rack 1. TODO(verify): which permission covers it
    if (!same(a.racks.automix, b.racks.automix) && !l.racks.geq[0]) return false
  }
  if (!same(a.monitor.oscillator, b.monitor.oscillator) && !l.monitor.oscillator) return false
  if (!same(a.monitor.talkback, b.monitor.talkback) && !l.monitor.talkback) return false
  return true
}

/** Does the user level permit everything (SETUP screen note)? */
export function allPermitted(l: UserLevel | null): boolean {
  if (!l) return true
  const flat = (o: unknown): boolean[] => (typeof o === 'boolean' ? [o] : Object.values(o as object).flatMap(flat))
  return flat(l).every(Boolean)
}
