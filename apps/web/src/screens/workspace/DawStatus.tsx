import { useTranslation } from 'react-i18next'
import { connectDaw, openBridge, useDaw } from '../../daw/useDaw'

const LED: Record<string, string> = { connected: 'var(--led-ok)', searching: 'var(--led-warn)', denied: 'var(--led-warn)', needBridge: 'var(--led-warn)', off: 'var(--led-off)' }

/** DAW kaynağının bağlantısı: ışık, durum, gerekirse Bağlan / Köprüyü aç. */
export function DawStatus() {
  const { t } = useTranslation()
  const { status, channels, underruns, fillMs, starved } = useDaw()
  const btn = 'min-h-8 rounded-md border border-border-strong bg-card px-2.5 text-sm text-ink hover:bg-hover'
  return (
    <div className="flex items-center gap-2 text-sm" data-daw-underruns={underruns} data-daw-fill={fillMs} data-daw-starved={starved}>
      <span aria-hidden className="inline-block size-2 flex-none rounded-full" style={{ background: LED[status] }} />
      <span>{t(`daw.status.${status}`, { n: channels.length })}</span>
      {status === 'denied' && <button type="button" className={btn} onClick={connectDaw}>{t('daw.connect')}</button>}
      {status === 'needBridge' && <button type="button" className={btn} onClick={openBridge}>{t('daw.openBridge')}</button>}
    </div>
  )
}
