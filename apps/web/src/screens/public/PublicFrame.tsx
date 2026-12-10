import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { CONTROLLER } from '../../legal/privacy'
import { LanguageToggle } from '../../ui/LanguageToggle'
import { ThemeToggle } from '../../ui/ThemeToggle'

/** Tanıtım ve KVKK sayfalarının üst ve alt şeridi (girişsiz). */
export function PublicFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-full flex-col bg-bg">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-5 py-4">
        <Link to="/" className="font-mono text-lg font-medium">{t('app.name')}</Link>
        <div className="flex items-center gap-2">
          <LanguageToggle />
          <ThemeToggle />
          <Link to="/login" className="ml-1 rounded-md border border-border-strong bg-card px-3 py-1.5 text-sm hover:bg-hover">{t('landing.signIn')}</Link>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-muted">
          <span>© 2026 {CONTROLLER.name}</span>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/privacy" className="hover:text-ink hover:underline">{t('landing.privacy')}</Link>
            <a href={`mailto:${CONTROLLER.email}`} className="hover:text-ink hover:underline">{CONTROLLER.email}</a>
          </div>
        </div>
      </footer>
    </div>
  )
}
