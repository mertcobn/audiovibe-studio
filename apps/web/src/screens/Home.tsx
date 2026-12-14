import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { CATALOG, type Category } from '../domain/catalog'
import { isStageType } from '../domain/stage'
import { setupStatus } from '../domain/status'
import { usePanel } from '../state/PanelProvider'
import { useSession } from '../state/session'
import { Chip } from '../ui/Chip'
import { DeviceIcon } from '../ui/DeviceIcon'
import { Led } from '../ui/Led'
import { equipmentSummary, relativeTime } from './useWorkspace'
import { WiringSketch } from './WiringSketch'

const RECENT = 3

/** Cihazlar türüne göre, bu sırayla (Mert, 14 Aralık 2026). Sahne ekipmanı (hoparlör, IEM) Sahne sekmesinde. */
const DEVICE_GROUPS: Category[] = ['mixer', 'stagebox', 'splitter']

/**
 * Girişten sonraki ana ekran: son projeler ve cihazlar (Mert, 12 Aralık 2026; hazır kurulum yok). Cihazlarda ve proje
 * kartlarında yalnız mikser, Rio ve splitter; sahne içi ekipman Sahne sekmesinden eklenir (Mert, 13 Aralık 2026).
 */
export function Home() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { profile } = useSession()
  const workspaces = usePanel((s) => s.workspaces)
  const openBlankWith = usePanel((s) => s.openBlankWith)
  const projects = workspaces.filter((w) => w.kind === 'project')
  const recent = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, RECENT)
  const first = profile?.name.trim().split(/\s+/)[0]
  const section = 'mb-2.5 mt-7 text-[15px] font-semibold'

  return (
    <div className="mx-auto max-w-6xl pt-2">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">{first ? t('home.hello', { name: first }) : t('home.helloAnon')}</h1>
        {projects.length > 0 && <span className="text-sm text-muted">{t('home.projectCount', { count: projects.length })}</span>}
      </div>

      {recent.length > 0 ? (
        <section aria-labelledby="home-recent">
          <h2 id="home-recent" className={section}>{t('home.recent')}</h2>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3.5">
            {recent.map((ws) => (
              <Link key={ws.id} to={`/p/${ws.id}`} className="overflow-hidden rounded-lg border border-border bg-card hover:border-border-strong">
                <div className="flex h-[112px] items-center justify-center border-b border-border bg-chip px-3">
                  <WiringSketch ws={ws} />
                </div>
                <div className="px-3.5 py-3">
                  <div className="font-semibold"><Led state={setupStatus(ws).overall} label={ws.name} truncate /></div>
                  <div className="mt-1 text-xs text-muted">{relativeTime(ws.updatedAt)}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">{equipmentSummary(ws).map((s) => <Chip key={s}>{s}</Chip>)}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : (
        <div className="mt-6 flex gap-2">
          <Link to="/new" className="rounded-md bg-accent px-4 py-2.5 text-sm font-semibold text-accent-ink">{t('sidebar.newProject')}</Link>
          <Link to="/blank" className="rounded-md border border-border-strong bg-card px-4 py-2.5 text-sm">{t('sidebar.openBlank')}</Link>
        </div>
      )}

      <section aria-labelledby="home-devices">
        <h2 id="home-devices" className={section}>{t('home.devices')}</h2>
        {DEVICE_GROUPS.map((cat) => (
          <div key={cat} role="group" aria-labelledby={`home-devices-${cat}`} className="mb-4">
            <h3 id={`home-devices-${cat}`} className="mb-1.5 text-xs text-muted">{t(`equipment.category.${cat}`)}</h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2.5">
              {CATALOG.filter((d) => d.category === cat && !isStageType(d.type)).map((d) => (
                <button
                  key={d.type}
                  type="button"
                  onClick={() => { openBlankWith(d.type); navigate('/blank') }}
                  className="flex flex-col items-center gap-1.5 rounded-lg border border-border bg-card px-2 py-3 text-xs hover:border-border-strong"
                >
                  <DeviceIcon category={d.category} type={d.type} />
                  <span>{d.name}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  )
}
