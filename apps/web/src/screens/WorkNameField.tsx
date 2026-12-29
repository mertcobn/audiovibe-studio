import { useTranslation } from 'react-i18next'
import { FIELD } from '../ui/field'

/** Kaydet ve çıkış pencerelerindeki "Çalışma adı". */
export function WorkNameField({ value, onChange, onEnter }: { value: string; onChange: (v: string) => void; onEnter: () => void }) {
  const { t } = useTranslation()
  return (
    <>
      <label htmlFor="save-name" className="mb-1 block font-medium text-ink">{t('workspace.saveName')}</label>
      <input id="save-name" autoFocus value={value} maxLength={120} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onEnter()} className={FIELD} />
    </>
  )
}
