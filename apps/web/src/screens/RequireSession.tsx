import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { localRepo } from '../data/repo'
import { moveLocalToAccount } from '../data/supabaseRepo'
import type { AuthAdapter } from '../state/auth'
import { PanelProvider } from '../state/PanelProvider'
import { browserPrefs, startPrefsSync, type Prefs } from '../state/prefs'
import { useSession } from '../state/session'
import { createPanelStore } from '../state/store'
import { Landing } from './public/Landing'

/** Giriş yapılmamışsa giriş sayfasına gönderir (dönülecek adresle). Girişliyse kullanıcının kendi kayıtlarını açar. */
export function RequireSession({ children }: { children: ReactNode }) {
  const { status, profile, adapter, signOut } = useSession()
  const location = useLocation()
  // Hesap silindikten sonra: tanıtım sayfasına varınca oturum kapanır.
  const signOutHere = (location.state as { signOut?: boolean } | null)?.signOut === true && location.pathname === '/'
  useEffect(() => {
    if (signOutHere && status !== 'signed-out') void signOut()
  }, [signOutHere, status, signOut])
  if (status === 'loading') return null
  if (status === 'signed-out') {
    const here = location.pathname + location.search
    // Girişsiz ziyaretçi ana adreste tanıtım sayfasını görür (spec §4.1).
    if (location.pathname === '/') return <Landing />
    return <Navigate to={`/login?next=${encodeURIComponent(here)}`} replace />
  }
  if (status === 'signed-in' && adapter && profile) return <AccountPanel key={profile.id} adapter={adapter} prefs={profile.prefs}>{children}</AccountPanel>
  return children
}

/** Girişli kullanıcıya özel mağaza. Açılmadan önce bu tarayıcıdaki önizleme kayıtları hesaba taşınır. */
function AccountPanel({ adapter, prefs, children }: { adapter: AuthAdapter; prefs: Prefs | undefined; children: ReactNode }) {
  const repo = useMemo(() => adapter.repo(), [adapter])
  // Hesabın teması ve dili: girişte bir kez alınır, sonra değişiklikler hesaba yazılır.
  const firstPrefs = useRef(prefs)
  useEffect(() => {
    const save = adapter.savePrefs?.bind(adapter)
    return save ? startPrefsSync({ account: firstPrefs.current, save, local: browserPrefs }) : undefined
  }, [adapter])
  const store = useMemo(() => createPanelStore({ repo }), [repo])
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let live = true
    moveLocalToAccount(localRepo(), repo).finally(() => { if (live) setReady(true) })
    return () => { live = false }
  }, [repo])
  return ready ? <PanelProvider store={store}>{children}</PanelProvider> : null
}
