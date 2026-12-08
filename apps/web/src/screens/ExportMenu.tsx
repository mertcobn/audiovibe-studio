import { useTranslation } from 'react-i18next'
import { findDeviceType } from '../domain/catalog'
import { exportFileName, exportWorkspace } from '../domain/fileFormat'
import type { Workspace } from '../domain/workspace'
import { MenuButton } from '../ui/Menu'

function downloadText(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Projeyi (ya da çalışmayı) dışa aktar; her mikser için kendi dosyası (gerçek konsolda açılacak, ileride). */
export function ExportMenu({ ws }: { ws: Workspace }) {
  const { t } = useTranslation()
  const mixers = ws.devices.filter((d) => findDeviceType(d.type)?.category === 'mixer')
  return (
    <MenuButton label={t('files.export')}
      className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border-strong bg-card px-3.5 text-sm text-ink hover:bg-hover"
      items={[
        { label: ws.kind === 'project' ? t('files.exportProject') : t('files.exportWork'), onSelect: () => downloadText(exportFileName(ws), exportWorkspace(ws)) },
        ...mixers.map((m) => ({ label: t('files.exportMixer', { name: m.label }), disabled: true, note: t('files.later') })),
      ]} />
  )
}
