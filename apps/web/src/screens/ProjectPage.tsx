import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { exportFileName, exportWorkspace } from '../domain/fileFormat'
import { setupStatus } from '../domain/status'
import { usePanel } from '../state/PanelProvider'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { Chip } from '../ui/Chip'
import { Dialog } from '../ui/Dialog'
import { Led } from '../ui/Led'
import { equipmentSummary, relativeTime, useRouteWorkspace } from './useWorkspace'

export function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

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

  useEffect(() => setName(ws?.name ?? ''), [ws?.id, ws?.name])

  if (!ws) return loaded ? <p className="mt-10 text-muted">{t('project.notFound')}</p> : null

  const commitName = () => {
    const clean = name.trim()
    if (clean && clean !== ws.name) update(ws.id, (w) => ({ ...w, name: clean }))
    else setName(ws.name)
  }
  const status = setupStatus(ws)
  const summary = equipmentSummary(ws)

  return (
    <div className="flex max-w-5xl flex-col gap-3">
      <div className="text-xs text-muted">{t(ws.kind === 'project' ? 'project.kicker' : 'project.workKicker')}</div>
      <input
        aria-label={t('project.name')}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={commitName}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        maxLength={120}
        className="-ml-1 rounded bg-transparent px-1 text-[26px] font-semibold leading-tight outline-none hover:bg-hover focus:bg-card focus:ring-1 focus:ring-border"
      />
      <div className="text-sm text-muted">{t('project.lastChange', { when: relativeTime(ws.updatedAt) })}</div>
      <div className="my-1 flex flex-wrap gap-2">
        <Link to={`/w/${ws.id}`} className="rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink hover:opacity-90">
          {t('project.openWorkspace')}
        </Link>
        <Button onClick={async () => navigate(`/p/${(await duplicate(ws.id)).id}`)}>{t('project.duplicate')}</Button>
        <Button onClick={() => downloadText(exportFileName(ws), exportWorkspace(ws))}>{t('project.export')}</Button>
        <Button onClick={() => setConfirmDelete(true)}>{t('common.delete')}</Button>
      </div>

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <Card title={<span className="flex items-center justify-between">{t('project.equipment')}<Link to={`/p/${ws.id}/equipment`} className="text-sm font-normal text-muted underline-offset-2 hover:text-ink hover:underline">{t('common.edit')}</Link></span>}>
          {summary.length ? (
            <div className="flex flex-wrap gap-1.5">{summary.map((s) => <Chip key={s}>{s}</Chip>)}</div>
          ) : (
            <p className="text-sm text-muted">{t('project.equipmentEmpty')}</p>
          )}
        </Card>
        <Card title={t('project.status')}>
          <ul className="flex flex-col gap-2 text-sm">
            {status.lines.map((l) => <li key={l.text}><Led state={l.led} label={l.text} /></li>)}
          </ul>
        </Card>
      </div>
      <Card title={t('project.notes')}>
        <textarea
          aria-label={t('project.notes')}
          value={ws.notes}
          onChange={(e) => update(ws.id, (w) => ({ ...w, notes: e.target.value }))}
          placeholder={t('project.notesPlaceholder')}
          rows={5}
          className="w-full resize-y bg-transparent text-sm outline-none"
        />
      </Card>

      {confirmDelete && (
        <Dialog
          title={t('project.deleteTitle')}
          onClose={() => setConfirmDelete(false)}
          actions={
            <>
              <Button onClick={() => setConfirmDelete(false)}>{t('common.cancel')}</Button>
              <Button variant="primary" onClick={async () => { await remove(ws.id); navigate('/') }}>{t('common.delete')}</Button>
            </>
          }
        >
          {t('project.deleteBody', { name: ws.name })}
        </Dialog>
      )}
    </div>
  )
}
