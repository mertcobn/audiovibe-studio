// Where things stand on the X32's top panel, in the pixels of Behringer's top-front photo (2000 wide; project
// files "Behringer x32/"). The panel is seen from the operator's chair: it widens toward the operator, so
// every line that runs front to back leans away from the middle.

/** The photo's middle; a line here stands upright. */
export const CX = 1000
/** Height the places of the strips are given at: the middle of the SELECT keys. */
const REF_Y = 357
/** How much the panel widens per pixel toward the operator (measured on the strips: 51.27 px apart at SELECT, 52.63 at MUTE). */
const FLARE = 1.464e-4

export const r2 = (n: number) => Math.round(n * 100) / 100
/** Place at height y of the line that crosses the SELECT row at x. */
export const px = (x: number, y: number) => r2(CX + (x - CX) * (1 + FLARE * (y - REF_Y)))
/** Lean of a line there: pixels aside per pixel down. */
export const leanAt = (x: number) => r2((x - CX) * FLARE * 10000) / 10000

/** Middles of the strips at the SELECT keys. */
export const inX = (i: number) => 231 + i * 51.27
export const grpX = (j: number) => 1113 + j * 51.22
export const MAIN_X = 1540
/** The two layer columns. */
export const LAYER_X = 178
export const MID_X = 1061.6

/** Middles of the rows of a strip. */
export const ROW = { select: 356.7, meter: 387, solo: 457.7, lcd: 498, mute: 537.7 } as const
/** The LEDs of a strip's meter: COMP, CLIP … −60, GATE (PRE). */
export const METER_Y = [387, 396.2, 402, 407.6, 413, 418.6, 424.4, 434] as const

/** The scale of the 100 mm faders: +10 dB and −∞ (the middle of the cap stands on them). */
export const FADER_TOP = 602.8
export const FADER_BOTTOM = 799.3
export const FADER_CAP_W = 28.6
export const FADER_CAP_H = 57

/** A four-sided panel between two leaning lines, corners rounded; edges given at the SELECT row. */
export function panelPath(x0: number, x1: number, y0: number, y1: number, r = 10): string {
  const l = (y: number) => px(x0, y)
  const e = (y: number) => px(x1, y)
  return `M${r2(l(y0) + r)} ${y0}H${r2(e(y0) - r)}Q${e(y0)} ${y0} ${e(y0 + r)} ${y0 + r}L${e(y1 - r)} ${y1 - r}Q${e(y1)} ${y1} ${r2(e(y1) - r)} ${y1}H${r2(l(y1) + r)}Q${l(y1)} ${y1} ${l(y1 - r)} ${y1 - r}L${l(y0 + r)} ${y0 + r}Q${l(y0)} ${y0} ${r2(l(y0) + r)} ${y0}Z`
}
