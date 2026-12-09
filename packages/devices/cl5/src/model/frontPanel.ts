// The console's analog knobs: PHONES LEVEL (the headphone output) and TALKBACK LEVEL (the gain of the
// TALKBACK mic jack) on the front edge under the armrest (OM p16), and MONITOR LEVEL in the SCENE
// MEMORY/MONITOR section (OM p14).
// They are hardware knobs, not console memory: scene recall does not touch them; the save file
// keeps them (Mert, 5 Oct 2026).

export interface FrontPanelState {
  /** PHONES LEVEL knob, 0-10. */
  phonesLevel: number
  /** TALKBACK LEVEL knob, 0-10: the gain of the TALKBACK jack. */
  talkbackLevel: number
  /** MONITOR LEVEL knob, 0-10. */
  monitorLevel: number
}

/** Highest MONITOR LEVEL knob position. */
export const MONITOR_LEVEL_MAX = 10

/** Highest PHONES LEVEL knob position. */
export const PHONES_LEVEL_MAX = 10
/** Highest TALKBACK LEVEL knob position. */
export const TALKBACK_LEVEL_MAX = 10
/** TALKBACK LEVEL knob position at 0 dB, where the site opens. */
export const TALKBACK_LEVEL_UNITY = 6

/** PHONES LEVEL and MONITOR LEVEL fully up (the level the site played before the knobs existed); TALKBACK LEVEL at 0 dB. Site defaults. */
export function createFrontPanel(): FrontPanelState {
  return { phonesLevel: PHONES_LEVEL_MAX, talkbackLevel: TALKBACK_LEVEL_UNITY, monitorLevel: MONITOR_LEVEL_MAX }
}

/**
 * TALKBACK LEVEL knob gain on the computer's microphone (decision 45): 5 dB per step, 0 dB at 6,
 * +20 dB fully up, −∞ at 0. The real knob is a mic preamp; the manual gives no range. TODO(verify)
 */
export function talkbackLevelGain(pos: number): number {
  if (pos <= 0) return 0
  return Math.pow(10, (5 * (Math.min(pos, TALKBACK_LEVEL_MAX) - TALKBACK_LEVEL_UNITY)) / 20)
}

/**
 * PHONES LEVEL knob gain: an audio taper, 40·log10(position / 10) dB (−∞ at 0, 0 dB fully up).
 * The knob is analog and the manual gives no law. TODO(verify)
 */
export function phonesLevelGain(pos: number): number {
  if (pos <= 0) return 0
  return Math.pow(10, (40 * Math.log10(Math.min(pos, PHONES_LEVEL_MAX) / PHONES_LEVEL_MAX)) / 20)
}

/**
 * MONITOR LEVEL knob gain, the same audio taper as PHONES LEVEL. It sits in series with MONITOR
 * FADER on MONITOR OUT L/R/C, and on PHONES with PHONES LEVEL LINK (RM p103). TODO(verify) the law
 */
export function monitorLevelGain(pos: number): number {
  if (pos <= 0) return 0
  return Math.pow(10, (40 * Math.log10(Math.min(pos, MONITOR_LEVEL_MAX) / MONITOR_LEVEL_MAX)) / 20)
}
