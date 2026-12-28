// What an ASSIGN knob or button can control (UM 7.12): a target id per control. No imports, so the
// state and the ASSIGN logic (assign.ts) can both read it.
//
// Knobs: 'fx1p'…'fx8p' (the effect's main parameter), 'ch1lvl'…'ch32lvl', 'aux1lvl'…'aux8lvl',
// 'bus1lvl'…'bus16lvl', 'mtx1lvl'…'mtx6lvl', 'dca1lvl'…'dca8lvl', 'mainlvl', 'monlvl', 'phoneslvl',
// 'talklvl', 'osclvl'. Buttons: the same channels with 'mute', 'fx1mute'…'fx4mute' (FX return pairs),
// 'mg1'…'mg6', 'mainmute', 'talkA', 'talkB', 'osc', 'dim', 'usbplay', 'usbrec', 'jump:<page>:<tab>' (Jump to
// Page, QSG p15: opens that screen and tab). 'none' does nothing.

const range = (p: string, n: number, s: string) => Array.from({ length: n }, (_, i) => `${p}${i + 1}${s}`)

/** The display's screens and their tabs (PAGE ◀ ▶), as the X32 names them (UM 7). */
export const SCREEN_TABS = {
  home: ['home', 'config', 'gate', 'dyn', 'eq', 'sends', 'main'],
  meters: ['channel', 'mix bus', 'aux/fx', 'in/out', 'rta'],
  routing: ['home', 'out 1-16', 'aux out', 'p16 out', 'card out', 'aes50-a', 'aes50-b', 'xlr out', 'user'],
  setup: ['global', 'config', 'remote', 'network', 'scribble strip', 'preamps', 'card'],
  library: ['channel', 'effects', 'routing'],
  effects: ['home', 'fx1', 'fx2', 'fx3', 'fx4', 'fx5', 'fx6', 'fx7', 'fx8'],
  mutegrp: ['home'],
  utility: ['utility'],
  scenes: ['home', 'scenes', 'bits', 'param safe', 'chan safe', 'midi'],
  monitor: ['monitor', 'talk a', 'talk b', 'oscillator'],
  usb: ['home', 'config'],
  assign: ['home', 'set a', 'set b', 'set c'],
} as const

/** Jump to Page targets: one per screen tab. */
const JUMPS = Object.entries(SCREEN_TABS).flatMap(([p, tabs]) => tabs.map((_, i) => `jump:${p}:${i}`))
/** A Jump to Page target's screen and tab, or null. */
export function jumpOf(t: string): { page: keyof typeof SCREEN_TABS; tab: number } | null {
  const m = /^jump:([a-z]+):(\d+)$/.exec(t)
  const tabs = m ? (SCREEN_TABS as Record<string, readonly string[]>)[m[1]] : undefined
  return m && tabs && Number(m[2]) < tabs.length ? { page: m[1] as keyof typeof SCREEN_TABS, tab: Number(m[2]) } : null
}

export const KNOB_TARGETS: readonly string[] = [
  'none',
  ...range('fx', 8, 'p'),
  ...range('ch', 32, 'lvl'), ...range('aux', 8, 'lvl'), ...range('bus', 16, 'lvl'), ...range('mtx', 6, 'lvl'), ...range('dca', 8, 'lvl'),
  'mainlvl', 'monlvl', 'phoneslvl', 'talklvl', 'osclvl',
]

export const BUTTON_TARGETS: readonly string[] = [
  'none',
  ...range('ch', 32, 'mute'), ...range('aux', 8, 'mute'), ...range('fx', 4, 'mute'), ...range('bus', 16, 'mute'), ...range('mtx', 6, 'mute'), ...range('dca', 8, 'mute'),
  ...range('mg', 6, ''),
  'mainmute', 'talkA', 'talkB', 'osc', 'dim', 'usbplay', 'usbrec',
  ...JUMPS,
]

/** MIDI commands (UM p72): a knob's 'mcc:ch:n', 'mnote:ch:n' or 'mpc:ch'; a button's with ':push' or ':toggle'. */
const MIDI_KNOB = /^m(?:(?:cc|note):(\d+):(\d+)|pc:(\d+))$/
const MIDI_BUTTON = /^m(?:(?:cc|note):(\d+):(\d+):(?:push|toggle)|pc:(\d+):(\d+):push)$/
export function isMidiTarget(t: string, isKnob: boolean): boolean {
  const m = (isKnob ? MIDI_KNOB : MIDI_BUTTON).exec(t)
  if (!m) return false
  const ch = Number(m[1] ?? m[3])
  return ch >= 1 && ch <= 16 && Number(m[2] ?? m[4] ?? 0) <= 127
}
/** A saved target, or 'none' for one this console does not know. */
export const knownTarget = (t: string, isKnob: boolean): string => ((isKnob ? KNOB_TARGETS : BUTTON_TARGETS).includes(t) || isMidiTarget(t, isKnob) ? t : 'none')

/**
 * The sets the console opened with before ASSIGN could be edited (TODO(verify) the X32's factory sets):
 * A: FX 1-4 main parameter, FX RTN 1-4 mute, DCA 1-4 mute. B: bus 1-4 level, bus 1-8 mute.
 * C: matrix 1-4 level, mute groups 1-6, main mute, talk A.
 */
export function factoryAssign(): { knobs: string[]; buttons: string[] } {
  return {
    knobs: [...range('fx', 4, 'p'), ...range('bus', 4, 'lvl'), ...range('mtx', 4, 'lvl')],
    buttons: [...range('fx', 4, 'mute'), ...range('dca', 4, 'mute'), ...range('bus', 8, 'mute'), ...range('mg', 6, ''), 'mainmute', 'talkA'],
  }
}
