// NAME DISPLAY = ENCODER INFO (RM p199): what the GAIN/PAN/ASSIGN knob of a strip turns, and its value.

import { stripChannels, type StripTarget } from '../../model/banks'
import { destOfSlot, sendDestId } from '../../model/buses'
import type { ConsoleState } from '../../model/console'
import { headAmpOf } from '../../model/headamp'
import type { KnobFunction } from '../../model/surface'
import { activeUser } from '../../model/userSetup'
import { sendValue } from '../labels'
import { formatFreq } from '../params'
import { gainParam } from '../userKnobs'

export interface KnobInfo { label: string; value: string }

export const panText = (pan: number) => (pan === 0 ? 'C' : pan < 0 ? `L${-pan}` : `R${pan}`)
const signed = (db: number) => (db > 0 ? `+${db}` : String(db))

/** `sofDest`: the bus SELECTED SEND turns. */
export function knobInfo(c: ConsoleState, target: StripTarget, fn: KnobFunction, sofDest = 0): KnobInfo | undefined {
  const id = stripChannels(target)[0]
  const ch = id && c.channels[id]
  if (!ch) return undefined
  if (fn === 'pan') return { label: '⊙PAN', value: panText(ch.pan) }
  if (fn === 'gain') {
    if (gainParam() === 'dgain') return { label: '⊙D.G', value: signed(ch.digitalGain) }
    const ha = headAmpOf(c, id)
    return { label: '⊙GAIN', value: ha ? signed(ha.gain) : '' }
  }
  const name = activeUser(c.users).encoder
  const send = /^(MIX|MATRIX)(\d+) SEND$/.exec(name)
  const dest = name === 'SELECTED SEND' ? sofDest : send ? Number(send[2]) - 1 + (send[1] === 'MIX' ? 0 : 24) : null
  if (dest !== null) {
    const slot = ch.sends.findIndex((_, i) => destOfSlot(id, i) === dest)
    return { label: `⊙${c.channels[sendDestId(dest)].name}`, value: slot < 0 ? '' : sendValue(ch.sends[slot].level) }
  }
  switch (name) {
    case 'HPF FREQUENCY': return { label: '⊙HPF', value: formatFreq(ch.hpf.freq) }
    case 'DIGITAL GAIN': return { label: '⊙D.G', value: signed(ch.digitalGain) }
    case 'DYNAMICS1 THRESHOLD': return { label: '⊙DYN1', value: '' }
    case 'DYNAMICS2 THRESHOLD': return { label: '⊙DYN2', value: '' }
    case 'INPUT DELAY': return { label: '⊙DLY', value: '' }
    case 'EQ ATT': return { label: '⊙ATT', value: '' }
    case 'DIRECT OUT LEVEL': return { label: '⊙D.OUT', value: sendValue(ch.directOutLevel) }
    default: return { label: '⊙', value: '' }
  }
}
