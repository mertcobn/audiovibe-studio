import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CATALOG, deviceType, findDeviceType, type Category } from '../domain/catalog'
import { addDevice, limitFor, removeDevice, renameDevice, SOURCE_KINDS, toggleSource, type Device, type Workspace } from '../domain/workspace'
import { usePanel } from '../state/PanelProvider'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'
import { useLimitText } from './limitText'

type Step = 'mixer' | 'source' | 'stage' | 'scene'
/** Yukarıdan aşağı kurulum sırası (Mert, 9 Aralık 2026): mikser, ses kaynağı, stage box / splitter, sahne. */
const STEPS: { step: Step; categories: Category[] }[] = [
  { step: 'mixer', categories: ['mixer'] },
  { step: 'source', categories: [] },
  { step: 'stage', categories: ['stagebox', 'splitter'] },
  { step: 'scene', categories: ['iem', 'speaker'] },
]

function DeviceRow({ device, ws, onRemove }: { device: Device; ws: Workspace; onRemove: () => void }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const [label, setLabel] = useState(device.label)
  useEffect(() => setLabel(device.label), [device.label])
  const commit = () => {
    if (label.trim() && label.trim() !== device.label) update(ws.id, (w) => renameDevice(w, device.id, label))
    else setLabel(device.label)
  }
  return (
    <li className="flex items-center gap-2 rounded-md border border-border bg-panel px-2.5 py-1">
      <input
        aria-label={t('equipment.rename', { name: device.label })}
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
        maxLength={40}
        className="min-w-0 flex-1 rounded bg-transparent px-1 py-1 text-sm outline-none hover:bg-hover focus:bg-card"
      />
      <span className="flex-none text-xs text-muted">{deviceType(device.type).name}</span>
      <button type="button" aria-label={t('equipment.remove', { name: device.label })} onClick={onRemove}
        className="grid size-7 flex-none place-items-center rounded text-muted hover:bg-hover hover:text-ink">✕</button>
    </li>
  )
}

function StepCard({ n, step, done, children }: { n: number; step: Step; done: boolean; children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <section aria-label={t(`setup.${step}`)} className="rounded-lg border border-border bg-card p-4">
      <h2 className="mb-3 flex items-center gap-2.5 text-[15px] font-semibold">
        <span aria-hidden className={`grid size-6 flex-none place-items-center rounded-full text-xs ${done ? 'bg-accent text-accent-ink' : 'border border-border-strong text-muted'}`}>{done ? '✓' : n}</span>
        {t(`setup.${step}`)}
      </h2>
      {children}
    </section>
  )
}

/**
 * Projenin kurulumu, yukarıdan aşağı: 1 mikser, 2 ses kaynağı, 3 stage box ve splitter, 4 sahne.
 * Mikser eklenmeden 3. ve 4. adıma cihaz eklenmez. Her adımda eklenenler hemen altında (ad, çıkar).
 */
export function SetupSteps({ ws }: { ws: Workspace }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const limitText = useLimitText()
  const [removing, setRemoving] = useState<Device | null>(null)
  const hasMixer = ws.devices.some((d) => findDeviceType(d.type)?.category === 'mixer')
  const add = (type: string) => update(ws.id, (w) => {
    const r = addDevice(w, type)
    return r.ok ? r.ws : w
  })
  const cableCount = (d: Device) => ws.cables.filter((c) => c.from.startsWith(`${d.id}:`) || c.to.startsWith(`${d.id}:`)).length
  const done: Record<Step, boolean> = {
    mixer: hasMixer,
    source: ws.sources.length > 0,
    stage: ws.devices.some((d) => ['stagebox', 'splitter'].includes(findDeviceType(d.type)?.category ?? '')),
    scene: ws.devices.some((d) => ['iem', 'speaker'].includes(findDeviceType(d.type)?.category ?? '')),
  }

  return (
    <div className="flex flex-col gap-3">
      {STEPS.map(({ step, categories }, i) => (
        <StepCard key={step} n={i + 1} step={step} done={done[step]}>
          {step === 'source' ? (
            <div role="group" aria-label={t('source.title')} className="flex flex-wrap gap-2">
              {SOURCE_KINDS.map((k) => {
                const on = ws.sources.includes(k)
                return (
                  <button key={k} type="button" aria-pressed={on} onClick={() => update(ws.id, (w) => toggleSource(w, k))}
                    className={`min-h-10 rounded-md border px-3.5 text-sm transition ${k === 'silent' ? 'sm:ml-auto' : ''} ${on ? 'border-accent bg-accent font-semibold text-accent-ink' : 'border-border-strong bg-card text-ink hover:bg-hover'}`}>
                    {t(`source.${k}`)}
                  </button>
                )
              })}
            </div>
          ) : (
            <div className={`grid grid-cols-1 gap-x-8 gap-y-3 ${categories.length > 1 ? 'md:grid-cols-2' : ''}`}>
              {categories.map((cat) => {
                const added = ws.devices.filter((d) => findDeviceType(d.type)?.category === cat)
                return (
                  <div key={cat}>
                    {categories.length > 1 && <h3 className="mb-1 text-xs text-muted">{t(`equipment.category.${cat}`)}</h3>}
                    <ul className="flex flex-col gap-0.5">
                      {CATALOG.filter((d) => d.category === cat).map((d) => {
                        const limit = limitFor(ws, d.type)
                        return (
                          <li key={d.type} className="flex items-center gap-2 py-0.5 text-sm">
                            <span className={`flex-1 ${cat !== 'mixer' && !hasMixer ? 'text-muted' : ''}`}>{d.name}</span>
                            {limit && <span className="text-xs text-muted">{limitText(d.type, limit)}</span>}
                            <Button aria-label={t('equipment.add', { name: d.name })} disabled={!!limit || (cat !== 'mixer' && !hasMixer)} onClick={() => add(d.type)} size="sm">+</Button>
                          </li>
                        )
                      })}
                    </ul>
                    {added.length > 0 && (
                      <ul className="mt-2 flex flex-col gap-1">
                        {added.map((d) => <DeviceRow key={d.id} device={d} ws={ws} onRemove={() => setRemoving(d)} />)}
                      </ul>
                    )}
                  </div>
                )
              })}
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
              <Button variant="primary" onClick={() => { update(ws.id, (w) => removeDevice(w, removing.id)); setRemoving(null) }}>{t('common.remove')}</Button>
            </>
          }
        >
          {cableCount(removing) > 0 && t('equipment.removeCables', { count: cableCount(removing) })}
        </Dialog>
      )}
    </div>
  )
}
