import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useMatches } from 'react-router'
import { setupStatus } from '../domain/status'
import type { Workspace } from '../domain/workspace'
import { usePanel, usePanelStore } from '../state/PanelProvider'
import { useSession } from '../state/session'
import { Led } from '../ui/Led'
import { ThemeToggle } from '../ui/ThemeToggle'
import { UserMenu } from '../ui/UserMenu'
import { useTitle } from '../ui/useTitle'
import { ImportButton } from './ImportButton'

function Row({ ws, to }: { ws: Workspace; to: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `flex items-center rounded-md px-2 py-2 text-[13px] ${isActive ? 'bg-card font-semibold text-ink ring-1 ring-border' : 'text-ink-soft hover:bg-hover'}`
      }
    >
      <span className="min-w-0 truncate">
        <Led state={setupStatus(ws).overall} label={ws.name} truncate />
      </span>
    </NavLink>
  )
}

/** Sol kenar çubuğu + üst çubuk (sağda hesap) + içerik. */
export function Shell() {
  const { t } = useTranslation()
  const workspaces = usePanel((s) => s.workspaces)
  const loaded = usePanel((s) => s.loaded)
  const storageOk = usePanel((s) => s.storageOk)
  const storageFull = usePanel((s) => s.storageFull)
  const account = useSession().adapter !== null
  const load = usePanel((s) => s.load)
  const flush = usePanel((s) => s.flush)

  useEffect(() => {
    if (!loaded) void load()
  }, [loaded, load])

  const store = usePanelStore()
  useEffect(() => {
    const onHide = () => void flush()
    // Sekme gizlenince (kapatmadan önce de) bekleyen kayıt hemen yazılır: kapanış anı yazmaya yetmeyebilir.
    const onHidden = () => { if (document.visibilityState === 'hidden') void flush() }
    // Kayıt sürüyorsa ya da yapılamıyorsa tarayıcı çıkmadan önce sorar (kullanıcı testi, 13 Aralık 2026).
    const onLeave = (e: BeforeUnloadEvent) => {
      const s = store.getState()
      if (!s.pending && s.storageOk) return
      void flush()
      e.preventDefault()
    }
    window.addEventListener('pagehide', onHide)
    document.addEventListener('visibilitychange', onHidden)
    window.addEventListener('beforeunload', onLeave)
    return () => {
      window.removeEventListener('pagehide', onHide)
      document.removeEventListener('visibilitychange', onHidden)
      window.removeEventListener('beforeunload', onLeave)
    }
  }, [flush, store])

  // Telefonda kenar çubuğu soldan açılan menü; masaüstünde (md ve üstü) hep açık, düğme görünmez.
  const [menu, setMenu] = useState(false)
  useEffect(() => {
    if (!menu) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(false) }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [menu])

  const routeId = useMatches().at(-1)?.params.id
  useTitle('Panel', workspaces.find((w) => w.id === routeId)?.name)

  const projects = workspaces.filter((w) => w.kind === 'project')
  const works = workspaces.filter((w) => w.kind === 'work')
  const label = 'mx-1 mb-0.5 mt-4 text-xs text-muted'

  return (
    <div className="flex h-full min-h-0">
      {menu && <div aria-hidden className="fixed inset-0 z-40 bg-black/40 desk:hidden" onClick={() => setMenu(false)} />}
      <aside
        id="side-menu"
        data-open={menu}
        onClick={(e) => { if ((e.target as Element).closest('a')) setMenu(false) }}
        className="flex w-[240px] flex-none flex-col gap-1.5 overflow-y-auto border-r border-border bg-sidebar px-3.5 py-[18px] phone:fixed phone:inset-y-0 phone:left-0 phone:z-50 phone:w-[min(280px,85vw)] phone:pb-[max(18px,env(safe-area-inset-bottom))] phone:pt-[max(18px,env(safe-area-inset-top))] phone:shadow-[var(--shadow)] phone:transition-[translate,visibility] phone:data-[open=false]:invisible phone:data-[open=false]:-translate-x-full"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <Link to="/" className="font-mono text-[17px] font-medium">{t('app.name')}</Link>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <button type="button" aria-label={t('sidebar.closeMenu')} onClick={() => setMenu(false)} className="grid size-9 place-items-center rounded-md text-lg text-ink-soft hover:bg-hover desk:hidden">×</button>
          </div>
        </div>
        <Link to="/new" className="rounded-md bg-accent px-3 py-2.5 text-sm font-semibold text-accent-ink hover:opacity-90">{t('sidebar.newProject')}</Link>
        <Link to="/blank" className="rounded-md border border-border-strong bg-card px-3 py-2 text-sm hover:bg-hover">{t('sidebar.openBlank')}</Link>
        <ImportButton />

        <nav aria-label={t('sidebar.projects')} className="flex flex-col gap-0.5">
          <div className={label}>{t('sidebar.projects')}</div>
          {projects.map((ws) => <Row key={ws.id} ws={ws} to={`/p/${ws.id}`} />)}
          {loaded && projects.length === 0 && <div className="px-2 py-1 text-xs text-muted">{t('sidebar.emptyProjects')}</div>}
        </nav>
        <nav aria-label={t('sidebar.works')} className="flex flex-col gap-0.5">
          <div className={label}>{t('sidebar.works')}</div>
          {works.map((ws) => <Row key={ws.id} ws={ws} to={`/w/${ws.id}`} />)}
          {loaded && works.length === 0 && <div className="px-2 py-1 text-xs text-muted">{t('sidebar.emptyWorks')}</div>}
        </nav>

      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 flex-none items-center justify-end px-5 phone:justify-between phone:px-3">
          <button type="button" aria-label={t('sidebar.menu')} aria-controls="side-menu" aria-expanded={menu} onClick={() => setMenu(true)} className="grid size-10 place-items-center rounded-md hover:bg-hover desk:hidden">
            <svg aria-hidden viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 5.5h14M3 10h14M3 14.5h14" /></svg>
          </button>
          <UserMenu />
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto px-7 pb-10 phone:px-4 phone:pb-[max(2.5rem,env(safe-area-inset-bottom))]">
          {!storageOk && (
            <div role="alert" className="mb-4 rounded-md border border-border-strong bg-card px-3 py-2.5 text-sm font-medium">
              <Led state="warn" label={t(account ? 'sidebar.accountWarning' : storageFull ? 'sidebar.storageFull' : 'sidebar.storageWarning')} />
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
