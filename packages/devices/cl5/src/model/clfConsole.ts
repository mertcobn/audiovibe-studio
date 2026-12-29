// The site's console ↔ a CL Editor .CLF file (clf.ts, docs/kaynaklar/cl5-clf-bicimi.md).
// Cell map: Mert's CL Editor samples and show-file-skills by Michael Lewis (MIT,
// github.com/michaelkeithlewis/show-file-skills, docs/kaynaklar/ucuncu-taraf/show-file-skills-LICENSE.txt).
// Only cells whose place is known travel; everything else in a saved file comes from the template (an
// empty CL Editor file), and a loaded file leaves the rest of the site as it is.

import {
  ClfError,
  ClfScene,
  CLF_EQ_BAND_STRIDE as BAND,
  CLF_FIELD as F,
  CLF_INPUTS,
  CLF_MIX_STRIDE,
  CLF_MIX_EQ,
  CLF_MTX_EQ,
  CLF_ST_EQ,
  clfOutToSource,
  sourceToClfOut,
  clfFaderToDb,
  clfFreqToHz,
  clfPatchToPort,
  portToClfPatch,
  currentScene,
  CLF_SCENE_BLOCK,
  CLF_SCENE_SIZE,
  itemData,
  replaceItems,
  sceneTitle,
  setSceneStatus,
  setSceneTitle,
  dbToClfFader,
  fixSceneChecksum,
  hpfIndexToHz,
  hzToClfFreq,
  hzToHpfIndex,
  ladderMs,
  msToLadder,
  sceneChecksumOk,
} from './clf'
import { deepCopy } from './clone'
import { createExtras, snapshotScene, type SceneData } from './scene'
import { CHANNEL_COLORS, type ConsoleState, type EqBand } from './console'
import { headAmpOfPort } from './headamp'
import { CHANNEL_ICONS } from './icons'
import { EQ_FREQ_MAX, EQ_FREQ_MIN, EQ_Q_STEPS } from './eq'
import { dbToStep, stepToDb } from './fader'
import { INPUT_IDS, MATRIX_IDS, MIX_IDS, STEREO_IDS, MONO_BUS_ID } from './ids'
import { DIRECT_OUT_POINTS, INSERT_POINTS } from './insert'
import { keyInBlock, RATIOS, type DynType, type KeyInSource } from './dynamics'

const DYN_TYPES: DynType[] = ['GATE', 'DUCKING', 'COMPRESSOR', 'EXPANDER', 'COMPANDER-H', 'COMPANDER-S', 'DE-ESSER']
const Q_TOP = EQ_Q_STEPS.length - 1
const toFile = (step: number) => dbToClfFader(stepToDb(step))
const toSite = (v: number) => dbToStep(clfFaderToDb(v))
const qIndex = (q: number) => {
  let best = 0
  EQ_Q_STEPS.forEach((x, i) => Math.abs(x - q) < Math.abs(EQ_Q_STEPS[best] - q) && (best = i))
  return Q_TOP - best
}
/** CL Editor shows ladder times with three figures. */
const fig3 = (x: number) => Number(x.toPrecision(3))
const OMNI = 8
const DANTE_PORTS = 64

/** Icon and colour of a channel: codes are the site's list indexes (FORMAT.md 3.3). */
function look(s: ClfScene, ch: { icon: string; color: ConsoleState['channels'][string]['color'] }, iconAt: number, colorAt: number, write: boolean) {
  if (write) {
    s.setU8(iconAt, Math.max(0, CHANNEL_ICONS.indexOf(ch.icon)))
    s.setU8(colorAt, Math.max(0, CHANNEL_COLORS.indexOf(ch.color)))
  } else {
    ch.icon = CHANNEL_ICONS[s.u8(iconAt)] ?? ch.icon
    ch.color = CHANNEL_COLORS[s.u8(colorAt)] ?? ch.color
  }
}
const ST_OUT = [...STEREO_IDS, MONO_BUS_ID]

/** One cell on both sides: `put` writes the site's value into the file, `get` reads the file into the site. */
interface Io {
  s: ClfScene
  c: ConsoleState
  write: boolean
}

function inputs({ s, c, write }: Io) {
  INPUT_IDS.slice(0, CLF_INPUTS).forEach((id, i) => {
    const ch = c.channels[id]
    if (!ch) return
    const mask = (o: number, get: () => boolean, set: (v: boolean) => void) => (write ? s.setBit(o, i, get()) : set(s.bit(o, i)))
    mask(F.on, () => ch.on, (v) => (ch.on = v))
    if (write) {
      s.setI8(F.pan + i, ch.pan)
      s.setU16(F.fader + 2 * i, toFile(ch.fader))
      s.setName(F.nameA, 96, i, ch.name)
      s.setU8(F.insertPoint + i, Math.max(0, INSERT_POINTS.indexOf(ch.insertPoint)))
      s.setU8(F.directPoint + i, Math.max(0, DIRECT_OUT_POINTS.indexOf(ch.directOutPoint)))
      s.setU16(F.directLevel + 2 * i, toFile(ch.directOutLevel))
      s.setU16(F.delayTime + 2 * i, ch.delay.ms * 100)
      s.setI16(F.att + 2 * i, ch.eq.att * 10)
      s.setU8(F.hpfFreq + i, hzToHpfIndex(ch.hpf.freq))
    } else {
      ch.pan = s.i8(F.pan + i)
      ch.fader = toSite(s.u16(F.fader + 2 * i))
      ch.name = s.name(F.nameA, 96, i)
      ch.insertPoint = INSERT_POINTS[s.u8(F.insertPoint + i)] ?? ch.insertPoint
      ch.directOutPoint = DIRECT_OUT_POINTS[s.u8(F.directPoint + i)] ?? ch.directOutPoint
      ch.directOutLevel = toSite(s.u16(F.directLevel + 2 * i))
      ch.delay.ms = s.u16(F.delayTime + 2 * i) / 100
      ch.eq.att = s.i16(F.att + 2 * i) / 10
      ch.hpf.freq = hpfIndexToHz(s.u8(F.hpfFreq + i))
    }
    look(s, ch, F.inIcon + i, F.inColor + i, write)
    if (write) {
      const code = portToClfPatch(c.patch.input[id] ?? null)
      if (code !== null) s.setU8(F.inPatch + i, code)
    } else {
      const port = clfPatchToPort(s.u8(F.inPatch + i))
      if (port !== undefined) c.patch.input[id] = port
    }
    mask(F.insertOn, () => ch.insertOn, (v) => (ch.insertOn = v))
    mask(F.directOn, () => ch.directOutOn, (v) => (ch.directOutOn = v))
    mask(F.delayOn, () => ch.delay.on, (v) => (ch.delay.on = v))
    mask(F.hpfOn, () => ch.hpf.on, (v) => (ch.hpf.on = v))
    mask(F.eqOn, () => ch.eq.on, (v) => (ch.eq.on = v))
    eq(s, ch.eq.bands, i, write)
    dynamics(s, ch.dynamics, i, write)
    keyIn(s, id, ch.dynamics, i, write)
    mask(F.lcr, () => ch.lcr, (v) => (ch.lcr = v))
    mask(F.toSt, () => ch.toStereo, (v) => (ch.toStereo = v))
    mask(F.toMono, () => ch.toMono, (v) => (ch.toMono = v))
    for (let m = 0; m < MIX_IDS.length; m++) {
      const send = ch.sends[m]
      if (!send) continue
      const base = F.send + CLF_MIX_STRIDE * m
      mask(base, () => send.on, (v) => (send.on = v))
      mask(base + 12, () => send.pre, (v) => (send.pre = v))
      if (write) s.setU16(base + 24 + 2 * i, toFile(send.level))
      else send.level = toSite(s.u16(base + 24 + 2 * i))
    }
    ch.dca.forEach((_, d) => mask(F.dcaAssign + 12 * d, () => ch.dca[d], (v) => (ch.dca[d] = v)))
    ch.mute.forEach((_, g) => mask(F.muteAssign + 12 * g, () => ch.mute[g], (v) => (ch.mute[g] = v)))
  })
}

function eq(s: ClfScene, bands: EqBand[], i: number, write: boolean) {
  bands.forEach((band, k) => {
    const f = 3 - k // the site counts HIGH … LOW, the file LOW … HIGH
    const g = F.eqGain + BAND * f + 2 * i
    const fr = F.eqFreq + BAND * f + i
    const q = F.eqQ + BAND * f + i
    if (write) {
      s.setI16(g, Math.max(-18, Math.min(18, band.gain)) * 10)
      s.setU8(fr, hzToClfFreq(band.freq))
      s.setU8(q, qIndex(band.q))
    } else {
      band.gain = s.i16(g) / 10
      band.freq = Math.max(EQ_FREQ_MIN, Math.min(EQ_FREQ_MAX, clfFreqToHz(s.u8(fr))))
      band.q = EQ_Q_STEPS[Math.max(0, Math.min(Q_TOP, Q_TOP - s.u8(q)))]
    }
  })
  // LOW and HIGH band type: 0 PEQ, 1 shelf (LPF and HPF are not mapped yet)
  const shelf = (k: number, o: number, type: 'lshelf' | 'hshelf') => {
    const band = bands[k]
    if (!band) return
    if (write) s.setU8(o + i, band.type === type ? 1 : 0)
    else if (band.type === 'peak' || band.type === type) band.type = s.u8(o + i) === 1 ? type : 'peak'
  }
  shelf(3, F.eqLowType, 'lshelf')
  const high = bands[0]
  if (!high) return
  if (write) s.setU8(F.eqHighType + i, high.type === 'hshelf' ? 1 : high.type === 'lpf' ? 2 : 0)
  else high.type = (['peak', 'hshelf', 'lpf'] as const)[s.u8(F.eqHighType + i)] ?? high.type
}

function keyIn(s: ClfScene, id: string, dyns: ConsoleState['channels'][string]['dynamics'], i: number, write: boolean) {
  const block = keyInBlock(id)
  const toCode = (k: KeyInSource) => {
    if (k === 'SELF PRE EQ') return 0
    if (k === 'SELF POST EQ') return 1
    const mix = /^MIX(2[1-4])$/.exec(k)
    if (mix) return Number(mix[1]) - 19
    const n = block.indexOf(k)
    return n >= 0 ? 6 + n : 0
  }
  const fromCode = (v: number): KeyInSource => (v === 0 ? 'SELF PRE EQ' : v === 1 ? 'SELF POST EQ' : v <= 5 ? `MIX${v + 19}` : (block[v - 6] ?? 'SELF PRE EQ'))
  ;[F.dyn1KeyIn, F.dyn2KeyIn].forEach((o, d) => {
    if (write) s.setU8(o + i, toCode(dyns[d].keyIn))
    else dyns[d].keyIn = fromCode(s.u8(o + i))
  })
}

function dynamics(s: ClfScene, [d1, d2]: ConsoleState['channels'][string]['dynamics'], i: number, write: boolean) {
  if (write) {
    s.setBit(F.dyn1On, i, d1.on)
    s.setU8(F.dyn1Type + i, Math.max(0, DYN_TYPES.indexOf(d1.type)))
    s.setU8(F.dyn1Attack + i, d1.attack)
    if (Number.isFinite(d1.range)) s.setI8(F.dyn1Range + i, d1.range)
    s.setU8(F.dyn1Hold + i, msToLadder(d1.hold, false))
    s.setU8(F.dyn1Decay + i, msToLadder(d1.decay, true))
    s.setI16(F.dyn1Threshold + 2 * i, d1.threshold * 10)
    s.setI16(F.dyn2Threshold + 2 * i, d2.threshold * 10)
    s.setU8(F.dyn2Attack + i, d2.attack)
    s.setU8(F.dyn2Release + i, msToLadder(d2.release, true))
    s.setU8(F.dyn2Ratio + i, d2.ratio)
    s.setBit(F.dyn2On, i, d2.on)
    s.setU8(F.dyn2Type + i, Math.max(0, DYN_TYPES.indexOf(d2.type)))
    s.setU8(F.dyn2Gain + i, d2.outGain * 10)
    s.setU8(F.dyn2Knee + i, d2.knee)
  } else {
    d1.on = s.bit(F.dyn1On, i)
    d1.type = DYN_TYPES[s.u8(F.dyn1Type + i)] ?? d1.type
    d1.attack = s.u8(F.dyn1Attack + i)
    d1.range = s.i8(F.dyn1Range + i)
    d1.hold = fig3(ladderMs(s.u8(F.dyn1Hold + i), false))
    d1.decay = fig3(ladderMs(s.u8(F.dyn1Decay + i), true))
    d1.threshold = s.i16(F.dyn1Threshold + 2 * i) / 10
    d2.threshold = s.i16(F.dyn2Threshold + 2 * i) / 10
    d2.attack = s.u8(F.dyn2Attack + i)
    d2.release = fig3(ladderMs(s.u8(F.dyn2Release + i), true))
    d2.ratio = Math.min(RATIOS.length - 1, s.u8(F.dyn2Ratio + i))
    d2.on = s.bit(F.dyn2On, i)
    d2.type = DYN_TYPES[s.u8(F.dyn2Type + i)] ?? d2.type
    d2.outGain = s.u8(F.dyn2Gain + i) / 10
    d2.knee = s.u8(F.dyn2Knee + i)
  }
}

type Ch = ConsoleState['channels'][string]
interface CompCells { attack: number; release: number; ratio: number; gain: number; knee: number; threshold: number }

/** Output compressor (site: dynamics[0]); `n` is the strip index, `w` the width of the i16 cells (1 per strip). */
function outComp(s: ClfScene, ch: Ch, at: CompCells, n: number, write: boolean, step = 1) {
  const d = ch.dynamics[0]
  if (write) {
    s.setU8(at.attack + n * step, d.attack)
    s.setU8(at.release + n * step, msToLadder(d.release, true))
    s.setU8(at.ratio + n * step, d.ratio)
    s.setU8(at.gain + n * step, d.outGain * 10)
    s.setU8(at.knee + n * step, d.knee)
    s.setI16(at.threshold + 2 * n * step, d.threshold * 10)
  } else {
    d.attack = s.u8(at.attack + n * step)
    d.release = fig3(ladderMs(s.u8(at.release + n * step), true))
    d.ratio = Math.min(RATIOS.length - 1, s.u8(at.ratio + n * step))
    d.outGain = s.u8(at.gain + n * step) / 10
    d.knee = s.u8(at.knee + n * step)
    d.threshold = s.i16(at.threshold + 2 * n * step) / 10
  }
}

/** Output EQ bands: cells per band LOW … HIGH; the site counts HIGH … LOW. */
function outEq(s: ClfScene, ch: Ch, cells: { q: number[]; f: number[]; g: number[] }, n: number, write: boolean) {
  ch.eq.bands.forEach((band, k) => {
    const b = 3 - k
    if (write) {
      s.setU8(cells.q[b] + n, qIndex(band.q))
      s.setU8(cells.f[b] + n, hzToClfFreq(band.freq))
      s.setI16(cells.g[b] + 2 * n, Math.max(-18, Math.min(18, band.gain)) * 10)
    } else {
      band.q = EQ_Q_STEPS[Math.max(0, Math.min(Q_TOP, Q_TOP - s.u8(cells.q[b] + n)))]
      band.freq = Math.max(EQ_FREQ_MIN, Math.min(EQ_FREQ_MAX, clfFreqToHz(s.u8(cells.f[b] + n))))
      band.gain = s.i16(cells.g[b] + 2 * n) / 10
    }
  })
}

/** Sends from a mix or ST strip to the matrices: per matrix ON and PRE bits, then levels at the next even byte. */
function toMatrix(s: ClfScene, ch: Ch, start: number, maskBytes: number, count: number, n: number, write: boolean) {
  let p = start
  for (let t = 0; t < MATRIX_IDS.length; t++) {
    const on = p
    const pre = p + maskBytes
    const lv = (pre + maskBytes + 1) & ~1
    const send = ch.sends[t]
    if (send) {
      if (write) {
        s.setBit(on, n, send.on)
        s.setBit(pre, n, send.pre)
        s.setU16(lv + 2 * n, toFile(send.level))
      } else {
        send.on = s.bit(on, n)
        send.pre = s.bit(pre, n)
        send.level = toSite(s.u16(lv + 2 * n))
      }
    }
    p = lv + 2 * count
  }
}

function outPatch({ s, c, write }: Io) {
  const port = (name: string, at: number) => {
    if (write) {
      const code = sourceToClfOut(c.patch.output[name] ?? null)
      if (code !== null) s.setU16(at, code)
    } else {
      const src = clfOutToSource(s.u16(at))
      if (src !== undefined && name in c.patch.output) c.patch.output[name] = src
    }
  }
  for (let n = 1; n <= 8; n++) port(`OMNIOUT${n}`, F.outOmni + 2 * (n - 1))
  for (let n = 1; n <= 64; n++) port(`DANTE${n}`, F.outDante + 2 * (n - 1))
  for (let sl = 1; sl <= 3; sl++) for (let n = 1; n <= 16; n++) port(`SLOT${sl}-${n}`, F.outSlot + 2 * ((n - 1) * 3 + sl - 1))
  for (let n = 1; n <= 8; n++) port(`FXIN${n}L`, F.outFxInL + 2 * (n - 1))
  ;['DIGOUTL', 'DIGOUTR', 'RECINL', 'RECINR'].forEach((name, k) => port(name, F.outDigRec + 2 * k))
}

function outputs({ s, c, write }: Io) {
  const bit = (o: number, n: number, get: () => boolean, set: (v: boolean) => void) => (write ? s.setBit(o, n, get()) : set(s.bit(o, n)))
  const fader = (o: number, id: string) => {
    const ch = c.channels[id]
    if (!ch) return
    if (write) s.setU16(o, toFile(ch.fader))
    else ch.fader = toSite(s.u16(o))
  }
  const name = (o: number, count: number, n: number, id: string) => {
    const ch = c.channels[id]
    if (!ch) return
    if (write) s.setName(o, count, n, ch.name)
    else ch.name = s.name(o, count, n)
  }
  MIX_IDS.forEach((id, m) => {
    const ch = c.channels[id]
    if (!ch) return
    bit(F.mixOn, m, () => ch.on, (v) => (ch.on = v))
    fader(F.mixFader + 2 * m, id)
    name(F.mixName, MIX_IDS.length, m, id)
    look(s, ch, F.mixIcon + m, F.mixColor + m, write)
    if (write) s.setI8(F.mixPan + m, ch.pan)
    else ch.pan = s.i8(F.mixPan + m)
    // site: one bus setting per pair of mixes; file: one bit per mix (both bits of a pair written). TODO(verify)
    const bus = c.buses.mix[m >> 1]
    if (bus) {
      if (write) s.setBit(F.mixPair, m, bus.stereo)
      else if (m % 2 === 0) bus.stereo = s.bit(F.mixPair, m)
    }
    bit(F.mixLcr, m, () => ch.lcr, (v) => (ch.lcr = v))
    bit(F.mixToSt, m, () => ch.toStereo, (v) => (ch.toStereo = v))
    bit(F.mixCompOn, m, () => ch.dynamics[0].on, (v) => (ch.dynamics[0].on = v))
    bit(F.mixEqOn, m, () => ch.eq.on, (v) => (ch.eq.on = v))
    if (write) s.setI16(F.mixAtt + 2 * m, ch.eq.att * 10)
    else ch.eq.att = s.i16(F.mixAtt + 2 * m) / 10
    outComp(s, ch, { attack: F.mixCompAttack, release: F.mixCompRelease, ratio: F.mixCompRatio, gain: F.mixCompGain, knee: F.mixCompKnee, threshold: F.mixCompThreshold }, m, write)
    outEq(s, ch, CLF_MIX_EQ, m, write)
    toMatrix(s, ch, F.mixToMtx, 3, MIX_IDS.length, m, write)
    ch.dca.forEach((_, d) => bit(F.mixDca + 3 * d, m, () => ch.dca[d], (v) => (ch.dca[d] = v)))
    ch.mute.forEach((_, g) => bit(F.mixMute + 3 * g, m, () => ch.mute[g], (v) => (ch.mute[g] = v)))
  })
  MATRIX_IDS.forEach((id, t) => {
    const ch = c.channels[id]
    if (!ch) return
    bit(F.mtxOn, t, () => ch.on, (v) => (ch.on = v))
    fader(F.mtxFader + 2 * t, id)
    name(F.mtxName, MATRIX_IDS.length, t, id)
    look(s, ch, F.mtxIcon + t, F.mtxColor + t, write)
    bit(F.mtxCompOn, t, () => ch.dynamics[0].on, (v) => (ch.dynamics[0].on = v))
    bit(F.mtxEqOn, t, () => ch.eq.on, (v) => (ch.eq.on = v))
    if (write) s.setI16(F.mtxAtt + 2 * t, ch.eq.att * 10)
    else ch.eq.att = s.i16(F.mtxAtt + 2 * t) / 10
    outComp(s, ch, { attack: F.mtxCompAttack, release: F.mtxCompRelease, ratio: F.mtxCompRatio, gain: F.mtxCompGain, knee: F.mtxCompKnee, threshold: F.mtxCompThreshold }, t, write)
    outEq(s, ch, CLF_MTX_EQ, t, write)
    ch.dca.forEach((_, d) => bit(F.mtxDca + d, t, () => ch.dca[d], (v) => (ch.dca[d] = v)))
    ch.mute.forEach((_, g) => bit(F.mtxMute + g, t, () => ch.mute[g], (v) => (ch.mute[g] = v)))
  })
  ST_OUT.forEach((id, n) => {
    const ch = c.channels[id]
    if (!ch) return
    bit(F.stOn, n, () => ch.on, (v) => (ch.on = v))
    fader(F.stFader + 2 * n, id)
    name(F.stName, ST_OUT.length, n, id)
    look(s, ch, F.stIcon + n, F.stColor + n, write)
    outComp(s, ch, { attack: F.stCompAttack, release: F.stCompRelease, ratio: F.stCompRatio, gain: F.stCompGain, knee: F.stCompKnee, threshold: F.stCompThreshold }, n, write)
    outEq(s, ch, CLF_ST_EQ, n, write)
    toMatrix(s, ch, F.stToMtx, 1, ST_OUT.length, n, write)
    ch.dca.forEach((_, d) => bit(F.stDca + d, n, () => ch.dca[d], (v) => (ch.dca[d] = v)))
    ch.mute.forEach((_, g) => bit(F.stMute + g, n, () => ch.mute[g], (v) => (ch.mute[g] = v)))
    if (n < 2) {
      bit(F.stInsertOn, n, () => ch.insertOn, (v) => (ch.insertOn = v))
      if (write) s.setI8(F.stBalance + n, ch.pan)
      else ch.pan = s.i8(F.stBalance + n)
    }
  })
  c.dcas.forEach((d, n) => {
    if (write) {
      s.setU16(F.dcaFader + 2 * n, toFile(d.fader))
      s.setName(F.dcaName, c.dcas.length, n, d.name)
      const off = s.u16(F.dcaOff)
      s.setU16(F.dcaOff, d.on ? off & ~(1 << n) : off | (1 << n))
    } else {
      d.fader = toSite(s.u16(F.dcaFader + 2 * n))
      d.name = s.name(F.dcaName, c.dcas.length, n)
      d.on = ((s.u16(F.dcaOff) >> n) & 1) === 0
    }
  })
  c.muteGroups.forEach((g, n) => {
    bit(F.muteEngaged, n, () => g.on, (v) => (g.on = v))
    if (write) s.setName(F.muteName, c.muteGroups.length, n, g.name)
    else g.name = s.name(F.muteName, c.muteGroups.length, n)
  })
  c.omniHa.slice(0, OMNI).forEach((ha, p) => {
    bit(F.haPhantom, p, () => ha.phantom, (v) => (ha.phantom = v))
    if (write) s.setU8(F.haGain + p, ha.gain + 6)
    else ha.gain = s.u8(F.haGain + p) - 6
  })
}

/** Head amps of the I/O devices behind DANTE 1-64. TODO(verify): the file's 256 ports are taken as Dante ports. */
function danteHa({ s, c, write }: Io) {
  for (let p = 0; p < DANTE_PORTS; p++) {
    const ha = headAmpOfPort(c, `DANTE${p + 1}`)
    if (!ha) continue
    const [byte, bit] = s.extPhantomAt(p)
    if (write) {
      s.setU8(s.extGainAt(p), ha.gain + 6)
      s.setBit(byte, bit, ha.phantom)
    } else {
      ha.gain = s.u8(s.extGainAt(p)) - 6
      ha.phantom = s.bit(byte, bit)
    }
  }
}

/** The console as a stored scene holds it, for writing that scene. */
const sceneConsole = (c: ConsoleState, d: SceneData): ConsoleState => ({
  ...c,
  channels: d.channels,
  patch: d.patch,
  dante: { ...c.dante, ha: d.ha },
  omniHa: d.omniHa,
  buses: d.buses,
  dcas: d.dcas,
  muteGroups: d.muteGroups,
})

function writeScene(s: ClfScene, c: ConsoleState) {
  const io = { s, c, write: true }
  inputs(io)
  outputs(io)
  outPatch(io)
  danteHa(io)
}

function readScene(s: ClfScene, c: ConsoleState) {
  const io = { s, c, write: false }
  inputs(io)
  outputs(io)
  outPatch(io)
  danteHa(io)
}

const STORED = 300

/**
 * A .CLF built from `template` (the bytes of an empty CL Editor file) with the console's values: the current
 * memory and every stored scene 1-300 (FORMAT.md 2.4: a stored scene is a full copy of the scene values).
 */
export function consoleToClf(c: ConsoleState, template: Uint8Array): Uint8Array {
  let b: Uint8Array = new Uint8Array(template)
  const cur = currentScene(b)
  const base = template.slice(cur, cur + CLF_SCENE_SIZE)
  const s = new ClfScene(b, cur)
  writeScene(s, c)
  fixSceneChecksum(b, cur)
  const items = new Map<number, Uint8Array>()
  for (let n = 1; n <= STORED; n++) {
    const sc = c.scenes.scenes[n]
    if (!sc?.data) continue
    const rec = base.slice()
    writeScene(new ClfScene(rec, 0), sceneConsole(c, sc.data))
    setSceneTitle(rec, 0, sc.title)
    fixSceneChecksum(rec, 0)
    items.set(n, rec)
  }
  b = replaceItems(b, CLF_SCENE_BLOCK, items)
  setSceneStatus(b, Math.max(0, c.scenes.current), Math.max(0, c.scenes.last))
  return b
}

/** The console with a .CLF file's values applied, stored scenes included. Throws ClfError for a file it cannot read. */
export function clfToConsole(c: ConsoleState, file: Uint8Array): ConsoleState {
  const rec = currentScene(file)
  if (!sceneChecksumOk(file, rec)) throw new ClfError('checksum')
  const next: ConsoleState = deepCopy(c)
  readScene(new ClfScene(file, rec), next)
  for (let n = 1; n <= STORED; n++) {
    const it = itemData(file, CLF_SCENE_BLOCK, n)
    const old = next.scenes.scenes[n]
    if (old?.readOnly) continue
    if (!it || it.size !== CLF_SCENE_SIZE || !sceneChecksumOk(file, it.offset)) {
      delete next.scenes.scenes[n]
      continue
    }
    const tmp = deepCopy(next)
    readScene(new ClfScene(file, it.offset), tmp)
    next.scenes.scenes[n] = {
      ...createExtras(),
      title: sceneTitle(file, it.offset),
      comment: '',
      time: '',
      protect: false,
      readOnly: false,
      data: snapshotScene(tmp),
    }
  }
  return next
}

/** A .CLF starts with record type 1 of 0x28 bytes and the word 0170. */
export const isClf = (b: Uint8Array) => b.length > 16 && b[0] === 1 && b[7] === 0x28 && b[8] === 1 && b[9] === 0x70
