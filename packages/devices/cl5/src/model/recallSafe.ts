// Recall Safe (RM p73-76): channels, parameters and DCA groups excluded from scene recalls.
// The settings apply to every scene, so they live outside the scene data. A channel is set per
// [SEL] unit ("CH5", "STIN3", "MIX2", "MTRX1", "ST", "MONO"); both sides of a stereo channel share it.
// Scene recall itself comes with SCENE LIST; `isRecallSafe` is what it will ask.

import { channelKind, DCA_COUNT, MATRIX_IDS, MIX_IDS, MONO_INPUT_IDS, ST_IN_COUNT } from './ids'
import { stripChannels as unitChannels } from './banks'

const ST_IN_UNITS = Array.from({ length: ST_IN_COUNT }, (_, i) => `STIN${i + 1}`)

/** Safe parameter select buttons (RM p75 table), in the button order of the RM p75 screenshots. */
export const SAFE_PARAMS = [
  'INPUT PATCH', 'OUTPUT PATCH', 'HA', 'HPF', 'EQ', 'DYNA1', 'DYNA2', 'MIX SEND', 'MATRIX SEND', 'FADER', 'TO ST', 'BAL',
  'DCA ASSIGN', 'NAME', 'DIGITAL GAIN', 'INSERT', 'INSERT PATCH', 'DIRECT OUT', 'DELAY', 'MIX ON', 'MATRIX ON', 'CH ON', 'MONO',
] as const
export type SafeParam = (typeof SAFE_PARAMS)[number]

/** Button rows per channel type (RM p75 screenshots). null is an empty slot. */
export function safeParamRows(unit: string): (SafeParam | null)[][] {
  switch (channelKind(unitChannels(unit)[0])) {
    case 'mono':
      return [
        ['INPUT PATCH', 'HA', 'HPF', 'EQ', 'DYNA1', 'DYNA2', 'MIX SEND', 'MATRIX SEND', 'FADER', 'TO ST'],
        ['DCA ASSIGN', 'NAME', 'DIGITAL GAIN', 'INSERT', 'INSERT PATCH', 'DIRECT OUT', 'DELAY', 'MIX ON', 'MATRIX ON', 'CH ON', 'MONO'],
      ]
    case 'stin':
      // ST IN channels have no INSERT, INSERT PATCH and DIRECT OUT buttons (RM p75 NOTE)
      return [
        ['INPUT PATCH', 'HA', 'HPF', 'EQ', 'DYNA1', 'DYNA2', 'MIX SEND', 'MATRIX SEND', 'FADER', 'TO ST'],
        ['DCA ASSIGN', 'NAME', 'DIGITAL GAIN', null, null, null, 'DELAY', 'MIX ON', 'MATRIX ON', 'CH ON', 'MONO'],
      ]
    case 'mix':
      return [
        ['OUTPUT PATCH', 'EQ', 'DYNA1', 'MATRIX SEND', 'FADER', 'TO ST'],
        ['DCA ASSIGN', 'NAME', 'INSERT', 'INSERT PATCH', 'MATRIX ON', 'CH ON', 'MONO'],
      ]
    case 'matrix':
      return [
        ['OUTPUT PATCH', 'EQ', 'DYNA1', null, 'FADER', 'BAL'],
        ['DCA ASSIGN', 'NAME', 'INSERT', 'INSERT PATCH', null, 'CH ON'],
      ]
    case 'stereo':
      return [
        ['OUTPUT PATCH', 'EQ', 'DYNA1', 'MATRIX SEND', 'FADER', 'BAL'],
        ['DCA ASSIGN', 'NAME', 'INSERT', 'INSERT PATCH', 'MATRIX ON', 'CH ON'],
      ]
    case 'monobus':
      return [
        ['OUTPUT PATCH', 'EQ', 'DYNA1', 'MATRIX SEND', 'FADER'],
        ['DCA ASSIGN', 'NAME', 'INSERT', 'INSERT PATCH', 'MATRIX ON', 'CH ON'],
      ]
  }
}

export function paramsOf(unit: string): SafeParam[] {
  return safeParamRows(unit).flat().filter((p): p is SafeParam => p !== null)
}

export interface ChannelSafe {
  /** SAFE button: Recall Safe is enabled for the channel only while it is on (RM p76 NOTE). */
  safe: boolean
  /** ALL button: every parameter (RM p75, *1: on by default). */
  all: boolean
  params: SafeParam[]
  /** WITH MIX SEND / WITH MATRIX SEND on MIX and MATRIX channels (RM p75). On in the RM p75 screenshot. TODO(verify) */
  withSend: boolean
}

export interface DcaSafe {
  all: boolean
  levelOn: boolean
  name: boolean
}

/** GLOBAL RECALL SAFE (RM p74). */
export const GLOBAL_PARAMS = ['INPUT PATCH', 'INPUT NAME', 'HA', 'MUTE NAME', 'OUTPUT PATCH', 'OUTPUT NAME', 'CH LINK', 'CUSTOM BANK'] as const
export type GlobalParam = (typeof GLOBAL_PARAMS)[number]

export const GEQ_SAFE_COUNT = 32 // GEQ racks 1A-16B
export const FX_SAFE_COUNT = 16 // EFFECT / PREMIUM racks 1A-8B

export interface RecallSafeState {
  channels: Record<string, ChannelSafe>
  dcas: DcaSafe[]
  global: Record<GlobalParam, boolean>
  geq: boolean[]
  effect: boolean[]
  premium: boolean[]
  /** FADER BANK SELECT A, B, C (RM p74). Lit on the RM p74 screenshots. TODO(verify) factory value */
  faderBank: [boolean, boolean, boolean]
  /** APPLY TO ALL INPUT / OUTPUT (RM p74). TODO(verify) power-on state */
  applyAll: { input: boolean; output: boolean }
}

export const INPUT_UNITS = [...MONO_INPUT_IDS, ...ST_IN_UNITS]
export const OUTPUT_UNITS = [...MIX_IDS, ...MATRIX_IDS, 'ST', 'MONO']
export const SAFE_UNITS = [...INPUT_UNITS, ...OUTPUT_UNITS]

const isInputUnit = (unit: string) => INPUT_UNITS.includes(unit)

export function createRecallSafe(): RecallSafeState {
  return {
    channels: Object.fromEntries(SAFE_UNITS.map((u) => [u, { safe: false, all: true, params: [], withSend: true }])),
    dcas: Array.from({ length: DCA_COUNT }, () => ({ all: false, levelOn: false, name: false })),
    global: Object.fromEntries(GLOBAL_PARAMS.map((p) => [p, false])) as Record<GlobalParam, boolean>,
    geq: Array(GEQ_SAFE_COUNT).fill(false),
    effect: Array(FX_SAFE_COUNT).fill(false),
    premium: Array(FX_SAFE_COUNT).fill(false),
    faderBank: [true, true, true],
    applyAll: { input: false, output: false },
  }
}

/** The unit of a channel id ("STIN3L" → "STIN3", "STR" → "ST"). */
export function safeUnitOf(id: string): string {
  if (/^STIN\d[LR]$/.test(id)) return id.slice(0, -1)
  if (id === 'STL' || id === 'STR') return 'ST'
  return id
}

/** Units the parameter selection of `unit` is applied to: all inputs or outputs with APPLY TO ALL (RM p74). */
function targets(r: RecallSafeState, unit: string): string[] {
  const input = isInputUnit(unit)
  if (input && r.applyAll.input) return INPUT_UNITS
  if (!input && r.applyAll.output) return OUTPUT_UNITS
  return [unit]
}

/**
 * Safe parameter select button. ALL and the single parameters exclude each other: turning ALL on
 * turns the others off (RM p76, written for DCA groups), and a single parameter turns ALL off.
 * TODO(verify) the second half.
 */
export function toggleSafeParam(r: RecallSafeState, unit: string, p: SafeParam | 'ALL'): void {
  const cur = r.channels[unit]
  const turnOn = p === 'ALL' ? !cur.all : !cur.params.includes(p)
  for (const u of targets(r, unit)) {
    const ch = r.channels[u]
    if (p === 'ALL') {
      ch.all = turnOn
      if (turnOn) ch.params = []
      continue
    }
    if (!paramsOf(u).includes(p)) continue
    ch.params = turnOn ? [...ch.params.filter((x) => x !== p), p] : ch.params.filter((x) => x !== p)
    if (turnOn) ch.all = false
  }
}

export function toggleWithSend(r: RecallSafeState, unit: string): void {
  const turnOn = !r.channels[unit].withSend
  const kind = channelKind(unitChannels(unit)[0])
  for (const u of targets(r, unit)) if (channelKind(unitChannels(u)[0]) === kind) r.channels[u].withSend = turnOn
}

/** DCA buttons: LEVEL/ON and NAME can both be on; ALL turns them off (RM p76). */
export function toggleDcaSafe(r: RecallSafeState, dca: number, p: keyof DcaSafe): void {
  const d = r.dcas[dca]
  d[p] = !d[p]
  if (p === 'all' && d.all) d.levelOn = d.name = false
  if (p !== 'all' && d[p]) d.all = false
}

/** SET ALL / CLEAR ALL (RM p74): every channel's SAFE button and every global setting. TODO(verify) whether DCA groups are included. */
export function setAllSafe(r: RecallSafeState, on: boolean): void {
  for (const ch of Object.values(r.channels)) ch.safe = on
  for (const p of GLOBAL_PARAMS) r.global[p] = on
  for (const list of [r.geq, r.effect, r.premium]) list.fill(on)
  r.faderBank = [on, on, on]
}

/** Safe channel display (RM p74): green = all parameters, blue = some, gray = not safe. */
export function safeStatus(r: RecallSafeState, unit: string): 'all' | 'some' | 'off' {
  const ch = r.channels[unit]
  if (!ch.safe || (!ch.all && ch.params.length === 0)) return 'off'
  return ch.all ? 'all' : 'some'
}

export function dcaSafeStatus(r: RecallSafeState, dca: number): 'all' | 'some' | 'off' {
  const d = r.dcas[dca]
  return d.all ? 'all' : d.levelOn || d.name ? 'some' : 'off'
}

/**
 * Channel buttons that a global parameter makes safe; they light green (RM p75): INPUT PATCH →
 * INPUT PATCH, INSERT PATCH and DIRECT OUT of the inputs; INPUT NAME, OUTPUT PATCH and OUTPUT NAME
 * "in the same way". TODO(verify) which output buttons OUTPUT PATCH lights.
 */
export function globalSafeParams(r: RecallSafeState, unit: string): SafeParam[] {
  const out: SafeParam[] = []
  if (isInputUnit(unit)) {
    if (r.global['INPUT PATCH']) out.push('INPUT PATCH', 'INSERT PATCH', 'DIRECT OUT')
    if (r.global['INPUT NAME']) out.push('NAME')
    // HA lights green too on the RM p95 FOCUS RECALL screenshot. TODO(verify) for Recall Safe
    if (r.global.HA) out.push('HA')
  } else {
    if (r.global['OUTPUT PATCH']) out.push('OUTPUT PATCH', 'INSERT PATCH')
    if (r.global['OUTPUT NAME']) out.push('NAME')
  }
  return out.filter((p) => paramsOf(unit).includes(p))
}

/** True when a scene recall must leave this parameter of the channel alone. */
export function isRecallSafe(r: RecallSafeState, id: string, p: SafeParam): boolean {
  const unit = safeUnitOf(id)
  if (globalSafeParams(r, unit).includes(p)) return true
  const ch = r.channels[unit]
  return ch.safe && (ch.all || ch.params.includes(p))
}
