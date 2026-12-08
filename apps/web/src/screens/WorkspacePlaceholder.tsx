import { useTranslation } from 'react-i18next'

/** Görev 6'da gerçek çalışma alanıyla değişecek. */
export function WorkspacePlaceholder() {
  const { t } = useTranslation()
  return <p className="mt-10 text-muted">{t('workspace.placeholder')}</p>
}
