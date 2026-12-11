// CUE and MONITOR signals (OM p64 Block Diagram "CUE / STEREO MONITOR", RM p102-113), as linear
// gains from each input of an I/O device, built on the bus feeds of signalPath.ts.
//
//   CUE L/R bus  ← every cued channel or DCA, at the group's cue point and trim (RM p112)
//   CUE OUT L/R  ← CUE L/R × CUE LEVEL × CUE OUTPUT (RM p112)
//   MONITOR L/R/C ← MONITOR SELECT source (RM p105-106), MONO MONITOR
//   PHONES L/R   ← CUE while a cue is on, else MONITOR (CUE LOGIC); × MONITOR FADER with PHONES
//                  LEVEL LINK (RM p103)
//   MONITOR OUT L/R/C ← CUE (with CUE INTERRUPTION) or MONITOR, × DIMMER × MONITOR FADER × ON
//
// The OTHER cue group (RM p110): KEY IN CUE hears the processor's KEY IN SOURCE (RM p62), EFFECT and
// PREMIUM RACK CUE the rack's output (RM p141, p146). MONITOR SOURCE OMNI hears the OMNI IN jacks;
// PLAYBACK OUT has no signal on this site.

import { omniColumnOf, type Source } from './sourceBasis'
import type { ConsoleState } from './console'
import { stepToDb } from './fader'
import { activeCueGroup } from './monitor'
import { hasKeyIn } from './dynamics'
import { INPUT_IDS, MONO_BUS_ID, OUTPUT_IDS } from './ids'
import { insertBefore, insertPasses } from './insert'
import { rackOutRow, rackProcFeeds } from './rackPath'
import { rackSlotIndex } from './rackProc'
import { NODE_IDS, zeroRow } from './consoleSources'
import { busFeeds, busRow, channelRow, isBus, inputChannelGain, outputStage, postDigitalGain, stereoSide, type BusFeeds } from './signalPath'
import { dcaLevelDb } from './groups'
import { toStereoGains } from './stereo'

const dbToLinear = (db: number) => (db === -Infinity ? 0 : Math.pow(10, db / 20))

type Row = number[]
export interface MonitorFeeds {
  cue: [Row, Row]
  cueOut: [Row, Row]
  monitor: [Row, Row, Row]
  phones: [Row, Row]
  monitorOut: [Row, Row, Row]
  /** A cue is on: PHONES (and MONITOR OUT with CUE INTERRUPTION) carry the cue. */
  cueActive: boolean
}

const zero = (n: number): Row => zeroRow(n)
const addScaled = (to: Row, from: Row, k: number) => {
  if (k !== 0) from.forEach((f, i) => (to[i] += f * k))
}
const scaled = (from: Row, k: number): Row => from.map((f) => f * k)

/**
 * Which cue sides a channel feeds: a side of a stereo signal (ST IN, STEREO, a STEREO MIX/MATRIX
 * pair) only its own side, a mono channel both sides. TODO(verify): a mono PFL/AFL cue at unity on
 * both sides.
 */
function cueSides(c: ConsoleState, id: string): [number, number] {
  const side = stereoSide(c, id)
  return side === 'L' ? [1, 0] : side === 'R' ? [0, 1] : [1, 1]
}

/** Input channel cue gains to CUE L/R (RM p112 INPUT CUE: PFL, AFL, POST PAN). */
function inputCue(c: ConsoleState, id: string, point: 'PFL' | 'AFL' | 'POST PAN' | 'PRE PAN', trimDb: number, dcaUnity = false): [number, number] {
  const ch = c.channels[id]
  let g: number
  if (point === 'PFL') g = insertBefore(ch, 'PRE FADER') && !insertPasses(c, id) ? 0 : postDigitalGain(c, id)
  else {
    g = inputChannelGain(c, id)
    // DCA UNITY: as if every DCA master were at 0 dB (RM p112)
    if (dcaUnity && g !== 0) g /= dbToLinear(dcaLevelDb(c, id))
  }
  g *= dbToLinear(trimDb)
  if (point === 'POST PAN') {
    // POST PAN does not carry the MONO bus of an LCR channel (RM p112 NOTE)
    const to = toStereoGains(ch, stereoSide(c, id))
    return [g * to.l, g * to.r]
  }
  const [l, r] = cueSides(c, id)
  return [g * l, g * r]
}

/** CUE L/R bus: the cued channels of the active cue group (RM p109-112). */
export function cueFeeds(c: ConsoleState, device: Source, inputs: number, feeds: BusFeeds): [Row, Row] {
  const L = zero(inputs)
  const R = zero(inputs)
  const cue = c.monitor.cue
  const fromInput = (id: string, [l, r]: [number, number]) => {
    if (l === 0 && r === 0) return
    // every input cue point (PFL = PRE FADER, AFL, PRE/POST PAN) comes after the EQ
    channelRow(c, feeds, id, device, inputs, 'POST EQ')?.forEach((f, i) => {
      L[i] += f * l
      R[i] += f * r
    })
  }
  const group = activeCueGroup(c)
  if (group === 'input')
    for (const id of INPUT_IDS) if (c.channels[id].cue) fromInput(id, inputCue(c, id, cue.input, cue.input === 'PFL' ? cue.inputTrim : 0))
  if (group === 'dca') {
    const cued = c.dcas.map((d) => d.cue)
    for (const id of INPUT_IDS)
      if (c.channels[id].dca.some((on, g) => on && cued[g])) fromInput(id, inputCue(c, id, cue.dca === 'PRE PAN' ? 'PRE PAN' : 'POST PAN', cue.dcaTrim, cue.dcaUnity))
  }
  if (group === 'output')
    for (const id of OUTPUT_IDS) {
      if (!c.channels[id].cue) continue
      const s = outputStage(c, id)
      const g = cue.output === 'PFL' ? s.preFader * dbToLinear(cue.outputTrim) : s.postOn
      const [l, r] = cueSides(c, id)
      const out = busRow(feeds, id, inputs, 'POST EQ')
      addScaled(L, out, g * l)
      addScaled(R, out, g * r)
    }
  if (group === 'other' && cue.other) {
    for (const [row, l, r] of otherCue(c, device, inputs, feeds, cue.other)) {
      addScaled(L, row, l)
      addScaled(R, row, r)
    }
  }
  return [L, R]
}

/**
 * What the OTHER cue hears, as rows with their L/R gains. KEY IN CUE: the KEY IN SOURCE of the
 * processor, SELF PRE EQ, SELF POST EQ or another channel's / MIX's POST EQ (RM p62), on both sides.
 * The KEY IN FILTER is applied after the mix (keyInCueFilter, a filter on the cue taps). EFFECT CUE: the rack's L/R outputs
 * (RM p141). PREMIUM RACK CUE: L/R of a STEREO rack, the unit's own side (A = L, B = R) of a DUAL
 * one on both sides (RM p146).
 */
function otherCue(c: ConsoleState, device: Source, inputs: number, feeds: BusFeeds, other: { id: string; d: 0 | 1 }): [Row, number, number][] {
  // Dynamic EQ SIDECHAIN CUE (RM p150): the unit's input (both sides of a STEREO mount), heard
  // through the band's sidechain filter (keyInCueFilter)
  const sc = /^PR(\d+)SC([12])$/.exec(other.id)
  if (sc) {
    const n = Number(sc[1])
    const r = c.racks.premium[n - 1]
    if (!r || r.module !== 'Dynamic EQ') return []
    const rows = rackProcFeeds(c, device, inputs, feeds)[rackSlotIndex('premium', n)] ?? [null, null]
    const pick = r.mount === 'STEREO' ? [rows[0], rows[1]] : [rows[other.d]]
    return pick.filter((x): x is Row => !!x).map((row) => [row, 1 / pick.length, 1 / pick.length])
  }
  const rack = /^(FX|PR)(\d+)$/.exec(other.id)
  if (rack) {
    const n = Number(rack[2])
    const out = (s: 'L' | 'R') => rackOutRow(c, device, inputs, feeds, `${rack[1]}${n}${s}`)
    if (rack[1] === 'FX' || c.racks.premium[n - 1]?.mount === 'STEREO') return [[out('L'), 1, 0], [out('R'), 0, 1]]
    return [[out(other.d === 0 ? 'L' : 'R'), 1, 1]]
  }
  const ch = c.channels[other.id]
  const keyIn = ch?.dynamics[other.d]?.keyIn
  if (!keyIn) return []
  const self = keyIn === 'SELF PRE EQ' || keyIn === 'SELF POST EQ' || !NODE_IDS.includes(keyIn)
  const id = self ? other.id : keyIn
  const point = keyIn === 'SELF PRE EQ' ? 'PRE EQ' : 'POST EQ'
  const row = isBus(id) ? busRow(feeds, id, inputs, point) : channelRow(c, feeds, id, device, inputs, point)
  return row ? [[row, 1, 1]] : []
}

/**
 * The KEY IN FILTER the KEY IN CUE hears through (RM p62: the cue monitors the key signal the
 * processor detects, after its filter), or null. The mixer filters the cue taps with it.
 */
export function keyInCueFilter(c: ConsoleState): { type: 'HPF' | 'BPF' | 'LPF'; freq: number; q: number } | null {
  if (activeCueGroup(c) !== 'other') return null
  const o = c.monitor.cue.other
  const sc = o && /^PR(\d+)SC([12])$/.exec(o.id)
  if (sc) {
    const r = c.racks.premium[Number(sc[1]) - 1]
    const u = r?.units[r.mount === 'STEREO' ? 0 : o.d]
    if (!u || r.module !== 'Dynamic EQ') return null
    const b = sc[2]
    const t = u[`${b} TYPE`]
    const freq = Number(u[`${b} FREQUENCY`]) || 1000
    return t === 'Low Shelf' ? { type: 'LPF', freq, q: Math.SQRT1_2 } : t === 'Hi Shelf' ? { type: 'HPF', freq, q: Math.SQRT1_2 } : { type: 'BPF', freq, q: Number(u[`${b} Q`]) || 5 }
  }
  if (!o || /^(FX|PR)\d/.test(o.id)) return null
  const d = c.channels[o.id]?.dynamics[o.d]
  if (!d || !hasKeyIn(d.type) || !d.keyFilter.type) return null
  return { type: d.keyFilter.type, freq: d.keyFilter.freq, q: d.keyFilter.q }
}

/** The output of a bus channel (POST ON) as a row. */
const busOut = (c: ConsoleState, feeds: BusFeeds, inputs: number, id: string) => scaled(busRow(feeds, id, inputs, 'POST EQ'), outputStage(c, id).postOn)

/**
 * MONITOR L/R/C from the MONITOR SELECT source (RM p105-106). DEFINE mixes up to eight sources;
 * a mono bus feeds both sides. TODO(verify): MONO source on L and R; DEFINE side rules; MONO
 * MONITOR as (L + R) / 2.
 */
export function monitorSourceFeeds(c: ConsoleState, inputs: number, feeds: BusFeeds, device: Source = 1): [Row, Row, Row] {
  const L = zero(inputs)
  const R = zero(inputs)
  const C = zero(inputs)
  const add = (id: string, l: number, r: number) => {
    const out = busOut(c, feeds, inputs, id)
    addScaled(L, out, l)
    addScaled(R, out, r)
  }
  // OMNI 1-2 … 7-8: the odd jack on L, the even one on R (RM p105)
  const omni = (src: string) => {
    const o = /^OMNI(\d)(\d)$/.exec(src)
    if (!o) return false
    const [l, r] = [omniColumnOf(device, Number(o[1])), omniColumnOf(device, Number(o[2]))]
    if (l >= 0) L[l] += 1
    if (r >= 0) R[r] += 1
    return true
  }
  const m = c.monitor.monitor
  switch (m.source) {
    case 'STEREO':
      add('STL', 1, 0)
      add('STR', 0, 1)
      break
    case 'MONO':
      add(MONO_BUS_ID, 1, 1)
      break
    case 'LCR':
      add('STL', 1, 0)
      add('STR', 0, 1)
      addScaled(C, busOut(c, feeds, inputs, MONO_BUS_ID), 1)
      break
    case 'DEFINE':
      for (const src of m.define) {
        if (src === 'STEREO') {
          add('STL', 1, 0)
          add('STR', 0, 1)
        } else if (src === 'MONO') add(MONO_BUS_ID, 1, 1)
        else if (omni(src)) continue
        else if (feeds[src]) {
          const [l, r] = cueSides(c, src)
          add(src, l, r)
        }
      }
      break
    default: // OMNI IN pairs; PLAYBACK OUT has no signal on this site
      omni(m.source)
  }
  if (m.mono) {
    const sum = L.map((l, i) => (l + R[i]) / 2)
    return [sum, [...sum], C]
  }
  return [L, R, C]
}

/** Every CUE and MONITOR signal of the console; `monitorLevel` is the MONITOR LEVEL knob's gain (RM p103). */
export function monitorFeeds(c: ConsoleState, device: Source, inputs: number, feeds: BusFeeds = busFeeds(c, device, inputs), monitorLevel = 1): MonitorFeeds {
  const cue = cueFeeds(c, device, inputs, feeds)
  const cueActive = activeCueGroup(c) !== null
  const cs = c.monitor.cue
  const cueOutGain = cs.outputOn ? dbToLinear(stepToDb(cs.level)) : 0
  const cueOut: [Row, Row] = [scaled(cue[0], cueOutGain), scaled(cue[1], cueOutGain)]
  const monitor = monitorSourceFeeds(c, inputs, feeds, device)
  const m = c.monitor.monitor
  // MONITOR FADER in series with the MONITOR LEVEL knob (RM p103)
  const fader = dbToLinear(stepToDb(m.fader)) * monitorLevel
  // CUE LOGIC: PHONES always carry the cue; MONITOR OUT only with CUE INTERRUPTION (RM p103)
  const phonesSrc: [Row, Row] = cueActive ? cue : [monitor[0], monitor[1]]
  const phonesGain = m.phonesLink ? fader : 1
  const phones: [Row, Row] = [scaled(phonesSrc[0], phonesGain), scaled(phonesSrc[1], phonesGain)]
  const outSrc: [Row, Row, Row] = cueActive && m.cueInterruption ? [cue[0], cue[1], zero(inputs)] : monitor
  // DIMMER, switched by MONITOR DIMM ON and by TALKBACK ON (OM p64; TALKBACK DIMMER, RM p105), on
  // MONITOR OUT only. TODO(verify): with both on, the deeper one.
  const dimDb = Math.min(m.dimmerOn ? m.dimmer : 0, c.monitor.talkback.on ? m.talkbackDimmer : 0)
  const outGain = m.output ? fader * dbToLinear(dimDb) : 0
  const monitorOut: [Row, Row, Row] = [scaled(outSrc[0], outGain), scaled(outSrc[1], outGain), scaled(outSrc[2], outGain)]
  return { cue, cueOut, monitor, phones, monitorOut, cueActive }
}

/** Output port sources of the monitor section (patch.ts MONITOR_SOURCES). */
export function monitorSourceRow(f: MonitorFeeds, source: string): Row | undefined {
  switch (source) {
    case 'MONIL':
      return f.monitorOut[0]
    case 'MONIR':
      return f.monitorOut[1]
    case 'MONIC':
      return f.monitorOut[2]
    case 'CUEL':
      return f.cueOut[0]
    case 'CUER':
      return f.cueOut[1]
  }
  return undefined
}
