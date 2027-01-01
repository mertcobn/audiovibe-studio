// SCENE MEMORY section of the DM7 Control (RM p.43 f) and its scene functions. In Side Car it works on the DM7's selected scene and the
// DM7 asks before UPDATE, STORE and RECALL as PREFERENCE says; in Remote it has a selection of its own and nothing shows on the DM7 (p.158).

import type { Draft } from 'immer'
import { ctlScene, isRemote } from '../../model/ctl'
import { request, runNow } from '../../model/confirm'
import { endPreview, previewScene, sceneAt, SCENE_MAX } from '../../model/scenes'
import type { Dm7State } from '../../model/state'
import { kbdOpen } from '../screen/touch'

type D = Draft<Dm7State>
const plain = (d: D) => d as Dm7State

/** Remote: does `job` with the unit's own scene selected, and gives the DM7 its selection back. */
function away(d: D, job: () => void): void {
  const own = d.ui.scene
  d.ui.scene = d.ctl.scene
  job()
  d.ctl.scene = d.ui.scene
  d.ui.scene = own
}

export function selectScene(d: D, no: number): void {
  const to = Math.max(1, Math.min(SCENE_MAX, no))
  if (isRemote(plain(d))) d.ctl.scene = to
  else d.ui.scene = to
  if (d.ui.preview) { if (sceneAt(plain(d), to)) previewScene(d, to); else endPreview(d) }
}
export const stepCtlScene = (d: D, n: number): void => selectScene(d, ctlScene(plain(d)) + n)

export function recall(d: D): void {
  if (isRemote(plain(d))) away(d, () => { if (sceneAt(plain(d), d.ui.scene)) runNow(d, 'recall') })
  else request(d, 'recall')
}
/** The next stored scene after the selected one (`n` 1) or the one before it (-1), recalled at once. */
export function recallNext(d: D, n: 1 | -1): void {
  const at = ctlScene(plain(d))
  const list = d.scenes.map((e) => e.no).filter((no) => (n > 0 ? no > at : no < at))
  if (!list.length) return
  selectScene(d, n > 0 ? list[0] : list.at(-1)!)
  if (isRemote(plain(d))) away(d, () => runNow(d, 'recall'))
  else runNow(d, 'recall')
}
export function recallNo(d: D, no: number): void {
  if (!sceneAt(plain(d), no)) return
  selectScene(d, no)
  if (isRemote(plain(d))) away(d, () => runNow(d, 'recall'))
  else runNow(d, 'recall')
}
/** STORE: the DM7's SCENE Store window; in Remote it stores at once under the scene's title. */
export function store(d: D): void {
  if (!isRemote(plain(d))) return kbdOpen(d, 'scene')
  away(d, () => { d.ui.scene = Math.max(1, d.ui.scene); runNow(d, 'store', sceneAt(plain(d), d.ui.scene)?.title ?? 'No Title') })
}
export function update(d: D): void {
  if (isRemote(plain(d))) runNow(d, 'update')
  else request(d, 'update')
}
/** DEC / INC as DM7 CONTROL SETUP sets them: With Recall or Without Recall. */
export const pressStep = (d: D, n: 1 | -1): void => (d.ctl.decRecall ? recallNext(d, n) : stepCtlScene(d, n))
export function pressPreview(d: D): void {
  if (d.ui.preview) endPreview(d)
  else previewScene(d, ctlScene(plain(d)))
}
