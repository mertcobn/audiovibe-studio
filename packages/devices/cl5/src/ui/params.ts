// Parameter editing shared by panel knobs and on-screen knobs.

import { DIGITAL_GAIN_MAX, DIGITAL_GAIN_MIN } from '../model/headamp'
import { surroundOf } from '../model/buses'
import { createSurroundPan, SURROUND_SEND_KNOBS, turnSurround } from '../model/surroundPan'
import { createInitialConsole, type ChannelState, type ConsoleState } from '../model/console'
import { isInput as isInputId } from '../model/ids'
import { clamp, dbToStep, FADER_TOP_STEP, PAN_LIMIT } from '../model/fader'
import { useStore } from './store'
import { destOfSlot, editLinkedSends, isFixedDest, isPanLinked, sendSlot } from '../model/buses'
import { CSR_MAX } from '../model/stereo'
import { HA_DEFAULT_GAIN, HA_GAIN_MAX, HA_GAIN_MIN, headAmpOf } from '../model/headamp'
import { ATT_MAX, ATT_MIN, dbStep, EQ_FREQ_MAX, EQ_FREQ_MIN, EQ_FREQ_STEPS, EQ_Q_MAX, EQ_Q_MIN, HPF_FREQ_STEPS, logStep, tableStep, turnBandGain, turnBandQ } from '../model/eq'
import { turnDynParam, type DynParam } from '../model/dynamics'

export { HA_GAIN_MAX, HA_GAIN_MIN } from '../model/headamp'

/** Detent size for send level knobs, in fader steps. */
const SEND_STEP = 8

export type ParamKey =
  | 'gain'
  | 'dgain'
  | 'pan'
  | 'dyn1'
  | 'dyn2'
  | 'hpf'
  | 'att'
  | `dyn${1 | 2}:${DynParam}`
  | `keyf:${1 | 2}:${'q' | 'freq'}`
  | `eq:${number}:${'q' | 'freq' | 'gain'}`
  | `send:${number}`
  | `sendpan:${number}`
  | 'csr'
  | 'dolevel'

// Ranges from RM p299.
export { DIGITAL_GAIN_MAX, DIGITAL_GAIN_MIN }

/** True if the channel's input port has a head amp (RM p29). */
export function hasHeadAmp(id: string): boolean {
  return headAmpOf(useStore.getState().console, id) !== undefined
}

export function turnParam(ch: ChannelState, id: string, key: ParamKey, detents: number, fine: boolean): void {
  if (key === 'gain') return // head amps live on ports: see turnChannels
  if (key === 'dgain') {
    // TODO(verify): digital gain step size
    ch.digitalGain = clamp(Math.round((ch.digitalGain + detents * (fine ? 0.1 : 0.5)) * 10) / 10, DIGITAL_GAIN_MIN, DIGITAL_GAIN_MAX)
    return
  }
  if (key === 'pan') {
    ch.pan = clamp(ch.pan + detents, -PAN_LIMIT, PAN_LIMIT)
    return
  }
  if (key === 'dolevel') {
    ch.directOutLevel = clamp(ch.directOutLevel + detents * (fine ? 1 : SEND_STEP), 0, FADER_TOP_STEP) // TODO(verify): range and step
    return
  }
  if (key === 'csr') {
    ch.csr = clamp(ch.csr + detents, 0, CSR_MAX) // TODO(verify): CSR step size
    return
  }
  if (key === 'dyn1' || key === 'dyn2') {
    // THRESHOLD; the gate reaches -72 dB, other types -54 dB (RM p299)
    turnDynParam(ch.dynamics[key === 'dyn1' ? 0 : 1], 'threshold', detents, fine, isInputId(id), key === 'dyn1' ? 0 : 1)
    return
  }
  const dynp = /^dyn([12]):(\w+)$/.exec(key)
  if (dynp) {
    const d = dynp[1] === '1' ? 0 : 1
    turnDynParam(ch.dynamics[d], dynp[2] as DynParam, detents, fine, isInputId(id), d)
    return
  }
  const kf = /^keyf:([12]):(q|freq)$/.exec(key)
  if (kf) {
    const f = ch.dynamics[kf[1] === '1' ? 0 : 1].keyFilter
    if (kf[2] === 'q') f.q = logStep(f.q, detents, fine, EQ_Q_MIN, EQ_Q_MAX)
    else f.freq = logStep(f.freq, detents, fine, EQ_FREQ_MIN, EQ_FREQ_MAX)
    return
  }
  if (key === 'hpf') {
    ch.hpf.freq = tableStep(ch.hpf.freq, detents, HPF_FREQ_STEPS)
    return
  }
  if (key === 'att') {
    ch.eq.att = dbStep(ch.eq.att, detents, fine, ATT_MIN, ATT_MAX)
    return
  }
  if (key.startsWith('eq:')) {
    const [, b, field] = key.split(':')
    const band = ch.eq.bands[Number(b)]
    if (field === 'gain') turnBandGain(band, detents, fine)
    else if (field === 'freq') band.freq = tableStep(band.freq, detents, EQ_FREQ_STEPS)
    else turnBandQ(ch, Number(b), detents, fine, isInputId(id))
    return
  }
  const [kind, idx] = key.split(':')
  const send = ch.sends[Number(idx)]
  if (!send) return
  if (kind === 'send') send.level = clamp(send.level + detents * (fine ? 1 : SEND_STEP), 0, FADER_TOP_STEP)
  else send.pan = clamp(send.pan + detents, -PAN_LIMIT, PAN_LIMIT)
}

export function turnChannels(ids: string[], key: ParamKey, detents: number, fine: boolean): void {
  if (key === 'gain') {
    // GAIN adjusts the head amp of the patched port, 1 dB per detent (RM p29)
    useStore.getState().editConsole((c) => {
      const amps = new Set(ids.map((id) => headAmpOf(c, id)).filter((h) => h !== undefined))
      for (const ha of amps) ha.gain = clamp(ha.gain + detents, HA_GAIN_MIN, HA_GAIN_MAX)
    })
    return
  }
  const send = /^(send|sendpan):(\d+)$/.exec(key)
  // PAN LINK: the send pan knob of the pair is the channel's TO STEREO pan (RM p223)
  if (send?.[1] === 'sendpan' && ids.length && isInputId(ids[0])) {
    const dest = destOfSlot(ids[0], Number(send[2]))
    if (dest !== undefined && isPanLinked(useStore.getState().console.buses, dest)) return turnChannels(ids, 'pan', detents, fine)
  }
  // Surround mode: the SEND knobs of MIX1, 3, 5, 6 turn L/R, F/R, DIV and LFE of input channels (RM p44-45)
  if (send && surroundOf(useStore.getState().console.buses).on) {
    const inputs = ids.filter((id) => isInputId(id))
    const dest = inputs.length ? destOfSlot(inputs[0], Number(send[2])) : undefined
    if (dest !== undefined && dest < 6) {
      const param = send[1] === 'send' ? SURROUND_SEND_KNOBS[dest] : undefined
      if (param) useStore.getState().editChannels(inputs, (ch) => void turnSurround((ch.surround ??= createSurroundPan()), param, detents, fine))
      return
    }
  }
  if (send) {
    // Sends: a FIXED bus has no level; both buses of a STEREO pair move together (RM p37-38, p223)
    const slot = Number(send[2])
    useStore.getState().editConsole((c) => {
      for (const id of ids) {
        const dest = destOfSlot(id, slot)
        if (dest === undefined || (send[1] === 'send' && isFixedDest(c.buses, dest))) continue
        const ch = c.channels[id]
        turnParam(ch, id, key, detents, fine)
        const { level, pan } = ch.sends[slot]
        editLinkedSends(c, id, dest, (s) => {
          s.level = level
          s.pan = pan
        })
      }
    })
    return
  }
  useStore.getState().editChannels(ids, (ch) => turnParam(ch, ids[0], key, detents, fine))
}

/** Knob pointer angle for a value in [min, max], -135° … +135°. */
export function knobAngle(v: number, min: number, max: number): number {
  if (!Number.isFinite(v)) return -135
  return -135 + ((v - min) / (max - min)) * 270
}

/**
 * Send index on a channel for an input-style send index (0-23 MIX, 24-31 MATRIX).
 * Output channels only have MATRIX sends.
 */
export function sendIndexFor(id: string, inputSendIdx: number): number | undefined {
  return sendSlot(id, inputSendIdx)
}

export function formatFreq(f: number): string {
  return f >= 1000 ? `${(f / 1000).toFixed(f >= 10000 ? 1 : 2)}k` : f.toFixed(f < 100 ? 1 : 0)
}

/** Factory channels (Initial Data), the default values of SET DEFAULT VALUE. */
let factory: ConsoleState | null = null
const factoryChannel = (id: string): ChannelState => (factory ??= createInitialConsole()).channels[id]

/** Copy one knob's parameter from the factory channel. */
function resetOne(ch: ChannelState, f: ChannelState, key: ParamKey): void {
  if (key === 'dgain') ch.digitalGain = f.digitalGain
  else if (key === 'pan') ch.pan = f.pan
  else if (key === 'dolevel') ch.directOutLevel = f.directOutLevel
  else if (key === 'csr') ch.csr = f.csr
  else if (key === 'hpf') ch.hpf.freq = f.hpf.freq
  else if (key === 'att') ch.eq.att = f.eq.att
  else if (key === 'dyn1' || key === 'dyn2') {
    const d = key === 'dyn1' ? 0 : 1
    ch.dynamics[d].threshold = f.dynamics[d].threshold
  } else {
    const dyn = /^dyn([12]):(\w+)$/.exec(key)
    const kf = /^keyf:([12]):(q|freq)$/.exec(key)
    const eq = /^eq:(\d+):(q|freq|gain)$/.exec(key)
    if (dyn) {
      const d = dyn[1] === '1' ? 0 : 1
      ;(ch.dynamics[d] as unknown as Record<string, unknown>)[dyn[2]] = (f.dynamics[d] as unknown as Record<string, unknown>)[dyn[2]]
    } else if (kf) {
      const d = kf[1] === '1' ? 0 : 1
      ch.dynamics[d].keyFilter[kf[2] as 'q' | 'freq'] = f.dynamics[d].keyFilter[kf[2] as 'q' | 'freq']
    } else if (eq) ch.eq.bands[Number(eq[1])][eq[2] as 'q' | 'freq' | 'gain'] = f.eq.bands[Number(eq[1])][eq[2] as 'q' | 'freq' | 'gain']
  }
}

/**
 * SET DEFAULT VALUE held and a knob pressed (RM p202): the knob's parameter goes back to its
 * default, the Initial Data value. TODO(verify): dynamics parameters take the factory type's value.
 */
export function resetParam(ids: string[], key: ParamKey): void {
  const st = useStore.getState()
  if (key === 'gain') {
    st.editConsole((c) => ids.forEach((id) => void (headAmpOf(c, id) && (headAmpOf(c, id)!.gain = HA_DEFAULT_GAIN)))) // RM p31
    return
  }
  const send = /^(send|sendpan):(\d+)$/.exec(key)
  if (send) return setSends(ids, Number(send[2]), (s, f) => (send[1] === 'send' ? (s.level = f.level) : (s.pan = f.pan)))
  for (const id of ids) st.editChannels([id], (ch) => resetOne(ch, factoryChannel(id), key))
}

/** SET NOMINAL VALUE held and a SEND knob pressed: the send level to nominal, 0 dB (RM p202). */
export function nominalSend(ids: string[], slot: number): void {
  const zero = dbToStep(0)
  setSends(ids, slot, (s) => void (s.level = zero))
}

/** Edit a send of each channel; both buses of a STEREO pair follow (RM p37-38). */
function setSends(ids: string[], slot: number, fn: (s: ChannelState['sends'][number], factory: ChannelState['sends'][number]) => void): void {
  useStore.getState().editConsole((c) => {
    for (const id of ids) {
      const dest = destOfSlot(id, slot)
      const s = c.channels[id].sends[slot]
      if (dest === undefined || !s) continue
      fn(s, factoryChannel(id).sends[slot])
      const { level, pan } = s
      editLinkedSends(c, id, dest, (x) => void ((x.level = level), (x.pan = pan)))
    }
  })
}
