// What an ASSIGN knob or button can control (UM 7.12): a target id per control. No imports, so the
// state and the ASSIGN logic (assign.ts) can both read it.
//
// Knobs: 'fx1p'…'fx8p' (the effect's main parameter), 'ch1lvl'…'ch32lvl', 'aux1lvl'…'aux8lvl',
// 'bus1lvl'…'bus16lvl', 'mtx1lvl'…'mtx6lvl', 'dca1lvl'…'dca8lvl', 'mainlvl', 'monlvl', 'phoneslvl',
// 'talklvl', 'osclvl'. Buttons: the same channels with 'mute', 'fx1mute'…'fx4mute' (FX return pairs),
// 'mg1'…'mg6', 'mainmute', 'talkA', 'talkB', 'osc', 'dim', 'usbplay', 'usbrec'. 'none' does nothing.

const range = (p: string, n: number, s: string) => Array.from({ length: n }, (_, i) => `${p}${i + 1}${s}`)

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
