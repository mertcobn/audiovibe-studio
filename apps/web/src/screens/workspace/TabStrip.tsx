import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { mixerRole } from '../../domain/listen'
import { isStageType } from '../../domain/stage'
import { moveDevice, renameDevice, type Workspace } from '../../domain/workspace'
import { usePanel } from '../../state/PanelProvider'
import { fullscreenElement, keyBelongsToControl } from '../../ui/fullscreen'
import { Led } from '../../ui/Led'
import { moveInMenu } from '../../ui/Menu'
import { deviceLed } from './DeviceTab'

const ADD = 'add'
/** Sahne sekmesi (sahne tasarımı): hep ilk sırada; hoparlör, wedge ve IEM'in kendi sekmesi yok. */
export const STAGE_TAB = 'stage'
const DRAG_TYPE = 'application/x-audiovibe-tab'

/**
 * Cihaz sekmeleri: sürükleyerek sırala, sağ tıkla adını değiştir ya da taşı; tekerlekle yatay kaydır.
 * Klavye: ← → sekmeler arasında (Home/End baş ve son), Alt + ← → cihazı taşır, F2 adını değiştirir,
 * menü tuşu ya da Shift + F10 sekme menüsünü açar.
 */
export function TabStrip({ ws, tab, onSelect }: { ws: Workspace; tab: string; onSelect: (id: string) => void }) {
  const { t } = useTranslation()
  const update = usePanel((s) => s.update)
  const [menu, setMenu] = useState<{ id: string; x: number; y: number } | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!menu) return
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus()
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== 'Escape') return
      if (e instanceof MouseEvent && menuRef.current?.contains(e.target as Node)) return
      setMenu(null)
    }
    window.addEventListener('mousedown', close)
    window.addEventListener('keydown', close)
    window.addEventListener('blur', close)
    return () => {
      window.removeEventListener('mousedown', close)
      window.removeEventListener('keydown', close)
      window.removeEventListener('blur', close)
    }
  }, [menu])

  const index = (id: string) => ws.devices.findIndex((d) => d.id === id)
  const move = (id: string, to: number) => update(ws.id, (w) => moveDevice(w, id, to))
  // seçili sekmenin üstünde ince turkuaz çizgi (üçüncü renk, az kullanılır)
  const tabClass = (on: boolean) =>
    `-mb-px flex max-w-56 flex-none items-center rounded-t-md border px-3 py-2 text-[13px] ${on ? 'border-border border-b-bg bg-bg font-semibold shadow-[inset_0_2px_0_var(--teal)]' : 'border-transparent text-ink-soft hover:bg-hover'}`
  const devices = ws.devices.filter((d) => !isStageType(d.type))
  const order = [STAGE_TAB, ...devices.map((d) => d.id), ADD]
  const list = useRef<HTMLDivElement>(null)
  const focusTab = (id: string) => requestAnimationFrame(() => list.current?.querySelector<HTMLElement>(`[data-tab="${CSS.escape(id)}"]`)?.focus())
  const onKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-tab]')?.dataset.tab
    if (!id || (e.target as HTMLElement).tagName === 'INPUT') return
    const at = order.indexOf(id)
    const isDevice = devices.some((d) => d.id === id)
    if (e.altKey && isDevice && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault()
      move(id, index(id) + (e.key === 'ArrowRight' ? 1 : -1))
      focusTab(id)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'Home' || e.key === 'End') {
      e.preventDefault()
      const next = order[e.key === 'Home' ? 0 : e.key === 'End' ? order.length - 1 : (at + (e.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length]
      onSelect(next)
      focusTab(next)
    } else if (e.key === 'F2' && isDevice) {
      e.preventDefault()
      setEditing(id)
    }
  }
  const roving = (id: string) => (tab === id || (!order.includes(tab) && id === STAGE_TAB) ? 0 : -1)

  return (
    <>
      <div ref={list} role="tablist" aria-label={t('workspace.tabs')} onKeyDown={onKey}
        onWheel={(e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY }}
        className="flex gap-1 overflow-x-auto border-b border-border">
        {/* Sahne bir cihaz değil (Mert, 13 Aralık 2026: "bir ekipman gibi kalmış"): kendi simgesiyle, çerçeveli, cihazlardan bir çizgiyle ayrı */}
        <button type="button" role="tab" aria-selected={tab === STAGE_TAB} onClick={() => onSelect(STAGE_TAB)} data-stage-tab="" data-tab={STAGE_TAB} tabIndex={roving(STAGE_TAB)}
          className={`mb-1.5 mr-1 flex flex-none items-center gap-2 rounded-md border px-3.5 py-1.5 text-[13px] font-semibold ${tab === STAGE_TAB ? 'border-accent bg-accent text-accent-ink' : 'border-border-strong bg-card text-ink hover:bg-hover'}`}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 17h20M4 17v3M20 17v3M6 13l1.5-6h3L12 13M13.5 13l1.5-4h3l1.5 4" />
            <path d="M2 13h20v4H2z" />
          </svg>
          {t('stage.tab')}
        </button>
        <span aria-hidden="true" className="mb-1.5 mr-1 w-px flex-none self-stretch bg-border-strong" />
        {devices.map((d) =>
          editing === d.id ? (
            <TabNameInput key={d.id} initial={d.label} label={t('workspace.tabName')}
              onDone={(name) => { if (name !== null) update(ws.id, (w) => renameDevice(w, d.id, name)); setEditing(null); focusTab(d.id) }} />
          ) : (
            <button key={d.id} type="button" role="tab" aria-selected={tab === d.id} draggable data-tab={d.id} tabIndex={roving(d.id)}
              onClick={() => onSelect(d.id)}
              onContextMenu={(e) => {
                e.preventDefault()
                // klavyeden açılınca (menü tuşu) fare konumu yok: sekmenin altında açılır
                const r = e.currentTarget.getBoundingClientRect()
                const fromKeys = e.clientX === 0 && e.clientY === 0
                setMenu({ id: d.id, x: fromKeys ? r.left : e.clientX, y: fromKeys ? r.bottom + 4 : e.clientY })
              }}
              onDragStart={(e) => { e.dataTransfer.setData(DRAG_TYPE, d.id); e.dataTransfer.effectAllowed = 'move' }}
              onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOverId(d.id) }}
              onDragLeave={() => setOverId((o) => (o === d.id ? null : o))}
              onDrop={(e) => {
                e.preventDefault()
                setOverId(null)
                const id = e.dataTransfer.getData(DRAG_TYPE)
                if (id && id !== d.id) move(id, index(d.id))
              }}
              onDragEnd={() => setOverId(null)}
              className={`${tabClass(tab === d.id)} ${overId === d.id ? 'ring-1 ring-ink' : ''}`}>
              <Led state={deviceLed(ws, d)} label={d.label} truncate />
              {mixerRole(ws, d.id) && <span aria-hidden="true" className="ml-1.5 text-[11px] font-semibold text-muted">{t(`listen.${mixerRole(ws, d.id)}`)}</span>}
            </button>
          ),
        )}
        <button type="button" role="tab" aria-selected={tab === ADD} onClick={() => onSelect(ADD)} data-tab={ADD} tabIndex={roving(ADD)}
          className={`mb-1.5 ml-1 flex-none rounded-md border px-3 py-1.5 text-[13px] ${tab === ADD ? 'border-accent bg-accent font-semibold text-accent-ink' : 'border-dashed border-muted text-ink hover:bg-hover'}`}>
          {t('workspace.addTab')}
        </button>
      </div>

      {menu && (
        <div ref={menuRef} role="menu" aria-label={t('workspace.tabMenu')} style={{ left: menu.x, top: menu.y }}
          onKeyDown={(e) => { if (e.key === 'Tab') { e.preventDefault(); setMenu(null); focusTab(menu.id) } else moveInMenu(e, menuRef.current) }}
          className="fixed z-50 flex min-w-44 flex-col rounded-md border border-border-strong bg-card py-1 text-sm shadow-lg">
          {[
            { label: t('workspace.renameTab'), run: () => setEditing(menu.id), disabled: false },
            { label: t('workspace.moveLeft'), run: () => move(menu.id, index(menu.id) - 1), disabled: index(menu.id) <= 0 },
            { label: t('workspace.moveRight'), run: () => move(menu.id, index(menu.id) + 1), disabled: index(menu.id) >= ws.devices.length - 1 },
          ].map((item) => (
            <button key={item.label} type="button" role="menuitem" disabled={item.disabled}
              onClick={() => { const id = menu.id; setMenu(null); item.run(); focusTab(id) }}
              className="px-3 py-1.5 text-left hover:bg-hover focus-visible:bg-hover disabled:opacity-40 disabled:hover:bg-transparent">
              {item.label}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

function TabNameInput({ initial, label, onDone }: { initial: string; label: string; onDone: (name: string | null) => void }) {
  const [value, setValue] = useState(initial)
  const done = useRef(false)
  const finish = (name: string | null) => {
    if (done.current) return
    done.current = true
    onDone(name)
  }
  return (
    <input autoFocus aria-label={label} value={value} maxLength={40}
      onChange={(e) => setValue(e.target.value)}
      onFocus={(e) => e.currentTarget.select()}
      onBlur={() => finish(value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish(value)
        if (e.key === 'Escape') finish(null)
      }}
      className="-mb-px w-44 flex-none rounded-t-md border border-border bg-card px-3 py-2 text-[13px] font-semibold" />
  )
}

/**
 * Tam ekrandayken sağ/sol ok tuşu sekmeler arasında gezer (Mert, 13 Aralık 2026); sondan başa döner, "+ Cihaz"
 * atlanır. Fader, knob, yazı alanı ya da tuşu kendisi kullanan bir panel (Rio ön paneli) odaktaysa ok onlarındır.
 */
export function FullscreenTabKeys({ host, order, tab, onSelect }: {
  host: RefObject<HTMLElement | null>; order: string[]; tab: string; onSelect: (id: string) => void
}) {
  const now = useRef({ order, tab, onSelect })
  now.current = { order, tab, onSelect }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      if (!host.current || fullscreenElement() !== host.current || keyBelongsToControl(e)) return
      const { order, tab, onSelect } = now.current
      if (order.length < 2) return
      const at = Math.max(0, order.indexOf(tab))
      e.preventDefault()
      onSelect(order[(at + (e.key === 'ArrowRight' ? 1 : -1) + order.length) % order.length])
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [host])
  return null
}
