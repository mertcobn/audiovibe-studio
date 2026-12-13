import { useTranslation } from 'react-i18next'
import { PublicFrame } from './PublicFrame'
import { useTitle } from '../../ui/useTitle'

/** Pluginler: henüz indirilemez, hepsi "yakında". Adlar İngilizce. */
const PLUGINS = [
  { id: 'gainer', name: 'Gainer' },
  { id: 'formant', name: 'Formant' },
  { id: 'saturate', name: 'Saturate' },
  { id: 'compress', name: 'Compress' },
] as const

export function Plugins() {
  const { t } = useTranslation()
  useTitle(t('plugins.title'))
  return (
    <PublicFrame>
      <section className="mx-auto w-full max-w-6xl px-5 py-10">
        <h1 className="text-3xl font-semibold">{t('plugins.title')}</h1>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          {PLUGINS.map((p) => (
            <li key={p.id} className="overflow-hidden rounded-xl border border-border bg-card">
              <div className="h-48 bg-sidebar p-4">
                <img src={`/plugins/${p.id}.png`} alt={p.name} loading="lazy" className="h-full w-full object-contain" />
              </div>
              <div className="flex items-start justify-between gap-3 p-5">
                <div>
                  <h2 className="font-semibold">{p.name}</h2>
                  <p className="mt-1 text-sm text-ink-soft">{t(`plugins.${p.id}`)}</p>
                  <p className="mt-2 font-mono text-xs text-muted">VST3 · AU · macOS · Windows</p>
                </div>
                <span className="flex-none rounded-full border border-border-strong px-2.5 py-1 text-xs text-muted">{t('plugins.soon')}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </PublicFrame>
  )
}
