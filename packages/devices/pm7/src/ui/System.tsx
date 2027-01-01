// The windows of the SETUP screen about the system itself: SYSTEM CONFIG (OM p.110, System Setup Guide p.39), DEVICE SYNC (p.111),
// DELAY COMPENSATION (p.128), WORD CLOCK (p.129), Dante (p.130-131), MIDI/GPI (p.374-384), MAINTENANCE (p.387-391), DATE/TIME (p.396),
// CONSOLE LOCK (p.399-400). In the places of the manual's pictures; what those show of the CS-R10 is this console's here.

import { offlineRacks, rackModel, offUses } from '../model/twin'
import { useEffect, useState, type ReactNode } from 'react'
import { getPath } from '../model/menuPath'
import type { IoRack, Pm7State } from '../model/state'
import { clockText, datePart, gpoActive, wallNow } from '../model/system'
import { CardWindow, PsuRow, RackFront, UnitWindow } from './IoRack'
import { HySlot } from './Dante'
import { cardOf, rackUses } from '../model/io'
import { CAL_POSITIONS, LOG_TYPES, logPage, logTime, logWord, trimCards, trimComps, trimOf, trimPorts } from '../model/maint'
import { CsvWindow, SaveLoad } from './Files'
import { opt, put, range, subTabs, tog } from './menuParts'
import { words } from './Setup'
import { ControlPage, ProgramPage, StartPage } from './MidiPages'
import { midiLamps } from '../midiLamps'
import { useStore } from 'zustand'
import { Dialog, Frame, kit, onOff, type Lines, type Tools } from './windowParts'

const PLATE = '#343538'
const WIRE = '#4a4b4f'
const tabBar = (t: Tools) => t.rect(3, 45, 1024, 83, '#17181a')
/** The CSD-R7 as the small pictures show it, and its DSP. */
function Surface({ t, x, y, w, h }: { t: Tools; x: number; y: number; w: number; h: number }) {
  const u = (a: number, b: number, c: number, d: number, fill: string) => t.rect(x + a * w, y + b * h, x + c * w, y + d * h, fill)
  return <g pointerEvents="none">{u(0, 0, 1, 1, '#5b5e64')}{[0.02, 0.32].map((a) => <g key={a}>{u(a, 0.06, a + 0.22, 0.36, '#0d1118')}{u(a + 0.02, 0.1, a + 0.13, 0.2, '#8fa3b5')}{range(6).map((i) => <g key={i}>{u(a + i * 0.045, 0.46, a + 0.018 + i * 0.045, 0.94, '#24262b')}</g>)}</g>)}{u(0.62, 0.04, 0.98, 0.42, '#c9ccd2')}{range(8).map((i) => <g key={i}>{u(0.63 + i * 0.043, 0.5, 0.648 + i * 0.043, 0.94, '#24262b')}</g>)}</g>
}
const psu = (t: Tools, x: number, y: number) => <g>{t.rect(x, y, x + 80, y + 18, '#0f1011', 1.4)}{t.text(x + 26, y + 10, 10.5, 'PSU A', 'is-plain is-grey')}{t.text(x + 56, y + 10, 10.5, 'B', 'is-plain is-grey')}{[43, 65].map((a) => <circle key={a} cx={t.x(x + a, y + 10)} cy={t.y(y + 10)} r={1.6} fill="#53c288" />)}</g>

/** An RPio622 on TWINLANe in its place of SYSTEM CONFIG: the unit, its supplies (green on, red off) and +48V MASTER (red on). */
function Rack({ t, x, r, model = 'RPio622', virtual }: { t: Tools; x: number; r: IoRack; model?: string; virtual?: boolean }) {
  return (
    <g data-rack={virtual ? undefined : `M${r.unit}`} data-rack-offline={virtual ? `M${r.unit}` : undefined}>
      <PsuRow t={t} x={x + 4} y={120} a={virtual ? undefined : r.psuA} b={virtual ? undefined : r.psuB} />
      <RackFront t={t} box={model === 'RPio222' ? [x + 8, 146, x + 68, 182] : [x + 8, 129, x + 68, 196]} small={model === 'RPio222'} v48={virtual ? undefined : r.v48} status={virtual ? undefined : r.psuA && r.psuB ? '#35a35c' : '#e6c12d'} virtual={virtual} />
      {t.text(x + 38, 207, 12, String(virtual ? offUses(t.s, r.unit) : rackUses(t.s, r.unit)))}
    </g>
  )
}
function Config({ t, hy }: { t: Tools; hy: boolean }) {
  return (
    <Frame t={t} title="SYSTEM CONFIG" y1={602}>
      {tabBar(t)}{subTabs(t, [['setup/config', 'TWINLANe'], ['setup/hy', 'HY SLOT2']], hy ? 'setup/hy' : 'setup/config', 49, 104, 115)}
      {hy ? <HySlot t={t} surface={(x, y, w, h) => <Surface t={t} x={x} y={y} w={w} h={h} />} /> : (
        <g>
          {range(8).map((i) => <g key={i}>{t.rect(157 + i * 85, 92, 239 + i * 85, 219, PLATE, 2)}{t.text(198 + i * 85, 102, 13, `M${i + 1}`, 'is-grey')}{t.field(160 + i * 85, 112, 236 + i * 85, 217, '', { id: t.s.racks.some((r) => r.unit === i + 1) || t.s.offRacks.includes(i + 1) ? `page|setup/io/M${i + 1}` : `tw-sel|${i + 1}` })}{t.s.racks.filter((r) => r.unit === i + 1).map((r) => <g key={r.unit}><Rack t={t} x={160 + i * 85} r={r} />{t.line([[198 + i * 85, 219], [198 + i * 85, 235]], '#3f9f6e', 2)}</g>)}{offlineRacks(t.s).includes(i + 1) && <Rack t={t} x={160 + i * 85} model={rackModel(t.s, i + 1)} virtual r={{ unit: i + 1, psuA: false, psuB: false, v48: false }} />}</g>)}
          {t.rect(848, 173, 1015, 219, '#17181a', 1.4)}{t.text(931, 187, 13, 'TWINLANe', 'is-grey')}{t.text(931, 206, 13, `${t.s.racks.reduce((n, r) => n + rackUses(t.s, r.unit), 0) + offlineRacks(t.s).reduce((n, u) => n + offUses(t.s, u), 0)}/400 channels used`, 'is-grey')}
          {t.line([[157, 235], [1014, 235]], '#3f9f6e', 2)}
          {t.rect(9, 250, 262, 436, PLATE, 2)}{t.text(61, 259, 13, 'CSD-R7', 'is-grey')}{psu(t, 22, 268)}
          {t.line([[231, 248], [231, 240]], '#3f9f6e', 3)}{t.rect(209, 256, 256, 280, '#0f1011', 1.4)}{t.text(232, 269, 14, '0')}
          {t.text(61, 310, 13, 'CS1', 'is-grey')}{t.field(15, 320, 109, 385, '', { id: 'page|setup/io/CS1' })}<Surface t={t} x={21} y={336} w={82} h={42} />
          {t.line([[110, 358], [162, 358]], '#3f9f6e', 2)}
          {t.text(213, 330, 13, 'DSP', 'is-grey')}{t.field(163, 337, 256, 403, '')}{t.rect(169, 353, 250, 397, '#2c5a3c')}{t.rect(195, 366, 232, 388, '#8b8f94')}{t.rect(170, 354, 193, 376, '#0f1011', 1.4)}{t.text(181, 366, 13, '1')}
          {t.rect(200, 356, 244, 371, '#35a35c', 1.4)}<path d={`M${t.x(208, 367)} ${t.y(367)}v-3.6h3v3.6h3v-3.6h3v3.6h3v-3.6h3.4`} stroke="#fff" fill="none" strokeWidth={0.8} />
          {t.rect(9, 446, 115, 537, PLATE, 2)}{t.text(61, 456, 13, 'CS2', 'is-grey')}{t.field(15, 465, 109, 531, '')}{t.line([[112, 485], [122, 485], [127, 480], [127, 378], [132, 372], [162, 372]], WIRE, 1.6)}
        </g>
      )}
    </Frame>
  )
}
/** NETWORK of the control surface, and of the Dante card. */
function Network({ t, at, title, tag }: { t: Tools; at: 'net' | 'dnet'; title: string; tag?: string }) {
  return (
    <Frame t={t} title={title} y1={602}>
      {tabBar(t)}{tag && <>{t.rect(163, 9, 319, 38, '#0f1011', 1.4)}{t.text(249, 24, 12.5, tag)}</>}
      {t.rect(57, 208, 974, 441, PLATE, 2)}{t.text(509, 227, 13, tag ? 'SLOT IP SETTING' : 'IP SETTING', 'is-grey')}
      {put(t, 354, 261, 510, 303, 'AUTO (DHCP)', `setup.${at}.dhcp`, true, 13)}{put(t, 513, 261, 669, 303, 'STATIC IP', `setup.${at}.dhcp`, false, 13)}
      {([['IP ADDRESS', 'ip'], ['SUBNET MASK', 'mask'], ['GATEWAY ADDRESS', 'gw']] as const).map(([l, k], g) => {
        const x = 67 + g * 299
        return <g key={k} opacity={getPath(t.s, `setup.${at}.dhcp`) ? 0.4 : 1}><path d={t.path(x, 324, x + 294, 422, 1.6)} fill="none" stroke="#8d8f94" strokeWidth={0.8} />{t.rect(x + 88, 320, x + 206, 340, PLATE)}{t.text(x + 147, 333, 12, l, 'is-grey')}{range(4).map((i) => t.knob(x + 41 + i * 75, 370, '', `@setup.${at}.${k}.${i}`, { r: 19, value: 38, boxed: true, size: 12 }))}</g>
      })}
    </Frame>
  )
}
function Sync({ t }: { t: Tools }) {
  const arrow = (x: number, y: number, on: boolean, left: boolean, n: number) => <g key={`${n}${left}`}>{t.btn(x, y, x + 47, y + 40, '', onOff(on), `put|setup.sync.${n}|${left}`)}<path d="M-9 0L-1 -7V-3H9V3H-1V7Z" transform={`translate(${t.x(x + 23, y + 20)} ${t.y(y + 20)}) scale(${left ? 0.58 : -0.58} 0.58)`} fill={on ? '#111' : '#a9a9ac'} pointerEvents="none" /></g>
  const pair = (y: number, n: number) => <g key={n}>{t.line([[142, y + 24], [298, y + 24]], WIRE, 2.4)}{t.rect(163, y, 278, y + 49, '#2c2d2f')}{arrow(171, y + 4, t.s.setup.sync[n], true, n)}{arrow(224, y + 4, !t.s.setup.sync[n], false, n)}</g>
  return (
    <Frame t={t} title="DEVICE SYNC" y1={602}>
      {t.line([[104, 92], [142, 92], [142, 567]], WIRE, 2.4)}{t.rect(8, 50, 103, 124, PLATE, 2)}{t.text(55, 64, 13.5, 'CS', 'is-grey')}<Surface t={t} x={14} y={74} w={82} h={44} />
      {t.btn(8, 205, 103, 299, 'SYNC', 'off')}
      {pair(134, 0)}{t.rect(297, 113, 559, 186, PLATE, 2)}{t.text(433, 124, 13.5, 'DSP', 'is-grey')}{t.rect(304, 137, 386, 180, '#75797f', 1)}{range(9).map((i) => t.line([[334 + i * 4, 142], [334 + i * 4, 175]], '#3a3c41', 1))}<circle cx={t.x(352, 158)} cy={t.y(158)} r={2.4} fill="#b9bcc2" stroke="#333" strokeWidth={0.8} />{t.rect(392, 140, 554, 176, '#0f1011', 1.4)}{t.text(398, 149, 13.5, 'DSP', '', 'start')}
      {range(8).map((i) => { const y = 206 + i * 48; return <g key={i}>{pair(y, i + 1)}{t.rect(297, y + 2, 559, y + 47, PLATE, 2)}{t.text(349, y + 25, 13.5, `M${i + 1}`, 'is-grey')}{t.rect(392, y + 6, 554, y + 42, '#0f1011', 1.4)}{t.rect(462, y + 7, 551, y + 19, '#1b1c1e')}{t.text(398, y + 14, 13.5, t.s.racks.some((r) => r.unit === i + 1) ? 'RPio622' : '----', '', 'start')}</g> })}
    </Frame>
  )
}
function WordClock({ t }: { t: Tools }) {
  const now = t.s.setup.clock
  const [BLUE, YELLOW, RED] = ['#4aa3df', '#d8d62c', '#e0302a']
  const lamp = (x: number, y: number, c: string) => t.rect(x, y, x + 19, y + 6, c, 1, '#0d0e10', 0.6)
  const inside = now.endsWith('kHz')
  const source = (x: number, y: number, label: string[], v: string, color: string) => <g key={v}>{lamp(x + 40, y - 9, now === v ? (color === YELLOW ? BLUE : color) : color)}{put(t, x, y, x + 102, y + 40, label, 'setup.clock', v, 13)}</g>
  return (
    <Frame t={t} title="WORD CLOCK" y1={602}>
      {t.text(19, 67, 13, 'STATUS', 'is-grey', 'start')}{t.rect(16, 78, 177, 111, '#0f1011', 1.4)}{t.text(23, 96, 13, inside ? now.replace(' ', '') : 'UNLOCKED', '', 'start')}
      {t.rect(192, 66, 502, 112, PLATE, 2)}{lamp(201, 74, BLUE)}{lamp(201, 97, YELLOW)}{lamp(399, 74, RED)}{lamp(399, 97, '#2a2b2e')}{t.line([[389, 74], [389, 104]], '#8d8f94', 0.8)}
      {t.text(225, 77, 12, 'LOCKED', 'is-grey', 'start')}{t.text(225, 100, 12, "LOCKED BUT NOT SYNC'ED", 'is-grey', 'start')}{t.text(423, 77, 12, 'UNLOCKED', 'is-grey', 'start')}{t.text(423, 100, 12, 'UNKNOWN', 'is-grey', 'start')}
      {t.rect(15, 144, 501, 534, '#46484f', 2)}{t.text(258, 156, 13.5, 'WORD CLOCK SOURCE', 'is-grey')}{t.line([[30, 262], [486, 262]], '#1d1e20', 1)}
      {['96 kHz', '88.2 kHz', '48 kHz', '44.1 kHz'].map((v, i) => source(42 + i * 110, 195, ['INT', v], v, YELLOW))}
      {source(42, 290, ['WORD CLOCK', 'IN'], 'WORD CLOCK IN', RED)}{source(262, 360, ['FROM', 'HY SLOT 2'], 'HY SLOT 2', RED)}{t.line([[310, 401], [310, 414]], '#a9a9ac', 1)}<path d={t.path(265, 414, 361, 508, 3)} fill="none" stroke="#a9a9ac" strokeWidth={1} />
      {t.rect(543, 144, 755, 438, PLATE, 2)}{t.text(649, 156, 13.5, 'TWINLANe', 'is-grey')}{now !== 'SLAVE' && t.line([[502, 227], [607, 227]], '#a9a9ac', 0.8)}
      {t.btn(609, 196, 688, 258, 'MASTER', now === 'SLAVE' ? 'dark' : 'white', now === 'SLAVE' ? 'put|setup.clock|96 kHz' : undefined, 13.5)}{t.btn(609, 323, 688, 386, 'SLAVE', now === 'SLAVE' ? 'white' : 'dark', 'put|setup.clock|SLAVE', 13.5)}{t.text(649, 401, 13.5, 'FROM HY SLOT 1', 'is-grey')}
    </Frame>
  )
}
function Compensation({ t }: { t: Tools }) {
  const G = '#a4a5a8'
  const box = (x: number, y: number, label: string) => <g key={`${x}${y}`}><path d={t.path(x, y - 16, x + 69, y + 16, 2)} fill="none" stroke={G} strokeWidth={1} />{t.text(x + 34, y, 13, label, 'is-grey')}</g>
  const head = (x: number, title: string, path: string) => <g key={path}>{t.rect(x, 144, x + 256, 502, PLATE, 2)}{t.text(x + 128, 160, 13.5, title, 'is-grey')}{tog(t, x + 41, 174, x + 215, 219, 'COMPENSATE', `setup.${path}`)}{t.line([[x, 230], [x + 256, 230]], '#1a1b1d', 1)}</g>
  const dot = (x: number, y: number) => <circle key={`${x}${y}`} cx={t.x(x, y)} cy={t.y(y)} r={1.7} fill={G} />
  const to = (x0: number, x1: number, y: number, from?: boolean) => <g key={y}>{t.line([[x0, y], [x1 - 10, y]], G, 1)}{t.line([[x1 - 13, y - 6], [x1 - 3, y], [x1 - 13, y + 6]], 'none', 0, G)}{from && dot(x0, y)}</g>
  return (
    <Frame t={t} title="DELAY COMPENSATION" y1={602}>
      {head(76, 'INPUT INSERTS', 'compIn')}{head(386, 'OUTPUT BUSES', 'compBus')}{head(696, 'OUTPUT INSERTS', 'compOut')}
      {t.text(204, 256, 13, 'CH 1-120', 'is-grey')}{[282, 348, 414].map((y, i) => <g key={y}>{t.line([[102, y], [120, y]], G, 1)}{t.line([[190, y], [218, y]], G, 1)}{t.line([[288, y], [306, y]], G, 1)}{box(120, y, 'INS1')}{box(219, y, 'INS2')}{t.line([[722, y], [789, y]], G, 1)}{t.line([[859, y], [926, y]], G, 1)}{box(789, y, 'INS')}{t.text(824, y - 26, 13, ['MIX', 'STEREO A/B', 'MATRIX'][i], 'is-grey')}</g>)}
      {[204, 824].flatMap((x) => [446, 460, 474, 488].map((y) => dot(x, y)))}
      {([[460, 'MIX'], [514, 'ST'], [568, 'MTRX']] as const).map(([x, l]) => <g key={l}>{t.text(x, 256, 13, l, 'is-grey')}{t.line([[x, 263], [x, 484]], G, 1)}</g>)}
      {to(412, 460, 282)}{to(412, 514, 315)}{to(412, 568, 348)}{to(460, 514, 381, true)}{to(460, 568, 414, true)}{to(514, 568, 447, true)}
    </Frame>
  )
}

const GPI_TABS: [string, string | string[]][] = [['setup/gpi', ['MIDI', 'SETUP']], ['setup/pc', ['PROGRAM', 'CHANGE']], ['setup/cc', ['CONTROL', 'CHANGE']], ['setup/gpi2', 'GPI'], ['setup/fstart', ['FADER', 'START']]]
/** Tabs whose pages belong to external gear are drawn only. */
const tabs = (t: Tools, list: [string, string | string[]][], now: string, w: number, step: number) => <>{tabBar(t)}{list.map(([id, l], i) => t.btn(11 + i * step, 49, 11 + w + i * step, 82, l, id === now ? 'tab' : 'dark', id ? `page|${id}` : undefined, 13))}</>
function Midi({ t }: { t: Tools }) {
  const m = 'setup.midi.'
  const lamps = useStore(midiLamps)
  const rows: [string[], number, number][] = [[['CH'], 115, 227], [['PROGRAM', 'CHANGE'], 243, 361], [['CONTROL', 'CHANGE'], 377, 464], [['OTHER COMMANDS', '( MTC / MMC )'], 480, 567]]
  const b = (x: number, y: number, l: string, k: string) => tog(t, x, y, x + 88, y + 40, l, m + k)
  return (
    <Frame t={t} title="MIDI / GPI" y1={602}>
      {tabs(t, GPI_TABS, 'setup/gpi', 93, 110)}{t.rect(176, 92, 854, 590, '#323335', 2)}
      {rows.map(([l, y0, y1]) => <g key={y0}>{t.rect(180, y0, 654, y1, '#46474a', 2)}{l.map((w, i) => t.text(186, (y0 + y1) / 2 + (i - (l.length - 1) / 2) * 16, 13.5, w, 'is-grey', 'start'))}</g>)}
      {[['Tx', 381], ['Rx', 489], ['ECHO', 598]].map(([l, x]) => t.text(x as number, 105, 13.5, l as string, 'is-grey'))}{[327, 436, 545].map((x) => <path key={x} d={`M${t.x(x, 92)} ${t.y(92)}L${t.x(x, 566)} ${t.y(566)}`} stroke="#8d8f94" strokeWidth={0.6} strokeDasharray="1.2 1.2" />)}
      {[342, 451].map((x) => <g key={x}><circle cx={t.x(x, 136)} cy={t.y(136)} r={2} fill={lamps[x === 342 ? 'tx' : 'rx'] ? '#53c288' : '#17181a'} stroke="#0d0e10" />{t.text(x + 12, 136, 10.5, 'SIGNAL', 'is-grey', 'start')}</g>)}{opt(t, 337, 151, 425, 191, `${m}txCh`)}{opt(t, 446, 151, 534, 191, `${m}rxCh`)}
      {b(337, 281, 'Tx', 'pcTx')}{b(446, 281, 'Rx', 'pcRx')}{b(555, 281, 'ECHO', 'pcEcho')}{b(337, 399, 'Tx', 'ccTx')}{b(446, 399, 'Rx', 'ccRx')}{b(555, 399, 'ECHO', 'ccEcho')}{b(555, 504, 'ECHO', 'echo')}
      {t.rect(662, 243, 850, 361, '#46474a', 2)}{t.text(756, 253, 13.5, 'MODE', 'is-grey')}{put(t, 686, 269, 755, 303, 'SINGLE', `${m}pcMode`, 'SINGLE', 13)}{put(t, 756, 269, 826, 303, 'MULTI', `${m}pcMode`, 'MULTI', 13)}{t.line([[688, 305], [688, 329], [700, 329]], '#7b7d82', 1)}{t.rect(701, 308, 826, 351, '#58595d', 2)}{tog(t, 706, 311, 760, 347, 'OMNI', `${m}omni`, 13)}{tog(t, 766, 311, 820, 347, 'BANK', `${m}bankSel`, 13)}
    </Frame>
  )
}
function Gpi({ t }: { t: Tools }) {
  const g = t.s.setup.gpi
  const lamp = (x: number, y: number, l: string, on: boolean) => <g key={`${l}${y}`}>{t.rect(x, y, x + 39, y + 11, on ? '#cfe234' : '#26272a', 0.6, on ? undefined : '#3c3e43', 0.5)}{t.text(x + 20, y + 6, 9.5, l, on ? 'is-dark is-plain' : 'is-dim is-plain')}</g>
  const polar = (x: number, y: number, path: string, high: boolean) => <g key={path}>{t.btn(x, y, x + 59, y + 42, '', onOff(!high), `put|${path}|false`)}{t.btn(x + 60, y, x + 119, y + 42, '', onOff(high), `put|${path}|true`)}{[0, 1].map((k) => <path key={k} d={k ? 'M-5 3H-2.4V-3H2.4V3H5' : 'M-5 -3H-2.4V3H2.4V-3H5'} transform={`translate(${t.x(x + 30 + k * 60, y + 21)} ${t.y(y + 21)})`} fill="none" stroke={(k === 1) === high ? '#111' : '#8d8f94'} strokeWidth={1.4} pointerEvents="none" />)}</g>
  const field = (x: number, y: number, a: string, id: string) => { const w = words(a); return <g key={id} data-btn={id} role="button" className="pm7-btn">{t.rect(x, y, x + 201, y + 51, '#0f1011', 1.4, '#3a3c40', 0.8)}{t.line([[x + 7, y + 18], [x + 194, y + 18]], '#a9a9ac', 0.6)}{w.slice(0, 3).map((v, i) => t.text(x + 100, y + 10 + i * 16, 12.5, v))}{t.popupMark(x + 190, y + 7)}</g> }
  return (
    <Frame t={t} title="MIDI / GPI" y1={602}>
      {tabs(t, GPI_TABS, 'setup/gpi2', 97, 111)}{t.line([[514, 92], [514, 592]], '#a9a9ac', 1)}
      {range(8).map((i) => {
        const y = 91 + i * 63
        const [latch, out] = [g.latch[i], gpoActive(t.s, i)]
        // an active output grounds its port, or opens it when the polarity is the other
        const open = out === g.outHigh[i]
        return (
          <g key={i}>
            {t.rect(14, y, 507, y + 58, '#2c2d30', 2)}{t.text(33, y + 12, 13, `IN${i + 1}`, 'is-grey')}{lamp(22, y + 26, 'HIGH', false)}{lamp(22, y + 41, 'LOW', true)}<path d="M-1.8 -3L2 0L-1.8 3Z" transform={`translate(${t.x(72, y + 29)} ${t.y(y + 29)})`} fill="#8d8f94" />
            <g data-btn={`tog|setup.gpi.latch.${i}`} role="button" className="pm7-btn">{t.rect(83, y + 9, 162, y + 51, 'url(#pm7-w-btn)', 1.6, '#111214', 1)}{t.text(122, y + 20, 12.5, 'LATCH', latch ? 'is-btn' : 'is-dim is-btn')}{t.text(122, y + 41, 12.5, 'UNLATCH', latch ? 'is-dim is-btn' : 'is-btn')}{t.line([[91, y + 31], [155, y + 31]], '#7b7d82', 0.7)}</g>
            {field(171, y + 4, g.in[i], `udk|gpi|0|${i}`)}{polar(380, y + 9, `setup.gpi.inHigh.${i}`, g.inHigh[i])}
            {t.rect(521, y, 1018, y + 58, '#2c2d30', 2)}{field(529, y + 4, g.out[i], `udk|gpo|0|${i}`)}{t.btn(738, y + 9, 820, y + 51, '', t.s.ui.setup.test[i] ? 'light' : 'dark', `gpo-test|${i}`)}{t.text(769, y + 30, 13, 'TEST', t.s.ui.setup.test[i] ? 'is-dark is-btn' : 'is-btn')}<path d="M-4 -1H0V-3.4L4 0L0 3.4V1H-4Z" transform={`translate(${t.x(800, y + 30)} ${t.y(y + 30)})`} fill={t.s.ui.setup.test[i] ? '#111' : '#eef1f6'} pointerEvents="none" />{polar(829, y + 9, `setup.gpi.outHigh.${i}`, g.outHigh[i])}
            <path d="M1.8 -3L-2 0L1.8 3Z" transform={`translate(${t.x(960, y + 29)} ${t.y(y + 29)})`} fill="#8d8f94" />{t.text(991, y + 12, 13, `OUT${i + 1}`, 'is-grey')}{i < 7 ? <>{lamp(970, y + 26, 'HiZ', open)}{lamp(970, y + 41, 'LOW', !open)}</> : <>{lamp(970, y + 26, 'ON', !open)}{lamp(970, y + 41, 'OFF', open)}</>}
          </g>
        )
      })}
    </Frame>
  )
}

/** The software of this console and its licences (the site's own parts; Yamaha's firmware list is not at hand). */
const LICENSES: [string, string][] = [['React', 'MIT License'], ['Zustand', 'MIT License'], ['Immer', 'MIT License'], ['lamejs (MP3 encoder)', 'GNU LGPL v2'], ['Source Sans 3 (font)', 'SIL Open Font License 1.1']]
const MAINT_TABS: [string, string | string[]][] = [['setup/maint', ['FIRMWARE', 'VER']], ['setup/fcal', 'FADER CALIB'], ['setup/tcal', 'TOUCH CALIB'], ['setup/init', 'INITIALIZATION'], ['setup/trim', 'PORT TRIM'], ['setup/log', 'SYSTEM LOG'], ['setup/lic', 'LICENSE']]
function Maintenance({ t, page }: { t: Tools; page: string }) {
  const { dev, init, calib, cal } = t.s.ui.setup
  // the version of the operation manual. TODO(verify) the parts' own numbers are the CS-R10's
  const version = (d: string) => (d === 'CS1' || d === 'DSP' ? 'V2.00' : '----')
  const device = (x: number, y: number, d: string) => <g key={d}>{t.btn(x, y, x + 69, y + 32, d, d === dev ? 'white' : 'dark', `dev|${d}`, 13)}{t.rect(x + 78, y + 4, x + 158, y + 28, '#0f1011', 1.4)}{t.text(x + 118, y + 17, 13, version(d))}</g>
  const head = (a: string, b: string) => <>{t.rect(3, 83, 1024, 126, '#1c1d1f')}{t.rect(3, 128, 1024, 602, '#323335')}{a && t.text(99, 177, 16, a, 'is-grey', 'start')}{b && t.text(99, 207, 16, b, 'is-grey', 'start')}</>
  return (
    <Frame t={t} title="MAINTENANCE" y1={602}>
      {tabs(t, MAINT_TABS, `setup/${page}`, 107, 117)}
      {page === 'maint' && <>
        {t.rect(12, 92, 652, 588, PLATE, 2)}{t.rect(662, 92, 1010, 588, PLATE, 2)}{t.text(332, 106, 13.5, 'DEVICE', 'is-grey')}{t.text(836, 106, 13.5, 'FIRMWARE VERSION', 'is-grey')}
        {device(36, 147, 'CS1')}{device(252, 147, 'DSP')}{range(8).map((i) => device(252, 258 + i * 41, `M${i + 1}`))}
        {t.text(684, 147, 13.5, dev === 'CS1' ? 'CS1 (CSD-R7)' : dev, 'is-grey', 'start')}{t.rect(847, 132, 988, 159, '#0f1011', 1.4)}{t.text(857, 147, 13.5, 'Main', '', 'start')}{t.text(910, 147, 13.5, version(dev), '', 'start')}{t.rect(684, 180, 988, 564, '#17181a', 1.4)}
      </>}
      {page === 'fcal' && <>
        {head(`FADER CALIBRATION (${cal[0] ? 'Positioning' : 'Motor drive'})`, cal[1] < 0 ? "Select fader(s) with 'SEL' and press [START]" : cal[1] === 0 ? 'Optimizing the motorized faders... press [FINISH] when done' : cal[1] <= 4 ? `Move the faders to ${CAL_POSITIONS[cal[1] - 1]} and press [NEXT]` : 'Calibration complete. Press [FINISH]')}
        {t.btn(14, 92, 105, 122, 'MOTOR DRIVE', cal[0] ? 'dark' : 'white', cal[1] < 0 ? 'cal-tab|0' : undefined, 12.5)}{t.btn(120, 92, 212, 122, 'POSITIONING', cal[0] ? 'white' : 'dark', cal[1] < 0 ? 'cal-tab|1' : undefined, 12.5)}{t.rect(169, 238, 849, 428, '#212224', 2)}
        {[['BAY L', 210, 12], ['BAY C', 400, 12], ['BAY R', 590, 12], ['', 780, 2]].map(([l, x, n]) => <g key={x}>{l && t.text((x as number) + 83, 260, 11, l as string, 'is-plain is-grey')}{range(n as number).map((i) => { const a = (x as number) + i * 15; const y = cal[1] >= 1 && cal[1] <= 4 ? 392 - (cal[1] - 1) * 34 : 330; return <g key={i}>{t.text(a, 275, 11, n === 2 ? 'AB'[i] : String(i + 1), 'is-plain is-grey')}{t.line([[a, 286], [a, 395]], '#9a3a9e', 1.2)}{t.rect(a - 6, y, a + 6, y + 8, cal[1] === 0 ? '#e6c12d' : '#a945ad')}{t.rect(a - 6, y + 12, a + 6, y + 20, '#a945ad')}</g> })}</g>)}
        {cal[1] < 0 ? t.btn(456, 470, 557, 546, 'START', 'dark', 'cal-go|') : <>{t.btn(300, 470, 401, 546, 'STOP', 'dark', 'cal-stop|')}{cal[1] >= 1 && cal[1] <= 4 && t.btn(456, 470, 557, 546, 'NEXT', 'dark', 'cal-next|')}{(cal[1] === 0 || cal[1] === 5) && t.btn(612, 470, 713, 546, 'FINISH', 'dark', 'cal-finish|')}</>}
      </>}
      {page === 'tcal' && <>{head('TOUCH SCREEN CALIBRATION', cal[2] < 0 ? 'Select bay(s) to calibrate and press [START]' : cal[2] < 4 ? 'Touch the center of the cross' : 'Calibration complete. Press [FINISH]')}{(['L', 'C'] as const).map((b, i) => t.btn(317 + i * 140, 309, 417 + i * 140, 344, ['CALIBRATE', `BAY ${b}`], onOff(calib[i]), cal[2] < 0 ? `calib|${i}` : undefined, 13))}{cal[2] < 0 ? <g opacity={calib.some(Boolean) ? 1 : 0.4}>{t.btn(456, 470, 557, 545, 'START', 'dark', calib.some(Boolean) ? 'tcal-go|' : undefined)}</g> : cal[2] === 4 ? t.btn(456, 470, 557, 545, 'FINISH', 'dark', 'tcal-finish|') : (() => { const [cx, cy] = [[60, 160], [967, 160], [967, 560], [60, 560]][cal[2]]; return <g data-btn="tcal-hit|" role="button" className="pm7-btn"><circle cx={t.x(cx, cy)} cy={t.y(cy)} r={14} fill="#000" fillOpacity={0} />{t.line([[cx - 18, cy], [cx + 18, cy]], '#fff', 1.4)}{t.line([[cx, cy - 18], [cx, cy + 18]], '#fff', 1.4)}</g> })()}</>}
      {page === 'init' && <>{head('', '')}{t.line([[245, 289], [413, 289]], '#a9a9ac', 0.8)}{t.line([[602, 289], [771, 289]], '#a9a9ac', 0.8)}{t.text(508, 289, 13.5, 'PARAMETER TO INITIALIZE', 'is-grey')}{['SYSTEM LOG', 'LIBRARY', 'SCENE', 'OTHER'].map((l, i) => t.btn(248 + i * 140, 312, 348 + i * 140, 347, l, onOff(init[i]), `init|${i}`, 13))}{t.btn(408, 471, 603, 547, ['INITIALIZE', 'THIS CONSOLE'], 'dark', 'init-go|', 13)}</>}
      {page === 'trim' && <PortTrim t={t} />}
      {page === 'log' && <>
        {t.rect(3, 83, 1024, 602, '#232426')}{t.text(30, 98, 10.5, 'MESSAGE TYPES:', 'is-grey is-plain', 'start')}
        {LOG_TYPES.map((x, i) => <g key={x} data-btn={`log-type|${x}`} role="button" className="pm7-btn">{t.rect(140 + i * 126, 94, 260 + i * 126, 122, '#232426')}{t.rect(145 + i * 126, 97, 168 + i * 126, 120, '#d9d8d2', 1, '#6d6f74', 0.8)}{t.s.setup.logShow[i] && t.line([[150 + i * 126, 108], [155 + i * 126, 114], [164 + i * 126, 102]], '#1c1d1f', 2.2)}{t.text(175 + i * 126, 108, 12.5, x, 'is-grey', 'start')}</g>)}
        {logPage(t.s).map((x, i) => {
          const [fill, ink] = x.type === 'CAUTION' ? ['#bcbf35', 'is-dark'] : x.type === 'INFO' ? ['#46484b', ''] : ['#dc4a33', '']
          const y = 143 + i * 22.05
          return <g key={`${x.at}${i}`}>{t.rect(22, y - 10, 1005, y + 10, fill)}{t.text(33, y, 12, logTime(x.at), ink, 'start')}{t.text(214, y, 12, 'CSD-R7', ink, 'start')}{t.text(300, y, 12, '1', ink)}{t.text(361, y, 12, logWord(x.type), ink)}{t.text(415, y, 12, x.text, ink, 'start', 580)}</g>
        })}
        {t.knob(45, 558, '', 'logtop', { r: 19, value: 27 })}{t.btn(834, 546, 1005, 587, ['EXPORT LOGS', 'TO USB'], 'dark', 'log-export|', 13)}
      </>}
      {page === 'lic' && <>
        {head('', '')}{t.rect(12, 140, 1015, 590, '#17181a', 1.4)}
        {LICENSES.map(([name, lic], i) => <g key={name}>{t.text(40, 170 + i * 30, 13, name, '', 'start')}{t.text(600, 170 + i * 30, 13, lic, 'is-grey', 'start')}</g>)}
      </>}
    </Frame>
  )
}
/** PORT TRIM (online manual p.1029): the devices at the left, their slots above, sixteen knobs of input ports and sixteen of output ports. */
function PortTrim({ t }: { t: Tools }) {
  const { trimComp, trimCard } = t.s.ui.setup
  const here = trimComps(t.s)
  const dev = (x: number, y: number, label: string, id: string) => t.btn(x, y, x + 63, y + 36, label, id === trimComp ? 'white' : 'dark', here.includes(id) ? `trim-comp|${id}` : undefined, 13)
  const slot = (i: number, label: Lines, card?: string) => t.btn(263 + i * 85.3, 125, 336 + i * 85.3, 164, label, card && card === trimCard ? 'white' : 'dark', card && `trim-card|${card}`, 12.5)
  const ports = trimPorts(t.s)
  const at = (out: boolean) => ports.map((p, n) => ({ ...p, n })).filter((p) => p.out === out)
  return (
    <>
      {t.rect(6, 86, 170, 594, PLATE, 2)}{t.rect(176, 86, 1016, 594, PLATE, 2)}{t.text(88, 105, 13, 'DEVICE', 'is-grey')}{t.text(596, 105, 13, 'SLOT / PORT', 'is-grey')}
      {dev(21, 144, 'DSP', 'DSP')}{dev(95, 144, 'CS1 I/O', 'CS1')}{range(8).map((i) => dev(21, 252 + i * 42.4, `M${i + 1}`, `M${i + 1}`))}
      {trimComp === 'CS1' ? trimCards('CS1').map((c, i) => slot(i, cardOf(c)!.name.split(' '), c)) : [slot(0, ['MY', 'SLOT1']), slot(1, ['MY', 'SLOT2']), ...trimCards(trimComp).map((c, i) => slot(i + 2, ['RY', `SLOT${i + 1}`], c))]}
      {t.text(603, 194, 12, '– INPUT PORT –', 'is-grey')}{t.text(603, 396, 12, '– OUTPUT PORT –', 'is-grey')}
      {[false, true].flatMap((out) => at(out).slice(0, 16).map((p, i) => {
        const [x, y] = [300 + (i % 8) * 84.7, (out ? 450 : 250) + (i >> 3) * 90]
        return <g key={p.key}>{t.text(x, y - 28, 11, p.label, 'is-grey is-plain')}{t.knob(x, y, '', `tr-${p.n}`, { r: 17, value: 0, mid: out ? '#7a2436' : '#2c86cf' })}{t.text(x, y + 26, 11.5, trimOf(t.s, p.key).toFixed(2))}</g>
      }))}
    </>
  )
}
function DateTime({ t }: { t: Tools }) {
  const [, tick] = useState(0)
  useEffect(() => { const id = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(id) }, [])
  const c = t.s.ui.setup.date
  const led = (x: number, y: number, l: string, on: boolean) => <g key={l}><circle cx={t.x(x, y)} cy={t.y(y)} r={1.7} fill={on ? '#4fd07f' : '#111'} stroke="#7b7d82" strokeWidth={0.6} />{t.text(x + 8, y, 13.5, l, 'is-grey', 'start')}</g>
  const mode = (x: number, id: string) => <g key={id}>{t.btn(x, 463, x + 95, 500, '', 'dark', id)}{t.text(x + 56, 482, 12.5, 'MODE', 'is-btn')}<path d="M-3 -0.8L0 -4L3 -0.8ZM-3 0.8L0 4L3 0.8Z" transform={`translate(${t.x(x + 25, 482)} ${t.y(482)})`} fill="#eef1f6" pointerEvents="none" /></g>
  const [date, time] = clockText(c, wallNow())
  return (
    <Frame t={t} title="DATE / TIME" y1={602}>
      {t.rect(304, 124, 721, 207, '#17181a', 1.4, '#3a3c40', 0.8)}{t.text(405, 167, 27, date, 'is-plain is-grey')}{t.text(613, 167, 27, time, 'is-plain is-grey')}
      {t.rect(79, 359, 604, 516, PLATE, 2)}{t.text(212, 381, 13.5, 'DATE', 'is-grey')}{t.text(468, 381, 13.5, 'TIME', 'is-grey')}
      {range(6).map((i) => <g key={i}>{t.knob(134 + i * 85, 433, '', `date-${i}`, { r: 19, value: 0 })}{t.rect(92 + i * 85, 466, 165 + i * 85, 502, '#0f1011', 1.4, '#3a3c40', 0.6)}{t.text(129 + i * 85, 485, 13, datePart(c, i))}</g>)}
      {t.rect(674, 359, 947, 516, PLATE, 2)}{t.text(810, 381, 13.5, 'FORMAT', 'is-grey')}{['MM / DD / YYYY', 'DD / MM / YYYY', 'YYYY / MM / DD'].map((l, i) => led(688, 403 + i * 20, l, c.order === i))}{led(828, 403, '24-Hour', !c.h12)}{led(828, 423, '12-Hour', c.h12)}{mode(699, 'date-order|')}{mode(827, 'date-hours|')}
      {t.btn(366, 552, 478, 588, 'CANCEL', 'dark', 'close|')}{t.btn(549, 552, 661, 588, 'OK', 'dark', 'date-ok|')}
    </Frame>
  )
}

export function SystemWindow({ t, page }: { t: Tools; page: string }): ReactNode {
  switch (page) {
    case 'io': return <UnitWindow t={t} />
    case 'card': return <CardWindow t={t} />
    case 'config': case 'hy': return <Config t={t} hy={page === 'hy'} />
    case 'hynet': return <Network t={t} at="dnet" title="NETWORK" tag="HY SLOT 2" />
    case 'net': return <Network t={t} at="net" title="NETWORK" />
    case 'sync': return <Sync t={t} />
    case 'clock': return <WordClock t={t} />
    case 'comp': return <Compensation t={t} />
    case 'gpi': return <Midi t={t} />
    case 'gpi2': return <Gpi t={t} />
    case 'pc': case 'cc': case 'fstart': return <Frame t={t} title="MIDI / GPI" y1={602}>{tabs(t, GPI_TABS, `setup/${page}`, 97, 111)}{page === 'pc' ? <ProgramPage t={t} /> : page === 'cc' ? <ControlPage t={t} /> : <StartPage t={t} />}</Frame>
    case 'date': return <DateTime t={t} />
    case 'save': return <SaveLoad t={t} />
    case 'csv': return <CsvWindow t={t} />
    case 'maint': case 'fcal': case 'tcal': case 'init': case 'trim': case 'log': case 'lic': return <Maintenance t={t} page={page} />
  }
  return null
}

/** The PASSWORD window (OM p.399): typed twice to lock, once to open. */
export function PasswordWindow({ t }: { t: Tools }) {
  const [verb, what] = t.s.ui.sub.split('|')
  if (verb !== 'pass') return null
  const { pass, passAt } = t.s.ui.setup
  const [X, Y] = [203, 62]
  const box = (y: number, i: number, label: string[]) => (
    <g key={i}>
      {label.map((l, k) => t.text(X + 43, Y + y + 26 + (k - (label.length - 1) / 2) * 16, 13.5, l, 'is-grey', 'start'))}
      <g data-btn={`pass-field|${i ? 'b' : 'a'}`} role="button" className="pm7-btn">{t.rect(X + 137, Y + y, X + 315, Y + y + 47, '#0f1011', 1.4, passAt === i ? '#a9a9ac' : '#26272a', 1.4)}{[...pass[i]].map((_, k) => <circle key={k} cx={t.x(X + 226 + (k - (pass[i].length - 1) / 2) * 21, Y + y + 26)} cy={t.y(Y + y + 26)} r={3.8} fill="#fff" />)}</g>
    </g>
  )
  const key = (c: number, r: number, l: string) => t.btn(X + 361 + c * 73, Y + 129 + r * 66, X + 419 + c * 73, Y + 181 + r * 66, l, 'dark', `pass|${l}`)
  return (
    <Dialog t={t} title="PASSWORD" box={[X, Y, X + 621, Y + 470]} note="Enter password">
      {t.rect(X + 35, Y + 101, X + 588, Y + 402, PLATE, 2)}{t.rect(X + 347, Y + 112, X + 576, Y + 390, '#46484f', 2)}
      {box(129, 0, ['PASSWORD'])}{what === 'set' && <>{box(196, 1, ['RE-ENTER', 'PASSWORD'])}{t.text(X + 43, Y + 288, 13.5, 'REMEMBER THIS', 'is-grey', 'start')}{t.text(X + 43, Y + 304, 13.5, 'PASSWORD', 'is-grey', 'start')}{put(t, X + 195, Y + 278, X + 253, Y + 317, 'OFF', 'setup.remember', false)}{put(t, X + 254, Y + 278, X + 313, Y + 317, 'ON', 'setup.remember', true)}</>}
      {['789', '456', '123'].map((row, r) => [...row].map((l, c) => key(c, r, l)))}{key(0, 3, '0')}{key(2, 3, 'CLEAR')}
      {t.btn(X + 130, Y + 417, X + 246, Y + 455, 'CANCEL', 'dark', 'close|')}{t.btn(X + 376, Y + 417, X + 492, Y + 455, 'OK', 'dark', 'pass-ok|')}
    </Dialog>
  )
}
/** Both screens of a locked console (OM p.400): a touch opens it. */
export function LockScreen({ s, bay }: { s: Pm7State; bay: 0 | 1 }) {
  const t = kit(0, s, bay)
  return (
    <g className="pm7-screen" data-popup="locked">
      <g data-btn="unlock|" role="button" className="pm7-btn">
        {t.rect(0, 0, 1027, 768, '#1d1d1d')}{t.rect(476, 371, 551, 436, '#6b6c74', 2)}<path d={`M${t.x(494, 372)} ${t.y(372)}V${t.y(356)}A${t.x(513, 356) - t.x(494, 356)} ${t.x(513, 356) - t.x(494, 356)} 0 0 1 ${t.x(532, 356)} ${t.y(356)}V${t.y(372)}`} fill="none" stroke="#6b6c74" strokeWidth={4} />
        <circle cx={t.x(513, 398)} cy={t.y(398)} r={3.4} fill="#1d1d1d" />{t.rect(507, 400, 520, 423, '#1d1d1d')}
        {t.text(14, 752, 19, 'CONSOLE LOCKED', 'is-lime is-btn', 'start')}{t.text(1013, 751, 15, 'Touch screen to unlock', 'is-btn', 'end')}
      </g>
      <g transform="translate(0 0)"><PasswordWindow t={kit(166, s, bay)} /></g>
    </g>
  )
}
