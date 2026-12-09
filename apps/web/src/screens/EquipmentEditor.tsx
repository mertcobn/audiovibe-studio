import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { isReady } from '../domain/workspace'
import { usePanel } from '../state/PanelProvider'
import { SetupSteps } from './SetupSteps'
import { useRouteWorkspace } from './useWorkspace'

/** Projenin ekipmanı, adım adım; mikser ve ses kaynağı seçilmeden çalışma alanı açılmaz. */
export function EquipmentEditor() {
  const { t } = useTranslation()
  const ws = useRouteWorkspace()
  const loaded = usePanel((s) => s.loaded)
  if (!ws) return loaded ? <p className="mt-10 text-muted">{t('project.notFound')}</p> : null
  const ready = isReady(ws)
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="text-xs text-muted">{ws.name}</div>
          <h1 className="text-[26px] font-semibold leading-tight">{t('equipment.title')}</h1>
        </div>
        <div className="flex gap-2">
          <Link to={`/p/${ws.id}`} className="rounded-md border border-border-strong bg-card px-3.5 py-2 text-sm hover:bg-hover">{t('equipment.done')}</Link>
          {ready ? (
            <Link to={`/w/${ws.id}`} className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:opacity-90">{t('project.openWorkspace')}</Link>
          ) : (
            <button type="button" disabled className="cursor-not-allowed rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink opacity-45">{t('project.openWorkspace')}</button>
          )}
        </div>
      </div>
      <SetupSteps ws={ws} />
    </div>
  )
}
