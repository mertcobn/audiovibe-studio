// Startup state: Scene 000 plus a line check, as if the band's engineer had named the
// inputs (name and icon), set a low starting gain on the Rio3224-D and pushed CH1-26 and STEREO to 0 dB
// (Mert's decisions, docs/handoff.md).
// Scene 000 itself stays the factory "Initial Data"; this is applied on top of it, so the
// scene shows as edited ("E", OM p20).

import type { ConsoleState } from './console'
import { HA_DEFAULT_GAIN, type HeadAmp } from './headamp'
import { CHANNEL_NAME_MAX } from './icons'
import { UNITY_STEP } from './fader'
import { STEREO_IDS } from './ids'

/** Source device (Rio3224-D ID 1, dante.ts) and the channels the source tracks reach. */
export const LINE_CHECK_DEVICE = 1

/**
 * CH n ← DANTE n ← Rio input n (factory patch). Gain: 12 dB below each track's refGain in
 * public/audio/channels.json, so the signal is audible but low. TODO(verify) by ear.
 */
/**
 * Icon: the PATCH/NAME icon (RM p28) the engineer would pick for the source. There is no cymbal
 * or overhead icon, so ride/crash take Hi-Hat and the overheads DrumKit; vocals keep the factory
 * Dynamic microphone (Mert's request, 8th session).
 */
export const LINE_CHECK: { name: string; gain: number; icon: string }[] = [
  { name: 'Kick In', gain: 13, icon: 'Kick' },
  { name: 'Kick Out', gain: 18, icon: 'Kick' },
  { name: 'SnareUp1', gain: 18, icon: 'Snare' },
  { name: 'SnareUp2', gain: 18, icon: 'Snare' },
  { name: 'SnareDn', gain: 18, icon: 'Snare' },
  { name: 'Hi-Hat', gain: 23, icon: 'Hi-Hat' },
  { name: 'Ride', gain: 23, icon: 'Hi-Hat' },
  { name: 'OH L', gain: 18, icon: 'DrumKit' },
  { name: 'OH R', gain: 18, icon: 'DrumKit' },
  { name: 'Crash 1', gain: 23, icon: 'Hi-Hat' },
  { name: 'Crash 2', gain: 23, icon: 'Hi-Hat' },
  { name: 'Tom 1', gain: 18, icon: 'Tom' },
  { name: 'Tom 2', gain: 18, icon: 'Tom' },
  { name: 'Tom 3', gain: 18, icon: 'Tom' },
  { name: 'Bass DI', gain: 3, icon: 'E.Bass' },
  { name: 'BassCab', gain: 18, icon: 'BassAmp' },
  { name: 'AcGtr DI', gain: 3, icon: 'A.Guitar' },
  { name: 'AcGtr Hi', gain: 28, icon: 'A.Guitar' },
  { name: 'AcGtr Lo', gain: 28, icon: 'A.Guitar' },
  { name: 'EGtr 1', gain: 23, icon: 'E.Guitar' },
  { name: 'EGtr 2', gain: 23, icon: 'E.Guitar' },
  { name: 'EGtr 3', gain: 23, icon: 'E.Guitar' },
  { name: 'EGtr 4', gain: 23, icon: 'E.Guitar' },
  { name: 'EGtr 5', gain: 23, icon: 'E.Guitar' },
  { name: 'Lead Vox', gain: 28, icon: 'Dynamic' },
  { name: 'Vox Harm', gain: 28, icon: 'Dynamic' },
]

export function applyLineCheck(c: ConsoleState): void {
  LINE_CHECK.forEach((l, i) => {
    c.channels[`CH${i + 1}`].name = l.name.slice(0, CHANNEL_NAME_MAX)
    c.channels[`CH${i + 1}`].icon = l.icon
    c.channels[`CH${i + 1}`].fader = UNITY_STEP // site opens with sound (faders work, Mert)
    c.dante.ha[LINE_CHECK_DEVICE][i].gain = l.gain
  })
  // STEREO master at 0 dB too, so the site opens with sound on the STEREO output (Mert, build step 2)
  for (const id of STEREO_IDS) c.channels[id].fader = UNITY_STEP
}

/**
 * audiovibe studio: a Rio that joins the console's network (a second Rio, the B side of a splitter)
 * gets the same starting gains on inputs 1-26, so the tracks plugged into it light its LEDs as on
 * the first Rio. Applied only while its head amps are untouched factory settings (RM p31), so a gain
 * the user set is kept.
 */
export function isFactoryHa(ha: HeadAmp[]): boolean {
  return ha.every((h) => h.gain === HA_DEFAULT_GAIN && !h.phantom && !h.hpf)
}

export function lineCheckHa(ha: HeadAmp[]): void {
  LINE_CHECK.forEach((l, i) => {
    if (ha[i]) ha[i].gain = l.gain
  })
}
