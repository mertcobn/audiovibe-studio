// Console internal patching: which input port feeds each input channel,
// and which source feeds each output port (RM p16-25).
// Dante network patching (DANTE INPUT PATCH, I/O device OUTPUT PATCH) lives in dante.ts.

import { MIX_COUNT, MATRIX_COUNT, MONO_INPUT_IDS, ST_IN_IDS, MONO_INPUT_COUNT, channelKind } from './ids'

const seq = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i + 1))

// ---------------------------------------------------------------------------
// Ports
// ---------------------------------------------------------------------------

export const DANTE_CHANNELS = 64 // OM p31: 64 in / 64 out
export const OMNI_COUNT = 8 // OM p16
export const SLOT_COUNT = 3 // OM p9
export const SLOT_CHANNELS = 16 // RM p18
export const RACK_COUNT = 8 // effect and premium racks (OM p8, plan §4.2)

export const dante = (n: number) => `DANTE${n}`
export const omni = (n: number) => `OMNI${n}`
export const slot = (s: number, n: number) => `SLOT${s}-${n}`
/** Effect rack port: L(A) or R(B) side of rack n. */
export const fx = (n: number, side: 'L' | 'R') => `FX${n}${side}`
export const pr = (n: number, side: 'L' | 'R') => `PR${n}${side}`

export interface PortCategory {
  label: string
  ports: string[]
}

const slotCategory = (s: number): PortCategory => ({ label: `SLOT ${s}`, ports: seq(SLOT_CHANNELS, (n) => slot(s, n)) })
const rackPorts = (f: (n: number, side: 'L' | 'R') => string) =>
  Array.from({ length: RACK_COUNT }, (_, i) => [f(i + 1, 'L'), f(i + 1, 'R')]).flat()

/** Input port categories on PATCH/NAME for input channels (RM p18). */
export const INPUT_PORT_CATEGORIES: PortCategory[] = [
  { label: 'DANTE 1-32', ports: seq(32, dante) },
  { label: 'DANTE 33-64', ports: seq(32, (n) => dante(n + 32)) },
  { label: 'OMNI/ PB OUT', ports: [...seq(OMNI_COUNT, omni), 'PBOUTL', 'PBOUTR'] },
  slotCategory(1),
  slotCategory(2),
  slotCategory(3),
  { label: 'EFFECT RACK', ports: rackPorts(fx) },
  { label: 'PREMIUM RACK', ports: rackPorts(pr) },
]

/** Output port categories on PATCH/NAME for output channels (RM p18 screenshot). */
export const OUTPUT_PORT_CATEGORIES: PortCategory[] = [
  { label: 'DANTE 1-32', ports: seq(32, dante) },
  { label: 'DANTE 33-64', ports: seq(32, (n) => dante(n + 32)) },
  { label: 'OMNI/ DIGITAL/REC', ports: [...seq(OMNI_COUNT, (n) => `OMNIOUT${n}`), 'DIGOUTL', 'DIGOUTR', 'RECINL', 'RECINR'] },
  slotCategory(1),
  slotCategory(2),
  slotCategory(3),
]

/** Effect rack inputs are fed like output ports; they are patched in VIRTUAL RACK (RM p16, p125). */
export const FX_INPUT_PORTS = rackPorts((n, s) => `FXIN${n}${s}`)
/** Premium rack inputs, fed like output ports (insert out, RM p23). */
export const PR_INPUT_PORTS = rackPorts((n, s) => `PRIN${n}${s}`)

export const GEQ_RACK_COUNT = 16 // RM p23: GEQ1L(A) - GEQ16R(B)
const geqPorts = (count: number, f: (n: number, side: 'L' | 'R') => string) =>
  Array.from({ length: count }, (_, i) => [f(i + 1, 'L'), f(i + 1, 'R')]).flat()
/** GEQ rack outputs (insert in) and inputs (insert out). Input channels reach GEQ 1-8 only (RM p23). */
export const geqOut = (n: number, side: 'L' | 'R') => `GEQ${n}${side}`
export const geqIn = (n: number, side: 'L' | 'R') => `GEQIN${n}${side}`
export const GEQ_OUTPUT_PORTS = geqPorts(GEQ_RACK_COUNT, geqOut)
export const GEQ_INPUT_PORTS = geqPorts(GEQ_RACK_COUNT, geqIn)
export function geqPortsFor(input: boolean, side: 'in' | 'out'): string[] {
  return geqPorts(input ? 8 : GEQ_RACK_COUNT, side === 'out' ? geqOut : geqIn)
}

export const ALL_OUTPUT_PORTS = [...OUTPUT_PORT_CATEGORIES.flatMap((c) => c.ports), ...FX_INPUT_PORTS, ...PR_INPUT_PORTS, ...GEQ_INPUT_PORTS]

/** Two-line button text for a port, as on the port select buttons ("DANTE" / "1"). */
export function portButtonText(port: string): [string, string] {
  let m: RegExpExecArray | null
  if ((m = /^DANTE(\d+)$/.exec(port))) return ['DANTE', m[1]]
  if ((m = /^OMNI(\d+)$/.exec(port))) return ['OMNI', m[1]]
  if ((m = /^OMNIOUT(\d+)$/.exec(port))) return ['OMNI', m[1]]
  if ((m = /^SLOT(\d)-(\d+)$/.exec(port))) return [`SLOT${m[1]}`, m[2]]
  if ((m = /^(FX|PR)(\d)([LR])$/.exec(port))) return [m[1], `${m[2]}${m[3]}(${m[3] === 'L' ? 'A' : 'B'})`]
  if ((m = /^(FX|PR)IN(\d)([LR])$/.exec(port))) return [m[1], `${m[2]}${m[3]}(${m[3] === 'L' ? 'A' : 'B'})`]
  if ((m = /^GEQ(?:IN)?(\d+)([LR])$/.exec(port))) return [`GEQ${m[1]}`, `${m[2]}(${m[2] === 'L' ? 'A' : 'B'})`]
  if (port === 'PBOUTL') return ['PB OUT', 'L']
  if (port === 'PBOUTR') return ['PB OUT', 'R']
  if (port === 'DIGOUTL') return ['DIGITAL', 'OUT L']
  if (port === 'DIGOUTR') return ['DIGITAL', 'OUT R']
  if (port === 'RECINL') return ['REC IN', 'L']
  if (port === 'RECINR') return ['REC IN', 'R']
  return [port, '']
}

/** One-line port name ("DANTE1", "SLOT1(3)", "FX1L(A)"). */
export function portName(port: string | null): string {
  if (!port) return '----'
  const [a, b] = portButtonText(port)
  if (/^SLOT/.test(port)) return `${a}(${b})`
  if (/^(FX|PR)(IN)?\d/.test(port) || /^GEQ/.test(port)) return `${a}${b}`
  if (/^(DANTE|OMNI)/.test(port)) return `${a}${b}`
  return `${a} ${b}`
}

// ---------------------------------------------------------------------------
// Output sources (CH SELECT categories, RM p20)
// ---------------------------------------------------------------------------

export const MONITOR_SOURCES = ['MONIL', 'MONIR', 'MONIC', 'CUEL', 'CUER']

const insOut = (ids: string[]) => [...ids.map((id) => `INS1:${id}`), ...ids.map((id) => `INS2:${id}`)]

export const SOURCE_CATEGORIES: PortCategory[] = [
  { label: 'MIX/MATRIX', ports: [...seq(MIX_COUNT, (n) => `MIX${n}`), ...seq(MATRIX_COUNT, (n) => `MTRX${n}`)] },
  { label: 'ST/MONO MONI/CUE', ports: ['STL', 'STR', 'MONO', ...MONITOR_SOURCES] },
  { label: 'DIRECT OUT CH1-32', ports: seq(32, (n) => `DO:CH${n}`) },
  { label: 'DIRECT OUT CH33-64', ports: seq(32, (n) => `DO:CH${n + 32}`) },
  { label: 'DIRECT OUT CH65-72', ports: seq(MONO_INPUT_COUNT - 64, (n) => `DO:CH${n + 64}`) },
  // INSERT OUT (RM p20): insert 1 and 2 of each channel. TODO(verify) their order. CASCADE: no cascaded console here
  { label: 'INSERT OUT CH1-32', ports: insOut(seq(32, (n) => `CH${n}`)) },
  { label: 'INSERT OUT CH33-64', ports: insOut(seq(32, (n) => `CH${n + 32}`)) },
  { label: 'INSERT OUT CH65-72', ports: insOut(seq(MONO_INPUT_COUNT - 64, (n) => `CH${n + 64}`)) },
  { label: 'INSERT OUT MIX/MATRIX', ports: insOut([...seq(MIX_COUNT, (n) => `MIX${n}`), ...seq(MATRIX_COUNT, (n) => `MTRX${n}`)]) },
  { label: 'INSERT OUT ST/MONO', ports: insOut(['STL', 'STR', 'MONO']) },
]

/** Two-line button text for a source ("MIX" / "1", "MTRX" / "3", "DIRECT" / "CH5"). */
export function sourceButtonText(src: string): [string, string] {
  let m: RegExpExecArray | null
  if ((m = /^MIX(\d+)$/.exec(src))) return ['MIX', m[1]]
  if ((m = /^MTRX(\d+)$/.exec(src))) return ['MTRX', m[1]]
  if ((m = /^DO:CH(\d+)$/.exec(src))) return ['DIRECT', `CH${m[1]}`]
  if ((m = /^INS([12]):(.+)$/.exec(src))) return [`INS${m[1]} OUT`, m[2]]
  const named: Record<string, [string, string]> = {
    STL: ['ST', 'L'],
    STR: ['ST', 'R'],
    MONO: ['MONO', '(C)'],
    MONIL: ['MONI', 'L'],
    MONIR: ['MONI', 'R'],
    MONIC: ['MONI', 'C'],
    CUEL: ['CUE', 'L'],
    CUER: ['CUE', 'R'],
  }
  return named[src] ?? [src, '']
}

// ---------------------------------------------------------------------------
// Patch state
// ---------------------------------------------------------------------------

export interface PatchState {
  /** Input channel → input port, or null when unpatched. */
  input: Record<string, string | null>
  /** Output port → source, or null (NO ASSIGN). One source can feed many ports. */
  output: Record<string, string | null>
  /** HA INFO on PATCH/NAME: whose head amp settings win when repatching (RM p31). */
  haInfo: 'port' | 'channel'
  /** OUTPUT PORT settings per output port (RM p19, p299). */
  outPort: Record<string, OutPortSettings>
}

export interface OutPortSettings {
  delayOn: boolean
  /** 0 - 1000 ms (RM p299) */
  delayMs: number
  /** Reverse phase (RM p299) */
  phase: boolean
  /** -96 dB to +24 dB (RM p299) */
  gain: number
}

export { DELAY_MAX_MS as OUT_PORT_DELAY_MAX } from './delay' // RM p299
export const OUT_PORT_GAIN_MIN = -96 // RM p299
export const OUT_PORT_GAIN_MAX = 24 // RM p299

/** Factory patch for CL5 (RM p16). */
export function createFactoryPatch(): PatchState {
  const input: Record<string, string | null> = {}
  MONO_INPUT_IDS.forEach((id, i) => {
    const n = i + 1
    input[id] = n <= 64 ? dante(n) : omni(n - 64) // CH1-64 ← DANTE1-64, CH65-72 ← OMNI1-8
  })
  ST_IN_IDS.forEach((id) => {
    const n = Number(id.slice(4, -1))
    input[id] = fx(n, id.endsWith('L') ? 'L' : 'R') // ST IN 1L-8R ← FX 1L(A)-FX 8R(B)
  })

  const output: Record<string, string | null> = {}
  for (const p of ALL_OUTPUT_PORTS) output[p] = null
  const set = (ports: string[], sources: string[]) => ports.forEach((p, i) => (output[p] = sources[i]))
  const mixes = seq(MIX_COUNT, (n) => `MIX${n}`)
  const mtrx = seq(MATRIX_COUNT, (n) => `MTRX${n}`)
  set(seq(24, dante), mixes) // DANTE1-24 ← MIX1-24
  set(seq(8, (n) => dante(24 + n)), mtrx) // DANTE25-32 ← MATRIX1-8
  set([dante(33), dante(34), dante(35)], ['STL', 'STR', 'MONO'])
  set([dante(36), dante(37), dante(38)], ['MONIL', 'MONIR', 'MONIC'])
  set([dante(39), dante(40)], ['CUEL', 'CUER'])
  set(seq(16, (n) => slot(1, n)), mixes.slice(0, 16)) // SLOT1(1)-(16) ← MIX1-16
  set(seq(8, (n) => slot(2, n)), mixes.slice(16)) // SLOT2(1)-(8) ← MIX17-24
  set(seq(8, (n) => slot(2, n + 8)), mtrx) // SLOT2(9)-(16) ← MATRIX1-8
  set(seq(8, (n) => slot(3, n)), ['STL', 'STR', 'MONO', 'MONIL', 'MONIR', 'MONIC', 'CUEL', 'CUER'])
  set(seq(6, (n) => `OMNIOUT${n}`), mixes.slice(0, 6)) // OMNI OUT 1-6 ← MIX1-6
  set(['OMNIOUT7', 'OMNIOUT8'], ['STL', 'STR'])
  set(seq(8, (n) => `FXIN${n}L`), mixes.slice(16)) // FX1L(A)-FX8L(A) ← MIX17-24
  set(['DIGOUTL', 'DIGOUTR'], ['STL', 'STR'])
  set(['RECINL', 'RECINR'], ['STL', 'STR'])
  const outPort: Record<string, OutPortSettings> = {}
  for (const p of OUTPUT_PORT_CATEGORIES.flatMap((c) => c.ports)) outPort[p] = { delayOn: false, delayMs: 0, phase: false, gain: 0 }
  return { input, output, haInfo: 'port', outPort } // TAKE FROM PORT lit on RM p18 screenshot
}

/** Ports fed by a source, in port list order. */
export function portsOfSource(patch: PatchState, source: string): string[] {
  return ALL_OUTPUT_PORTS.filter((p) => patch.output[p] === source)
}

/** Input channels using a port. */
export function channelsOnPort(patch: PatchState, port: string): string[] {
  return Object.keys(patch.input).filter((ch) => patch.input[ch] === port)
}

/**
 * Port select button on PATCH/NAME for an input channel. Pressing the patched
 * port again cancels the patch (RM p19: "To cancel the selection, press the button once again").
 */
export function pressInputPort(patch: PatchState, channel: string, port: string): void {
  patch.input[channel] = patch.input[channel] === port ? null : port
}

/** Port select button on PATCH/NAME for an output channel: toggles this channel on that port. */
export function pressOutputPort(patch: PatchState, source: string, port: string): void {
  patch.output[port] = patch.output[port] === source ? null : source
}

/** Channel select button on CH SELECT for an output port: toggles the source (RM p19). */
export function pressPortSource(patch: PatchState, port: string, source: string): void {
  patch.output[port] = patch.output[port] === source ? null : source
}

/** True for channels that are patched on the output side (MIX, MATRIX, STEREO, MONO). */
export function isOutputChannelSource(id: string): boolean {
  const k = channelKind(id)
  return k === 'mix' || k === 'matrix' || k === 'stereo' || k === 'monobus'
}

/** OUTPUT PORT window pages: eight ports each (RM p19 screenshot shows DANTE 1-8 … 57-64 and a SLOT ▸ button). */
export const OUTPUT_PORT_PAGES: { label: string; ports: string[] }[] = [
  ...Array.from({ length: 8 }, (_, i) => ({ label: `DANTE ${i * 8 + 1}-${i * 8 + 8}`, ports: seq(8, (n) => dante(i * 8 + n)) })),
  // TODO(verify): page set behind the SLOT ▸ button
  { label: 'OMNI 1-8', ports: seq(8, (n) => `OMNIOUT${n}`) },
  ...[1, 2, 3].flatMap((sl) => [
    { label: `SLOT${sl} 1-8`, ports: seq(8, (n) => slot(sl, n)) },
    { label: `SLOT${sl} 9-16`, ports: seq(8, (n) => slot(sl, n + 8)) },
  ]),
  { label: 'DIGITAL/ REC', ports: ['DIGOUTL', 'DIGOUTR', 'RECINL', 'RECINR'] },
]

/**
 * What a patch edit does, for PATCH CONFIRMATION and STEAL PATCH CONFIRMATION (RM p196):
 * `steal` names the first item that was already patched and now gets another port (an input
 * channel changing port, an output port changing source).
 */
export function patchChange(a: PatchState, b: PatchState): { changed: boolean; steal: string | null } {
  let changed = false
  let steal: string | null = null
  for (const ch of Object.keys(b.input)) {
    if (a.input[ch] === b.input[ch]) continue
    changed = true
    if (!steal && a.input[ch] && b.input[ch]) steal = ch
  }
  for (const port of Object.keys(b.output)) {
    if (a.output[port] === b.output[port]) continue
    changed = true
    if (!steal && a.output[port] && b.output[port]) steal = port
  }
  return { changed, steal }
}

/**
 * What the store does with an edit of the patch state (RM p196): only a change of an input or
 * output patch asks for confirmation. OUTPUT PORT settings (delay, Ø, gain) and HA INFO are not
 * patches; they apply directly.
 */
export function patchEditPlan(
  a: PatchState,
  b: PatchState,
  pref: { patchConfirm: boolean; stealPatchConfirm: boolean },
): { kind: 'none' } | { kind: 'apply' } | { kind: 'confirm'; steal: string | null } {
  const { changed, steal } = patchChange(a, b)
  if (!changed) return a === b ? { kind: 'none' } : { kind: 'apply' }
  if (pref.patchConfirm || (pref.stealPatchConfirm && steal)) return { kind: 'confirm', steal }
  return { kind: 'apply' }
}
