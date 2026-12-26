// Where things stand on the DM7's top panel, in the pixels of Yamaha's front photo at half scale (project
// files ekipman/yamaha-dm7/foto-on.jpg, x 333…3669, y 951…3051 → 1668 × 1050). The console is seen from the
// operator's chair: the deck widens toward the operator, so every line that runs front to back leans away
// from the middle; the wall with the screens stands almost upright.

/** The photo's middle: a line here stands upright. */
export const CX = 834
/** Height the places on the deck are given at: just under the rail. */
const REF_Y = 512
/** How much the deck widens per pixel toward the operator (strips 40.73 px apart at y 512, 44.2 at y 888). */
const FLARE = 2.282e-4
/** How much the wall narrows per pixel downward, from the HOME keys. */
const WALL = 2.6e-5

export const r2 = (n: number) => Math.round(n * 100) / 100
/** Size of the deck at height y against y 512. */
export const grow = (y: number) => 1 + FLARE * (y - REF_Y)
/** Place at height y of the deck line that crosses y 512 at x. */
export const px = (x: number, y: number) => r2(CX + (x - CX) * grow(y))
/** The deck line through (x, y), given at y 512. */
export const u = (x: number, y: number) => CX + (x - CX) / grow(y)
/** Lean of that line: pixels aside per pixel down. */
export const leanAt = (x: number) => Math.round((x - CX) * FLARE * 1e4) / 1e4
/** Place at height y of the wall line that passes the HOME keys' middle at x. */
export const wx = (x: number, y: number) => r2(CX + (x - CX) * (1 - WALL * (y - 150)))

const run = (x0: number, n: number, pitch: number) => Array.from({ length: n + 1 }, (_, i) => r2(x0 + i * pitch))
/** Edges of the strips of the left bay, the centre bay and A-D (n + 1 lines each). */
export const EDGES = { l: run(155.55, 12, 40.73), c: run(759.9, 12, 40.74), r: run(1361.9, 4, 40.73) } as const
const middles = (e: readonly number[]) => e.slice(1).map((x, i) => r2((x + e[i]) / 2))
export const LEFT = middles(EDGES.l)
export const CENTRE = middles(EDGES.c)
export const RIGHT = middles(EDGES.r)
/** The fader slots stand a little left of the middle, to leave room for the scale's numbers. */
export const SLOT_DX = -2.5

/** Rows of a strip: the knob's foot, its light, the top of each key's well, the slot, the number, the deck's end. */
export const ROW = { knob: 540, light: 556.4, sel: 573.4, cue: 599.9, on: 625.6, slotTop: 689, slotBottom: 857.6, num: 879, end: 892 } as const

/** Marks of the fader scale: height and print. */
export const MARKS: readonly [number, string][] = [
  [698, '10'], [715.8, '5'], [733.5, '0'], [751.3, '5'], [768.5, '10'], [786, '20'], [803.5, '30'], [821, '40'], [829.6, '50'], [838.2, '60'], [846, '∞'],
]
export const MINOR = [707.5, 720.2, 724.6, 729, 738.3, 742.6, 747, 759.9, 777.3, 794.6, 812.2] as const

/** The keys beside the big screens: middle at the HOME key, and the top of each well. */
export const COL_L = 692.6
export const COL_R = 1300.5
export const COL_Y = { home: 141, in: 198.3, out: 232.6, dca: 266.6, custom: 300.6, sof: 353, encoder: 402 } as const

/** The two centre sections (USER DEFINED KEYS): x measured at the row it is used at. */
export interface SectionGeo {
  tt: number; shift: number; bankKey: number; bankText: number; title: number
  /** Light plate under TOUCH AND TURN: top left, top right, bottom right, bottom left. */
  plate: [number, number, number, number]
  /** Per display: left, right and split of the LCD at its top, y of the LCD's top and bottom. */
  disp: { x0: number; x1: number; split: number; y0: number; y1: number; keys: [number, number]; keyY: number }[]
}
export const SEC_L: SectionGeo = {
  tt: 689.2, shift: 688.6, bankKey: 687.2, bankText: 661.8, title: 687, plate: [659, 720.6, 720.4, 657.6],
  disp: [
    { x0: 648.2, x1: 724.5, split: 686.4, y0: 632, y1: 654, keys: [664.2, 704.6], keyY: 675.4 },
    { x0: 644.7, x1: 722.4, split: 683.5, y0: 720.5, y1: 743.6, keys: [660.8, 702], keyY: 765.7 },
    { x0: 641, x1: 720, split: 680.4, y0: 812.6, y1: 836.6, keys: [657.4, 699.4], keyY: 859.6 },
  ],
}
export const SEC_R: SectionGeo = {
  tt: 1297.6, shift: 1300.8, bankKey: 1303.8, bankText: 1278, title: 1302.4, plate: [1264, 1326, 1328.6, 1266.5],
  disp: [
    { x0: 1269, x1: 1345.4, split: 1307.4, y0: 632, y1: 654, keys: [1292.6, 1332.7], keyY: 675.4 },
    { x0: 1277.4, x1: 1355, split: 1316.6, y0: 720.5, y1: 743.6, keys: [1301.8, 1342.8], keyY: 765.7 },
    { x0: 1286.5, x1: 1365.4, split: 1326.3, y0: 812.6, y1: 836.6, keys: [1311.4, 1353.4], keyY: 859.6 },
  ],
}

/** Glass of the three screens: corners [top left, top right, bottom right, bottom left]. */
export const GLASS = {
  l: [142.6, 655.4, 656, 147, 133.4, 454.4],
  c: [749.6, 1262, 1259.6, 750.2, 133.4, 454.4],
  r: [1357.6, 1536.4, 1531.6, 1354.6, 158.6, 455],
} as const
/** Puts a screen drawn w × h upright onto its glass, leaning with the wall. */
export function onGlass(g: readonly [number, number, number, number, number, number], w: number, h: number): string {
  const [tl, tr, br, bl, y0, y1] = g
  const sx = ((tr - tl + (br - bl)) / 2 + 1) / w
  const sy = (y1 - y0 + 0.6) / h
  const skew = ((bl - tl + (br - tr)) / 2) / h
  const x0 = (tl + tr + bl + br) / 4 - (sx * w) / 2 - (skew * h) / 2
  return `matrix(${sx.toFixed(4)} 0 ${skew.toFixed(5)} ${sy.toFixed(4)} ${r2(x0)} ${r2(y0 - 0.3)})`
}
