import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { usePanel } from '../state/PanelProvider'
import { missingSteps, SetupSteps } from './SetupSteps'
import { useRouteWorkspace } from './useWorkspace'

/** Projenin ekipmanı, adım adım; mikser ve ses kaynağı seçilmeden çalışma alanı açılmaz, eksik olan söylenir. */
export function EquipmentEditor() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const ws = useRouteWorkspace()
  const loaded = usePanel((s) => s.loaded)
  const [tried, setTried] = useState(false)
  if (!ws) return loaded ? <p className="mt-10 text-muted">{t('project.notFound')}</p> : null
  const missing = missingSteps(ws)
  const open = () => {
    if (missing.length === 0) navigate(`/w/${ws.id}`)
    else setTried(true)
  }
  return (
    <div className="flex max-w-3xl flex-col gap-4">
      <div className="flex items-end justify-between gap-4 max-sm:flex-col max-sm:items-stretch max-sm:gap-3">
        <div className="min-w-0">
          <div className="truncate text-xs text-muted" title={ws.name}>{ws.name}</div>
          <h1 className="text-[26px] font-semibold leading-tight">{t('equipment.title')}</h1>
        </div>
        <div className="flex shrink-0 gap-2">
          <Link to={`/p/${ws.id}`} className="rounded-md border border-border-strong bg-card px-3.5 py-2 text-sm hover:bg-hover">{t('equipment.done')}</Link>
          <button type="button" onClick={open} className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-accent-ink hover:opacity-90">{t('project.openWorkspace')}</button>
        </div>
      </div>
      {tried && missing.length > 0 && (
        <div role="alert" className="rounded-md border px-3.5 py-2.5 text-sm font-medium" style={{ borderColor: 'var(--led-err)', color: 'var(--led-err)' }}>
          {missing.map((m) => t(`setup.no.${m}`)).join(' · ')}
        </div>
      )}
      <SetupSteps ws={ws} warn={tried} />
    </div>
  )
}
