// The X32's scene file (.scn): the text the console saves to and loads from a USB stick (Behringer
// X32 OSC remote protocol, one "/address value…" line per node). writeScn writes the mix of a state,
// readScn reads one back into a state (lines it does not know are skipped, missing ones keep the
// factory value). Tokens and orders from the OSC documentation; TODO(verify) load a file on a real
// X32 (firmware 4.x) before a show.

import { createX32State, EQ_TYPES, factorySource, OFF_DB, parseX32State, RATIOS, type Dyn, type Eq, type Gate, type ScribbleColor, type Send, type X32State } from './state'
import { FX_DEFS, FX_TYPES, defaultParams, type FxParam, type FxType } from './fx'

const pad = (n: number, w = 2) => String(n).padStart(w, '0')
const onOff = (b: boolean) => (b ? 'ON' : 'OFF')
const q = (s: string) => `"${s.replace(/"/g, "'")}"`
const db = (v: number) => (v <= OFF_DB ? '-oo' : `${v >= 0 ? '+' : ''}${v.toFixed(1)}`)
const sign = (v: number, d = 0) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}`
const num = (v: number, d = 1) => v.toFixed(d)
const flags = (b: boolean[]) => `%${b.map((x) => (x ? '1' : '0')).join('')}`

/** Channel source index of /ch/xx/config: 0 OFF, 1-32 In01-32, 33-38 Aux 1-6, 39-40 USB L/R (X32 OSC list). */
function srcIndex(v: string): number {
  const ch = /^IN(\d+)$/.exec(v)
  if (ch) return Number(ch[1])
  if (v === 'USBL') return 39
  if (v === 'USBR') return 40
  const aux = /^AUXIN(\d+)$/.exec(v)
  return aux ? 32 + Number(aux[1]) : 0
}
const srcOf = (n: number): string => (n >= 1 && n <= 32 ? `IN${n}` : n >= 33 && n <= 38 ? `AUXIN${n - 32}` : n === 39 ? 'USBL' : n === 40 ? 'USBR' : 'OFF')

/** Output source index of /outputs/main|aux/xx (0 OFF, 1-3 main L/R/C, 4-19 bus, 20-25 matrix, 74-75 monitor). */
function outIndex(v: string): number {
  if (v === 'mainL') return 1
  if (v === 'mainR') return 2
  if (v === 'mainC') return 3
  const b = /^bus(\d+)$/.exec(v)
  if (b) return 3 + Number(b[1])
  const m = /^mtx(\d+)$/.exec(v)
  if (m) return 19 + Number(m[1])
  if (v === 'monL') return 74
  if (v === 'monR') return 75
  return 0
}
function outOf(n: number): string {
  if (n === 1) return 'mainL'
  if (n === 2) return 'mainR'
  if (n === 3) return 'mainC'
  if (n >= 4 && n <= 19) return `bus${n - 3}`
  if (n >= 20 && n <= 25) return `mtx${n - 19}`
  if (n === 74) return 'monL'
  if (n === 75) return 'monR'
  return 'off'
}

function proc(out: string[], base: string, eq: Eq, dyn: Dyn, gate: Gate | null, insert: number, insPos: 'pre' | 'post' = 'pre') {
  if (gate) out.push(`${base}/gate ${onOff(gate.on)} ${gate.mode} ${num(gate.threshold)} ${num(gate.range)} ${num(gate.attack, 0)} ${num(gate.hold, 2)} ${num(gate.release, 0)} 0`)
  out.push(`${base}/dyn ${onOff(dyn.on)} ${dyn.mode} ${dyn.det} ${dyn.env} ${num(dyn.threshold)} ${RATIOS[dyn.ratio]} ${num(dyn.knee, 0)} ${num(dyn.makeup, 2)} ${num(dyn.attack, 0)} ${num(dyn.hold, 2)} ${num(dyn.release, 0)} ${dyn.pos.toUpperCase()} 0 ${num(dyn.mix, 0)} ${onOff(dyn.auto)}`)
  out.push(`${base}/insert ${onOff(insert > 0)} ${insPos.toUpperCase()} ${insert > 0 ? `FX${insert}L` : 'OFF'}`)
  out.push(`${base}/eq ${onOff(eq.on)}`)
  eq.bands.forEach((b, i) => out.push(`${base}/eq/${i + 1} ${b.type} ${num(b.freq, 1)} ${sign(b.gain, 2)} ${num(b.q, 1)}`))
}

const sends = (out: string[], base: string, list: Send[], pan = true) =>
  list.forEach((x, i) => out.push(`${base}/mix/${pad(i + 1)} ${onOff(x.on)} ${db(x.level)}${pan && i % 2 === 0 ? ' +0 POST 0' : ''}`))

/** The scene file of a state's mix. */
export function writeScn(s: X32State, name = 'audiovibe'): string {
  const out: string[] = [`#4.0# ${q(name)} "" %000000000 1`]
  out.push(`/config/mute ${s.muteGroups.map(onOff).join(' ')}`)
  s.strips.forEach((c, k) => {
    const isCh = k < 32
    const isAux = k >= 32 && k < 40
    const base = isCh ? `/ch/${pad(k + 1)}` : isAux ? `/auxin/${pad(k - 31)}` : `/fxrtn/${pad(k - 39)}`
    out.push(`${base}/config ${q(c.name)} 1 ${c.color} ${isCh || isAux ? srcIndex(c.source) : 0}`)
    if (isCh) {
      out.push(`${base}/preamp +0.0 ${onOff(c.invert)} ${onOff(c.lowCut.on)} 12 ${num(c.lowCut.freq, 1)}`)
      proc(out, base, c.eq, c.dyn, c.gate, c.insert, c.insertPos)
    } else {
      out.push(`${base}/preamp ${sign(isAux ? c.gain : 0, 1)} ${onOff(c.invert)}`)
      out.push(`${base}/eq ${onOff(c.eq.on)}`)
      c.eq.bands.forEach((b, i) => out.push(`${base}/eq/${i + 1} ${b.type} ${num(b.freq, 1)} ${sign(b.gain, 2)} ${num(b.q, 1)}`))
    }
    out.push(`${base}/mix ${onOff(!c.mute)} ${db(c.fader)} ${onOff(c.lr)} ${sign(c.pan)} ${onOff(c.mono)} ${db(c.monoLevel)}`)
    sends(out, base, c.sends)
    out.push(`${base}/grp ${flags(c.dca)} ${flags(c.muteGroups)}`)
  })
  // the analog preamps of IN 1-32
  s.strips.slice(0, 32).forEach((c, k) => out.push(`/headamp/${pad(k, 3)} ${sign(c.gain, 1)} ${onOff(c.phantom)}`))
  s.buses.forEach((b, k) => {
    const base = `/bus/${pad(k + 1)}`
    out.push(`${base}/config ${q(b.name)} 1 ${b.color}`)
    proc(out, base, b.eq, b.dyn, null, b.insert, b.insertPos)
    out.push(`${base}/mix ${onOff(!b.mute)} ${db(b.fader)} ${onOff(b.lr)} ${sign(b.pan)} ${onOff(b.mono)} ${db(b.monoLevel)}`)
    sends(out, base, b.matrix)
    out.push(`${base}/grp ${flags(b.dca)} ${flags(b.muteGroups)}`)
  })
  // mix bus taps (config of each odd/even pair; TODO(verify))
  s.buses.forEach((b, k) => out.push(`/config/buslink/${pad(k + 1)} ${b.tap === 'pre' ? 'PRE' : 'POST'}`))
  s.matrices.forEach((m, k) => {
    const base = `/mtx/${pad(k + 1)}`
    out.push(`${base}/config ${q(m.name)} 1 ${m.color}`)
    proc(out, base, m.eq, m.dyn, null, 0)
    out.push(`${base}/mix ${onOff(!m.mute)} ${db(m.fader)}`)
  })
  out.push(`/main/st/config ${q(s.main.name)} 1 ${s.main.color}`)
  proc(out, '/main/st', s.main.eq, s.main.dyn, null, 0)
  out.push(`/main/st/mix ${onOff(!s.main.mute)} ${db(s.main.fader)} ${sign(s.main.pan)}`)
  sends(out, '/main/st', s.main.matrix)
  out.push(`/main/m/config ${q(s.mainC.name)} 1 ${s.mainC.color}`)
  proc(out, '/main/m', s.mainC.eq, s.mainC.dyn, null, 0)
  out.push(`/main/m/mix ${onOff(!s.mainC.mute)} ${db(s.mainC.fader)}`)
  s.dcas.forEach((d, k) => {
    out.push(`/dca/${k + 1} ${onOff(!d.mute)} ${db(d.fader)}`)
    out.push(`/dca/${k + 1}/config ${q(d.name)} 1 ${d.color}`)
  })
  s.fx.forEach((f, k) => {
    out.push(`/fx/${k + 1} ${X32_NAMES[f.type] ?? f.type}`)
    if (k < 4) out.push(`/fx/${k + 1}/source ${f.source < 0 ? 'INS INS' : `MIX${pad(f.source + 1)} MIX${pad(f.sourceR + 1)}`}`)
    out.push(`/fx/${k + 1}/par ${f.params.map((v) => num(v, 2)).join(' ')}`)
  })
  s.routing.out.forEach((v, k) => out.push(`/outputs/main/${pad(k + 1)} ${outIndex(v)} POST OFF`))
  s.routing.aux.forEach((v, k) => out.push(`/outputs/aux/${pad(k + 1)} ${outIndex(v)} POST OFF`))
  return out.join('\n') + '\n'
}

/** Splits a line into tokens, "quoted strings" kept whole. */
function tokens(line: string): string[] {
  return [...line.matchAll(/"([^"]*)"|(\S+)/g)].map((m) => (m[1] !== undefined ? m[1] : m[2]))
}

const dbOf = (t: string | undefined) => (t === undefined ? undefined : t === '-oo' ? OFF_DB : Number(t))
const isOn = (t: string | undefined) => t === 'ON'
/** The X32's own names of the types the site names otherwise (stereo GEQ is GEQ, dual GEQ2, X32 OSC protocol fx types). */
const X32_NAMES: Partial<Record<FxType, string>> = {
  GEQ2: 'GEQ', GEQD: 'GEQ2', TEQD: 'TEQ2', DES2: 'DES', DESD: 'DES2', P1A2: 'P1A', P1AD: 'P1A2', PQ5D: 'PQ5S', CMBD: 'CMB2', FACM: 'FAC1M', FACD: 'FAC2',
  LEC2: 'LEC', LECD: 'LEC2', ULC2: 'ULC', ULCD: 'ULC2', ENHD: 'ENH2', EXCD: 'EXC2', AMP2: 'AMP', AMPD: 'AMP2', DRV2: 'DRV', DRVD: 'DRV2', PITD: 'PIT2',
}
const FROM_X32 = Object.fromEntries(Object.entries(X32_NAMES).map(([k, v]) => [v, k as FxType])) as Record<string, FxType>
/** A type by the X32's name; the site's own name too (files written before Dec 30, 2026). */
const typeOf = (t: string | undefined): FxType | null => (t === undefined ? null : FROM_X32[t] ?? (FX_TYPES.includes(t as FxType) && !Object.values(X32_NAMES).includes(t) ? (t as FxType) : null))

/** One value of an effect's /par line as the X32 writes it: 20, -3.5, 5k74, 20k0, ON, ST, 1/2 (a name of a list). */
function parValue(p: FxParam | undefined, t: string | undefined, d: number): number {
  if (!p || t === undefined) return d
  if (p.opts) {
    const k = p.opts.findIndex((o) => o.replace(/\s/g, '').toUpperCase() === t.replace(/\s/g, '').toUpperCase())
    if (k >= 0) return k
    if (t === 'ON' || t === 'OFF') return t === 'ON' ? 1 : 0
  }
  const k = /^([+-]?\d+)k(\d*)$/.exec(t)
  const v = k ? Number(`${k[1]}.${k[2] || 0}`) * 1000 : Number(t)
  return Number.isFinite(v) ? Math.min(p.max, Math.max(p.min, v)) : d
}
const bits = (t: string | undefined, n: number) => (t?.startsWith('%') ? Array.from({ length: n }, (_, i) => t[i + 1] === '1') : undefined)

type Raw = Record<string, unknown>

/** Reads a scene file into a state (the console's ui, scenes and library are `base`'s). Null: not a scene file. */
export function readScn(text: string, base: X32State = createX32State()): X32State | null {
  const lines = text.split(/\r?\n/)
  if (!lines[0]?.startsWith('#') || !lines.some((l) => l.startsWith('/ch/'))) return null
  const raw = JSON.parse(JSON.stringify({ ...createX32State(), ui: base.ui, scenes: base.scenes, library: base.library })) as Raw & X32State
  const stripAt = (kind: string, n: number) => (kind === 'ch' ? n - 1 : kind === 'auxin' ? 31 + n : 39 + n)
  for (const line of lines) {
    if (!line.startsWith('/')) continue
    const [addr, ...v] = tokens(line)
    const p = addr.split('/').slice(1)
    let m: RegExpExecArray | null
    if (p[0] === 'config' && p[1] === 'mute') raw.muteGroups = v.slice(0, 6).map(isOn)
    else if ((p[0] === 'ch' || p[0] === 'auxin' || p[0] === 'fxrtn') && p[1]) {
      const c = raw.strips[stripAt(p[0], Number(p[1]))]
      if (!c) continue
      const k = stripAt(p[0], Number(p[1]))
      if (p[2] === 'config') {
        c.name = v[0] ?? ''
        c.color = (v[2] ?? c.color) as ScribbleColor
        if (k < 40) c.source = v[3] !== undefined ? srcOf(Number(v[3])) : factorySource(k)
      } else if (p[2] === 'preamp') {
        if (p[0] === 'auxin') c.gain = Number(v[0])
        c.invert = isOn(v[1])
        if (p[0] === 'ch') c.lowCut = { on: isOn(v[2]), freq: Number(v[4]) }
      } else readProc(c, p.slice(2), v)
      if (p[2] === 'mix' && p[3] === undefined) {
        c.mute = !isOn(v[0])
        c.fader = dbOf(v[1]) ?? c.fader
        c.lr = isOn(v[2])
        c.pan = Number(v[3])
        c.mono = isOn(v[4])
        c.monoLevel = dbOf(v[5]) ?? c.monoLevel
      } else if (p[2] === 'mix' && p[3]) {
        const x = c.sends[Number(p[3]) - 1]
        if (x) Object.assign(x, { on: isOn(v[0]), level: dbOf(v[1]) })
      } else if (p[2] === 'grp') {
        c.dca = bits(v[0], 8) ?? c.dca
        c.muteGroups = bits(v[1], 6) ?? c.muteGroups
      }
    } else if (p[0] === 'headamp' && p[1]) {
      const c = raw.strips[Number(p[1])]
      if (c && Number(p[1]) < 32) {
        c.gain = Number(v[0])
        c.phantom = isOn(v[1])
      }
    } else if (p[0] === 'bus' && p[1]) {
      const b = raw.buses[Number(p[1]) - 1]
      if (!b) continue
      if (p[2] === 'config') {
        b.name = v[0] ?? ''
        b.color = (v[2] ?? b.color) as ScribbleColor
      } else if (p[2] === 'mix' && !p[3]) Object.assign(b, { mute: !isOn(v[0]), fader: dbOf(v[1]), lr: isOn(v[2]), pan: Number(v[3]), mono: isOn(v[4]), monoLevel: dbOf(v[5]) })
      else if (p[2] === 'mix' && p[3]) Object.assign(b.matrix[Number(p[3]) - 1] ?? {}, { on: isOn(v[0]), level: dbOf(v[1]) })
      else if (p[2] === 'grp') Object.assign(b, { dca: bits(v[0], 8) ?? b.dca, muteGroups: bits(v[1], 6) ?? b.muteGroups })
      else readProc(b, p.slice(2), v)
    } else if (p[0] === 'config' && p[1] === 'buslink' && p[2]) {
      const b = raw.buses[Number(p[2]) - 1]
      if (b) b.tap = v[0] === 'PRE' ? 'pre' : 'post'
    } else if ((m = /^(\d+)$/.exec(p[1] ?? '')) && p[0] === 'mtx') {
      const x = raw.matrices[Number(m[1]) - 1]
      if (!x) continue
      if (p[2] === 'config') Object.assign(x, { name: v[0] ?? '', color: v[2] ?? x.color })
      else if (p[2] === 'mix') Object.assign(x, { mute: !isOn(v[0]), fader: dbOf(v[1]) })
      else readProc(x, p.slice(2), v)
    } else if (p[0] === 'main' && (p[1] === 'st' || p[1] === 'm')) {
      const x = p[1] === 'st' ? raw.main : raw.mainC
      if (p[2] === 'config') Object.assign(x, { name: v[0] ?? '', color: v[2] ?? x.color })
      else if (p[2] === 'mix' && !p[3]) Object.assign(x, { mute: !isOn(v[0]), fader: dbOf(v[1]), ...(p[1] === 'st' ? { pan: Number(v[2]) } : {}) })
      else if (p[2] === 'mix' && p[3]) Object.assign(x.matrix[Number(p[3]) - 1] ?? {}, { on: isOn(v[0]), level: dbOf(v[1]) })
      else readProc(x, p.slice(2), v)
    } else if (p[0] === 'dca' && p[1]) {
      const d = raw.dcas[Number(p[1]) - 1]
      if (!d) continue
      if (p[2] === 'config') Object.assign(d, { name: v[0] ?? '', color: v[2] ?? d.color })
      else if (!p[2]) Object.assign(d, { mute: !isOn(v[0]), fader: dbOf(v[1]) })
    } else if (p[0] === 'fx' && p[1]) {
      const f = raw.fx[Number(p[1]) - 1]
      if (!f) continue
      const type = typeOf(v[0])
      if (!p[2] && type) {
        f.type = type
        f.params = defaultParams(f.type)
      } else if (p[2] === 'source') {
        const b = /^MIX(\d+)$/.exec(v[0] ?? '')
        const c = /^MIX(\d+)$/.exec(v[1] ?? '')
        if (v[0] === 'INS') f.source = -1
        else if (b) f.source = Number(b[1]) - 1
        f.sourceR = c ? Number(c[1]) - 1 : f.source < 0 ? f.sourceR : f.source
      } else if (p[2] === 'par') f.params = defaultParams(f.type).map((d, i) => parValue(FX_DEFS[f.type].params[i], v[i], d))
    } else if (p[0] === 'outputs' && (p[1] === 'main' || p[1] === 'aux') && p[2]) {
      const list = p[1] === 'main' ? raw.routing.out : raw.routing.aux
      const i = Number(p[2]) - 1
      if (i >= 0 && i < list.length) list[i] = outOf(Number(v[0]))
    }
  }
  // parse repairs anything odd (NaN, out of range) back to a working console
  return parseX32State(raw)
}

const GATE_MODES: Record<string, Gate['mode']> = { GATE: 'GATE', DUCK: 'DUCK', EXP2: 'EXP2', EXP3: 'EXP3', EXP4: 'EXP4' }

function readProc(c: { eq: Eq; dyn: Dyn; gate?: Gate; insert?: number; insertPos?: 'pre' | 'post' }, p: string[], v: string[]) {
  if (p[0] === 'gate' && !p[1] && c.gate) Object.assign(c.gate, { on: isOn(v[0]), mode: GATE_MODES[v[1]] ?? 'GATE', threshold: Number(v[2]), range: Number(v[3]), attack: Number(v[4]), hold: Number(v[5]), release: Number(v[6]) })
  else if (p[0] === 'dyn' && !p[1]) {
    const r = RATIOS.indexOf(Number(v[5]))
    Object.assign(c.dyn, { on: isOn(v[0]), mode: v[1] === 'EXP' ? 'EXP' : 'COMP', threshold: Number(v[4]), ratio: r >= 0 ? r : c.dyn.ratio, knee: Number(v[6]), makeup: Number(v[7]), attack: Number(v[8]), hold: Number(v[9]), release: Number(v[10]), det: v[2] === 'PEAK' ? 'PEAK' : 'RMS', env: v[3] === 'LIN' ? 'LIN' : 'LOG', pos: v[11] === 'PRE' ? 'pre' : 'post', mix: v[13] !== undefined ? Number(v[13]) : c.dyn.mix, auto: isOn(v[14] ?? 'OFF') })
  } else if (p[0] === 'insert' && c.insert !== undefined) {
    const f = /^FX(\d)/.exec(v[2] ?? '')
    c.insert = isOn(v[0]) && f && Number(f[1]) >= 5 ? Number(f[1]) : 0
    if (c.insertPos !== undefined) c.insertPos = v[1] === 'POST' ? 'post' : 'pre'
  } else if (p[0] === 'eq' && !p[1]) c.eq.on = isOn(v[0])
  else if (p[0] === 'eq' && p[1]) {
    const b = c.eq.bands[Number(p[1]) - 1]
    if (b && EQ_TYPES.includes(v[0] as Eq['bands'][number]['type'])) Object.assign(b, { type: v[0], freq: Number(v[1]), gain: Number(v[2]), q: Number(v[3]) })
  }
}
