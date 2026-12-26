import { useEffect, useState } from 'react'
import { tcNow, tcText } from '../model/events'
import type { Pm7State } from '../model/state'

/** The running time code. */
export function useTimeCode(s: Pm7State): string {
  const [, tick] = useState(0)
  const { play } = s.ui.ev
  useEffect(() => {
    if (!play) return
    const t = setInterval(() => tick((n) => n + 1), 100)
    return () => clearInterval(t)
  }, [play])
  return tcText(Math.max(0, tcNow(s, Date.now())), s.events.rate)
}
