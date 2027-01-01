// The windows the panel's keys open on a touch screen: SENDS ON FADER (OM p.222-223), SCENE STORE and the
// confirmations (OM p.313-315), OVERLAY SETTING (OM p.342), the INSERT screen of [PLUG-INS] (OM p.206).
// Drawn in the place of bay C, moved for bay L. Their buttons: `data-btn`.
// The menus' stage fills in what only a touch can reach (name keyboard, assignments).

import type { ReactNode } from 'react'
import { BAY_TAGS, laneSend } from '../model/panel'
import { sceneNo, sceneTitle } from '../model/scenes'
import { CHANNELS, MATRICES, MIXES, type Pm7State } from '../model/state'
import { numOf, stripOf } from '../model/strips'
import { fmtDb } from './format'
import { BAYS } from './geo'
import { JobScreen } from './Job'
import { OnTop } from './Library'
import { MeterScreen } from './MeterScreen'
import { MonitorScreen } from './Monitor'
import { PatchScreen } from './Patch'
import { B, K, longName, moved, quad, S, Toolbar, Turn, type Px } from './Screens'
import { SceneScreen, StoreWindow } from './Scene'
import { RackScreen } from './Rack'
import { SetupScreen } from './Setup'
import { ChannelWindow, Over } from './Windows'
import { kit } from './windowParts'
import { alone, rings, sofKnob } from '../model/screen'
import { param } from '../model/params'
import { OVERLAY_NOTICE } from '../model/sceneMenu'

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
/** `notice`: the yellow kind with orange lines below (online manual p.788). */
function Confirm({ title, lines, notice }: { title: string; lines: string[]; notice?: string[] }) {
  if (notice) return (
    <g>
      <path d={quad(p, 1144.5, 1838, 313, 654)} fill="#05070a" fillOpacity={0.55} />
      <path d={quad(p, 1346, 1642, 388, 552)} fill="#1d1e20" stroke="#e0d637" strokeWidth={1.4} />
      {box(1346, 1642, 388, 410, '#e0d637')}
      {t(1354, 399.4, 9, title, 'is-dark is-btn', 'start')}
      <B p={p} x0={1602} x1={1638} y0={390} y1={408} kind="yellow" btn="cancel">×</B>
      <path d="M1360 435L1367.5 421.5L1375 435Z" fill="#e0d637" />{t(1367.5, 430.6, 10, '!', 'is-dark is-btn')}
      {lines.map((l, i) => t(1381, 426 + i * 10, 8.6, l, '', 'start'))}
      <g className="pm7-w-warn">{notice.map((l, i) => t(1381, 451 + i * 10, 8.6, l, '', 'start'))}</g>
      <B p={p} x0={1406} x1={1470} y0={522} y1={542} kind="dark" btn="cancel">CANCEL</B>
      <B p={p} x0={1518} x1={1582} y0={522} y1={542} kind="dark" btn="ok">OK</B>
    </g>
  )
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
    <g className="pm7-screen" data-popup={state.ui.popup || state.ui.sub.split('|')[0]} transform={bay ? undefined : moved(-BAY_C)}>
      {kind === 'rack' || kind === 'ins' ? <RackScreen s={state} bay={bay} /> : kind === 'patch' ? <PatchScreen s={state} bay={bay} /> : kind === 'monitor' ? <MonitorScreen s={state} bay={bay} /> : kind === 'job' ? <JobScreen s={state} bay={bay} /> : kind === 'scene' ? <SceneScreen s={state} bay={bay} /> : kind === 'setup' ? <SetupScreen s={state} bay={bay} /> : kind === 'ch' ? <ChannelWindow s={state} bay={bay} lanes={lanes} /> : kind === 'meter' ? <><MeterScreen s={state} bay={bay} /><g transform="translate(0 -70.6)"><Toolbar du={0} state={state} bay={bay} /></g></> : content(state, bay, lanes)}
      {alone(state) && <Over t={kit(166, state, bay)} />}
      <OnTop s={state} bay={bay} />
    </g>
  )
}

function content(s: Pm7State, bay: 0 | 1, lanes: string[]): ReactNode {
  const num = s.ui.popupNum
  switch (s.ui.popup) {
    case 'sof': return <SendsOnFader s={s} bay={bay} lanes={lanes} />
    case 'store': return <StoreWindow s={s} bay={bay} />
    case 'store?': return s.ui.sc.overlay ? <Confirm title="SCENE STORE CONFIRMATION" lines={[`Store Scene #${sceneNo(num)} WITH OVERLAY APPLIED?`, `(Title: ${s.ui.sc.title})`]} notice={OVERLAY_NOTICE} />
      : <Confirm title="SCENE STORE CONFIRMATION" lines={[`Store Scene #${sceneNo(num)}?`, `(Title: ${s.ui.sc.title})`]} />
    case 'update?': return <Confirm title="SCENE STORE CONFIRMATION" lines={[`Update Scene #${sceneNo(s.scene.cur)}?`, `(Title: ${s.scene.title})`]} />
    case 'recall?': return <Confirm title="SCENE RECALL CONFIRMATION" lines={[`Recall Scene #${sceneNo(s.scene.sel)}?`, `(Title: ${sceneTitle(s, s.scene.sel)})`]} />
    case 'shutdown?': return <Confirm title="SHUTDOWN CONFIRMATION" lines={['Shut down the console?']} />
    case 'pair': return <Pairing s={s} />
  }
  return null
}

function SendsOnFader({ s, bay, lanes }: { s: Pm7State; bay: 0 | 1; lanes: string[] }) {
  const mtx = s.ui.popupNum === 1
  const list = mtx ? s.matrices : s.mixes
  const kind = mtx ? 'mtx' : 'mix'
  const tint = '#d9601a'
  const ring = rings(s, bay)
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
      {t(1491, 560, 7.4, s.prefs.sofShows, 'is-grey')}
      {lanes.map((id, i) => {
        const x = 1176 + i * 57.2
        const strip = stripOf(s, id)
        if (laneSend(s, `${BAY_TAGS[bay]}-${i + 1}`) < 0 || !strip) return null
        const name = sofKnob(s, bay, id)[0]?.[1]
        const v = name && param(s, id, name)
        const pan = s.prefs.sofShows === 'SEND PAN'
        return (
          <g key={i}>
            <B p={p} x0={x - 21} x1={x + 21} y0={570} y1={588} kind={strip.on ? 'light' : 'dark'} btn={`flip|${id}|on`}>ON</B>
            {v && <Turn id={`${'lc'[bay]}|${id}|${name}`} p={p} x={x} y={610} r={12}><K p={p} x={x} y={610} r={12} mid="#454e5e" pos={v.dial ?? v.pos} arc={ring(id, name)} /></Turn>}
            {v && t(x, 632, 7.6, pan ? (v.value ? `${v.value < 0 ? 'L' : 'R'}${Math.abs(v.value)}` : 'C') : fmtDb(v.value))}
          </g>
        )
      })}
    </Window>
  )
}

/** CHANNEL PAIRING (OM p.97): the channel and its two neighbours; LINK TO picks the direction, OK pairs, CANCEL leaves it. */
function Pairing({ s }: { s: Pm7State }) {
  const n = numOf(s.selected)
  const pick = s.ui.popupNum
  const cell = (k: number, x: number, lit: boolean) => {
    const c = s.channels[k]
    return (
      <g key={k}>
        <path d={quad(p, x, x + 66, 452, 474)} fill={lit ? '#2f55b4' : '#05070a'} stroke={lit ? '#9fb6ff' : '#c0c5ce'} strokeWidth={0.8} />
        {t(x + 3, 461, 7.6, `CH ${k + 1}`, '', 'start')}{t(x + 3, 470, 7.6, c?.name ?? '', '', 'start')}
      </g>
    )
  }
  return (
    <g>
      <path d={quad(p, 1144.5, 1838, 313, 654)} fill="#05070a" fillOpacity={0.55} />
      <path d={quad(p, 1338, 1650, 392, 560)} fill="#14181f" stroke="#2e9c74" strokeWidth={2} />
      {box(1338, 1650, 392, 412, '#2e9c74')}
      {t(1346, 402.4, 9, 'CHANNEL PAIRING', 'is-btn', 'start')}
      <B p={p} x0={1612} x1={1647} y0={394} y1={410} kind="green" btn="cancel">×</B>
      <path d={quad(p, 1354, 1370, 420, 436, 3)} fill="#2e9c74" />
      {t(1362, 428.4, 12, '?', 'is-btn')}
      {t(1378, 431, 9, 'Choose a channel to make pair with.', '', 'start')}
      {n > 0 && cell(n - 1, 1360, pick === n - 1)}
      {cell(n, 1461, true)}
      {n < CHANNELS - 1 && cell(n + 1, 1562, pick === n + 1)}
      {n > 0 && <B p={p} x0={1420} x1={1462} y0={482} y1={502} kind={pick === n - 1 ? 'light' : 'dark'} btn={`pair-to|${n - 1}`}>{['LINK TO', `CH ${n}`]}</B>}
      {n < CHANNELS - 1 && <B p={p} x0={1522} x1={1564} y0={482} y1={502} kind={pick === n + 1 ? 'light' : 'dark'} btn={`pair-to|${n + 1}`}>{['LINK TO', `CH ${n + 2}`]}</B>}
      <B p={p} x0={1384} x1={1444} y0={528} y1={548} kind="dark" btn="cancel">CANCEL</B>
      <B p={p} x0={1544} x1={1604} y0={528} y1={548} kind="dark" btn="ok">OK</B>
    </g>
  )
}
