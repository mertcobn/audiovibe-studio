// DANTE INPUT PATCH, I/O device OUTPUT PATCH and PORT SELECT windows (RM p155-156).

import { produce } from 'immer'
import { danteSourceLabel, deviceNumber, pressDanteInput, setDeviceOutput, autoSetup } from '../../../model/dante'
import { DANTE_CHANNELS } from '../../../model/patch'
import type { Popup } from '../../../model/surface'
import { useStore } from '../../store'
import { useState } from 'react'
import { CategoryList, ConfirmDialog, PortButton, Window } from './Window'
import { LibraryWindow } from './LibraryWindow'
import { closeProcLibrary, openProcLibrary } from './libraryActions'
import { deepCopy } from '../../../model/clone'

/** Dante network patching is device/network state, not scene data: no scene "E". */
function editDante(fn: (d: ReturnType<typeof useStore.getState>['console']['dante']) => void) {
  useStore.setState((st) => ({ console: produce(st.console, (c) => fn(c.dante)) }))
}

function PatchCell({ title, label, sub, onPress }: { title: string; label: string; sub?: string; onPress: () => void }) {
  return (
    <div className="dp-cell">
      <div className="dp-title">{title}</div>
      <button type="button" className="dp-btn" onClick={onPress}>
        <span>{label}</span>
        {sub && <small>{sub}</small>}
        <span className="sb-popup" />
      </button>
    </div>
  )
}

export function DanteInputPatchWindow() {
  const [confirm, setConfirm] = useState(false)
  const dante = useStore((s) => s.console.dante)
  const ps = useStore((s) => s.surface.portSelect)
  const popup = useStore((s) => s.surface.popup)
  const { editSurface } = useStore.getState()
  return (
    <Window
      title="DANTE INPUT PATCH ( From Network ➡ To Console)"
      blue
      titleExtra={
        <>
          <button type="button" className="win-tool" onClick={() => openProcLibrary('danteIn')}>
            LIBRARY
          </button>
          {/* AUTO SETUP asks for confirmation first (RM p155) */}
          <button type="button" className="win-tool" onClick={() => setConfirm(true)}>
            AUTO
            <br />
            SETUP
          </button>
        </>
      }
    >
      <div className="dp-grid">
        {Array.from({ length: DANTE_CHANNELS }, (_, i) => {
          const src = dante.inputPatch[i]
          return (
            <PatchCell
              key={i}
              title={`DANTE${i + 1}`}
              label={danteSourceLabel(src)}
              sub={src ? String(src.ch) : undefined} // no Dante channel label set: shows the channel number (RM p155)
              onPress={() => editSurface((s) => void (s.portSelect = { target: { kind: 'danteIn', ch: i + 1 }, category: -1 }))}
            />
          )
        })}
      </div>
      {ps && <PortSelectWindow />}
      {popup?.kind === 'DANTE_INPUT_PATCH' && popup.lib && (
        // DANTE INPUT PATCH LIBRARY (RM p155 1): store / recall the 64 input patches
        <LibraryWindow
          kind="danteIn"
          ui={popup.lib}
          id="CH1"
          targets={[]}
          single
          snapshot={() => deepCopy(useStore.getState().console.dante.inputPatch)}
          canRecall={() => true}
          recall={(e) => editDante((d) => void (d.inputPatch = deepCopy(e.data as typeof d.inputPatch)))}
          onClose={closeProcLibrary}
        />
      )}
      {confirm && (
        <ConfirmDialog
          message="Patch automatically according to the I/O device list?" // TODO(verify): exact dialog text
          onOk={() => {
            editDante(autoSetup)
            setConfirm(false)
          }}
          onCancel={() => setConfirm(false)}
        />
      )}
    </Window>
  )
}

export function IoOutputPatchWindow() {
  const popup = useStore((s) => s.surface.popup) as Extract<Popup, { kind: 'IO_OUTPUT_PATCH' }>
  const c = useStore((s) => s.console)
  const ps = useStore((s) => s.surface.portSelect)
  const { editSurface } = useStore.getState()
  const dev = c.dante.devices.find((d) => d.id === popup.device)!
  const outs = c.dante.outputPatch[dev.id]
  const label = (o: number | null) => (o === null ? '----' : `DANTE${o}`)
  const sub = (o: number | null) => {
    if (o === null) return undefined
    const src = c.patch.output[`DANTE${o}`]
    return src ? (c.channels[src]?.name ?? src) : undefined
  }
  const open = (jack: number) => () => editSurface((s) => void (s.portSelect = { target: { kind: 'ioOut', device: dev.id, jack }, category: -1 }))
  return (
    <Window title={`I/O DEVICE #${dev.id} [OUTPUT PATCH]`}>
      <div className="op-patch">
        <div className="op-patch-title">
          I/O DEVICE #{dev.id} ({danteSourceLabel({ device: dev.id, ch: 1 }).slice(0, 4)}) [{dev.model}]
        </div>
        <div className="op-patch-grid">
          {outs.slice(0, 16).map((o, i) => (
            <PatchCell key={i} title={`OUTPUT${i + 1}`} label={label(o)} sub={sub(o)} onPress={open(i + 1)} />
          ))}
        </div>
        <div className="op-patch-grid aes">
          {outs.slice(16).map((o, i) => (
            <PatchCell key={i} title={`AES/EBU${i + 1}`} label={label(o)} sub={sub(o)} onPress={open(17 + i)} />
          ))}
        </div>
      </div>
      {ps && <PortSelectWindow />}
    </Window>
  )
}

/** PORT SELECT (RM p155): device list on the left, ports of that device on the right. */
function PortSelectWindow() {
  const ps = useStore((s) => s.surface.portSelect)!
  const c = useStore((s) => s.console)
  const { editSurface } = useStore.getState()
  const devices = c.dante.devices
  const close = () => editSurface((s) => void (s.portSelect = null))

  if (ps.target.kind === 'danteIn') {
    const ch = ps.target.ch
    const cur = c.dante.inputPatch[ch - 1]
    const auto = Math.max(0, devices.findIndex((d) => cur && d.id === cur.device))
    const catIdx = ps.category < 0 ? auto : ps.category
    const dev = devices[catIdx]
    const step = (d: number) =>
      editSurface((s) => void (s.portSelect = { target: { kind: 'danteIn', ch: ((ch - 1 + d + DANTE_CHANNELS) % DANTE_CHANNELS) + 1 }, category: catIdx }))
    return (
      <PortSelectFrame
        current={danteSourceLabel(cur)}
        currentOn={!!cur}
        name={`DANTE ${ch}`}
        onStep={step}
        categories={[...devices.map((d) => `#${deviceNumber(d.id)} ${danteSourceLabel({ device: d.id, ch: 1 }).slice(0, 4)}\n${d.model}`), `#${devices.length + 1} ----`]}
        category={catIdx}
        onCategory={(i) => editSurface((s) => void (s.portSelect = { ...s.portSelect!, category: i }))}
        onClose={close}
      >
        {dev &&
          Array.from({ length: dev.inputs }, (_, i) => {
            const on = !!cur && cur.device === dev.id && cur.ch === i + 1
            return <PortButton key={i} top="IN" bottom={String(i + 1).padStart(3, '0')} on={on} onPress={() => editDante((d) => pressDanteInput(d, ch, { device: dev.id, ch: i + 1 }))} />
          })}
      </PortSelectFrame>
    )
  }

  // I/O device output jack ← console Dante output
  if (ps.target.kind !== 'ioOut') return null
  const { device, jack } = ps.target
  const cur = c.dante.outputPatch[device][jack - 1]
  const cats = ['DANTE 1-32', 'DANTE 33-64'] // TODO(verify): category names in this PORT SELECT
  const catIdx = ps.category < 0 ? (cur !== null && cur > 32 ? 1 : 0) : ps.category
  const jacks = c.dante.outputPatch[device].length
  const step = (d: number) =>
    editSurface((s) => void (s.portSelect = { target: { kind: 'ioOut', device, jack: ((jack - 1 + d + jacks) % jacks) + 1 }, category: catIdx }))
  return (
    <PortSelectFrame
      current={cur === null ? '----' : `DANTE${cur}`}
      currentOn={cur !== null}
      name={jack <= 16 ? `OUTPUT ${jack}` : `AES/EBU ${jack - 16}`}
      onStep={step}
      categories={cats}
      category={catIdx}
      onCategory={(i) => editSurface((s) => void (s.portSelect = { ...s.portSelect!, category: i }))}
      onClose={close}
    >
      {Array.from({ length: 32 }, (_, i) => {
        const n = catIdx * 32 + i + 1
        const src = c.patch.output[`DANTE${n}`]
        return (
          <PortButton
            key={n}
            top="DANTE"
            bottom={String(n)}
            sub={src ? (c.channels[src]?.name ?? src) : '----'}
            on={cur === n}
            onPress={() => editDante((d) => setDeviceOutput(d, device, jack, cur === n ? null : n))}
          />
        )
      })}
    </PortSelectFrame>
  )
}

export function PortSelectFrame(props: {
  /** Window title: PORT SELECT, or CH SELECT for the recorder (RM p174). */
  title?: string
  current: string
  currentOn: boolean
  name: string
  onStep: (d: number) => void
  categories: string[]
  category: number
  onCategory: (i: number) => void
  onClose: () => void
  children: React.ReactNode
}) {
  return (
    <div className="ch-select">
      <div className="chs-title">{props.title ?? 'PORT SELECT'}</div>
      <div className="chs-help">
        <span className="chs-q">?</span> Select candidate.
      </div>
      <div className="chs-top">
        <PortButton top={props.current} bottom="" on={props.currentOn} />
        <span className="pn-arrow">▶</span>
        <div className="pn-step">
          <button type="button" className="sb step" onClick={() => props.onStep(-1)}>
            –
          </button>
          <div className="chs-port">{props.name}</div>
          <button type="button" className="sb step" onClick={() => props.onStep(1)}>
            +
          </button>
        </div>
      </div>
      <div className="pn-select">
        <CategoryList
          items={props.categories.map((l) => (
            <span key={l} style={{ whiteSpace: 'pre-line' }}>
              {l}
            </span>
          ))}
          selected={props.category}
          onSelect={props.onCategory}
        />
        <div className="port-grid">{props.children}</div>
      </div>
      <button type="button" className="chs-close" onClick={props.onClose}>
        CLOSE
      </button>
    </div>
  )
}
