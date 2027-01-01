// The PM7's levels as linear gains (OM p.16-36, RIVAGE PM Block Diagram p.6-10): faders, DCAs, [ON], mutes, pans,
// sends, CUE and MONITOR are worked out here, on the main thread; the mixer worklet only multiplies.
//
// PAN and BAL are nominal at the centre and +3 dB at either end (OM p.28).
// Send points: PRE = PRE FADER; FOLLOW (OM p.219) lets such a send follow the fader, [ON] or the DCAs all the same.
// POST = POST ON. TODO(verify) the factory points: that picture (p.143) has POST FADER selected, but it is a named
// show, not a factory console. They become settings with BUS SETUP (stage 6).

import { chSide } from './links'
import { faderDb, FADER_BOTTOM, FADER_TOP } from '../ui/geo'
import { keyFilterBiquad } from '@audiovibe/cl5/dsp/dynDsp'
import { cued, soloMuted } from './cue'
import { eqFilters, passFilter } from './eq'
import { rackKeyCue } from './rack'
import { activeInputs, outputSources, usesSilk } from './patch'
import { FOLLOW, MATRICES, MIXES, OFF_DB, type Lcr, type Pm7State, type Sends, type Strip } from './state'
import { groupMuted, isMuted, kindOf, numOf, SELECTABLE, stripOf } from './strips'
import { screenSel } from './selLink'
import { BUSES, DIRECT0, JACKS, MATRIX0, MIX0, MIX_STRIDE, N_NODES, N_STRIPS, STA_L, ST_STRIDE, STRIP_STRIDE, TAPS, VIRTUAL, AUX_RTA, type RtaSource, type WorkletGains } from '../audio/protocol'

export const dbToGain = (db: number): number => (db <= OFF_DB ? 0 : 10 ** (db / 20))

/** Left and right of a pan or balance, −63…+63: 1 at the centre, √2 at the ends. */
export function panGains(pan: number): [number, number] {
  const a = ((Math.min(63, Math.max(-63, pan)) + 63) / 126) * (Math.PI / 2)
  return [pan >= 63 ? 0 : Math.SQRT2 * Math.cos(a), pan <= -63 ? 0 : Math.SQRT2 * Math.sin(a)]
}
/** A UTILITY level knob, 0…1 of its travel, on the faders' scale. */
export const knobGain = (pos: number) => dbToGain(faderDb(FADER_BOTTOM - pos * (FADER_BOTTOM - FADER_TOP)))


/** Fader with DCAs, and [ON] with everything that mutes. */
export function stripLevel(s: Pm7State, id: string, x: Strip): { own: number; dca: number; fader: number; on: number } {
  let db = 0
  if (!x.isolate) x.dca.forEach((v, i) => { if (v) db = db <= OFF_DB || s.dcas[i].fader <= OFF_DB ? OFF_DB : db + s.dcas[i].fader })
  const own = dbToGain(x.fader)
  const dca = dbToGain(db)
  // a mute group lets through what its DIMMER LEVEL says
  const on = !x.on || soloMuted(s, id) ? 0 : isMuted(s, id) ? (x.dca.some((v, i) => v && !s.dcas[i].on) ? 0 : dimmed(s, x)) : 1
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
  const beforeOut = new Uint8Array((MIXES + 4) * MATRICES)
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
    // a channel pair (OM p.96): each side to its own side of a stereo bus, balanced by the L channel's pan
    const side = chSide(s, k)
    const bal = side === 'R' ? s.channels[s.buses.chMate[k]].pan : c.pan
    into(strips, o, bal, fader * on, side, c.toStereo, c.lcr)
    for (let b = 0; b < BUSES; b++) {
      const to = sideOf(s, b >> 1, b)
      const pan = s.buses.panLink[b >> 1] ? bal : side === 'R' ? s.channels[s.buses.chMate[k]].sends.pan[b >> 1] : c.sends.pan[b >> 1]
      strips[o + 4 + b] = s.buses.fixed[b >> 1]
        ? (c.sends.on[b] && (!side || !to || side === to) ? fader * on * (to ? panGains(bal)[to === 'L' ? 0 : 1] : 1) : 0)
        : sendGain(c.sends, b, side, to, pan, following(c.sends.follow[b], lv), c.sends.postPoint[b] ? fader * on : fader * following(c.sends.follow[b] & FOLLOW.on, lv))
      before[k * BUSES + b] = c.sends.pre[b] && !s.buses.fixed[b >> 1] ? c.sends.prePoint[b] + 1 : 0
    }
  })
  s.mixes.forEach((x, k) => {
    const { fader, on } = stripLevel(s, `mix ${k + 1}`, x)
    const side = sideOf(s, k >> 1, k)
    const o = k * MIX_STRIDE
    out[MIX0 + k] = fader * on
    // a stereo MIX is balanced by its left side's knob
    into(mixes, o, side === 'R' ? s.mixes[k - 1].pan : x.pan, x.stPoint === 'POST FADER' ? fader * on : on, side, x.toStereo, x.lcr)
    for (let b = 0; b < MATRICES; b++) {
      mixes[o + 4 + b] = sendGain(x.sends, b, side, sideOf(s, (MIXES + b) >> 1, b), x.sends.pan[b >> 1], on, x.sends.postPoint[b] ? fader * on : fader)
      beforeOut[k * MATRICES + b] = x.sends.pre[b] ? x.sends.prePoint[b] + 1 : 0
    }
  })
  s.stereos.forEach((x, k) => {
    const { fader, on } = stripLevel(s, `st ${'ab'[k]}`, x)
    const bal = panGains(x.pan)
    for (const r of [0, 1]) {
      const n = 2 * k + r
      out[STA_L + n] = fader * on * bal[r]
      for (let b = 0; b < MATRICES; b++) {
        stereo[n * ST_STRIDE + b] = sendGain(x.sends, b, r ? 'R' : 'L', sideOf(s, (MIXES + b) >> 1, b), x.sends.pan[b >> 1], on, x.sends.postPoint[b] ? fader * on : fader)
        beforeOut[(MIXES + n) * MATRICES + b] = x.sends.pre[b] ? x.sends.prePoint[b] + 1 : 0
      }
    }
  })
  s.matrices.forEach((x, k) => {
    const { fader, on } = stripLevel(s, `mtx ${k + 1}`, x)
    out[MATRIX0 + k] = fader * on
  })

  // CUE A, B and MONITOR A, B: how much of every node goes to each row of VIRTUAL
  const taps = new Float32Array(TAPS * N_NODES)
  const raw: WorkletGains['raw'] = []
  const put = (row: number, n: number, v: number) => { taps[row * N_NODES + n] += v }
  /** A strip on the left row `row` and the one after it. A DCA's member: `dca` of the level. */
  const hearCue = (b: number, id: string, viaDca: boolean, pairOnly: boolean) => {
    const c = s.cue
    const row = 4 + 2 * b
    const n = nodeOf(id)
    const x = stripOf(s, id)!
    const kind = kindOf(id)
    const { own, on } = stripLevel(s, id, x)
    const post = viaDca && c.unity[b] ? own * on : 0
    const trim = dbToGain(viaDca ? c.dcaTrim[b] : kind === 'ch' ? (c.inPoint[b].startsWith('PFL') ? c.inTrim[b] : 0) : c.outPoint[b] === 'PFL' ? c.outTrim[b] : 0)
    if (kind === 'ch') {
      const point = viaDca ? 'DCA' : c.inPoint[b]
      const panned = viaDca ? c.dcaPoint[b] === 'POST PAN' : point === 'POST PAN' || c.followPan[b]
      const [l, r] = panned ? panGains(x.pan) : [1, 1]
      if (point === 'PFL PRE FILTER') { raw.push([row, n, trim * l], [row + 1, n, trim * r]); return }
      const g = trim * (viaDca && c.unity[b] ? post : point === 'PFL PRE FADER' ? 1 : out[n])
      put(row, n, g * l)
      put(row + 1, n, g * r)
      return
    }
    const level = (k: number) => trim * (viaDca && c.unity[b] ? post : !viaDca && c.outPoint[b] === 'PFL' ? 1 : out[k])
    const bus = kind === 'mix' ? n - MIX0 : kind === 'mtx' ? MIXES + n - MATRIX0 : -1
    // either side of a stereo pair brings the whole pair
    if (kind === 'st' || pairOnly) { const l = kind === 'st' ? n : n - (bus % 2); put(row, l, level(l)); put(row + 1, l + 1, level(l + 1)) }
    else { put(row, n, level(n)); put(row + 1, n, level(n)) }
  }
  const active = [false, false]
  for (const b of [0, 1] as const) {
    const list = cued(s, (b + 1) as 1 | 2)
    active[b] = list.length > 0 || !!s.ui.rk.cue[b] || (b === 0 && (!!s.cue.key || rackKeyCue(s.rack)))
    const done = new Set<string>()
    const add = (id: string, viaDca: boolean) => {
      const x = numOf(id)
      const pair = kindOf(id) === 'mix' ? x >> 1 : kindOf(id) === 'mtx' ? (MIXES + x) >> 1 : -1
      const two = pair >= 0 && pairs[pair]
      const key = two ? `pair ${pair}` : id
      if (!done.has(key)) hearCue(b, id, viaDca, two)
      done.add(key)
    }
    for (const i of list) {
      if (i < SELECTABLE.length) add(SELECTABLE[i], false)
      else for (const id of SELECTABLE) if (stripOf(s, id)!.dca[i - SELECTABLE.length]) add(id, true)
    }
  }
  const aux: WorkletGains['aux'] = []
  const talkTaps: number[] = []
  for (const b of [0, 1]) {
    const row = 2 * b
    for (const id of s.monitor.defines[s.monitor.source[b]]) {
      const kind = kindOf(id)
      const n = nodeOf(id)
      if (id === 'tb') talkTaps.push(row, row + 1)
      else if (kind === 'din') { const side = s.monitor.directIn[numOf(id)]?.side; aux.push([numOf(id), side === 'C' ? 8 + b : row + (side === 'R' ? 1 : 0), 1]) }
      else if (kind === 'st') {
        // 'st a l' its left side, 'st a' both
        if (!id.endsWith(' r')) put(row, n, out[n])
        if (!id.endsWith(' l')) { const r = n | 1; put(row + 1, r, out[r]) }
      } else if (n >= 0) {
        const bus = kind === 'mix' ? n - MIX0 : kind === 'mtx' ? MIXES + n - MATRIX0 : -1
        const two = bus >= 0 && pairs[bus >> 1]
        // a channel is taken at its DIRECT OUT (OM p.165)
        const g = kind === 'ch' ? (s.channels[n].direct.on ? direct[n] : out[n]) : out[n]
        if (!two || bus % 2 === 0) put(row, n, g)
        if (!two || bus % 2 === 1) put(row + 1, n, g)
      }
    }
  }

  const power = s.ui.popup !== 'off'
  const m = s.monitor
  const talking = power && m.talkback
  const monitors = [0, 1].map((b) => ({
    delay: m.delay[b].on ? Math.round(m.delay[b].ms * 48) : 0,
    dimCue: active[b] ? dbToGain(m.dimCue) : 1, cue: active[b] && m.interrupt[b],
    mode: m.outMode[b] as WorkletGains['monitors'][number]['mode'], center: m.center[b], eq: eqFilters(48000, m.eq[b]),
    dim: (m.dimmer ? dbToGain(m.dimLevel) : 1) * (talking ? dbToGain(m.dimTalk) : 1),
  }))
  const ear = m.plug ? 1 : 0
  const virtual = new Float32Array(VIRTUAL.length)
  const knob = [0, 1].map((b) => knobGain(m.knob[b]))
  for (const b of [0, 1]) {
    const level = m.on[b] ? dbToGain(m.fader[b]) * knob[b] : 0
    virtual[2 * b] = virtual[2 * b + 1] = virtual[8 + b] = level
    virtual[4 + 2 * b] = virtual[5 + 2 * b] = s.cue.out[b] ? dbToGain(s.cue.level[b]) : 0
  }
  virtual[VIRTUAL.length - 1] = s.talk.out ? 1 : 0
  const sources = outputSources(s)
  const [keyStrip, keyDyn] = s.cue.key.split('|')
  const kd = stripOf(s, keyStrip)?.dyn[Number(keyDyn)]
  const kf = kd && keyFilterBiquad(48000, (kd.keyFilter || null) as 'HPF' | null, kd.keyFreq, kd.keyQ)
  const hpf = (f: { on: boolean; freq: number }) => passFilter(48000, { ...f, slope: 12 }, true)
  const { talk, osc } = s
  const on = (list: Record<string, boolean>) => Object.keys(list).filter((id) => list[id])
  const side = (id: string) => VIRTUAL.indexOf(id)
  return {
    usb: {
      from: s.patch.rec.map((x) => (power ? jackNode(x) : -1)), gain: [dbToGain(s.recorder.gain[0]), dbToGain(s.recorder.gain[1])],
      into: activeInputs(s.patch).flatMap((p, ch): [number, 0 | 1][] => (p === 'USB 1' ? [[ch, 0]] : p === 'USB 2' ? [[ch, 1]] : [])),
      cue: s.ui.rk.cue.map((c) => (c === 'usb in' ? 'in' : c === 'usb out' ? 'out' : '')),
    },
    power, direct, before, beforeOut, rta: power ? rtaSources(s) : [],
    keyCue: kd ? { node: nodeOf(keyStrip), dyn: Number(keyDyn), gain: 1, filter: kf ? [kf] : [] } : null,
    strips, mixes, stereo, out, taps, virtual, raw, aux, monitors,
    cues: [0, 1].map((b) => ({ mono: s.cue.outMode[b] === 'MONO', eq: eqFilters(48000, s.cue.eq[b]) })),
    mono: s.stereos[1].mono,
    links: pairs.slice(),
    jacks: Array.from({ length: JACKS }, (_, j) => (power ? jackNode(sources[j]) : -1)),
    // PHONES LEVEL LINK: the monitor's knob and fader turn the phones, too; [ON] does not (OM p.36, p.167)
    phones: { from: ear, gain: power ? knobGain(m.phones[ear]) * (m.link[ear] ? knob[ear] * dbToGain(m.fader[ear]) : 1) : 0, cue: active[ear], monPost: s.phones[ear].mon === 'POST DELAY', cuePost: s.phones[ear].cue === 'POST DELAY', center: s.phones[ear].center },
    talk: {
      on: talking, jack: (talk.invert ? -1 : 1) * knobGain(m.talkbackLevel) * dbToGain(talk.gain), input: talk.input.on ? (talk.input.invert ? -1 : 1) : 0,
      jackHpf: hpf(talk.hpf), inputHpf: hpf(talk.input.hpf), silk: talk.input.silk.on && usesSilk(talk.input.port) ? { red: talk.input.silk.color === 'RED', texture: talk.input.silk.texture } : null,
      nodes: on(talk.groups[talk.group]).map(nodeOf).filter((n) => n >= N_STRIPS), dim: dbToGain(talk.dimBus), taps: talkTaps,
    },
    osc: power && osc.on ? {
      mode: osc.mode, level: osc.level.map(dbToGain), freq: osc.freq.slice(), width: osc.width, interval: osc.interval,
      filter: osc.mode.includes('NOISE') ? [...hpf(osc.hpf), ...passFilter(48000, { ...osc.lpf, slope: 12 }, false)] : [],
      nodes: on(osc.to).map(nodeOf).filter((n) => n >= 0), taps: on(osc.to).map(side).filter((n) => n >= 0),
    } : null,
  }
}

/** What the RTA looks at: the selected channel after its EQ in the EQ window, signals A and B in its own (OM p.187-188). */
function rtaSources(s: Pm7State): RtaSource[] {
  if (s.ui.popup === 'ch/eq/1ch') return s.ui.graph.rta ? [{ from: 'node', i: nodeOf(screenSel(s, s.ui.popupBay)), eq: true }] : []
  if (s.ui.popup !== 'monitor/rta') return []
  const { rta } = s
  if (rta.cue !== 'OFF') { const row = rta.cue === 'CUE A' ? 4 : 6; return [0, 1].map((i) => ({ from: 'tap', i: row + i })) }
  return [0, 1].filter((i) => rta.show === 'A+B MIX' || rta.show === 'AB'[i]).map((i): RtaSource => (nodeOf(rta.src[i]) >= 0 ? { from: 'node', i: nodeOf(rta.src[i]) } : { from: 'aux', i: AUX_RTA + i }))
}
