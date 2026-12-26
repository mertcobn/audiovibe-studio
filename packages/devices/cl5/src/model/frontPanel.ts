// The console's analog knob: MONITOR LEVEL in the SCENE MEMORY/MONITOR section (OM p14).
// It is a hardware knob, not console memory: scene recall does not touch it; the save file keeps it
// (Mert, 5 Oct 2026).
// PHONES LEVEL and TALKBACK LEVEL on the front edge (OM p16) are not on the site (Mert, 26 Dec 2026: the player
// has a volume): the phones play as with PHONES LEVEL fully up, the TALKBACK jack at 0 dB. Older files that
// carry their positions open the same way, so no project stays quiet with no knob to turn up.

export interface FrontPanelState {
  /** MONITOR LEVEL knob, 0-10. */
  monitorLevel: number
}

/** Highest MONITOR LEVEL knob position. */
export const MONITOR_LEVEL_MAX = 10

/** MONITOR LEVEL fully up (the level the site played before the knob existed). Site default. */
export function createFrontPanel(): FrontPanelState {
  return { monitorLevel: MONITOR_LEVEL_MAX }
}

/**
 * MONITOR LEVEL knob gain: an audio taper, 40·log10(position / 10) dB (−∞ at 0, 0 dB fully up). It sits in
 * series with MONITOR FADER on MONITOR OUT L/R/C, and on PHONES with PHONES LEVEL LINK (RM p103).
 * TODO(verify) the law
 */
export function monitorLevelGain(pos: number): number {
  if (pos <= 0) return 0
  return Math.pow(10, (40 * Math.log10(Math.min(pos, MONITOR_LEVEL_MAX) / MONITOR_LEVEL_MAX)) / 20)
}
