// The DM7 Control (CTL-DM7) expansion controller as the console keeps it (Reference Manual p.42-45, 103-111, 156-158): what its keys,
// knobs and the faders E / F are assigned to ("Functions are assigned from the screen of the DM7 console") and the DM7 CONTROL SETUP
// screen. Whether one is connected is not here: that is the panel's equipment list (live.ts `ctl`).
//
// Factory: Yamaha's photo of the unit (bank D, E1-E4, the knobs, MT 1 / MT 2). TODO(verify) banks A-C and F1 / F2 are not shown there.

import type { Draft } from 'immer'
import type { Dm7State, Lights } from './state'

/** `fn`: the function and its parameters as the manual names them, joined with '|' ('' = No Assign); `label`: the LCD's own title. */
export interface CtlAssign { fn: string; label: string; color: string }
export interface Ctl {
  /** USER DEFINED KEYS: banks A-D of twelve. */
  keys: CtlAssign[][]
  /** [E1]-[E4] and [F1] [F2] of the jog wheel section: no banks. */
  ext: CtlAssign[]
  f: CtlAssign[]
  knobs: CtlAssign[]
  /** Custom Fader E and F: 'ch n', 'mix n', 'mtx n', 'dca n', 'st', 'mono', 'mon' or ''. */
  faders: string[]
  bank: number
  autoGrab: boolean
  /** DEC / INC: With Recall. */
  decRecall: boolean
  jogTarget: string
  jog: boolean
  shuttle: boolean
  /** Controller Mode: 'Side Car' or 'Remote'. */
  mode: string
  /** DM7 Control belong to: 'C' or 'L'. */
  bay: string
  /** Remote: the unit's own selected scene and its own lights. */
  scene: number
  lights: Lights
  /** The lamp under the lid (menu › Panel Setting): Light 0-15, Color Light 0-10. */
  lamp: number
  lampColor: number
  fan: string
  /** PANNER: x and y -1…1, z 0…1; `mode` 'REL', 'ABS' or '' (neither lit, as on the photo). */
  pan: { x: number; y: number; z: number; mode: string; grab: boolean }
  net: { dhcp: boolean; ip: string }
}

export const KEY_COLORS = ['#c6c6c6', '#ff6d5f', '#ffa89a', '#ffc35a', '#fcf160', '#66f2cf', '#6fa5ff', '#ff92fb', '#ffffff'] as const
export const KEY_COLOR_NAMES = ['Off', 'Red', 'Pink', 'Orange', 'Yellow', 'Green', 'Blue', 'Purple', 'White'] as const
const [GREY, RED, PINK, , , GREEN, BLUE, , WHITE] = KEY_COLORS
export const JOG_TARGETS = ['DAW', 'Scene List', 'Touch and Turn'] as const
export const BANKS = ['A', 'B', 'C', 'D'] as const

const key = (fn = '', color: string = GREY, label = ''): CtlAssign => ({ fn, label, color })
const blank = (n: number) => Array.from({ length: n }, () => key())

export const createCtl = (): Ctl => ({
  keys: [blank(12), blank(12), blank(12), [
    ...[1, 2, 3, 4].map((n) => key(`Monitor|Monitor A|Source Select|Define ${n}`, GREEN)),
    ...[1, 2, 3, 4].map((n) => key(`Talkback|On|Latch|Group ${n}`, PINK)),
    ...['Go To Prev Marker', 'Stop', 'Start', 'Go To Next Marker'].map((t) => key(`Live Rec|Transport|${t}`, GREEN)),
  ]],
  ext: [key('Brightness|Bank Select|A', GREEN), key('Brightness|Bank Select|B', GREEN), key('Scene|Dec Recall', BLUE, 'PREV'), key('Scene|Inc Recall', RED, 'GO')],
  f: [key('DAW Remote|Jog Wheel|Scrub'), key('DAW Remote|Jog Wheel|Shuttle')], // TODO(verify)
  knobs: ['Mini LCD', 'Color Bar', 'Panel', 'Light'].map((t) => key(`Brightness|${t}`, WHITE)),
  faders: ['mtx 1', 'mtx 2'],
  bank: 3, autoGrab: true, decRecall: false, jogTarget: 'DAW', jog: false, shuttle: false, mode: 'Side Car', bay: 'C',
  scene: 0, lights: { contrast: 5, lcd: 10, bar: 10, panel: 10, screen: 4 }, lamp: 10, lampColor: 5, fan: 'LOW',
  pan: { x: 0, y: 0, z: 0, mode: '', grab: false }, net: { dhcp: false, ip: '192.168.0.129' },
})

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const FADER = /^(ch ([1-9]|[1-9]\d|1[01]\d|120)|mix ([1-9]|[1-3]\d|4[0-8])|mtx ([1-9]|1[0-2])|dca ([1-9]|1\d|2[0-4])|st|mono|mon|)$/
/** What the generic repair cannot know: names from a list, and ranges. */
export function repairCtl(c: Ctl): Ctl {
  const of = (v: string, list: readonly string[], d: string) => (list.includes(v) ? v : d)
  return {
    ...c,
    faders: c.faders.map((f) => (FADER.test(f) ? f : '')),
    bank: clamp(Math.round(c.bank), 0, 3), jogTarget: of(c.jogTarget, JOG_TARGETS, 'DAW'), mode: of(c.mode, ['Side Car', 'Remote'], 'Side Car'), bay: of(c.bay, ['C', 'L'], 'C'),
    lamp: clamp(c.lamp, 0, 15), lampColor: clamp(c.lampColor, 0, 10), fan: of(c.fan, ['LOW', 'HIGH'], 'LOW'),
    pan: { ...c.pan, mode: of(c.pan.mode, ['REL', 'ABS'], ''), x: clamp(c.pan.x, -1, 1), y: clamp(c.pan.y, -1, 1), z: clamp(c.pan.z, 0, 1) },
  }
}

export const isRemote = (s: Dm7State): boolean => s.ctl.mode === 'Remote'
/** In Remote the DM7's brightness does not reach the unit (RM p.158). */
export const ctlLights = (s: Dm7State): Lights => (isRemote(s) ? s.ctl.lights : s.setup.lights)
/** The unit's bay: 0 L, 1 C. */
export const ctlBay = (s: Dm7State): 0 | 1 => (s.ctl.bay === 'L' ? 0 : 1)
/** The scene its SCENE MEMORY section works on. */
export const ctlScene = (s: Dm7State): number => (isRemote(s) ? s.ctl.scene : s.ui.scene)

/** A place of the unit that takes a function. */
export type Slot = ['keys', number, number] | ['ext' | 'f' | 'knobs', number]
export function assignAt(c: Ctl | Draft<Ctl>, at: Slot): CtlAssign {
  return at[0] === 'keys' ? c.keys[at[1]][at[2]] : c[at[0]][at[1]]
}

/** GENERAL › Brightness Bank A / B (RM p.95): the panel's lights as set in each. */
export function brightnessBank(d: Draft<Dm7State>, to: string): void {
  if (d.setup.bank === to) return
  const now = { ...d.setup.lights, screen: d.setup.brightness }
  Object.assign(d.setup, { bank: to, lights: { ...d.setup.lightsB }, brightness: d.setup.lightsB.screen, lightsB: now })
}

/** The LCD's name of a fader target: 'MT 1', 'CH 12', 'ST A'. */
export function targetId(t: string): string {
  const [kind, n] = t.split(' ')
  return { ch: `CH ${n}`, mix: `MX ${n}`, mtx: `MT ${n}`, dca: `DCA ${n}`, st: 'ST A', mono: 'ST B', mon: 'MON' }[kind] ?? ''
}
