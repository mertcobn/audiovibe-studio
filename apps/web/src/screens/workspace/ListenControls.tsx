import { useTranslation } from 'react-i18next'
import { listenerPlace, listenOf, setSide, toggleListen, type Side } from '../../domain/listen'
import type { Device, Workspace } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'
import { Segmented } from '../../ui/Segmented'

const SIDED = ['pa', 'sub', 'sidefill']

/** Hoparlör ve IEM sekmesinde: dinle anahtarı; PA, Sub ve Side fill'de bilgisayarın hoparlöründeki yeri. */
export function ListenControls({ ws, device }: { ws: Workspace; device: Device }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const on = listenOf(ws).on.includes(device.id)
  return (
    <div className="flex items-center gap-2">
      {SIDED.includes(device.type) && (
        <Segmented<Side> label={t('listen.side')} value={listenerPlace(ws, device.id) as Side} onPick={(s) => update(ws.id, (w) => setSide(w, device.id, s))}
          options={(['L', 'C', 'R'] as const).map((s) => ({ value: s, text: s }))} />
      )}
      <button type="button" aria-pressed={on} onClick={() => update(ws.id, (w) => toggleListen(w, device.id))}
        className={`rounded-md border px-3 py-1.5 text-sm ${on ? 'border-accent bg-accent font-semibold text-accent-ink' : 'border-border-strong bg-card text-ink hover:bg-hover'}`}>
        {t('listen.on')}
      </button>
    </div>
  )
}
