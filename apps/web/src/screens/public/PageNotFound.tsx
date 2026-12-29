import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { useSession } from '../../state/session'
import { linkButton } from '../../ui/Button'
import { useTitle } from '../../ui/useTitle'
import { PublicFrame } from './PublicFrame'

/** Olmayan bir adres (girişli ya da girişsiz): sade bir "sayfa yok" ve dönüş. */
export function PageNotFound() {
  const { t } = useTranslation()
  const { likelyInside: inside } = useSession()
  useTitle(t('notFound.title'))
  return (
    <PublicFrame>
      <section className="mx-auto flex w-full max-w-6xl flex-col items-start gap-5 px-5 py-20">
        <h1 className="text-3xl font-semibold">{t('notFound.title')}</h1>
        <Link to={inside ? '/panel' : '/'} className={linkButton('primary')}>{t(inside ? 'notFound.toPanel' : 'notFound.toHome')}</Link>
      </section>
    </PublicFrame>
  )
}
