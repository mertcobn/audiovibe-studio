import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { WorkNameField } from './WorkNameField'

/** Kaydedilmemiş çalışmadan çıkarken. `isNew`: hiç kaydedilmemiş sayfa, adı da burada sorulur. */
export function LeaveDialog({ isNew, onCancel, onDiscard, onSave }: { isNew: boolean; onCancel: () => void; onDiscard: () => void; onSave: (name: string) => Promise<void> }) {
  const { t } = useTranslation()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const save = () => {
    if (busy) return
    setBusy(true)
    void onSave(name).finally(() => setBusy(false))
  }
  return (
    <Dialog title={t('workspace.leaveTitle')} onClose={onCancel}
      actions={<>
        <Button onClick={onCancel}>{t('common.cancel')}</Button>
        <Button disabled={busy} onClick={onDiscard}>{t('workspace.leave')}</Button>
        <Button variant="primary" disabled={busy} onClick={save}>{t('workspace.saveAndLeave')}</Button>
      </>}>
      {isNew && <WorkNameField value={name} onChange={setName} onEnter={save} />}
    </Dialog>
  )
}
