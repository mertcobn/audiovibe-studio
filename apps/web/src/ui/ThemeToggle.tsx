import { useTranslation } from 'react-i18next'
import { useTheme, type ThemeChoice } from '../state/theme'

const order: ThemeChoice[] = ['system', 'light', 'dark']
const icon: Record<ThemeChoice, string> = {
  system: 'M4 5h16v11H4zM9 20h6M12 16v4',
  light: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  dark: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
}

/** Sistem → Açık → Koyu arasında döner. */
export function ThemeToggle() {
  const { t } = useTranslation()
  const { choice, setChoice } = useTheme()
  const next = order[(order.indexOf(choice) + 1) % order.length]
  return (
    <button
      type="button"
      onClick={() => setChoice(next)}
      aria-label={`${t('theme.label')}: ${t(`theme.${choice}`)}`}
      title={`${t('theme.label')}: ${t(`theme.${choice}`)}`}
      className="inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md border border-border-strong bg-card px-2.5 text-xs text-ink hover:bg-hover"
    >
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={icon[choice]} /></svg>
      <span className="max-sm:sr-only sm:inline-block sm:w-12 sm:text-left">{t(`theme.${choice}`)}</span>
    </button>
  )
}
