import { useTranslation } from 'react-i18next'
import { currentLang } from '../../i18n'
import { CONTROLLER, PRIVACY, PRIVACY_UPDATED } from '../../legal/privacy'
import { PublicFrame } from './PublicFrame'
import { useTitle } from '../../ui/useTitle'

/** KVKK aydınlatma metni; girişsiz açılır, iki dilli. */
export function Privacy() {
  const { t, i18n } = useTranslation()
  const doc = PRIVACY[i18n.language === 'en' ? 'en' : 'tr']
  useTitle(t('landing.privacy'))
  return (
    <PublicFrame>
      <article className="mx-auto w-full max-w-3xl px-5 py-10">
        <h1 className="text-3xl font-semibold">{doc.title}</h1>
        <p className="mt-2 text-sm text-muted">{doc.updated}: {new Date(PRIVACY_UPDATED).toLocaleDateString(currentLang())}</p>
        <p className="mt-6 text-ink-soft">{doc.intro}</p>
        {doc.sections.map((s) => (
          <section key={s.title} className="mt-8">
            <h2 className="text-lg font-semibold">{s.title}</h2>
            {s.body.map((b) => <p key={b} className="mt-2 leading-relaxed text-ink-soft">{b}</p>)}
            {s === doc.sections[0] && CONTROLLER.address && <p className="mt-2 text-ink-soft">{t('privacy.address')}: {CONTROLLER.address}</p>}
          </section>
        ))}
      </article>
    </PublicFrame>
  )
}
