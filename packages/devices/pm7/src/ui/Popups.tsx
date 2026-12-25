// The windows the panel's keys open on a touch screen: SENDS ON FADER (OM p.222-223), SCENE STORE and the
// confirmations (OM p.313-315), OVERLAY SETTING (OM p.342), the INSERT screen of [PLUG-INS] (OM p.206), SYSTEM CONFIG
// (OM p.111), CUSTOM FADER BANK (OM p.358). Drawn in the place of bay C, moved for bay L. Their buttons: `data-btn`.
// The menus' stage fills in what only a touch can reach (name keyboard, assignments).

import type { ReactNode } from 'react'
import { laneSend, BAY_TAGS } from '../model/panel'
import { sceneNo, sceneTitle } from '../model/scenes'
import { MATRICES, MIXES, type Pm7State } from '../model/state'
import { hasSends, stripOf } from '../model/strips'
import { fmtDb } from './format'
import { BAYS, levelPos } from './geo'
import { OnTop } from './Library'
import { MeterScreen } from './MeterScreen'
import { MonitorScreen } from './Monitor'
import { PatchScreen } from './Patch'
import { B, K, longName, moved, quad, S, Toolbar, type Px } from './Screens'
import { ChannelWindow } from './Windows'

const p: Px = (x) => x
const BAY_C = BAYS[1][0] - BAYS[0][0]
const t = (x: number, y: number, s: number, text: string, c = '', a?: 'start' | 'end') => <S key={`${text}${x}${y}`} x={x} y={y} s={s} c={c} a={a}>{text}</S>
const box = (x0: number, x1: number, y0: number, y1: number, fill: string) => <path d={quad(p, x0, x1, y0, y1)} fill={fill} />

/** A full window: title bar with its × over the main area. */
function Window({ title, children }: { title: string; children: ReactNode }) {
  return (
    <g>
      <path d={quad(p, 1144.5, 1838, 313, 654)} fill="#14181f" />
      <path d={quad(p, 1144.5, 1838, 313, 334)} fill="url(#pm7-s-menu)" />
      {t(1152, 324, 9.4, title, 'is-btn', 'start')}
      <B p={p} x0={1796} x1={1834} y0={315} y1={332} kind="dark" btn="close">×</B>
      {children}
    </g>
  )
}
/** A question with CANCEL and OK, in its green frame. */
function Confirm({ title, lines }: { title: string; lines: string[] }) {
  return (
    <g>
      <path d={quad(p, 1144.5, 1838, 313, 654)} fill="#05070a" fillOpacity={0.55} />
      <path d={quad(p, 1376, 1612, 400, 524)} fill="#14181f" stroke="#2e9c74" strokeWidth={2} />
      {box(1376, 1612, 400, 420, '#2e9c74')}
      {t(1384, 410.4, 9, title, 'is-btn', 'start')}
      <B p={p} x0={1574} x1={1609} y0={402} y1={418} kind="green" btn="cancel">×</B>
      <path d={quad(p, 1394, 1410, 436, 452, 3)} fill="#2e9c74" />
      {t(1402, 444.4, 12, '?', 'is-btn')}
      {lines.map((l, i) => t(1420, 440 + i * 12, 9, l, '', 'start'))}
      <B p={p} x0={1422} x1={1482} y0={490} y1={510} kind="dark" btn="cancel">CANCEL</B>
      <B p={p} x0={1506} x1={1566} y0={490} y1={510} kind="dark" btn="ok">OK</B>
    </g>
  )
}

export function Popup({ state, bay, lanes }: { state: Pm7State; bay: 0 | 1; lanes: string[] }) {
  const [kind] = state.ui.popup.split('/')
  return (
    <g className="pm7-screen" data-popup={state.ui.popup} transform={bay ? undefined : moved(-BAY_C)}>
      {kind === 'patch' ? <PatchScreen s={state} bay={bay} /> : kind === 'monitor' ? <MonitorScreen s={state} bay={bay} /> : kind === 'ch' ? <ChannelWindow s={state} bay={bay} lanes={lanes} /> : kind === 'meter' ? <><MeterScreen s={state} bay={bay} /><g transform="translate(0 -70.6)"><Toolbar du={0} state={state} bay={bay} /></g></> : content(state, bay, lanes)}
      <OnTop s={state} bay={bay} />
    </g>
  )
}

function content(s: Pm7State, bay: 0 | 1, lanes: string[]): ReactNode {
  const num = s.ui.popupNum
  switch (s.ui.popup) {
    case 'sof': return <SendsOnFader s={s} bay={bay} lanes={lanes} />
    case 'store':
      return (
        <Window title="SCENE STORE">
          {box(1152, 1250, 342, 398, '#1d232d')}
          {t(1176, 352, 10, String(Math.floor(num / 100)))}{t(1200, 352, 10, '.')}{t(1224, 352, 10, String(num % 100).padStart(2, '0'))}
          <K p={p} x={1176} y={378} r={12} mid="#8b94a5" pos={Math.min(1, num / 99999)} arc="#c31fd0" />
          <K p={p} x={1224} y={378} r={12} mid="#8b94a5" pos={(num % 100) / 99} arc="#f0f2f6" />
          {t(1262, 347, 6.4, 'TITLE', 'is-grey', 'start')}{box(1260, 1470, 352, 370, '#05070a')}
          {t(1266, 361.4, 9.4, sceneTitle(s, num) || s.scene.title, '', 'start')}
          {t(1482, 347, 6.4, 'COMMENT', 'is-grey', 'start')}{box(1480, 1826, 352, 370, '#05070a')}
          {t(1486, 361.4, 9.4, s.scenes.find((x) => x.num === num)?.comment ?? '', '', 'start')}
          <B p={p} x0={1420} x1={1486} y0={626} y1={646} kind="dark" btn="cancel">CANCEL</B>
          <B p={p} x0={1500} x1={1566} y0={626} y1={646} kind="dark" btn="ok">OK</B>
        </Window>
      )
    case 'store?': return <Confirm title="SCENE STORE CONFIRMATION" lines={[`Store Scene #${sceneNo(num)}?`, `(Title: ${sceneTitle(s, num) || s.scene.title})`]} />
    case 'update?': return <Confirm title="SCENE UPDATE CONFIRMATION" lines={[`Update Scene #${sceneNo(s.scene.cur)}?`, `(Title: ${s.scene.title})`]} />
    case 'recall?': return <Confirm title="SCENE RECALL CONFIRMATION" lines={[`Recall Scene #${sceneNo(s.scene.sel)}?`, `(Title: ${sceneTitle(s, s.scene.sel)})`]} />
    case 'shutdown?': return <Confirm title="SHUTDOWN CONFIRMATION" lines={['Shut down the console?']} />
    case 'system':
      return (
        <Window title="SYSTEM CONFIG">
          {[['CONTROL SURFACE', 'CSD-R7', 'ID : 1'], ['TWINLANe', 'HY SLOT 1', 'HY256-TL'], ['DANTE', 'HY SLOT 2', 'HY144-D'], ['DANTE', 'HY SLOT 3', 'HY144-D']].map(([a, b, c], i) => (
            <g key={i}>
              {box(1160 + i * 168, 1316 + i * 168, 350, 420, '#1d232d')}
              {t(1238 + i * 168, 362, 8, a, 'is-grey')}{t(1238 + i * 168, 384, 12, b, 'is-btn')}{t(1238 + i * 168, 404, 9, c)}
            </g>
          ))}
        </Window>
      )
    case 'overlay': {
      const all = Object.entries(s.overlay.offsets)
      return (
        <Window title="OVERLAY SETTING">
          <B p={p} x0={1156} x1={1236} y0={340} y1={360} kind={s.overlay.on ? 'light' : 'dark'} btn="overlay-on">OVERLAY ON</B>
          <B p={p} x0={1746} x1={1826} y0={340} y1={360} kind="dark" btn="overlay-clear">CLEAR ALL</B>
          {all.slice(0, 80).map(([key, v], i) => {
            const [what, id, bus] = key.split('|')
            const x = 1156 + (i % 5) * 135
            const y = 368 + Math.floor(i / 5) * 17
            const to = bus === undefined ? 0 : Number(bus) + (id.startsWith('ch') ? 0 : MIXES)
            const label = what === 'fader' ? 'Fader' : to < MIXES ? `MX ${to + 1}` : `MT ${to - MIXES + 1}`
            return <g key={key}>{box(x, x + 130, y, y + 15, '#1d232d')}{t(x + 5, y + 7.6, 8, `${longName(id)}  ${label}`, '', 'start')}<S x={x + 125} y={y + 7.6} s={8.4} a="end" c={v < 0 ? 'is-less' : 'is-more'}>{fmtDb(v)}</S></g>
          })}
        </Window>
      )
    }
    case 'plugins': {
      const x = stripOf(s, s.selected)
      return (
        <Window title={`INSERT  ${longName(s.selected)}  ${x?.name ?? ''}`}>
          {[0, 1].map((i) => (
            <g key={i}>
              {t(1160, 362 + i * 80, 10, `INSERT ${i + 1}`, 'is-btn', 'start')}
              {'ABCD'.split('').map((k, j) => <g key={k}>{box(1240 + j * 124, 1356 + j * 124, 346 + i * 80, 404 + i * 80, '#05070a')}{t(1248 + j * 124, 354 + i * 80, 8, k, 'is-grey')}{t(1298 + j * 124, 378 + i * 80, 10, 'BLANK')}</g>)}
              <B p={p} x0={1748} x1={1800} y0={362 + i * 80} y1={386 + i * 80} kind={x?.insert[i] ? 'light' : 'dark'}>ON</B>
            </g>
          ))}
        </Window>
      )
    }
    case 'custom':
      return (
        <Window title={`CUSTOM FADER BANK  ${BAY_TAGS[bay].toUpperCase()}`}>
          {s.custom[bay].map((bank, b) => Array.from({ length: 6 }, (_, layer) => (
            <g key={`${b}${layer}`}>
              {t(1166, 354 + (b * 6 + layer) * 24.6, 8.4, `${b + 1}${'ABCDEF'[layer]}`, 'is-btn')}
              {bank.slice(layer * 12, layer * 12 + 12).map((id, i) => {
                const y = 344 + (b * 6 + layer) * 24.6
                return <g key={i}>{box(1184 + i * 54, 1234 + i * 54, y, y + 20, '#05070a')}{t(1209 + i * 54, y + 10.4, 8, id ? longName(id) : '---', id ? '' : 'is-grey')}</g>
              })}
            </g>
          )))}
        </Window>
      )
  }
  return null
}

function SendsOnFader({ s, bay, lanes }: { s: Pm7State; bay: 0 | 1; lanes: string[] }) {
  const mtx = s.ui.popupNum === 1
  const list = mtx ? s.matrices : s.mixes
  const kind = mtx ? 'mtx' : 'mix'
  const tint = '#d9601a'
  const dest = stripOf(s, s.ui.sendTo)
  const to = longName(s.ui.sendTo)
  return (
    <Window title="SENDS ON FADER">
      <B p={p} x0={1152} x1={1212} y0={344} y1={362} kind={mtx ? 'dark' : 'light'} btn="sof-tab-mix">MIX</B>
      <B p={p} x0={1216} x1={1276} y0={344} y1={362} kind={mtx ? 'light' : 'dark'} btn="sof-tab-mtx">MATRIX</B>
      {t(1352, 353, 8, `${s.ui.sendTo.startsWith('mix') ? 'MIX' : 'MATRIX'} SEND TO`, 'is-grey')}
      {box(1390, 1540, 340, 366, tint)}{t(1396, 353, 10, to, '', 'start')}{t(1452, 353, 10, dest?.name ?? '', '', 'start')}
      {t(1491, 374, 7.4, mtx ? 'MATRIX' : 'MIX', 'is-grey')}
      {Array.from({ length: mtx ? MATRICES : MIXES }, (_, i) => {
        const x = 1149 + (i % 12) * 57.2
        const y = 380 + Math.floor(i / 12) * 34
        const on = s.ui.sendTo === `${kind} ${i + 1}`
        return (
          <g key={i} data-btn={`sof-${kind}-${i + 1}`} role="button" className="pm7-btn">
            {box(x, x + 54, y, y + 29, on ? tint : '#262d38')}{box(x, x + 54, y + 27, y + 29, tint)}
            {t(x + 4, y + 8, 8.4, `${mtx ? 'MT' : 'MX'} ${i + 1}`, '', 'start')}{t(x + 4, y + 19, 8.8, list[i].name, '', 'start')}
          </g>
        )
      })}
      {t(1491, 560, 7.4, 'FADER LEVEL', 'is-grey')}
      {lanes.map((id, i) => {
        const x = 1176 + i * 57.2
        const n = laneSend(s, `${BAY_TAGS[bay]}-${i + 1}`)
        const strip = stripOf(s, id)
        if (n < 0 || !hasSends(strip)) return null
        const db = strip.fader
        return (
          <g key={i}>
            <B p={p} x0={x - 21} x1={x + 21} y0={570} y1={588} kind={strip.on ? 'light' : 'dark'}>ON</B>
            <K p={p} x={x} y={610} r={12} mid="#454e5e" pos={levelPos(db)} />
            {t(x, 632, 7.6, fmtDb(db))}
          </g>
        )
      })}
    </Window>
  )
}
