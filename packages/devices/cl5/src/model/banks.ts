// Fader banks: which channels the top-panel blocks control.
// Block layout and Bank Select key labels: OM p10, p11, p13; RM p209.

import { SCENE_000 } from './scene000'

/**
 * What a single channel strip controls.
 * - a channel id ("CH5", "STIN1L", "MIX3", "MTRX2", "MONO")
 * - a stereo pair ("STIN1", "ST"): one strip for both sides; [SEL] alternates L/R (OM p11, p15)
 * - a DCA group ("DCA4")
 * - the monitor level ("MONITOR", RM p106)
 * - "" when the strip is empty
 */
export type StripTarget = string

const seq = (prefix: string, from: number, to: number, suffix = '') =>
  Array.from({ length: to - from + 1 }, (_, i) => `${prefix}${from + i}${suffix}`)

const pad = (list: StripTarget[], size: number) => [...list, ...Array(Math.max(0, size - list.length)).fill('')]

export function isDca(t: StripTarget): boolean {
  return t.startsWith('DCA')
}

/** The strip of the MONITOR fader (RM p106). */
export function isMonitor(t: StripTarget): boolean {
  return t === 'MONITOR'
}

/** True for a strip that controls both sides of a stereo channel. */
export function isPair(t: StripTarget): boolean {
  return t === 'ST' || /^STIN\d$/.test(t)
}

/** Channel ids a strip writes to. Pairs control both sides (RM p6). */
export function stripChannels(t: StripTarget): string[] {
  if (t === '' || isDca(t) || isMonitor(t)) return []
  if (t === 'ST') return ['STL', 'STR']
  if (/^STIN\d$/.test(t)) return [`${t}L`, `${t}R`]
  return [t]
}

/** Strip that shows a given channel inside a pair, used to resolve [SEL]. */
export function pairOf(channelId: string): StripTarget | undefined {
  if (channelId === 'STL' || channelId === 'STR') return 'ST'
  const m = /^(STIN\d)[LR]$/.exec(channelId)
  return m ? m[1] : undefined
}

/** Contents of the custom fader banks ("A1" … "C6"), set from the logged-in user's USER SETUP (RM p208-209). */
let customBanks: Record<string, StripTarget[]> = {}
let masterStrips: StripTarget[] = ['ST', 'MONO']

export function setCustomBanks(custom: Record<string, StripTarget[]>, master: StripTarget[]): void {
  customBanks = custom
  masterStrips = master
}

/** Strips of a bank: custom banks come from USER SETUP. */
export function bankStrips(b: BankKey): StripTarget[] {
  const m = /^CUSTOM (\w\d)$/.exec(b.label)
  return m ? pad(customBanks[m[1]] ?? [], b.strips.length) : b.strips
}

/** The two MASTER fader strips (RM p209: assignable in CUSTOM FADER, ST and MONO by default). */
export function masterStripTargets(): StripTarget[] {
  return masterStrips
}

export interface BankKey {
  label: string
  strips: StripTarget[]
}

// ---- Block A: 16 strips (OM p9, p10) ----
export const BLOCK_A_STRIPS = 16
export const BLOCK_A_BANKS: BankKey[] = [
  { label: '1-16', strips: seq('CH', 1, 16) },
  { label: '17-32', strips: seq('CH', 17, 32) },
  { label: '33-48', strips: seq('CH', 33, 48) },
  { label: '49-64', strips: seq('CH', 49, 64) },
  { label: '65-72', strips: pad(seq('CH', 65, 72), 16) },
  // ST IN on Block A: L on odd strips, R on even strips (OM p11)
  { label: 'ST IN', strips: Array.from({ length: 8 }, (_, i) => [`STIN${i + 1}L`, `STIN${i + 1}R`]).flat() },
  { label: 'DCA', strips: seq('DCA', 1, 16) },
  { label: 'CUSTOM A1', strips: pad([], 16) }, // contents from USER SETUP (bankStrips); empty on the RM p208 screenshot
  { label: 'CUSTOM A2', strips: pad([], 16) },
]

// ---- Centralogic (Block B): 8 strips (OM p13) ----
// Left label is used after [INPUT], right label after [OUTPUT].
export const CENTRALOGIC_STRIPS = 8
export const CENTRALOGIC_INPUT_BANKS: BankKey[] = [
  { label: '1-8', strips: seq('CH', 1, 8) },
  { label: '9-16', strips: seq('CH', 9, 16) },
  { label: '17-24', strips: seq('CH', 17, 24) },
  { label: '25-32', strips: seq('CH', 25, 32) },
  { label: '33-40', strips: seq('CH', 33, 40) },
  { label: '41-48', strips: seq('CH', 41, 48) },
  { label: '49-56', strips: seq('CH', 49, 56) },
  { label: '57-64', strips: seq('CH', 57, 64) },
  { label: '65-72', strips: seq('CH', 65, 72) },
]
export const CENTRALOGIC_OUTPUT_BANKS: BankKey[] = [
  { label: 'DCA 1-8', strips: seq('DCA', 1, 8) },
  { label: 'DCA 9-16', strips: seq('DCA', 9, 16) },
  { label: 'MIX 1-8', strips: seq('MIX', 1, 8) },
  { label: 'MIX 9-16', strips: seq('MIX', 9, 16) },
  { label: 'MIX 17-24', strips: seq('MIX', 17, 24) },
  { label: 'MATRIX', strips: seq('MTRX', 1, 8) },
  { label: 'STEREO', strips: pad([...SCENE_000.centralogicStereoBank, 'MONITOR'], 8) }, // the monitor fader: RM p106, its place TODO(verify)
  { label: 'ST IN', strips: seq('STIN', 1, 8) },
  { label: 'CUSTOM B1', strips: pad([], 8) }, // TODO(verify)
]

// ---- Block C: 8 strips, CL5 only (OM p9, p10) ----
export const BLOCK_C_STRIPS = 8
export const BLOCK_C_BANKS: BankKey[] = [
  { label: 'DCA 1-8', strips: seq('DCA', 1, 8) },
  { label: 'DCA 9-16', strips: seq('DCA', 9, 16) },
  { label: 'ST IN', strips: seq('STIN', 1, 8) },
  ...[1, 2, 3, 4, 5, 6].map((n) => ({ label: `CUSTOM C${n}`, strips: pad([], 8) })), // TODO(verify)
]

// ---- Master section: 2 strips, STEREO and MONO by default (OM p15) ----
export const MASTER_STRIPS: StripTarget[] = ['ST', 'MONO']

export function centralogicBanks(mode: 'input' | 'output'): BankKey[] {
  return mode === 'input' ? CENTRALOGIC_INPUT_BANKS : CENTRALOGIC_OUTPUT_BANKS
}
