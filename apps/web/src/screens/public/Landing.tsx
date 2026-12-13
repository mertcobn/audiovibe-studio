import { useTranslation } from 'react-i18next'
import { useEffect } from 'react'
import { Link, useLocation } from 'react-router'
import { useSession } from '../../state/session'
import { Led } from '../../ui/Led'
import { PublicFrame } from './PublicFrame'
import { useTitle } from '../../ui/useTitle'

const cta = 'inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-5 text-sm font-semibold text-accent-ink hover:opacity-90'

/** Girişsiz ziyaretçinin gördüğü tek sayfalık tanıtım (spec §4.1). */
export function Landing() {
  const { t } = useTranslation()
  const { status, signOut } = useSession()
  useTitle()
  const inside = status === 'signed-in' || status === 'preview'
  // Hesap silindikten sonra buraya gelinir; oturum burada kapanır (panelin içinde kapansa giriş sayfasına atardı).
  const signOutHere = (useLocation().state as { signOut?: boolean } | null)?.signOut === true
  useEffect(() => {
    if (signOutHere && status !== 'signed-out') void signOut()
  }, [signOutHere, status, signOut])
  return (
    <PublicFrame>
      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pb-16 pt-10 md:grid-cols-[1.1fr_1fr] md:pt-20">
        <div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight md:text-5xl">{t('landing.title')}</h1>
          <p className="mt-5 max-w-xl text-lg text-ink-soft">{t('landing.lead')}</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            {inside ? <Link to="/panel" className={cta}>{t('landing.openPanel')}</Link> : <Link to="/login" className={cta}>{t('landing.start')}</Link>}
            <span className="text-sm text-muted">{t('landing.desktop')}</span>
          </div>
        </div>
        <DemoPanel />
      </section>

    </PublicFrame>
  )
}

/** Panelin sade bir örneği: cihaz sekmeleri ve kurulum durumu. Görsel; tıklanmaz. */
function DemoPanel() {
  const { t } = useTranslation()
  const tabs: [string, 'ok' | 'warn' | 'off'][] = [['CL5', 'ok'], ['Rio3224-D2', 'ok'], ['IEM 1', 'ok'], ['Wedge 2', 'warn']]
  const rows: [string, string][] = [['IN 1', 'Kick'], ['IN 2', 'Snare'], ['IN 5', 'Bass DI'], ['IN 9', 'Vocal']]
  return (
    <div aria-label={t('landing.demoTabs')} role="img" className="overflow-hidden rounded-xl border border-border bg-card shadow-[var(--shadow)]">
      <div className="flex gap-1 overflow-hidden whitespace-nowrap border-b border-border bg-sidebar px-3 pt-3">
        {tabs.map(([name, led], i) => (
          <div key={name} className={`rounded-t-md px-3 py-2 text-xs ${i === 1 ? 'border border-b-0 border-border bg-card' : 'text-muted'}`}>
            <Led state={led} label={name} />
          </div>
        ))}
      </div>
      <div className="grid gap-2 p-5">
        {rows.map(([jack, src], i) => (
          <div key={jack} className="flex items-center gap-3 rounded-md border border-border px-3 py-2 font-mono text-xs">
            <span className="w-12 font-semibold">{jack}</span>
            <span className="h-px flex-1 bg-border-strong" />
            <span className="text-muted">CH {i * 2 + 1}</span>
            <span className="w-20 text-right">{src}</span>
          </div>
        ))}
        <div className="mt-2 flex items-end gap-1.5" aria-hidden>
          {[62, 80, 45, 70, 30, 55, 76, 40, 66, 50, 35, 72].map((h, i) => (
            <span key={i} className="w-full rounded-sm bg-[var(--led-ok)] opacity-80" style={{ height: `${h * 0.6}px` }} />
          ))}
        </div>
      </div>
    </div>
  )
}
