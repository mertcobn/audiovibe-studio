// PATCH/NAME window: PATCH, ICON and NAME tabs (RM p17-19, p27-29; OM p21-22).

import { ChannelIcon } from '../ChannelIcon'
import { useState } from 'react'
import { CHANNEL_COLORS } from '../../../model/console'
import { channelLabel, INPUT_IDS, isInput, OUTPUT_IDS } from '../../../model/ids'
import { CHANNEL_ICONS, CHANNEL_NAME_MAX, sampleNames } from '../../../model/icons'
import {
  channelsOnPort,
  INPUT_PORT_CATEGORIES,
  OUTPUT_PORT_CATEGORIES,
  portButtonText,
  portsOfSource,
  pressInputPort,
  pressOutputPort,
} from '../../../model/patch'
import { danteSourceLabel } from '../../../model/dante'
import type { Popup } from '../../../model/surface'
import { useStore } from '../../store'
import { applyKey, type TextEdit } from '../../textEdit'
import { Keyboard } from './Keyboard'
import { CategoryList, PortButton, Window } from './Window'

type PatchNamePopup = Extract<Popup, { kind: 'PATCH_NAME' }>

function usePopup(): PatchNamePopup {
  return useStore((s) => s.surface.popup) as PatchNamePopup
}

/** Second line under a port: the Dante device channel for DANTE inputs (RM p155). */
function useInputPortSub(): (port: string) => string | undefined {
  const dante = useStore((s) => s.console.dante)
  return (port) => {
    const m = /^DANTE(\d+)$/.exec(port)
    return m ? danteSourceLabel(dante.inputPatch[Number(m[1]) - 1]) : undefined
  }
}

function ChannelBadge({ id, size = 'big' }: { id: string; size?: 'big' | 'small' }) {
  const ch = useStore((s) => s.console.channels[id])
  return (
    <div className={`ch-badge bg-${ch.color} ${size}`}>
      <div>{channelLabel(id)}</div>
      <div className="ch-badge-name">{ch.name}</div>
      <ChannelIcon icon={ch.icon} />
    </div>
  )
}

function stepChannel(id: string, delta: number): string {
  const list = isInput(id) ? INPUT_IDS : OUTPUT_IDS
  const i = list.indexOf(id)
  return list[(i + delta + list.length) % list.length]
}

function Header({ popup, edit }: { popup: PatchNamePopup; edit: TextEdit | null }) {
  const id = popup.channel
  const c = useStore((s) => s.console)
  const ch = c.channels[id]
  const input = isInput(id)
  const sub = useInputPortSub()
  const { editPopup } = useStore.getState()
  const port = input ? c.patch.input[id] : (portsOfSource(c.patch, id)[0] ?? null)
  const [t, b] = port ? portButtonText(port) : ['----', '']
  const patchBox = (
    <div className="pn-patch">
      <div className="pn-patch-title">PATCH</div>
      <button type="button" className="sb pn-patch-btn" onClick={() => editPopup((p) => p.kind === 'PATCH_NAME' && void (p.tab = 'patch'))}>
        {t}
        {b}
        <br />
        <small>{port && input ? (sub(port) ?? '') : '----'}</small>
        <span className="sb-popup" />
      </button>
    </div>
  )
  const text = edit ? edit.text : ch.name
  const cursor = edit ? edit.cursor : text.length
  return (
    <div className="pn-header">
      {input && patchBox}
      {input && <span className="pn-arrow">▶</span>}
      <div className="pn-namebox">
        <button type="button" className={`pn-icon bg-${ch.color}`} onClick={() => editPopup((p) => p.kind === 'PATCH_NAME' && void (p.tab = 'icon'))}>
          <span className="pn-icon-name">{ch.icon}</span>
          <ChannelIcon icon={ch.icon} />
          <span className="sb-popup" />
        </button>
        <div className="pn-name-col">
          <div className="pn-chlabel">{channelLabel(id)}</div>
          <div className="pn-name-input" onClick={() => editPopup((p) => p.kind === 'PATCH_NAME' && void (p.tab = 'name'))}>
            {text.slice(0, cursor)}
            <span className="caret" />
            {text.slice(cursor)}
          </div>
        </div>
      </div>
      {!input && <span className="pn-arrow">▶</span>}
      {!input && patchBox}
    </div>
  )
}

function PatchTab({ popup }: { popup: PatchNamePopup }) {
  const id = popup.channel
  const c = useStore((s) => s.console)
  const { editPatch, editPopup } = useStore.getState()
  const input = isInput(id)
  const sub = useInputPortSub()
  const cats = input ? INPUT_PORT_CATEGORIES : OUTPUT_PORT_CATEGORIES
  const current = input ? c.patch.input[id] : null
  const outPorts = input ? [] : portsOfSource(c.patch, id)
  // category -1: open on the category that holds the current patch
  const shownPort = current ?? outPorts[0] ?? null
  const auto = Math.max(0, cats.findIndex((x) => shownPort !== null && x.ports.includes(shownPort)))
  const cat = cats[popup.category < 0 ? auto : Math.min(popup.category, cats.length - 1)]

  return (
    <div className="pn-patch-tab">
      <div className="pn-current">
        {input && (
          <>
            <PortButton top={current ? portButtonText(current)[0] : '----'} bottom={current ? portButtonText(current)[1] : ''} sub={current ? sub(current) : undefined} on={!!current} />
            <span className="pn-arrow">▶</span>
          </>
        )}
        <div className="pn-step">
          <button type="button" className="sb step" onClick={() => editPopup((p) => p.kind === 'PATCH_NAME' && void (p.channel = stepChannel(id, -1)))}>
            –
          </button>
          <ChannelBadge id={id} />
          <button type="button" className="sb step" onClick={() => editPopup((p) => p.kind === 'PATCH_NAME' && void (p.channel = stepChannel(id, 1)))}>
            +
          </button>
        </div>
        {input ? (
          <div className="ha-info">
            <div className="ha-info-title">HA INFO</div>
            <div className="ha-info-btns">
              <button type="button" className={`sb sb-on ${c.patch.haInfo === 'port' ? 'sb-lit' : ''}`} onClick={() => editPatch((p) => void (p.haInfo = 'port'))}>
                TAKE FROM
                <br />
                PORT
              </button>
              <button type="button" className={`sb sb-on ${c.patch.haInfo === 'channel' ? 'sb-lit' : ''}`} onClick={() => editPatch((p) => void (p.haInfo = 'channel'))}>
                TAKE FROM
                <br />
                CHANNEL
              </button>
            </div>
          </div>
        ) : (
          <>
            <span className="pn-arrow">▶</span>
            <div className="pn-outports">
              {outPorts.slice(0, 4).map((p) => {
                const [t, b] = portButtonText(p)
                return <PortButton key={p} top={t} bottom={b} on />
              })}
            </div>
          </>
        )}
      </div>
      <div className="pn-select">
        <CategoryList items={cats.map((x) => x.label)} selected={cats.indexOf(cat)} onSelect={(i) => editPopup((p) => p.kind === 'PATCH_NAME' && void (p.category = i))} />
        <div className="port-grid">
          {cat.ports.map((port) => {
            const [t, b] = portButtonText(port)
            const on = input ? current === port : c.patch.output[port] === id
            const info = input ? channelsOnPort(c.patch, port).map(channelLabel).join(' ') : c.patch.output[port] && c.patch.output[port] !== id ? c.patch.output[port]! : ''
            return (
              <PortButton
                key={port}
                top={t}
                bottom={b}
                sub={input ? sub(port) : port.startsWith('DANTE') ? '----' : undefined}
                info={info}
                on={on}
                onPress={() => editPatch((p) => (input ? pressInputPort(p, id, port) : pressOutputPort(p, id, port)))}
              />
            )
          })}
        </div>
      </div>
    </div>
  )
}

function IconTab({ popup }: { popup: PatchNamePopup }) {
  const id = popup.channel
  const ch = useStore((s) => s.console.channels[id])
  const { editChannels } = useStore.getState()
  return (
    <div className="pn-icon-tab">
      <div className="pn-colors">
        <div className="pn-sec-title">CH COLOR</div>
        <div className="pn-color-row">
          {CHANNEL_COLORS.map((col) => (
            <button key={col} type="button" className={`pn-color bg-${col} ${ch.color === col ? 'on' : ''}`} onClick={() => editChannels([id], (x) => void (x.color = col))}>
              {col === 'off' ? 'OFF' : ''}
            </button>
          ))}
        </div>
      </div>
      <div className="pn-icons">
        <div className="pn-sec-title">ICON</div>
        <div className="pn-icon-grid">
          {CHANNEL_ICONS.map((icon) => (
            <button key={icon} type="button" className={`pn-icon-btn ${ch.icon === icon ? `on bg-${ch.color}` : ''}`} onClick={() => editChannels([id], (x) => void (x.icon = icon))}>
              <span>{icon}</span>
              <ChannelIcon icon={icon} />
            </button>
          ))}
        </div>
        <div className="pn-sec-title line">SAMPLE NAME</div>
        <div className="pn-samples">
          {sampleNames(ch.icon).map((n) => (
            <button key={n} type="button" className="sb pn-sample" onClick={() => editChannels([id], (x) => void (x.name = n.slice(0, CHANNEL_NAME_MAX)))}>
              {n}
              <ChannelIcon icon={ch.icon} />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function NameTab({ popup, edit, setEdit }: { popup: PatchNamePopup; edit: TextEdit; setEdit: (e: TextEdit) => void }) {
  const id = popup.channel
  const { editChannels, editPopup } = useStore.getState()
  // Channel names are applied immediately, without ENTER (OM p22)
  const onKey = (key: string) => {
    const next = applyKey(edit, key, CHANNEL_NAME_MAX)
    setEdit(next)
    if (next.text !== edit.text) editChannels([id], (x) => void (x.name = next.text))
  }
  return (
    <div className="pn-name-tab">
      <Keyboard onKey={onKey} onEnter={() => editPopup((p) => p.kind === 'PATCH_NAME' && void (p.tab = 'patch'))} onTab={() => editPopup((p) => p.kind === 'PATCH_NAME' && void (p.channel = stepChannel(id, 1)))} />
    </div>
  )
}

export function PatchNameWindow() {
  const popup = usePopup()
  const name = useStore((s) => s.console.channels[popup.channel].name)
  const [edit, setEdit] = useState<{ channel: string; e: TextEdit } | null>(null)
  const textEdit = edit && edit.channel === popup.channel ? edit.e : { text: name, cursor: name.length, sel: null }
  const { editPopup } = useStore.getState()
  const tab = (t: PatchNamePopup['tab']) => ({
    label: t.toUpperCase(),
    on: popup.tab === t,
    onPress: () => editPopup((p) => p.kind === 'PATCH_NAME' && void (p.tab = t)),
  })
  return (
    <Window title="PATCH / NAME" tabs={[tab('patch'), tab('icon'), tab('name')]}>
      <Header popup={popup} edit={popup.tab === 'name' ? textEdit : null} />
      {popup.tab === 'patch' && <PatchTab popup={popup} />}
      {popup.tab === 'icon' && <IconTab popup={popup} />}
      {popup.tab === 'name' && <NameTab popup={popup} edit={textEdit} setEdit={(e) => setEdit({ channel: popup.channel, e })} />}
    </Window>
  )
}
