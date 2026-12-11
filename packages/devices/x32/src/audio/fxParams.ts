// An X32 effect slot as the CL5's effect code runs it (reverbDsp / fxTypes): the X32's six parameters
// turned into that code's settings. Pure: the tests and the main thread run it, the worklet gets the result.

import type { ReverbSettings, ReverbTone } from '@audiovibe/cl5/dsp/reverbDsp'
import type { FxSettings } from '@audiovibe/cl5/dsp/fxTypes'
import type { FxSlot } from '../model/fx'

export type FxRun = { kind: 'rev'; settings: ReverbSettings } | { kind: 'fx'; settings: FxSettings }

const TONE: Record<string, ReverbTone> = { HALL: 'hall', PLAT: 'plate', ROOM: 'room', AMBI: 'room' }

/** Hi damping frequency (1-20 kHz) as the reverb's HI. RATIO (0.1-1). */
const hiRatio = (hz: number) => Math.min(1, Math.max(0.1, 0.1 + (0.9 * Math.log(hz / 1000)) / Math.log(20)))

export function fxRun(f: FxSlot): FxRun {
  const p = f.params
  switch (f.type) {
    case 'HALL':
    case 'PLAT':
    case 'ROOM':
    case 'AMBI':
      return {
        kind: 'rev',
        settings: {
          tone: TONE[f.type],
          preDelay: p[0] / 1000,
          time: p[1],
          size: 0.3 + (p[2] / 100) * (f.type === 'AMBI' ? 0.5 : 1),
          hiRatio: hiRatio(p[3]),
          hpf: p[4],
          lpf: p[5] >= 19999 ? 0 : p[5],
        },
      }
    case 'DLY':
      return { kind: 'fx', settings: { kind: 'fx', type: 'STEREO DELAY', params: { 'DELAY L': p[0], 'DELAY R': p[1], 'FB. G L': p[2], 'FB. G R': p[3], HPF: p[4], LPF: p[5] } } }
    case '3TAP':
      return { kind: 'fx', settings: { kind: 'fx', type: 'DELAY LCR', params: { 'DELAY L': p[0], 'DELAY C': p[1], 'DELAY R': p[2], 'FB. DLY': p[2], 'FB. GAIN': p[3], 'LEVEL L': 100, 'LEVEL C': 100, 'LEVEL R': 100, HPF: p[4], LPF: p[5] } } }
    case 'CRS':
      return { kind: 'fx', settings: { kind: 'fx', type: 'CHORUS', params: { 'FREQ.': p[0], 'PM DEPTH': p[1], 'MOD. DLY': p[2], 'AM DEPTH': p[3], HPF: p[4], LPF: p[5] } } }
    case 'FLNG':
      return { kind: 'fx', settings: { kind: 'fx', type: 'FLANGE', params: { 'FREQ.': p[0], DEPTH: p[1], 'MOD. DLY': p[2], 'FB. GAIN': p[3], HPF: p[4], LPF: p[5] } } }
    case 'PHAS':
      return { kind: 'fx', settings: { kind: 'fx', type: 'PHASER', params: { 'FREQ.': p[0], DEPTH: p[1], STAGE: String(Math.round(p[2])), 'FB. GAIN': p[3], OFFSET: p[4], PHASE: p[5] } } }
    case 'PIT':
      return { kind: 'fx', settings: { kind: 'fx', type: 'HQ.PITCH', params: { PITCH: p[0], FINE: p[1], DELAY: p[2], 'FB. GAIN': p[3], HPF: p[4], LPF: p[5] } } }
    case 'PAN':
      return { kind: 'fx', settings: { kind: 'fx', type: p[2] >= 0.5 ? 'AUTO PAN' : 'TREMOLO', params: { 'FREQ.': p[0], DEPTH: p[1] } } }
  }
}
