import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

export function Home() {
  const { t } = useTranslation()
  return (
    <div className="mx-auto mt-16 max-w-lg text-center">
      <h1 className="text-2xl font-semibold">{t('home.title')}</h1>
      <p className="mt-2 text-sm text-muted">{t('home.subtitle')}</p>
      <div className="mt-6 flex justify-center gap-2">
        <Link to="/new" className="rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink">{t('sidebar.newProject')}</Link>
        <Link to="/blank" className="rounded-md border border-border-strong bg-card px-4 py-2.5 text-sm">{t('sidebar.openBlank')}</Link>
      </div>
    </div>
  )
}
