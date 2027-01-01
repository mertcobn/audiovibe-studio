import { useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, expect, it, vi } from 'vitest'
import { lazyView } from './lazyView'

let n = 0
const subs = new Set<() => void>()
const Meter = () => <i>{useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => n)}</i>
const busy = (ms: number) => { const t = performance.now(); while (performance.now() - t < ms); }
const Part = () => { busy(4); return <b /> }
const Heavy = ({ label }: { label: string }) => <p>{label}{Array.from({ length: 40 }, (_, i) => <Part key={i} />)}</p>

afterEach(() => vi.unstubAllGlobals())

it('a heavy view comes to the screen while meters redraw the page all the time', async () => {
  // as in the browser: no act
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', false)
  const View = lazyView(async () => ({ default: Heavy }))
  const box = document.createElement('div')
  const root = createRoot(box)
  const timer = setInterval(() => { n++; for (const f of subs) f() }, 15)
  root.render(<><Meter /><View label="PM7" /></>)
  await vi.waitFor(() => expect(box.textContent).toContain('PM7'), { timeout: 2500 })
  // mounted again: loaded already
  root.render(<><Meter /><View key="2" label="PM7 2" /></>)
  await vi.waitFor(() => expect(box.textContent).toContain('PM7 2'), { timeout: 2500 })
  clearInterval(timer)
  root.unmount()
})
