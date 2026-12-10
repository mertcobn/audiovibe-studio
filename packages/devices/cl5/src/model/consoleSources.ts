// The console's signal rows (signalPath.ts BusFeeds and every row built from them): the linear gain
// from each input of the I/O device (index 0 = input 1), then from the console's own sources:
// the oscillator's ODD(L) and EVEN(R) (oscillator.ts) and the TALKBACK jack (talkback.ts), then
// the reverb sound of EFFECT racks 1-8, L and R (reverb.ts): made inside the mixer from the rack's
// input, so a reverb return is a source like the others; then the output of every rack unit that
// processes (rackProc.ts), made in the mixer too. Then the node columns: the signal of every
// input channel and every bus at its PRE EQ and POST EQ points, made in the mixer by its HPF and EQ
// (audio/eqDsp.ts, nodeGraph.ts). A row that reads a node column hears the channel or bus as
// processed. The audio engine feeds the mixer in the same order (engine.ts).

import { INPUT_IDS, MATRIX_IDS, MIX_IDS, MONO_BUS_ID, STEREO_IDS } from './ids'

/** The console's own sources after the device inputs, in row order. */
export const CONSOLE_SOURCES = ['OSC L', 'OSC R', 'TB IN'] as const

/** The reverb sound of each EFFECT rack, after the console sources: FX1 L, FX1 R … FX8 R. */
export const FX_WET_SOURCES: string[] = Array.from({ length: 8 }, (_, i) => [`FX${i + 1} WET L`, `FX${i + 1} WET R`]).flat()

/**
 * The output of every rack unit that processes the sound (rackProc.ts), after the reverb sounds:
 * GEQ racks 1-16, EFFECT racks 1-8, PREMIUM racks 1-8, L (unit A) and R (unit B) each. Made in
 * the mixer from the rack's input.
 */
export const RACK_OUT_SOURCES: string[] = [
  ...Array.from({ length: 16 }, (_, i) => `GEQ${i + 1}`),
  ...Array.from({ length: 8 }, (_, i) => `FX${i + 1}`),
  ...Array.from({ length: 8 }, (_, i) => `PR${i + 1}`),
].flatMap((r) => [`${r} OUT L`, `${r} OUT R`])

/** First rack output column. */
export const rackOutBase = (inputs: number): number => inputs + CONSOLE_SOURCES.length + FX_WET_SOURCES.length

/** Every bus, in the order the audio engine uses them: STEREO L and R first (its output 0). */
export const BUS_IDS: readonly string[] = [...STEREO_IDS, MONO_BUS_ID, ...MIX_IDS, ...MATRIX_IDS]

/** The processing nodes, in column order: every input channel, then every bus. */
export const NODE_IDS: readonly string[] = [...INPUT_IDS, ...BUS_IDS]
const NODE_INDEX = new Map(NODE_IDS.map((id, k) => [id, k]))
export const nodeIndex = (id: string): number => NODE_INDEX.get(id) ?? -1

/** The two columns of a node: PRE EQ (an input channel: after its HPF) and POST EQ (after ATT and the 4 bands). */
export type NodePoint = 'PRE EQ' | 'POST EQ'

/** First node column. */
export const nodeBase = (inputs: number): number => rackOutBase(inputs) + RACK_OUT_SOURCES.length

/** Column of a channel's or bus's signal at a node point. */
export const nodeColumn = (inputs: number, id: string, point: NodePoint): number => nodeBase(inputs) + 2 * nodeIndex(id) + (point === 'POST EQ' ? 1 : 0)

/** Length of a signal row for an I/O device with `inputs` inputs. */
export const rowWidth = (inputs: number): number => nodeBase(inputs) + 2 * NODE_IDS.length

/** Column of the reverb sound of EFFECT rack n (1-8), side L or R. */
export const fxWetColumn = (inputs: number, n: number, side: 'L' | 'R'): number => inputs + CONSOLE_SOURCES.length + (n - 1) * 2 + (side === 'R' ? 1 : 0)

/** A silent signal row. */
export const zeroRow = (inputs: number): number[] => Array<number>(rowWidth(inputs)).fill(0)

/** Index of a console source in a signal row. */
export const sourceColumn = (inputs: number, source: (typeof CONSOLE_SOURCES)[number]): number => inputs + CONSOLE_SOURCES.indexOf(source)
