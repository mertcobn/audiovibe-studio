import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { setupStatus } from '../domain/status'
import { isReady } from '../domain/workspace'
import { usePanel } from '../state/PanelProvider'
import { Button, linkButton } from '../ui/Button'
import { Card } from '../ui/Card'
import { Chip } from '../ui/Chip'
import { Dialog } from '../ui/Dialog'
import { Led } from '../ui/Led'
import { INLINE_FIELD } from '../ui/field'
import { Loading } from '../ui/Loading'
import { NotFound } from './NotFound'
import { ExportMenu } from './ExportMenu'
import { equipmentSummary, exactTime, relativeTime, useRouteWorkspace } from './useWorkspace'
import { NOTES_MAX } from '../domain/limits'

export function ProjectPage() {
  const { t } = useTranslation()
  const ws = useRouteWorkspace()
  const update = usePanel((s) => s.update)
  const duplicate = usePanel((s) => s.duplicate)
  const remove = usePanel((s) => s.remove)
  const loaded = usePanel((s) => s.loaded)
  const navigate = useNavigate()
  const [name, setName] = useState(ws?.name ?? '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [copying, setCopying] = useState(false)
  // Ad, notlar gibi yazılırken kaydedilir (sayfa yenilense de kalır); Esc odaklanırkenki adı geri getirir.
  const before = useRef('')

  useEffect(() => setName(ws?.name ?? ''), [ws?.id, ws?.name])

  if (!ws) return loaded ? <NotFound text={t('project.notFound')} /> : <Loading />

  const rename = (next: string) => {
    setName(next)
    const clean = next.trim()
    if (clean && clean !== ws.name) update(ws.id, (w) => ({ ...w, name: clean }))
  }
  const status = setupStatus(ws)
  const summary = equipmentSummary(ws)

  return (
    <div className="flex max-w-5xl flex-col gap-3">
      <div className="text-xs text-muted">{t(ws.kind === 'project' ? 'project.kicker' : 'project.workKicker')}</div>
      <input
        aria-label={t('project.name')}
        value={name}
        onFocus={() => (before.current = ws.name)}
        onChange={(e) => rename(e.target.value)}
        onBlur={() => setName(ws.name)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') rename(before.current)
          if (e.key === 'Enter' || e.key === 'Escape') (e.currentTarget as HTMLInputElement).blur()
        }}
        maxLength={120}
        className={`-ml-1 w-full min-w-0 text-ellipsis text-[26px] font-semibold leading-tight ${INLINE_FIELD}`}
      />
      <div className="text-sm text-muted" title={exactTime(ws.updatedAt)}>{t('project.lastChange', { when: relativeTime(ws.updatedAt) })}</div>
      <div className="my-1 flex flex-wrap gap-2">
        <Link to={isReady(ws) ? `/w/${ws.id}` : `/p/${ws.id}/equipment`} className={linkButton('primary')}>
          {isReady(ws) ? t('project.openWorkspace') : t('project.continueSetup')}
        </Link>
        <Button
          disabled={copying}
          onClick={async () => {
            // çift tıklama iki kopya yapmasın
            setCopying(true)
            try {
              navigate(`/p/${(await duplicate(ws.id)).id}`)
            } finally {
              setCopying(false)
            }
          }}
        >
          {t('project.duplicate')}
        </Button>
        <ExportMenu ws={ws} />
        <Button onClick={() => setConfirmDelete(true)}>{t('common.delete')}</Button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <Card title={<span className="flex items-center justify-between">{t('project.equipment')}<Link to={`/p/${ws.id}/equipment`} className="text-sm font-normal text-muted underline-offset-2 hover:text-ink hover:underline">{t('common.edit')}</Link></span>}>
          {summary.length ? (
            <div className="flex flex-wrap gap-1.5">{summary.map((s) => <Chip key={s}>{s}</Chip>)}</div>
          ) : (
            <p className="text-sm text-muted">{t('project.equipmentEmpty')}</p>
          )}
          <div role="group" aria-label={t('source.title')} className="mt-3.5">
            <h3 className="mb-1.5 text-xs text-muted">{t('source.title')}</h3>
            {ws.sources.length ? (
              <div className="flex flex-wrap gap-1.5">{ws.sources.map((k) => <Chip key={k}>{t(`source.${k}`)}</Chip>)}</div>
            ) : (
              <p className="text-sm text-muted">{t('setup.no.source')}</p>
            )}
          </div>
        </Card>
        <Card title={t('project.status')}>
          <ul className="flex flex-col gap-2 text-sm">
            {status.lines.map((l) => <li key={l.deviceId ?? l.msg.key}><Led state={l.led} label={t(l.msg.key, l.msg.params ?? {})} /></li>)}
          </ul>
        </Card>
      </div>
      <Card title={t('project.notes')}>
        <textarea
          aria-label={t('project.notes')}
          value={ws.notes}
          maxLength={NOTES_MAX}
          onChange={(e) => update(ws.id, (w) => ({ ...w, notes: e.target.value }))}
          rows={5}
          className="w-full resize-y rounded bg-transparent text-sm"
        />
      </Card>

      {confirmDelete && (
        <Dialog
          title={t('project.deleteTitle')}
          onClose={() => setConfirmDelete(false)}
          actions={
            <>
              <Button onClick={() => setConfirmDelete(false)}>{t('common.cancel')}</Button>
              <Button variant="danger" onClick={async () => { await remove(ws.id); navigate('/panel') }}>{t('common.delete')}</Button>
            </>
          }
        >
          {t('project.deleteBody', { name: ws.name })}
        </Dialog>
      )}
    </div>
  )
}
