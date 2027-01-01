// HY SLOT2 of SYSTEM CONFIG and its windows (OM p.130-140): the DEVICE RACK, DEVICE SELECT, DANTE SETUP, DANTE PATCH, DANTE I/O DEVICE and
// I/O DEVICE, placed as in the pictures of the online manual (p.301-328). That edition is of later firmware: its #25-#48, SYNC TO EXTERNAL,
// PORT NAME and OUTPUT LOAD IMPEDANCE are not on a CSD-R7 of this firmware.

import { BITS, channelAt, controllable, DEVICE_SLOTS, deviceList, deviceStatus, hasOnly, LATENCIES, modelOf, onlineLabel, onlyEditable, PATCH_BY, PATCH_COLS, patchCols, patched, patchEditable, PATCH_ROWS, patchRows, SECONDARY, SELECT_TABS, selectOk, slotOf, sourceText, SUPPORTED, unitText, usedSlots, type PatchCol } from '../model/dante'
import type { ReactNode } from 'react'
import { RackFront } from './IoRack'
import { haOf, rioHasFreq, rioOf } from '../model/io'
import { recText } from '../model/ports'
import { stripOf } from '../model/strips'
import { Keyboard, range, subTabs, textBox, trash } from './menuParts'
import { opens } from './Setup'
import { nameOf } from './Screens'
import { Frame, onOff, screenName, Seg, type Tools } from './windowParts'

const PLATE = '#343538'
const INNER = '#434448'
const RULE = '#a5abb6'
const HEAD = '#adadb0'
const RIM = '#eef1f6'
const GREEN = '#4fd07f'
const STATUS: Record<string, [string, string]> = { VIRTUAL: ['#e4dd3a', 'is-dark'], CONFLICT: ['#d8322b', ''], 'NOT CTRL': ['#6b6e76', ''], CONTROLLABLE: ['#2b6fd0', ''], DISCOVERING: ['#4a4c51', 'is-grey'] }
const chip = (t: Tools, x0: number, y0: number, x1: number, y1: number, kind: string, size = 9.5) => <g key={`c${x0},${y0}`} pointerEvents="none">{t.rect(x0, y0, x1, y1, STATUS[kind][0], 1)}{t.text((x0 + x1) / 2, (y0 + y1) / 2, size, kind, `is-plain ${STATUS[kind][1]}`)}</g>
/** The black field in the title bar with the slot. */
const slotField = (t: Tools, x0: number, x1: number, text = 'DSP HY SLOT2') => <>{t.rect(x0, 7, x1, 37, '#0f1011', 1.4)}{t.text(x0 + 30, 22, 13, text, 'is-btn', 'start')}</>
const hyTag = (t: Tools, x0: number, y0: number, x1: number, y1: number) => <g>{t.rect(x0, y0, x1, y1, '#dcdde0', 1)}{t.text((x0 + x1) / 2, (y0 + y1) / 2, 9.5, 'HY2', 'is-dark is-plain')}</g>

/** SYSTEM and SYNC of a Dante device, each a green and an orange or red lamp (OM p.131-134): SYNC flashes on the word clock leader. */
function Lamps({ t, x, y, on, leader }: { t: Tools; x: number; y: number; on: boolean; leader: boolean }) {
  return (
    <g>
      {t.rect(x, y, x + 105, y + 46, '#2a2b2e', 1.4, '#4a4c51', 0.8)}
      {[['SYSTEM', 28, false], ['SYNC', 75, leader]].map(([l, dx, flash]) => (
        <g key={l as string}>
          {t.text(x + (dx as number), y + 11, 10.5, l as string, 'is-grey is-plain')}{t.line([[x + (dx as number) - 11, y + 27], [x + (dx as number) - 11, y + 20], [x + (dx as number) + 11, y + 20], [x + (dx as number) + 11, y + 27]], '#8d8f94', 0.7)}
          <circle className={on && flash ? 'pm7-blink' : undefined} cx={t.x(x + (dx as number) - 11, y + 36)} cy={t.y(y + 36)} r={2.3} fill={on ? GREEN : '#17181a'} stroke="#0b0c0d" strokeWidth={0.5} /><circle cx={t.x(x + (dx as number) + 11, y + 36)} cy={t.y(y + 36)} r={2.3} fill="#17181a" stroke="#0b0c0d" strokeWidth={0.5} />
        </g>
      ))}
    </g>
  )
}

/** The front of a rack drawn small or large: its inputs in rows of eight at the left, its outputs at the right. */
function RackArt({ t, x0, y0, x1, y1, model, big = false }: { t: Tools; x0: number; y0: number; x1: number; y1: number; model: string; big?: boolean }) {
  const m = modelOf(model)
  const [w, h] = [x1 - x0, y1 - y0]
  const px = (f: number) => x0 + w * f
  const py = (f: number) => y0 + h * f
  const rows = m ? Math.max(1, Math.ceil(Math.min(32, m.ins) / 8)) : 0
  const outs = m ? Math.min(24, m.outs) : 0
  const outRows = Math.ceil(outs / 8)
  const red = model.startsWith('RED')
  return (
    <g pointerEvents="none">
      {t.rect(x0, y0, x1, y1, big ? '#1d1e21' : '#55575d', 1, red ? '#c32a2a' : '#6b6e76', 0.6)}
      {big ? <>{t.text(px(0.06), py(0.07), 10, red ? 'Focusrite' : 'YAMAHA', 'is-grey is-plain', 'start')}{t.text(px(0.96), py(0.36), 9, model, 'is-grey is-plain', 'end')}</> : <>{t.rect(x0, y0, x1, y0 + h * 0.34, red ? '#17181a' : '#3a3c41', 1)}{t.text(px(0.5), py(0.18), 8, model.replace('RED NET ', 'RED ').replace('-D', '-D'), 'is-plain', undefined, w - 4)}</>}
      {m && m.ins > 0 && m.ins <= 32 && range(rows).map((r) => range(8).map((c) => { const [a, b, ww, hh] = big ? [px(0.07 + c * 0.052), py(0.16 + r * 0.2), w * 0.044, h * 0.16] : [px(0.06 + c * 0.066), py(0.42 + r * 0.14), w * 0.05, h * 0.09]; return big ? <g key={`${r}${c}`}>{t.rect(a, b, a + ww, b + hh, '#34363b', 1, '#5e6269', 0.5)}<circle cx={t.x(a + ww / 2, b + hh * 0.42)} cy={t.y(b + hh * 0.42)} r={2.6} fill="#a9adb5" /></g> : t.rect(a, b, a + ww, b + hh, '#17181a') }))}
      {outs > 0 && range(outRows).map((r) => range(8).map((c) => { const [a, b] = big ? [px(0.53 + c * 0.052), py(0.52 + r * 0.16)] : [px(0.62 + c * 0.044), py(0.5 + r * 0.16)]; return <circle key={`o${r}${c}`} cx={t.x(a, b)} cy={t.y(b)} r={big ? 3.4 : 0.5} fill="#0b0c0d" stroke={big ? '#8b8f97' : undefined} strokeWidth={0.6} /> }))}
      {m && m.ins > 32 && range(big ? 4 : 2).map((k) => t.rect(px(0.12 + k * (big ? 0.2 : 0.36)), py(0.55), px(0.12 + k * (big ? 0.2 : 0.36) + 0.15), py(0.8), '#0b0c0d', 1, '#a9adb5', 0.6))}
    </g>
  )
}

/** The HY SLOT2 page: the card, NETWORK, DANTE SETUP, REFRESH, DEVICE RACK USAGE, the 24 places, DANTE PATCH and CLEAR ALL (online manual p.301, p.321). */
export function HySlot({ t, surface }: { t: Tools; surface: (x: number, y: number, w: number, h: number) => ReactNode }) {
  const { s } = t
  const arrow = (x: number, y: number, d: string) => <path d={d} transform={`translate(${t.x(x, y)} ${t.y(y)})`} fill="#8b8f99" />
  return (
    <g>
      {t.field(10, 89, 172, 161, '')}{t.rect(18, 94, 164, 143, '#17181a', 1, '#6b6e76', 0.5)}{[62, 90].map((x) => <circle key={x} cx={t.x(x, 119)} cy={t.y(119)} r={6.6} fill="#0a0b0c" stroke="#a9a9ac" strokeWidth={1} />)}{t.text(142, 103, 7.5, 'YAMAHA', 'is-btn')}{t.text(36, 103, 7, 'Dante', 'is-plain')}{t.line([[39, 112], [39, 134]], '#c32a2a', 1.6)}{range(8).map((i) => t.rect(110 + (i % 4) * 12, 114 + (i >> 2) * 10, 117 + (i % 4) * 12, 119 + (i >> 2) * 10, '#2c2e33'))}{t.text(113, 152, 10.5, 'HY144-D', 'is-plain')}
      {t.rect(183, 89, 320, 160, '#0f1011', 1.4)}{([['VERSION:', 'V1.01c', 103], ['DANTE:', '3.10.2.4', 128], ['', '1.1.0.11', 140], ['', '1.3.5.1', 152]] as const).map(([a, b, y]) => <g key={b}>{a && t.text(188, y, 10, a, 'is-plain', 'start')}{t.text(315, y, 10, b, 'is-plain', 'end')}</g>)}{t.line([[187, 117], [316, 117]], '#a9a9ac', 0.6)}
      {opens(t, 347, 117, 445, 161, 'NETWORK', 'page|setup/hynet')}{opens(t, 474, 117, 574, 161, ['DANTE', 'SETUP'], 'dt-setup|')}
      {t.text(948, 93, 10.5, 'DEVICE RACK USAGE', 'is-grey')}{t.rect(894, 102, 1017, 129, '#0f1011', 1.4)}{t.text(955, 116, 12.5, `${usedSlots(s)} / ${DEVICE_SLOTS} Used`)}
      {t.rect(6, 167, 922, 602, PLATE, 1)}
      <g data-btn="dt-refresh|" role="button" className="pm7-btn">{t.btn(940, 171, 1019, 211, '', 'dark')}<path d={`M${t.x(982, 181)} ${t.y(181)}a3.2 3.2 0 1 0 0.8 3.2M${t.x(985, 177)} ${t.y(177)}v3.4h-3.4`} fill="none" stroke={RIM} strokeWidth={1} />{t.text(979, 202, 11.5, 'REFRESH', 'is-btn')}</g>
      {range(DEVICE_SLOTS).map((i) => {
        const [x, y] = [[41, 347, 653][Math.floor(i / 8)], 172 + (i % 8) * 53.1]
        const d = s.dante.rack[i]
        const state = d.model && deviceStatus(s, d)
        const label = d.unit && s.online.some((o) => o.unit === d.unit && o.model === d.model) ? onlineLabel(d.unit, d.model).split(new RegExp(`(?<=${d.model}-)`)) : [d.unit ? unitText(d.unit) : d.label]
        return (
          <g key={i} data-slot={i}>
            {t.text(x - 17, y + 16, 12, `#${i + 1}`, 'is-grey')}{d.model && hyTag(t, x - 31, y + 30, x - 4, y + 40)}
            {t.field(x, y, x + 209, y + 48, '', { id: `dt-slot|${i}` })}
            {d.model && <g pointerEvents="none">
              <RackArt t={t} x0={x + 6} y0={y + 3} x1={x + 59} y1={y + 35} model={d.model} />
              {state && chip(t, x + 3, y + 36.5, x + 63, y + 46.5, state)}
              {label.map((l, k) => <g key={l}>{t.text(x + 68, y + (label.length > 1 ? 10 + k * 13 : 17), label.length > 1 ? 10.5 : 13, l, '', 'start', 128)}</g>)}
              {t.text(x + 67, y + 42, 10, d.model, 'is-plain', 'start', 74)}{t.text(x + 205, y + 42, 10, `${d.ins}in/${d.outs}out`, 'is-plain', 'end')}
            </g>}
            {d.model && d.remote && t.btn(x + 214, y + 2, x + 263, y + 47, ['WITH', 'RECALL'], onOff(d.recall), `dt-recall|${i}`, 10)}
          </g>
        )
      })}
      {opens(t, 940, 279, 1019, 334, ['DANTE', 'INPUT', 'PATCH'], 'dt-patch|in', '', 12.5)}{arrow(930, 306, 'M-2 -3L2 0L-2 3Z')}{arrow(980, 346, 'M-3 -1.6H3L0 2Z')}{surface(939, 361, 82, 43)}{arrow(980, 416, 'M-3 -1.6H3L0 2Z')}{opens(t, 940, 428, 1019, 484, ['DANTE', 'OUTPUT', 'PATCH'], 'dt-patch|out', '', 12.5)}{arrow(930, 457, 'M2 -3L-2 0L2 3Z')}
      <g opacity={usedSlots(s) ? 1 : 0.4}>{trash(t, 940, 556, 1019, 596, 'CLEAR ALL', usedSlots(s) ? 'dt-clear|' : '')}</g>
    </g>
  )
}

const HELP: Record<string, string[]> = { 'DEVICE LIST': ['Assign Device to a Device Label.'], 'SUPPORTED DEVICE': ['Select "NO ASSIGN", "DEVICE LIST", "SUPPORTED DEVICE",', '"DVS" or "MANUAL", then assign Device type and UNIT ID.'], DVS: ['Input the Device Label via the keyboard and', 'assign the number of Dante Inputs and Outputs.'] }
/** DEVICE SELECT (OM p.135-136, online manual p.312-315): NO ASSIGN, DEVICE LIST, SUPPORTED DEVICE, DVS, MANUAL. */
function DeviceSelect({ t, slot }: { t: Tools; slot: number }) {
  const { s } = t
  const u = s.ui.dt
  const found = u.tab === 'DEVICE LIST' && !!deviceList(s)[u.pick]
  const kbd = u.tab === 'DVS' || u.tab === 'MANUAL'
  const ok = selectOk(s, slot)
  const list = deviceList(s)
  const type = SUPPORTED[u.pick]
  const top = Math.max(0, Math.min(SUPPORTED.length - 9, u.pick - 4))
  const over = (x0: number, x1: number, label: string) => { const [m, h] = [(x0 + x1) / 2, 22]; return <g key={label}>{t.line([[x0, 51], [m - h, 51]], '#8d8f94', 0.8)}{t.line([[m + h, 51], [x1, 51]], '#8d8f94', 0.8)}{t.text(m, 51, 9, label, 'is-grey is-plain')}</g> }
  return (
    <Frame t={t} title={`DEVICE SELECT #${slot + 1}`} y1={602}>
      {over(117, 217, 'ONLINE')}{over(225, 540, 'OFFLINE')}
      {SELECT_TABS.map((x, i) => t.btn(12 + i * 108.3, 57, 108 + i * 108.3, 91, x.split(' '), x === u.tab ? 'white' : 'dark', `dt-tab|${x}`, 12.5))}
      {(HELP[kbd ? 'DVS' : u.tab] ?? []).map((l, i) => <g key={l}>{t.text(587, 55 + i * 15.5, 12, l, 'is-grey is-plain', 'start')}</g>)}
      {u.tab === 'DEVICE LIST' && <>
        {t.rect(62, 123, 834, 481, '#17181a')}
        {[[63, 430, ''], [431, 704, 'MODEL'], [705, 833, 'RACK No.']].map(([a, b, l]) => <g key={a}>{t.rect(a as number, 124, b as number, 158, INNER)}{t.text(((a as number) + (b as number)) / 2, 141, 12.5, l as string, 'is-grey')}</g>)}
        {t.text(123, 141, 12.5, 'ID', 'is-grey')}{t.btn(164, 127, 192, 155, u.sort === 'id' ? '▲' : '', u.sort === 'id' ? 'white' : 'dark', 'dt-sort|id', 10)}{t.text(295, 141, 12.5, 'NAME', 'is-grey')}{t.btn(396, 127, 424, 155, u.sort === 'name' ? '▲' : '', u.sort === 'name' ? 'white' : 'dark', 'dt-sort|name', 10)}
        {range(9).map((i) => {
          const at = u.pick + i - 4
          const o = list[at]
          const y = 159.5 + i * 35.8
          const on = i === 4 && !!o
          const place = o ? slotOf(s, o.unit) : -1
          return (
            <g key={i} data-btn={o ? `dt-pick|${at}` : undefined} role={o && 'button'} className={o && 'pm7-btn'}>
              {[[63, 430], [431, 704], [705, 833]].map(([a, b]) => t.rect(a, y, b, y + 34.6, on ? '#c6c7ca' : '#2f3033'))}
              {o && <>{t.text(246, y + 17, 12.5, onlineLabel(o.unit, o.model), on ? 'is-dark' : 'is-grey')}{t.text(567, y + 17, 12.5, o.model, 'is-model')}{t.text(769, y + 17, 12.5, place >= 0 ? `#${place + 1}` : '', on ? 'is-dark' : 'is-grey')}</>}
            </g>
          )
        })}
        {t.knob(131, 511, '', 'dt-pick', { r: 20, value: 0 })}
        {t.line([[834, 320], [887, 320]], '#a9a9ac', 1)}{t.btn(887, 291, 961, 344, ['DEVICE', 'IDENTIFY'], found ? 'dark' : 'off', found ? 'dt-identify|' : undefined, 12.5)}
      </>}
      {u.tab === 'SUPPORTED DEVICE' && <>
        {t.rect(169, 111, 815, 540, PLATE)}{t.rect(177, 120, 402, 475, '#17181a')}{t.rect(178, 121, 401, 156, INNER)}{t.text(290, 139, 13, 'DEVICE TYPE', 'is-grey')}
        {range(9).map((i) => { const at = top + i; const m = SUPPORTED[at]; const y = 160 + i * 35; const on = at === u.pick; return <g key={m.model} data-btn={`dt-pick|${at}`} role="button" className="pm7-btn">{t.rect(180, y, 397, y + 32, on ? '#c6c7ca' : '#0b0c0d', 1)}{t.text(186, y + 16, 13, m.model, on ? 'is-dark' : '', 'start')}</g> })}
        {t.knob(225, 511, '', 'dt-pick', { r: 20, value: 0 })}
        {t.rect(436, 113, 801, 391, INNER)}<RackArt t={t} x0={445} y0={121} x1={794} y1={296} model={type?.model ?? ''} big />
        {t.rect(446, 301, 793, 353, '#0b0c0d')}{t.text(453, 317, 13, type?.model ?? '', '', 'start')}{t.text(785, 317, 13, type ? `[ ${type.ins}IN/ ${type.outs}OUT]` : '', '', 'end')}{type?.ha && <>{t.rect(718, 329, 784, 348, '#2ba56b', 1)}{t.text(751, 339, 12, 'REMOTE')}</>}
        {t.rect(490, 416, 607, 529, INNER)}{t.text(548, 430, 12, 'UNIT ID', 'is-grey')}{t.knob(548, 470, '', 'dt-unit', { r: 20, value: 0 })}{t.rect(509, 498, 585, 521, '#0b0c0d', 1)}{t.text(547, 510, 12.5, unitText(u.unit))}
      </>}
      {kbd && <>
        {t.text(83, 105, 10.5, 'DEVICE LABEL', 'is-grey is-plain', 'start')}{textBox(t, 85, 113, 647, 149, u.label, { live: true, size: 15 })}
        {([['ins', 'INPUT', 740], ['outs', 'OUTPUT', 836]] as const).map(([k, l, x]) => t.knob(x, 129, '', `dt-${k}`, { r: 11, value: 17, label: l, up: 20, size: 10.5 }))}
        <Keyboard t={t} y0={161} top={156} bottom={537} only={/[A-Za-z0-9-]/} />
      </>}
      {t.btn(366, 552, 478, 588, 'CANCEL', 'dark', 'close|', 13)}<g opacity={ok ? 1 : 0.4}>{t.btn(549, 552, 661, 588, 'OK', 'dark', ok ? 'dt-ok|' : undefined, 13)}</g>
    </Frame>
  )
}

const SIZES = [['0.25', 'one'], ['0.5', 'three'], ['1.0', 'eight'], ['2.0', 'eighteen']]
const CHAIN = ['Three devices', 'Five devices', 'Ten devices', 'Twenty devices']
/** DANTE SETUP (OM p.131-132, online manual p.303). */
function DanteSetup({ t }: { t: Tools }) {
  const { s } = t
  const set = s.dante.setup
  const u = s.ui.dt
  const draft = u.id !== set.id || u.sec !== set.secondary
  // buttons side by side in one dark frame
  const row = (x0: number, x1: number, y0: number, y1: number, list: [string | string[], boolean, string | undefined][], size = 13) => { const w = (x1 - x0) / list.length; return <g key={`${x0},${y0}`}>{t.rect(x0 - 3, y0 - 3, x1 + 3, y1 + 3, '#1a1b1d', 1.4)}{list.map(([l, on, id], i) => t.btn(x0 + i * w, y0, x0 + (i + 1) * w, y1, l, on ? 'light' : 'dark', id, size))}</g> }
  const cell = (x0: number, x1: number, y: number, l: string, a: 'start' | undefined = 'start') => <g key={`${x0},${y}`}>{t.rect(x0, y - 8, x1 - 1, y + 8, '#2a2b2e')}{t.text(a ? x0 + 5 : (x0 + x1) / 2, y, 10, l, 'is-grey is-plain', a)}</g>
  return (
    <Frame t={t} title="DANTE SETUP" y1={602} tools={slotField(t, 160, 316)}>
      {t.rect(34, 82, 226, 148, PLATE)}{([['DANTE DEVICE LOCKED', 100], ['AES67 MODE', 129]] as const).map(([l, y]) => <g key={l}>{t.rect(42, y - 3, 61, y + 3, '#1c1d1f', 1.6, '#0b0c0d', 0.6)}{t.text(69, y, 12.5, l, 'is-grey', 'start')}</g>)}
      {t.rect(236, 84, 865, 334, PLATE)}{t.rect(243, 89, 625, 173, INNER)}{t.rect(633, 89, 859, 173, INNER)}
      {t.text(434, 104, 13, 'DANTE CONTROLLER ID', 'is-grey')}{t.text(746, 104, 13, 'SECONDARY PORT', 'is-grey')}
      {row(250, 619, 124, 163, ['OFF', '#1', '#2', '#3', '#4'].map((l, i) => [l, u.id === i, `dt-id|${i}`]))}{row(641, 851, 124, 163, SECONDARY.map((l) => [l, u.sec === l, `dt-sec|${l}`]))}
      {t.rect(243, 177, 859, 251, INNER)}{t.text(260, 205, 13, 'After changing this setup, Network Audio Module will be rebooted automatically,', '', 'start')}{t.text(260, 220, 13, 'audio will mute for about 30 seconds.', '', 'start')}
      <g opacity={draft ? 1 : 0.4}>{t.btn(399, 272, 515, 312, 'CANCEL', 'dark', draft ? 'dt-cancel|' : undefined, 13)}{t.btn(583, 272, 698, 312, 'APPLY', 'dark', draft ? 'dt-apply|' : undefined, 13)}</g>
      {t.rect(236, 344, 865, 558, PLATE)}{t.rect(243, 350, 454, 434, INNER)}{t.rect(462, 350, 577, 434, INNER)}{t.rect(586, 350, 859, 434, INNER)}
      {t.text(348, 365, 13, 'DANTE PATCH BY', 'is-grey')}{t.text(519, 365, 13, 'BIT', 'is-grey')}{t.text(593, 365, 13, 'LATENCY (ms)', 'is-grey', 'start')}{t.rect(759, 357, 849, 376, '#0b0c0d', 1)}{t.text(804, 367, 11.5, set.latency.toFixed(set.latency < 0.5 ? 2 : 1))}
      <g opacity={set.id ? 1 : 0.4}>{row(250, 448, 384, 424, PATCH_BY.map((l) => [l.split(' '), set.patchBy === l, set.id ? `dt-by|${l}` : undefined]), 12.5)}</g>
      {row(470, 570, 384, 424, BITS.map((b) => [String(b), set.bit === b, `dt-bit|${b}`]))}{row(592, 852, 384, 424, LATENCIES.map((l) => [l.toFixed(l < 0.5 ? 2 : 1), set.latency === l, `dt-lat|${l}`]))}
      {t.rect(243, 441, 409, 492, INNER)}{t.text(249, 459, 12.5, 'PREFERRED', 'is-grey', 'start')}{t.text(249, 474, 12.5, 'MASTER', 'is-grey', 'start')}{t.btn(351, 446, 402, 487, 'ON', onOff(set.master), 'dt-master|', 13)}
      {t.rect(417, 440, 858, 547, '#17181a')}{cell(418, 470, 450, 'Latency', undefined)}{cell(470, 704, 450, 'Maximum Network Size', undefined)}{cell(704, 857, 450, 'Daisy Chain w/o Switches', undefined)}
      {SIZES.map(([ms, n], i) => <g key={ms}>{cell(418, 470, 468 + i * 17.3, `${ms} ms`)}{cell(470, 704, 468 + i * 17.3, `Gigabit network with ${n} switches`)}{cell(704, 857, 468 + i * 17.3, CHAIN[i])}</g>)}{cell(418, 470, 537.5, '5.0 ms')}{cell(470, 704, 537.5, 'Safe value')}{cell(704, 857, 537.5, 'Safe value')}
      <Lamps t={t} x={877} y={82} on leader={set.master} />
    </Frame>
  )
}

/** A channel or bus as the name boxes write it: "CH 1A(ch 1)". */
function player(s: Tools['s'], side: 'in' | 'out', n: number): string {
  if (side === 'out') { const src = s.patch.dante[n - 1]; return !src ? '' : stripOf(s, src) ? `${screenName(s, src)}(${nameOf(s, src)?.name ?? ''})` : recText(src) }
  const port = `DANTE ${n}`
  const [a, b] = [s.patch.inputs.indexOf(port), s.patch.inputsB.indexOf(port)]
  return a >= 0 ? `CH ${a + 1}A(${s.channels[a].name})` : b >= 0 ? `CH ${b + 1}B(${s.channels[b].name})` : ''
}
const DIAGONAL = 'M-6 -6h2.6v2.6h-2.6ZM-2.6 -2.6h2.6v2.6h-2.6ZM.8 .8h2.6v2.6h-2.6ZM4 4h2.6v2.6h-2.6Z'
/**
 * DANTE PATCH (OM p.137-138, online manual p.317-318): the card's inputs or outputs down, those of the I/O racks across. The list at the left and the
 * bar above jump, their knobs move the selected row and column, the diagonal button patches on as the upper knob turns. Dimmed while it cannot be edited.
 */
function DantePatch({ t, side }: { t: Tools; side: 'in' | 'out' }) {
  const { s } = t
  const u = s.ui.dt
  const all = patchCols(s, side)
  const total = patchRows(s, side).length
  const rows = patchRows(s, side).slice(u.top, u.top + PATCH_ROWS)
  const cols = all.slice(u.left, u.left + PATCH_COLS)
  const edit = patchEditable(s)
  const io = side === 'in' ? 'INPUT' : 'OUTPUT'
  const [cw, x0, y0] = [32.1, 355, 248.5]
  const cx = (i: number) => x0 + i * cw
  const cy = (i: number) => y0 + i * cw
  const count = (c: PatchCol) => (side === 'in' ? s.dante.ins.filter((_, i) => patched(s, 'in', i + 1, c)).length : s.dante.outs[c.slot][c.no - 1] ? 1 : 0)
  const users = (n: number) => (side === 'in' ? (s.dante.ins[n - 1] ? 1 : 0) : all.filter((c) => patched(s, 'out', n, c)).length)
  const far = (n: number) => { if (side === 'in') return s.dante.ins[n - 1] ? sourceText(s, s.dante.ins[n - 1]) : '----'; const c = all.find((x) => patched(s, 'out', n, x)); const d = c && s.dante.rack[c.slot]; return d ? `${d.unit ? unitText(d.unit) : d.label.slice(0, 8)}-${String(c.no).padStart(3, '0')}` : '----' }
  // the bar: every rack as wide as its share, at least a little
  const racks = all.flatMap((c, at) => (at && all[at - 1].slot === c.slot ? [] : [{ slot: c.slot, at, n: all.filter((x) => x.slot === c.slot).length }]))
  const least = racks.length > 12 ? 498 / racks.length : 34
  let at = 357
  const bar = racks.map((r) => { const w = least + ((498 - least * racks.length) * r.n) / all.length; const b = { ...r, x: at, w }; at += w; return b })
  const barX = (i: number) => { const b = bar.find((q) => i >= q.at && i <= q.at + q.n) ?? bar[0]; return b.x + (b.w * (i - b.at)) / b.n }
  const heads = cols.flatMap((c, i) => (i && cols[i - 1].slot === c.slot ? [] : [{ slot: c.slot, i, n: cols.filter((x) => x.slot === c.slot).length }]))
  const listY = (i: number) => 250 + (i / 12) * 23.8
  return (
    <Frame t={t} title="DANTE PATCH" y1={602} tools={u.cont ? <>{t.btn(860, 5, 892, 41, '×', 'dark', 'dt-cont|undo', 22)}{t.btn(896, 5, 928, 41, '✓', 'light', 'dt-cont|ok', 20)}</> : undefined}>
      {t.rect(0, 44, 1027, 84, '#17181a')}{subTabs(t, [['in', 'INPUT'], ['out', 'OUTPUT']], side, 49, 104, 115, (x) => `dt-patch|${x}`)}
      {t.line([[937, 85], [937, 602]], '#101113', 1.2)}
      {t.rect(351, 92, 858, 129, '#1a1b1c', 1)}
      {t.lines(66, 230, 12.5, ['HY SLOT2', io], 'is-grey')}
      {t.rect(11, 247, 118, 538, '#1a1b1c', 1)}
      {range(12).map((i) => <g key={i} data-btn={`dt-jump|row|${i * 12}`} role="button" className="pm7-btn">{t.rect(13, listY(i * 12), 116, listY(i * 12 + 12) - 1.4, PLATE)}{t.text(18, listY(i * 12 + 6) - 0.7, 13, `${i * 12 + 1}-${i * 12 + 12}`, 'is-grey', 'start')}</g>)}
      <path d={t.path(13, listY(u.top), 116, listY(Math.min(total, u.top + 12)) - 1.4)} fill="#8b93a4" fillOpacity={0.24} stroke={RIM} strokeWidth={0.9} pointerEvents="none" />
      {t.line([[66, 543], [66, 552]], '#a9a9ac', 1)}{t.knob(66, 577, '', 'dt-row', { r: 18, value: 0 })}
      <g opacity={edit ? 1 : 0.45}>
        {all.length > 0 && <>
          {bar.map((b) => <g key={b.slot} data-btn={`dt-jump|col|${b.at}`} role="button" className="pm7-btn">{t.rect(b.x, 97, b.x + b.w - 1, 125, PLATE)}{t.text(b.x + b.w / 2, 111, b.w < 30 ? 9 : 13, `#${b.slot + 1}`, 'is-grey')}</g>)}
          <path d={t.path(barX(u.left), 96, barX(Math.min(all.length, u.left + PATCH_COLS)), 126)} fill="#8b93a4" fillOpacity={0.24} stroke={RIM} strokeWidth={0.9} pointerEvents="none" />
          {t.line([[860, 115], [874, 115]], '#a9a9ac', 1)}{t.knob(901, 115, '', 'dt-col', { r: 18, value: 0 })}
          {heads.map((h) => { const d = s.dante.rack[h.slot]; const now = all[u.col]?.slot === h.slot; const [a, b] = [cx(h.i), cx(h.i + h.n) - 1.4]; const ink = now ? 'is-dark is-plain' : 'is-plain'; return <g key={h.slot}>{t.rect(a, 141, b, 153, now ? HEAD : '#55575d')}{t.text((a + b) / 2, 147, 10.5, `#${h.slot + 1}${h.n > 2 ? ` ${d.unit ? unitText(d.unit) : d.label.slice(0, 8)}` : ''}`, ink, undefined, b - a - 2)}{t.rect(a, 154, b, 166, now ? HEAD : '#55575d')}{h.n > 1 && t.text((a + b) / 2, 160, 10.5, io, ink)}</g> })}
        </>}
        {t.rect(318, 174, 353, 247, '#46474c')}{t.btn(321, 217, 350, 245, '', u.cont ? 'light' : 'dark', !edit || !all.length ? undefined : u.cont ? 'dt-cont|ok' : 'dt-cont|start')}
        <path d={DIAGONAL} transform={`translate(${t.x(335.5, 231)} ${t.y(231)}) scale(0.8)`} fill={u.cont ? '#1b202a' : RIM} pointerEvents="none" />
        {cols.map((c, i) => { const now = u.left + i === u.col; const ink = now ? 'is-dark' : ''; return <g key={`${c.slot}.${c.no}`}>{t.rect(cx(i), 167, cx(i + 1) - 1.4, 247, now ? HEAD : '#3a3b40')}{t.text(cx(i) + 15.4, 173.5, 11, String(c.no), ink)}{t.text(cx(i) + 15.4, 240.5, 11, String(count(c)), ink)}</g> })}
        {rows.map((n, i) => {
          const now = u.top + i === u.row
          const ink = now ? 'is-dark' : ''
          return (
            <g key={n}>
              {t.rect(129, cy(i) + 1, 281, cy(i + 1) - 1.4, '#1a1b1d', 0, now ? RIM : '#4a4d52', 0.7)}{t.text(132, cy(i) + 9, 10.6, player(s, side, n), 'is-plain', 'start', 144)}{t.text(132, cy(i) + 20.5, 10.6, far(n), 'is-plain', 'start')}
              {t.rect(284, cy(i) + 1, 316, cy(i + 1) - 1.4, now ? HEAD : '#46474c')}{t.text(300, cy(i) + 16, 12.5, String(n), ink)}{t.rect(318, cy(i) + 1, 353, cy(i + 1) - 1.4, now ? HEAD : '#46474c')}{t.text(335.5, cy(i) + 16, 12.5, String(users(n)), ink)}
              {cols.map((c, k) => (
                <g key={`${c.slot}.${c.no}`} data-btn={edit ? `dt-cell|${u.top + i}|${u.left + k}` : undefined} role={edit ? 'button' : undefined} className={edit ? 'pm7-btn' : undefined}>
                  {t.rect(cx(k), cy(i), cx(k + 1), cy(i + 1), '#1a1a1b')}{t.rect(cx(k) + 3, cy(i) + 3, cx(k + 1) - 4, cy(i + 1) - 4, patched(s, side, n, c) ? 'url(#pm7-w-light)' : 'url(#pm7-w-btn)', 1.6)}
                </g>
              ))}
            </g>
          )
        })}
        {cols.length > 0 && u.row >= u.top && u.row < u.top + PATCH_ROWS && <path d={t.path(x0, cy(u.row - u.top), cx(cols.length), cy(u.row - u.top + 1) - 1)} fill="none" stroke={RIM} strokeWidth={1.2} pointerEvents="none" />}
        {u.col >= u.left && u.col < u.left + cols.length && <path d={t.path(cx(u.col - u.left), y0, cx(u.col - u.left + 1) - 2, cy(rows.length) - 1)} fill="none" stroke={RIM} strokeWidth={1.2} pointerEvents="none" />}
      </g>
      {side === 'in' && <g opacity={edit ? 1 : 0.4}>{trash(t, 946, 560, 1023, 598, 'CLEAR ALL', edit ? 'dt-unpatch|' : '')}</g>}
    </Frame>
  )
}

/** A row of the drawn rack: eight head amps, or output connectors. */
const RX = (i: number) => 570 + i * 36.3
const pins = [[-0.4, -0.15], [0.4, -0.15], [0, 0.4]]
/**
 * DANTE I/O DEVICE [I/O] (OM p.140, online manual p.323): the rack in its place, the 24 places to go to, and the rack's front with its head amps
 * and output connectors. The head amps are those of the channels patched to its inputs.
 */
function IoDevice({ t, slot }: { t: Tools; slot: number }) {
  const { s } = t
  const x = s.dante.rack[slot]
  if (!x?.model) return null
  const live = controllable(s, x)
  const inRows = Math.min(4, Math.ceil(x.ins / 8))
  const outs = Math.min(24, x.outs)
  // a Rio3224 has its AES/EBU pairs 17-24 over the analog outputs
  const outRows = outs > 16 ? [2, 0, 1] : range(Math.ceil(outs / 8))
  const y = (r: number) => 75 + r * 69.8
  return (
    <Frame t={t} title="DANTE I/O DEVICE [I/O]" y1={602} tools={slotField(t, 170, 327)}>
      <g data-btn={`dt-mount|${slot}`} role="button" className="pm7-btn">
        {t.rect(9, 50, 491, 118, '#0b0c0d', 0, '#3a404b', 0.6)}{t.text(20, 68, 19, `# ${slot + 1}`, '', 'start')}{t.text(59, 63, 13, unitText(x.unit), '', 'start')}{hyTag(t, 21, 82, 48, 92)}{t.text(59, 87, 13, x.model, '', 'start')}{x.recall && t.text(175, 87, 13, 'w/RECALL', '', 'start')}
        {t.text(345, 60, 10, 'MODE:', 'is-plain', 'start')}{t.text(345, 70, 10, 'VERSION:', 'is-plain', 'start')}{t.line([[345, 77], [484, 77]], '#a9a9ac', 0.6)}{t.text(345, 85, 10, 'DANTE:', 'is-plain', 'start')}{t.popupMark(484, 54)}
      </g>
      {range(DEVICE_SLOTS).map((k) => {
        const d = s.dante.rack[k]
        const [a, b] = [21 + Math.floor(k / 6) * 116.6, 173 + (k % 6) * 70.5]
        const go = !!d.model && !!d.unit && !!modelOf(d.model)?.ha
        const ink = k === slot ? 'is-dark' : ''
        return (
          <g key={k} opacity={d.model && !go ? 0.5 : 1}>
            {t.btn(a, b, a + 98, b + 44, '', k === slot ? 'white' : 'dark', go ? `dt-slot|${k}` : undefined)}
            <g pointerEvents="none">{t.text(a + 4, b + 12, 12.5, `#${k + 1}`, ink || 'is-grey', 'start')}{d.model && <>{t.text(a + 34, b + 12, 9.5, 'HY2', `is-plain ${ink}`, 'start')}{t.text(a + 4, b + 31, 11.5, d.unit ? d.model : d.label, ink, 'start', 90)}</>}</g>
            {d.model && deviceStatus(s, d) && chip(t, a, b + 47, a + 98, b + 58, deviceStatus(s, d))}
          </g>
        )
      })}
      {t.rect(502, 68, 1026, 566, '#2c2d30')}{[[502, 526], [1003, 1026]].map(([a, b]) => <g key={a}>{range(60).map((k) => t.line([[a, 72 + k * 8.2], [b, 72 + k * 8.2]], '#1c1d1f', 1))}</g>)}{t.rect(526, 71, 1003, 562, '#232427', 0, '#0b0c0d', 0.8)}{[76, 205, 322, 440, 556].flatMap((b) => [533, 996].map((a) => <circle key={`${a}${b}`} cx={t.x(a, b)} cy={t.y(b)} r={1.7} fill="#0b0c0d" stroke="#5e6269" strokeWidth={0.5} />))}
      {t.rect(549, 75, 842, y(inRows + outRows.length) + 2, '#0b0c0d')}
      {range(inRows).map((r) => (
        <g key={r} data-btn={`dt-ha|${slot}|${r}`} role="button" className="pm7-btn">
          {t.rect(550, y(r), 841, y(r) + 67, '#0f1011')}
          {range(Math.min(8, x.ins - r * 8)).map((i) => {
            const at = channelAt(s, slot, r * 8 + i + 1)
            const ha = at && haOf(s, at.port)
            const turn = (-150 + (((ha ? ha.gain : -6) + 6) / 72) * 300) * (Math.PI / 180)
            const [a, b] = [RX(i), y(r) + 34]
            return (
              <g key={i} opacity={ha && live ? 1 : 0.55}>
                {t.rect(a - 15, y(r) + 3, a + 15, y(r) + 14, ha?.phantom ? '#e0302a' : '#26272a')}{t.text(a, y(r) + 8.5, 9.5, '+48V', ha?.phantom ? 'is-plain' : 'is-grey is-plain')}
                <circle cx={t.x(a, b)} cy={t.y(b)} r={7.6} fill="#a9abb0" stroke="#17181a" strokeWidth={0.6} /><path d={`M${t.x(a, b)} ${t.y(b)}l${(Math.sin(turn) * 7).toFixed(2)} ${(-Math.cos(turn) * 7).toFixed(2)}`} stroke="#17181a" strokeWidth={1.2} />
                {x.unit > 0 && <>{t.rect(a - 15, y(r) + 53, a + 15, y(r) + 64, rioOf(s, `Y${x.unit}.${r * 8 + i + 1}`).on ? '#2c86cf' : '#26272a')}{t.text(a, y(r) + 58.5, 9.5, 'HPF', rioOf(s, `Y${x.unit}.${r * 8 + i + 1}`).on ? 'is-plain' : 'is-grey is-plain')}</>}
              </g>
            )
          })}
          {t.popupMark(852, y(r) + 7)}
        </g>
      ))}
      {outRows.map((row, k) => {
        const r = inRows + k
        const aes = row === 2
        return (
          <g key={`o${row}`} data-btn="dt-patch|out" role="button" className="pm7-btn">
            {t.rect(550, y(r), 841, y(r) + 67, '#2c2d30')}
            {range(Math.min(8, outs - row * 8)).map((i) => (!aes || i % 2 === 0) && (
              <g key={i}>
                {aes ? t.text(RX(i) + 18, y(r) + 8.5, 9.5, `AES/EBU ${i + 1}/${i + 2}`, 'is-grey is-plain') : t.text(RX(i), y(r) + 8.5, 9.5, String(row * 8 + i + 1), 'is-grey is-plain')}
                <g transform={`translate(${t.x(RX(i) + (aes ? 18 : 0), y(r) + 38)} ${t.y(y(r) + 38)})`}><circle r={9} fill="#0b0c0d" stroke="#5e6269" strokeWidth={0.8} />{pins.map(([a, b]) => <circle key={`${a}${b}`} cx={a * 9} cy={b * 9} r={1.3} fill="#d9cf5a" />)}</g>
              </g>
            ))}
            {t.popupMark(852, y(r) + 7)}
          </g>
        )
      })}
      {chip(t, 886, 77, 973, 89, live ? 'CONTROLLABLE' : 'DISCOVERING', 10)}<Lamps t={t} x={878} y={98} on={live} leader={false} />
      {hasOnly(x.model) && <g opacity={onlyEditable(s, x) ? 1 : 0.4}>{t.btn(890, y(inRows + outRows.length - 1) + 22, 970, y(inRows + outRows.length - 1) + 56, ['REMOTE', 'ONLY'], onOff(x.only), onlyEditable(s, x) ? `dt-only|${slot}` : undefined, 12.5)}</g>}
    </Frame>
  )
}

/** I/O DEVICE behind the head amps (online manual p.325): +48V, A.GAIN with its meter, GC of eight inputs. HPF and FREQUENCY of the rack below (OM p.140). */
function IoHa({ t, slot, tab }: { t: Tools; slot: number; tab: number }) {
  const { s } = t
  const x = s.dante.rack[slot]
  if (!x?.model) return null
  return (
    <Frame t={t} title={`I/O DEVICE #${slot + 1}`} y1={602} tools={<>{t.rect(172, 7, 750, 37, '#0f1011', 1.4)}{t.text(201, 22, 13, 'DSP HY SLOT2', 'is-btn', 'start')}{t.text(323, 22, 13, unitText(x.unit), 'is-btn', 'start')}</>}>
      {t.rect(0, 44, 1027, 88, '#232425')}{t.line([[0, 88], [1027, 88]], '#101113', 1.4)}
      {range(Math.ceil(Math.min(32, x.ins) / 8)).map((k) => t.btn(9 + k * 127, 48, 125 + k * 127, 83, `INPUT ${k * 8 + 1}-${k * 8 + 8}`, k === tab ? 'white' : 'dark', `dt-ha|${slot}|${k}`, 13))}
      {range(9).map((i) => <g key={i}>{t.line([[172 + i * 85.5, 90], [172 + i * 85.5, 602]], RULE, 1.2)}</g>)}
      {range(8).map((i) => {
        const no = tab * 8 + i + 1
        const at = channelAt(s, slot, no)
        const c = 214.7 + i * 85.5
        const ha = at && haOf(s, at.port)
        const gc = ha?.gc ? ha.gain - ha.gcGain : 0
        const own = x.unit ? `Y${x.unit}.${no}` : ''
        return (
          <g key={no}>
            {t.text(c, 102, 12.5, String(no), 'is-grey')}{t.field(c - 36, 114, c + 37, 152, at ? `CH${at.ch + 1}${s.patch.useB[at.ch] ? 'B' : 'A'}` : '----', { size: 12.5 })}
            {t.rect(c - 38, 159, c + 39, 301, PLATE, 2)}
            {at && ha ? <>
              {t.btn(c - 34, 163, c + 5, 187, '+48V', ha.phantom ? 'red' : 'off', `io|phantom|${at.port}`, 12.5)}
              {t.knob(c, 231, '', `io:gain:${at.port}`, { label: 'A.GAIN' })}<Seg t={t} x={c - 34} y={212} h={38} w={8} read={(m) => (m.ins?.[at.port] ?? -Infinity) + gc} steps={[0, -3, -6, -12, -18, -24, -30, -40, -50, -60]} />
              {t.btn(c - 34, 265, c + 36, 297, 'GC', ha.gc ? 'blue' : 'off', `io|gc|${at.port}`, 13)}
            </> : <g opacity={0.4}>{t.btn(c - 34, 163, c + 5, 187, '+48V', 'off', undefined, 12.5)}{t.text(c, 202, 11, 'A.GAIN', 'is-grey')}{t.btn(c - 34, 265, c + 36, 297, 'GC', 'off', undefined, 13)}</g>}
            {own && <>
              {t.rect(c - 38, 423, c + 39, rioHasFreq(x.model) ? 528 : 461, PLATE, 2)}{t.btn(c - 34, 426, c + 36, 457, 'HPF', rioOf(s, own).on ? 'blue' : 'off', `io|rhpf|${own}`, 13)}
              {rioHasFreq(x.model) && t.knob(c, 494, '', `io:rfreq:${own}`, { label: 'FREQUENCY' })}
            </>}
          </g>
        )
      })}
    </Frame>
  )
}

/** Whichever HY SLOT2 window is open over SYSTEM CONFIG. */
/** I/O SELECT behind an empty M1-M8 of TWINLANe (OM p.124, picture: online manual p.283): the rack set there before it is connected. */
function RackSelect({ t, unit }: { t: Tools; unit: number }) {
  const pick = t.s.ui.dt.pick
  const kind = (i: number) => (pick === i ? 'light' : 'dark')
  return (
    <Frame t={t} title="I/O SELECT" y1={602} tools={<>{t.rect(156, 7, 311, 38, '#08090b', 1.4)}{t.text(170, 23, 13, `M${unit}`, '', 'start')}</>}>
      {t.btn(859, 63, 1013, 106, 'BLANK', kind(0), 'tw-pick|0', 13)}
      {([[323, 1, 'RPio622'], [548, 2, 'RPio222']] as const).map(([x, i, name]) => (
        <g key={name}>
          {t.btn(x, 264, x + 158, 347, '', kind(i), `tw-pick|${i}`)}
          <g opacity={pick === i ? 1 : 0.6}><RackFront t={t} box={i === 1 ? [x + 6, 270, x + 76, 341] : [x + 8, 288, x + 76, 324]} small={i === 2} /></g>
          <g pointerEvents="none">{t.text(x + 118, 306, 13, name, pick === i ? 'is-dark' : 'is-grey')}</g>
        </g>
      ))}
      {t.btn(361, 558, 479, 597, 'CANCEL', 'dark', 'close|', 13)}{t.btn(546, 558, 662, 597, 'OK', 'dark', 'tw-ok|', 13)}
    </Frame>
  )
}

export function DanteWindows({ t }: { t: Tools }) {
  const [verb, a, b] = t.s.ui.sub.split('|')
  if (verb === 'tw-sel') return <RackSelect t={t} unit={Number(a)} />
  if (verb === 'dt-sel') return <DeviceSelect t={t} slot={Number(a)} />
  if (verb === 'dt-ha') return <IoHa t={t} slot={Number(a)} tab={Number(b) || 0} />
  if (verb === 'dt-io') return <IoDevice t={t} slot={Number(a)} />
  if (verb === 'dt-setup') return <DanteSetup t={t} />
  if (verb === 'dt-patch') return <DantePatch t={t} side={a === 'out' ? 'out' : 'in'} />
  return null
}
