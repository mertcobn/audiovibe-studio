// The Rio's own output stage, after the mixer (Mert, 28 Aralık 2026: "gecikme Rio'nun kendi çıkışında
// olmalı"). A mixer gives each listened Rio OUT jack on a channel of its stage output; here each jack takes
// the Rio's OUTPUT GAIN, PHS and DLY (Rio3224-D3 RM p.27) and is placed in the computer's speakers like
// the speaker or in-ear plugged into it. A Rio3224-D3's PHONES (RM p.16, p.27-28) is heard from here too:
// an INPUT source after its head amp (the engine's Rio inputs), an OUTPUT source after this stage.
// Every source (the site's tracks, uploads, the DAW) plays into the same Rio inputs and the same mixers,
// so all of them come through this stage.

import { createStore } from 'zustand/vanilla'
import { CENTRE, type Listener } from './listen'

/** Rio OUT jacks a mixer can give the stage at once (more listened jacks play without the Rio's own settings). */
export const STAGE_MAX = 16
/** The longest output delay, seconds: Rio3224-D3 DLY up to 1000 ms (RM p.27; TODO(verify) the range is not printed). */
export const STAGE_DELAY_MAX_S = 1

type Row = number[]

/** One jack on the stage: the Rio's output settings and where it is heard. */
export interface StageJack {
  /** 'Y1.OUT3': a Rio on the network (UNIT ID 1), its OUTPUT 3 (17-24: AES/EBU). */
  jack: string
  /** OUTPUT GAIN and PHS, linear (−1: phase turned). 0 while the Rio is muted. */
  trim: number
  /** DLY, ms (0: off). */
  delayMs: number
  /** Into the computer's speakers: full range L, R, the subs L, R. */
  to: [number, number, number, number]
  /** Into a Rio's PHONES L, R (its OUTPUT source). */
  phones: [number, number]
}

/** A Rio3224-D3's PHONES while it is the one heard: INPUT sources (head amp ports, 'Y1.5') and its level. */
export interface StagePhones {
  /** The ports on PHONES L and R. */
  ports: [string[], string[]]
  /** PHONES level, linear. */
  gain: number
}

export interface RioStage {
  jacks: StageJack[]
  phones: StagePhones | null
}

export const rioStage = createStore<RioStage>(() => ({ jacks: [], phones: null }))

let stageKey = JSON.stringify(rioStage.getState())
/** Changes the stage only when something in it changed (mixers rebuild their rows on every change). */
export function setRioStage(s: RioStage): void {
  const key = JSON.stringify(s)
  if (key === stageKey) return
  stageKey = key
  rioStage.setState(s)
}

/** A jack of a Rio on the network (Rio3224-D, -D2, -D3): Y<UNIT ID>.OUT<n>. */
export const isRioOutJack = (jack: string): boolean => /^Y\d+\.OUT\d+$/.test(jack)

export interface OutSettings {
  trim: number
  delayMs: number
}

/**
 * The stage for the listened speakers: every Rio OUT jack a listener is plugged into, with the Rio's settings
 * (`outs`, jacks not listed: 1, no delay) and its place, as listenRows places it. `phones`: OUTPUT sources of a
 * Rio's PHONES (jack and which ears), added after the listened ones.
 */
export function stageFor(listeners: Listener[], outs: Record<string, OutSettings>, phones: [string, [number, number]][] = []): StageJack[] {
  const list: StageJack[] = []
  const at = (jack: string): StageJack | null => {
    let j = list.find((x) => x.jack === jack)
    if (!j && list.length < STAGE_MAX) list.push((j = { jack, trim: outs[jack]?.trim ?? 1, delayMs: outs[jack]?.delayMs ?? 0, to: [0, 0, 0, 0], phones: [0, 0] }))
    return j ?? null
  }
  const add = (jack: string | null | undefined, side: 0 | 1, sub: boolean, k: number) => {
    if (!jack || !isRioOutJack(jack)) return
    const j = at(jack)
    if (j) j.to[(sub ? 2 : 0) + side] += k
  }
  for (const l of listeners) {
    const [a, b] = l.inputs
    if (l.place === 'L') add(a, 0, l.sub, 1)
    else if (l.place === 'R') add(a, 1, l.sub, 1)
    else if (l.place === 'C') {
      add(a, 0, l.sub, CENTRE)
      add(a, 1, l.sub, CENTRE)
    } else {
      add(a, 0, l.sub, 1)
      add(b, 1, l.sub, 1)
    }
  }
  for (const [jack, ears] of phones) {
    const j = at(jack)
    if (j) j.phones = [j.phones[0] + ears[0], j.phones[1] + ears[1]]
  }
  return list
}

/** The listeners without the jacks the stage carries (the mixer leaves those to the stage). */
export function offStage(listeners: Listener[], list: StageJack[] = rioStage.getState().jacks): Listener[] {
  const on = new Set(list.map((j) => j.jack))
  return listeners.map((l) => (l.inputs.some((j) => j && on.has(j)) ? { ...l, inputs: l.inputs.map((j) => (j && on.has(j) ? null : j)) } : l))
}

/** A mixer's stage output: STAGE_MAX rows over its columns, the row of each stage jack (zeros where it has none). */
export function stageRows(jacks: Record<string, Row>, columns: number, list: StageJack[] = rioStage.getState().jacks): Row[] {
  return Array.from({ length: STAGE_MAX }, (_, k) => {
    const row = list[k] ? jacks[list[k].jack] : undefined
    return row ? Array.from({ length: columns }, (_, i) => row[i] ?? 0) : Array<number>(columns).fill(0)
  })
}

/** PHONES level knob 0…10 as a gain. TODO(verify) the knob's curve is not printed: 0 off, 10 unity, 4 dB a step. */
export function phonesGain(level: number): number {
  return level <= 0 ? 0 : 10 ** (((Math.min(10, level) - 10) * 4) / 20)
}

/** The engine's half of the stage: Web Audio nodes from the mixers' stage outputs to the computer's speakers. */
export interface StageNodes {
  /** Where a mixer connects its stage output (STAGE_MAX channels). */
  input: AudioNode
  apply(s: RioStage, feedPorts: string[]): void
}

export function buildStage(ctx: BaseAudioContext, main: AudioNode, sub: AudioNode, tracks: AudioNode): StageNodes {
  const input = ctx.createChannelSplitter(STAGE_MAX)
  const toMain = ctx.createChannelMerger(2)
  const toSub = ctx.createChannelMerger(2)
  toMain.connect(main)
  toSub.connect(sub)
  const ear = [ctx.createGain(), ctx.createGain()]
  const ears = ctx.createChannelMerger(2)
  const level = ctx.createGain()
  level.gain.value = 0
  ear.forEach((g, k) => g.connect(ears, 0, k))
  ears.connect(level)
  level.connect(main)
  const lanes = Array.from({ length: STAGE_MAX }, (_, k) => {
    const trim = ctx.createGain()
    const delay = ctx.createDelay(STAGE_DELAY_MAX_S + 0.01)
    input.connect(trim, k)
    trim.connect(delay)
    const outs = [0, 1, 2, 3, 4, 5].map((o) => {
      const g = ctx.createGain()
      g.gain.value = 0
      delay.connect(g)
      // the mergers take L / R on their inputs 0 / 1; each PHONES side is its own one-input gain
      if (o < 4) g.connect(o < 2 ? toMain : toSub, 0, o & 1)
      else g.connect(ear[o - 4])
      return g
    })
    return { trim, delay, outs }
  })
  let ports = ''
  return {
    input,
    apply(s, feedPorts) {
      lanes.forEach((l, k) => {
        const j = s.jacks[k]
        l.trim.gain.value = j ? j.trim : 0
        l.delay.delayTime.value = j ? Math.min(STAGE_DELAY_MAX_S, j.delayMs / 1000) : 0
        const gains = j ? [...j.to, ...j.phones] : [0, 0, 0, 0, 0, 0]
        l.outs.forEach((g, o) => (g.gain.value = gains[o]))
      })
      level.gain.value = s.phones?.gain ?? 0
      // INPUT sources: the feeds playing into those ports
      const want = JSON.stringify([s.phones?.ports ?? null, feedPorts])
      if (want === ports) return
      ports = want
      ear.forEach((e) => {
        try {
          tracks.disconnect(e)
        } catch {
          // nothing connected yet
        }
      })
      if (!s.phones) return
      feedPorts.forEach((port, i) => s.phones!.ports.forEach((list, side) => list.includes(port) && tracks.connect(ear[side], i)))
    },
  }
}
