// The X32's MIDI (UM p72-73, "X32 MIDI Implementation"), as bytes in and out; audio/midi.ts carries them
// to and from the computer's MIDI ports. Four uses: the event a cue sends, ASSIGN knobs and buttons,
// scene recall by program change, and DAW REMOTE on the group section.

import type { CueMidi, X32State } from './state'

export type Bytes = number[]
const PC = 0xc0
const CC = 0xb0
const ON = 0x90
const OFF = 0x80

/** What a cue sends when it is loaded: a note's Note On is followed at once by its Note Off. */
export function cueBytes({ type, ch, p1, p2 }: CueMidi): Bytes[] {
  const c = ch - 1
  if (type === 1) return [[PC | c, p1]]
  if (type === 2) return [[CC | c, p1, p2]]
  if (type === 3) return [[ON | c, p1, p2], [OFF | c, p1, 0]]
  return []
}

// ---- ASSIGN ----

/** ui.midi keeps each command's value under its target without the button mode: 'mcc:1:7'. */
export const commandKey = (target: string): string => target.replace(/:(push|toggle)$/, '')

/** The targets of a control on channel `ch` and number `n` (a knob's program has no number). */
export const midiTargets = (isKnob: boolean, ch: number, n: number): string[] =>
  isKnob ? [`mcc:${ch}:${n}`, `mpc:${ch}`, `mnote:${ch}:${n}`]
    : [...['mcc', 'mpc', 'mnote'].map((k) => `${k}:${ch}:${n}:push`), ...['mcc', 'mnote'].map((k) => `${k}:${ch}:${n}:toggle`)]

/** The bytes of a command at a value. A button's program goes out when pressed only. */
function commandBytes(key: string, v: number): Bytes | null {
  const [kind, ch, n] = key.split(':')
  const c = Number(ch) - 1
  if (kind === 'mpc') return n === undefined ? [PC | c, v] : v ? [PC | c, Number(n)] : null
  return [(kind === 'mcc' ? CC : ON) | c, Number(n), v]
}

/** What the ASSIGN controls send between two states of the console. */
export function sentByAssign(old: X32State, s: X32State): Bytes[] {
  if (old.ui.midi === s.ui.midi) return []
  return Object.keys(s.ui.midi).filter((k) => s.ui.midi[k] !== old.ui.midi[k]).map((k) => commandBytes(k, s.ui.midi[k])).filter((b) => b !== null)
}

const usesMidi = (t: string) => /^m(cc|pc|note):/.test(t)

/** A received message on the ASSIGN controls that send it too, and the scene a program change names. */
export function receive(s: X32State, b: Bytes): { state: X32State; scene?: number } {
  const kind = b[0] & 0xf0
  const ch = (b[0] & 0x0f) + 1
  const name = kind === CC ? 'mcc' : kind === ON || kind === OFF ? 'mnote' : kind === PC ? 'mpc' : ''
  if (!name) return { state: s }
  const key = name === 'mpc' ? `mpc:${ch}` : `${name}:${ch}:${b[1]}`
  const value = name === 'mpc' ? b[1] : kind === OFF ? 0 : b[2]
  const has = [...s.assign.knobs, ...s.assign.buttons].some((t) => commandKey(t) === key)
  const state = has && s.ui.midi[key] !== value ? { ...s, ui: { ...s.ui, midi: { ...s.ui.midi, [key]: value } } } : s
  return kind === PC && ch === 1 && b[1] < 100 && s.setup.remote.midi[SCENE_RECALL] ? { state, scene: b[1] } : { state }
}

const SCENE_RECALL = 4

/** Whether the console needs the computer's MIDI: a MIDI connection is on and something uses it. */
export function midiWanted(s: X32State): boolean {
  const r = s.setup.remote
  return r.midi.slice(0, SCENE_RECALL).some(Boolean) && (r.on || r.midi[SCENE_RECALL] || s.cues.some((c) => c.midi.type > 0) || s.assign.knobs.some(usesMidi) || s.assign.buttons.some(usesMidi))
}

// ---- DAW REMOTE (UM p73): the group section's 8 channels drive a DAW ----

export type DawKey = 'select' | 'solo' | 'mute' | 'layer' | 'sof'
type Lamps = 'select' | 'solo' | 'mute' | 'rec' | 'transport'
type Out = { state: X32State; out: Bytes[] }

/** Whether the group section is the DAW's: Remote enabled (SETUP › remote) and the DAW REMOTE key on. */
export const dawActive = (s: X32State): boolean => s.setup.remote.on && s.ui.daw.on

/**
 * The MUTE row's functions per layer key: bank and channel moves, record ready, mute, transport.
 * The order inside banks and transport is not in the manual: TODO(verify).
 */
export const DAW_ROWS: { lamps?: Lamps; names: string[]; mackie: number[]; hui: [number, number][] }[] = [
  { names: ['Bank <', 'Bank >', 'Chan <', 'Chan >'], mackie: [46, 47, 48, 49], hui: [[0x0a, 1], [0x0a, 3], [0x0a, 0], [0x0a, 2]] },
  { lamps: 'rec', names: Array(8).fill('Rec'), mackie: range(0), hui: strip(7) },
  { lamps: 'mute', names: Array(8).fill('Mute'), mackie: range(16), hui: strip(2) },
  { lamps: 'transport', names: ['Rew', 'FF', 'Stop', 'Play', 'Rec'], mackie: [91, 92, 93, 94, 95], hui: [[0x0e, 1], [0x0e, 2], [0x0e, 3], [0x0e, 4], [0x0e, 5]] },
]
function range(n: number): number[] {
  return Array.from({ length: 8 }, (_, i) => n + i)
}
/** Port `p` of the eight channel zones. */
function strip(p: number): [number, number][] {
  return Array.from({ length: 8 }, (_, i) => [i, p])
}
const SELECT = { mackie: range(24), hui: strip(1) }
const SOLO = { mackie: range(8), hui: strip(3) }

const withDaw = (s: X32State, daw: Partial<X32State['ui']['daw']>): X32State => ({ ...s, ui: { ...s.ui, daw: { ...s.ui.daw, ...daw } } })
const setAt = <T>(list: T[], i: number, v: T): T[] => list.map((x, k) => (k === i ? v : x))
const huiSwitch = ([zone, port]: [number, number], down: boolean): Bytes[] => [[CC, 0x0f, zone], [CC, 0x2f, (down ? 0x40 : 0) | port]]

/** A key of the group section pressed or let go in DAW REMOTE. */
export function dawKey(s: X32State, kind: DawKey, i: number, down: boolean): Out {
  const daw = s.ui.daw
  const v = down ? 127 : 0
  const quiet = { state: s, out: [] }
  if (s.setup.remote.protocol === 'Generic CC') {
    if (kind === 'select') return { state: withDaw(s, { select: setAt(daw.select, i, down) }), out: [[ON, 64 + i, v]] }
    if (kind === 'layer') return { state: down ? withDaw(s, { layer: i }) : s, out: [[ON, 72 + i, v]] }
    if (!down) return quiet
    if (kind === 'sof') return { state: withDaw(s, { sof: !daw.sof }), out: [[CC, 48, daw.sof ? 0 : 127]] }
    return { state: withDaw(s, { [kind]: setAt(daw[kind], i, !daw[kind][i]) }), out: [[CC, (kind === 'solo' ? 32 : 40) + i, daw[kind][i] ? 0 : 127]] }
  }
  if (kind === 'layer') return down ? { state: withDaw(s, { layer: i }), out: [] } : quiet
  if (kind === 'sof') return down ? { state: withDaw(s, { sof: !daw.sof }), out: [] } : quiet
  const row = kind === 'select' ? SELECT : kind === 'solo' ? SOLO : DAW_ROWS[daw.layer]
  if (row.mackie[i] === undefined) return quiet
  return { state: s, out: s.setup.remote.protocol === 'HUI' ? huiSwitch(row.hui[i], down) : [[ON, row.mackie[i], v]] }
}

/** A group fader at `pos` (0-1) in DAW REMOTE; with SENDS ON FADER the touch goes along (automation writing). */
export function dawFader(s: X32State, i: number, pos: number, at: 'move' | 'touch' | 'release' = 'move'): Out {
  const protocol = s.setup.remote.protocol
  if (protocol === 'Generic CC') return at === 'release' ? { state: s, out: [] } : { state: withDaw(s, { fader: setAt(s.ui.daw.fader, i, pos) }), out: [[CC, i, Math.round(pos * 127)]] }
  const touch = (down: boolean): Bytes[] => (!s.ui.daw.sof ? [] : protocol === 'HUI' ? huiSwitch([i, 0], down) : [[ON, 104 + i, down ? 127 : 0]])
  if (at === 'release') return { state: s, out: touch(false) }
  const v = Math.round(pos * 16383)
  const move: Bytes[] = protocol === 'HUI' ? [[CC, i, v >> 7], [CC, 0x20 + i, v & 127]] : [[0xe0 | i, v & 127, v >> 7]]
  return { state: withDaw(s, { fader: setAt(s.ui.daw.fader, i, pos) }), out: [...(at === 'touch' ? touch(true) : []), ...move] }
}

const lampAt = (s: X32State, hit: (row: { mackie: number[]; hui: [number, number][] }) => number, on: boolean): X32State | null => {
  const rows: [Lamps | undefined, { mackie: number[]; hui: [number, number][] }][] = [['select', SELECT], ['solo', SOLO], ...DAW_ROWS.map((r): [Lamps | undefined, typeof r] => [r.lamps, r])]
  for (const [lamps, row] of rows) {
    const i = hit(row)
    if (lamps && i >= 0) return withDaw(s, { [lamps]: setAt(s.ui.daw[lamps], i, on) })
  }
  return null
}

/** A message from the DAW: lamps, faders, and HUI's ping. `zone` is the HUI zone picked last. */
export function dawIn(s: X32State, b: Bytes, zone: number): Out & { zone: number } {
  const [st, a, v = 0] = b
  const daw = s.ui.daw
  const protocol = s.setup.remote.protocol
  const done = (state: X32State | null, out: Bytes[] = [], z = zone) => ({ state: state ?? s, out, zone: z })
  if (protocol === 'Generic CC') {
    if (st === CC && a < 8) return done(withDaw(s, { fader: setAt(daw.fader, a, v / 127) }))
    if (st === CC && a >= 32 && a < 40) return done(withDaw(s, { solo: setAt(daw.solo, a - 32, v > 0) }))
    if (st === CC && a >= 40 && a < 48) return done(withDaw(s, { mute: setAt(daw.mute, a - 40, v > 0) }))
    if (st === CC && a === 48) return done(withDaw(s, { sof: v > 0 }))
    if ((st === ON || st === OFF) && a >= 64 && a < 72) return done(withDaw(s, { select: setAt(daw.select, a - 64, st === ON && v > 0) }))
    return done(s)
  }
  if (protocol === 'HUI') {
    if (st === ON && a === 0 && v === 0) return done(s, [[ON, 0, 127]])
    if (st !== CC) return done(s)
    if (a === 0x0c) return done(s, [], v)
    if (a === 0x2c) return done(lampAt(s, (r) => r.hui.findIndex(([z, p]) => z === zone && p === (v & 0x0f)), (v & 0x40) > 0))
    if (a < 8 || (a >= 0x20 && a < 0x28)) {
      const i = a & 7
      const now = Math.round(daw.fader[i] * 16383)
      const next = a < 8 ? (v << 7) | (now & 127) : (now & ~127) | v
      return done(withDaw(s, { fader: setAt(daw.fader, i, next / 16383) }))
    }
    return done(s)
  }
  if ((st & 0xf0) === 0xe0 && (st & 15) < 8) return done(withDaw(s, { fader: setAt(daw.fader, st & 15, ((v << 7) | a) / 16383) }))
  if (st === ON || st === OFF) return done(lampAt(s, (r) => r.mackie.indexOf(a), st === ON && v > 0))
  return done(s)
}
