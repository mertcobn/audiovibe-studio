// Read-only preset items of the libraries (RM p64, p299): input EQ 40, output EQ 3, dynamics 41,
// channel libraries 1. Input EQ and dynamics presets are the Data List at the end of the
// Reference Manual (EQ Library List RM p255-256, DYNAMICS Library List RM p256-257).
// Release times are given at fs = 44.1 kHz (RM p257 footnote).

import type { DynamicsState, DynType } from './dynamics'
import type { EqBandType } from './console'

/** One EQ band of a preset: type, gain (dB), frequency (Hz), Q (null for shelving and filters). */
export type PresetBand = [EqBandType, number, number, number | null]

/**
 * EQ Library List (RM p255-256). Bands in LOW, L-MID, H-MID, HIGH order. A HIGH band LPF reads
 * "ON" in its gain row (preset 02). The list gives only the bands: EQ ON, TYPE, ATT and the HPF
 * keep their initial values. TODO(verify)
 */
export const INPUT_EQ_PRESETS: { title: string; bands: [PresetBand, PresetBand, PresetBand, PresetBand] }[] = [
  { title: 'Bass Drum 1', bands: [['peak', 3.5, 100, 1.25], ['peak', -3.5, 265, 10.0], ['peak', 0, 1060, 0.9], ['hshelf', 4, 5300, null]] }, // 01
  { title: 'Bass Drum 2', bands: [['peak', 8, 80, 1.4], ['peak', -7, 400, 4.5], ['peak', 6, 2500, 2.2], ['lpf', 0, 12500, null]] }, // 02
  { title: 'Snare Drum 1', bands: [['peak', -0.5, 132, 1.25], ['peak', 0, 1000, 4.5], ['peak', 3, 3150, 0.11], ['hshelf', 4.5, 5000, null]] }, // 03
  { title: 'Snare Drum 2', bands: [['lshelf', 1.5, 180, null], ['peak', -8.5, 335, 10.0], ['peak', 2.5, 2360, 0.7], ['peak', 4, 4000, 0.1]] }, // 04
  { title: 'Tom-tom 1', bands: [['peak', 2, 212, 1.4], ['peak', -7.5, 670, 10.0], ['peak', 2, 4500, 1.25], ['peak', 1, 6300, 0.28]] }, // 05
  { title: 'Cymbal', bands: [['lshelf', -2, 106, null], ['peak', 0, 425, 8.0], ['peak', 0, 1060, 0.9], ['hshelf', 3, 13200, null]] }, // 06
  { title: 'High Hat', bands: [['lshelf', -4, 95, null], ['peak', -2.5, 425, 0.5], ['peak', 1, 2800, 1.0], ['hshelf', 0.5, 7500, null]] }, // 07
  { title: 'Percussion', bands: [['lshelf', -4.5, 100, null], ['peak', 0, 400, 4.5], ['peak', 2, 2800, 0.56], ['hshelf', 0, 17000, null]] }, // 08
  { title: 'E. Bass 1', bands: [['lshelf', -7.5, 35.5, null], ['peak', 4.5, 112, 5.0], ['peak', 2.5, 2000, 4.5], ['hshelf', 0, 4000, null]] }, // 09
  { title: 'E. Bass 2', bands: [['peak', 3, 112, 0.1], ['peak', 0, 112, 5.0], ['peak', 2.5, 2240, 6.3], ['hshelf', 0.5, 4000, null]] }, // 10
  { title: 'Syn. Bass 1', bands: [['peak', 3.5, 85, 0.1], ['peak', 8.5, 950, 8.0], ['peak', 0, 4000, 4.5], ['hshelf', 0, 12500, null]] }, // 11
  { title: 'Syn. Bass 2', bands: [['peak', 2.5, 125, 1.6], ['peak', 0, 180, 8.0], ['peak', 1.5, 1120, 2.2], ['hshelf', 0, 12500, null]] }, // 12
  { title: 'Piano 1', bands: [['lshelf', -6, 95, null], ['peak', 0, 950, 8.0], ['peak', 2, 3150, 0.9], ['hshelf', 4, 7500, null]] }, // 13
  { title: 'Piano 2', bands: [['peak', 3.5, 224, 5.6], ['peak', -8.5, 600, 10.0], ['peak', 1.5, 3150, 0.7], ['hshelf', 3, 5300, null]] }, // 14
  { title: 'E. G. Clean', bands: [['peak', 2, 265, 0.18], ['peak', -5.5, 400, 10.0], ['peak', 0.5, 1320, 6.3], ['hshelf', 2.5, 4500, null]] }, // 15
  { title: 'E. G. Crunch 1', bands: [['peak', 4.5, 140, 8.0], ['peak', 0, 1000, 4.5], ['peak', 4, 1900, 0.63], ['peak', 2, 5600, 9.0]] }, // 16
  { title: 'E. G. Crunch 2', bands: [['peak', 2.5, 125, 8.0], ['peak', 1.5, 450, 0.4], ['peak', 2.5, 3350, 0.16], ['hshelf', 0, 19000, null]] }, // 17
  { title: 'E. G. Dist. 1', bands: [['lshelf', 5, 355, null], ['peak', 0, 950, 9.0], ['peak', 3.5, 3350, 10.0], ['hshelf', 0, 12500, null]] }, // 18
  { title: 'E. G. Dist. 2', bands: [['lshelf', 6, 315, null], ['peak', -8.5, 1060, 10.0], ['peak', 4.5, 4250, 4.0], ['hshelf', 4, 12500, null]] }, // 19
  { title: 'A. G. Stroke 1', bands: [['peak', -2, 106, 0.9], ['peak', 0, 1000, 4.5], ['peak', 1, 1900, 3.5], ['hshelf', 4, 5300, null]] }, // 20
  { title: 'A. G. Stroke 2', bands: [['lshelf', -3.5, 300, null], ['peak', -2, 750, 9.0], ['peak', 0, 2000, 4.5], ['hshelf', 2, 3550, null]] }, // 21
  { title: 'A. G. Arpeg. 1', bands: [['lshelf', -0.5, 224, null], ['peak', 0, 1000, 4.5], ['peak', 0, 4000, 4.5], ['peak', 2, 6700, 0.125]] }, // 22
  { title: 'A. G. Arpeg. 2', bands: [['lshelf', 0, 180, null], ['peak', -5.5, 355, 7.0], ['peak', 0, 4000, 4.5], ['hshelf', 4, 4250, null]] }, // 23
  { title: 'Brass Sec.', bands: [['peak', -2, 90, 2.8], ['peak', -1, 850, 2.0], ['peak', 1.5, 2120, 0.7], ['peak', 3, 4500, 7.0]] }, // 24
  { title: 'Male Vocal 1', bands: [['peak', -0.5, 190, 0.11], ['peak', 0, 1000, 4.5], ['peak', 2, 2000, 0.56], ['peak', 3.5, 6700, 0.11]] }, // 25
  { title: 'Male Vocal 2', bands: [['peak', 2, 170, 0.11], ['peak', -5, 236, 10.0], ['peak', -2.5, 2650, 5.6], ['hshelf', 4, 6700, null]] }, // 26
  { title: 'Female Vo. 1', bands: [['peak', -1, 118, 0.18], ['peak', 1, 400, 0.45], ['peak', 1.5, 2650, 0.56], ['peak', 2, 6000, 0.14]] }, // 27
  { title: 'Female Vo. 2', bands: [['lshelf', -7, 112, null], ['peak', 1.5, 335, 0.16], ['peak', 1.5, 2000, 0.2], ['hshelf', 2.5, 6700, null]] }, // 28
  { title: 'Chorus & Harmo', bands: [['peak', -2, 90, 2.8], ['peak', -1, 850, 2.0], ['peak', 1.5, 2120, 0.7], ['peak', 3, 4500, 7.0]] }, // 29
  { title: 'Total EQ 1', bands: [['peak', -0.5, 95, 7.0], ['peak', 0, 950, 2.2], ['peak', 3, 2120, 5.6], ['hshelf', 6.5, 16000, null]] }, // 30
  { title: 'Total EQ 2', bands: [['peak', 4, 95, 7.0], ['peak', 1.5, 750, 2.8], ['peak', 2, 1800, 5.6], ['hshelf', 6, 18000, null]] }, // 31
  { title: 'Total EQ 3', bands: [['lshelf', 1.5, 67, null], ['peak', 0.5, 850, 0.28], ['peak', 2, 1900, 0.7], ['hshelf', 4, 15000, null]] }, // 32
  { title: 'Bass Drum 3', bands: [['peak', 3.5, 118, 2.0], ['peak', -10, 315, 10.0], ['peak', 3.5, 4250, 0.4], ['peak', 0, 20000, 0.4]] }, // 33
  { title: 'Snare Drum 3', bands: [['lshelf', 0, 224, null], ['peak', 2, 560, 4.5], ['peak', 3.5, 4250, 2.8], ['peak', 0, 4000, 0.1]] }, // 34
  { title: 'Tom-tom 2', bands: [['lshelf', -9, 90, null], ['peak', 1.5, 212, 4.5], ['peak', 2, 5300, 1.25], ['hshelf', 0, 17000, null]] }, // 35
  { title: 'Piano 3', bands: [['peak', 4.5, 100, 8.0], ['peak', -13, 475, 10.0], ['peak', 4.5, 2360, 9.0], ['hshelf', 2.5, 10000, null]] }, // 36
  { title: 'Piano Low', bands: [['peak', -5.5, 190, 10.0], ['peak', 1.5, 400, 6.3], ['peak', 6, 6700, 2.2], ['hshelf', 0, 12500, null]] }, // 37
  { title: 'Piano High', bands: [['peak', -5.5, 190, 10.0], ['peak', 1.5, 400, 6.3], ['peak', 5, 6700, 2.2], ['peak', 3, 5600, 0.1]] }, // 38
  { title: 'Fine-EQ Cass', bands: [['lshelf', -1.5, 75, null], ['peak', 0, 1000, 4.5], ['peak', 1, 4000, 1.8], ['hshelf', 3, 12500, null]] }, // 39
  { title: 'Narrator', bands: [['peak', -4, 106, 4.0], ['peak', -1, 710, 7.0], ['peak', 2, 2500, 0.63], ['hshelf', 0, 10000, null]] }, // 40
]

/** Output EQ presets: the Data List does not show them. TODO(verify): names; they recall flat output EQ settings */
export const OUTPUT_EQ_PRESETS: string[] = ['Flat', 'Total EQ 1', 'Total EQ 2'] // 3 (RM p64, p299)

const HARD = 0 // "hard" knee
const comp = (threshold: number, ratio: number, attack: number, outGain: number, knee: number, release: number) => ({ threshold, ratio, attack, outGain, knee, release })
const cmpd = (threshold: number, ratio: number, attack: number, outGain: number, width: number, release: number) => ({ threshold, ratio, attack, outGain, width, release })

/** DYNAMICS Library List (RM p256-257). `ratio` is the ratio value (x:1), not the RATIOS index. */
export const DYNAMICS_PRESETS: [string, DynType, Partial<Omit<DynamicsState, 'ratio'>> & { ratio?: number }][] = [
  ['Gate', 'GATE', { threshold: -26, range: -56, attack: 0, hold: 2.56, decay: 331 }],
  ['Ducking', 'DUCKING', { threshold: -19, range: -22, attack: 93, hold: 1200, decay: 6320 }],
  ['A. Dr. BD', 'GATE', { threshold: -11, range: -53, attack: 0, hold: 1.93, decay: 400 }],
  ['A. Dr. SN', 'GATE', { threshold: -8, range: -23, attack: 1, hold: 0.63, decay: 238 }],
  ['De-Esser', 'DE-ESSER', { threshold: -8, freq: 2000, deType: 'HPF', q: 1.6 }],
  ['Comp', 'COMPRESSOR', comp(-8, 2.5, 30, 0, 2, 250)],
  ['Expand', 'EXPANDER', comp(-23, 1.7, 1, 3.5, 2, 70)],
  ['Compander (H)', 'COMPANDER-H', cmpd(-10, 3.5, 1, 0, 6, 250)],
  ['Compander (S)', 'COMPANDER-S', cmpd(-8, 4, 25, 0, 24, 180)],
  ['A. Dr. BD', 'COMPRESSOR', comp(-24, 3, 9, 5.5, 2, 58)],
  ['A. Dr. BD', 'COMPANDER-H', cmpd(-11, 3.5, 1, -1.5, 7, 192)],
  ['A. Dr. SN', 'COMPRESSOR', comp(-17, 2.5, 8, 3.5, 2, 12)],
  ['A. Dr. SN', 'EXPANDER', comp(-23, 2, 0, 0.5, 2, 151)],
  ['A. Dr. SN', 'COMPANDER-S', cmpd(-8, 1.7, 11, 0, 10, 128)],
  ['A. Dr. Tom', 'EXPANDER', comp(-20, 2, 2, 5, 2, 749)],
  ['A. Dr. OverTop', 'COMPANDER-S', cmpd(-24, 2, 38, -3.5, 54, 842)],
  ['E. B. Finger', 'COMPRESSOR', comp(-12, 2, 15, 4.5, 2, 470)],
  ['E. B. Slap', 'COMPRESSOR', comp(-12, 1.7, 6, 4, HARD, 133)],
  ['Syn. Bass', 'COMPRESSOR', comp(-10, 3.5, 9, 3, HARD, 250)],
  ['Piano1', 'COMPRESSOR', comp(-9, 2.5, 17, 1, HARD, 238)],
  ['Piano2', 'COMPRESSOR', comp(-18, 3.5, 7, 6, 2, 174)],
  ['E. Guitar', 'COMPRESSOR', comp(-8, 3.5, 7, 2.5, 4, 261)],
  ['A. Guitar', 'COMPRESSOR', comp(-10, 2.5, 5, 1.5, 2, 238)],
  ['Strings1', 'COMPRESSOR', comp(-11, 2, 33, 1.5, 2, 749)],
  ['Strings2', 'COMPRESSOR', comp(-12, 1.5, 93, 1.5, 4, 1350)],
  ['Strings3', 'COMPRESSOR', comp(-17, 1.5, 76, 2.5, 2, 186)],
  ['BrassSection', 'COMPRESSOR', comp(-18, 1.7, 18, 4, 1, 226)],
  ['Syn. Pad', 'COMPRESSOR', comp(-13, 2, 58, 2, 1, 238)],
  ['SamplingPerc', 'COMPANDER-S', cmpd(-18, 1.7, 8, -2.5, 18, 238)],
  ['Sampling BD', 'COMPRESSOR', comp(-14, 2, 2, 3.5, 4, 35)],
  ['Sampling SN', 'COMPRESSOR', comp(-18, 4, 8, 8, HARD, 354)],
  ['Hip Comp', 'COMPANDER-S', cmpd(-23, 20, 15, 0, 15, 163)],
  ['Solo Vocal1', 'COMPRESSOR', comp(-20, 2.5, 31, 2, 1, 342)],
  ['Solo Vocal2', 'COMPRESSOR', comp(-8, 2.5, 26, 1.5, 3, 331)],
  ['Chorus', 'COMPRESSOR', comp(-9, 1.7, 39, 2.5, 2, 226)],
  ['Click Erase', 'EXPANDER', comp(-33, 2, 1, 2, 2, 284)],
  ['Announcer', 'COMPANDER-H', cmpd(-14, 2.5, 1, -2.5, 18, 180)],
  ['Limiter1', 'COMPANDER-S', cmpd(-9, 3, 20, -3, 90, 3900)],
  ['Limiter2', 'COMPRESSOR', comp(0, Infinity, 0, 0, HARD, 319)],
  ['Total Comp1', 'COMPRESSOR', comp(-18, 3.5, 94, 2.5, HARD, 447)],
  ['Total Comp2', 'COMPRESSOR', comp(-16, 6, 11, 6, 1, 180)],
]

/** Channel libraries: one read-only preset (RM p299). */
export const CHANNEL_PRESET = 'Initial Data'
