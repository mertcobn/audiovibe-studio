import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { catalogByName, type Category } from '../domain/catalog'
import { isStageType } from '../domain/stage'
import { setupStatus } from '../domain/status'
import { addDevice } from '../domain/workspace'
import { usePanel } from '../state/PanelProvider'
import { useSession } from '../state/session'
import { Chip } from '../ui/Chip'
import { DeviceIcon } from '../ui/DeviceIcon'
import { Led } from '../ui/Led'
import { equipmentSummary, exactTime, relativeTime } from './useWorkspace'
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
  const createProject = usePanel((s) => s.createProject)
  const update = usePanel((s) => s.update)
  const [all, setAll] = useState(false)
  const projects = workspaces.filter((w) => w.kind === 'project')
  const sorted = [...projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  const recent = all ? sorted : sorted.slice(0, RECENT)
  // Bir cihazla başlamak yeni bir proje açar (kendiliğinden kaydedilir); kaynak seçilmeden açılmadığı için kuruluma gider.
  const startWith = async (type: string, name: string) => {
    const ws = await createProject(name)
    update(ws.id, (w) => { const r = addDevice(w, type); return r.ok ? r.ws : w })
    navigate(`/p/${ws.id}/equipment`)
  }
  const first = profile?.name.trim().split(/\s+/)[0]
  const section = 'mb-2.5 mt-7 text-[15px] font-semibold'

  return (
    <div className="mx-auto max-w-6xl pt-2">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="text-2xl font-semibold">{first ? t('home.hello', { name: first }) : t('home.helloAnon')}</h1>
        {projects.length > 0 && <span className="text-sm text-muted">{t('home.projectCount', { count: projects.length })}</span>}
      </div>

      <div className="mt-5 flex flex-wrap gap-2.5">
        <StartLink to="/new" primary label={t('sidebar.newProject')} note={t('home.newProjectNote')} />
        <StartLink to="/blank" label={t('sidebar.openBlank')} note={t('home.blankNote')} />
      </div>

      {recent.length > 0 && (
        <section aria-labelledby="home-recent">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="home-recent" className={section}>{t(all ? 'home.all' : 'home.recent')}</h2>
            {projects.length > RECENT && (
              <button type="button" onClick={() => setAll((a) => !a)} className="rounded px-1 text-sm text-ink-soft underline-offset-2 hover:text-ink hover:underline">
                {all ? t('home.fewer') : t('home.showAll', { count: projects.length })}
              </button>
            )}
          </div>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-3.5">
            {recent.map((ws) => (
              <Link key={ws.id} to={`/p/${ws.id}`} className="overflow-hidden rounded-lg border border-border bg-card hover:border-muted">
                <div className="flex h-[112px] items-center justify-center border-b border-border bg-chip px-3">
                  <WiringSketch ws={ws} />
                </div>
                <div className="px-3.5 py-3">
                  <div className="font-semibold"><Led state={setupStatus(ws).overall} label={ws.name} truncate /></div>
                  <div className="mt-1 text-xs text-muted" title={exactTime(ws.updatedAt)}>{relativeTime(ws.updatedAt)}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5">{equipmentSummary(ws).map((s) => <Chip key={s}>{s}</Chip>)}</div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="home-devices">
        <h2 id="home-devices" className={section}>{t('home.devices')}</h2>
        {DEVICE_GROUPS.map((cat) => (
          <div key={cat} role="group" aria-labelledby={`home-devices-${cat}`} className="mb-4">
            <h3 id={`home-devices-${cat}`} className="mb-1.5 text-xs text-muted">{t(`equipment.category.${cat}`)}</h3>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-2.5">
              {catalogByName(cat).filter((d) => !isStageType(d.type)).map((d) => (
                <button
                  key={d.type}
                  type="button"
                  onClick={() => void startWith(d.type, d.name)}
                  className="flex flex-col items-center gap-2.5 rounded-lg border border-border bg-card px-3 pb-3 pt-4 text-[13px] hover:border-muted hover:bg-hover"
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

function StartLink({ to, label, note, primary = false }: { to: string; label: string; note: string; primary?: boolean }) {
  const id = useId()
  return (
    <Link to={to} aria-label={label} aria-describedby={id}
      className={`flex min-w-52 flex-col gap-0.5 rounded-md border px-4 py-2.5 phone:min-w-0 phone:flex-1 ${primary ? 'border-accent bg-accent text-accent-ink hover:opacity-90' : 'border-border-strong bg-card text-ink hover:bg-hover'}`}>
      <span className="text-sm font-semibold">{label}</span>
      <span id={id} className={`text-xs ${primary ? 'opacity-75' : 'text-muted'}`}>{note}</span>
    </Link>
  )
}
