// Where things stand on the CL5, seen from the operator's chair: the raised panel faces the operator as in
// Yamaha's front photo, the fader deck is seen from above as in Yamaha's overhead photo (project files
// cl5-aci/). Both photos were laid on this canvas and every place is measured there, in canvas pixels.

export const CANVAS_W = 2706
export const CANVAS_H = 1310
export const CX = CANVAS_W / 2

/** The raised panel meets the deck here; the deck ends at the arm rest. */
export const HINGE_Y = 541
export const DECK_END = 1335
/**
 * The deck is seen at a slant and the raised panel stands up to the operator, as on the DM7 (Mert, 26 Dec 2026;
 * the front photo is steeper still, 0.5). Everything on the deck is placed flat, as in the overhead photo, and
 * the whole deck is shortened by this about the hinge: `.deck` in Console.tsx, the deck's group in Body.tsx.
 */
export const SLANT = 0.72
/** A flat height on the canvas as it is seen: the deck shortened, the arm rest moved up with its end. */
export const seen = (y: number) =>
  Math.round((y <= HINGE_Y ? y : y <= DECK_END ? HINGE_Y + (y - HINGE_Y) * SLANT : y - (DECK_END - HINGE_Y) * (1 - SLANT)) * 100) / 100
/** The other way for what the deck's group draws above the hinge: the flat height seen at `y`. */
export const flat = (y: number) => Math.round((HINGE_Y + (y - HINGE_Y) / SLANT) * 100) / 100

/** One pixel of the overhead photo on the canvas. */
export const K = 1.437
const PHOTO_CX = 1001.5
/** The deck widens toward the operator. */
const FLARE = 0.05 / (DECK_END - HINGE_Y)

const r = (n: number) => Math.round(n * 100) / 100

/** Deck: a height of the overhead photo on the canvas. */
export const dy = (y: number) => r(HINGE_Y + (y - 540) * K)
/** Deck: a place of the overhead photo on the canvas. */
export const dx = (x: number, y: number) => r(CX + (x - PHOTO_CX) * K * (1 + FLARE * (dy(y) - HINGE_Y)))
/** "x y" of a deck place, for paths. */
export const d = (x: number, y: number) => `${dx(x, y)} ${dy(y)}`

/** Mean width of the deck's flare: what a flat strip is drawn at. */
export const STRIP_K = r(K * 1.025)
/**
 * A strip is drawn flat, its x from its middle and its y from the hinge, and set on the deck leaning as the
 * deck does there: this is that transform for the strip whose middle is `x` in the overhead photo.
 */
export function stripTransform(x: number): string {
  const lean = (x - PHOTO_CX) * K * FLARE
  return `matrix(1,0,${lean.toFixed(5)},1,${r(CX + (x - PHOTO_CX) * K)},${HINGE_Y})`
}
/** Inside a strip: photo heights and widths. */
export const sy = (y: number) => r((y - 540) * K)
export const sw = (w: number) => r(w * STRIP_K)

/** Middles of the strips in the overhead photo. */
const row = (first: number, n: number) => Array.from({ length: n }, (_, i) => first + i * 35.8)
export const BLOCK_A_X = [...row(186.3, 8), ...row(511.2, 8)]
export const CENTRALOGIC_X = row(891.6, 8)
export const BLOCK_C_X = row(1417.4, 8)
export const MASTER_X = [1782, 1817.4]

/** How far the cap of a deck knob stands beside its foot, for a strip of the overhead photo. */
export const knobLean = (x: number) => r((x - PHOTO_CX) * 0.0068)

/** Raised panel: lines lean away from the middle toward the operator. `x` is the place at y = 100. */
export const ux = (x: number, y: number) => r(CX + (x - CX) * (1 + 0.0000557 * (y - 100)))

/** The touch screen's glass on the canvas; the screen itself is drawn 840 × 628. */
export const SCREEN = { x: 1165.5, y: 102, w: 499, h: 366 }

/** The metal fader cap: 22 × 42 pixels of the overhead photo. Its scale is printed on the body (Body.tsx). */
export const FADER_CAP_W = 33
export const FADER_CAP_H = 60

/** Heights inside a strip (geo.ts), measured on the overhead photo. */
export const STRIP = {
  knob: sy(589.4), sel: sy(624.6), cue: sy(655.9), meter: sy(671.6), on: sy(741.3), display: sy(776), color: sy(805.6),
  /** The fader's box: +10 and −∞ stand on their marks at the middle of the cap. */
  fader: sy(873.5) - FADER_CAP_H / 2, faderH: sy(1039.9) - sy(873.5) + FADER_CAP_H, faderX: sw(-2.9),
}
export const SEL_KEY = { y: STRIP.sel, width: 44, height: 29, size: 13 }
export const CUE_KEY = { y: STRIP.cue, width: 34.6, height: 24, size: 8.6 }
export const ON_KEY = { y: STRIP.on, width: 42.6, height: 28, size: 13 }
