import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { catalogByName, CONTROL_TYPE, deviceType, findDeviceType, type Category } from '../domain/catalog'
import { addDevice, isRequiredSplitter, limitFor, removeDevice, SOON_SOURCES, SOURCE_KINDS, toggleSource, type Device, type Workspace } from '../domain/workspace'
import { rioLines } from '../domain/status'
import { usePanel } from '../state/PanelProvider'
import { Led } from '../ui/Led'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { useLimitText } from './limitText'
import { UploadList } from './UploadList'
import { DawGuide } from './DawGuide'

type Step = 'mixer' | 'source' | 'stage'
/**
 * Yukarıdan aşağı kurulum sırası (Mert, 9 Aralık 2026): mikser, ses kaynağı, stage box / splitter. Hoparlör, wedge
 * ve IEM artık yalnız Sahne sekmesinde eklenir (sahne tasarımı §6.1, 13 Aralık 2026).
 */
const STEPS: { step: Step; categories: Category[] }[] = [
  { step: 'mixer', categories: ['mixer'] },
  { step: 'source', categories: [] },
  { step: 'stage', categories: ['stagebox', 'splitter'] },
]

/**
 * `optional`: açmak için gerekmeyen adım (stage box ve splitter); kesik çerçeveli, numarası kesik dairede.
 * `warn`: açılmak istendi ama bu adım eksik; kırmızı çerçeve.
 */
function StepCard({ n, step, done, warn, optional = false, children }: { n: number; step: Step; done: boolean; warn: boolean; optional?: boolean; children: ReactNode }) {
  const { t } = useTranslation()
  const edge = warn ? 'border-danger' : optional ? 'border-dashed border-border-strong' : 'border-border'
  return (
    <section aria-label={t(`setup.${step}`)} className={`rounded-lg border bg-card p-4 ${edge}`}>
      <h2 className="mb-3 flex items-center gap-2.5 text-[15px] font-semibold">
        <span aria-hidden className={`grid size-6 flex-none place-items-center rounded-full text-xs ${done ? 'bg-accent text-accent-ink' : `border text-muted ${optional ? 'border-dashed border-border-strong' : 'border-field-border'}`}`}>{done ? '✓' : n}</span>
        {t(`setup.${step}`)}
      </h2>
      {children}
    </section>
  )
}

/** Kategorinin türleri; DM7 eklenince hemen altına DM7 Control de gelir. */
const typesOf = (cat: Category, ws: Workspace) =>
  catalogByName(cat).flatMap((d) => (d.type === 'dm7' && ws.devices.some((x) => x.type === 'dm7') ? [d, deviceType(CONTROL_TYPE)] : [d]))

/** Açmak için eksik olanlar: mikser ve ses kaynağı (Sessiz de seçimdir). */
export function missingSteps(ws: Workspace): Step[] {
  const out: Step[] = []
  if (!ws.devices.some((d) => findDeviceType(d.type)?.category === 'mixer')) out.push('mixer')
  if (ws.sources.length === 0) out.push('source')
  return out
}

/**
 * Projenin kurulumu, yukarıdan aşağı: 1 mikser, 2 ses kaynağı, 3 stage box ve splitter.
 * Her cihazın yanında "+" ve kaç tane eklendiği (×2, "−" sonuncuyu çıkarır); adlar sekmelerde değişir.
 * `warn`: açılmak istendi ama eksik var; eksik adımlar kırmızı çerçeveli.
 */
export function SetupSteps({ ws, warn = false }: { ws: Workspace; warn?: boolean }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const limitText = useLimitText()
  const [removing, setRemoving] = useState<Device | null>(null)
  const hasMixer = ws.devices.some((d) => findDeviceType(d.type)?.category === 'mixer')
  const missing = missingSteps(ws)
  const add = (type: string) => update(ws.id, (w) => {
    const r = addDevice(w, type)
    return r.ok ? r.ws : w
  })
  // kablosu olan cihaz sorularak çıkar (kabloları da gider)
  const removeOne = (d: Device) => {
    if (cableCount(d) > 0) setRemoving(d)
    else update(ws.id, (w) => removeDevice(w, d.id))
  }
  const cableCount = (d: Device) => ws.cables.filter((c) => c.from.startsWith(`${d.id}:`) || c.to.startsWith(`${d.id}:`)).length
  const done: Record<Step, boolean> = {
    mixer: hasMixer,
    source: ws.sources.length > 0,
    stage: ws.devices.some((d) => ['stagebox', 'splitter'].includes(findDeviceType(d.type)?.category ?? '')),
  }

  return (
    <div className="flex flex-col gap-3">
      {STEPS.map(({ step, categories }, i) => (
        <StepCard key={step} n={i + 1} step={step} done={done[step]} warn={warn && missing.includes(step)} optional={step === 'stage'}>
          {step === 'source' ? (
            <>
            <div role="group" aria-label={t('source.title')} className="flex flex-wrap gap-2">
              {SOURCE_KINDS.map((k) => {
                const on = ws.sources.includes(k)
                const soon = SOON_SOURCES.includes(k)
                return (
                  <button key={k} type="button" aria-pressed={on} disabled={soon} onClick={() => update(ws.id, (w) => toggleSource(w, k))}
                    className={`min-h-10 rounded-md border px-3.5 text-sm transition ${k === 'silent' ? 'sm:ml-auto' : ''} ${soon ? 'inline-flex cursor-not-allowed items-center gap-2 border-border bg-card text-muted' : on ? 'border-accent bg-accent font-semibold text-accent-ink' : 'border-border-strong bg-card text-ink hover:bg-hover'}`}>
                    {t(`source.${k}`)}
                    {soon && <span className="rounded border border-border px-1.5 text-xs">{t('source.soon')}</span>}
                  </button>
                )
              })}
            </div>
            {ws.sources.includes('upload') && <UploadList ws={ws} />}
            {ws.sources.includes('daw') && <div className="mt-3"><DawGuide /></div>}
            </>
          ) : (
            <div className={`grid grid-cols-1 gap-x-8 gap-y-3 ${categories.length > 1 ? 'md:grid-cols-2' : ''}`}>
              {categories.map((cat) => (
                <div key={cat}>
                  {categories.length > 1 && <h3 className="mb-1 text-xs text-muted">{t(`equipment.category.${cat}`)}</h3>}
                  <ul className="flex flex-col gap-1.5">
                    {typesOf(cat, ws).map((d) => {
                      const limit = limitFor(ws, d.type)
                      const added = ws.devices.filter((x) => x.type === d.type)
                      return (
                        <li key={d.type} className="flex flex-col gap-1 text-sm">
                          <div className="flex items-center gap-2">
                            <Button aria-label={t('equipment.add', { name: d.name })} disabled={!!limit} onClick={() => add(d.type)} size="sm">+</Button>
                            <span className={added.length ? 'font-medium' : ''}>{d.name}</span>
                            {added.length > 0 && <span className="text-xs tabular-nums text-muted">×{added.length}</span>}
                            {limit && <span className="text-xs text-muted">{limitText(d.type, limit)}</span>}
                          </div>
                          {added.length > 0 && (
                            <div className="ml-11 flex flex-wrap gap-1.5">
                              {added.map((x) => {
                                // CL5 (Rio) + X32: the last splitter stays (workspace.ts needsSplitter)
                                const required = isRequiredSplitter(ws, x.id)
                                return (
                                  <span key={x.id} className="inline-flex items-center gap-1 rounded bg-chip py-0.5 pl-2 pr-0.5 text-xs">
                                    {x.label}
                                    {required ? <span className="px-1.5 text-muted">{t('equipment.required')}</span> : (
                                      <button type="button" aria-label={t('equipment.remove', { name: x.label })} title={t('equipment.remove', { name: x.label })} onClick={() => removeOne(x)}
                                        className="grid size-8 place-items-center rounded text-muted hover:bg-hover hover:text-danger phone:size-9">✕</button>
                                    )}
                                  </span>
                                )
                              })}
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              ))}
              {categories.includes('stagebox') && rioLines(ws).map((l) => (
                <p key={l.msg.key} className="text-sm md:col-span-2"><Led state={l.led} label={t(l.msg.key, l.msg.params ?? {})} /></p>
              ))}
            </div>
          )}
        </StepCard>
      ))}

      {removing && (
        <Dialog
          title={t('equipment.removeTitle', { name: removing.label })}
          onClose={() => setRemoving(null)}
          actions={
            <>
              <Button onClick={() => setRemoving(null)}>{t('common.cancel')}</Button>
              <Button variant="danger" onClick={() => { update(ws.id, (w) => removeDevice(w, removing.id)); setRemoving(null) }}>{t('common.remove')}</Button>
            </>
          }
        >
          {cableCount(removing) > 0 && t('equipment.removeCables', { count: cableCount(removing) })}
        </Dialog>
      )}
    </div>
  )
}
