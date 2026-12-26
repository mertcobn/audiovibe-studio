import { useTranslation } from 'react-i18next'

/** Kaydet ve çıkış pencerelerindeki "Çalışma adı". */
export function WorkNameField({ value, onChange, onEnter }: { value: string; onChange: (v: string) => void; onEnter: () => void }) {
  const { t } = useTranslation()
  return (
    <>
      <label htmlFor="save-name" className="mb-1 block font-medium text-ink">{t('workspace.saveName')}</label>
      <input id="save-name" autoFocus value={value} maxLength={120} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onEnter()} className="w-full rounded-md border border-border-strong bg-card px-3 py-2 text-sm text-ink outline-none focus:border-ink" />
    </>
  )
}
