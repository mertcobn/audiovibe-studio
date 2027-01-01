// The DM7's racks (RM p.245-250; plug-in list p.350): FX Rack 1-16 (fed from a MIX, returned into
// STEREO), Premium Rack (CL5's processors as a channel insert) and EQ Rack 1-16 (31-band GEQ on a MIX,
// STEREO or MATRIX). Parameters turn with TOUCH AND TURN (`turnRack`, ids fx{r}p{k}, geq{r}b{k}, pr{r}:{name}, tempo{n}).

import type { Draft } from 'immer'
import { createPremiumUnit, PREMIUM_PARAMS, turnPremium, formatPremium, type PremiumParams } from '@audiovibe/cl5/model/premium'
import { formatParam, NOTE_VALUES, syncValue, turnParam } from '@audiovibe/cl5/model/effect'
import { plugParams, plugType, type PlugParam } from '@audiovibe/pm7/model/plugins'
import type { PremiumType } from '@audiovibe/cl5/model/rack'
import type { Dm7State, PremiumRack } from './state'
import { clearCue } from './cue'
import { FX_TYPES, fxDefaults, stepFx, syncFx } from './fxTypes'
import { DANSE_PARAMS, danseDefaults, formatDanse, turnDanse } from './danse'

export * from './fxTypes'
export const FX_RACKS = 16
export const GEQ_RACKS = 16
export const GEQ_BANDS = 31
export const GEQ_HZ = [20, 25, 31.5, 40, 50, 63, 80, 100, 125, 160, 200, 250, 315, 400, 500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3150, 4000, 5000, 6300, 8000, 10000, 12500, 16000, 20000]
export const PREMIUM_SLOTS = 64
/** Inserts a channel takes, A-D (RM p.259). */
export const INSERTS = 4
/** Processors the RIVAGE PM has too (packages/devices/pm7): the DM7's name and the PM's. */
const PM_TYPES: Record<string, string> = {
  'Vintage Phaser': 'Vintage Phaser', 'HQ. Pitch': 'HQ.Pitch', Equalizer601: 'Equalizer601', 'Dynamic EQ4': 'DynamicEQ4', 'Portico 5045': 'Portico5045', Comp276: 'Comp276', MBC4: 'MBC4', 'Analog Delay': 'Analog Delay',
}
/** Their knobs have nothing to turn: the CUE of a sidechain or band is not on the site, only that of a KEY IN. */
const LEFT_OUT = /(?<!KEY IN )CUE$|^METER/
const PM_PARAMS: Record<string, PlugParam[]> = Object.fromEntries(Object.entries(PM_TYPES).map(([name, pm]) => [name, plugParams(plugType(pm)!, 'DUAL').filter((p) => !LEFT_OUT.test(p.name))]))
/** The CL5's Premium processors, the RIVAGE PM's and the DM7's own DaNSe (RM p.350, 456). */
export const PREMIUM_NAMES: string[] = [...(Object.keys(PREMIUM_PARAMS) as PremiumType[]), ...Object.keys(PM_TYPES), 'DaNSe']
export const PEQ_BANDS = 8
/** An 8-band PEQ's factory bands (TODO(verify) the DM7's PEQ defaults). */
export const PEQ_FACTORY = [63, 125, 250, 500, 1000, 2000, 4000, 8000].map((freq) => ({ freq, gain: 0, q: 1 }))
/** FX racks 1-4 in a new console (TODO(verify) the DM7's factory rack). */
export const FACTORY_FX = ['HD Hall', 'HD Plate', 'Stereo Delay', 'Chorus']

export function setFxType(d: Draft<Dm7State>, r: number, type: string): void {
  const f = d.rack.fx[r]
  if (!f || (type && !FX_TYPES[type])) return
  f.type = type
  f.params = type ? fxDefaults(type) : [0, 0, 0, 0, 0, 0]
  syncFx(f, d.tempos[f.tempo])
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

/** The inserts after the channels' (RM p.226, p.235): MONITOR A L, R, C, MONITOR B L, R, C, PHONES L, R. */
export const MON_INSERTS = ['MON A L', 'MON A R', 'MON A C', 'MON B L', 'MON B R', 'MON B C', 'PHONES L', 'PHONES R']
export const MON_INSERT0 = 120
export const insertName = (ch: number): string => (ch < 0 ? '----' : ch < MON_INSERT0 ? `CH ${ch + 1}` : MON_INSERTS[ch - MON_INSERT0] ?? '----')

/** The processors on a channel, in its insert chain's order (A-D). */
export const insertsOf = (s: Dm7State, ch: number): number[] => s.rack.premium.flatMap((p, r) => (p.type && p.ch === ch ? [r] : []))

/** The Insert field of rack r: the next channel along (-1 none) with a free insert. */
export function stepPremiumCh(d: Draft<Dm7State>, r: number, n: 1 | -1): void {
  const p = d.rack.premium[r]
  const used = (ch: number) => d.rack.premium.filter((x, k) => k !== r && x.type && x.ch === ch).length
  const count = MON_INSERT0 + MON_INSERTS.length + 1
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

/** TOUCH AND TURN on a rack parameter: fx{r}p{k}, geq{r}b{k} or pr{r}:{name}. Returns false for other ids. */
export function turnRack(d: Draft<Dm7State>, id: string, n: number): boolean {
  const fx = /^fx(\d+)p(\d+)$/.exec(id)
  if (fx) {
    const f = d.rack.fx[+fx[1]]
    const spec = f && FX_TYPES[f.type]?.params[+fx[2]]
    if (spec) {
      f.params[+fx[2]] = stepFx(spec, f.params[+fx[2]], n)
      syncFx(f, d.tempos[f.tempo])
    }
    return true
  }
  const tempo = /^tempo(\d)$/.exec(id)
  if (tempo) {
    setTempo(d, +tempo[1], d.tempos[+tempo[1]] + n)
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
        if (x) turnPlug(d, p, u, x, n)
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

// ---- Tempo (RM p.250, 252, 348): Tempo 1-4, tapped with a USER DEFINED key (p.403)

export const TEMPOS = 4
/** The range is the CL5's (its RM p143): TODO(verify) the DM7's. */
const [BPM_MIN, BPM_MAX] = [20, 300]
/** The parameter of a Premium processor that its NOTE sets. */
const SYNCED: Record<string, string> = { 'Vintage Phaser': 'SPEED', 'HQ. Pitch': 'DELAY', 'Analog Delay': 'DELAY' }
export const premiumHasTempo = (type: string): boolean => type in SYNCED
/** TIME RANGE of the Analog Delay (RM p.445). */
const RANGE_MS: Record<string, [number, number]> = { '1-200': [1, 200], '201-600': [201, 600], '601-1000': [601, 1000] }

function syncPremium(type: string, u: PremiumParams, bpm: number): void {
  const x = PM_PARAMS[type]?.find((q) => q.name === SYNCED[type])
  const note = NOTE_VALUES.find(([n]) => n === (u.NOTE ?? '1/4'))
  if (!x || !note || u.SYNC !== 'ON' || x.spec.kind !== 'num') return
  u[x.name] = Math.min(x.spec.to, Math.max(x.spec.from, syncValue(x.name === 'SPEED' ? 'FREQ' : 'DELAY', note[1], bpm)))
  if (type === 'Analog Delay') u.RANGE = Object.keys(RANGE_MS).find((k) => Number(u.DELAY) <= RANGE_MS[k][1]) ?? '601-1000'
}

/** Turns a knob of a processor the RIVAGE PM has too, and what goes with it. */
function turnPlug(d: Draft<Dm7State>, p: Draft<PremiumRack>, u: PremiumParams, x: PlugParam, n: number): void {
  u[x.name] = turnParam(x.spec, u[x.name] ?? x.def, n, false)
  syncPremium(p.type, u, d.tempos[p.tempo])
  if (p.type === 'Analog Delay' && /^(RANGE|DELAY)$/.test(x.name)) {
    const [lo, hi] = RANGE_MS[String(u.RANGE)]
    u.DELAY = Math.min(hi, Math.max(lo, Number(u.DELAY)))
  }
  // KEY IN CUE is heard alone: every [CUE] key goes off (RM p.67)
  if (x.name.endsWith('KEY IN CUE') && u[x.name] === 'ON') clearCue(d)
}

/** Every rack at its tempo: after a tempo changed, or a scene brought racks back. */
export function syncRacks(d: Draft<Dm7State>): void {
  for (const f of d.rack.fx) syncFx(f, d.tempos[f.tempo])
  for (const p of d.rack.premium) if (premiumHasTempo(p.type)) {
    const u = premiumParams(p)
    syncPremium(p.type, u, d.tempos[p.tempo])
    p.params = JSON.stringify(u)
  }
}

export function setTempo(d: Draft<Dm7State>, n: number, bpm: number): void {
  if (!(n in d.tempos)) return
  d.tempos[n] = Math.round(Math.min(BPM_MAX, Math.max(BPM_MIN, bpm)))
  syncRacks(d)
}

/** The Tempo a rack follows, 1-4. */
export function pickTempo(d: Draft<Dm7State>, u: Draft<{ tempo: number }>, n: number): void {
  u.tempo = (u.tempo + n + TEMPOS) % TEMPOS
  syncRacks(d)
}

/** TAP Tempo: the mean interval of the last taps; a pause or another Tempo starts over, and out of range they count for nothing. */
export function tapTempo(d: Draft<Dm7State>, n: number, now = Date.now()): void {
  const t = d.ui.taps
  const go = t.of === n && now - (t.at.at(-1) ?? -Infinity) <= 60000 / BPM_MIN
  d.ui.taps = { of: n, at: go ? [...t.at, now].slice(-5) : [now] }
  const { at } = d.ui.taps
  const bpm = (60000 * (at.length - 1)) / (at[at.length - 1] - at[0])
  if (bpm >= BPM_MIN && bpm <= BPM_MAX) setTempo(d, n, bpm)
}

// ---- Key In (RM p.252, Key In Source Select screen)

/** Processors with a KEY IN SOURCE (RM p.451). */
export const premiumHasKey = (type: string): boolean => type === 'Dynamic EQ4'
/** `keySrc`: -1 none, 0-119 CH, 120-167 MIX out: the worklet's nodes. */
export const keyName = (k: number): string => (k < 0 ? '----' : k < 120 ? `CH ${k + 1}` : `MIX ${k - 119}`)
