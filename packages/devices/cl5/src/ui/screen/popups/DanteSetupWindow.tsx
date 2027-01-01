// DANTE SETUP window (RM p226-234 screenshots): SETUP, DEVICE MOUNT and REMOTE HA ASSIGN pages,
// DEVICE SELECT and DANTE REMOTE HA SELECT windows. Edits need the DANTE permission (RM p195 7).

import { rebootNetwork, useNetwork } from '../../network'
import { useState, type ReactNode } from 'react'
import { useStore } from '../../store'
import { ConfirmDialog } from './Window'
import { Keyboard } from './Keyboard'
import { ScreenKnob } from '../widgets'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { applyKey, type TextEdit } from '../../textEdit'
import type { DeviceSelect, MountMode, Popup } from '../../../model/surface'
import type { DanteState } from '../../../model/dante'
import { DeviceEntry, DeviceThumb } from '../DeviceIcon'
import {
  deviceAt,
  freeUnitId,
  effectivePatchBy,
  haCandidates,
  isVirtual,
  LATENCIES,
  MOUNT_SLOTS,
  mountDevice,
  onlineDevices,
  REMOTE_HA_SLOTS,
  SUPPORTED_DEVICES,
  unitLabel,
  clashOf,
  consoleDeviceId,
  deviceKind,
  deviceNumber,
  type ConsoleId,
  type DanteSetupState,
} from '../../../model/danteSetup'

type DP = Extract<Popup, { kind: 'DANTE_SETUP' }>
const setP = (fn: (p: DP) => void) => useStore.getState().editPopup((p) => p.kind === 'DANTE_SETUP' && void fn(p))
const allowed = () => useStore.getState().permit((l) => l.system.DANTE)
// console memory, not scene data
const editSetup = (fn: (s: DanteSetupState) => void) => allowed() && useStore.getState().editMonitor((c) => void fn(c.system.danteSetup))
const editDante = (fn: (d: DanteState) => void) => allowed() && useStore.getState().editMonitor((c) => void fn(c.dante))

function Btn({ on, onPress, children, disabled, red }: { on?: boolean; onPress?: () => void; children: ReactNode; disabled?: boolean; red?: boolean }) {
  return (
    <button type="button" className={`mg-btn ds-btn ${on ? 'on' : ''} ${red ? 'red' : ''}`} disabled={disabled} onClick={onPress}>
      {children}
    </button>
  )
}

function SetupPage({ p }: { p: DP }) {
  const s = useStore((st) => st.console.system.danteSetup)
  const id = p.pending?.consoleId ?? s.consoleId
  const sec = p.pending?.secondary ?? s.secondary
  const change = (fn: (x: NonNullable<DP['pending']>) => void) => setP((x) => void ((x.pending ??= { consoleId: s.consoleId, secondary: s.secondary }), fn(x.pending)))
  const patchBy = effectivePatchBy(s)
  const up = !useNetwork((n) => n.rebooting)
  return (
    <div className="ds-setup">
      <div className="ds-status">
        SYSTEM SYNC
        <br />
        {/* the console runs and is in sync (RM p226 1). TODO(verify) */}
        <span className={`ds-led ${up ? 'on' : ''}`} /> <span className={`ds-led ${up ? 'on' : ''}`} />
      </div>
      <div className="ds-top">
        <div className="ds-box">
          <div className="mg-modetitle">CONSOLE ID</div>
          <div className="mg-pair">
            {(['OFF', 1, 2, 3, 4] as ConsoleId[]).map((v) => (
              // the changed button is red until APPLY (RM p228)
              <Btn key={v} on={id === v} red={!!p.pending && id === v && v !== s.consoleId} onPress={() => change((x) => void (x.consoleId = v))}>
                {v === 'OFF' ? 'OFF' : `#${v}`}
              </Btn>
            ))}
          </div>
        </div>
        <div className="ds-box">
          <div className="mg-modetitle">SECONDARY PORT</div>
          <div className="mg-pair">
            {(['DAISY CHAIN', 'REDUNDANT'] as const).map((v) => (
              <Btn key={v} on={sec === v} red={!!p.pending && sec === v && v !== s.secondary} onPress={() => change((x) => void (x.secondary = v))}>
                {v}
              </Btn>
            ))}
          </div>
        </div>
        <div className="ds-note">After changing this setup, Network Audio Module will be rebooted automatically, audio will mute for about 30 seconds.</div>
        <div className="ds-apply">
          <Btn disabled={!p.pending} onPress={() => setP((x) => void (x.pending = null))}>
            CANCEL
          </Btn>
          <Btn disabled={!p.pending} onPress={() => setP((x) => void (x.confirm = true))}>
            APPLY
          </Btn>
        </div>
      </div>
      <div className="ds-row">
        <div className="ds-box">
          <div className="mg-modetitle">DANTE PATCH BY</div>
          <div className="mg-pair">
            {(['THIS CONSOLE', 'DANTE CONTROLLER'] as const).map((v) => (
              <Btn key={v} on={patchBy === v} disabled={s.consoleId === 'OFF'} onPress={() => editSetup((x) => void (x.patchBy = v))}>
                {v.replace(' ', '\n')}
              </Btn>
            ))}
          </div>
        </div>
        <div className="ds-box">
          <div className="mg-modetitle">BIT</div>
          <div className="mg-pair">
            {([24, 32] as const).map((v) => (
              <Btn key={v} on={s.bit === v} onPress={() => editSetup((x) => void (x.bit = v))}>
                {v}
              </Btn>
            ))}
          </div>
        </div>
        <div className="ds-box">
          <div className="mg-modetitle">LATENCY (ms)</div>
          <div className="mg-pair">
            {LATENCIES.map((v) => (
              <Btn key={v} on={s.latency === v} onPress={() => editSetup((x) => void (x.latency = v))}>
                {v === 0.25 ? '0.25' : v.toFixed(1)}
              </Btn>
            ))}
          </div>
        </div>
      </div>
      <div className="ds-row">
        <div className="ds-box">
          <div className="mg-modetitle">PREFERRED MASTER</div>
          <Btn on={s.preferredMaster} onPress={() => editSetup((x) => void (x.preferredMaster = !x.preferredMaster))}>
            ON
          </Btn>
        </div>
        {/* latency guide (RM p226 screenshot, p228 table) */}
        <table className="ds-table">
          <tbody>
            <tr>
              <th>Latency</th>
              <th>Maximum Network Size</th>
              <th>Daisy Chain w/o Switches</th>
            </tr>
            {[
              ['0.25 ms', 'Gigabit network with one switches', 'Three devices'],
              ['0.5 ms', 'Gigabit network with three switches', 'Five devices'],
              ['1.0 ms', 'Gigabit network with eight switches', 'Ten devices'],
              ['2.0 ms', 'Gigabit network with eighteen switches', 'Twenty devices'],
              ['5.0 ms', 'Safe value', 'Safe value'],
            ].map((r) => (
              <tr key={r[0]}>
                {r.map((c, i) => (
                  <td key={i}>{c}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {p.confirm && (
        // TODO(verify): the confirmation text (RM p228 step 3)
        <ConfirmDialog
          message="Network Audio Module will be rebooted. Are you sure?"
          onCancel={() => setP((x) => void (x.confirm = false))}
          onOk={() => {
            const pend = p.pending!
            if (editSetup((x) => void ((x.consoleId = pend.consoleId), (x.secondary = pend.secondary))) !== false) rebootNetwork()
            setP((x) => void ((x.pending = null), (x.confirm = false)))
          }}
        />
      )}
    </div>
  )
}

function DeviceButton({ n, dante, setup, onPress, extra }: { n: number; dante: DanteState; setup: DanteSetupState; onPress: () => void; extra?: ReactNode }) {
  const dev = deviceAt(dante, n)
  return (
    <div className="ds-dev">
      <span className="io-num">#{n + 1}</span>
      <button type="button" className="ds-devbtn" onClick={onPress}>
        {dev ? (
          <>
            <DeviceEntry model={dev.model} label={dev.label ?? unitLabel(dev.id)} inputs={dev.inputs} outputs={dev.outputs} virtual={isVirtual(setup, dev)} clash={clashOf(dev.id)} />
          </>
        ) : (
          <div className="io-dev-empty">----</div>
        )}
        <span className="sb-popup" />
      </button>
      {extra}
    </div>
  )
}

function DeviceMountPage() {
  useNetwork((n) => n.online) // redraw when a Rio comes or goes
  const dante = useStore((s) => s.console.dante)
  const setup = useStore((s) => s.console.system.danteSetup)
  const open = (slot: number) => {
    const dev = deviceAt(dante, slot)
    const t = Math.max(0, SUPPORTED_DEVICES.findIndex((x) => x.model === (dev?.model ?? 'Rio3224-D')))
    const sel: DeviceSelect = { slot, mode: dev ? 'SUPPORTED DEVICE' : 'NO ASSIGN', listIdx: 0, typeIdx: t, unitId: dev ? deviceNumber(dev.id) : freeUnitId(dante), label: dev?.label ?? '', inputs: dev?.inputs ?? 16, outputs: dev?.outputs ?? 16 }
    setP((x) => void (x.select = sel))
  }
  return (
    <div className="ds-mount">
      {Array.from({ length: MOUNT_SLOTS }, (_, i) => {
        const dev = deviceAt(dante, i)
        const ha = dev ? setup.remoteHa.findIndex((r) => r?.device === dev.id) : -1
        return (
          <DeviceButton
            key={i}
            n={i}
            dante={dante}
            setup={setup}
            onPress={() => open(i)}
            extra={
              ha >= 0 && (
                <span className="ds-ha">
                  HA #{ha + 1}
                  <br />
                  {setup.remoteHa[ha]!.withRecall ? 'w/RCL' : ''}
                </span>
              )
            }
          />
        )
      })}
    </div>
  )
}

/**
 * The device lists of DEVICE SELECT and REMOTE HA SELECT: a fixed column of rows whose middle row holds
 * the selection, the rest scrolling past it as the knob turns (RM p232, p234 screenshots).
 */
const DRUM_ROWS = 9
function DrumList<T>({ items, sel, onPick, head, render }: { items: T[]; sel: number; onPick: (i: number) => void; head: ReactNode; render: (it: T, i: number) => ReactNode }) {
  const mid = Math.floor(DRUM_ROWS / 2)
  return (
    <div className="ds-drum">
      <div className="ds-listhead">{head}</div>
      {Array.from({ length: DRUM_ROWS }, (_, r) => {
        const i = sel - mid + r
        if (i < 0 || i >= items.length) return <div key={r} className="ds-item empty" />
        return (
          <button key={r} type="button" className={`ds-item ${i === sel ? 'sel' : ''}`} onClick={() => onPick(i)}>
            {render(items[i], i)}
          </button>
        )
      })}
    </div>
  )
}

const MODES: MountMode[] = ['NO ASSIGN', 'DEVICE LIST', 'SUPPORTED DEVICE', 'DVS', 'MANUAL']
const HELP: Record<MountMode, string> = {
  'NO ASSIGN': 'Select "NO ASSIGN", "DEVICE LIST", "SUPPORTED DEVICE", "DVS" or "MANUAL".',
  'DEVICE LIST': 'Assign Device to a Device Label.',
  'SUPPORTED DEVICE': 'Select "NO ASSIGN", "DEVICE LIST", "SUPPORTED DEVICE", "DVS" or "MANUAL" , then assign Device type and UNIT ID.',
  DVS: 'Input the Device Label via the keyboard and assign the number of Dante Inputs and Outputs.',
  MANUAL: 'Input the Device Label via the keyboard and assign the number of Dante Inputs and Outputs.',
}

/** A knob turned by TOUCH AND TURN or the multifunction knobs (RM p232-233). */
function TurnKnob({ id, value, max, label, caption, turn }: { id: string; value: number; max: number; label: string; caption?: string; turn: (d: number) => void }) {
  const f = knobFocus('dsel', `dsel@${id}`, undefined, (d) => turn(d))
  return <ScreenKnob color="white" size={34} angle={-135 + (value / Math.max(1, max)) * 270} value={label} caption={caption} selected={f.selected} assigned={f.assigned} onPress={f.onPress} />
}

/** DEVICE SELECT window (RM p231-233). */
function DeviceSelectWindow({ sel }: { sel: DeviceSelect }) {
  useNetwork((n) => n.online) // redraw when a Rio comes or goes
  useKnobFocusSubscription()
  const set = (fn: (x: DeviceSelect) => void) => setP((p) => void (p.select && fn(p.select)))
  const [edit, setEdit] = useState<TextEdit>({ text: sel.label, cursor: sel.label.length, sel: null })
  const clampN = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
  const type = SUPPORTED_DEVICES[sel.typeIdx]
  const listed = onlineDevices()[sel.listIdx]
  const ok = () => {
    let dev: Parameters<typeof mountDevice>[2] = null
    if (sel.mode === 'DEVICE LIST') {
      const o = onlineDevices()[sel.listIdx]
      dev = { id: o.id, model: o.model, inputs: o.inputs, outputs: o.outputs, label: o.label.slice(0, 4) }
    } else if (sel.mode === 'SUPPORTED DEVICE') dev = { id: deviceKind(type.model) === 'console' ? consoleDeviceId(sel.unitId) : sel.unitId, model: type.model, inputs: type.inputs, outputs: type.outputs }
    else if (sel.mode === 'DVS' || sel.mode === 'MANUAL') dev = { id: 0x800 + sel.slot, model: sel.mode, inputs: sel.inputs, outputs: sel.outputs, label: edit.text || '----' }
    const dante = useStore.getState().console.dante
    if (dev && dante.devices.some((x) => x.id === dev!.id && x.model !== dev!.model && x !== deviceAt(dante, sel.slot))) {
      // TODO(verify): the console's message
      useStore.getState().showNotice('This UNIT ID is already used.')
      return
    }
    editDante((d) => void mountDevice(d, sel.slot, dev))
    setP((p) => void (p.select = null))
  }
  const okDisabled = sel.mode === 'DEVICE LIST' && !onlineDevices().length
  return (
    <div className="window lg-win ds-sel">
      <div className="win-title">
        <span>DEVICE SELECT #{sel.slot + 1}</span>
      </div>
      <div className="lg-help">
        <span className="chs-q">?</span> {HELP[sel.mode]}
      </div>
      <div className="ds-modes">
        <span className="ds-online">— ONLINE —</span>
        <span className="ds-offline">— OFFLINE —</span>
        {MODES.map((m) => (
          <Btn key={m} on={sel.mode === m} onPress={() => set((x) => void (x.mode = m))}>
            {m.replace(' ', '\n')}
          </Btn>
        ))}
      </div>
      <div className="ds-selbody">
        {sel.mode === 'DEVICE LIST' && (
          <div className="ds-devlist">
            <div className="ds-panel">
              <DrumList
                items={onlineDevices()}
                sel={sel.listIdx}
                onPick={(i) => set((x) => void (x.listIdx = i))}
                head={
                  <>
                    <span className="ds-sort on">ID</span>
                    <span className="ds-sort">NAME</span>
                  </>
                }
                render={(o) => (
                  <>
                    <span className="ds-row1">
                      <span>{o.label}</span>
                      <span>#{deviceNumber(o.id)}</span>
                    </span>
                    <i>({o.model})</i>
                  </>
                )}
              />
              <TurnKnob id="list" value={sel.listIdx} max={onlineDevices().length - 1} label="" turn={(d) => set((x) => void (x.listIdx = clampN(x.listIdx + d, 0, onlineDevices().length - 1)))} />
            </div>
            {/* a supported device's inputs and outputs are entered by themselves (RM p232 3) */}
            <div className="ds-iobox">
              <TurnKnob id="lin" value={listed?.inputs ?? 0} max={64} label={String(listed?.inputs ?? 0)} caption="INPUT" turn={() => {}} />
              <TurnKnob id="lout" value={listed?.outputs ?? 0} max={64} label={String(listed?.outputs ?? 0)} caption="OUTPUT" turn={() => {}} />
            </div>
          </div>
        )}
        {sel.mode === 'SUPPORTED DEVICE' && (
          <div className="ds-sup">
            <div className="ds-panel">
              <DrumList items={SUPPORTED_DEVICES} sel={sel.typeIdx} onPick={(i) => set((x) => void (x.typeIdx = i))} head="DEVICE TYPE" render={(t) => t.model} />
              <TurnKnob id="type" value={sel.typeIdx} max={SUPPORTED_DEVICES.length - 1} label="" turn={(d) => set((x) => void (x.typeIdx = clampN(x.typeIdx + d, 0, SUPPORTED_DEVICES.length - 1)))} />
            </div>
            <div className="ds-type">
              {/* the upper line shows the device's front panel (RM p232 3) */}
              <div className="ds-typepic">
                <DeviceThumb model={type.model} className="ds-typethumb" />
              </div>
              <div className="ds-typeinfo">
                {type.model} <span>[ {type.inputs}IN/ {type.outputs}OUT]</span>
              </div>
              <div className="ds-unit">
                <div className="mg-modetitle">UNIT ID</div>
                {/* UNIT ID 000-FFF (RM p233 NOTE) */}
                <TurnKnob id="unit" value={sel.unitId} max={0xfff} label={unitLabel(sel.unitId)} turn={(d) => set((x) => void (x.unitId = clampN(x.unitId + d, 0, 0xfff)))} />
              </div>
            </div>
          </div>
        )}
        {(sel.mode === 'DVS' || sel.mode === 'MANUAL') && (
          <div className="ds-manual">
            <div className="ds-labelrow">
              <div>
                <div className="ck-label">DEVICE LABEL</div>
                <div className="ds-label">{edit.text}</div>
              </div>
              {/* INPUT/OUTPUT 0-64 Dante channels. TODO(verify) the range */}
              <div className="ds-iobox">
              <TurnKnob id="in" value={sel.inputs} max={64} label={String(sel.inputs)} caption="INPUT" turn={(d) => set((x) => void (x.inputs = clampN(x.inputs + d, 0, 64)))} />
              <TurnKnob id="out" value={sel.outputs} max={64} label={String(sel.outputs)} caption="OUTPUT" turn={(d) => set((x) => void (x.outputs = clampN(x.outputs + d, 0, 64)))} />
              </div>
            </div>
            <Keyboard onKey={(k) => setEdit(applyKey(edit, k, 31))} />
          </div>
        )}
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={() => setP((p) => void (p.select = null))}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" disabled={okDisabled} onClick={ok}>
          OK
        </button>
      </div>
    </div>
  )
}

function RemoteHaPage() {
  useNetwork((n) => n.online) // redraw when a Rio comes or goes
  const dante = useStore((s) => s.console.dante)
  const setup = useStore((s) => s.console.system.danteSetup)
  return (
    <div className="ds-remote">
      <div className="mg-title">REMOTE HA ASSIGN</div>
      <div className="ds-remlist">
        {Array.from({ length: REMOTE_HA_SLOTS }, (_, i) => {
          const r = setup.remoteHa[i]
          const dev = r ? dante.devices.find((d) => d.id === r.device) : undefined
          return (
            <div key={i} className="ds-dev">
              <span className="io-num">#{i + 1}</span>
              <button type="button" className="ds-devbtn" onClick={() => setP((p) => void (p.haSelect = { slot: i, device: r?.device ?? null, withRecall: r?.withRecall ?? false }))}>
                {dev ? (
                  <>
                    <DeviceEntry model={dev.model} label={unitLabel(dev.id)} inputs={dev.inputs} outputs={dev.outputs} virtual={isVirtual(setup, dev)} clash={clashOf(dev.id)} />
                  </>
                ) : (
                  <div className="io-dev-empty">----</div>
                )}
                <span className="sb-popup" />
              </button>
              {r?.withRecall && <span className="ds-ha">{'WITH\nRECALL'}</span>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** DANTE REMOTE HA SELECT window (RM p234). */
function RemoteHaSelectWindow({ h }: { h: NonNullable<DP['haSelect']> }) {
  useKnobFocusSubscription()
  const dante = useStore((s) => s.console.dante)
  const setup = useStore((s) => s.console.system.danteSetup)
  const set = (fn: (x: NonNullable<DP['haSelect']>) => void) => setP((p) => void (p.haSelect && fn(p.haSelect)))
  const cands = haCandidates(dante)
  const items: (number | null)[] = [null, ...cands.map((c) => c.id)]
  const idx = Math.max(0, items.indexOf(h.device))
  const before = setup.remoteHa[h.slot]
  const [confirm, setConfirm] = useState(false)
  const apply = () => {
    editSetup((x) => {
      // one device on one slot
      x.remoteHa = x.remoteHa.map((r, i) => (i !== h.slot && h.device !== null && r?.device === h.device ? null : r))
      x.remoteHa[h.slot] = h.device === null ? null : { device: h.device, withRecall: h.withRecall }
    })
    setP((p) => void (p.haSelect = null))
  }
  // a confirmation follows a WITH RECALL change (RM p234 step 3)
  const ok = () => (h.device !== null && h.withRecall !== (before?.withRecall ?? false) ? setConfirm(true) : apply())
  return (
    <div className="window lg-win ds-sel">
      <div className="win-title">
        <span>DANTE REMOTE HA SELECT #{h.slot + 1}</span>
      </div>
      <div className="lg-help">
        <span className="chs-q">?</span> Recall HA Setting to Rio with scene recalls.
        <br />
        It is recommended to only enable this for one console per RIO device, to avoid unexpected HA changes.
      </div>
      <div className="ds-habody">
        <div className="ds-panel">
          <DrumList
            items={items}
            sel={idx}
            onPick={(i) => set((x) => void (x.device = items[i]))}
            head="DEVICE LIST"
            render={(id, i) => {
              const d = cands.find((c) => c.id === id)
              return d ? (
                <>
                  #{i} {unitLabel(d.id)}
                  <br />
                  <i>({d.model})</i>
                </>
              ) : (
                'NO ASSIGN'
              )
            }}
          />
          <TurnKnob id="ha" value={idx} max={items.length - 1} label="" turn={(d) => set((x) => void (x.device = items[Math.max(0, Math.min(items.length - 1, idx + d))]))} />
        </div>
        <div className="ds-recall">
          <Btn on={h.withRecall} disabled={h.device === null} onPress={() => set((x) => void (x.withRecall = !x.withRecall))}>
            {'WITH\nRECALL'}
          </Btn>
          {h.withRecall && <div className="ds-recallnote">Recall HA setting from this console.</div>}
        </div>
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={() => setP((p) => void (p.haSelect = null))}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={ok}>
          OK
        </button>
      </div>
      {/* TODO(verify): the dialog text */}
      {confirm && <ConfirmDialog message={h.withRecall ? 'HA settings of this console will be applied to the device. Are you sure?' : 'WITH RECALL will be turned off. Are you sure?'} onCancel={() => setConfirm(false)} onOk={apply} />}
    </div>
  )
}

export function DanteSetupWindow({ p }: { p: DP }) {
  const { closePopup } = useStore.getState()
  const tabs: DP['tab'][] = ['SETUP', 'DEVICE MOUNT', 'REMOTE HA ASSIGN']
  const tools = p.tab !== 'SETUP'
  return (
    <div className="window window-blue ds-win">
      <div className="win-title">
        <span>DANTE SETUP</span>
        <span className="geq-title-gap" />
        {tools && (
          <>
            <button
              type="button"
              className="win-tool gray"
              onClick={() =>
                p.tab === 'DEVICE MOUNT' ? editDante((d) => void (d.devices = [])) : editSetup((s) => void (s.remoteHa = Array(REMOTE_HA_SLOTS).fill(null)))
              }
            >
              CLEAR ALL
            </button>
            {/* REFRESH: the site's network does not change */}
            <button type="button" className="win-tool gray">
              REFRESH
            </button>
          </>
        )}
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="ds-body">
        {p.tab === 'SETUP' && <SetupPage p={p} />}
        {p.tab === 'DEVICE MOUNT' && <DeviceMountPage />}
        {p.tab === 'REMOTE HA ASSIGN' && <RemoteHaPage />}
      </div>
      <div className="win-tabs" data-pages="window">
        {tabs.map((t) => (
          <button key={t} type="button" className={`win-tab ${p.tab === t ? 'on' : ''}`} onClick={() => setP((x) => void ((x.tab = t), (x.select = null), (x.haSelect = null)))}>
            {t}
          </button>
        ))}
      </div>
      {p.select && <DeviceSelectWindow sel={p.select} />}
      {p.haSelect && <RemoteHaSelectWindow h={p.haSelect} />}
    </div>
  )
}
