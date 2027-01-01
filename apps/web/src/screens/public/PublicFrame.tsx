import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'
import { CONTROLLER } from '../../legal/privacy'
import { useSession } from '../../state/session'
import { LanguageToggle } from '../../ui/LanguageToggle'
import { ThemeToggle } from '../../ui/ThemeToggle'

/** Tanıtım ve KVKK sayfalarının üst ve alt şeridi (girişsiz). */
export function PublicFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { likelyInside: inside } = useSession()
  // giriş sayfasında "Giriş yap" düğmesi kendini göstermesin
  const onLogin = useLocation().pathname === '/login'
  return (
    <div className="flex min-h-full flex-col bg-bg">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-4">
        <Link to="/" className="font-mono text-lg font-medium">{t('app.name')}</Link>
        <div className="flex items-center gap-2 max-sm:gap-1.5">
          <Link to="/plugins" className="mr-1 hidden px-2 py-1.5 text-sm text-ink-soft hover:text-ink sm:inline">{t('landing.plugins')}</Link>
          <LanguageToggle />
          <ThemeToggle />
          {!onLogin && <Link to={inside ? '/panel' : '/login'} className="ml-1 whitespace-nowrap inline-flex h-8 items-center rounded-md border border-border-strong bg-card px-3 text-sm hover:bg-hover">{t(inside ? 'landing.openPanel' : 'landing.signIn')}</Link>}
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-muted">
          <span>© {new Date().getFullYear()} {CONTROLLER.name}</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/plugins" className="hover:text-ink hover:underline">{t('landing.plugins')}</Link>
            <Link to="/privacy" className="hover:text-ink hover:underline">{t('landing.privacy')}</Link>
            <a href={`mailto:${CONTROLLER.email}`} className="hover:text-ink hover:underline">{CONTROLLER.email}</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
