import { useTranslation } from 'react-i18next'
import { SOURCE_KINDS, toggleSource, type Workspace } from '../domain/workspace'
import { usePanel } from '../state/PanelProvider'
import { Card } from '../ui/Card'

/** Seslerin nereden geleceği: sitenin sesleri, DAW, yüklenen sesler. Birden fazlası seçilebilir. */
export function SourcePicker({ ws }: { ws: Workspace }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  return (
    <Card title={t('source.title')}>
      <div role="group" aria-label={t('source.title')} className="flex flex-wrap gap-2">
        {SOURCE_KINDS.map((k) => {
          const on = ws.sources.includes(k)
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => update(ws.id, (w) => toggleSource(w, k))}
              className={`min-h-10 rounded-md border px-3.5 text-sm transition ${on ? 'border-accent bg-accent font-semibold text-accent-ink' : 'border-border-strong bg-card text-ink hover:bg-hover'}`}>
              {t(`source.${k}`)}
            </button>
          )
        })}
      </div>
    </Card>
  )
}
