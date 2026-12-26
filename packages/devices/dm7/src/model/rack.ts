// The DM7's racks (RM p.245-250; plug-in list p.350): FX Rack 1-16 (fed from a MIX, returned into
// STEREO), Premium Rack (CL5's processors as a channel insert) and EQ Rack 1-16 (31-band GEQ on a MIX,
// STEREO or MATRIX). Parameters turn with TOUCH AND TURN (`turnRack`, ids fx{r}p{k}, geq{r}b{k}, pr{r}:{name}).

import type { Draft } from 'immer'
import { createPremiumUnit, PREMIUM_PARAMS, turnPremium, formatPremium, type PremiumParams } from '@audiovibe/cl5/model/premium'
import { formatParam, turnParam } from '@audiovibe/cl5/model/effect'
import { plugParams, plugType, type PlugParam } from '@audiovibe/pm7/model/plugins'
import type { PremiumType } from '@audiovibe/cl5/model/rack'
import type { Dm7State, PremiumRack } from './state'
import { DANSE_PARAMS, danseDefaults, formatDanse, turnDanse } from './danse'

export interface FxParam { name: string; unit: string; min: number; max: number; def: number; log?: boolean; step?: number }
export type FxFamily = 'rev' | 'er' | 'mdly' | 'dly' | 'pong' | 'lcr' | 'crs' | 'flng' | 'phas' | 'pit' | 'pan' | 'trem'

const P = (name: string, unit: string, min: number, max: number, def: number, log = false, step?: number): FxParam => ({ name, unit, min, max, def, log, step })
const CUTS = [P('HPF', 'Hz', 20, 500, 40, true), P('LPF', 'Hz', 1000, 20000, 16000, true)]
const rev = (time: number, size: number, ini: number) => ({ family: 'rev' as FxFamily, params: [P('Rev Time', 's', 0.3, 10, time, true), P('Ini. Dly', 'ms', 0, 200, ini, false, 1), P('Hi. Ratio', '', 0.1, 1, 0.6, false, 0.05), P('Room Size', '', 0, 100, size, false, 1), ...CUTS] })

/** FX Rack plug-ins the console's sound code can run (RM p.350), each with six parameters. */
export const FX_TYPES: Record<string, { family: FxFamily; params: FxParam[] }> = {
  'HD Hall': rev(2.6, 70, 30), 'HD Room': rev(1.2, 40, 10), 'HD Plate': rev(1.8, 50, 15),
  'R3 Hall': rev(2.4, 65, 25), 'R3 Room': rev(1.0, 35, 8), 'R3 Plate': rev(1.6, 45, 12),
  'Reverb N2 Hall': rev(2.8, 75, 30), 'Reverb N2 Room': rev(1.1, 40, 10), 'Reverb N2 Stage': rev(2.0, 60, 20),
  'Early Ref.': { family: 'er', params: [P('Room Size', '', 0, 100, 40, false, 1), P('Ini. Dly', 'ms', 0, 200, 10, false, 1), P('Hi. Ratio', '', 0.1, 1, 0.7, false, 0.05), P('Diffusion', '', 0, 10, 5, false, 1), ...CUTS] },
  'Mono Delay': { family: 'mdly', params: [P('Delay', 'ms', 1, 2700, 350, true, 1), P('FB. Gain', '%', 0, 90, 30, false, 1), P('Mix Bal.', '%', 0, 100, 100, false, 1), P('Hi. Ratio', '', 0.1, 1, 0.8, false, 0.05), ...CUTS] },
  'Stereo Delay': { family: 'dly', params: [P('Delay L', 'ms', 1, 1350, 333, true, 1), P('Delay R', 'ms', 1, 1350, 500, true, 1), P('FB. Gain', '%', 0, 90, 30, false, 1), P('Hi. Ratio', '', 0.1, 1, 0.8, false, 0.05), ...CUTS] },
  'Ping Pong Delay': { family: 'pong', params: [P('Delay', 'ms', 1, 1350, 250, true, 1), P('FB. Gain', '%', 0, 90, 40, false, 1), P('Mix Bal.', '%', 0, 100, 100, false, 1), P('Hi. Ratio', '', 0.1, 1, 0.8, false, 0.05), ...CUTS] },
  'Delay LCR': { family: 'lcr', params: [P('Delay L', 'ms', 1, 2700, 250, true, 1), P('Delay C', 'ms', 1, 2700, 500, true, 1), P('Delay R', 'ms', 1, 2700, 375, true, 1), P('FB. Gain', '%', 0, 90, 20, false, 1), ...CUTS] },
  Chorus: { family: 'crs', params: [P('Freq.', 'Hz', 0.05, 4, 0.5, true), P('PM Depth', '%', 0, 100, 40, false, 1), P('Mod. Dly', 'ms', 0.5, 50, 10, true), P('AM Depth', '%', 0, 100, 0, false, 1), ...CUTS] },
  Flanger: { family: 'flng', params: [P('Freq.', 'Hz', 0.05, 4, 0.5, true), P('Depth', '%', 0, 100, 50, false, 1), P('Mod. Dly', 'ms', 0.5, 20, 2, true), P('FB. Gain', '%', -90, 90, 40, false, 1), ...CUTS] },
  Phaser: { family: 'phas', params: [P('Freq.', 'Hz', 0.05, 4, 0.5, true), P('Depth', '%', 0, 100, 50, false, 1), P('Stage', '', 2, 12, 6, false, 2), P('FB. Gain', '%', -90, 90, 30, false, 1), P('Offset', '', 0, 100, 20, false, 1), P('Phase', '°', 0, 180, 90, false, 1)] },
  'HQ.Pitch': { family: 'pit', params: [P('Pitch', 'st', -12, 12, 0, false, 1), P('Fine', 'ct', -50, 50, 10, false, 1), P('Delay', 'ms', 1, 100, 10, true, 1), P('FB. Gain', '%', 0, 90, 0, false, 1), ...CUTS] },
  'Auto Pan': { family: 'pan', params: [P('Freq.', 'Hz', 0.05, 10, 1, true), P('Depth', '%', 0, 100, 80, false, 1), P('Mix Bal.', '%', 0, 100, 100, false, 1), P('Phase', '°', 0, 180, 90, false, 1), ...CUTS] },
  Tremolo: { family: 'trem', params: [P('Freq.', 'Hz', 0.05, 10, 4, true), P('Depth', '%', 0, 100, 60, false, 1), P('Mix Bal.', '%', 0, 100, 100, false, 1), P('Phase', '°', 0, 180, 0, false, 1), ...CUTS] },
}
export const FX_TYPE_NAMES = Object.keys(FX_TYPES)
export const FX_RACKS = 16
export const GEQ_RACKS = 16
export const GEQ_BANDS = 31
export const GEQ_HZ = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000]
export const PREMIUM_SLOTS = 64
/** Inserts a channel takes, A-D (RM p.259). */
export const INSERTS = 4
/** Processors the RIVAGE PM has too (packages/devices/pm7): the DM7's name and the PM's. */
const PM_TYPES: Record<string, string> = {
  'Vintage Phaser': 'Vintage Phaser', 'HQ. Pitch': 'HQ.Pitch', Equalizer601: 'Equalizer601', 'Dynamic EQ4': 'DynamicEQ4', 'Portico 5045': 'Portico5045', Comp276: 'Comp276', MBC4: 'MBC4',
}
/** Without tap tempo, KEY IN and a CUE inside a plug-in, their knobs have nothing to turn. */
const LEFT_OUT = /KEY IN|CUE$|^METER|^SYNC|^NOTE/
const PM_PARAMS: Record<string, PlugParam[]> = Object.fromEntries(Object.entries(PM_TYPES).map(([name, pm]) => [name, plugParams(plugType(pm)!, 'DUAL').filter((p) => !LEFT_OUT.test(p.name))]))
/** The CL5's Premium processors, the RIVAGE PM's and the DM7's own DaNSe (RM p.350, 456). */
export const PREMIUM_NAMES: string[] = [...(Object.keys(PREMIUM_PARAMS) as PremiumType[]), ...Object.keys(PM_TYPES), 'DaNSe']
export const PEQ_BANDS = 8
/** An 8-band PEQ's factory bands (TODO(verify) the DM7's PEQ defaults). */
export const PEQ_FACTORY = [63, 125, 250, 500, 1000, 2000, 4000, 8000].map((freq) => ({ freq, gain: 0, q: 1 }))
/** FX racks 1-4 in a new console (TODO(verify) the DM7's factory rack). */
export const FACTORY_FX = ['HD Hall', 'HD Plate', 'Stereo Delay', 'Chorus']

export const fxDefaults = (type: string): number[] => (FX_TYPES[type]?.params ?? []).map((p) => p.def)

export function setFxType(d: Draft<Dm7State>, r: number, type: string): void {
  const f = d.rack.fx[r]
  if (!f || (type && !FX_TYPES[type])) return
  f.type = type
  f.params = type ? fxDefaults(type) : [0, 0, 0, 0, 0, 0]
}

export function premiumParams(p: PremiumRack): PremiumParams {
  try {
    const v = JSON.parse(p.params) as unknown
    return v && typeof v === 'object' ? (v as PremiumParams) : {}
  } catch {
    return {}
  }
}

export function setPremiumType(d: Draft<Dm7State>, r: number, type: string): void {
  const p = d.rack.premium[r]
  if (!p) return
  const known = PREMIUM_NAMES.includes(type)
  p.type = known ? type : ''
  p.params = !known ? '{}' : JSON.stringify(type === 'DaNSe' ? danseDefaults() : PM_PARAMS[type] ? Object.fromEntries(PM_PARAMS[type].map((x) => [x.name, x.def])) : createPremiumUnit(type as PremiumType))
}

/** The knobs and switches a Premium processor shows. */
export const premiumKnobs = (type: string): string[] =>
  type === 'DaNSe' ? DANSE_PARAMS.map((p) => p.name) : (PM_PARAMS[type] ?? PREMIUM_PARAMS[type as PremiumType]?.filter((p) => p.mount !== 'STEREO' && !LEFT_OUT.test(p.name)) ?? []).map((p) => p.name)

/** The processors on a channel, in its insert chain's order (A-D). */
export const insertsOf = (s: Dm7State, ch: number): number[] => s.rack.premium.flatMap((p, r) => (p.type && p.ch === ch ? [r] : []))

/** The Insert field of rack r: the next channel along (-1 none) with a free insert. */
export function stepPremiumCh(d: Draft<Dm7State>, r: number, n: 1 | -1): void {
  const p = d.rack.premium[r]
  const used = (ch: number) => d.rack.premium.filter((x, k) => k !== r && x.type && x.ch === ch).length
  const count = d.channels.length + 1
  do p.ch = ((p.ch + 1 + n + count) % count) - 1
  while (p.ch >= 0 && used(p.ch) >= INSERTS)
}

export function premiumText(p: PremiumRack, name: string): string {
  if (p.type === 'DaNSe') return formatDanse(premiumParams(p) as Record<string, number>, name)
  const own = PM_PARAMS[p.type]?.find((x) => x.name === name)
  if (own) {
    const v = premiumParams(p)[name] ?? own.def
    return typeof v === 'number' && own.spec.kind === 'num' && own.spec.unit === ':1' ? `${v.toFixed(1)}:1` : formatParam(own.spec, v)
  }
  return p.type ? formatPremium(p.type as PremiumType, premiumParams(p), name) : ''
}

/** One FX parameter n detents along (log parameters in 1/24 octave steps). */
export function stepFx(spec: FxParam, v: number, n: number): number {
  const next = spec.log ? v * Math.pow(2, n / 24) : v + n * (spec.step ?? (spec.max - spec.min) / 100)
  const r = Math.min(spec.max, Math.max(spec.min, next))
  return Math.round(r * 100) / 100
}

/** TOUCH AND TURN on a rack parameter: fx{r}p{k}, geq{r}b{k} or pr{r}:{name}. Returns false for other ids. */
export function turnRack(d: Draft<Dm7State>, id: string, n: number): boolean {
  const fx = /^fx(\d+)p(\d)$/.exec(id)
  if (fx) {
    const f = d.rack.fx[+fx[1]]
    const spec = f && FX_TYPES[f.type]?.params[+fx[2]]
    if (spec) f.params[+fx[2]] = stepFx(spec, f.params[+fx[2]], n)
    return true
  }
  const geq = /^geq(\d+)b(\d+)$/.exec(id)
  if (geq) {
    const g = d.rack.geq[+geq[1]]
    const k = +geq[2]
    if (g && k < GEQ_BANDS) g.bands[k] = Math.min(15, Math.max(-15, Math.round((g.bands[k] + n * 0.5) * 2) / 2))
    return true
  }
  const peq = /^peq(\d+)(?:b(\d)([fgq])|att)$/.exec(id)
  if (peq) {
    const g = d.rack.geq[+peq[1]]
    if (!g) return true
    if (!peq[2]) {
      g.att = Math.min(0, Math.max(-96, g.att + n * 0.5))
      return true
    }
    const b = g.peq[+peq[2]]
    if (!b) return true
    if (peq[3] === 'g') b.gain = Math.min(18, Math.max(-18, Math.round((b.gain + n * 0.5) * 2) / 2))
    else if (peq[3] === 'f') b.freq = Math.round(Math.min(20000, Math.max(20, b.freq * Math.pow(2, n / 24))) * 10) / 10
    else b.q = Math.round(Math.min(16, Math.max(0.1, b.q * Math.pow(2, n / 12))) * 100) / 100
    return true
  }
  const pr = /^pr(\d+):(.+)$/.exec(id)
  if (pr) {
    const p = d.rack.premium[+pr[1]]
    if (p?.type) {
      const u = premiumParams(p)
      if (p.type === 'DaNSe') turnDanse(u as Record<string, number>, pr[2], n)
      else if (PM_PARAMS[p.type]) {
        const x = PM_PARAMS[p.type].find((q) => q.name === pr[2])
        if (x) u[x.name] = turnParam(x.spec, u[x.name] ?? x.def, n, false)
      } else turnPremium(p.type as PremiumType, u, pr[2], n, false)
      p.params = JSON.stringify(u)
    }
    return true
  }
  return false
}

/** GEQ targets: -1 none, 0-47 MIX 1-48, 48 STEREO, 49-60 MATRIX 1-12. */
export const GEQ_TARGETS = 61
export function geqTargetName(t: number): string {
  if (t < 0) return '----'
  if (t < 48) return `MIX ${t + 1}`
  if (t === 48) return 'STEREO'
  return `MATRIX ${t - 48}`
}

/** Switches EQ rack `r` between the 31-band GEQ and the 8-band PEQ (RM p.247 EQ selection buttons). */
export function setEqKind(d: Draft<Dm7State>, r: number, kind: 'GEQ' | 'PEQ'): void {
  const g = d.rack.geq[r]
  if (g) g.kind = kind
}
