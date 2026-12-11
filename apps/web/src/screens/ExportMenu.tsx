import { useTranslation } from 'react-i18next'
import { findDeviceType } from '../domain/catalog'
import { exportFileName, exportWorkspace } from '../domain/fileFormat'
import { mixerStartup, type Device, type Workspace } from '../domain/workspace'
import { isLiveCl5 } from './workspace/cl5Live'
import { MenuButton } from '../ui/Menu'

function downloadText(name: string, text: string, type = 'application/json') {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Mikserin kendi dosyası. CL5: CL5'in kayıt dosyası (SAVE/LOAD ile aynı). Sekmesi açıksa konsoldaki güncel hâli. */
async function downloadMixer(ws: Workspace, m: Device) {
  const cl5 = await import('@audiovibe/cl5')
  const state = isLiveCl5(ws.id, m.id) ? cl5.exportState() : (ws.deviceState?.[m.id] ?? cl5.factoryState(mixerStartup(ws)))
  const safe = m.label.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'CL5'
  downloadText(`${safe}.json`, JSON.stringify(state))
}

/** X32: gerçek konsolun sahne dosyası (.scn, USB bellekten yüklenir). Konsol ekrandaysa güncel hâli. */
async function downloadX32(ws: Workspace, m: Device) {
  const x32 = await import('@audiovibe/x32')
  const live = x32.x32Live.getState()
  const saved = ws.deviceState?.[m.id]
  const state = live.deviceId === m.id && live.state ? live.state : saved !== undefined ? x32.parseX32State(saved) : x32.startupState(mixerStartup(ws))
  const safe = m.label.replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'X32'
  downloadText(`${safe}.scn`, x32.writeScn(state, safe), 'text/plain')
}

/** Projeyi (ya da çalışmayı) dışa aktar; her mikser için kendi dosyası (gerçek konsoldaki dosya biçimi ileride). */
export function ExportMenu({ ws }: { ws: Workspace }) {
  const { t } = useTranslation()
  const mixers = ws.devices.filter((d) => findDeviceType(d.type)?.category === 'mixer')
  return (
    <MenuButton label={t('files.export')}
      className="inline-flex min-h-10 items-center gap-2 rounded-md border border-border-strong bg-card px-3.5 text-sm text-ink hover:bg-hover"
      items={[
        { label: ws.kind === 'project' ? t('files.exportProject') : t('files.exportWork'), onSelect: () => downloadText(exportFileName(ws), exportWorkspace(ws)) },
        ...mixers.map((m) =>
          m.type === 'cl5'
            ? { label: t('files.exportMixer', { name: m.label }), onSelect: () => void downloadMixer(ws, m) }
            : m.type === 'x32'
              ? { label: t('files.exportMixer', { name: m.label }), onSelect: () => void downloadX32(ws, m) }
              : { label: t('files.exportMixer', { name: m.label }), disabled: true, note: t('files.later') },
        ),
      ]} />
  )
}
