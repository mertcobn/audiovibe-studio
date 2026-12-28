// CUE (RM p.230-234). `ui.cueSet` holds everything cued, 'ch n' or an output or DCA strip ('mix n', 'st', 'mono', 'mon', 'dca n') or the
// recorder ('rec in', 'rec out'); `ui.cue` (a channel) and `ui.cueOut` hold the last one. Last CUE keeps one at a time, Mix CUE all of the
// same kind: input channels, DCAs and outputs are not heard together (Active CUE shows which). Pressing a lit key again clears it.

import { original, type Draft } from 'immer'
import { CHANNELS, OFF_DB, type Dm7State } from './state'

export type CueKind = 'Input' | 'DCA' | 'Output' | 'Recorder'
const kindOf = (id: string): CueKind => (id.startsWith('ch ') ? 'Input' : id.startsWith('dca ') ? 'DCA' : id.startsWith('rec ') ? 'Recorder' : 'Output')

/** Everything cued. A project saved before Mix CUE has only the last one. */
export function cuedIds(s: Dm7State): string[] {
  const last = s.ui.cue >= 0 ? `ch ${s.ui.cue + 1}` : s.ui.cueOut
  if (!last) return []
  return s.ui.cueSet.includes(last) ? s.ui.cueSet : [last]
}
export const cueKind = (s: Dm7State): CueKind | '' => { const ids = cuedIds(s); return ids.length ? kindOf(ids[0]) : '' }

function put(d: Draft<Dm7State>, ids: string[]): void {
  const last = ids.at(-1) ?? ''
  d.ui.cueSet = ids
  d.ui.cue = last.startsWith('ch ') ? Number(last.slice(3)) - 1 : -1
  d.ui.cueOut = last.startsWith('ch ') ? '' : last
}
function toggle(d: Draft<Dm7State>, id: string): void {
  const now = [...cuedIds(d as Dm7State)]
  if (now.includes(id)) return put(d, now.filter((x) => x !== id))
  // the recorder's two CUEs exclude each other (RM p.201)
  const keep = d.monitor.cueMode === 'mix' && kindOf(id) !== 'Recorder' ? now.filter((x) => kindOf(x) === kindOf(id)) : []
  put(d, [...keep, id])
  // PREFERENCE › [CUE] > [SEL] Link (RM p.101)
  if (id.startsWith('ch ')) { if (d.pref.cueSel) Object.assign(d.ui, { selected: d.ui.cue, selOut: '' }) } else if (d.pref.cueSelOut && /^(mix|st|mono)/.test(id)) d.ui.selOut = id
}
export const toggleCueChannel = (d: Draft<Dm7State>, ch: number): void => toggle(d, `ch ${ch + 1}`)
export const toggleCueOut = (d: Draft<Dm7State>, id: string): void => toggle(d, id)
export const clearCue = (d: Draft<Dm7State>): void => put(d, [])
/** Mix CUE or Last CUE; switching between them clears every cue (RM Using the Cue Function, step 9 NOTE). */
export function setCueMode(d: Draft<Dm7State>, mode: 'mix' | 'last'): void {
  const changed = d.monitor.cueMode !== mode
  d.monitor.cueMode = mode
  d.monitor.cues[0].mode = mode
  if (changed) put(d, [])
}
export const setCued = (d: Draft<Dm7State>, id: string, on: boolean): void => { if (cuedIds(d as Dm7State).includes(id) !== on) toggle(d, id) }

export const cuedOut = (s: Dm7State, id: string): boolean => cuedIds(s).includes(id)
export const cuedCh = (s: Dm7State, ch: number): boolean => cuedOut(s, `ch ${ch + 1}`)

/** Channels the SOLO silences: all but the cued ones (a cued DCA's members) and the SOLO Safe ones. Null: no solo. */
export function soloed(s: Dm7State): boolean[] | null {
  if (!s.monitor.solo) return null
  const kind = cueKind(s)
  if (kind !== 'Input' && kind !== 'DCA') return null
  const ids = cuedIds(s)
  const dcas = ids.filter((x) => x.startsWith('dca ')).map((x) => Number(x.slice(4)) - 1)
  return Array.from({ length: CHANNELS }, (_, i) => s.monitor.soloSafe[i] || ids.includes(`ch ${i + 1}`) || dcas.some((k) => s.channels[i].dca[k]))
}

/** Fader CUE Release (RM p.234): a channel fader raised past the threshold clears its CUE. Runs after each edit. */
export function faderReleasesCue(prev: Dm7State, d: Draft<Dm7State>): void {
  if (!d.monitor.cueRelease) return
  const th = d.monitor.cueThreshold
  const now = (original(d) ?? d) as Dm7State
  if (now.channels !== prev.channels) now.channels.forEach((c, i) => {
    const was = prev.channels[i].fader
    if (was <= th && c.fader > th && c.fader > OFF_DB) setCued(d, `ch ${i + 1}`, false)
  })
}
