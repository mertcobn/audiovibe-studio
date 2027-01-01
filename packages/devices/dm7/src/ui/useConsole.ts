// One edit of the console, wherever it comes from (the DM7's panel and screens, the DM7 Control): links and pairs follow, the user's
// rights hold, and what the edit starts (fades, recorder) is run.

import { useRef, useState } from 'react'
import { produce, type Draft } from 'immer'
import { syncChPairs, syncLinks, syncTempLink } from '../model/chjob'
import { faderReleasesCue } from '../model/cue'
import { keepHa } from '../model/danteNet'
import { syncPairs } from '../model/pairs'
import { settle } from '../model/pref'
import { takeApplied } from '../model/scenes'
import { createDm7State, type Dm7State } from '../model/state'
import { enforce } from '../model/users'
import { afterEdit } from './recall'

export function useConsole(given?: Dm7State, onStateChange?: (s: Dm7State) => void) {
  const [own, setOwn] = useState(createDm7State)
  const state = given ?? own
  // the latest state, also for edits that come later (scene fades) or twice before a render
  const latest = useRef(state)
  latest.current = state
  const commit = (next: Dm7State) => {
    latest.current = next
    if (!given) setOwn(next)
    onStateChange?.(next)
    afterEdit(next, (fn) => set(produce(latest.current, fn), true))
  }
  /** `free`: the console's own doing (a scene's fade), which no user level stops. */
  const set = (edited: Dm7State, free = false) => {
    const linked = syncPairs(latest.current, syncChPairs(latest.current, syncTempLink(latest.current, syncLinks(latest.current, edited))))
    const next = produce(linked, (d) => {
      settle(latest.current, d)
      faderReleasesCue(latest.current, d)
    })
    const recalled = takeApplied()
    commit(free ? next : keepHa(latest.current, enforce(latest.current, next, recalled)))
  }
  const edit = (fn: (d: Draft<Dm7State>) => void) => set(produce(latest.current, fn))
  return { state, edit }
}
