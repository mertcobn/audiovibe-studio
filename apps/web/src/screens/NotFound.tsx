import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { linkButton } from '../ui/Button'

/** Panelde bulunamayan proje ya da çalışma: kısa yazı ve panele dönüş. */
export function NotFound({ text }: { text: string }) {
  const { t } = useTranslation()
  return (
    <div className="mt-10 flex flex-col items-start gap-4">
      <p className="text-muted">{text}</p>
      <Link to="/panel" className={linkButton()}>{t('notFound.toPanel')}</Link>
    </div>
  )
}
