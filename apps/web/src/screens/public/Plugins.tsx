import { useTranslation } from 'react-i18next'
import { PublicFrame } from './PublicFrame'
import { useTitle } from '../../ui/useTitle'
import { SEND_FILES } from '../../daw/download'

export function Plugins() {
  const { t } = useTranslation()
  useTitle(t('plugins.title'))
  return (
    <PublicFrame>
      <section className="mx-auto w-full max-w-6xl px-5 py-10">
        <h1 className="text-3xl font-semibold">{t('plugins.title')}</h1>
        <article className="mt-8 rounded-xl border border-border bg-card p-5">
          <h2 className="font-semibold">audiovibe Send</h2>
          <p className="mt-1 text-sm text-ink-soft">{t('plugins.send')}</p>
          <div className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
            {SEND_FILES.map(({ os, href, label, note, formats }) => (
              <div key={os} className="flex flex-col gap-1.5">
                <a href={href}
                  className="inline-flex min-h-10 items-center self-start rounded-md bg-accent px-4 text-sm font-semibold text-accent-ink hover:opacity-90">{t(`plugins.${label}`)}</a>
                <span className="font-mono text-xs text-muted">{formats}</span>
                <span className="text-xs text-muted">{t(`plugins.${note}`)}</span>
              </div>
            ))}
          </div>
        </article>
      </section>
    </PublicFrame>
  )
}
