// What goes on after an edit of the console: the fade of a recalled scene (RM p.79-81), its PLAYBACK LINK song (p.83-84) and a
// text typed for the recorder.

import type { Draft } from 'immer'
import { fadeStep, takeRecallJob, type FadeItem } from '../model/scenes'
import type { Dm7State } from '../model/state'
import { ask } from '../recorder'

type Edit = (fn: (d: Draft<Dm7State>) => void) => void
/** One recall at a time: the next one ends the fade of the one before. */
let timer: ReturnType<typeof setInterval> | undefined

export function runFade(items: readonly FadeItem[], edit: Edit): void {
  clearInterval(timer)
  if (!items.length) return
  const start = performance.now()
  timer = setInterval(() => edit((d) => { if (fadeStep(d, items, (performance.now() - start) / 1000)) clearInterval(timer) }), 50)
}

export function afterEdit(s: Dm7State, edit: Edit): void {
  const job = takeRecallJob()
  if (job) {
    runFade(job.fade, edit)
    if (job.song) ask(`link ${job.song.offset} ${job.song.file}`, s.recorder)
  }
  if (s.ui.kbdOut) {
    // several commands in one go are lines
    s.ui.kbdOut.split('\n').forEach((cmd) => ask(cmd, s.recorder))
    edit((d) => { d.ui.kbdOut = '' })
  }
}
