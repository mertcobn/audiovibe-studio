// External head amps (RM p160-164): SB168-ES (16 ch, up to 3 units) or AD8HR (8 ch, up to 6
// units) remote-controlled through Slot 1. None is connected on the site (decision 22), but the
// knobs work and are stored with scenes (RM p164 NOTE).

export interface ExHaChannel {
  phantom: boolean
  gain: number
  hpf: boolean
  /** HPF frequency in Hz. */
  freq: number
}

export interface ExternalHa {
  view: 'SB168-ES' | 'AD8HR'
  commPort: 'NONE' | 'SLOT1'
  /** Input port of each rack: slot 1-3, or null (NO ASSIGN) (RM p163 EXTERNAL HA PORT SELECT). */
  ports: (number | null)[]
  /** Head amps per rack, 16 channels each (an AD8HR rack uses the first 8). */
  racks: ExHaChannel[][]
}

export const EXHA_RACKS = 6
export const exHaRackCount = (v: ExternalHa['view']) => (v === 'SB168-ES' ? 3 : 6) // RM p161: up to three SB168-ES, six AD8HR
export const exHaChannels = (v: ExternalHa['view']) => (v === 'SB168-ES' ? 16 : 8)

/** TODO(verify): the gain and HPF ranges of the SB168-ES and AD8HR, and the factory values */
export const EXHA_GAIN_MIN = -6
export const EXHA_GAIN_MAX = 66
export const EXHA_FREQ_MIN = 20
export const EXHA_FREQ_MAX = 600

/** Factory: SB168-ES view, COMM PORT SLOT1, racks on SLOT1-3 (RM p162-163 screenshots). TODO(verify) */
export function createExternalHa(): ExternalHa {
  return {
    view: 'SB168-ES',
    commPort: 'SLOT1',
    ports: [1, 2, 3, null, null, null],
    racks: Array.from({ length: EXHA_RACKS }, () => Array.from({ length: 16 }, () => ({ phantom: false, gain: EXHA_GAIN_MIN, hpf: false, freq: 80 }))),
  }
}

export function turnExGain(v: number, d: number): number {
  return Math.max(EXHA_GAIN_MIN, Math.min(EXHA_GAIN_MAX, v + d))
}

/** HPF frequency: logarithmic steps. TODO(verify) the step */
export function turnExFreq(v: number, d: number): number {
  const n = Math.round(v * Math.pow(1.06, d))
  return Math.max(EXHA_FREQ_MIN, Math.min(EXHA_FREQ_MAX, n === v ? v + Math.sign(d) : n))
}

/** EXTERNAL HA PORT SELECT: a slot feeds one rack; choosing it elsewhere moves it. TODO(verify) */
export function setExHaPort(x: ExternalHa, rack: number, slot: number | null): void {
  if (slot !== null) x.ports = x.ports.map((p, i) => (i !== rack && p === slot ? null : p))
  x.ports[rack] = slot
}
