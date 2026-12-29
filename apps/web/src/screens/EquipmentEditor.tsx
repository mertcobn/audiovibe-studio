import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { usePanel } from '../state/PanelProvider'
import { Button, linkButton } from '../ui/Button'
import { missingSteps, SetupSteps } from './SetupSteps'
import { useRouteWorkspace } from './useWorkspace'
import { Loading } from '../ui/Loading'
import { NotFound } from './NotFound'

/** Projenin ekipmanı, adım adım; mikser ve ses kaynağı seçilmeden çalışma alanı açılmaz, eksik olan söylenir. */
export function EquipmentEditor() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const ws = useRouteWorkspace()
  const loaded = usePanel((s) => s.loaded)
  const [tried, setTried] = useState(false)
  if (!ws) return loaded ? <NotFound text={t('project.notFound')} /> : <Loading />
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
          <Link to={`/p/${ws.id}`} className={linkButton()}>{t('equipment.done')}</Link>
          <Button variant="primary" onClick={open}>{t('project.openWorkspace')}</Button>
        </div>
      </div>
      {tried && missing.length > 0 && (
        <div role="alert" className="rounded-md border border-danger px-3.5 py-2.5 text-sm font-medium text-danger">
          {missing.map((m) => t(`setup.no.${m}`)).join(' · ')}
        </div>
      )}
      <SetupSteps ws={ws} warn={tried} />
    </div>
  )
}
