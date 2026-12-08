// VIRTUAL RACK (RM p124-153): GEQ racks 1-16, EFFECT racks 1-8 and PREMIUM racks 1-8.
// A rack holds a module; its inputs are output ports (GEQIN1L, FXIN1L, PRIN1L) fed by a
// source, its outputs are input ports (GEQ1L, FX1L, PR1L) used by input channels or by
// insert ins. Processing is not modeled (plan §4.2): a rack passes its input unprocessed.

import type { ConsoleState } from './console'
import { MATRIX_IDS, MIX_IDS, MONO_INPUT_IDS, ST_IN_IDS } from './ids'
import { GEQ_RACK_COUNT, RACK_COUNT, type PortCategory } from './patch'
import { createPeqUnit, type PeqUnit } from './peq'
import { createAutomix, type AutomixState } from './automix'
import { createPremiumUnit, type PremiumParams } from './premium'
import { changeEffectType, createEffect, effectAllowed, type EffectState } from './effect'

/** 31 bands of 1/3 octave (RM p128). */
export const GEQ_BANDS = 31

export type RackKind = 'geq' | 'fx' | 'premium'
export type RackSide = 'L' | 'R'

/** MODULE SELECT buttons of the RACK MOUNTER window (RM p128). */
export type RackModule = 'BLANK' | '31BandGEQ' | 'Flex15GEQ' | 'EFFECT' | '8BandPEQ' | '16chAutomixer' | '8chAutomixer'

/** Premium Rack processors (RM p144). */
export const PREMIUM_TYPES = ['Portico5033', 'Portico5043', 'U76', 'Opt-2A', 'EQ-1A', 'Dynamic EQ', 'Buss Comp 369'] as const
export type PremiumType = (typeof PREMIUM_TYPES)[number]

/** Rack spaces a processor takes: U76 two, the others one (RM p145). */
export function premiumUnits(t: PremiumType): 1 | 2 {
  return t === 'U76' ? 2 : 1
}

export { EFFECT_TYPES, effectType, effectAllowed, type EffectType } from './effect'

// ---------------------------------------------------------------------------
// Rack state
// ---------------------------------------------------------------------------

/** Units of a GEQ or PEQ module: A (a 31BandGEQ has only A) and B. */
export interface EqUnits {
  /** GEQ / PEQ ON of unit A and B. */
  on: [boolean, boolean]
  /** GEQ band gains in dB, 31 per unit (geq.ts). */
  bands: [number[], number[]]
  /** 8BandPEQ settings per unit (peq.ts). */
  peq: [PeqUnit, PeqUnit]
  /**
   * RACK LINK (RM p129): A and B of a Flex15GEQ/8BandPEQ, or for a 31BandGEQ this odd rack with
   * the even rack below it.
   */
  link: boolean
}

export interface GeqRack extends EqUnits {
  module: RackModule
}

export interface FxRack extends EqUnits {
  module: RackModule
  /** Effect type when the module is EFFECT. */
  effect: string
  /** Its parameters (effect.ts). */
  fx: EffectState
  bypass: boolean
}

export interface PremiumRack {
  module: PremiumType | 'BLANK'
  mount: 'DUAL' | 'STEREO'
  /** BYPASS button of the window (RM p146 screenshot) for unit A and B; STEREO uses A. */
  bypass: [boolean, boolean]
  /** Processor parameters of unit A and B (premium.ts). */
  units: [PremiumParams, PremiumParams]
  /** Title on the rack and in the window: the type name, or a recalled library item's title. */
  title: [string, string]
}

export interface RackState {
  geq: GeqRack[]
  fx: FxRack[]
  premium: PremiumRack[]
  /** Automixer settings of GEQ rack 1 (automix.ts). */
  automix: AutomixState
}

/**
 * Scene 000 racks: 31BandGEQ in GEQ racks 1-8 (RM p125 screenshot); EFFECT racks 1-8 with the
 * types on the RM p125 screenshot; Premium racks blank (RM p145 screenshot, scene 000).
 * GEQ ON is lit on the RM p125 and p129 screenshots. TODO(verify): GEQ racks 9-16 (taken as
 * 31BandGEQ too) and GEQ ON (RM p129 step 4 says to turn it on; the RM p128 mounter preview
 * shows it dark).
 */
export function createRacks(): RackState {
  const factoryFx = ['REV-X HALL', 'REV-X ROOM', 'REV-X PLATE', 'REVERB HALL', 'REVERB ROOM', 'REVERB PLATE', 'ECHO', 'MONO DELAY']
  return {
    geq: Array.from({ length: GEQ_RACK_COUNT }, () => ({ module: '31BandGEQ' as RackModule, ...freshUnits() })),
    fx: factoryFx.map((effect) => ({ module: 'EFFECT' as RackModule, effect, fx: createEffect(effect), bypass: false, ...freshUnits() })),
    premium: Array.from({ length: RACK_COUNT }, () => freshPremium('BLANK', 'DUAL')),
    automix: createAutomix(),
  }
}

/** A newly mounted premium processor: initial parameters, not bypassed. */
export function freshPremium(module: PremiumType | 'BLANK', mount: 'DUAL' | 'STEREO'): PremiumRack {
  const title = module === 'BLANK' ? '' : module.replace(/ /g, '')
  return { module, mount, bypass: [false, false], units: [createPremiumUnit(module), createPremiumUnit(module)], title: [title, title] }
}

/** Units of a newly mounted GEQ/PEQ: flat, ON, unlinked. TODO(verify) ON state of a new mount */
export function freshUnits(): EqUnits {
  return { on: [true, true], bands: [Array(GEQ_BANDS).fill(0), Array(GEQ_BANDS).fill(0)], peq: [createPeqUnit(), createPeqUnit()], link: false }
}

/**
 * EFFECT TYPE window: a new type in an EFFECT rack (RM p139-140). HQ.PITCH and FREEZE only in odd
 * racks (RM p140 NOTE). The rack patching stays.
 */
export function setEffectType(c: ConsoleState, n: number, type: string): boolean {
  const r = c.racks.fx[n - 1]
  if (!effectAllowed(type, n) || r.effect === type) return false
  r.effect = type
  r.fx = changeEffectType(r.fx, type)
  return true
}

// ---------------------------------------------------------------------------
// Ports
// ---------------------------------------------------------------------------

const PREFIX: Record<RackKind, string> = { geq: 'GEQ', fx: 'FX', premium: 'PR' }

/** Rack input port (fed like an output port). */
export function rackIn(kind: RackKind, n: number, side: RackSide): string {
  return `${PREFIX[kind]}IN${n}${side}`
}

/** Rack output port (an input port for channels and insert ins). */
export function rackOut(kind: RackKind, n: number, side: RackSide): string {
  return `${PREFIX[kind]}${n}${side}`
}

/** Parse a rack port: GEQIN3L, FX2R, PR8L. */
export function parseRackPort(port: string): { kind: RackKind; n: number; side: RackSide; input: boolean } | null {
  const m = /^(GEQ|FX|PR)(IN)?(\d+)([LR])$/.exec(port)
  if (!m) return null
  const kind: RackKind = m[1] === 'GEQ' ? 'geq' : m[1] === 'FX' ? 'fx' : 'premium'
  return { kind, n: Number(m[3]), side: m[4] as RackSide, input: !!m[2] }
}

export function rackModule(c: ConsoleState, kind: RackKind, n: number): RackModule | PremiumType {
  return kind === 'geq' ? c.racks.geq[n - 1].module : kind === 'fx' ? c.racks.fx[n - 1].module : c.racks.premium[n - 1].module
}

/**
 * Rack spaces covered by a module mounted above: a 16ch Automixer in GEQ rack 1 uses racks 1-8,
 * an 8ch Automixer racks 1-4 (RM p128 NOTE); a U76 two premium racks (RM p145).
 */
export function coveredBy(c: ConsoleState, kind: RackKind, n: number): number | null {
  if (kind === 'geq' && n > 1) {
    const m = c.racks.geq[0].module
    if ((m === '16chAutomixer' && n <= 8) || (m === '8chAutomixer' && n <= 4)) return 1
  }
  if (kind === 'premium' && n > 1) {
    const above = c.racks.premium[n - 2].module
    if (above !== 'BLANK' && premiumUnits(above) === 2) return n - 1
  }
  return null
}

/**
 * Patch buttons of a rack (RM p126 4, 5): one for a 31BandGEQ, A/B for Flex15GEQ and 8BandPEQ,
 * L/R for an effect and a Premium processor; none for an empty rack. Automixer channels use
 * both sides of each rack it covers. TODO(verify) automixer patch buttons
 */
export function rackSides(c: ConsoleState, kind: RackKind, n: number): RackSide[] {
  if (coveredBy(c, kind, n) !== null) return kind === 'geq' ? ['L', 'R'] : []
  const m = rackModule(c, kind, n)
  if (m === 'BLANK') return []
  if (m === '31BandGEQ') return ['L']
  return ['L', 'R']
}

/** Button label for a side: A/B for GEQ/PEQ units and DUAL processors, L/R otherwise. */
export function sideLabel(c: ConsoleState, kind: RackKind, n: number, side: RackSide): string {
  const m = rackModule(c, kind, n)
  const ab = m === 'Flex15GEQ' || m === '8BandPEQ' || (kind === 'premium' && c.racks.premium[n - 1].mount === 'DUAL')
  if (!ab) return side
  return side === 'L' ? 'A' : 'B'
}

/** GEQ, PEQ and Premium processors pair the insert points automatically (RM p23, p126). */
function pairsInsert(c: ConsoleState, kind: RackKind, n: number): boolean {
  const owner = coveredBy(c, kind, n) ?? n
  const m = rackModule(c, kind, owner)
  return m === '31BandGEQ' || m === 'Flex15GEQ' || m === '8BandPEQ' || (kind === 'premium' && m !== 'BLANK')
}

/** Every port of a rack. */
function portsOf(kind: RackKind, n: number): { ins: string[]; outs: string[] } {
  return { ins: [rackIn(kind, n, 'L'), rackIn(kind, n, 'R')], outs: [rackOut(kind, n, 'L'), rackOut(kind, n, 'R')] }
}

/** Defeat the input and output patching of a rack (RM p128 NOTE). */
export function clearRackPatch(c: ConsoleState, kind: RackKind, n: number): void {
  const { ins, outs } = portsOf(kind, n)
  for (const p of ins) c.patch.output[p] = null
  for (const id of Object.keys(c.patch.input)) if (outs.includes(c.patch.input[id] ?? '')) c.patch.input[id] = null
  for (const ch of Object.values(c.channels)) ch.insertIn = ch.insertIn.map((p) => (p && outs.includes(p) ? null : p)) as [string | null, string | null]
}

// ---------------------------------------------------------------------------
// Mounting (RACK MOUNTER, RM p128, p145)
// ---------------------------------------------------------------------------

/** Modules the MODULE SELECT field offers (RM p128 screenshots). Automixers in GEQ rack 1 only. */
export function mountableModules(kind: RackKind, n: number): RackModule[] {
  const base: RackModule[] = ['BLANK', '31BandGEQ', 'Flex15GEQ', 'EFFECT', '8BandPEQ', '16chAutomixer', '8chAutomixer']
  return base.filter((m) => (m === 'EFFECT' ? kind === 'fx' : m.endsWith('Automixer') ? kind === 'geq' && n === 1 : true))
}

/**
 * Can a premium processor be mounted? A two-space processor cannot go in an even rack nor in
 * rack 8, nor on top of a processor in the rack below (RM p145). TODO(verify) the last case
 */
export function canMountPremium(c: ConsoleState, n: number, t: PremiumType): boolean {
  if (premiumUnits(t) === 1) return true
  if (n % 2 === 0 || n >= RACK_COUNT) return false
  return c.racks.premium[n].module === 'BLANK'
}

/**
 * Mount a module (OK in RACK MOUNTER). Changing what a rack holds defeats its input/output
 * patching (RM p128 NOTE); racks an automixer or U76 newly covers are emptied too.
 */
export function mountRack(c: ConsoleState, kind: 'geq' | 'fx', n: number, module: RackModule): void {
  const rack = kind === 'geq' ? c.racks.geq[n - 1] : c.racks.fx[n - 1]
  if (rack.module === module) return
  const coveredBefore = kind === 'geq' ? Array.from({ length: GEQ_RACK_COUNT }, (_, i) => coveredBy(c, 'geq', i + 1)) : []
  rack.module = module
  Object.assign(rack, freshUnits())
  if (kind === 'geq' && n === 1) c.racks.automix = createAutomix()
  clearRackPatch(c, kind, n)
  if (kind === 'geq') {
    for (let i = 2; i <= GEQ_RACK_COUNT; i++) {
      const now = coveredBy(c, 'geq', i)
      if (now !== coveredBefore[i - 1]) {
        if (now !== null) c.racks.geq[i - 1].module = 'BLANK'
        clearRackPatch(c, 'geq', i)
      }
    }
  }
}

export function mountPremium(c: ConsoleState, n: number, module: PremiumType | 'BLANK', mount: 'DUAL' | 'STEREO'): void {
  const rack = c.racks.premium[n - 1]
  if (rack.module === module && rack.mount === mount) return
  const wasTwo = rack.module !== 'BLANK' && premiumUnits(rack.module) === 2
  Object.assign(rack, freshPremium(module, mount))
  clearRackPatch(c, 'premium', n)
  const isTwo = module !== 'BLANK' && premiumUnits(module) === 2
  if ((wasTwo || isTwo) && n < RACK_COUNT) clearRackPatch(c, 'premium', n + 1)
}

// ---------------------------------------------------------------------------
// Patching the rack in VIRTUAL RACK (CH SELECT, RM p126)
// ---------------------------------------------------------------------------

const insOut = (k: 1 | 2, ids: string[]) => ids.map((id) => `INS${k}:${id}`)

/**
 * CH SELECT categories for a rack input (RM p126 4). *1 categories are not shown for GEQ
 * racks 9-16.
 */
export function rackInputCategories(kind: RackKind, n: number): PortCategory[] {
  const all = kind !== 'geq' || n <= 8
  const out: PortCategory[] = []
  if (all) out.push({ label: 'OUT CH', ports: [...MIX_IDS, ...MATRIX_IDS] }, { label: 'ST/MONO', ports: ['STL', 'STR', 'MONO'] })
  for (const k of [1, 2] as const) {
    if (all) {
      out.push({ label: `INSERT${k} OUT CH1-32`, ports: insOut(k, MONO_INPUT_IDS.slice(0, 32)) })
      out.push({ label: `INSERT${k} OUT CH33-64`, ports: insOut(k, MONO_INPUT_IDS.slice(32, 64)) })
      out.push({ label: `INSERT${k} OUT CH65-72`, ports: insOut(k, MONO_INPUT_IDS.slice(64)) })
    }
    out.push({ label: `INSERT${k} OUT MIX/MATRIX`, ports: insOut(k, [...MIX_IDS, ...MATRIX_IDS]) })
    out.push({ label: `INSERT${k} OUT ST/MONO`, ports: insOut(k, ['STL', 'STR', 'MONO']) })
  }
  return out
}

/** Destination of a rack output: an input channel ("CH5") or an insert in ("INS1:CH5"). */
export function rackOutputCategories(kind: RackKind, n: number): PortCategory[] {
  const all = kind !== 'geq' || n <= 8
  const out: PortCategory[] = []
  if (all) {
    out.push({ label: 'CH1-32', ports: MONO_INPUT_IDS.slice(0, 32) })
    out.push({ label: 'CH33-64', ports: MONO_INPUT_IDS.slice(32, 64) })
    // TODO(verify): RM p126 lists CH65-72 only; ST IN is a destination on the RM p125 screenshot
    out.push({ label: 'CH65-72 ST IN', ports: [...MONO_INPUT_IDS.slice(64), ...ST_IN_IDS] })
  }
  for (const k of [1, 2] as const) {
    if (all) {
      out.push({ label: `INSERT${k} IN CH1-32`, ports: insOut(k, MONO_INPUT_IDS.slice(0, 32)) })
      out.push({ label: `INSERT${k} IN CH33-64`, ports: insOut(k, MONO_INPUT_IDS.slice(32, 64)) })
      out.push({ label: `INSERT${k} IN CH65-72`, ports: insOut(k, MONO_INPUT_IDS.slice(64)) })
    }
    out.push({ label: `INSERT${k} IN MIX/MATRIX`, ports: insOut(k, [...MIX_IDS, ...MATRIX_IDS]) })
    out.push({ label: `INSERT${k} IN ST/MONO`, ports: insOut(k, ['STL', 'STR', 'MONO']) })
  }
  return out
}

function parseIns(src: string | null): { k: 1 | 2; id: string } | null {
  const m = src ? /^INS([12]):(.+)$/.exec(src) : null
  return m ? { k: Number(m[1]) as 1 | 2, id: m[2] } : null
}

/** Destinations fed by a rack output: channels patched to it and insert ins ("INS1:CH5"). */
export function rackOutputDests(c: ConsoleState, port: string): string[] {
  const out: string[] = []
  for (const [id, p] of Object.entries(c.patch.input)) if (p === port) out.push(id)
  for (const [id, ch] of Object.entries(c.channels)) ch.insertIn.forEach((p, i) => p === port && out.push(`INS${i + 1}:${id}`))
  return out
}

/**
 * Patch an insert point to a GEQ/PEQ/Premium rack and pair the other point (RM p23, p126):
 * insert out → rack input, insert in ← the matching rack output; insert mode switches on.
 * `port` null defeats the pair and switches insert mode off.
 */
function pairInsert(c: ConsoleState, k: 1 | 2, id: string, rack: { kind: RackKind; n: number; side: RackSide } | null, on: boolean): void {
  const ch = c.channels[id]
  if (!ch) return
  if (on && rack) {
    for (const p of Object.keys(c.patch.output)) if (c.patch.output[p] === `INS${k}:${id}`) c.patch.output[p] = null
    c.patch.output[rackIn(rack.kind, rack.n, rack.side)] = `INS${k}:${id}`
    ch.insertIn[k - 1] = rackOut(rack.kind, rack.n, rack.side)
    ch.insertOn = true
  } else {
    for (const p of Object.keys(c.patch.output)) if (c.patch.output[p] === `INS${k}:${id}`) c.patch.output[p] = null
    ch.insertIn[k - 1] = null
    ch.insertOn = false
  }
}

/** CH SELECT for a rack input: a source button toggles it on that input (one source per input). */
export function pressRackInput(c: ConsoleState, port: string, source: string): void {
  const r = parseRackPort(port)!
  const prev = c.patch.output[port]
  const on = prev !== source
  const pairs = pairsInsert(c, r.kind, r.n)
  const prevIns = parseIns(prev)
  if (pairs && prevIns) pairInsert(c, prevIns.k, prevIns.id, null, false)
  const ins = parseIns(source)
  if (pairs && ins) {
    if (on) pairInsert(c, ins.k, ins.id, r, true)
    return
  }
  if (on && ins) for (const p of Object.keys(c.patch.output)) if (c.patch.output[p] === source) c.patch.output[p] = null // an insert out feeds one port
  c.patch.output[port] = on ? source : null
}

/** CH SELECT for a rack output: toggles a destination; several are allowed (RM p138 NOTE). */
export function pressRackOutput(c: ConsoleState, port: string, dest: string): void {
  const r = parseRackPort(port)!
  const ins = parseIns(dest)
  if (!ins) {
    c.patch.input[dest] = c.patch.input[dest] === port ? null : port
    return
  }
  const ch = c.channels[ins.id]
  const on = ch.insertIn[ins.k - 1] !== port
  if (pairsInsert(c, r.kind, r.n)) {
    // the pair's other side may hold another insert of this rack side: defeat it first
    const prev = parseIns(c.patch.output[rackIn(r.kind, r.n, r.side)])
    if (on && prev && (prev.id !== ins.id || prev.k !== ins.k)) pairInsert(c, prev.k, prev.id, null, false)
    pairInsert(c, ins.k, ins.id, r, on)
    return
  }
  ch.insertIn[ins.k - 1] = on ? port : null
}

/**
 * INSERT OUT / INSERT IN port select in the INSERT/DIRECT OUT window (RM p23 NOTE): a GEQ, PEQ
 * or Premium rack pairs the other point and switches insert mode; defeating one defeats both.
 * Returns false when the port is not such a rack (the caller patches it as usual).
 */
export function pressInsertRackPort(c: ConsoleState, id: string, k: 1 | 2, port: string, side: 'out' | 'in'): boolean {
  const r = parseRackPort(port)
  if (!r || !pairsInsert(c, r.kind, r.n)) {
    // moving the point away from a paired rack defeats the pair first
    const cur = side === 'out' ? Object.keys(c.patch.output).find((p) => c.patch.output[p] === `INS${k}:${id}`) : c.channels[id].insertIn[k - 1]
    const was = cur ? parseRackPort(cur) : null
    if (was && pairsInsert(c, was.kind, was.n)) pairInsert(c, k, id, null, false)
    return false
  }
  const current = side === 'out' ? c.patch.output[port] === `INS${k}:${id}` : c.channels[id].insertIn[k - 1] === port
  if (current) {
    pairInsert(c, k, id, null, false)
    return true
  }
  const prev = parseIns(c.patch.output[rackIn(r.kind, r.n, r.side)])
  if (prev && (prev.id !== id || prev.k !== k)) pairInsert(c, prev.k, prev.id, null, false)
  pairInsert(c, k, id, r, true)
  return true
}
