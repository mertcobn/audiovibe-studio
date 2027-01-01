import { useLayoutEffect, useState, type ComponentType } from 'react'
import { Loading } from './Loading'

/**
 * React.lazy gibi, ama ilk çizim bölünmez. lazy'nin yüklenince yaptığı çizim düşük önceliklidir: ses çalarken
 * saniyede 30 kez gelen sayaçlar onu her seferinde baştan başlatır, ağır bir konsol (PM7) yavaş bilgisayarda hiç
 * ekrana gelmez, siyah kalır. Burada yüklenen görünüm layout effect'ten ya da yüklemenin sonundan kurulur: bu
 * güncellemeler yarıda kesilmez.
 */
export function lazyView<P extends object>(load: () => Promise<{ default: ComponentType<P> }>): ComponentType<P> {
  let ready: ComponentType<P> | null = null
  return function LazyView(props: P) {
    const [view, setView] = useState<{ View?: ComponentType<P>; error?: unknown }>({})
    useLayoutEffect(() => {
      if (ready) return setView({ View: ready })
      let alive = true
      load().then((m) => {
        ready = m.default
        if (alive) setView({ View: m.default })
      }, (error: unknown) => { if (alive) setView({ error }) })
      return () => { alive = false }
    }, [])
    // the error boundary of the tab shows it
    if ('error' in view) throw view.error
    return view.View ? <view.View {...props} /> : <Loading />
  }
}
