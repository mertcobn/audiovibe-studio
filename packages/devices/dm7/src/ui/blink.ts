import { useEffect, useState } from 'react'

/** A flashing lamp's phase: true / false every 400 ms while `active`, true otherwise. TODO(verify): the real rate. */
export function useBlink(active: boolean): boolean {
  const [on, setOn] = useState(true)
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setOn((v) => !v), 400)
    return () => {
      clearInterval(t)
      setOn(true)
    }
  }, [active])
  return on
}
