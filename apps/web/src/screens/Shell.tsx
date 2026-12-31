import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, Outlet, useMatches } from 'react-router'
import { setupStatus } from '../domain/status'
import type { Workspace } from '../domain/workspace'
import { usePanel, usePanelStore } from '../state/PanelProvider'
import { useSession } from '../state/session'
import { Led } from '../ui/Led'
import { UserMenu } from '../ui/UserMenu'
import { useTitle } from '../ui/useTitle'
import { currentLang } from '../i18n'
import { NoticeContext } from '../ui/notice'
import { ImportButton, SIDE_ACTION } from './ImportButton'

function Row({ ws, to }: { ws: Workspace; to: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        // açık projenin solunda ince turkuaz çizgi (üçüncü renk, az kullanılır)
        `flex items-center rounded-md px-2 py-2 text-[13px] ${isActive ? 'bg-card font-semibold text-ink shadow-[inset_2px_0_0_var(--teal)] ring-1 ring-border' : 'text-ink-soft hover:bg-hover'}`
      }
    >
      <span className="min-w-0 truncate">
        <Led state={setupStatus(ws).overall} label={ws.name} truncate />
      </span>
    </NavLink>
  )
}

/** Bu kadar kayıttan sonra kenar çubuğunda arama çıkar. */
const SEARCH_FROM = 10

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

  // son değişen üstte; çok proje olunca arama
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const lang = currentLang()
  const q = query.trim().toLocaleLowerCase(lang)
  const newest = [...workspaces].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).filter((w) => !q || w.name.toLocaleLowerCase(lang).includes(q))
  const projects = newest.filter((w) => w.kind === 'project')
  const works = newest.filter((w) => w.kind === 'work')
  const searchable = workspaces.length > SEARCH_FROM
  const label = 'mx-1 mb-0.5 mt-4 text-xs text-muted'

  return (
    <NoticeContext.Provider value={(m) => { setNotice(m); if (m) setMenu(false) }}>
    <div className="flex h-full min-h-0">
      {menu && <div aria-hidden className="fixed inset-0 z-40 bg-black/40 desk:hidden" onClick={() => setMenu(false)} />}
      <aside
        id="side-menu"
        data-open={menu}
        onClick={(e) => { if ((e.target as Element).closest('a')) setMenu(false) }}
        className="flex w-[240px] flex-none flex-col gap-1.5 overflow-y-auto border-r border-border bg-sidebar px-3.5 py-[18px] phone:fixed phone:inset-y-0 phone:left-0 phone:z-50 phone:w-[min(280px,85vw)] phone:pb-[max(18px,env(safe-area-inset-bottom))] phone:pt-[max(18px,env(safe-area-inset-top))] phone:shadow-[var(--shadow)] phone:transition-[translate,visibility] phone:data-[open=false]:invisible phone:data-[open=false]:-translate-x-full"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <Link to="/panel" className="font-mono text-[17px] font-medium">{t('app.name')}</Link>
          <div className="flex items-center gap-1">
            <button type="button" aria-label={t('sidebar.closeMenu')} onClick={() => setMenu(false)} className="grid size-9 place-items-center rounded-md text-lg text-ink-soft hover:bg-hover desk:hidden">×</button>
          </div>
        </div>
        <Link to="/new" className={SIDE_ACTION}>{t('sidebar.newProject')}</Link>
        <Link to="/blank" className={SIDE_ACTION}>{t('sidebar.openBlank')}</Link>
        <ImportButton />

        {searchable && (
          <div className="relative mt-3">
            <svg aria-hidden viewBox="0 0 20 20" className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="8.5" cy="8.5" r="5.5" /><path d="M13 13l4 4" /></svg>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} aria-label={t('sidebar.search')}
              className="w-full rounded-md border border-field-border bg-card py-1.5 pl-8 pr-2.5 text-[13px] text-ink" />
          </div>
        )}

        <nav aria-label={t('sidebar.projects')} className="flex flex-col gap-0.5">
          <div className={label}>{t('sidebar.projects')}</div>
          {projects.map((ws) => <Row key={ws.id} ws={ws} to={`/p/${ws.id}`} />)}
          {loaded && projects.length === 0 && <div className="px-2 py-1 text-xs text-muted">{t(q ? 'sidebar.noMatch' : 'sidebar.emptyProjects')}</div>}
        </nav>
        <nav aria-label={t('sidebar.works')} className="flex flex-col gap-0.5">
          <div className={label}>{t('sidebar.works')}</div>
          {works.map((ws) => <Row key={ws.id} ws={ws} to={`/w/${ws.id}`} />)}
          {loaded && works.length === 0 && <div className="px-2 py-1 text-xs text-muted">{t(q ? 'sidebar.noMatch' : 'sidebar.emptyWorks')}</div>}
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
          {notice && (
            <div role="alert" className="mb-4 flex items-center gap-3 rounded-md border border-danger bg-card px-3 py-2.5 text-sm font-medium text-danger">
              <span className="flex-1">{notice}</span>
              <button type="button" aria-label={t('common.close')} onClick={() => setNotice(null)} className="grid size-7 place-items-center rounded text-muted hover:bg-hover hover:text-ink">✕</button>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
    </NoticeContext.Provider>
  )
}
