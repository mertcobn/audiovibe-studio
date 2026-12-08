import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { usePanel } from '../state/PanelProvider'
import { Button } from '../ui/Button'

export function NewProject() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const createProject = usePanel((s) => s.createProject)
  const update = usePanel((s) => s.update)
  const [name, setName] = useState('')
  const [notes, setNotes] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    const ws = await createProject(name)
    if (notes.trim()) update(ws.id, (w) => ({ ...w, notes }))
    navigate(`/p/${ws.id}/equipment`)
  }

  const field = 'w-full rounded-md border border-border-strong bg-card px-3 py-2.5 text-sm outline-none focus:border-ink'
  return (
    <form onSubmit={submit} className="max-w-xl">
      <h1 className="mb-5 text-[26px] font-semibold">{t('newProject.title')}</h1>
      <label className="mb-1 block text-sm font-medium" htmlFor="np-name">{t('newProject.name')}</label>
      <input id="np-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={t('newProject.namePlaceholder')} className={field} maxLength={120} />
      <label className="mb-1 mt-4 block text-sm font-medium" htmlFor="np-notes">{t('newProject.notes')}</label>
      <textarea id="np-notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t('newProject.notesPlaceholder')} rows={4} className={field} />
      <p className="mt-3 text-sm text-muted">{t('newProject.hint')}</p>
      <div className="mt-5 flex gap-2">
        <Button type="submit" variant="primary">{t('common.create')}</Button>
        <Button onClick={() => navigate(-1)}>{t('common.cancel')}</Button>
      </div>
    </form>
  )
}
