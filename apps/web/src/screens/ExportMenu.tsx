import { useTranslation } from 'react-i18next'
import { findDeviceType } from '../domain/catalog'
import { exportFileName, exportWorkspace } from '../domain/fileFormat'
import type { Device, Workspace } from '../domain/workspace'
import { MIXER_FILE_TYPES, MIXER_FORMATS, mixerDownloads } from './mixerFiles'
import { MenuButton } from '../ui/Menu'
import { buttonClass } from '../ui/Button'

function downloadText(name: string, text: string | Uint8Array, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text as BlobPart], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Mikserin dosyaları: JSON (audiovibe.<model>), kendi gerçek dosyası olan mikserde (X32 .scn) o da. */
async function downloadMixer(ws: Workspace, m: Device) {
  for (const f of await mixerDownloads(ws, m)) downloadText(f.name, f.text, f.type)
}

/** Projeyi (ya da çalışmayı) dışa aktar; her mikser için tek başına paylaşılabilen kendi dosyası. */
export function ExportMenu({ ws }: { ws: Workspace }) {
  const { t } = useTranslation()
  const mixers = ws.devices.filter((d) => findDeviceType(d.type)?.category === 'mixer')
  return (
    <MenuButton label={t('files.export')}
      className={buttonClass()}
      items={[
        { label: ws.kind === 'project' ? t('files.exportProject') : t('files.exportWork'), onSelect: () => downloadText(exportFileName(ws), exportWorkspace(ws)) },
        ...mixers.map((m) =>
          MIXER_FILE_TYPES.includes(m.type)
            ? { label: t('files.exportMixer', { name: m.label }), note: MIXER_FORMATS[m.type], onSelect: () => void downloadMixer(ws, m) }
            : { label: t('files.exportMixer', { name: m.label }), disabled: true, note: t('files.later') },
        ),
      ]} />
  )
}
