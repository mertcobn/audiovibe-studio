// I/O DEVICE screen: DANTE PATCH page and the I/O device (Rio) page (RM p154-156).

import { identifyUnit, useNetwork } from '../network'
import { useRef } from 'react'
import { clashOf, deviceAt, deviceKind, isVirtual } from '../../model/danteSetup'
import { openDanteSetup } from './danteSetupUi'
import { DeviceKindPage, ExternalHaPage } from './IoExtraPages'
import { produce } from 'immer'
import { danteSourceLabel } from '../../model/dante'
import type { IoTab } from '../../model/surface'
import { HA_GAIN_MAX, HA_GAIN_MIN } from '../../model/headamp'
import { useStore } from '../store'
import { knobAngle } from '../params'
import { ScreenButton, ScreenKnob } from './widgets'
import { ClashMark, DeviceEntry } from './DeviceIcon'
import { knobFocus, useKnobFocusSubscription } from './knobFocus'

const LIST_SLOTS = 24 // #1-#24 on the DANTE PATCH page (RM p154 screenshot)

function deviceLabel(id: number): string {
  return danteSourceLabel({ device: id, ch: 1 }).slice(0, 4) // "Y001"
}

function Tabs() {
  const tab = useStore((s) => s.surface.io.tab)
  const set = (t: IoTab) => useStore.getState().editSurface((s) => void (s.io.tab = t))
  const tabs: [IoTab, string][] = [
    ['dante', 'DANTE\nPATCH'],
    ['io', 'Rio'],
    ['amp', 'AMP'],
    ['wireless', 'WIRELESS'],
    ['exha', 'EXTERNAL\nHA'],
  ]
  return (
    <div className="io-head" data-pages="screen">
      <span className="io-title">I/O DEVICE</span>
      {tabs.map(([t, l]) => (
        <button key={t} type="button" className={`io-tab ${tab === t ? 'on' : ''}`} onClick={() => set(t)}>
          {l.split('\n').map((x, i) => (
            <div key={i}>{x}</div>
          ))}
        </button>
      ))}
    </div>
  )
}

function DantePatchPage() {
  useNetwork((n) => n.online) // redraw when a Rio comes or goes
  const dante = useStore((s) => s.console.dante)
  const setup = useStore((s) => s.console.system.danteSetup)
  const { openPopup } = useStore.getState()
  return (
    <div className="io-dante">
      <div className="io-list">
        {Array.from({ length: LIST_SLOTS }, (_, i) => {
          const dev = deviceAt(dante, i)
          return (
            <div key={i} className="io-slot">
              <span className="io-num">#{i + 1}</span>
              <button type="button" className="io-dev" disabled={!dev || deviceKind(dev.model) === 'console'} onClick={() => dev && openPopup({ kind: 'IO_OUTPUT_PATCH', device: dev.id })}>
                {dev ? (
                  <>
                    {/* VIRTUAL: not found on the network (RM p154) */}
                    <DeviceEntry model={dev.model} label={deviceLabel(dev.id)} inputs={dev.inputs} outputs={dev.outputs} virtual={isVirtual(setup, dev)} clash={clashOf(dev.id)} />
                    <span className="sb-popup" />
                  </>
                ) : (
                  <div className="io-dev-empty">----</div>
                )}
              </button>
            </div>
          )
        })}
      </div>
      <div className="io-side">
        <ScreenButton popup className="io-side-btn" onPress={openDanteSetup}>
          DANTE
          <br />
          SETUP
        </ScreenButton>
        <div className="io-flow">
          <span className="io-arrow">▶</span>
          <ScreenButton popup className="io-side-btn" onPress={() => openPopup({ kind: 'DANTE_INPUT_PATCH' })}>
            DANTE
            <br />
            INPUT
            <br />
            PATCH
          </ScreenButton>
          <div className="io-console">▼ CONSOLE ▲</div>
          <span className="io-arrow">◀</span>
          <ScreenButton popup className="io-side-btn" onPress={() => openPopup({ kind: 'OUTPUT_PORT', page: 0 })}>
            OUTPUT
            <br />
            PORT
            <br />
            SETUP
          </ScreenButton>
        </div>
      </div>
    </div>
  )
}

/** Holding a Rio's button this long blinks its LEDs (RM p156). TODO(verify) the time */
const IDENTIFY_MS = 800

/** I/O device page: head amps and outputs of the selected Rio (RM p156 screenshot). */
function RioPage() {
  useNetwork((n) => n.online) // redraw when a Rio comes or goes
  const c = useStore((s) => s.console)
  useKnobFocusSubscription()
  const { editSurface } = useStore.getState()
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const letGo = () => clearTimeout(hold.current)
  const devId = useStore((s) => s.surface.io.device)
  const dev = c.dante.devices.find((d) => d.id === devId)
  const ha = c.dante.ha[devId] ?? []
  const outs = c.dante.outputPatch[devId] ?? []
  const outName = (danteOut: number | null) => {
    if (danteOut === null) return '----'
    const src = c.patch.output[`DANTE${danteOut}`]
    return src ? (c.channels[src]?.name ?? src) : `D${danteOut}`
  }
  // Head amp switches are I/O device settings, not scene data
  const toggle = (i: number, k: 'phantom' | 'hpf') =>
    useStore.setState((st) => ({ console: produce(st.console, (x) => void (x.dante.ha[devId][i][k] = !x.dante.ha[devId][i][k])) }))
  return (
    <div className="io-rio">
      <div className="rio-devlist">
        {Array.from({ length: 8 }, (_, i) => {
          // HA devices of REMOTE HA ASSIGN #1-#8 (RM p234)
          const r = c.system.danteSetup.remoteHa[i]
          const d = r ? c.dante.devices.find((x) => x.id === r.device) : undefined
          return (
            <button key={i} type="button" className={`rio-devbtn ${d && d.id === devId ? 'on' : ''}`} disabled={!d} onClick={() => d && editSurface((s) => void (s.io.device = d.id))} onPointerDown={() => { letGo(); if (d) hold.current = setTimeout(() => identifyUnit(d.id), IDENTIFY_MS) }} onPointerUp={letGo} onPointerLeave={letGo} onPointerCancel={letGo}>
              #{i + 1} {d ? `HA${i + 1}` : ''}
              <br />
              {d?.model ?? ''}
              <ClashMark clash={d && clashOf(d.id)} />
            </button>
          )
        })}
      </div>
      {dev && (
        <div className="rio-main">
          <div className="rio-info">
            <span className="rio-id">#{dev.id}</span>
            <div className="rio-names">
              <div>{deviceLabel(dev.id)}-Yamaha-{dev.model}</div>
              <div>
                {dev.model} {c.setup.phantomMaster && <span className="rio-48">+48V MASTER</span>}
              </div>
            </div>
            <ScreenButton popup className="rio-dsetup" onPress={openDanteSetup}>
              DANTE
              <br />
              SETUP
            </ScreenButton>
          </div>
          <div className="rio-rack">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="rio-harow">
                {ha.slice(row * 8, row * 8 + 8).map((h, k) => {
                  const i = row * 8 + k
                  return (
                    <div key={i} className="rio-ha">
                      <button type="button" className={`rio-tag ${h.phantom ? 'red' : ''}`} onClick={() => toggle(i, 'phantom')}>
                        +48V
                      </button>
                      <ScreenKnob color="white" size={24} angle={knobAngle(h.gain, HA_GAIN_MIN, HA_GAIN_MAX)} value={h.gain} {...knobFocus(`rio:${row}`, `rio@${k}`)} />
                      <button type="button" className={`rio-tag ${h.hpf ? 'lit' : ''}`} onClick={() => toggle(i, 'hpf')}>
                        HPF
                      </button>
                    </div>
                  )
                })}
              </div>
            ))}
            <div className="rio-outrow aes">
              {[0, 2, 4, 6].map((j) => (
                <div key={j} className="rio-aes">
                  <div>
                    AES/EBU {j + 1}/{j + 2}
                  </div>
                  <div className="xlr" />
                  <div className="rio-outnames">
                    <span>{outName(outs[16 + j])}</span>
                    <span>{outName(outs[17 + j])}</span>
                  </div>
                </div>
              ))}
            </div>
            {[0, 8].map((base) => (
              <div key={base} className="rio-outrow">
                {outs.slice(base, base + 8).map((o, k) => (
                  <div key={k} className="rio-out">
                    <div>{base + k + 1}</div>
                    <div className="xlr" />
                    <div className="rio-outname">{outName(o)}</div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export function IoDeviceScreen() {
  const tab = useStore((s) => s.surface.io.tab)
  return (
    <div className="io-screen">
      <Tabs />
      {tab === 'dante' && <DantePatchPage />}
      {tab === 'io' && <RioPage />}
      {(tab === 'amp' || tab === 'wireless') && <DeviceKindPage kind={tab} />}
      {tab === 'exha' && <ExternalHaPage />}
    </div>
  )
}
