// The PM7's levels as linear gains (OM p.16-36, RIVAGE PM Block Diagram p.6-10): faders, DCAs, [ON], mutes, pans,
// sends, CUE and MONITOR are worked out here, on the main thread; the mixer worklet only multiplies.
//
// PAN and BAL are nominal at the centre and +3 dB at either end (OM p.28).
// Send points: PRE = PRE FADER; FOLLOW (OM p.219) lets such a send follow the fader, [ON] or the DCAs all the same.
// POST = POST ON. TODO(verify) the factory points: that picture (p.143) has POST FADER selected, but it is a named
// show, not a factory console. They become settings with BUS SETUP (stage 6).

import { faderDb, FADER_BOTTOM, FADER_TOP } from '../ui/geo'
import { keyFilterBiquad } from '@audiovibe/cl5/dsp/dynDsp'
import { cued } from './cue'
import { outputSources } from './patch'
import { CHANNELS, FOLLOW, MATRICES, MIXES, OFF_DB, type Lcr, type Pm7State, type Sends, type Strip } from './state'
import { groupMuted, isMuted, kindOf, numOf, SELECTABLE, stripOf } from './strips'
import { BUSES, DIRECT0, JACKS, MATRIX0, MIX0, MIX_STRIDE, N_NODES, N_STRIPS, STA_L, ST_STRIDE, STRIP_STRIDE, TAPS, VIRTUAL, type WorkletGains } from '../audio/protocol'

export const dbToGain = (db: number): number => (db <= OFF_DB ? 0 : 10 ** (db / 20))

/** Left and right of a pan or balance, −63…+63: 1 at the centre, √2 at the ends. */
export function panGains(pan: number): [number, number] {
  const a = ((Math.min(63, Math.max(-63, pan)) + 63) / 126) * (Math.PI / 2)
  return [pan >= 63 ? 0 : Math.SQRT2 * Math.cos(a), pan <= -63 ? 0 : Math.SQRT2 * Math.sin(a)]
}
/** A UTILITY level knob, 0…1 of its travel, on the faders' scale. */
export const knobGain = (pos: number) => dbToGain(faderDb(FADER_BOTTOM - pos * (FADER_BOTTOM - FADER_TOP)))

/** DIMMER LEVEL (as the OM shows it, p.162). */
const DIMMER_DB = -20

/** Fader with DCAs, and [ON] with everything that mutes. */
export function stripLevel(s: Pm7State, id: string, x: Strip): { own: number; dca: number; fader: number; on: number } {
  let db = 0
  if (!x.isolate) x.dca.forEach((v, i) => { if (v) db = db <= OFF_DB || s.dcas[i].fader <= OFF_DB ? OFF_DB : db + s.dcas[i].fader })
  const own = dbToGain(x.fader)
  const dca = dbToGain(db)
  // a mute group lets through what its DIMMER LEVEL says
  const on = !x.on ? 0 : isMuted(s, id) ? (x.dca.some((v, i) => v && !s.dcas[i].on) ? 0 : dimmed(s, x)) : 1
  return { own, dca, fader: own * dca, on }
}
const dimmed = (s: Pm7State, x: Strip) => (groupMuted(s, x) ? Math.min(...x.muteGroups.flatMap((v, i) => (v && s.muteGroups[i] ? [dbToGain(s.muteDimmer[i])] : []))) : 1)
type Level = ReturnType<typeof stripLevel>
/** What FOLLOW leaves of a signal taken before the fader. */
const following = (bits: number, l: Level) => (bits & FOLLOW.fad ? l.own : 1) * (bits & FOLLOW.on ? l.on : 1) * (bits & FOLLOW.dca ? l.dca : 1)
type Side = 'L' | 'R' | null
/** Side a node is of a stereo pair or bus. */
const sideOf = (s: Pm7State, pair: number, i: number): Side => (s.buses.stereo[pair] ? (i % 2 ? 'R' : 'L') : null)

/** L, C, R of LCR mode at CSR 100 %, on the scale of panGains (as on the CL5, cl5 model/stereo.ts). */
function lcrGains(pan: number): [number, number, number] {
  const a = (Math.min(63, Math.abs(pan)) / 63) * (Math.PI / 2)
  const far = Math.SQRT2 * Math.sin(a)
  return [pan < 0 ? far : 0, Math.abs(pan) >= 63 ? 0 : Math.cos(a), pan > 0 ? far : 0]
}

/** Into one bus: a stereo bus takes the send's pan (a stereo source its own side, balanced), a mono one the level. */
function sendGain(x: Sends, i: number, from: Side, to: Side, pan: number, pre: number, post: number): number {
  if (!x.on[i]) return 0
  const g = dbToGain(x.level[i]) * (x.pre[i] ? pre : post)
  if (!g || !to) return g
  if (from && from !== to) return 0
  return g * panGains(pan)[to === 'L' ? 0 : 1]
}

export const nodeOf = (id: string): number => {
  switch (kindOf(id)) {
    case 'ch': return numOf(id)
    case 'mix': return MIX0 + numOf(id)
    case 'mtx': return MATRIX0 + numOf(id)
    case 'st': return STA_L + (id.startsWith('st b') ? 2 : 0) + (id.endsWith(' r') ? 1 : 0)
  }
  return -1
}
/** A jack's source as the worklet takes it: a node, a virtual output after the nodes, −1 none. */
function jackNode(src: string): number {
  if (src.startsWith('dout ')) return DIRECT0 + numOf(src)
  const v = VIRTUAL.indexOf(src)
  if (v >= 0) return N_NODES + v
  const n = nodeOf(src)
  return n >= N_STRIPS && n < N_NODES ? n : -1
}

export function stateGains(s: Pm7State): WorkletGains {
  const strips = new Float32Array(N_STRIPS * STRIP_STRIDE)
  const mixes = new Float32Array(MIXES * MIX_STRIDE)
  const stereo = new Float32Array(4 * ST_STRIDE)
  const out = new Float32Array(N_NODES)
  const direct = new Float32Array(N_STRIPS)
  const before = new Uint8Array(N_STRIPS * BUSES)
  const pairs = s.buses.stereo
  const into = (gains: Float32Array, at: number, pan: number, g: number, side: Side, to: boolean[], lcr: Lcr) => {
    const [l, r] = panGains(pan)
    if (lcr.on) {
      // STEREO A carries left and right, STEREO B the centre (OM p.226)
      if (!lcr.send) return
      const k = lcr.csr / 100
      const [l3, c, r3] = lcrGains(pan)
      gains[at] = side === 'R' ? 0 : g * ((1 - k) * l + k * l3)
      gains[at + 1] = side === 'L' ? 0 : g * ((1 - k) * r + k * r3)
      gains[at + 2] = gains[at + 3] = g * k * c
      return
    }
    for (const b of [0, 1]) {
      if (!to[b]) continue
      gains[at + 2 * b] = side === 'R' ? 0 : g * l
      gains[at + 2 * b + 1] = side === 'L' ? 0 : g * r
    }
  }

  s.channels.forEach((c, k) => {
    const lv = stripLevel(s, `ch ${k + 1}`, c)
    const { fader, on } = lv
    const d = c.direct
    if (d.on) direct[k] = dbToGain(d.level) * (d.point === 'POST ON' ? fader * on : d.point === 'POST FADER' ? fader * following(d.follow & FOLLOW.on, lv) : following(d.follow, lv))
    const o = k * STRIP_STRIDE
    out[k] = fader * on
    into(strips, o, c.pan, fader * on, null, c.toStereo, c.lcr)
    for (let b = 0; b < BUSES; b++) {
      const to = sideOf(s, b >> 1, b)
      const pan = s.buses.panLink[b >> 1] ? c.pan : c.sends.pan[b >> 1]
      strips[o + 4 + b] = s.buses.fixed[b >> 1]
        ? (c.sends.on[b] ? fader * on * (to ? panGains(c.pan)[to === 'L' ? 0 : 1] : 1) : 0)
        : sendGain(c.sends, b, null, to, pan, following(c.sends.follow[b], lv), fader * on)
      before[k * BUSES + b] = c.sends.pre[b] && !s.buses.fixed[b >> 1] ? 1 : 0
    }
  })
  s.mixes.forEach((x, k) => {
    const { fader, on } = stripLevel(s, `mix ${k + 1}`, x)
    const side = sideOf(s, k >> 1, k)
    const o = k * MIX_STRIDE
    out[MIX0 + k] = fader * on
    // a stereo MIX is balanced by its left side's knob
    into(mixes, o, side === 'R' ? s.mixes[k - 1].pan : x.pan, x.stPoint === 'POST FADER' ? fader * on : on, side, x.toStereo, x.lcr)
    for (let b = 0; b < MATRICES; b++) mixes[o + 4 + b] = sendGain(x.sends, b, side, sideOf(s, (MIXES + b) >> 1, b), x.sends.pan[b >> 1], on, fader * on)
  })
  s.stereos.forEach((x, k) => {
    const { fader, on } = stripLevel(s, `st ${'ab'[k]}`, x)
    const bal = panGains(x.pan)
    for (const r of [0, 1]) {
      const n = 2 * k + r
      out[STA_L + n] = fader * on * bal[r]
      for (let b = 0; b < MATRICES; b++) stereo[n * ST_STRIDE + b] = sendGain(x.sends, b, r ? 'R' : 'L', sideOf(s, (MIXES + b) >> 1, b), x.sends.pan[b >> 1], on, fader * on)
    }
  })
  s.matrices.forEach((x, k) => {
    const { fader, on } = stripLevel(s, `mtx ${k + 1}`, x)
    out[MATRIX0 + k] = fader * on
  })

  // MONITOR A, B and CUE A, B: how much of every node goes to their left and right
  const taps = new Float32Array(TAPS * 2 * N_NODES)
  const tap = (bus: number, id: string, g: number, post: boolean) => {
    const add = (n: number, l: number, r: number) => {
      const v = g * (post ? out[n] : 1)
      taps[(bus * 2) * N_NODES + n] += v * l
      taps[(bus * 2 + 1) * N_NODES + n] += v * r
    }
    const n = nodeOf(id)
    if (n < 0) return
    const bus2 = kindOf(id) === 'mix' ? n - MIX0 : kindOf(id) === 'mtx' ? MIXES + n - MATRIX0 : -1
    if (kindOf(id) === 'st') { add(n, 1, 0); add(n + 1, 0, 1) }
    // either side of a stereo pair brings the whole pair
    else if (bus2 >= 0 && pairs[bus2 >> 1]) { const l = n - (bus2 % 2); add(l, 1, 0); add(l + 1, 0, 1) }
    else add(n, 1, 1)
  }
  const active = [false, false]
  for (const b of [0, 1] as const) {
    const g = dbToGain(s.cue.level[b])
    const list = cued(s, (b + 1) as 1 | 2)
    active[b] = list.length > 0 || (b === 0 && !!s.cue.key)
    // factory cue points (OM p.172-173): input PFL (PRE FADER), DCA after its faders (PRE PAN), output AFL
    const done = new Set<string>()
    const add = (id: string, post: boolean) => {
      const x = numOf(id)
      const pair = kindOf(id) === 'mix' ? x >> 1 : kindOf(id) === 'mtx' ? (MIXES + x) >> 1 : -1
      const key = pair >= 0 && pairs[pair] ? `pair ${pair}` : id
      if (!done.has(key)) tap(2 + b, id, g, post)
      done.add(key)
    }
    for (const i of list) {
      if (i < SELECTABLE.length) add(SELECTABLE[i], i >= CHANNELS)
      else for (const id of SELECTABLE) if (stripOf(s, id)!.dca[i - SELECTABLE.length]) add(id, true)
    }
    // CUE INTERRUPT is on (OM p.163): a cue takes the monitor's place
    if (active[b]) for (const r of [0, 1]) taps.copyWithin((b * 2 + r) * N_NODES, ((2 + b) * 2 + r) * N_NODES, ((2 + b) * 2 + r + 1) * N_NODES)
    else for (const id of s.monitor.defines[s.monitor.source[b]]) if (id) tap(b, id, 1, true)
  }

  // PHONES LEVEL LINK: the MONITOR knob and fader turn the phones too; [ON] does not (OM p.166)
  const dim = s.monitor.dimmer ? dbToGain(DIMMER_DB) : 1
  const level = [0, 1].map((b) => dbToGain(s.monitor.fader[b]) * knobGain(s.monitor.knob[b]) * dim)
  const power = s.ui.popup !== 'off'
  const virtual = new Float32Array(VIRTUAL.length)
  for (const b of [0, 1]) {
    virtual[2 * b] = virtual[2 * b + 1] = s.monitor.on[b] ? level[b] : 0
    virtual[4 + 2 * b] = virtual[5 + 2 * b] = s.cue.out[b] ? 1 : 0
  }
  const sources = outputSources(s)
  const [keyStrip, keyDyn] = s.cue.key.split('|')
  const kd = stripOf(s, keyStrip)?.dyn[Number(keyDyn)]
  const kf = kd && keyFilterBiquad(48000, (kd.keyFilter || null) as 'HPF' | null, kd.keyFreq, kd.keyQ)
  return {
    power, direct, before, rta: s.ui.graph.rta && s.ui.popup === 'ch/eq/1ch' ? nodeOf(s.selected) : -1,
    keyCue: kd ? { node: nodeOf(keyStrip), dyn: Number(keyDyn), gain: dbToGain(s.cue.level[0]), filter: kf ? [kf] : [] } : null,
    strips, mixes, stereo, out, taps, virtual,
    mono: s.stereos[1].mono,
    links: pairs.slice(),
    jacks: Array.from({ length: JACKS }, (_, j) => (power ? jackNode(sources[j]) : -1)),
    phones: power ? level[0] : 0,
    talk: { gain: power && s.monitor.talkback ? knobGain(s.monitor.talkbackLevel) : 0, to: s.monitor.talkTo.slice() },
  }
}
