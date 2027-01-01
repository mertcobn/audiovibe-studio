// Where a channel's sends, its Direct Out and its insert sit (RM p.117-118 BUS SETUP (Send Point), p.161 PATCH, p.258-259), and
// which of ON, fader and DCA a pre send follows. A send's settings are one number (`route`), 60 a channel: MIX 1-48, MATRIX 1-12.

/** Bits: 0-2 the pre point, 3 the post point, 4-6 Follow ON, Fader, DCA. */
export interface Route { pre: number; post: number; on: boolean; fader: boolean; dca: boolean }

export const PRE_POINTS = ['Pre Filter', 'Pre Dyna1', 'Pre Proc', 'Mid Proc', 'Pre Fader']
export const POST_POINTS = ['Post Fader', 'Post ON']
/** As in the manual's figure: Pre Fader, Post ON, Follow ON (TODO(verify) the factory setting is not written down). */
export const ROUTE_FACTORY = 4 | (1 << 3) | (1 << 4)

export const routeOf = (n: number): Route => ({ pre: Math.min(4, n & 7), post: (n >> 3) & 1, on: (n & 16) !== 0, fader: (n & 32) !== 0, dca: (n & 64) !== 0 })
export const packRoute = (r: Route): number => r.pre | (r.post << 3) | (r.on ? 16 : 0) | (r.fader ? 32 : 0) | (r.dca ? 64 : 0)
export function setRoute(c: { route: number[] }, k: number, part: Partial<Route>): void {
  c.route[k] = packRoute({ ...routeOf(c.route[k]), ...part })
}

/** A Direct Out's points, in the order of the signal (audio/protocol.ts TAP_*). */
export const DIRECT_POINTS = ['PRE FILTER', 'PRE DYN1', 'PRE PROC', 'MID PROC', 'PRE FADER', 'POST FADER', 'POST ON']
export const INSERT_POINTS = ['PRE FILTER', 'PRE DYN1', 'PRE FADER', 'POST ON']
/** TO STEREO of a MIX (RM p.264). The MIX channels here have no filter, EQ or dynamics, so the points before the fader are one. */
export const ST_POINTS = ['PRE FADER', 'POST FADER', 'POST ON']
export const POINT_TEXT: Record<string, string> = {
  'PRE FILTER': 'Pre Filter', 'PRE DYN1': 'Pre DYN1', 'PRE PROC': 'Pre Proc', 'MID PROC': 'Mid Proc', 'PRE FADER': 'Pre Fader', 'POST FADER': 'Post Fader', 'POST ON': 'Post ON',
}
/** The point after `p` in `list` (the button steps through them). */
export const nextPoint = (list: readonly string[], p: string): string => list[(list.indexOf(p) + 1) % list.length]
