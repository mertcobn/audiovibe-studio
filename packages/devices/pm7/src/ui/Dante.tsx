// HY SLOT2 of SYSTEM CONFIG and its windows (OM p.130-140): the DEVICE RACK, DEVICE SELECT, DANTE SETUP, DANTE PATCH and DANTE I/O DEVICE.
// The manual's pictures of these windows are not at hand (only their numbered parts): placed in the style of the console's other windows.
// TODO(verify) every position and colour here against the OM's pictures of p.130-140.

import { RACK_TYPES } from '../model/twin'
import { BITS, deviceName, deviceStatus, LATENCIES, modelOf, PATCH_BY, PATCH_COLS, patchCols, patched, patchEditable, PATCH_ROWS, patchRows, SECONDARY, SELECT_TABS, selectOk, sourceOf, SUPPORTED, unitText, usedSlots, type DanteDevice } from '../model/dante'
import type { ReactNode } from 'react'
import { activeInputs } from '../model/patch'
import { Keyboard, range, subTabs, textBox, trash } from './menuParts'
import { opens } from './Setup'
import { Frame, onOff, type Tools } from './windowParts'

const PLATE = '#343538'
const GREEN = '#4fd07f'
const STATUS_INK: Record<string, string> = { online: '#4fd07f', offline: '#e0302a', conflict: '#e6c12d', manual: '#7b808a' }

/** The control status icon (OM p.139): green can be controlled, red not on the network, yellow another model under the ID. */
function status(t: Tools, x: number, y: number, kind: string) {
  return <g pointerEvents="none"><circle cx={t.x(x, y)} cy={t.y(y)} r={2.6} fill={STATUS_INK[kind]} stroke="#0b0c0d" strokeWidth={0.5} />{kind === 'offline' && <path d={`M${t.x(x - 1.6, y)} ${t.y(y - 1.6)}l3.2 3.2m0 -3.2l-3.2 3.2`} stroke="#fff" strokeWidth={0.6} />}</g>
}
const counts = (x: DanteDevice) => `${x.ins}IN/${x.outs}OUT`

/** The HY SLOT2 page: the card, NETWORK, DANTE SETUP, REFRESH, DEVICE RACK USAGE, the 24 places, DANTE PATCH and CLEAR ALL (OM p.130-131). */
export function HySlot({ t, surface }: { t: Tools; surface: (x: number, y: number, w: number, h: number) => ReactNode }) {
  const { s } = t
  const arrow = (x: number, y: number, d: string) => <path d={d} transform={`translate(${t.x(x, y)} ${t.y(y)})`} fill="#8b8f99" />
  return (
    <g>
      {t.field(12, 95, 165, 160, '')}{t.rect(19, 103, 158, 152, '#17181a', 1, '#6b6e76', 0.5)}{[58, 90].map((x) => <circle key={x} cx={t.x(x, 124)} cy={t.y(124)} r={5.4} fill="#0a0b0c" stroke="#a9a9ac" strokeWidth={0.9} />)}{t.text(136, 112, 7.5, 'YAMAHA', 'is-btn')}{t.text(34, 112, 7, 'Dante', 'is-plain')}{t.line([[40, 118], [40, 138]], '#c32a2a', 1.4)}
      {t.rect(182, 105, 300, 163, '#0f1011', 1.4)}{([['VERSION:', 'V1.01c', 119], ['DANTE:', '3.10.2.4', 136], ['', '1.1.0.11', 147], ['', '1.3.5.1', 158]] as const).map(([a, b, y]) => <g key={b}>{a && t.text(188, y, 10, a, 'is-plain', 'start')}{t.text(296, y, 10, b, 'is-plain', 'end')}</g>)}{t.line([[186, 128], [297, 128]], '#a9a9ac', 0.6)}
      {opens(t, 345, 119, 441, 162, 'NETWORK', 'page|setup/hynet')}{opens(t, 472, 119, 569, 162, ['DANTE', 'SETUP'], 'dt-setup|')}
      <g data-btn="dt-refresh|" role="button" className="pm7-btn">{t.btn(713, 92, 791, 130, '', 'dark')}<path d={`M${t.x(756, 103)} ${t.y(103)}a3 3 0 1 0 0.6 3M${t.x(758, 99)} ${t.y(99)}v3h-3`} fill="none" stroke="#eef1f6" strokeWidth={0.9} />{t.text(752, 122, 11.5, 'REFRESH', 'is-btn')}</g>
      {t.text(948, 100, 10.5, 'DEVICE RACK USAGE', 'is-grey')}{t.rect(890, 110, 1010, 137, '#0f1011', 1.4)}{t.text(950, 124, 12.5, `${usedSlots(s)} / 24 Used`)}
      {t.rect(8, 170, 920, 598, PLATE, 1)}
      {range(24).map((i) => {
        const [x, y] = [[39, 344, 650][Math.floor(i / 8)], 173 + (i % 8) * 53]
        const d = s.dante.rack[i]
        return (
          <g key={i} data-slot={i}>
            {t.text(x - 5, y + 25, 12, `#${i + 1}`, 'is-grey', 'end')}{t.field(x, y, x + 210, y + 49, '', { id: `dt-slot|${i}` })}
            <g pointerEvents="none">
              {d.model ? <>{t.text(x + 8, y + 16, 12.5, deviceName(d), '', 'start', 180)}{t.text(x + 8, y + 35, 11, counts(d), 'is-grey', 'start')}{status(t, x + 188, y + 36, deviceStatus(d, s.online))}{d.remote && t.text(x + 170, y + 36, 9, 'HA', 'is-plain is-grey')}</> : t.text(x + 77, y + 17, 12, '----')}
            </g>
          </g>
        )
      })}
      {opens(t, 937, 280, 1012, 334, ['DANTE', 'INPUT', 'PATCH'], 'dt-patch|in', '', 12.5)}{arrow(926, 308, 'M-2 -3L2 0L-2 3Z')}{arrow(975, 347, 'M-3 -1.6H3L0 2Z')}{surface(935, 362, 80, 41)}{arrow(975, 416, 'M-3 -1.6H3L0 2Z')}{opens(t, 937, 429, 1012, 483, ['DANTE', 'OUTPUT', 'PATCH'], 'dt-patch|out', '', 12.5)}{arrow(926, 459, 'M2 -3L-2 0L2 3Z')}
      <g opacity={usedSlots(s) ? 1 : 0.4}>{trash(t, 937, 556, 1012, 594, 'CLEAR ALL', usedSlots(s) ? 'dt-clear|' : '')}</g>
    </g>
  )
}

/** DEVICE SELECT (OM p.135-136): NO ASSIGN, DEVICE LIST, SUPPORTED DEVICE, DVS, MANUAL. */
function DeviceSelect({ t, slot }: { t: Tools; slot: number }) {
  const { s } = t
  const u = s.ui.dt
  const kbd = u.tab === 'DVS' || u.tab === 'MANUAL'
  const row = (y: number, cells: string[], on: boolean, id: string) => (
    <g key={id} data-btn={id} role="button" className="pm7-btn">
      {t.rect(40, y, 760, y + 30, on ? '#a9a9ac' : '#1b1c1e', 1, '#3a3c41', 0.6)}
      {cells.map((c, k) => t.text([52, 470, 640][k], y + 15, 12.5, c, on ? 'is-dark' : '', 'start', [400, 160, 110][k]))}
    </g>
  )
  const knob = (x: number, y: number, name: string, label: string, value: string) => <g key={name}>{t.text(x, y - 32, 11.5, label, 'is-grey')}{t.knob(x, y, '', `dt-${name}`, { r: 19, value: 0 })}{t.rect(x - 32, y + 26, x + 32, y + 46, '#07080a', 1.2)}{t.text(x, y + 36, 12.5, value)}</g>
  return (
    <Frame t={t} title="DEVICE SELECT" y1={602} tools={<>{t.rect(160, 9, 320, 38, '#0f1011', 1.4)}{t.text(240, 24, 12.5, `HY SLOT2 #${slot + 1}`)}</>}>
      {t.rect(3, 45, 1024, 92, '#17181a')}{subTabs(t, SELECT_TABS.map((x) => [x, x] as [string, string]), u.tab, 52, 150, 160, (x) => `dt-tab|${x}`)}
      {u.tab === 'NO ASSIGN' && <>{t.rect(40, 130, 986, 470, PLATE, 2)}{t.text(513, 290, 14, s.dante.rack[slot].model ? `Unmount ${deviceName(s.dante.rack[slot])}.` : 'No device is mounted.', 'is-grey')}</>}
      {u.tab === 'DEVICE LIST' && <>
        {t.rect(30, 108, 770, 470, PLATE, 2)}{['DEVICE LABEL', 'MODEL', 'UNIT ID'].map((h, k) => t.text([52, 470, 640][k], 122, 11.5, h, 'is-grey', 'start'))}
        {s.online.length ? s.online.slice(0, 10).map((o, i) => row(134 + i * 33, [`${unitText(o.unit)}-Yamaha-${o.model}`, o.model, String(o.unit)], u.pick === i, `dt-pick|${i}`)) : t.text(400, 280, 13, 'No device on the Dante network.', 'is-grey')}
        {t.rect(800, 108, 996, 470, PLATE, 2)}{t.knob(898, 220, '', 'dt-pick', { r: 22, value: 0 })}{t.text(898, 175, 11.5, 'DEVICE LIST', 'is-grey')}
        {t.btn(830, 330, 966, 380, ['DEVICE', 'IDENTIFY'], 'off', undefined, 12.5)}
      </>}
      {u.tab === 'SUPPORTED DEVICE' && <>
        {t.rect(30, 108, 560, 470, PLATE, 2)}{t.text(52, 122, 11.5, 'DEVICE TYPE', 'is-grey', 'start')}
        {SUPPORTED.map((m, i) => <g key={m.model} data-btn={`dt-pick|${i}`} role="button" className="pm7-btn">{t.rect(40, 134 + i * 36, 550, 164 + i * 36, u.pick === i ? '#a9a9ac' : '#1b1c1e', 1, '#3a3c41', 0.6)}{t.text(52, 149 + i * 36, 12.5, m.model, u.pick === i ? 'is-dark' : '', 'start')}{t.text(540, 149 + i * 36, 11.5, `${m.ins}IN/${m.outs}OUT`, u.pick === i ? 'is-dark' : 'is-grey', 'end')}</g>)}
        {t.rect(580, 108, 996, 470, PLATE, 2)}{t.knob(640, 200, '', 'dt-pick', { r: 22, value: 0 })}{t.text(640, 155, 11.5, 'DEVICE TYPE', 'is-grey')}
        {t.rect(700, 165, 980, 240, '#0f1011', 1.4)}{t.text(840, 185, 13, SUPPORTED[u.pick]?.model ?? '')}{t.text(840, 207, 11.5, SUPPORTED[u.pick] ? `${SUPPORTED[u.pick].ins}IN/${SUPPORTED[u.pick].outs}OUT` : '', 'is-grey')}{SUPPORTED[u.pick]?.ha && t.text(840, 226, 10, 'REMOTE HA', 'is-plain is-grey')}
        {knob(700, 360, 'unit', 'UNIT ID', `${u.unit} (${unitText(u.unit)})`)}
      </>}
      {kbd && <>
        {t.text(52, 112, 11.5, 'DEVICE LABEL', 'is-grey', 'start')}{textBox(t, 40, 120, 620, 152, u.label, { live: true, size: 15 })}
        {knob(700, 136, 'ins', 'INPUT', String(u.ins))}{knob(820, 136, 'outs', 'OUTPUT', String(u.outs))}
        <Keyboard t={t} y0={205} top={188} enter={false} />
      </>}
      {!kbd && <>{t.btn(370, 520, 486, 560, 'CANCEL', 'dark', 'close|')}<g opacity={selectOk(s, slot) ? 1 : 0.4}>{t.btn(541, 520, 657, 560, 'OK', 'dark', selectOk(s, slot) ? 'dt-ok|' : undefined)}</g></>}
      {kbd && <g opacity={selectOk(s, slot) ? 1 : 0.4}>{t.btn(890, 112, 960, 152, 'OK', 'dark', selectOk(s, slot) ? 'dt-ok|' : undefined)}</g>}
    </Frame>
  )
}

/** DANTE SETUP (OM p.131-132). */
function DanteSetup({ t }: { t: Tools }) {
  const { s } = t
  const set = s.dante.setup
  const u = s.ui.dt
  const lamp = (x: number, y: number, label: string, on: boolean, c: string) => <g key={label}>{t.rect(x, y - 4, x + 20, y + 4, on ? c : '#2a2b2e', 1, '#0d0e10', 0.6)}{t.text(x + 28, y, 12, label, 'is-grey', 'start')}</g>
  const group = (x0: number, y0: number, x1: number, y1: number, title: string) => <g key={title}>{t.rect(x0, y0, x1, y1, PLATE, 2)}{t.text((x0 + x1) / 2, y0 + 13, 12.5, title, 'is-grey')}</g>
  const draft = u.id !== set.id || u.sec !== set.secondary
  return (
    <Frame t={t} title="DANTE SETUP" y1={602} tools={<>{t.rect(160, 9, 320, 38, '#0f1011', 1.4)}{t.text(240, 24, 12.5, 'HY SLOT2')}</>}>
      {group(14, 56, 300, 132, 'STATUS')}{lamp(30, 90, 'DANTE DEVICE LOCKED', false, '#e0302a')}{lamp(30, 114, 'AES67 MODE', false, GREEN)}
      {group(14, 142, 640, 236, 'DANTE CONTROLLER ID for SLOT 2')}
      {['OFF', '#1', '#2', '#3', '#4'].map((l, i) => t.btn(30 + i * 120, 172, 140 + i * 120, 220, l, onOff(u.id === i), `dt-id|${i}`))}
      {group(14, 246, 640, 330, 'SECONDARY PORT')}
      {SECONDARY.map((l, i) => t.btn(30 + i * 300, 274, 320 + i * 300, 316, l, onOff(u.sec === l), `dt-sec|${l}`))}
      <g opacity={draft ? 1 : 0.4}>{t.btn(660, 230, 790, 274, 'CANCEL', 'dark', draft ? 'dt-cancel|' : undefined)}{t.btn(660, 284, 790, 328, 'APPLY', 'dark', draft ? 'dt-apply|' : undefined)}</g>
      {group(14, 340, 640, 424, 'DANTE PATCH BY')}
      <g opacity={set.id ? 1 : 0.4}>{PATCH_BY.map((l, i) => t.btn(30 + i * 300, 368, 320 + i * 300, 410, l, onOff(set.patchBy === l), set.id ? `dt-by|${l}` : undefined))}</g>
      {group(14, 434, 300, 518, 'BIT')}{BITS.map((b, i) => t.btn(30 + i * 135, 462, 150 + i * 135, 504, `${b}bit`, onOff(set.bit === b), `dt-bit|${b}`))}
      {group(310, 434, 1013, 518, 'LATENCY')}{LATENCIES.map((l, i) => t.btn(326 + i * 136, 462, 452 + i * 136, 504, `${l.toFixed(l < 1 ? 2 : 1)}ms`, onOff(set.latency === l), `dt-lat|${l}`))}
      {group(14, 528, 300, 598, 'PREFERRED MASTER')}{t.btn(90, 552, 224, 590, set.master ? 'ON' : 'OFF', onOff(set.master), 'dt-master|')}
      {group(660, 56, 1013, 200, 'SYSTEM / SYNC')}{lamp(690, 100, 'SYSTEM', true, GREEN)}{lamp(690, 126, 'SYNC', true, GREEN)}{t.text(690, 160, 11.5, set.master ? 'Word clock master' : 'Word clock slave, synchronized', 'is-grey', 'start')}
    </Frame>
  )
}

/** DANTE PATCH (OM p.137-138): INPUT the I/O racks' inputs to the card's, OUTPUT the card's outputs to the racks'. Grey while it cannot be edited. */
function DantePatch({ t, side }: { t: Tools; side: 'in' | 'out' }) {
  const { s } = t
  const u = s.ui.dt
  const rows = patchRows(s, side).slice(u.top, u.top + PATCH_ROWS)
  const cols = patchCols(s, side).slice(u.left, u.left + PATCH_COLS)
  const edit = patchEditable(s)
  const [x0, y0, cw, rh] = [300, 150, 40, 34]
  const step = (id: string, label: string, x: number, y: number) => t.btn(x, y, x + 52, y + 36, label, 'dark', `dt-scroll|${id}`, 15)
  return (
    <Frame t={t} title="DANTE PATCH" y1={602} tools={<>{t.rect(160, 9, 320, 38, '#0f1011', 1.4)}{t.text(240, 24, 12.5, 'HY SLOT2')}</>}>
      {t.rect(3, 45, 1024, 92, '#17181a')}{subTabs(t, [['in', 'INPUT'], ['out', 'OUTPUT']], side, 52, 120, 130, (x) => `dt-patch|${x}`)}
      {!edit && t.text(980, 70, 12, 'DANTE PATCH BY: DANTE CONTROLLER', 'is-warn', 'end')}
      {!cols.length || !rows.length ? t.text(513, 300, 13, 'No device is mounted.', 'is-grey') : <>
        {cols.map((c, k) => <g key={c.id}>{(k === 0 || cols[k - 1].group !== c.group) && t.text(x0 + k * cw + 2, 112, 11, c.group, 'is-grey', 'start', 300)}{t.text(x0 + k * cw + cw / 2, 134, 11.5, c.label, 'is-grey')}</g>)}
        {rows.map((r, i) => (
          <g key={r.id}>
            {(i === 0 || rows[i - 1].group !== r.group) && t.text(16, y0 + i * rh + rh / 2, 10.5, r.group, 'is-grey', 'start', 150)}
            {t.rect(170, y0 + i * rh + 2, x0 - 6, y0 + (i + 1) * rh - 2, '#1b1c1e', 1)}{t.text(x0 - 12, y0 + i * rh + rh / 2, 11.5, side === 'in' ? r.label : r.label.split('-').at(-1)!, '', 'end')}
            {side === 'in' && t.text(180, y0 + i * rh + rh / 2, 10.5, s.dante.ins[Number(r.id) - 1] ? textOfSource(s, Number(r.id) - 1) : '', 'is-grey', 'start')}
            {side === 'out' && t.text(180, y0 + i * rh + rh / 2, 10.5, r.group.slice(0, 13), 'is-grey', 'start')}
            {cols.map((c, k) => {
              const on = patched(s, side, r.id, c.id)
              return <g key={c.id} data-btn={edit ? `dt-cell|${i}|${k}` : undefined} role={edit ? 'button' : undefined} className={edit ? 'pm7-btn' : undefined}>{t.rect(x0 + k * cw + 2, y0 + i * rh + 2, x0 + (k + 1) * cw - 2, y0 + (i + 1) * rh - 2, edit ? '#26282b' : '#1a1b1d', 1, '#3a3c41', 0.5)}{on && t.rect(x0 + k * cw + 8, y0 + i * rh + 8, x0 + (k + 1) * cw - 8, y0 + (i + 1) * rh - 8, edit ? '#e6c12d' : '#6b6c70', 1)}</g>
            })}
          </g>
        ))}
      </>}
      {step('row|-12', '▲', 940, 150)}{step('row|12', '▼', 940, 520)}{step('col|-16', '◀', 300, 560)}{step('col|16', '▶', 900, 560)}
      {t.text(966, 340, 11, `${u.top + 1}-${Math.min(u.top + PATCH_ROWS, patchRows(s, side).length)}`, 'is-grey')}
    </Frame>
  )
}
const textOfSource = (s: Tools['s'], i: number) => { const src = sourceOf(s.dante, s.dante.ins[i]); const x = src && s.dante.rack[src.slot]; return x ? `${x.unit ? unitText(x.unit) : x.label.slice(0, 6)}-${src.ch}` : '' }

/** DANTE I/O DEVICE (OM p.140): the head amps of a mounted rack, its output connectors, WITH RECALL. The head amps follow the channels
 * patched to its inputs (the console sets them); a touch on one selects that channel. */
function IoDevice({ t, slot }: { t: Tools; slot: number }) {
  const { s } = t
  const x = s.dante.rack[slot]
  if (!x?.model) return null
  const ha = s.dante.rack.flatMap((d, k) => (d.model && d.unit && modelOf(d.model)?.ha ? [k] : []))
  const inputs = activeInputs(s.patch)
  const chOf = (input: number) => inputs.findIndex((p) => { const m = /^DANTE (\d+)$/.exec(p); return !!m && s.dante.ins[Number(m[1]) - 1] === `Y${x.unit}.${input}` })
  return (
    <Frame t={t} title="DANTE I/O DEVICE" y1={602}>
      {t.field(160, 6, 420, 40, `#${slot + 1} ${deviceName(x)}`, { id: `dt-mount|${slot}`, size: 13 })}
      {t.rect(3, 45, 1024, 92, '#17181a')}
      {ha.slice(0, 8).map((k, i) => t.btn(12 + i * 126, 52, 132 + i * 126, 86, deviceName(s.dante.rack[k]).slice(0, 12), k === slot ? 'tab' : 'dark', `dt-slot|${k}`, 12))}
      {status(t, 30, 112, deviceStatus(x, s.online))}{t.text(42, 112, 12, { online: 'The device can be controlled', offline: 'Not on the Dante network', conflict: 'Another model has this ID', manual: '' }[deviceStatus(x, s.online)], 'is-grey', 'start')}
      {t.text(560, 112, 12, 'SYSTEM', 'is-grey', 'start')}{t.rect(620, 108, 640, 116, deviceStatus(x, s.online) === 'online' ? GREEN : '#2a2b2e', 1)}{t.text(660, 112, 12, 'SYNC', 'is-grey', 'start')}{t.rect(705, 108, 725, 116, deviceStatus(x, s.online) === 'online' ? GREEN : '#2a2b2e', 1)}
      {t.btn(850, 96, 1010, 132, 'WITH RECALL', onOff(x.recall), `dt-recall|${slot}`, 12.5)}
      {t.rect(10, 142, 1017, 470, PLATE, 2)}{t.text(30, 156, 11.5, 'INPUT', 'is-grey', 'start')}
      {range(x.ins).map((i) => {
        const ch = chOf(i + 1)
        const c = ch >= 0 ? s.channels[ch] : null
        const [cx, cy] = [20 + (i % 16) * 62, 168 + Math.floor(i / 16) * 150]
        return (
          <g key={i} data-btn={c ? `sel|ch ${ch + 1}` : undefined} role={c ? 'button' : undefined} className={c ? 'pm7-btn' : undefined}>
            {t.rect(cx, cy, cx + 56, cy + 140, c && s.selected === `ch ${ch + 1}` ? '#4a4c51' : '#1b1c1e', 1.4, '#3a3c41', 0.6)}
            {t.text(cx + 28, cy + 14, 12, String(i + 1))}
            {t.rect(cx + 8, cy + 26, cx + 48, cy + 40, c?.phantom ? '#e0302a' : '#2a2b2e', 1)}{t.text(cx + 28, cy + 33, 9.5, '+48V', 'is-plain')}
            {t.text(cx + 28, cy + 64, 13, c ? `${c.gain > 0 ? '+' : ''}${Math.round(c.gain)}` : '----')}{t.text(cx + 28, cy + 82, 9.5, 'dB', 'is-grey')}
            {t.text(cx + 28, cy + 110, 10, c ? `CH${ch + 1}` : '', 'is-grey')}
          </g>
        )
      })}
      <g data-btn="dt-patch|out" role="button" className="pm7-btn">{t.rect(10, 480, 1017, 596, PLATE, 2)}{t.text(30, 494, 11.5, 'OUTPUT', 'is-grey', 'start')}{range(Math.min(24, x.outs)).map((j) => { const out = s.dante.outs[slot][j]; return <g key={j}>{t.rect(20 + j * 41, 506, 56 + j * 41, 586, '#1b1c1e', 1.4, '#3a3c41', 0.6)}{t.text(38 + j * 41, 520, 11, String(j + 1))}{t.text(38 + j * 41, 560, 10.5, out ? `HY${out}` : '--', out ? '' : 'is-grey')}</g> })}</g>
    </Frame>
  )
}

/** Whichever HY SLOT2 window is open over SYSTEM CONFIG. */
/** RACK SELECT behind an empty M1-M8 of TWINLANe (OM p.112): the rack set there before it is connected. TODO(verify) the layout. */
function RackSelect({ t, unit }: { t: Tools; unit: number }) {
  const pick = t.s.ui.dt.pick
  return (
    <Frame t={t} title="RACK SELECT" y1={602} tools={<>{t.rect(160, 9, 320, 38, '#0f1011', 1.4)}{t.text(240, 24, 12.5, `TWINLANe M${unit}`)}</>}>
      {t.rect(300, 120, 724, 420, PLATE, 2)}{t.text(512, 136, 11.5, 'I/O RACK', 'is-grey')}
      {RACK_TYPES.map((m, i) => <g key={m} data-btn={`tw-pick|${i}`} role="button" className="pm7-btn">{t.rect(320, 152 + i * 40, 704, 186 + i * 40, pick === i ? '#a9a9ac' : '#1b1c1e', 1, '#3a3c41', 0.6)}{t.text(340, 169 + i * 40, 13, m, pick === i ? 'is-dark' : '', 'start')}</g>)}
      {t.btn(370, 520, 486, 560, 'CANCEL', 'dark', 'close|')}{t.btn(541, 520, 657, 560, 'OK', 'dark', 'tw-ok|')}
    </Frame>
  )
}

export function DanteWindows({ t }: { t: Tools }) {
  const [verb, a] = t.s.ui.sub.split('|')
  if (verb === 'tw-sel') return <RackSelect t={t} unit={Number(a)} />
  if (verb === 'dt-sel') return <DeviceSelect t={t} slot={Number(a)} />
  if (verb === 'dt-io') return <IoDevice t={t} slot={Number(a)} />
  if (verb === 'dt-setup') return <DanteSetup t={t} />
  if (verb === 'dt-patch') return <DantePatch t={t} side={a === 'out' ? 'out' : 'in'} />
  return null
}
