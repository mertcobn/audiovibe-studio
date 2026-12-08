// Channel identifiers for the CL5.
// Channel counts: OM p9 (72 mono inputs on CL5), OM p8/RM p26 (8 ST IN),
// RM p299 (24 MIX sends, 8 MATRIX sends, 16 DCA groups, 8 mute groups).

export const MONO_INPUT_COUNT = 72 // OM p9
export const ST_IN_COUNT = 8 // RM p26
export const MIX_COUNT = 24 // RM p299
export const MATRIX_COUNT = 8 // RM p299
export const DCA_COUNT = 16 // RM p299
export const MUTE_GROUP_COUNT = 8 // RM p299

export type InputKind = 'mono' | 'stin'
export type OutputKind = 'mix' | 'matrix' | 'stereo' | 'monobus'
export type ChannelKind = InputKind | OutputKind

const range = (n: number) => Array.from({ length: n }, (_, i) => i + 1)

/** CH1 … CH72 */
export const MONO_INPUT_IDS = range(MONO_INPUT_COUNT).map((n) => `CH${n}`)
/** ST IN 1L, 1R … 8L, 8R. Each side is a channel of its own (RM p6). */
export const ST_IN_IDS = range(ST_IN_COUNT).flatMap((n) => [`STIN${n}L`, `STIN${n}R`])
export const MIX_IDS = range(MIX_COUNT).map((n) => `MIX${n}`)
export const MATRIX_IDS = range(MATRIX_COUNT).map((n) => `MTRX${n}`)
export const STEREO_IDS = ['STL', 'STR']
export const MONO_BUS_ID = 'MONO'

export const INPUT_IDS = [...MONO_INPUT_IDS, ...ST_IN_IDS]
export const OUTPUT_IDS = [...MIX_IDS, ...MATRIX_IDS, ...STEREO_IDS, MONO_BUS_ID]
export const ALL_CHANNEL_IDS = [...INPUT_IDS, ...OUTPUT_IDS]

export function channelKind(id: string): ChannelKind {
  if (id.startsWith('CH')) return 'mono'
  if (id.startsWith('STIN')) return 'stin'
  if (id.startsWith('MIX')) return 'mix'
  if (id.startsWith('MTRX')) return 'matrix'
  if (id === 'STL' || id === 'STR') return 'stereo'
  if (id === MONO_BUS_ID) return 'monobus'
  throw new Error(`Unknown channel id: ${id}`)
}

export function isInput(id: string): boolean {
  return id.startsWith('CH') || id.startsWith('STIN')
}

/** Short label shown above the channel name, e.g. "CH1", "ST IN1L", "MIX3". */
export function channelLabel(id: string): string {
  if (id.startsWith('STIN')) return `ST IN${id.slice(4)}`
  if (id.startsWith('MTRX')) return `MATRIX${id.slice(4)}`
  if (id === 'STL') return 'ST L'
  if (id === 'STR') return 'ST R'
  return id
}

/** The other half of a stereo channel (ST IN L/R, STEREO L/R), or undefined. */
export function stereoPartner(id: string): string | undefined {
  if (id.startsWith('STIN')) {
    const base = id.slice(0, -1)
    return id.endsWith('L') ? `${base}R` : `${base}L`
  }
  if (id === 'STL') return 'STR'
  if (id === 'STR') return 'STL'
  return undefined
}
