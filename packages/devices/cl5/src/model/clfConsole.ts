// The site's console ↔ a CL Editor .CLF file (clf.ts, docs/kaynaklar/cl5-clf-bicimi.md).
// Only the fields whose place in the file is known travel; everything else in a saved file comes
// from the template (an empty CL Editor file) and a loaded file leaves the rest of the site as it is.

import type { ConsoleState } from './console'
import { ClfScene, CLF_INPUTS, clfFaderToDb, clfFreqToHz, currentScene, dbToClfFader, fixSceneChecksum, hzToClfFreq, sceneChecksumOk, ClfError } from './clf'
import { EQ_FREQ_MAX, EQ_FREQ_MIN, EQ_Q_STEPS } from './eq'
import { deepCopy } from './clone'
import { dbToStep, stepToDb } from './fader'
import { INPUT_IDS, MIX_IDS, STEREO_IDS } from './ids'

/** Mixes whose send row has been seen in a file; the rows after MIX2 are TODO(verify). */
const SEND_MIXES = 2
const Q_TOP = EQ_Q_STEPS.length - 1
const toFile = (step: number) => dbToClfFader(stepToDb(step))
const toSite = (v: number) => dbToStep(clfFaderToDb(v))
const qIndex = (q: number) => {
  let best = 0
  EQ_Q_STEPS.forEach((x, i) => Math.abs(x - q) < Math.abs(EQ_Q_STEPS[best] - q) && (best = i))
  return Q_TOP - best
}

/** A .CLF built from `template` (the bytes of an empty CL Editor file) with the console's values. */
/** CL shows the 1/12-octave frequencies rounded (10.0 kHz, 1.06 kHz): 2 figures when that is within 1 %, else 3. */
function nominalHz(f: number): number {
  const fig = (n: number) => { const k = 10 ** (Math.floor(Math.log10(f)) - n + 1); return Math.round(f / k) * k }
  return Math.abs(fig(2) - f) / f < 0.01 ? fig(2) : fig(3)
}

export function consoleToClf(c: ConsoleState, template: Uint8Array): Uint8Array {
  const b = new Uint8Array(template)
  const s = new ClfScene(b, currentScene(b))
  INPUT_IDS.slice(0, CLF_INPUTS).forEach((id, i) => {
    const ch = c.channels[id]
    if (!ch) return
    s.setOn(i, ch.on)
    s.setPan(i, ch.pan)
    s.setFader(i, toFile(ch.fader))
    s.setName(i, ch.name)
    ch.eq.bands.forEach((band, k) => {
      const f = 3 - k // the site counts HIGH … LOW, the file LOW … HIGH
      s.setEqGain(i, f, band.gain)
      s.setEqFreq(i, f, hzToClfFreq(band.freq))
      s.setEqQ(i, f, qIndex(band.q))
    })
    for (let m = 0; m < SEND_MIXES; m++) if (ch.sends[m]) s.setSend(i, m, toFile(ch.sends[m].level))
  })
  MIX_IDS.forEach((id, m) => c.channels[id] && s.setMixFader(m, toFile(c.channels[id].fader)))
  STEREO_IDS.forEach((id, lr) => c.channels[id] && s.setStereoFader(lr, toFile(c.channels[id].fader)))
  fixSceneChecksum(b, s.rec)
  return b
}

/** The console with a .CLF file's values applied. Throws ClfError for a file it cannot read. */
export function clfToConsole(c: ConsoleState, file: Uint8Array): ConsoleState {
  const rec = currentScene(file)
  if (!sceneChecksumOk(file, rec)) throw new ClfError('checksum')
  const s = new ClfScene(file, rec)
  const next: ConsoleState = deepCopy(c)
  INPUT_IDS.slice(0, CLF_INPUTS).forEach((id, i) => {
    const ch = next.channels[id]
    if (!ch) return
    ch.on = s.on(i)
    ch.pan = s.pan(i)
    ch.fader = toSite(s.fader(i))
    ch.name = s.name(i)
    ch.eq.bands.forEach((band, k) => {
      const f = 3 - k
      band.gain = s.eqGain(i, f)
      band.freq = Math.max(EQ_FREQ_MIN, Math.min(EQ_FREQ_MAX, nominalHz(clfFreqToHz(s.eqFreq(i, f)))))
      band.q = EQ_Q_STEPS[Math.max(0, Math.min(Q_TOP, Q_TOP - s.eqQ(i, f)))]
    })
    for (let m = 0; m < SEND_MIXES; m++) if (ch.sends[m]) ch.sends[m].level = toSite(s.send(i, m))
  })
  MIX_IDS.forEach((id, m) => next.channels[id] && (next.channels[id].fader = toSite(s.mixFader(m))))
  STEREO_IDS.forEach((id, lr) => next.channels[id] && (next.channels[id].fader = toSite(s.stereoFader(lr))))
  return next
}

/** A .CLF starts with record type 1 of 0x28 bytes and the word 0170. */
export const isClf = (b: Uint8Array) => b.length > 16 && b[0] === 1 && b[7] === 0x28 && b[8] === 1 && b[9] === 0x70
