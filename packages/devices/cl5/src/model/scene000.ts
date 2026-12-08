// Scene 000 "Initial Data": the factory state the console opens in.
//
// Values with a manual reference were read from the manual. Everything marked
// TODO(verify) is an estimate: the manuals do not list it. Keep all of those
// estimates in this file so they can be checked against a real CL5 in one place.

import type { ChannelColor, EqBand } from './console'
import { channelKind, isInput, MIX_COUNT } from './ids'
import { dbToStep } from './fader'

export const SCENE_000 = {
  title: 'Initial Data', // OM p20 (SCENE field shows "000 Initial Data", read-only "R")

  channelName(id: string): string {
    // Four characters: prefix + number right-aligned in two places ("ch 1", "ch49", "MX10").
    const n = id.replace(/\D/g, '').padStart(2, ' ')
    switch (channelKind(id)) {
      case 'mono':
        return `ch${n}` // RM p13 "ch 1", RM p32 "ch49"
      case 'stin':
        return `Rt${id.slice(4)}` // RM p32: ST IN 1L is "Rt1L"
      case 'mix':
        return `MX${n}` // RM p18 "MX 1", OM p20 "MX10"
      case 'matrix':
        return `MT${n}` // RM p53 send labels; TODO(verify) that this is the channel name
      case 'stereo':
        return id === 'STL' ? 'ST L' : 'ST R' // TODO(verify)
      case 'monobus':
        return 'MONO' // TODO(verify)
    }
  },

  channelColor(id: string): ChannelColor {
    // Inputs blue (RM p28), MIX orange (RM p18). TODO(verify): colors of ST IN, MATRIX, STEREO, MONO.
    switch (channelKind(id)) {
      case 'mono':
        return 'blue'
      case 'stin':
        return 'blue'
      case 'mix':
        return 'orange'
      case 'matrix':
        return 'green'
      default:
        return 'yellow'
    }
  },

  channelIcon(id: string): string {
    // Inputs "Dynamic" (RM p28), MIX "Blank" (RM p18). TODO(verify): icons of the other output channels.
    if (channelKind(id) === 'mono') return 'Dynamic'
    if (channelKind(id) === 'stin') return 'Processor' // rack icon on RM p32; TODO(verify) which icon
    return 'Blank'
  },

  dcaName(n: number): string {
    return `DCA${String(n).padStart(2, ' ')}` // "DCA 1" … "DCA10" on the RM p66 group buttons
  },

  muteGroupName(n: number): string {
    return `MUTE${n}` // RM p71 group buttons
  },

  channelOn: true, // ON buttons lit on OM p20 / RM p13
  faderStep: dbToStep(-Infinity), // fader at -∞ on OM p20 / RM p53
  // ST lit on OM p20 for inputs; MIX ST/MONO unlit on the RM p51 TO STEREO/MONO screenshots (8ch and OUTPUT)
  toStereo: (id: string) => isInput(id),
  toMono: false, // MONO unlit on OM p20
  lcrOn: false, // LCR button unlit after switching to LCR on the RM p34 screenshot. TODO(verify)
  csr: 50, // CSR 50 % after switching to LCR on the RM p34 screenshot. TODO(verify)
  stereoPanMode: 'balance' as 'pan' | 'balance', // TODO(verify): factory TO ST mode of ST IN channels
  sendOn: true, // send ON lit on OM p20
  sendLevel: dbToStep(-Infinity), // sends at -∞ on OM p20
  /** Send `slot` of channel `id`: MIX sends PRE (OM p20, RM p38), MATRIX sends POST (RM p38 MATRIX SEND screenshot). TODO(verify) */
  sendPre(id: string, slot: number): boolean {
    return isInput(id) ? slot < MIX_COUNT : false
  },
  hpfFreq: 80, // OM p20 (HPF knob 80.0, HPF off)

  // OM p20: HIGH H.SHELF 10.0k, HIGH MID Q0.70 4.00k, LOW MID Q0.70 1.00k, LOW L.SHELF 125.
  inputEq: [
    { type: 'hshelf', q: 0.7, freq: 10000, gain: 0 },
    { type: 'peak', q: 0.7, freq: 4000, gain: 0 },
    { type: 'peak', q: 0.7, freq: 1000, gain: 0 },
    { type: 'lshelf', q: 0.7, freq: 125, gain: 0 },
  ] satisfies EqBand[],
  // RM p53 (STEREO channel): all bands Q0.70 at 10.0k / 4.00k / 1.00k / 125.
  outputEq: [
    { type: 'peak', q: 0.7, freq: 10000, gain: 0 },
    { type: 'peak', q: 0.7, freq: 4000, gain: 0 },
    { type: 'peak', q: 0.7, freq: 1000, gain: 0 },
    { type: 'peak', q: 0.7, freq: 125, gain: 0 },
  ] satisfies EqBand[],

  // RM p21-24 screenshots of an untouched channel: insert controls at PRE EQ, direct out at PRE HPF,
  // DIRECT OUT LEVEL 0.00. TODO(verify)
  insertPoint: 'PRE EQ' as 'PRE EQ' | 'PRE FADER' | 'POST ON',
  directOutPoint: 'PRE HPF' as 'PRE HPF' | 'PRE EQ' | 'PRE FADER' | 'POST ON',
  directOutLevel: dbToStep(0),

  // Bank Select keys lit at power-on. TODO(verify): not stated in the manuals.
  blockABank: '1-16',
  centralogicBank: { mode: 'input' as const, key: 2 }, // CH 17-24
  blockCBank: 'DCA 1-8',

  // Channels on the Centralogic STEREO bank. TODO(verify).
  centralogicStereoBank: ['ST', 'MONO'],
} as const
