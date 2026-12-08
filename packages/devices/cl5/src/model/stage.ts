// The virtual stage (plan §3.4-3.5, build step 5): the speakers, the cables the user plugs from
// each speaker input into an output jack, the listen switch next to each speaker and the switch
// that picks what the computer's speakers play. None of this is part of the CL5: scene recall
// does not touch it, SAVE/LOAD keeps it (Mert, 5 Oct 2026).
//
//   jacks       Rio3224-D OUTPUT 1-16 (analog, RM p155-156 OUTPUT PATCH) and CL5 OMNI OUT 1-8
//               (OUTPUT PORT, OM p16); the Rio's AES/EBU outputs 17-24 take no speaker cable.
//   speakers    PA L/R and SUB L/R (front of house, ground stacked at the stage corners), SIDE FILL
//               L/R and WEDGE 1-4 on stage (mono), IEM 1-2 (stereo: L and R inputs), and at FOH the
//               TONMEISTER IEM: the engineer's own in-ears, fed whatever mix they want to hear (Mert,
//               decision 46). A sub plays only the lows, like a powered subwoofer's own crossover
//               (audio/engine.ts).
//   computer    PHONES (the console's headphone out × the front-panel PHONES LEVEL knob, OM p16)
//               or STAGE (the sum of the speakers whose listen switch is on). The two never mix.
//
// A speaker is silent when any link is missing: the console sends nothing, the port or the Rio
// OUTPUT PATCH is empty, or no cable is plugged (CLAUDE.md signal chain 3).

import type { ConsoleState } from './console'
import { OMNI_COUNT } from './patch'
import { deviceOutputFeeds, portFeeds } from './outputPorts'
import type { MonitorFeeds } from './monitorPath'
import type { BusFeeds } from './signalPath'
import { zeroRow } from './consoleSources'

type Row = number[]

/** Analog output jacks of the Rio3224-D (OUTPUT 1-16); 17-24 are AES/EBU (handoff §4). */
export const RIO_ANALOG_OUTS = 16

export const rioJack = (n: number) => `RIO${n}`
export const omniJack = (n: number) => `OMNIOUT${n}`
export const RIO_JACKS = Array.from({ length: RIO_ANALOG_OUTS }, (_, i) => rioJack(i + 1))
export const OMNI_JACKS = Array.from({ length: OMNI_COUNT }, (_, i) => omniJack(i + 1))
export const STAGE_JACKS = [...RIO_JACKS, ...OMNI_JACKS]

export type SpeakerId = 'PAL' | 'PAR' | 'SUBL' | 'SUBR' | 'SFL' | 'SFR' | 'W1' | 'W2' | 'W3' | 'W4' | 'IEM1' | 'IEM2' | 'TM'

/** Where a speaker sits in the computer's stereo image (CLAUDE.md signal chain 5). */
type Place = 'L' | 'R' | 'C' | 'ST'

export interface Speaker {
  id: SpeakerId
  name: string
  /** Speaker input ids; a stereo IEM has L and R. */
  inputs: string[]
  place: Place
  /** A subwoofer: lows only. */
  sub?: boolean
}

export const SPEAKERS: Speaker[] = [
  { id: 'PAL', name: 'PA L', inputs: ['PAL'], place: 'L' },
  { id: 'PAR', name: 'PA R', inputs: ['PAR'], place: 'R' },
  { id: 'SUBL', name: 'SUB L', inputs: ['SUBL'], place: 'L', sub: true },
  { id: 'SUBR', name: 'SUB R', inputs: ['SUBR'], place: 'R', sub: true },
  { id: 'SFL', name: 'SIDE FILL L', inputs: ['SFL'], place: 'L' },
  { id: 'SFR', name: 'SIDE FILL R', inputs: ['SFR'], place: 'R' },
  ...[1, 2, 3, 4].map(
    (n): Speaker => ({
      id: `W${n}` as SpeakerId,
      name: `WEDGE ${n}`,
      inputs: [`W${n}`],
      place: 'C',
    }),
  ),
  ...[1, 2].map(
    (n): Speaker => ({
      id: `IEM${n}` as SpeakerId,
      name: `IEM ${n}`,
      inputs: [`IEM${n}L`, `IEM${n}R`],
      place: 'ST',
    }),
  ),
  { id: 'TM', name: 'TONMEISTER IEM', inputs: ['TML', 'TMR'], place: 'ST' },
]

export const SPEAKER_INPUTS = SPEAKERS.flatMap((s) => s.inputs)

export type Hear = 'PHONES' | 'STAGE'

export interface StageState {
  /** Speaker input → the jack its cable is plugged into, or null. */
  cables: Record<string, string | null>
  /** Listen switch next to each speaker. */
  listen: Record<SpeakerId, boolean>
  /** What the computer's speakers play (Mert, decision 34). */
  hear: Hear
  /** PHONES LEVEL knob on the console's front panel (OM p16), 0-10. */
  phonesLevel: number
  /** TALKBACK LEVEL knob on the console's front panel (OM p16), 0-10: the gain of the TALKBACK jack. */
  talkbackLevel: number
}

/** Highest PHONES LEVEL knob position. */
export const PHONES_LEVEL_MAX = 10
/** Highest TALKBACK LEVEL knob position. */
export const TALKBACK_LEVEL_MAX = 10
/** TALKBACK LEVEL knob position at 0 dB, where the site opens. */
export const TALKBACK_LEVEL_UNITY = 6

/**
 * The stage as the site opens: nothing plugged, PHONES on the computer's speakers, the listen
 * switches of the PA and the subs on. PHONES LEVEL fully up, the level the site played before the knob existed.
 * Site defaults, not console data.
 */
export function createStage(): StageState {
  return {
    cables: Object.fromEntries(SPEAKER_INPUTS.map((i) => [i, null])),
    listen: {
      PAL: true,
      PAR: true,
      SUBL: true,
      SUBR: true,
      SFL: false,
      SFR: false,
      W1: false,
      W2: false,
      W3: false,
      W4: false,
      IEM1: false,
      IEM2: false,
      TM: false,
    },
    hear: 'PHONES',
    phonesLevel: PHONES_LEVEL_MAX,
    talkbackLevel: TALKBACK_LEVEL_UNITY,
  }
}

/**
 * Plug a speaker input into a jack. A jack takes one cable: a cable already in it is pulled out
 * first. A speaker input already plugged elsewhere moves.
 */
export function plug(s: StageState, input: string, jack: string): void {
  if (!(input in s.cables) || !STAGE_JACKS.includes(jack)) return
  for (const k of Object.keys(s.cables)) if (s.cables[k] === jack) s.cables[k] = null
  s.cables[input] = jack
}

/** Pull the cable out of a jack. */
export function unplug(s: StageState, jack: string): void {
  for (const k of Object.keys(s.cables)) if (s.cables[k] === jack) s.cables[k] = null
}

/** The speaker input whose cable is in a jack, if any. */
export function inputAt(s: StageState, jack: string): string | undefined {
  return Object.keys(s.cables).find((k) => s.cables[k] === jack)
}

/**
 * TALKBACK LEVEL knob gain on the computer's microphone (decision 45): 5 dB per step, 0 dB at 6,
 * +20 dB fully up, −∞ at 0. The real knob is a mic preamp; the manual gives no range. TODO(verify)
 */
export function talkbackLevelGain(pos: number): number {
  if (pos <= 0) return 0
  return Math.pow(10, (5 * (Math.min(pos, TALKBACK_LEVEL_MAX) - TALKBACK_LEVEL_UNITY)) / 20)
}

/**
 * PHONES LEVEL knob gain: an audio taper, 40·log10(position / 10) dB (−∞ at 0, 0 dB fully up).
 * The knob is analog and the manual gives no law. TODO(verify)
 */
export function phonesLevelGain(pos: number): number {
  if (pos <= 0) return 0
  return Math.pow(10, (40 * Math.log10(Math.min(pos, PHONES_LEVEL_MAX) / PHONES_LEVEL_MAX)) / 20)
}

/** Stage jacks from the Rio's jack rows (index 0 = OUTPUT 1) and the OMNI OUT port rows. */
export function stageJacks(rioRows: Row[], omni: Record<string, Row>, inputs: number): Record<string, Row> {
  const out: Record<string, Row> = {}
  RIO_JACKS.forEach((j, i) => (out[j] = rioRows[i] ?? zeroRow(inputs)))
  for (const j of OMNI_JACKS) out[j] = omni[j] ?? zeroRow(inputs)
  return out
}

/**
 * The signal at every stage jack, as linear gains from each input of the source I/O device:
 * Rio jacks through the Rio's OUTPUT PATCH, OMNI OUT jacks straight from their output port.
 */
export function jackFeeds(c: ConsoleState, rio: number, inputs: number, bus?: BusFeeds): Record<string, Row> {
  return stageJacks(deviceOutputFeeds(c, rio, rio, inputs, bus), portFeeds(c, rio, inputs, OMNI_JACKS, bus), inputs)
}

/** Equal-power centre for a mono wedge in the computer's stereo image (−3 dB a side). */
const CENTRE = Math.SQRT1_2

/** What the computer plays: full-range L/R, and the subs' L/R that go through a low-pass. */
export interface ComputerOut {
  main: [Row, Row]
  sub: [Row, Row]
}

/** The STAGE mix on the computer's speakers: every speaker whose listen switch is on. */
export function stageMix(s: StageState, jacks: Record<string, Row>, inputs: number): ComputerOut {
  const zero = () => zeroRow(inputs)
  const out: ComputerOut = { main: [zero(), zero()], sub: [zero(), zero()] }
  const add = (to: Row, input: string, k: number) => {
    const jack = s.cables[input]
    const row = jack ? jacks[jack] : undefined
    if (row) row.forEach((g, i) => (to[i] += g * k))
  }
  for (const sp of SPEAKERS) {
    if (!s.listen[sp.id]) continue
    const [L, R] = sp.sub ? out.sub : out.main
    const [a, b] = sp.inputs
    if (sp.place === 'L') add(L, a, 1)
    else if (sp.place === 'R') add(R, a, 1)
    else if (sp.place === 'C') {
      add(L, a, CENTRE)
      add(R, a, CENTRE)
    } else {
      add(L, a, 1)
      add(R, b, 1)
    }
  }
  return out
}

/** What the computer's speakers play: PHONES × PHONES LEVEL, or the STAGE mix. */
export function computerOut(s: StageState, mon: MonitorFeeds, jacks: Record<string, Row>, inputs: number): ComputerOut {
  if (s.hear === 'STAGE') return stageMix(s, jacks, inputs)
  const k = phonesLevelGain(s.phonesLevel)
  const zero = () => zeroRow(inputs)
  return { main: [mon.phones[0].map((g) => g * k), mon.phones[1].map((g) => g * k)], sub: [zero(), zero()] }
}
