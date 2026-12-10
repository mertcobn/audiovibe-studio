import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Led } from '../../ui/Led'
import { PublicFrame } from './PublicFrame'

const cta = 'inline-flex min-h-11 items-center justify-center rounded-md bg-accent px-5 text-sm font-semibold text-accent-ink hover:opacity-90'

/** Girişsiz ziyaretçinin gördüğü tek sayfalık tanıtım (spec §4.1). */
export function Landing() {
  const { t } = useTranslation()
  const features = ['f1', 'f2', 'f3', 'f4'] as const
  const steps = ['s1', 's2', 's3', 's4'] as const
  return (
    <PublicFrame>
      <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pb-16 pt-10 md:grid-cols-[1.1fr_1fr] md:pt-20">
        <div>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight md:text-5xl">{t('landing.title')}</h1>
          <p className="mt-5 max-w-xl text-lg text-ink-soft">{t('landing.lead')}</p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link to="/login" className={cta}>{t('landing.start')}</Link>
            <span className="text-sm text-muted">{t('landing.desktop')}</span>
          </div>
        </div>
        <DemoPanel />
      </section>

      <section aria-labelledby="features" className="border-t border-border bg-panel">
        <div className="mx-auto w-full max-w-6xl px-5 py-14">
          <h2 id="features" className="text-sm font-medium uppercase tracking-wider text-muted">{t('landing.features')}</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div key={f} className="rounded-xl border border-border bg-card p-5">
                <h3 className="font-semibold">{t(`landing.${f}.title`)}</h3>
                <p className="mt-2 text-sm text-ink-soft">{t(`landing.${f}.body`)}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="steps" className="mx-auto w-full max-w-6xl px-5 py-14">
        <h2 id="steps" className="text-sm font-medium uppercase tracking-wider text-muted">{t('landing.steps')}</h2>
        <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <li key={s} className="flex items-center gap-3">
              <span className="grid size-8 flex-none place-items-center rounded-full border border-border-strong font-mono text-sm">{i + 1}</span>
              <span className="font-medium">{t(`landing.${s}`)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-6 px-5 py-14">
          <h2 className="text-2xl font-semibold">{t('landing.ctaTitle')}</h2>
          <Link to="/login" className={cta}>{t('landing.start')}</Link>
        </div>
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
