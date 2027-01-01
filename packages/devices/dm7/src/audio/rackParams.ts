// The racks (model/rack.ts) as the worklet runs them: FX racks as the CL5's reverb / effect settings,
// Premium racks as CL5 processors on a channel, GEQs as biquads on a MIX, STEREO or MATRIX node.

import type { ReverbSettings } from '@audiovibe/cl5/dsp/reverbDsp'
import { geqDesign, peqDesign } from '@audiovibe/cl5/dsp/rackDsp'
import { activeInputs, fxReturns } from '../model/patch'
import { dbToGain } from '../model/gains'
import { FX_TYPES, premiumHasKey, premiumParams, type FxFamily } from '../model/rack'
import type { Dm7State, FxRack } from '../model/state'
import { MATRIX0, MIX0, ST_L, type FxRun, type ToDm7Worklet } from './protocol'

const hiRatio = (v: number) => Math.min(1, Math.max(0.1, v))

/** The types with the manual's whole parameter list; `v`: the values by the names of model/fxTypes.ts (HPF and LPF 0: Thru). */
function own(type: string, family: FxFamily, v: Record<string, string | number>): FxRun | null {
  const run = (name: string, params: Record<string, string | number>): FxRun => ({ kind: 'fx', mix: Number(v.Mix) / 100, settings: { kind: 'fx', type: name, params } })
  const tone = { 'HI. RATIO': v['Hi. Ratio'], HPF: v.HPF, LPF: v.LPF }
  switch (family) {
    case 'space':
      return run('SPACE', { ...tone, 'REV TIME': v['Rev Time'], WIDTH: v.Width, HEIGHT: v.Height, DEPTH: v.Depth, WALL: v['Wall Vary'], SPACE: v['Space Type'], 'INI. DLY': v['Ini. Dly'], 'DIFF.': v.Diffusion, DENSITY: v.Density, 'E/R DLY': v['E/R Delay'], 'E/R BAL.': v['ER/Rev Bal.'], 'FB. GAIN': v['FB. Gain'] })
    case 'gate':
      return run(type === 'Gate Reverb' ? 'GATE REVERB' : 'REVERSE GATE', { ...tone, TYPE: v.Type, ROOMSIZE: v['Room Size'], LIVENESS: v.Liveness, 'INI. DLY': v['Ini. Dly'], 'DIFF.': v.Diffusion, DENSITY: 40 + 20 * Number(v.Density), 'FB GAIN': v['FB. Gain'], 'LO. RATIO': v['Lo. Ratio'] })
    case 'cross':
      return run('CROSS', { ...tone, 'L>R': v['Delay L>R'], 'R>L': v['Delay R>L'], 'FB. GAIN': v['FB. Gain'], TYPE: v.Type })
    case 'echo':
      return run('ECHO', { ...tone, 'DELAY L': v['Delay L'], 'DELAY R': v['Delay R'], 'FB.DLY L': v['FB. Dly L'], 'FB.DLY R': v['FB. Dly R'], 'FB. G L': v['FB. Gain L'], 'FB. G R': v['FB. Gain R'], 'L->R FBG': v['XFB. Gain'], 'R->L FBG': v['XFB. Gain'] })
    case 'bbd':
      return run('BBD', { DELAY: v.Delay, 'FB. GAIN': v['FB. Gain'], INPUT: v['Input Level'], TYPE: v.Type, BBD: type.slice('Analog Delay '.length) })
    case 'sym':
      return run('SYMPHONIC', { 'FREQ.': v['Freq.'], DEPTH: v.Depth, 'MOD. DLY': v['Mod. Dly'] })
    case 'rot':
      return run('ROTARY SPEAKER', {
        'ROTOR SLOW': v['Rotor Slow'], 'HORN SLOW': v['Horn Slow'], 'ROTOR FAST': v['Rotor Fast'], 'HORN FAST': v['Horn Fast'], 'ACCEL ROTOR': v['Accel Rotor'], 'ACCEL HORN': v['Accel Horn'], 'DRIVE ROTOR': v['Drive Rotor'], 'DRIVE HORN': v['Drive Horn'],
        BALANCE: v['Rotor/Horn'], 'LSH F': v['LSF Freq'], 'LSH G': v['LSF Gain'], 'HSH F': v['HSF Freq'], 'HSH G': v['HSF Gain'], ANGLE: v['Mic L-R Angle'], SPEED: v.Speed,
      })
  }
  return null
}

export function fxRun(f: FxRack): FxRun | null {
  const t = FX_TYPES[f.type]
  if (!t) return null
  const p = f.params
  const lpf = (v: number) => (v >= 19999 ? 0 : v)
  switch (t.family) {
    case 'rev': {
      const tone: ReverbSettings['tone'] = /Plate/.test(f.type) ? 'plate' : /Room/.test(f.type) ? 'room' : 'hall'
      return { kind: 'rev', settings: { tone, time: p[0], preDelay: p[1] / 1000, hiRatio: hiRatio(p[2]), size: 0.3 + p[3] / 100, hpf: p[4], lpf: lpf(p[5]) } }
    }
    case 'er':
      // Hi. Ratio is that of the feedback (RIVAGE Data List), whose amount the DM7 does not show: a little. TODO(verify)
      return { kind: 'fx', settings: { kind: 'fx', type: 'EARLY REF.', params: { TYPE: 'S-Hall', ROOMSIZE: 0.4 + p[0] / 25, 'INI. DLY': p[1], 'HI. RATIO': hiRatio(p[2]), 'DIFF.': p[3], LIVENESS: 8, DENSITY: 100, 'ER NUM.': 19, 'FB GAIN': 25, HPF: p[4], LPF: lpf(p[5]) } } }
    case 'mdly':
      return { kind: 'fx', mix: p[2] / 100, settings: { kind: 'fx', type: 'MONO DELAY', params: { DELAY: p[0], 'FB. GAIN': p[1], 'HI. RATIO': hiRatio(p[3]), HPF: p[4], LPF: lpf(p[5]) } } }
    case 'dly':
      return { kind: 'fx', settings: { kind: 'fx', type: 'STEREO DELAY', params: { 'DELAY L': p[0], 'DELAY R': p[1], 'FB. G L': p[2], 'FB. G R': p[2], 'HI. RATIO': hiRatio(p[3]), HPF: p[4], LPF: lpf(p[5]) } } }
    case 'pong':
      // the sound enters on the left; each side's repeat goes to the other
      return { kind: 'fx', left: true, mix: p[2] / 100, settings: { kind: 'fx', type: 'ECHO', params: { 'DELAY L': p[0], 'DELAY R': p[0], 'FB.DLY L': p[0], 'FB.DLY R': p[0], 'FB. G L': 0, 'FB. G R': 0, 'L->R FBG': p[1], 'R->L FBG': p[1], 'HI. RATIO': hiRatio(p[3]), HPF: p[4], LPF: lpf(p[5]) } } }
    case 'lcr':
      return { kind: 'fx', settings: { kind: 'fx', type: 'DELAY LCR', params: { 'DELAY L': p[0], 'DELAY C': p[1], 'DELAY R': p[2], 'FB. DLY': p[1], 'FB. GAIN': p[3], 'LEVEL L': 100, 'LEVEL C': 100, 'LEVEL R': 100, HPF: p[4], LPF: lpf(p[5]) } } }
    case 'crs':
      return { kind: 'fx', settings: { kind: 'fx', type: 'CHORUS', params: { 'FREQ.': p[0], 'PM DEPTH': p[1], 'MOD. DLY': p[2], 'AM DEPTH': p[3], HPF: p[4], LPF: lpf(p[5]) } } }
    case 'flng':
      return { kind: 'fx', settings: { kind: 'fx', type: 'FLANGE', params: { 'FREQ.': p[0], DEPTH: p[1], 'MOD. DLY': p[2], 'FB. GAIN': p[3], HPF: p[4], LPF: lpf(p[5]) } } }
    case 'phas':
      return { kind: 'fx', settings: { kind: 'fx', type: 'PHASER', params: { 'FREQ.': p[0], DEPTH: p[1], STAGE: String(Math.round(p[2])), 'FB. GAIN': p[3], OFFSET: p[4], PHASE: p[5] } } }
    case 'pit':
      return { kind: 'fx', settings: { kind: 'fx', type: 'HQ.PITCH', params: { PITCH: p[0], FINE: p[1], DELAY: p[2], 'FB. GAIN': p[3], HPF: p[4], LPF: lpf(p[5]) } } }
    case 'pan':
    case 'trem':
      return { kind: 'fx', mix: p[2] / 100, settings: { kind: 'fx', type: t.family === 'pan' ? 'AUTO PAN' : 'TREMOLO', params: { 'FREQ.': p[0], DEPTH: p[1], PHASE: p[3], HPF: p[4], LPF: lpf(p[5]) } } }
    default: return own(f.type, t.family, Object.fromEntries(t.params.map((x, k) => [x.name, x.values ? x.values[p[k]] : p[k]])))
  }
}

/** GEQ target (rack.ts) → worklet node; STEREO = ST_L (both sides). */
function geqNode(t: number): number {
  if (t < 0) return -1
  if (t < 48) return MIX0 + t
  if (t === 48) return ST_L
  return MATRIX0 + t - 49
}

export function rackMessage(s: Dm7State, fs: number): Extract<ToDm7Worklet, { t: 'rack' }> {
  return {
    t: 'rack',
    fx: s.rack.fx.map((f) => {
      const run = f.on && f.src >= 0 ? fxRun(f) : null
      return run ? { run, src: f.src, ret: dbToGain(f.ret) } : null
    }),
    returns: fxReturns(activeInputs(s.patch)),
    premium: s.rack.premium.map((p) => (p.on && p.type && p.ch >= 0 ? { type: p.type, params: premiumParams(p), ch: p.ch, key: premiumHasKey(p.type) ? p.keySrc : undefined } : null)),
    geq: s.rack.geq.flatMap((g) => {
      const node = geqNode(g.node)
      if (!g.on || node < 0) return []
      if (g.kind === 'PEQ') {
        const biquads = peqDesign(fs, { bands: g.peq.map((b) => ({ ...b, bypass: false })), hpf: { on: false, freq: 20, slope: -12 }, lpf: { on: false, freq: 20000, slope: -12 }, notch: [] })
        return biquads || g.att ? [{ node, biquads: biquads ?? [], gain: dbToGain(g.att) }] : []
      }
      const biquads = geqDesign(fs, g.bands)
      return biquads ? [{ node, biquads, gain: 1 }] : []
    }),
  }
}
