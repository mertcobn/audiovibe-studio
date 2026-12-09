// The real time analyzers on screen: the RTA METER screen (RM p121-122) and the RTA overlays of the
// EQ (RM p59), GEQ (RM p130) and PEQ (RM p133) windows. They read audio/engine.ts setRta.

import { useEffect, useRef, useState } from 'react'
import { rtaLevels, setRta, type RtaSpec } from '../../audio/engine'
import { rtaBallistics, rtaHold } from '../../audio/rta'

export interface RtaShow {
  ballistics?: boolean
  speed?: 'FAST' | 'SLOW'
  /** HOLD: keep the peak of every band (RM p59, p122 7, p130 2). */
  hold?: boolean
}

/** The analyzer's 61 bands for a signal while the screen is shown; [] while nothing comes. */
export function useRta(spec: RtaSpec | null, show: RtaShow = {}): number[] {
  const key = spec ? JSON.stringify(spec) : ''
  const [out, setOut] = useState<{ key: string; levels: number[] }>({ key: '', levels: [] })
  const showRef = useRef(show)
  useEffect(() => {
    showRef.current = show
  })
  useEffect(() => {
    const target: RtaSpec | null = key ? JSON.parse(key) : null
    setRta(target)
    if (!target) return
    const st = { at: 0, shown: [] as number[], held: [] as number[], holding: false }
    const unsub = rtaLevels.subscribe((raw) => {
      if (!raw.levels.length) return
      const sh = showRef.current
      const dt = st.at ? (raw.at - st.at) / 1000 : 0
      st.at = raw.at
      st.shown = rtaBallistics(st.shown, raw.levels, dt, !!sh.ballistics, sh.speed ?? 'FAST')
      st.held = sh.hold ? (st.holding ? rtaHold(st.held, st.shown) : [...st.shown]) : []
      st.holding = !!sh.hold
      setOut({ key, levels: sh.hold ? st.held : st.shown })
    })
    return () => {
      unsub()
      setRta(null)
    }
  }, [key])
  // a new signal starts empty: the old one's bars are not shown under it
  return out.key === key ? out.levels : []
}
