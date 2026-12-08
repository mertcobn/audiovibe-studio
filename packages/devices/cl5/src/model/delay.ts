// Input delay (RM p40-42) and the DELAY SCALE shared by INPUT DELAY and OUTPUT PORT (RM p19, p41).

import { clamp } from './fader'

export const DELAY_MAX_MS = 1000 // RM p299: input DELAY and Out Port Delay 0-1000 ms

export const DELAY_UNITS = ['meter', 'feet', 'sample', 'ms', 'frame'] as const // RM p41
export type DelayUnit = (typeof DELAY_UNITS)[number]

export const FRAME_RATES = ['30', '29.97', '25', '30D', '29.97D', '24'] as const // RM p41, button order of the DELAY SCALE screenshot
export type FrameRate = (typeof FRAME_RATES)[number]

export interface DelayScale {
  unit: DelayUnit
  frameRate: FrameRate
}

// Shown under the buttons of the DELAY SCALE window (RM p41 screenshot)
export const SOUND_M_PER_S = 343.59
export const SOUND_FT_PER_S = 1127.26
export const SAMPLE_RATE = 48000

/** Factory DELAY SCALE: "meter" on the RM p41 SELECTED CHANNEL VIEW and 8ch screenshots. TODO(verify) frame rate */
export function createDelayScale(): DelayScale {
  return { unit: 'meter', frameRate: '30' }
}

/** Frames per second; drop-frame rates count frames at the same speed as their base rate. */
function fps(rate: FrameRate): number {
  return rate.startsWith('29.97') ? 29.97 : Number(rate.replace('D', ''))
}

/** Unit label next to a value; "fr" for frames (RM p41). */
export function delayUnitLabel(s: DelayScale): string {
  return s.unit === 'frame' ? 'fr' : s.unit
}

/**
 * A delay in the chosen scale, as shown below a delay knob (RM p41). Empty for ms: the ms value
 * is always shown above the knob. Decimals: TODO(verify).
 */
export function formatDelay(ms: number, s: DelayScale): string {
  const sec = ms / 1000
  switch (s.unit) {
    case 'meter':
      return (sec * SOUND_M_PER_S).toFixed(1)
    case 'feet':
      return (sec * SOUND_FT_PER_S).toFixed(1)
    case 'sample':
      return String(Math.round(sec * SAMPLE_RATE))
    case 'frame':
      return (sec * fps(s.frameRate)).toFixed(1)
    case 'ms':
      return ''
  }
}

/** One multifunction knob detent: 1 ms, or one sample (1/48 ms) when pressed for fine steps. TODO(verify) step sizes */
export function turnDelay(ms: number, detents: number, fine: boolean): number {
  const step = fine ? 1000 / SAMPLE_RATE : 1
  return clamp(Math.round((ms + detents * step) * 1e4) / 1e4, 0, DELAY_MAX_MS)
}
