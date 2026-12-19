import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../ui/Button'
import { Dialog } from '../../ui/Dialog'
import { DawGuide } from '../DawGuide'
import { connectDaw, openBridge, useDaw } from '../../daw/useDaw'

const LED: Record<string, string> = { connected: 'var(--led-ok)', searching: 'var(--led-warn)', denied: 'var(--led-warn)', needBridge: 'var(--led-warn)', off: 'var(--led-off)' }

/** DAW kaynağının bağlantısı: ışık, durum, gerekirse Bağlan / Köprüyü aç; bağlanana dek Kurulum rehberi. */
export function DawStatus() {
  const { t } = useTranslation()
  const { status, channels, underruns, fillMs, starved } = useDaw()
  const [guide, setGuide] = useState(false)
  const btn = 'min-h-8 rounded-md border border-border-strong bg-card px-2.5 text-sm text-ink hover:bg-hover'
  return (
    <div className="flex items-center gap-2 text-sm" data-daw-underruns={underruns} data-daw-fill={fillMs} data-daw-starved={starved}>
      <span aria-hidden className="inline-block size-2 flex-none rounded-full" style={{ background: LED[status] }} />
      <span>{t(`daw.status.${status}`, { n: channels.length })}</span>
      {status === 'denied' && <button type="button" className={btn} onClick={connectDaw}>{t('daw.connect')}</button>}
      {status === 'needBridge' && <button type="button" className={btn} onClick={openBridge}>{t('daw.openBridge')}</button>}
      {status !== 'connected' && <button type="button" className="min-h-8 px-1 text-sm text-ink-soft underline-offset-2 hover:underline" onClick={() => setGuide(true)}>{t('dawGuide.setup')}</button>}
      {guide && (
        <Dialog title="audiovibe Send" onClose={() => setGuide(false)} actions={<Button onClick={() => setGuide(false)}>{t('common.close')}</Button>}>
          <DawGuide />
        </Dialog>
      )}
    </div>
  )
}
