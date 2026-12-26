// The SCENE screens (OM p.312-343): SCENE LIST with its five views, SCENE STORE, FOCUS, FADE TIME and GPI of a scene, RECALL SAFE,
// GLOBAL PASTE, OVERLAY, in the places of the manual's pictures. What they do: model/sceneMenu.ts.

import { useStore } from 'zustand'
import { linkable, pm7Usb, SONGS, timeText } from '../recorder'
import type { ReactNode } from 'react'
import { filterOf, focusMarks, GEQ_COUNT, hasParam, OTHER, otherOn, paramLabel, RACK_ROWS, rackOn } from '../model/filters'
import { offsetOf } from '../model/overlay'
import { chosenScenes, findScene, sceneNo, scenesShown, sceneTitle } from '../model/scenes'
import {
  cellState, fadeDraft, fadeHas, GRID_COLS, GRID_ROWS, gridColumns, gridKind, gridLines, LIST_VIEWS, numberState, OVER_COLS, OVER_ROWS, overCell, overColumns, overHas, overKey, overLines, overValue, pasteList, setOfScene, stripsState, linkDraft } from '../model/sceneMenu'
import { CHANNELS, DCAS, MATRICES, MIXES, type Pm7State, type SceneSet } from '../model/state'
import { clockText } from '../model/system'
import { EventList, EventWindows } from './Events'
import { Faders } from './Job'
import { Keyboard, MenuScreen, range, ruled, subTabs, textBox, topTabs, trash } from './menuParts'
import { Frame, kit, onOff, type Tools } from './windowParts'

const [HEAD, CELL, EDGE, GREEN, BLUE] = ['#47484d', '#2f3034', '#191a1c', '#3aa05a', '#4168b4']
/** The chosen row of a list. */
const PICKED = '#b9b9bd'
const TABS: [string, string | string[]][] = [['scene/list', 'SCENE LIST'], ['scene/safe', ['RECALL', 'SAFE']], ['scene/overlay', 'OVERLAY'], ['scene/events', 'EVENT LIST']]
const VIEW_TABS: [string, string | string[]][] = [['comment', 'COMMENT'], ['focus', 'FOCUS'], ['fade', 'FADE TIME'], ['gpi', 'GPI'], ['play', ['PLAYBACK', 'LINK']]]
export const sceneTabs = (t: Tools, now: string) => topTabs(t, TABS, now, 95, 112)

/** A padlock. */
const lock = (t: Tools, x: number, y: number, ink: string, k = 1) => <path key={`lock${x},${y}`} pointerEvents="none" transform={`translate(${t.x(x, y)} ${t.y(y)}) scale(${0.62 * k})`} fill={ink} fillRule="evenodd" d="M-6 -1H6V9H-6ZM-1.2 2.4V6.4H1.2V2.4ZM-4.6 -1V-4.2A4.6 4.6 0 0 1 4.6 -4.2V-1H2.6V-4.2A2.6 2.6 0 0 0 -2.6 -4.2V-1Z" />
const down = (t: Tools, x: number, y: number, up: boolean) => <path pointerEvents="none" transform={`translate(${t.x(x, y)} ${t.y(y)}) scale(0.62 ${up ? -0.62 : 0.62})`} d="M-6 -3.6H6L0 4.4Z" fill="#17181a" />
const tag = (t: Tools, x: number, y: number, w: number, label: string, fill: string, ink = '', h = 13) => <g key={`${label}${x},${y}`}>{t.rect(x, y, x + w, y + h, fill, 1.2)}{t.text(x + w / 2, y + h / 2 + 0.4, 9.6, label, ink)}</g>

// ---- SCENE LIST

const ROW0 = 134
const PITCH = 40
const NOW = 4
function SceneList({ t }: { t: Tools }) {
  const { s } = t
  const c = s.ui.sc
  const view = (LIST_VIEWS as readonly string[]).includes(c.tab) ? c.tab : 'comment'
  const list = scenesShown(s)
  const at = list.findIndex((x) => x.num === s.scene.sel)
  const chosen = chosenScenes(s)
  const undo = s.scene.undo.kind
  const songs = linkable(useStore(pm7Usb))
  const right: [string, number, number][] = view === 'comment' ? [['COMMENT', 497, 719], ['STATUS', 721, 823], ['TIME|STAMP', 825, 924]] : view === 'play' ? [['LINK', 497, 560], ['SONG TITLE', 562, 850], ['OFFSET', 852, 924]] : [[{ focus: 'FOCUS', fade: 'FADE', gpi: 'GPI OUT' }[view]!, 497, 924]]
  const sorter = (x: number, key: string) => <g key={key}>{t.btn(x, 98, x + 32, 130, '', c.sort === key ? 'white' : 'off', `scn-sort|${key}`)}{c.sort === key && down(t, x + 16, 114, c.down)}</g>
  const status = (x: SceneSet, y: number) => <>{x.focusOn && tag(t, 724, y + 5, 45, 'FOCUS', BLUE)}{x.gpiOn && tag(t, 774, y + 5, 45, 'GPI', '#8d3f9e')}{x.fadeOn && tag(t, 724, y + 22, 45, 'FADE', '#cfd23a', 'is-dark')}{x.playOn && tag(t, 774, y + 22, 45, 'PLAY', GREEN)}</>
  /** What a view shows of a scene, or of CURRENT SETTING (-1), its top at y. */
  const cells = (x: SceneSet, num: number, y: number, lit: boolean): ReactNode => {
    const ink = lit ? 'is-dark' : ''
    const comment = <g key="c" data-btn={num < 0 ? 'scn-comment|' : `scn-open|title|${num}`} role="button" className="pm7-btn">{t.rect(499, y + 2, 717, y + 37, lit ? PICKED : '#0f1011', 1.4, lit ? '#f4f4f6' : EDGE, 1)}{t.text(505, y + 20, 13.4, x.comment.slice(0, 27), ink, 'start')}{t.popupMark(707, y + 7)}</g>
    const on = (label: string, key: 'focusOn' | 'fadeOn' | 'gpiOn' | 'playOn') => t.btn(499, y + 3, 558, y + 36, label, onOff(x[key]), `scn-on|${key}|${num}`, 13)
    const set = (what: string) => <g key="set">{t.btn(567, y + 3, 626, y + 36, 'SET', 'dark', `scn-set|${what}|${num}`, 13.5)}{t.popupMark(617, y + 9)}</g>
    switch (view) {
      case 'comment': return comment
      case 'focus': return <>{on('FOCUS', 'focusOn')}{set('focus')}{focusMarks(x.focus).map(([l, n], i) => tag(t, 631 + (i % 4) * 74.4, y + 4 + Math.floor(i / 4) * 16.6, 70, l, n === 2 ? GREEN : n ? BLUE : '#4b4c50', n ? '' : 'is-grey', 14))}</>
      case 'fade': return <>{on('FADE', 'fadeOn')}{set('fade')}{t.text(893, y + 20, 14, `${x.fade.toFixed(1)}s`, `is-btn ${ink}`, 'end')}</>
      case 'gpi': return <>{on('GPI', 'gpiOn')}{set('gpi')}{range(8).map((i) => { const v = x.gpi[i]; return <g key={i}>{t.text(646 + i * 37, y + 10, 9.4, `PORT${i + 1}`, lit ? 'is-dark' : 'is-grey')}{tag(t, 629.5 + i * 37, y + 20, 33, v === 'T' ? 'TRIG' : v === 'Y' ? 'TALLY' : '----', v === 'T' ? '#c84f72' : v === 'Y' ? BLUE : '#141517')}</g> })}</>
      default: return <>{on('PLAY', 'playOn')}<g data-btn={`scn-set|play|${num}`} role="button" className="pm7-btn">{t.rect(564, y + 2, 848, y + 37, lit ? PICKED : '#0f1011', 1.4, lit ? '#f4f4f6' : EDGE, 1)}{t.text(572, y + 20, 13.4, (songs.find((o) => o.file === x.song)?.title ?? x.song).slice(0, 34), ink, 'start')}{t.popupMark(838, y + 7)}</g>{t.text(904, y + 20, 14, `${x.offset.toFixed(1)}s`, `is-btn ${ink}`, 'end')}</>
    }
  }
  const lines: [number, number][] = [[6, 84], [87, 444], [446, 494], ...right.map(([, a, b]): [number, number] => [a, b])]
  return (
    <MenuScreen t={t}>
      {sceneTabs(t, 'scene/list')}
      {subTabs(t, VIEW_TABS, view, 50, 97, 106, (id) => `scn-tab|${id}`)}
      {t.line([[2, 87], [932, 87]], EDGE, 1.6)}{t.line([[932, 47], [932, 601]], EDGE, 1.8)}
      {lines.map(([a, b]) => t.rect(a, 94, b, 133, HEAD))}
      {t.text(27, 114, 13, 'No.', 'is-grey')}{t.text(247, 114, 13.6, 'TITLE', 'is-grey')}{lock(t, 470, 112, '#97999f', 1.15)}
      {right.map(([l, a, b]) => <g key={l}>{l.includes('|') ? t.lines(a + 32, 114, 13, l.split('|'), 'is-grey') : t.text(l === 'COMMENT' ? 588 : (a + b) / 2, 114, 13.6, l, 'is-grey')}</g>)}
      {sorter(49, 'no')}{sorter(408, 'title')}{view === 'comment' && <>{sorter(682, 'comment')}{sorter(888, 'time')}</>}
      {range(9).map((i) => {
        const x = list[at < 0 ? i - NOW - 1 : at + i - NOW]
        const y = ROW0 + i * PITCH
        const lit = !!x && (i === NOW && at >= 0 || (c.multi && chosen.includes(x.num)))
        return (
          <g key={i}>
            {lines.map(([a, b]) => t.rect(a, y, b, y + 38.6, lit ? '#a9a9ac' : CELL))}
            {x && <>
              <g data-btn={`scn-sel|${x.num}`} role="button" className="pm7-btn">{t.rect(8, y + 2, 82, y + 37, lit ? PICKED : '#0f1011', 1.4, lit ? '#f4f4f6' : EDGE, 1)}{t.text(45, y + 20, x.num === s.scene.cur ? 19.5 : 14, sceneNo(x.num), `is-btn ${lit ? 'is-dark' : ''}`)}{lit && t.popupMark(75, y + 7)}</g>
              <g data-btn={`scn-open|title|${x.num}`} role="button" className="pm7-btn">{t.rect(89, y + 2, 442, y + 37, lit ? PICKED : '#0f1011', 1.4, lit ? '#f4f4f6' : EDGE, 1)}{t.text(96, y + 20, 13.6, x.title, lit ? 'is-dark' : '', 'start')}{t.popupMark(432, y + 7)}</g>
              <g>{t.btn(449, y + 2, 491, y + 37, '', onOff(x.protect), `scn-lock|${x.num}`)}{lock(t, 470, y + 19, x.protect ? '#17181a' : '#6b6d72')}</g>
              {cells(x, x.num, y, lit)}
              {view === 'comment' && <>{status(x, y)}{clockText({ ...s.setup.date, h12: false }, x.time).map((l, k) => <g key={k}>{t.text(874, y + 13 + k * 15.4, 11.6, l.replaceAll(' ', k ? '' : ' '), lit ? 'is-dark' : '')}</g>)}</>}
            </>}
          </g>
        )
      })}
      {t.rect(6, 499, 373, 596, '#1f2022', 2.4, '#8b8d92', 0.8)}{t.knob(36, 524, '', 'scn-sel', { r: 18, value: 0 })}{t.line([[56, 524], [68, 524]], '#8b8d92')}
      {t.btn(68, 510, 95, 538, '', 'dark', 'scn-cur|')}<path pointerEvents="none" transform={`translate(${t.x(81.5, 524)} ${t.y(524)}) scale(0.6)`} d="M-6 -8H6V-6L1 0L6 6V8H-6V6L-1 0L-6 -6Z" fill="#eef1f6" />
      {t.btn(11, 556, 60, 591, '', c.multi ? 'white' : 'dark', 'scn-multi|')}<g pointerEvents="none"><path transform={`translate(${t.x(35, 568)} ${t.y(567)}) scale(0.6)`} d="M-13 -5L-10 -9L-7 -5H-9V5H-7L-10 9L-13 5H-11V-5ZM-4 -8H12V-5.6H-4ZM-4 -3.6H12V-1.2H-4ZM-4 0.8H12V3.2H-4ZM-4 5.2H12V7.6H-4Z" fill={c.multi ? '#17181a' : '#eef1f6'} />{t.text(35, 584, 10.8, 'SELECT', c.multi ? 'is-dark is-btn' : 'is-btn')}</g>
      {t.line([[120, 503], [120, 592]], '#8b8d92', 0.8)}
      {t.btn(125, 506, 199, 549, 'STORE', 'dark', 'scn-open|store', 14)}{t.popupMark(190, 512)}
      {t.btn(208, 506, 282, 549, 'UPDATE', findScene(s, s.scene.cur)?.protect === false ? 'dark' : 'off', 'scn-do|update', 14)}{t.btn(293, 506, 368, 549, 'RECALL', 'dark', 'scn-do|recall', 14)}
      {[245, 330].map((x) => t.line([[x, 550], [x, 557]], '#8b8d92'))}
      {t.btn(216, 558, 274, 591, 'UNDO', undo === 'store' ? 'dark' : 'off', 'scn-do|undo-store', 14)}{t.btn(301, 558, 359, 591, 'UNDO', undo === 'recall' ? 'dark' : 'off', 'scn-do|undo-recall', 14)}
      {t.btn(387, 506, 487, 549, ['CLEAR', 'MIX DATA'], 'dark', 'scn-do|clear', 14)}{t.popupMark(478, 512)}
      {t.text(498, 505, 11, 'CURRENT SETTING', 'is-grey', 'start')}{cells(s.scene.set, -1, 511, false)}{view === 'comment' && status(s.scene.set, 511)}
      {t.btn(938, 51, 1017, 88, 'PREVIEW', s.scene.live ? 'red' : 'dark', 'key|scene-preview', 13.5)}
      {t.btn(938, 146, 1017, 184, ['GLOBAL', 'PASTE'], 'dark', 'scn-paste|', 14)}{t.popupMark(1009, 152)}
      {t.rect(935, 461, 1020, 552, '#1f2022', 2.4, '#8b8d92', 0.8)}
      <g opacity={chosen.some((n) => findScene(s, n)?.protect === false) ? 1 : 0.4}>{trash(t, 938, 464, 1017, 505, 'DELETE', 'scn-del|')}</g>
      <g opacity={at >= 0 && chosen.length === 1 ? 1 : 0.4}>{t.btn(938, 508, 1017, 549, '', 'dark', chosen.length === 1 ? 'scn-open|dup' : undefined)}<g pointerEvents="none"><path transform={`translate(${t.x(978, 520)} ${t.y(520)}) scale(0.62)`} d="M-9 -9H3V-1H1V-7H-7V3H-3V5H-9ZM-1 -1H11V11H-1ZM1 2.4V4H9V2.4ZM1 6V7.6H9V6Z" fill="#eef1f6" fillRule="evenodd" />{t.text(977.5, 540, 12, 'DUPLICATE', 'is-btn')}</g></g>
      {t.line([[977, 552], [977, 558]], '#8b8d92')}{t.btn(948, 559, 1007, 592, 'UNDO', s.scene.back ? 'dark' : 'off', 'scn-back|', 14)}
    </MenuScreen>
  )
}

// ---- SCENE STORE

export function StoreWindow({ s, bay }: { s: Pm7State; bay: 0 | 1 }) {
  const t = kit(166, s, bay)
  const c = s.ui.sc
  const num = s.ui.popupNum
  const used = numberState(s)
  const title = c.field !== 'comment'
  const ink = used === 'red' ? 'is-red' : used ? 'is-yellow' : ''
  return (
    <Frame t={t} title="SCENE STORE" y1={602}>
      {t.rect(3, 45, 1024, 152, '#1f2022')}
      {t.text(16, 53, 10.6, 'NO.', 'is-grey', 'start')}{t.rect(15, 63, 73, 93, '#0b0c0d', 1.4)}{t.rect(95, 63, 151, 93, '#0b0c0d', 1.4)}
      {t.text(46, 79, 15, String(Math.floor(num / 100)), `is-btn ${ink}`)}{t.text(84, 83, 16, '.', 'is-btn')}{t.text(124, 79, 15, String(num % 100).padStart(2, '0'), `is-btn ${ink}`)}
      {t.knob(44, 125, '', 'scn-int', { r: 18, value: 0 })}{t.knob(123, 125, '', 'scn-dec', { r: 18, value: 0 })}
      {[163, 456, 906].map((x, i) => t.line([[x, 49], [x, i === 1 ? 97 : 147]], '#5b5d63', 0.8))}
      {t.text(175, 53, 10.6, 'TITLE', 'is-grey', 'start')}{textBox(t, 174, 63, 452, 93, c.title, { size: 15, live: title, id: 'scn-field|title' })}
      {t.text(465, 53, 10.6, 'COMMENT', 'is-grey', 'start')}{textBox(t, 464, 63, 895, 93, c.comment.length > 48 ? c.comment.slice(-48) : c.comment, { size: 15, live: !title && c.comment.length <= 48, id: 'scn-field|comment' })}
      {t.rect(174, 101, 897, 144, '#3d3e43', 1.4)}
      {t.btn(919, 64, 1017, 131, ['STORE WITH', 'OVERLAY', 'APPLIED'], c.overlay ? 'red' : 'off', c.does === 'store' ? 'scn-offsets|' : undefined, 13.4)}
      <Keyboard t={t} y0={161} top={153} enter={false} />
      {t.rect(3, 535, 1024, 602, '#1f2022')}{t.btn(366, 551, 479, 587, 'CANCEL', 'dark', 'cancel')}{t.btn(549, 551, 661, 587, 'OK', 'dark', 'ok')}
    </Frame>
  )
}

// ---- the grid of FOCUS, RECALL SAFE and GLOBAL PASTE

function Grid({ t }: { t: Tools }) {
  const { s } = t
  const kind = gridKind(s)
  const c = s.ui.sc
  const f = filterOf(s, kind)
  const lines = gridLines(s)
  const cols = gridColumns(s)
  const seen = cols.slice(c.col, c.col + GRID_COLS)
  const rows = lines.slice(c.row, c.row + GRID_ROWS)
  const X = 351
  const box = (x: number, y: number, n: number, label: string, id: string) => n < 0 ? t.rect(x, y, x + 25, y + 26, '#2a2b2e', 1.4)
    : <g key={id} data-btn={id} role="button" className="pm7-btn">{t.rect(x, y, x + 25, y + 26, n === 2 ? 'url(#pm7-w-light)' : n === 1 ? '#5fc3d8' : '#1b1c1e', 1.6, '#0d0e10', 0.8)}{n === 1 ? t.text(x + 12.5, y + 13, 15, '•••', 'is-dark is-btn') : label && t.text(x + 12.5, y + 13.4, 13, label, n === 2 ? 'is-dark is-plain' : 'is-grey is-plain')}</g>
  const sw = (y: number, n: number, label: string, id: string) => <g key={id} data-btn={id} role="button" className="pm7-btn">{t.rect(290, y, 315, y + 26, n === 2 ? '#38a259' : n === 1 ? '#5fc3d8' : '#1b1c1e', 1.6, '#0d0e10', 0.8)}{kind === 'paste' && n === 2 && label === 'ON' ? <path pointerEvents="none" transform={`translate(${t.x(302.5, y + 13)} ${t.y(y + 13)})`} d="M-4 0L-1.4 2.8L4 -3" fill="none" stroke="#fff" strokeWidth={1.8} /> : n === 1 ? t.text(302.5, y + 13, 15, '•••', 'is-dark is-btn') : t.text(302.5, y + 13.4, 13, label, n ? 'is-plain' : 'is-grey is-plain')}</g>
  const plus = (x: number, y: number, sign: string, key: string) => <g key={`o${key}`}>{t.btn(x, y, x + 26, y + 28, sign === '+' ? '+' : '−', 'dark', `f-open|${key}`, 19)}</g>
  const some = (row: string) => row === '' ? kind === 'focus' : row.includes('1')
  const button = (y: number, label: string, on: boolean, id: string) => <g key={id}>{t.btn(168, y, 281, y + 41, '', 'dark', id)}<g pointerEvents="none">{t.text(224, y + 13, 14, label, 'is-btn')}{on && tag(t, 194, y + 23, 62, 'ASSIGNED', GREEN)}{t.popupMark(274, y + 6)}</g></g>
  const page = s.ui.popup.split('/').slice(0, 2).join('/')
  // the bar over the columns: one mark each, EQ and DYN by name, the last ones as OTHER
  const barW = 23
  const total = 23
  const from = Math.round((c.col / Math.max(1, cols.length)) * total)
  const wide = Math.min(total - from, Math.round((GRID_COLS / Math.max(GRID_COLS, cols.length)) * total))
  const places = new Map<string, number>()
  lines.forEach((l, i) => { const key = l.first ?? (l.ids.length > 1 ? l.key : ''); if (key) places.set(key, i) })
  const names: [string, string[]][] = [['ch', ['INPUT', 'CHANNEL']], ['mix', ['MIX']], ['mtx', ['MATRIX']], ['st', ['STEREO']], ['dca', ['DCA']]]
  return (
    <g>
      {button(70, 'PLUG-IN / GEQ', some(f.racks), `page|${page}/rack`)}{button(123, 'BUS / OTHERS', some(f.bus), `page|${page}/bus`)}
      {t.rect(379, 58, 930, 89, '#1b1c1e', 1.4)}{range(total).filter((i) => i !== 7).map((i) => { const x = 381 + i * barW; const l = i === 5 ? 'EQ' : i === 6 ? 'DYN' : i > 19 ? '' : '..'; return <g key={i}>{t.rect(x, 60, x + (i === 6 ? 2 * barW : barW) - 1.4, 87, '#3c3d42')}{l && t.text(x + (i === 6 ? barW : barW / 2), 74, 12, l, 'is-grey')}</g> })}{t.text(886, 74, 13, 'OTHER', 'is-grey')}
      <path d={t.path(380 + from * barW, 58, 381 + (from + wide) * barW, 89, 0)} fill="none" stroke="#eef1f6" strokeWidth={0.8} />
      {t.line([[932, 74], [954, 74]], '#a9a9ac', 1)}{t.knob(976, 74, '', 'scn-col', { r: 18, value: 0 })}
      {t.text(302, 176, 10.4, { focus: 'FOCUS', safe: 'SAFE', paste: 'PASTE' }[kind], 'is-grey')}
      {seen.map((k, i) => {
        const x = X + i * 32
        const label = k.params.length === 1 && k.label.length === 1 ? paramLabel(k.label[0]) : k.label
        return (
          <g key={k.key}>
            {t.rect(x - 1, 99, x + 29.4, 129, '#3c3d42')}{t.rect(x - 1, 130.4, x + 29.4, 183, '#3c3d42')}
            {k.sign && plus(x, 100, k.sign, k.of ?? k.key)}
            {label.map((l, n) => { const [px, py] = [t.x(x + 15 + (n - (label.length - 1) / 2) * 12.5, 181), t.y(181)]; return <text key={l} transform={`translate(${px} ${py}) rotate(-90)`} className="pm7-s is-grey" fontSize={8.2} textAnchor="start" dominantBaseline="middle">{l}</text> })}
            {box(x, 186, cellState(s, lines.flatMap((l) => l.ids), k.params), 'ALL', `f-par|all|${k.key}`)}
          </g>
        )
      })}
      {sw(186, stripsState(s, lines.flatMap((l) => l.ids)), 'ALL', 'f-on|all')}{box(321, 186, cellState(s, lines.flatMap((l) => l.ids), cols.flatMap((k) => k.params)), 'ALL', 'f-par|all|all')}
      {t.rect(9, 217, 114, 536, '#1b1c1e', 1.4)}
      {names.map(([key, l], i) => <g key={key} data-btn={`f-row|${places.get(key)}`} role="button" className="pm7-btn">{t.rect(11, 219 + i * 63.2, 112, 280.6 + i * 63.2, '#47494e')}{l.map((w, n) => <g key={w}>{t.text(15, 251 + i * 63.2 + (n - (l.length - 1) / 2) * 15, 13.4, w, 'is-grey', 'start')}</g>)}</g>)}
      <path d={t.path(9, 217 + (c.row / lines.length) * 319, 114, 217 + Math.min(1, (c.row + GRID_ROWS) / lines.length) * 319, 1.4)} fill="none" stroke="#eef1f6" strokeWidth={0.9} pointerEvents="none" />
      {t.line([[41, 540], [41, 552]], '#a9a9ac', 1)}{t.knob(41, 577, '', 'scn-row', { r: 17, value: 0 })}
      {rows.map((l, i) => {
        const y = 218 + i * 32
        const open = l.ids.length === 1
        const words = l.label === 'INPUT CHANNEL' && !open ? ['INPUT', 'CHANNEL'] : [l.label]
        return (
          <g key={l.key}>
            {(l.first || !open) && plus(126, y - 1, open ? '-' : '+', l.first ?? l.key)}
            {open ? t.name(155, y - 1, l.key, { w: 131, h: 29, id: '', on: false }) : <>{t.rect(155, y - 2, 288, y + 28, '#3c3d42')}{words.map((w, n) => <g key={w}>{t.text(157, y + 13 + (n - (words.length - 1) / 2) * 12, 12, w, 'is-grey', 'start')}</g>)}</>}
            {sw(y, stripsState(s, l.ids), 'ON', `f-on|${l.key}`)}{box(321, y, cellState(s, l.ids, cols.flatMap((k) => k.params)), 'ALL', `f-par|${l.key}|all`)}
            {seen.map((k, n) => <g key={k.key}>{box(X + n * 32, y, l.ids.some((id) => k.params.some((q) => hasParam(id, q))) ? cellState(s, l.ids, k.params) : -1, '', `f-par|${l.key}|${k.key}`)}</g>)}
          </g>
        )
      })}
    </g>
  )
}
const WINDOW = { focus: 'SCENE SETUP (FOCUS)', safe: 'RECALL SAFE', paste: 'GLOBAL PASTE' }

function BusOthers({ t }: { t: Tools }) {
  const kind = gridKind(t.s)
  const f = filterOf(t.s, kind)
  const b = (x: number, y: number, label: string, i: number) => t.btn(x, y, x + 144, y + 33, label, onOff(otherOn(kind, f, i)), `f-bus|${i}`, 13)
  return (
    <Frame t={t} title={`${WINDOW[kind]} [BUS / OTHERS]`} y1={602}>
      {ruled(t, 65, 'BUS SETUP (MIX BUS TYPE)', 44, 983)}{range(MIXES / 2).map((i) => b(51 + (i % 6) * 156, 86 + Math.floor(i / 6) * 42, `MIX ${2 * i + 1} / ${2 * i + 2}`, i))}
      {ruled(t, 382, 'BUS SETUP (SURROUND)', 174, 386)}{b(207, 402, 'SURROUND SETUP', OTHER.surround)}{ruled(t, 464, 'CH JOB', 174, 386)}{b(207, 484, 'CH LINK', OTHER.link)}
      {ruled(t, 382, 'FADER BANK SELECT', 511, 983)}{range(6).map((i) => b(519 + (i % 3) * 156, 402 + Math.floor(i / 3) * 42, `CS${Math.floor(i / 3) + 1} BAY ${'LCR'[i % 3]}`, OTHER.bay + i))}
    </Frame>
  )
}
function Racks({ t }: { t: Tools }) {
  const { s } = t
  const kind = gridKind(s)
  const f = filterOf(s, kind)
  const tab = s.ui.sc.rackTab
  const ab = (x: number, y: number, i: number, l: string) => <g key={i} data-btn={`f-rack|${i}`} role="button" className="pm7-btn">{t.rect(x, y, x + 24, y + 24, rackOn(s, kind, f, i) ? GREEN : '#26272a', 1.6, '#0d0e10', 0.8)}{t.text(x + 12, y + 12.4, 13, l, rackOn(s, kind, f, i) ? '' : 'is-grey')}</g>
  const all = RACK_ROWS * 32 + GEQ_COUNT
  return (
    <Frame t={t} title={`${WINDOW[kind]} [PLUG-IN/GEQ]`} y1={602}>
      {subTabs(t, ['PLUG-IN a-f', 'PLUG-IN g-l', 'PLUG-IN m-r', 'PLUG-IN s-x', 'GEQ'].map((l, i): [string, string] => [String(i), l]), String(tab), 51, 114, 126, (id) => `f-tab|${id}`)}
      {t.line([[2, 90], [1025, 90]], EDGE, 1.6)}{t.btn(27, 110, 142, 160, ['PLUG-IN / GEQ', 'ALLOCATION'], rackOn(s, kind, f, all) ? 'green' : 'off', `f-rack|${all}`, 13.6)}
      {tab < 4 ? <>
        {range(16).map((i) => <g key={i}>{t.rect(27 + i * 62, 183, 87.6 + i * 62, 200, HEAD)}{t.text(57 + i * 62, 192, 12, String(i + 1), 'is-grey')}</g>)}
        {range(6).map((r) => <g key={r}>{t.rect(9, 202 + r * 58, 25, 258.6 + r * 58, HEAD)}{t.text(17, 230 + r * 58, 13, String.fromCharCode(97 + tab * 6 + r), 'is-grey')}{range(16).map((i) => <g key={i}>{t.rect(27 + i * 62, 202 + r * 58, 87.6 + i * 62, 258.6 + r * 58, CELL)}{[0, 1].map((k) => ab(29.6 + i * 62 + k * 30, 230 + r * 58, (tab * 6 + r) * 32 + i * 2 + k, 'AB'[k]))}</g>)}</g>)}
      </> : range(GEQ_COUNT).map((i) => <g key={i}>{t.rect(27 + (i % 12) * 82, 202 + Math.floor(i / 12) * 66, 107 + (i % 12) * 82, 265 + Math.floor(i / 12) * 66, CELL)}{t.text(67 + (i % 12) * 82, 217 + Math.floor(i / 12) * 66, 12, `GEQ ${i + 1}`, 'is-grey')}{ab(55 + (i % 12) * 82, 233 + Math.floor(i / 12) * 66, RACK_ROWS * 32 + i, String.fromCharCode(65))}</g>)}
    </Frame>
  )
}

// ---- FADE TIME, GPI

const FADE_PAGES: [string, string, string[]][] = [
  ['CH1-72', 'CH1-72', range(72).map((i) => `ch ${i + 1}`)], [`CH73-${CHANNELS}`, `CH73-${CHANNELS}`, range(CHANNELS - 72).map((i) => `ch ${i + 73}`)], ['MIX', 'MIX', range(MIXES).map((i) => `mix ${i + 1}`)],
  ['ST / MTRX', 'STEREO / MATRIX', ['st a', 'st b', ...range(MATRICES).map((i) => `mtx ${i + 1}`)]], ['DCA', 'DCA', range(DCAS).map((i) => `dca ${i + 1}`)],
]
const titleOf = (s: Pm7State) => (s.ui.sc.at < 0 ? 'CURRENT SETTING' : `#${sceneNo(s.ui.sc.at)} ${sceneTitle(s, s.ui.sc.at)}`)
function FadeWindow({ t }: { t: Tools }) {
  const { s } = t
  const c = s.ui.sc
  const { fade } = fadeDraft(s)
  const [, name, ids] = FADE_PAGES[c.fadePage]
  const blocks = (kind: string, tag_: string, n: number, x0: number, cols: number, from = 0) => range(n).map((i) => {
    const [x, y] = [x0 + (i % cols) * 111, 59 + (from + Math.floor(i / cols)) * 70]
    return <g key={`${kind}${i}`}>{t.text(x + 47, y, 12.4, `${tag_}${i * 12 + 1}-${i * 12 + 12}`)}<Faders t={t} ids={range(12).map((k) => `${kind} ${i * 12 + k + 1}`)} x={x + 5} y={y + 7} h={35} step={8} lit={(id) => (fadeHas(s, id) ? '#59d63f' : '')} /></g>
  })
  const panel = (x0: number, x1: number, y0 = 51, y1 = 247) => <g key={`${x0},${y0}`}>{t.rect(x0, y0, x1, y1, '#17181a', 2)}{y0 === 51 && y1 > 200 && [113, 183].map((y) => t.line([[x0 + 5, y], [x1 - 5, y]], '#a9a9ac', 0.7))}</g>
  return (
    <Frame t={t} title={`FADE TIME ${titleOf(s)}`} y1={602} tools={trash(t, 844, 4, 916, 40, 'CLEAR ALL', 'fade-clear|')}>
      {panel(7, 446)}{panel(455, 671)}{panel(681, 785)}{panel(794, 849, 51, 107)}{panel(794, 899, 121, 247)}{t.line([[799, 183], [894, 183]], '#a9a9ac', 0.7)}
      {blocks('ch', 'CH', CHANNELS / 12, 12, 4)}{blocks('mix', 'MIX', MIXES / 12, 459, 2)}{blocks('mtx', 'MATRIX', MATRICES / 12, 686, 1)}{blocks('dca', 'DCA', DCAS / 12, 799, 1, 1)}
      {t.text(821, 59, 12.4, 'ST')}<Faders t={t} ids={['st a', 'st b']} x={817} y={66} h={35} step={8} lit={(id) => (fadeHas(s, id) ? '#59d63f' : '')} />
      {t.btn(905, 52, 1002, 86, 'SET BY SEL', onOff(c.bySel), 'fade-sel|', 13.5)}{t.knob(971, 229, '', 'scn-fade', { r: 18, value: 0 })}{t.text(971, 255, 11.6, fade.toFixed(1))}
      {FADE_PAGES.map(([l], i) => { const x = [21, 124, 227, 329, 533][i]; return t.btn(x, 255, x + 97, 287, l, i === c.fadePage ? 'white' : 'dark', `fade-page|${i}`, 13.5) })}
      {ruled(t, 303, name, 14, 1008)}
      {ids.map((id, i) => t.name(15 + (i % 12) * 83.2, 314 + Math.floor(i / 12) * 40.2, id, { w: 78, h: 32, id: `fade-pick|${id}`, on: fadeHas(s, id) }))}
      {t.btn(343, 552, 442, 587, 'CANCEL', 'dark', 'close|')}{t.btn(543, 552, 642, 587, 'OK', 'dark', 'fade-ok|')}
    </Frame>
  )
}
function GpiWindow({ t }: { t: Tools }) {
  const { draft } = t.s.ui.sc
  return (
    <Frame t={t} title={`SCENE SETUP (GPI) ${titleOf(t.s)}`} y1={378}>
      {t.rect(156, 102, 969, 154, HEAD)}{t.text(562, 115, 14.6, 'PORT', 'is-grey')}
      {range(8).map((i) => <g key={i}>{t.text(207 + i * 101.8, 140, 14.6, String(i + 1), 'is-grey')}</g>)}
      {['CS', 'DSP'].map((l, r) => <g key={l}>{t.rect(55, 155.4 + r * 53, 154, 207 + r * 53, HEAD)}{t.text(104, 182 + r * 53, 14.6, l, 'is-grey')}{range(8).map((i) => { const v = draft[r * 8 + i]; return <g key={i}>{t.rect(156 + i * 101.8, 155.4 + r * 53, 256.6 + i * 101.8, 207 + r * 53, CELL)}{t.btn(163 + i * 101.8, 161 + r * 53, 250 + i * 101.8, 200 + r * 53, v === 'T' ? 'TRIGGER' : v === 'Y' ? 'TALLY' : 'OFF', v === 'T' ? 'red' : v === 'Y' ? 'blue' : 'off', `gpi-port|${r * 8 + i}`, 14.6)}</g> })}</g>)}
      {t.btn(249, 313, 387, 358, 'CANCEL', 'dark', 'close|', 14.6)}{t.btn(639, 313, 777, 358, 'OK', 'dark', 'gpi-ok|', 14.6)}
    </Frame>
  )
}

/** PLAYBACK LINK (OM p.329): the song a scene plays and the seconds until it starts. */
function PlayWindow({ t }: { t: Tools }) {
  const { titles } = t.s.recorder
  const { song } = linkDraft(t.s)
  const songs = [null, ...linkable(useStore(pm7Usb))]
  const at = Math.max(0, songs.findIndex((x) => x?.file === song))
  const cols: [string, number, number][] = [['NO.', 180, 230], [titles ? 'SONG TITLE' : 'FILE NAME', 232, 584], ['ARTIST', 586, 766], ['TIME', 768, 848]]
  return (
    <Frame t={t} title="PLAYBACK LINK" y1={602}>
      {t.text(227, 58, 10.6, 'PATH', 'is-grey', 'start')}{t.rect(227, 68, 623, 98, '#0b0c0d', 1.4)}{t.text(237, 84, 13.6, SONGS, '', 'start')}
      {t.rect(174, 108, 854, 540, '#1f2022', 2.4)}
      {cols.map(([l, a, b]) => <g key={l}>{t.rect(a, 113, b, 144, HEAD)}{t.text((a + b) / 2, 129, 13.6, l, 'is-grey')}</g>)}
      {range(10).map((i) => {
        const x = songs[at + i - 5]
        const y = 145.6 + i * 32
        const lit = i === 5
        const word = (a: number, v: string) => t.text(a, y + 16, 11.8, v, lit && x ? 'is-dark is-btn' : 'is-btn')
        return (
          <g key={i} data-btn={x !== undefined ? `play-song|${x?.file ?? ''}` : undefined} role={x !== undefined ? 'button' : undefined} className={x !== undefined ? 'pm7-btn' : undefined}>
            {cols.map(([l, a, b]) => <g key={l}>{t.rect(a, y, b, y + 30.6, lit ? '#a9a9ac' : CELL)}</g>)}
            {x === null && word(407, '--- NO ASSIGN ---')}
            {x && <>{word(205, String(at + i - 5))}{word(408, (titles ? x.title : x.file).slice(0, 48))}{word(676, x.artist.slice(0, 24))}{word(808, timeText(x.secs).slice(1))}</>}
          </g>
        )
      })}
      {t.knob(214, 504, '', 'scn-song', { r: 18, value: 0 })}{t.btn(445, 484, 513, 521, ['SONG', 'TITLE'], titles ? 'white' : 'dark', 'rec-show|title', 13.6)}{t.btn(515, 484, 583, 521, ['FILE', 'NAME'], titles ? 'dark' : 'white', 'rec-show|file', 13.6)}
      {t.text(811, 475, 10.6, 'OFFSET', 'is-grey')}{t.knob(811, 504, '', 'scn-offset', { r: 17, value: 0 })}{t.text(810, 531, 10.6, `${linkDraft(t.s).offset.toFixed(1)}s`)}
      {t.btn(365, 547, 479, 586, 'CANCEL', 'dark', 'close|', 14)}{t.btn(549, 547, 663, 586, 'OK', 'dark', 'play-ok|', 14)}
    </Frame>
  )
}

// ---- GLOBAL PASTE

function Paste({ t }: { t: Tools }) {
  const c = t.s.ui.sc
  const n = c.to ? c.to.split('|').length : 0
  return (
    <Frame t={t} title="GLOBAL PASTE" y1={602}>
      {t.rect(3, 48, 153, 204, '#3c3d42', 2)}{t.text(78, 59, 13.4, 'DESTINATION SCENE', 'is-grey')}
      <g data-btn="scn-scenes|" role="button" className="pm7-btn">{t.rect(10, 71, 148, 137, '#0b0c0d', 1.6, '#17181a', 1)}{t.text(79, 86, 20, String(n), 'is-yellow is-btn')}{t.text(79, 105, 13.6, n === 1 ? 'SCENE' : 'SCENES', 'is-yellow is-btn')}{t.text(79, 121, 13.6, 'SELECTED', 'is-yellow is-btn')}{t.popupMark(139, 78)}</g>
      {t.btn(10, 144, 75, 197, ['WITH', 'OVERLAY', 'APPLIED'], c.overlay ? 'red' : 'off', 'scn-offsets|', 13.4)}{t.btn(82, 144, 147, 197, 'PASTE', n ? 'yellow' : 'off', 'scn-paste-go|', 14)}
      <Grid t={t} />
    </Frame>
  )
}
/** The scenes to paste to (OM p.332). */
export function PasteScenes({ t }: { t: Tools }) {
  const { s } = t
  if (s.ui.sub !== 'scenes') return null
  const { many, pick } = s.ui.sc
  const chosen = pasteList(s)
  const X = 254
  const cols: [number, number][] = [[32, 93], [96, 235], [239, 262], [265, 486]]
  return (
    <g data-sub="GLOBAL PASTE">
      <path d={t.path(0, 0, 1027, 602)} fill="#05070a" fillOpacity={0.55} />
      {t.rect(X, 1, X + 520, 600, '#232425', 0, '#43ab7d', 1.4)}{t.rect(X, 1, X + 520, 42, '#43ab7d')}{t.text(X + 13, 23, 14.6, 'GLOBAL PASTE', 'is-btn', 'start')}{t.btn(X + 454, 5, X + 514, 39, '×', 'teal', 'close', 24)}
      {t.rect(X + 24, 56, X + 50, 82, '#43ab7d', 1.6, '#eef1f6', 0.8)}{t.text(X + 37, 69, 20, '?', 'is-btn')}{t.text(X + 58, 69, 13.6, 'select scenes to paste to.', '', 'start')}
      {t.rect(X + 24, 87, X + 494, 542, '#343538', 1.4)}{t.rect(X + 30, 130, X + 488, 473, '#1b1c1e')}
      {cols.map(([a, b]) => t.rect(X + a, 92, X + b, 128, HEAD))}{t.text(X + 62, 111, 13.4, 'No.', 'is-grey')}{t.text(X + 165, 111, 13.4, 'TITLE', 'is-grey')}{lock(t, X + 250.5, 111, '#97999f', 1.05)}{t.text(X + 375, 111, 13.4, 'COMMENT', 'is-grey')}
      {range(9).map((i) => {
        const x = s.scenes[pick + i - 4]
        if (!x) return null
        const y = 132 + i * 38
        const lit = chosen.includes(x.num)
        return (
          <g key={x.num} data-btn={`scn-to|${x.num}`} role="button" className="pm7-btn">
            {i === 4 && t.rect(X + 30, y, X + 489, y + 38, '#1b1c1e', 0, '#eef1f6', 0.9)}
            {cols.map(([a, b], k) => t.rect(X + a, y + 2, X + b, y + 36, lit ? (k === 2 ? '#77788a' : PICKED) : '#1f2022', 1.4, '#3a3b3f', 0.6))}
            {t.text(X + 62, y + 19, 13.4, sceneNo(x.num), `is-btn ${lit ? 'is-dark' : ''}`)}{t.text(X + 99, y + 19, 13.4, x.title, lit ? 'is-dark' : '', 'start')}{x.protect && lock(t, X + 250.5, y + 18, lit ? '#17181a' : '#d8d9dd', 0.9)}{t.text(X + 270, y + 19, 13.4, x.comment.slice(0, 26), lit ? 'is-dark' : '', 'start')}
          </g>
        )
      })}
      {t.knob(X + 59, 503, '', 'scn-pick', { r: 18, value: 0 })}{t.text(X + 58, 528, 11, `${s.scenes.length ? pick + 1 : 0} / ${s.scenes.length}`)}
      {t.text(X + 127, 496, 19, String(chosen.length), 'is-btn')}{t.text(X + 145, 492, 10.6, 'SCENES', 'is-grey', 'start')}{t.text(X + 145, 504, 10.6, 'SELECTED', 'is-grey', 'start')}
      {t.rect(X + 241, 476, X + 486, 536, '#47484d', 1.4)}{t.text(X + 364, 485, 10.6, 'SELECT MODE', 'is-grey')}
      {['SINGLE', 'RANGE', 'MULTI'].map((l, i) => t.btn(X + 247 + i * 80, 493, X + 321 + i * 80, 532, l, onOff(many === l), `scn-many|${l}`, 13.6))}
      {t.btn(X + 95, 547, X + 209, 585, 'CANCEL', 'dark', 'close|')}{t.btn(X + 309, 547, X + 423, 585, 'OK', 'dark', 'scn-to-ok|')}
    </g>
  )
}

// ---- OVERLAY (OM p.342)

function Overlay({ t }: { t: Tools }) {
  const { s } = t
  const c = s.ui.sc
  const lines = overLines(s)
  const cols = overColumns(s)
  const rows = lines.slice(c.row, c.row + OVER_ROWS)
  const seen = cols.slice(c.col, c.col + OVER_COLS)
  const [cellId, cellCol] = overCell(s)
  const value = offsetOf(s, overKey(cellId, cellCol))
  const num = (v: number) => (v > 0 ? `+${v.toFixed(1)}` : v.toFixed(1))
  const tone = (v: number) => (v > 0 ? 'is-pink' : v < 0 ? 'is-cyan' : 'is-off')
  const [X, Y, W, P] = [455, 175, 55.6, 34.7]
  const colName = (k: string) => (k === 'fader' ? ['FADER'] : ['to', k.replace('mix', 'MIX').replace('mtx', 'MATRIX')])
  const long = (id: string) => { const [k, n] = id.split(' '); return `${{ ch: 'CH', mix: 'MIX', mtx: 'MATRIX', st: 'STEREO', dca: 'DCA' }[k]} ${n.toUpperCase()}` }
  const first = seen.findIndex((k) => k.of)
  return (
    <MenuScreen t={t}>
      {sceneTabs(t, 'scene/overlay')}
      {t.text(51, 59, 10.4, 'OVERLAY', 'is-grey')}{t.btn(8, 66, 92, 104, s.overlay.on ? 'ON' : 'OFF', s.overlay.on ? 'red' : 'off', 'overlay-on', 14)}
      {t.rect(104, 59, 408, 172, '#3a3b3f', 2)}{t.rect(111, 66, 310, 106, '#0b0c0d', 1.6, '#17181a', 1)}{t.text(116, 78, 13.6, long(cellId), 'is-btn', 'start')}{t.text(120, 94, 13.6, cellCol === 'fader' ? 'FADER' : `to ${long(cellCol)}`, 'is-btn', 'start')}
      {t.btn(319, 67, 401, 105, 'CLEAR', value ? 'dark' : 'off', 'ov-zero|', 14)}{t.rect(197, 130, 257, 153, '#0b0c0d', 1.4)}{t.text(251, 142, 14, num(value), `is-btn ${tone(value)}`, 'end')}{t.line([[258, 142], [277, 142]], '#a9a9ac')}{t.line([[297, 107], [297, 118]], '#a9a9ac')}{t.knob(297, 141, '', 'scn-over', { r: 18, value: 0 })}
      {t.line([[266, 173], [266, 207]], '#a9a9ac', 1)}{t.line([[409, 113], [428, 113], [428, 171], [448, 171]], '#a9a9ac', 1)}
      {t.rect(450, 61, 764, 97, '#1b1c1e', 1.4)}{t.rect(452, 63, 466, 95, '#3c3d42')}{t.rect(467.4, 63, 700, 95, '#3c3d42')}{t.rect(701.4, 63, 762, 95, '#3c3d42')}{t.text(606, 80, 13, 'MIX SEND LEVEL', 'is-grey')}{t.text(732, 80, 13, 'MATRIX', 'is-grey')}
      <path d={t.path(451 + (c.col / cols.length) * 311, 62, 451 + Math.min(1, (c.col + OVER_COLS) / cols.length) * 311, 96, 1)} fill="none" stroke="#eef1f6" strokeWidth={0.9} />
      {t.line([[765, 80], [787, 80]], '#a9a9ac')}{t.knob(808, 80, '', 'scn-col', { r: 18, value: 0 })}
      {t.btn(846, 60, 917, 99, '', 'dark', 'lib|overlay')}<g pointerEvents="none"><path transform={`translate(${t.x(881, 73)} ${t.y(73)}) scale(0.62)`} d="M-10 -8H-3L-1 -5H10V8H-10Z" fill="#eef1f6" />{t.text(881, 90, 12, 'LIBRARY', 'is-btn')}{t.popupMark(909, 66)}</g>
      {trash(t, 931, 60, 1002, 99, 'CLEAR ALL', 'ov-clear|')}
      {seen.map((k, i) => {
        const x = X + i * W
        return (
          <g key={k.key}>
            {t.rect(x - 2, 104, x + W - 3.4, 131, '#3c3d42')}{t.rect(x - 2, 133, x + W - 3.4, 207, '#3c3d42')}
            {k.sign && t.btn(x + 1, 106, x + 24, 129, k.sign === '-' ? '−' : '+', k.sign === '-' ? 'white' : 'dark', `ov-open|${k.of}`, 19)}
            {colName(k.cols.length > 1 ? k.of.replace('o', '') : k.key).map((l, n, all) => <text key={l} transform={`translate(${t.x(x + W / 2 - 2 + (n - (all.length - 1) / 2) * 15, 204)} ${t.y(204)}) rotate(-90)`} className="pm7-s is-grey" fontSize={8.8} textAnchor="start" dominantBaseline="middle">{l}</text>)}
          </g>
        )
      })}
      {first >= 0 && t.text(X + first * W + 90, 118, 13, seen[first].of === 'omix' ? 'MIX SEND LEVEL' : 'MATRIX SEND LEVEL', 'is-grey', 'start')}
      {t.rect(12, 210, 131, 535, '#1b1c1e', 1.4)}{[['ch', 'INPUT', 'CHANNEL'], ['mix', 'MIX'], ['mtx', 'MATRIX'], ['st', 'STEREO'], ['dca', 'DCA']].map(([key, ...l], i, all) => {
        const at = lines.findIndex((x) => x.of === key)
        const place = (n: number) => 212 + (n / lines.length) * 321
        const [y0, y1] = [place(at), i + 1 < all.length ? place(lines.findIndex((x) => x.of === all[i + 1][0])) : 533]
        return <g key={key} data-btn={`f-row|${at}`} role="button" className="pm7-btn">{t.rect(14, y0, 129, Math.max(y0 + 3, y1 - 1.4), '#3c3d42')}{y1 - y0 > 26 && l.map((w, n) => <g key={w}>{t.text(17, (y0 + y1) / 2 + (n - (l.length - 1) / 2) * 15, 13, w, 'is-grey', 'start')}</g>)}</g>
      })}
      <path d={t.path(12, 211 + (c.row / lines.length) * 323, 131, 211 + Math.min(1, (c.row + OVER_ROWS) / lines.length) * 323, 1)} fill="none" stroke="#eef1f6" strokeWidth={0.9} pointerEvents="none" />
      {t.line([[41, 538], [41, 550]], '#a9a9ac', 1)}{t.knob(41, 576, '', 'scn-row', { r: 17, value: 0 })}
      {rows.map((l, i) => {
        const y = Y + 35 + i * P * 0.93
        const h = P * 0.93
        const one = l.ids.length === 1
        const id = l.ids[0]
        const start = i === 0 || rows[i - 1].of !== l.of
        const run = rows.filter((r) => r.of === l.of).length
        return (
          <g key={l.key}>
            {start && <>{t.rect(138, y, 168, y + run * h - 1.4, '#3c3d42')}{(one ? l.sign === '-' || i === 0 : true) && t.btn(141, y + 3, 165, y + 26, one ? '−' : '+', one ? 'white' : 'dark', `ov-open|${l.of}`, 19)}{run > 3 && <text transform={`translate(${t.x(153, y + 34)} ${t.y(y + 34)}) rotate(-90)`} className="pm7-s is-grey" fontSize={8.2} textAnchor="end" dominantBaseline="middle">{l.label}</text>}</>}
            {one ? t.name(171, y, id, { w: 179, h: h - 1.6, id: `ov-cell|fader|${id}`, on: false }) : <>{t.rect(171, y, 350, y + h - 1.6, '#3c3d42')}{t.text(176, y + h / 2, 13, l.label, 'is-grey', 'start')}</>}
            {one && t.btn(354, y + 3, 447, y + h - 4, 'EXCLUDE', onOff(!!s.overlay.exclude[id]), `ov-out|${id}`, 13)}
            {seen.map((k, n) => {
              const x = X + n * W
              const single = one && k.cols.length === 1
              const has = single && overHas(id, k.key)
              const v = has ? offsetOf(s, overKey(id, k.key)) : 0
              const lit = single && cellId === id && cellCol === k.key
              return (
                <g key={k.key} data-btn={has ? `ov-cell|${k.key}|${id}` : undefined} role={has ? 'button' : undefined} className={has ? 'pm7-btn' : undefined}>
                  {t.rect(x - 2, y, x + W - 3.4, y + h - 1.4, (one && cellId === id) || (k.cols.length === 1 && cellCol === k.key) ? '#8f9094' : '#3c3d42')}{t.rect(x + 1, y + 3, x + W - 6.4, y + h - 4.4, '#1b1c1e', 1.4, lit ? '#eef1f6' : undefined, 1.2)}
                  {has ? t.text(x + W - 10, y + h / 2, 12.6, num(v), tone(v), 'end') : !single && overValue(s, l.ids, k.cols) && t.text(x + W / 2 - 2, y + h / 2, 13, '•••')}
                </g>
              )
            })}
          </g>
        )
      })}
    </MenuScreen>
  )
}

export function SceneScreen({ s, bay }: { s: Pm7State; bay: 0 | 1 }) {
  const t = kit(166, s, bay)
  const [, page, sub] = s.ui.popup.split('/')
  if (sub) return sub === 'rack' ? <Racks t={t} /> : <BusOthers t={t} />
  switch (page) {
    case 'safe': return <MenuScreen t={t}>{sceneTabs(t, 'scene/safe')}<Grid t={t} /></MenuScreen>
    case 'focus': return <Frame t={t} title={`SCENE SETUP (FOCUS) ${titleOf(s)}`} y1={602}><Grid t={t} /></Frame>
    case 'fade': return setOfScene(s, s.ui.sc.at) && <FadeWindow t={t} />
    case 'gpi': return <GpiWindow t={t} />
    case 'play': return <PlayWindow t={t} />
    case 'paste': return <Paste t={t} />
    case 'overlay': return <Overlay t={t} />
    case 'events': return <><EventList t={t} /><EventWindows t={t} /></>
  }
  return <SceneList t={t} />
}
