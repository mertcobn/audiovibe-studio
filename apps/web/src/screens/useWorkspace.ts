import i18n, { currentLang } from '../i18n'
import { useParams } from 'react-router'
import { shortName, findDeviceType } from '../domain/catalog'
import { isStageType } from '../domain/stage'
import type { Workspace } from '../domain/workspace'
import { usePanel } from '../state/PanelProvider'

export function useRouteWorkspace(): Workspace | undefined {
  const { id } = useParams()
  return usePanel((s) => s.workspaces.find((w) => w.id === id))
}

/** "Rio3224-D3 ×2" gibi tür × sayı özeti, ekleme sırasıyla. */
export function equipmentSummary(ws: Workspace): string[] {
  const counts = new Map<string, number>()
  // sahne içi ekipman (PA, wedge, IEM…) Sahne sekmesinde görünür, ekipman listesinde değil (Mert, 13 Aralık 2026)
  for (const d of ws.devices) if (!isStageType(d.type)) counts.set(d.type, (counts.get(d.type) ?? 0) + 1)
  return [...counts].map(([type, n]) => {
    const t = findDeviceType(type)
    return `${t ? shortName(t) : type} ×${n}`
  })
}

const WEEK = 7 * 86400

/** "3 saat önce", "2 gün önce"; bir haftadan eskisi tarih ("12 Ara", başka yıldaysa "12 Ara 2025"). */
export function relativeTime(iso: string, now = Date.now()): string {
  const rtf = new Intl.RelativeTimeFormat(currentLang(), { numeric: 'always' })
  const s = Math.round((new Date(iso).getTime() - now) / 1000)
  const abs = Math.abs(s)
  if (abs < 60) return i18n.t('time.justNow')
  if (abs < 3600) return rtf.format(Math.round(s / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(s / 3600), 'hour')
  if (abs < WEEK) return rtf.format(Math.round(s / 86400), 'day')
  const d = new Date(iso)
  const sameYear = d.getFullYear() === new Date(now).getFullYear()
  return d.toLocaleDateString(currentLang(), { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })
}

/** Tam tarih ve saat (göreli zamanın üstüne gelince). */
export function exactTime(iso: string): string {
  return new Date(iso).toLocaleString(currentLang(), { dateStyle: 'long', timeStyle: 'short' })
}
