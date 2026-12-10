// The console signal path from the I/O device inputs to the buses (OM p63 Block Diagram:
// CH 1-72, ST IN, MIX 1-24, MATRIX 1-8 and STEREO L,R,MONO(C) blocks).
//
// Input channel: patch → Ø → digital gain → HPF → PRE EQ → ATT + 4-band EQ → dynamics (the
// mixer's nodes, nodeGraph.ts) → insert → fader + DCA → [ON] → TO ST PAN / TO MONO / LCR+CSR → STEREO L,
// R and MONO buses, and sends to the MIX and MATRIX buses (TO MIX / TO MATRIX, below).
// Output channel (MIX, MATRIX, STEREO, MONO): bus → insert → EQ → (dynamics) → LEVEL → BAL
// → [ON] → out. MIX channels also feed STEREO/MONO (TO ST) and MATRIX; STEREO/MONO feed MATRIX.
//
// Everything but the HPF and EQ is a linear gain. The HPF and EQ run in the mixer, one node per
// channel and per bus (nodeGraph.ts): in graph mode (busFeeds(…, graph = true)) a row reads a
// channel or a bus at a node column (consoleSources.ts nodeColumn) and feeds[bus] is what goes into
// the bus's node. In flat mode, used by the tests, every node passes its input unchanged (the
// filters flat): a row is expanded down to the device inputs and a bus fed by another bus (MIX →
// STEREO, MIX → MATRIX) gets that bus's feeds times the gain between them.

import type { Source } from './sourceBasis'
import type { ConsoleState } from './console'
import { stepToDb } from './fader'
import { dcaLevelDb, groupGain, groupMuted } from './groups'
import { channelKind, INPUT_IDS, MATRIX_IDS, MIX_COUNT, MIX_IDS, MONO_BUS_ID, STEREO_IDS } from './ids'
import { insertBefore, insertPasses } from './insert'
import { oscRow } from './oscillator'
import { BUS_IDS, nodeColumn, zeroRow, type NodePoint } from './consoleSources'
import { talkbackRow, talkbackTo } from './talkback'
import { channelInputRow } from './lrMono'
import { destPair, isFixedDest, isMatrixDest, isStereoDest, sendDestId, SEND_DEST_COUNT, sendSlot } from './buses'
import { balanceGain, pairBalanceGain, pairPan, toStereoGains } from './stereo'

const dbToLinear = (db: number) => (db === -Infinity ? 0 : Math.pow(10, db / 20))

export { BUS_IDS }
export type BusId = string

/** Per bus, the linear gain from each input of one I/O device (index 0 = input 1), then from the oscillator (oscillator.ts). */
export type BusFeeds = Record<BusId, number[]>

/** Per input channel, its patched signal as gains from each device input (lrMono.ts channelInputRow). */
export type InputRows = Record<string, number[] | null>

/** The input rows each busFeeds() result was built from, so later stages see the same channel inputs. */
const rowsOf = new WeakMap<BusFeeds, InputRows>()

/** An input channel's patched signal as busFeeds() saw it (rack returns included). */
export function inputRow(c: ConsoleState, feeds: BusFeeds, id: string, device: Source, inputs: number): number[] | null {
  const rows = rowsOf.get(feeds)
  return rows && id in rows ? rows[id] : channelInputRow(c, id, device, inputs)
}

export const isBus = (id: string): boolean => BUS_IDS.includes(id)

/** Bus feeds built in graph mode: rows read the node columns. */
const graphFeeds = new WeakSet<BusFeeds>()
export const isGraph = (feeds: BusFeeds): boolean => graphFeeds.has(feeds)

/** A row that carries one column at unity. */
export function unitRow(inputs: number, col: number): number[] {
  const r = zeroRow(inputs)
  r[col] = 1
  return r
}

/** Where a tap reads an input channel: its patched signal (before the HPF), PRE EQ (after the HPF) or POST EQ. */
export type ChannelPoint = 'PRE HPF' | NodePoint

/**
 * An input channel's signal at a point, before the digital gain (the gains of signalPath.ts add it):
 * in graph mode a node column, in flat mode the patched signal. Null when nothing is patched.
 */
export function channelRow(c: ConsoleState, feeds: BusFeeds, id: string, device: Source, inputs: number, point: ChannelPoint): number[] | null {
  const raw = inputRow(c, feeds, id, device, inputs)
  if (!raw || point === 'PRE HPF' || !graphFeeds.has(feeds)) return raw
  return unitRow(inputs, nodeColumn(inputs, id, point))
}

/** A bus's signal before (PRE EQ) or after its EQ (POST EQ). */
export function busRow(feeds: BusFeeds, id: BusId, inputs: number, point: NodePoint): number[] {
  return graphFeeds.has(feeds) ? unitRow(inputs, nodeColumn(inputs, id, point)) : feeds[id]
}

/**
 * The side of a stereo signal a channel carries: ST IN L/R, STEREO L/R, and MIX/MATRIX buses of a
 * pair set to STEREO in BUS SETUP (odd = L, RM p223); null for a mono channel.
 */
export function stereoSide(c: ConsoleState, id: string): 'L' | 'R' | null {
  const kind = channelKind(id)
  if (kind === 'stin') return id.endsWith('L') ? 'L' : 'R'
  if (kind === 'stereo') return id === 'STL' ? 'L' : 'R'
  if (kind !== 'mix' && kind !== 'matrix') return null
  const n = Number(id.replace(/\D/g, ''))
  const pair = (kind === 'mix' ? c.buses.mix : c.buses.matrix)[Math.floor((n - 1) / 2)]
  return pair.stereo ? (n % 2 ? 'L' : 'R') : null
}

// ---------------------------------------------------------------------------
// Input channels
// ---------------------------------------------------------------------------

/**
 * Gain of an input channel from its input to the TO ST/MONO section: digital gain, Ø, fader and
 * DCA levels, [ON] and mute groups (groups.ts). 0 when the channel is off, muted or its insert
 * does not pass the signal (insert.ts); every insert point lies before the buses.
 */
export function inputChannelGain(c: ConsoleState, id: string): number {
  return insertPasses(c, id) ? postOnGain(c, id) : 0
}

/** Gain of an input channel after Ø and the digital gain (PRE HPF), whatever its insert does. */
export function postDigitalGain(c: ConsoleState, id: string): number {
  const ch = c.channels[id]
  const level = dbToLinear(ch.digitalGain)
  return ch.phase ? -level : level
}

/** Gain of an input channel right after [ON]: fader, DCA levels, [ON] and mute groups; no insert rule. */
export function postOnGain(c: ConsoleState, id: string): number {
  const ch = c.channels[id]
  if (!ch.on) return 0
  return postDigitalGain(c, id) * dbToLinear(stepToDb(ch.fader) + dcaLevelDb(c, id)) * groupGain(c, id)
}

/**
 * Mutes acting on the pre-fader sends of an input channel. The [ON] key switches the sends too
 * (the send ON switches are ganged with it on OM p63). A muted DCA mutes them only with DCA MUTE
 * TARGET PRE&POST (RM p66). TODO(verify): mute groups and their dimmer act on the pre-fader sends.
 */
function preSendMute(c: ConsoleState, id: string): number {
  const ch = c.channels[id]
  if (!ch.on) return 0
  if (!groupMuted(c, id) || ch.tempUnmute) return 1
  if (ch.dca.some((on, g) => on && !c.dcas[g].on && c.dcas[g].muteTarget === 'prepost')) return 0
  let db = Infinity
  if (!ch.muteSafe) ch.mute.forEach((on, g) => on && c.muteGroups[g].on && (db = Math.min(db, c.muteGroups[g].dimmer)))
  return db === Infinity ? 1 : dbToLinear(db)
}

/** Gain of an input channel at a pre-fader send point (PRE EQ or PRE FADER, BUS SETUP RM p223). */
function preSendGain(c: ConsoleState, id: string, point: 'PRE EQ' | 'PRE FADER'): number {
  if (insertBefore(c.channels[id], point) && !insertPasses(c, id)) return 0
  return postDigitalGain(c, id) * preSendMute(c, id)
}

/**
 * Gain of a send from an input channel to a MIX or MATRIX bus (OM p63 "To MIX" / "To MATRIX"):
 * FIXED: POST ON, send [ON] only, a STEREO pair takes POST PAN L/R (the TO ST pan).
 * VARI: PRE (PRE EQ or PRE FADER of the bus pair) or POST ON, send [ON] and LEVEL; a STEREO pair
 * is panned by the send's pan, or by the TO ST pan with PAN LINK (RM p223).
 */
export function inputSendGain(c: ConsoleState, id: string, dest: number): number {
  return inputSendTap(c, id, dest).gain
}

/** A send's gain and the point it taps: PRE EQ for a VARI [PRE EQ] pre send, else after the EQ. */
export function inputSendTap(c: ConsoleState, id: string, dest: number): { gain: number; point: NodePoint } {
  const post = (gain: number) => ({ gain, point: 'POST EQ' as NodePoint })
  const ch = c.channels[id]
  const send = ch.sends[dest]
  if (!send?.on) return post(0)
  const stereo = isStereoDest(c.buses, dest)
  const side = dest % 2 === 0 ? 0 : 1 // odd bus (MIX1) = L
  const pan = (p: number) => (stereo ? pairPan(p, stereoSide(c, id), ch.panMode)[side] : 1)
  if (!isMatrixDest(dest) && isFixedDest(c.buses, dest)) return post(inputChannelGain(c, id) * pan(ch.pan))
  const level = dbToLinear(stepToDb(send.level))
  if (level === 0) return post(0) // a VARI send at -∞ (most of them): nothing to work out
  const pair = destPair(c.buses, dest)
  const preEq = send.pre && pair.type === 'VARI_PRE_EQ'
  const at = send.pre ? preSendGain(c, id, preEq ? 'PRE EQ' : 'PRE FADER') : inputChannelGain(c, id)
  return { gain: at * level * pan(pair.panLink ? ch.pan : send.pan), point: preEq ? 'PRE EQ' : 'POST EQ' }
}

// ---------------------------------------------------------------------------
// Output channels
// ---------------------------------------------------------------------------

/**
 * Gains of an output channel at its output metering points (RM p120): PRE EQ relative to the bus
 * sum, PRE FADER and POST ON relative to the signal after its EQ (dynamics do not process the sound).
 * POST ON is the channel output: LEVEL, BAL (STEREO only), [ON] and mute groups.
 */
export interface OutputStage {
  preEq: number
  preFader: number
  postOn: number
}

export function outputStage(c: ConsoleState, id: BusId): OutputStage {
  const ch = c.channels[id]
  const cut = !insertPasses(c, id)
  const preEq = cut && insertBefore(ch, 'PRE EQ') ? 0 : 1
  const preFader = cut && insertBefore(ch, 'PRE FADER') ? 0 : 1
  return { preEq, preFader, postOn: cut ? 0 : outputLevel(c, id) }
}

/**
 * LEVEL, BAL, [ON] and mute groups of an output channel; no insert rule. BAL: the STEREO channel's,
 * and a STEREO MIX/MATRIX pair's (OM p63; stereo.ts pairBalanceGain). `bal` false leaves BAL out:
 * the TO ST of a stereo MIX pans with the same knob (toStereoGains), so it is not applied twice.
 */
export function outputLevel(c: ConsoleState, id: BusId, bal = true): number {
  const ch = c.channels[id]
  if (!ch.on) return 0
  const kind = channelKind(id)
  const side = kind === 'mix' || kind === 'matrix' ? stereoSide(c, id) : null
  const b = !bal ? 1 : kind === 'stereo' ? balanceGain(ch.pan, id === 'STL' ? 'L' : 'R') : side ? pairBalanceGain(ch.pan, side) : 1
  return dbToLinear(stepToDb(ch.fader) + dcaLevelDb(c, id)) * b * groupGain(c, id)
}

/**
 * Gain of a send from an output channel (MIX, STEREO, MONO) to MATRIX bus `m` (0-7), relative to
 * the source bus sum: PRE FADER (after a pre-fader insert) or POST ON, send [ON] and LEVEL, and
 * PAN/BAL to a STEREO MATRIX pair (OM p63 MIX and STEREO blocks). The output [ON] key is not
 * ganged with these sends in the block diagram.
 */
export function outputSendGain(c: ConsoleState, id: BusId, m: number): number {
  const ch = c.channels[id]
  const slot = sendSlot(id, MIX_COUNT + m)
  const send = slot === undefined ? undefined : ch.sends[slot]
  if (!send?.on) return 0
  const s = outputStage(c, id)
  const at = send.pre ? s.preFader : s.postOn
  const stereo = isStereoDest(c.buses, MIX_COUNT + m)
  const pan = stereo ? pairPan(send.pan, stereoSide(c, id), ch.panMode)[m % 2] : 1
  return at * dbToLinear(stepToDb(send.level)) * pan
}

// ---------------------------------------------------------------------------
// All buses
// ---------------------------------------------------------------------------

const addScaled = (to: number[], from: number[], k: number) => {
  if (k !== 0) from.forEach((f, i) => (to[i] += f * k))
}

/**
 * How much of each input of an I/O device reaches every bus: the sum over every input channel
 * that hears the input (patch chain and ST IN LR-MONO SELECT, lrMono.ts), then the buses that feed
 * other buses in signal order: MIX → STEREO/MONO, then MIX/STEREO/MONO → MATRIX.
 * Two channels on one input add up; with Ø on one of them they cancel. The oscillator replaces the
 * input of the channels it is sent to and adds onto the buses it is sent to (oscillator.ts); talkback
 * adds onto its buses (talkback.ts).
 * `returns` gives what each rack output carries (rackPath.ts consoleFeeds); without it a channel
 * patched to a rack output hears nothing.
 */
export function busFeeds(c: ConsoleState, device: Source, inputs: number, returns: Record<string, number[]> = {}, graph = false): BusFeeds {
  const feeds: BusFeeds = Object.fromEntries(BUS_IDS.map((b) => [b, zeroRow(inputs)]))
  const rows: InputRows = {}
  rowsOf.set(feeds, rows)
  if (graph) graphFeeds.add(feeds)
  for (const id of INPUT_IDS) {
    const row = (rows[id] = channelInputRow(c, id, device, inputs, returns))
    if (!row) continue
    // graph mode: one node column (a direct write, no full-row sum); flat mode: the patched signal
    const preCol = nodeColumn(inputs, id, 'PRE EQ')
    const add = (bus: string, point: NodePoint, g: number) => {
      if (g === 0) return
      if (graph) feeds[bus][point === 'PRE EQ' ? preCol : preCol + 1] += g
      else addScaled(feeds[bus], row, g)
    }
    const toSt = inputChannelGain(c, id)
    if (toSt !== 0) {
      const to = toStereoGains(c.channels[id], stereoSide(c, id))
      add('STL', 'POST EQ', toSt * to.l)
      add('STR', 'POST EQ', toSt * to.r)
      add(MONO_BUS_ID, 'POST EQ', toSt * to.c)
    }
    for (let d = 0; d < SEND_DEST_COUNT; d++) {
      const tap = inputSendTap(c, id, d)
      add(sendDestId(d), tap.point, tap.gain)
    }
  }
  // The oscillator and talkback assigned to a bus are added onto it (RM p114 signal flow)
  const tb = c.monitor.talkback.on ? talkbackRow(c, device, inputs) : null
  for (const bus of BUS_IDS) {
    const osc = oscRow(c, bus, inputs)
    if (osc) addScaled(feeds[bus], osc, 1)
    if (tb && talkbackTo(c, bus)) addScaled(feeds[bus], tb, 1)
  }
  // MIX channels → STEREO/MONO (TO ST of the MIX block, after its [ON])
  for (const mix of MIX_IDS) {
    // the TO ST of a stereo pair pans with its BAL knob already (toStereoGains)
    const out = insertPasses(c, mix) ? outputLevel(c, mix, false) : 0
    if (out === 0) continue
    const to = toStereoGains(c.channels[mix], stereoSide(c, mix))
    const from = busRow(feeds, mix, inputs, 'POST EQ')
    addScaled(feeds.STL, from, out * to.l)
    addScaled(feeds.STR, from, out * to.r)
    addScaled(feeds[MONO_BUS_ID], from, out * to.c)
  }
  // MIX, STEREO and MONO → MATRIX (PRE FADER and POST ON both come after the EQ)
  for (const src of [...MIX_IDS, ...STEREO_IDS, MONO_BUS_ID]) {
    const from = busRow(feeds, src, inputs, 'POST EQ')
    MATRIX_IDS.forEach((mtrx, m) => addScaled(feeds[mtrx], from, outputSendGain(c, src, m)))
  }
  return feeds
}
