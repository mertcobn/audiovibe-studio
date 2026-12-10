import { useTranslation } from 'react-i18next'
import { LANGS, setLanguage, type Lang } from '../i18n'

/** TR · EN. Seçim bu tarayıcıda hatırlanır. */
export function LanguageToggle() {
  const { t, i18n } = useTranslation()
  return (
    <div role="group" aria-label={t('language.label')} className="flex overflow-hidden rounded-full border border-border-strong bg-card text-xs">
      {LANGS.map((l: Lang) => (
        <button key={l} type="button" aria-label={t(`language.${l}`)} aria-pressed={i18n.language === l} onClick={() => void setLanguage(l)}
          className={`px-2.5 py-0.5 ${i18n.language === l ? 'bg-accent text-accent-ink' : 'text-ink hover:bg-hover'}`}>
          {l.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
