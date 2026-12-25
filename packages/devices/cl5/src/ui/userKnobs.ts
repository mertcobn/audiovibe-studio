// USER DEFINED knobs [A]-[D] (RM p203-205) and the assignable encoders (GAIN/PAN/ASSIGN knob in
// ASSIGN mode, RM p206-208): turn the parameter the logged-in user assigned.

import { useStore } from './store'
import { activeUser, type Assignment } from '../model/userSetup'
import { stripChannels } from '../model/banks'
import { turnChannels, type ParamKey } from './params'
import { touchAndTurn } from './screen/multifunction'
import { turnWeight } from '../model/automix'
import { turnDelay } from '../model/delay'
import { clamp, FADER_TOP_STEP } from '../model/fader'
import { TRIM_MAX, TRIM_MIN } from '../model/monitor'
import { effectParams, turnEffectParam } from '../model/effect'
import { PREMIUM_PARAMS, turnPremium } from '../model/premium'
import { HA_GAIN_MAX, HA_GAIN_MIN } from '../model/headamp'
import { OUT_PORT_GAIN_MAX, OUT_PORT_GAIN_MIN } from '../model/patch'
import type { DynParam } from '../model/dynamics'
import { listTarget } from './userKeys'
import { turnBrightness, type Brightness } from '../model/systemSetup'
import { EXHA_GAIN_MAX, EXHA_GAIN_MIN } from '../model/externalHa'

/** Channels of a parameter-2 choice: the selected channel, or a channel of the list. */
function targetIds(p2: string): string[] {
  if (p2 === 'SELECTED CH' || p2 === '') return [useStore.getState().surface.selected]
  return stripChannels(listTarget(p2))
}

const DYN_KEYS: Record<string, DynParam> = {
  THRESHOLD: 'threshold',
  RANGE: 'range',
  RATIO: 'ratio',
  ATTACK: 'attack',
  HOLD: 'hold',
  DECAY: 'decay',
  RELEASE: 'release',
  OUTGAIN: 'outGain',
  KNEE: 'knee',
  WIDTH: 'width',
  FREQUENCY: 'freq',
}

/** EQ band order in the model: HIGH, HIGH MID, LOW MID, LOW. */
const EQ_BANDS: Record<string, number> = { HIGH: 0, 'HIGH MID': 1, 'LOW MID': 2, LOW: 3 }

function eqKey(p1: string): ParamKey | null {
  if (p1 === 'ATT') return 'att'
  const m = /^(LOW MID|HIGH MID|LOW|HIGH) (Q|FREQUENCY|GAIN)$/.exec(p1)
  if (!m) return null
  const f = m[2] === 'Q' ? 'q' : m[2] === 'FREQUENCY' ? 'freq' : 'gain'
  return `eq:${EQ_BANDS[m[1]]}:${f}` as ParamKey
}

const mixDest = (p1: string) => {
  const m = /^(MIX|MATRIX)(\d+)/.exec(p1)
  return m ? (m[1] === 'MIX' ? Number(m[2]) - 1 : 24 + Number(m[2]) - 1) : null
}

/** Turn what an assignment points at (USER DEFINED knob functions, RM p204-205). */
export function turnAssigned(a: Assignment, d: number, fine: boolean): void {
  const st = useStore.getState()
  if (st.preview) return // USER DEFINED KNOB operations do not work in PREVIEW (RM p101)
  const ids = () => targetIds(a.p2)
  switch (a.fn) {
    case 'TOUCH AND TURN':
      return touchAndTurn(d, fine)
    case 'AUTOMIXER': {
      const m = /Automixer ch(\d+)/.exec(a.p2)
      if (m) st.editConsole((c) => turnWeight(c.racks.automix, Number(m[1]) - 1, d, fine))
      return
    }
    case 'CUE': {
      const step = (v: number) => Math.round(clamp(v + d * (fine ? 0.1 : 1), TRIM_MIN, TRIM_MAX) * 10) / 10 // TODO(verify) trim step
      return st.editMonitor((c) => {
        const q = c.monitor.cue
        if (a.p1 === 'INPUT PFL TRIM') q.inputTrim = step(q.inputTrim)
        if (a.p1 === 'DCA TRIM') q.dcaTrim = step(q.dcaTrim)
        if (a.p1 === 'OUTPUT PFL TRIM') q.outputTrim = step(q.outputTrim)
        if (a.p1 === 'CUE LEVEL') q.level = clamp(q.level + d * (fine ? 1 : 8), 0, FADER_TOP_STEP)
      })
    }
    case 'DIRECT OUT LEVEL':
      return turnChannels(ids(), 'dolevel', d, fine)
    case 'DYNAMICS1':
    case 'DYNAMICS2': {
      const p = DYN_KEYS[a.p1]
      if (p) turnChannels(ids(), `dyn${a.fn.endsWith('1') ? 1 : 2}:${p}` as ParamKey, d, fine)
      return
    }
    case 'EQ': {
      const k = eqKey(a.p1)
      if (k) turnChannels(ids(), k, d, fine)
      return
    }
    case 'HPF':
      return turnChannels(ids(), 'hpf', d, fine)
    case 'INPUT DELAY':
      return st.editChannels(ids(), (ch) => void (ch.delay.ms = turnDelay(ch.delay.ms, d, fine)))
    case 'INPUT GAIN':
      return turnChannels(ids(), a.p1 === 'ANALOG GAIN' ? 'gain' : 'dgain', d, fine)
    case 'I/O DEVICE': {
      // GAIN1-32 of REMOTE HA #n: the head amps of I/O device n (the Rio3224-D is device 1)
      const dev = Number(a.p2.replace('REMOTE HA #', ''))
      const k = Number(a.p1.replace('GAIN', '')) - 1
      return st.editConsole((c) => {
        const ha = c.dante.ha[dev]?.[k]
        if (ha) ha.gain = clamp(ha.gain + d, HA_GAIN_MIN, HA_GAIN_MAX)
      })
    }
    case 'MONITOR':
      return st.editMonitor((c) => {
        const m = c.monitor.monitor
        if (a.p1 === 'DIMMER LEVEL') m.dimmer = clamp(m.dimmer + d, -40, 0) // TODO(verify) range
        if (a.p1 === 'TALKBACK DIMMER LEVEL') m.talkbackDimmer = clamp(m.talkbackDimmer + d, -40, 0)
        if (a.p1 === 'MONITOR DELAY') m.delay.ms = turnDelay(m.delay.ms, d, fine)
        if (a.p1 === 'MONITOR FADER') m.fader = clamp(m.fader + d * (fine ? 1 : 8), 0, FADER_TOP_STEP)
      })
    case 'OSCILLATOR':
      return st.editMonitor((c) => {
        const o = c.monitor.oscillator
        if (a.p1 === 'LEVEL') o.level = clamp(o.level + d, -96, 0)
        if (a.p1 === 'LEVEL(EVEN)') o.levelR = clamp(o.levelR + d, -96, 0)
        if (a.p1 === 'FREQUENCY') o.freq = clamp(Math.round(o.freq * 2 ** (d / 24)), 20, 20000)
        if (a.p1 === 'FREQUENCY(EVEN)') o.freqR = clamp(Math.round(o.freqR * 2 ** (d / 24)), 20, 20000)
        if (a.p1 === 'HPF') o.hpf.freq = clamp(Math.round(o.hpf.freq * 2 ** (d / 24)), 20, 20000)
        if (a.p1 === 'LPF') o.lpf.freq = clamp(Math.round(o.lpf.freq * 2 ** (d / 24)), 20, 20000)
        if (a.p1 === 'WIDTH') o.width = clamp(o.width + d, 1, 100)
        if (a.p1 === 'INTERVAL') o.interval = clamp(o.interval + d, 1, 100)
      })
    case 'OUTPUT LEVEL':
      return st.editChannels(ids(), (ch) => void (ch.fader = clamp(ch.fader + d * (fine ? 1 : 8), 0, FADER_TOP_STEP)))
    case 'OUTPUT PORT':
      return st.editPatch((pt) => {
        const port = a.p2.replace(/\s+/g, '').replace('DIGITALOUT', 'DIGITAL OUT ')
        const o = pt.outPort[port]
        if (!o) return
        if (a.p1 === 'GAIN') o.gain = clamp(Math.round((o.gain + d * (fine ? 0.1 : 0.5)) * 10) / 10, OUT_PORT_GAIN_MIN, OUT_PORT_GAIN_MAX)
        else o.delayMs = turnDelay(o.delayMs, d, fine)
      })
    case 'EFFECT': {
      const n = Number(a.p1.replace('RACK ', ''))
      const k = Number(a.p2.replace('PARAM ', '')) - 1
      return st.editConsole((c) => {
        const r = c.racks.fx[n - 1]
        const p = effectParams(r.effect)[k]
        if (r.module === 'EFFECT' && p) turnEffectParam(r.effect, r.fx, p.name, d, fine)
      })
    }
    case 'PREMIUM RACK': {
      const m = /^PREMIUM (\d)([AB])$/.exec(a.p1)
      const k = Number(a.p2.replace('PARAM ', '')) - 1
      if (!m) return
      return st.editConsole((c) => {
        const r = c.racks.premium[Number(m[1]) - 1]
        if (r.module === 'BLANK') return
        const p = PREMIUM_PARAMS[r.module][k]
        if (p) turnPremium(r.module, r.units[m[2] === 'A' ? 0 : 1], p.name, d, fine)
      })
    }
    case 'SCENE':
      return st.sceneSelect(d)
    case 'TO MIX LEVEL':
    case 'TO MATRIX LEVEL':
    case 'TO MIX PAN':
    case 'TO MATRIX PAN': {
      const dest = mixDest(a.p1)
      if (dest === null) return
      const pan = a.fn.endsWith('PAN')
      for (const id of ids()) {
        const slot = id.startsWith('MIX') || id === 'STL' || id === 'STR' || id === 'MONO' ? dest - 24 : dest
        if (slot >= 0) turnChannels([id], `${pan ? 'sendpan' : 'send'}:${slot}` as ParamKey, d, fine)
      }
      return
    }
    case 'TO ST/MONO':
      return turnChannels(ids(), a.p1 === 'CSR' ? 'csr' : 'pan', d, fine)
    case 'BRIGHTNESS': {
      // the brightness of the current bank on the SETUP screen (RM p203, p224)
      const k = ({ NAME: 'name', 'CH COLOR': 'chColor', SCREEN: 'screen', PANEL: 'panel', LAMP: 'lamp', CONTRAST: 'contrastName' } as Record<string, keyof Brightness>)[a.p1]
      if (!k) return
      const b = useStore.getState().surface.userKeys.brightnessB ? 1 : 0
      return useStore.getState().editMonitor((c) => void (c.system.brightness[b][k] = turnBrightness(c.system.brightness[b][k], d)))
    }
    case 'EXTERNAL HA': {
      // GAIN1-8 of external HA #n (RM p205): the head amp kept for the rack (externalHa.ts)
      const rack = Number(a.p2.replace('# ', '')) - 1
      const k = Number(a.p1.replace('GAIN', '')) - 1
      return st.editConsole((c) => {
        const ha = c.exHa.racks[rack]?.[k]
        if (ha) ha.gain = clamp(ha.gain + d, EXHA_GAIN_MIN, EXHA_GAIN_MAX)
      })
    }
    default:
      // MIDI CONTROL CHANGE, RECORDER: hardware the site does not have
      return
  }
}

export function turnUserKnob(k: number, d: number, fine: boolean): void {
  turnAssigned(activeUser(useStore.getState().console.users).knobs[k], d, fine)
}

/**
 * Assignable encoder (GAIN/PAN/ASSIGN knob in ASSIGN mode, RM p206-207) on a strip's channels.
 * SELECTED SEND: the SENDS ON FADER bus. In Alternate mode the send knobs switch PRE/POST and the
 * HPF/DYNAMICS ones do nothing when turned (RM p207 *3-*6).
 */
export function turnEncoder(ids: string[], d: number, fine: boolean): void {
  const st = useStore.getState()
  const fn = activeUser(st.console.users).encoder
  const send = /^(MIX|MATRIX)(\d+) SEND$/.exec(fn)
  const dest = fn === 'SELECTED SEND' ? st.surface.sof.dest : send ? (send[1] === 'MIX' ? Number(send[2]) - 1 : 24 + Number(send[2]) - 1) : null
  if (dest !== null) {
    for (const id of ids) {
      const slot = id.startsWith('CH') || id.startsWith('STIN') ? dest : dest - 24
      if (slot < 0) continue
      if (st.surface.userKeys.alt) st.editChannels([id], (ch) => void (ch.sends[slot] && (ch.sends[slot].pre = d < 0)))
      else turnChannels([id], `send:${slot}` as ParamKey, d, fine)
    }
    return
  }
  if (st.surface.userKeys.alt) return
  const keys: Record<string, ParamKey> = {
    'HPF FREQUENCY': 'hpf',
    'DYNAMICS1 THRESHOLD': 'dyn1',
    'DYNAMICS2 THRESHOLD': 'dyn2',
    'DIGITAL GAIN': 'dgain',
    'EQ ATT': 'att',
    'DIRECT OUT LEVEL': 'dolevel',
  }
  if (fn === 'INPUT DELAY') return st.editChannels(ids.filter((id) => id.startsWith('CH') || id.startsWith('STIN')), (ch) => void (ch.delay.ms = turnDelay(ch.delay.ms, d, fine)))
  const key = keys[fn]
  if (key) turnChannels(ids, key, d, fine)
  // SURROUND …: surround mode is not built
}

/**
 * The GAIN knob adjusts analog gain or digital gain: the PREFERENCE GAIN KNOB FUNCTION, switched by
 * a GAIN KNOB FUNCTION key; in Alternate mode the other one (RM p196, p198, p200, p207 *1).
 */
export function gainParam(): ParamKey {
  const { surface, console: c } = useStore.getState()
  let digital = activeUser(c.users).preference.gainKnob === 'DIGITAL'
  if (surface.userKeys.gainDigital) digital = !digital
  if (surface.userKeys.alt) digital = !digital
  return digital ? 'dgain' : 'gain'
}
