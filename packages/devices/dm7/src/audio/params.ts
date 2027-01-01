// The DM7's settings in the worklet's terms (dm7Worklet.ts): channel processing (CL5 DSP), flat gains,
// which feeds each channel sums and the head amp of each input port.

import { monitorLevel, monitorOut, monitorSel, monitorSources } from '../model/monitor'
import { cueKind, cuedIds } from '../model/cue'
import { dynSettings } from '../model/dynamics'
import { dbToGain, mixGains, panGains, type TapSource } from '../model/gains'
import { SUB_BUSES, type Dm7State, type TalkInput } from '../model/state'
import { activeInputs, channelPort, channelPorts, rioOutJacks, type DanteRoutes } from '../model/patch'
import { designChannelEq, digitalDb } from '../model/eq'
import { freeIns, outSettings, sideGain } from '../model/ports'
import { OUTPUT_JACKS } from '../layout'
import { MONA_C, MONA_MC, MONB_C, MONB_MC, CUE_POST, CUE_RAW, CUE_REC, MONA_ML, MONA_MR, MONB_ML, MONB_MR, CUE_BL, CUE_BR, CUE_L, CUE_R, MATRIX0, MIX0, MONA_L, MONA_R, MONB_L, MONB_R, N_JACKS, ST_L, ST_R, STB_L, STB_R, type CueBus, type StripProc, type WorkletGains } from './protocol'

export { LOCAL_INPUTS } from '../model/patch'

/** PRE FILTER 0, PRE DYN1 1, PRE FADER 2, after the fader 3. */
const at = (p: string) => (p === 'PRE FILTER' ? 0 : p === 'PRE DYN1' ? 1 : p === 'PRE FADER' ? 2 : 3)

/** Every channel's processing: invert → HPF, LPF → Dynamics 1 → 4-band PEQ (its TYPE, model/eq.ts) → Dynamics 2, the inserts and the Delay at their points. */
export function stripProcs(s: Dm7State, fs: number): StripProc[] {
  return s.channels.map((c) => {
    const d = designChannelEq(fs, c)
    return { invert: c.invert, pre: d.hpf, gate: dynSettings(c.dyn1, fs), eq: { gain: d.gain, bands: d.bands }, dyn: dynSettings(c.dyn2, fs), key1: c.dyn1.key, key2: c.dyn2.key, delay: c.delay.on ? Math.round((c.delay.ms * fs) / 1000) : 0, delayAt: at(c.delay.point), insAt: at(c.insPt), ins: c.insOn }
  })
}

function tapNode(t: TapSource): number {
  if (t === 'stL') return ST_L
  if (t === 'stR') return ST_R
  if (t === 'stbL') return STB_L
  if (t === 'stbR') return STB_R
  const virt: Record<string, number> = { monAL: MONA_L, monAR: MONA_R, monBL: MONB_L, monBR: MONB_R, cueL: CUE_L, cueR: CUE_R, cueBL: CUE_BL, cueBR: CUE_BR, monAML: MONA_ML, monAMR: MONA_MR, monBML: MONB_ML, monBMR: MONB_MR, monAC: MONA_C, monBC: MONB_C, monAMC: MONA_MC, monBMC: MONB_MC }
  if (t in virt) return virt[t]
  const mix = /^mix(\d+)$/.exec(t)
  if (mix) return MIX0 + Number(mix[1]) - 1
  const mtx = /^mtx(\d+)$/.exec(t)
  if (mtx) return MATRIX0 + Number(mtx[1]) - 1
  const ch = /^ch(\d+)$/.exec(t)
  if (ch) return Number(ch[1]) - 1
  return -1
}

/**
 * What CUE A (0) or CUE B (1) plays (RM p.232-234): each cued channel at the bus's Input point with its trim, a cued DCA's member
 * channels, a cued output or the recorder. A channel goes to the bus(es) its cue destination names; the rest go to CUE A.
 */
export function cueBus(s: Dm7State, bus: 0 | 1, g = mixGains(s)): CueBus {
  const m = s.monitor
  const c = m.cues[bus]
  const level = c.out ? dbToGain(bus ? c.level : m.cueLevel) : 0
  const kind = cueKind(s)
  // Last CUE on this bus alone hears only the last of what the other mixes
  const ids = c.mode === 'last' && bus ? cuedIds(s).slice(-1) : cuedIds(s)
  const src: number[] = []
  const channel = (i: number, point: string, trim: number, lift = 1) => {
    const ch = s.channels[i]
    const pre = point.startsWith('PFL')
    const x = g.strips[i]
    // an insert after [ON] has the fader in it already
    const f = pre ? dbToGain(trim) * dbToGain(digitalDb(ch)) : !(x.l || x.r || x.bl || x.br) ? 0 : x.post !== null ? 1 : dbToGain(digitalDb(ch)) * dbToGain(ch.fader) * lift
    const [l, r] = point === 'POST PAN' || c.followPan ? panGains(ch.pan) : [Math.SQRT1_2, Math.SQRT1_2]
    src.push(point === 'PFL PRE FILTER' ? CUE_RAW + i : pre ? i : CUE_POST + i, f * l * Math.SQRT2, f * r * Math.SQRT2)
  }
  if (kind === 'Input') {
    const point = c.inPt === 'PFL' && !bus && m.cuePost ? 'AFL' : c.inPt
    for (const id of ids) { const i = Number(id.slice(3)) - 1; if ((m.cueDest[i] ?? 'A').includes(bus ? 'B' : 'A')) channel(i, point, c.inTrim) }
  } else if (!bus && kind === 'DCA') {
    // a member is heard before its pan (Pre Pan) or after it, at its fader under the DCA; Unity takes the DCA as at 0 dB
    // TODO(verify) without Unity the members' faders count
    const members = new Map<number, number>()
    for (const id of ids) { const k = Number(id.slice(4)) - 1; s.channels.forEach((ch, i) => { if (ch.dca[k]) members.set(i, c.unity ? 1 : dbToGain(s.dcas[k].fader)) }) }
    for (const [i, lift] of members) channel(i, c.dcaPt === 'POST PAN' ? 'POST PAN' : 'PFL', c.dcaTrim + 20 * Math.log10(Math.max(1e-7, lift)), lift)
  } else if (!bus && kind === 'Output') {
    const pfl = c.outPt === 'PFL' ? dbToGain(c.outTrim) : 0
    for (const id of ids) {
      const mix = /^mix (\d+)$/.exec(id)
      const mtx = /^mtx (\d+)$/.exec(id)
      if (mtx) { const k = Number(mtx[1]) - 1; const x = pfl || g.matrices[k]; src.push(MATRIX0 + k, x, x) }
      if (mix) { const k = Number(mix[1]) - 1; const x = pfl || g.mixes[k].out; src.push(MIX0 + k, x, x) }
      else if (id === 'st') src.push(ST_L, pfl || g.stereo.l, 0, ST_R, 0, pfl || g.stereo.r)
      else if (id === 'mono') src.push(STB_L, pfl || g.stereoB.l, 0, STB_R, 0, pfl || g.stereoB.r)
    }
  } else if (!bus && kind === 'Recorder') src.push(CUE_REC + (ids[0] === 'rec in' ? 0 : 2), 1, 0, CUE_REC + (ids[0] === 'rec in' ? 1 : 3), 0, 1)
  return { src, level, mono: c.mono }
}

/** The level TALKBACK or COMM adds after the head amp: gain compensation, and for the TALKBACK jack (no head amp here) its A.Gain. */
const talkGain = (t: TalkInput, voice: boolean) => dbToGain((t.gc ? t.gcRef - t.gain : 0) + (voice ? t.gain + 6 : 0))
/** Output nodes an assign lights: MIX and MATRIX buttons, STEREO A and B. */
const nodesOf = (a: { mixes: boolean[]; mtx: boolean[]; st: boolean; stb: boolean }): number[] => [
  ...a.mixes.flatMap((on, k) => (on ? [MIX0 + k] : [])), ...a.mtx.flatMap((on, k) => (on ? [MATRIX0 + k] : [])), ...(a.st ? [ST_L, ST_R] : []), ...(a.stb ? [STB_L, STB_R] : []),
]

export function stateGains(s: Dm7State): WorkletGains {
  const g = mixGains(s)
  const { osc, talkback: tb, comm } = s.monitor
  const ph = s.monitor.ph[monitorSel(s) === 'B' ? 1 : 0]
  const recNode = (id: string) => tapNode(id as TapSource)
  return {
    strips: g.strips.flatMap((c) => [c.l, c.r, ...c.sends, c.bl, c.br, ...c.matrix]),
    mixes: g.mixes.flatMap((b) => [b.l, b.r, b.out, ...b.matrix, b.bl, b.br]),
    stereo: [g.stereo.l, g.stereo.r, ...g.stereo.matrix],
    stereoB: [g.stereoB.l, g.stereoB.r, g.stereoB.mono ? 1 : 0],
    matrices: g.matrices,
    direct: g.strips.map((c) => c.direct),
    points: g.strips.map((c) => c.points),
    post: g.strips.map((c) => c.post),
    jacks: g.outputs.map(tapNode),
    phones: g.phones * (ph.link ? dbToGain(monitorLevel(s)) : 1),
    mon: {
      srcsA: monitorSources(s, 'A').map((id) => tapNode(id as TapSource)).filter((n) => n >= 0),
      srcsB: monitorSources(s, 'B').map((id) => tapNode(id as TapSource)).filter((n) => n >= 0),
      sel: monitorSel(s) === 'B' ? 1 : 0,
      outA: monitorOut(s, 'A') ? dbToGain(monitorLevel(s, 'A')) : 0,
      outB: monitorOut(s, 'B') ? dbToGain(monitorLevel(s, 'B')) : 0,
      cueA: cueBus(s, 0, g),
      cueB: cueBus(s, 1, g),
      bus: s.monitor.mon.map((m) => ({ delay: m.delay.on ? m.delay.ms : 0, mode: m.mode === 'MONO' || m.mode === 'DOWNMIX' ? m.mode : 'LCR', center: m.center, cueInt: m.cueInt, comm: m.comm, ins: m.insOn })),
      // the centre is STEREO B set to MONO (RM p.330, LCR Mode). TODO(verify) the manuals do not say what feeds the monitor's C
      stbCentre: s.mono.monoSum,
      ph: { cueInt: ph.cue, comm: ph.comm, center: ph.center, monPre: ph.monPre, cuePre: ph.cuePre, ins: s.monitor.phIns },
      dims: [s.monitor.dim, s.monitor.dimB].map((on) => (on ? dbToGain(s.monitor.dimLevel) : 1)),
    },
    osc: {
      gain: osc.on ? dbToGain(osc.level) : 0,
      gain2: osc.on ? dbToGain(osc.type === 'sine2' ? osc.level2 : osc.level) : 0,
      type: osc.type === 'pink' ? 1 : osc.type === 'burst' ? 2 : 0,
      freq: osc.freq,
      freq2: osc.type === 'sine2' ? osc.freq2 : osc.freq,
      nodes: nodesOf(osc),
      chs: osc.chs.flatMap((on, i) => (on ? [i] : [])),
      mon: osc.mon ? 1 : 0,
      hpf: osc.hpfOn ? osc.hpf : 0, lpf: osc.lpfOn ? osc.lpf : 0, width: osc.width, interval: osc.interval,
    },
    tb: {
      gain: s.ui.talkback ? dbToGain(tb.level) * talkGain(tb, tb.src === 0) : 0,
      src: tb.src,
      nodes: nodesOf(tb),
      jacks: Array.from({ length: N_JACKS }, (_, j) => (tb.outOn && tb.outs[j] ? 1 : 0)),
      hpf: tb.hpfOn ? tb.hpf : 0,
      dim: s.ui.talkback ? dbToGain(tb.dim) : 1,
    },
    comm: { gain: comm.on && comm.src > 0 ? dbToGain(comm.level) * talkGain(comm, false) : 0, hpf: comm.hpfOn ? comm.hpf : 0 },
    sub: SUB_BUSES.map((b) => (s.patch.sub[b].src ? dbToGain(s.patch.sub[b].att) : 0)),
    rec: {
      inputs: [recNode(s.recorder.inputs[0]), recNode(s.recorder.inputs[1])], inGain: dbToGain(s.recorder.inGain),
      outs: [s.recorder.outs[0], s.recorder.outs[1]], outGain: dbToGain(s.recorder.outGain),
    },
    out: { gain: s.io.out.map((_, k) => outSettings(s, k).gain), ms: s.io.out.map((_, k) => outSettings(s, k).ms) },
    rta: s.ui.rta ? s.ui.selected : -1,
  }
}

/** One feed of a row and its gain. */
type Feed = [feed: number, gain: number]
/**
 * What each channel, then TALKBACK, COMM and each Sub In bus (`s`) sums: the feeds playing into its port (model/patch.ts), a Rio input over Dante
 * ('Y1.5', `units`: the Rios on the network) or the rear INPUT ('dm7-1:IN5', the cable end), with the port's phase and M/S decoder (model/ports.ts).
 */
function inputRows(deviceId: string, ports: (string | undefined)[], units: readonly number[], patch: readonly string[], s?: Dm7State): Feed[][] {
  const byPort = new Map<string, number[]>()
  ports.forEach((p, k) => {
    if (p) byPort.set(p, [...(byPort.get(p) ?? []), k])
  })
  const feeds = (p: string | null, g = 1): Feed[] => (p ? (byPort.get(p) ?? []).map((k): Feed => [k, g]) : [])
  const omni = (n: number, g = 1): Feed[] => feeds(`${deviceId}:IN${n}`, s?.io.in[n - 1].inv ? -g : g)
  const of = (p: string | null, src = ''): Feed[] => {
    const rear = p?.startsWith(`${deviceId}:`) ? /:IN(\d+)$/.exec(p) : null
    if (!s || !rear) return feeds(p, /^AES /.test(src) && s?.io.aesInv[Number(src.slice(4)) - 1] ? -1 : 1)
    const n = Number(rear[1])
    const odd = n - 1 + (n % 2)
    const x = s.io.in[odd - 1]
    // M on the odd port, S on the even one: L = M + S, R = M - S
    return x.ms ? [...omni(odd), ...omni(odd + 1, n === odd ? sideGain(x.sGain) : -sideGain(x.sGain))] : omni(n)
  }
  const rear = (n: number) => of(n > 0 ? `${deviceId}:IN${n}` : null)
  const rows = channelPorts(deviceId, units, patch, s?.dante).map((p, ch) => of(p, patch[ch]))
  if (!s) return [...rows, []]
  const sub = (src: string) => (src ? of(channelPort(deviceId, 0, units, src, s.dante), src) : [])
  return [...rows, rear(s.monitor.talkback.src), rear(s.monitor.comm.src), ...SUB_BUSES.map((b) => sub(s.patch.sub[b].src))]
}
export const inputMap = (deviceId: string, ports: (string | undefined)[], units: readonly number[] = [], patch: readonly string[] = [], s?: Dm7State): number[][] =>
  inputRows(deviceId, ports, units, patch, s).map((r) => r.map((f) => f[0]))
/** The gains of `inputMap`'s feeds. */
export const inputGains = (deviceId: string, ports: (string | undefined)[], units: readonly number[] = [], patch: readonly string[] = [], s?: Dm7State): number[][] =>
  inputRows(deviceId, ports, units, patch, s).map((r) => r.map((f) => f[1]))

/** HPFs of the OMNI INs, before the channels (the engine's head amps): port → Hz. */
export const rearHpf = (deviceId: string, s: Dm7State): Record<string, number> => Object.fromEntries(s.io.in.flatMap((x, k) => (x.hpf ? [[`${deviceId}:IN${k + 1}`, x.freq]] : [])))

/**
 * Head amp of each port a channel takes (the Rio's scale, so engine gain = DM7 gain): the DM7 sets the
 * head amps of its Rios over Dante (a real DM7 controls the Rio's HA) and of its rear INPUTs.
 */
export function portGains(deviceId: string, s: Dm7State, units: readonly number[] = []): Record<string, number> {
  const out: Record<string, number> = {}
  for (const k of freeIns(s)) out[`${deviceId}:IN${k + 1}`] = s.io.in[k].gain
  // TALKBACK's and COMM's A.Gain; a channel on the same port shares its head amp and comes after
  for (const t of [s.monitor.talkback, s.monitor.comm]) if (t.src > 0) out[`${deviceId}:IN${t.src}`] = t.gain
  channelPorts(deviceId, units, activeInputs(s.patch), s.dante).forEach((p, k) => {
    if (p) out[p] = s.channels[k].gain
  })
  return out
}

/** Each jack a listener can hear, as a row over the mixer's jacks: OMNI OUT / AES OUT, then the Rio OUTPUTs (model/patch.ts). */
export function listenJacks(units: readonly number[], net?: DanteRoutes): Record<string, number[]> {
  const jacks: Record<string, number[]> = Object.fromEntries(OUTPUT_JACKS.map((j, k) => [j, Array.from({ length: N_JACKS }, (_, i) => (i === k ? 1 : 0))]))
  for (const r of rioOutJacks(units, net)) jacks[r.jack] = Array.from({ length: N_JACKS }, (_, i) => (i === r.port ? 1 : 0))
  return jacks
}
