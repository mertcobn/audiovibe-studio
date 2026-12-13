import { useTranslation } from 'react-i18next'
import { useTheme, type ThemeChoice } from '../state/theme'

const order: ThemeChoice[] = ['system', 'light', 'dark']
const icon: Record<ThemeChoice, string> = { system: '◐', light: '☀', dark: '☾' }

/** Sistem → Açık → Koyu arasında döner. */
export function ThemeToggle() {
  const { t } = useTranslation()
  const { choice, setChoice } = useTheme()
  const next = order[(order.indexOf(choice) + 1) % order.length]
  return (
    <button
      type="button"
      onClick={() => setChoice(next)}
      title={t('theme.switchTo', { mode: t(`theme.${next}`) })}
      className="whitespace-nowrap rounded-full border border-border-strong bg-card px-2.5 py-0.5 text-xs text-ink hover:bg-hover"
    >
      {icon[choice]} <span className="max-sm:sr-only">{t(`theme.${choice}`)}</span>
    </button>
  )
}
