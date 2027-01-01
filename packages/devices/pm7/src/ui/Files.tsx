// SETUP › SAVE/LOAD, SAVE SELECT, LOAD SELECT and CSV FILE EXPORT/IMPORT, in the places of the online manual's pictures (p.870, 871,
// 878-880, 894). The drive is the computer and this browser: what is saved goes to both, the directories are the list's own (live.ts).
// VOLUME NAME brings files of the computer into the open directory.

import { canLoad, canPaste, chosenFile, DIR, fileAt, loadMax, loadTabs, NAMING, overwritten, picked, PLUG_CODES, plugList, SAVE_TABS, saveType, sortedFiles, sources, stampLines, TAB_DATA, tabOf, targets, type Source } from '../model/files'
import { LIB_MAX, libUsage } from '../model/library'
import { sceneNo } from '../model/scenes'
import type { Pm7State } from '../model/state'
import { Keyboard, range, textBox, trash } from './menuParts'
import { opens } from './Setup'
import { Frame, type Tools } from './windowParts'

const PLATE = '#4a4b4e'
const CELL = '#333437'
const LIT = '#c9cacc'
const EDGE = '#1c1d1f'
const DIM = 0.35
/** The small pictures of the buttons at the right, 16 wide around 0,0. */
const MARKS: Record<string, string> = {
  'MAKE DIR': 'M-8 -5h5l1.4 2H5V5H-8ZM6 -7v6M3 -4h6', COPY: 'M-6 -7H3V4H-6ZM-3 -4H6V7H-3Z', PASTE: 'M-6 -5H6V7H-6ZM-3 -7H3V-4H-3Z',
}
const mark = (t: Tools, x0: number, y0: number, x1: number, y1: number, label: string, id?: string) => (
  <g key={label} opacity={id ? 1 : DIM}>{t.btn(x0, y0, x1, y1, '', 'dark', id)}<path pointerEvents="none" d={MARKS[label]} transform={`translate(${t.x((x0 + x1) / 2, y0 + 13)} ${t.y(y0 + 13)}) scale(0.55)`} fill="none" stroke="#eef1f6" strokeWidth={1.6} /><g pointerEvents="none">{t.text((x0 + x1) / 2, y1 - 9, 11, label, 'is-btn')}</g></g>
)

const COLS: [string, string | string[], number, number, number][] = [['name', 'FILE NAME', 219, 475, 440], ['comment', 'COMMENT', 475, 688, 652], ['lock', '', 688, 725, 691], ['type', 'TYPE', 725, 802, 769], ['stamp', ['TIME', 'STAMP'], 802, 905, 872]]
const act = (id: string) => (id ? { 'data-btn': id, role: 'button', className: 'pm7-btn' } : {})
/** The drive's list: the chosen file in its middle row, the others above and below it. */
function Drive({ t }: { t: Tools }) {
  const { s } = t
  const files = sortedFiles(s)
  const now = fileAt(s)
  const by = s.ui.fs.sort.replace('-', '')
  return (
    <>
      {t.rect(207, 61, 915, 589, PLATE, 2)}
      <g opacity={s.ui.fs.dir ? 1 : DIM}>{t.btn(223, 86, 264, 126, '', 'dark', s.ui.fs.dir ? 'sl-up|' : undefined)}{t.line([[250, 115], [240, 115], [240, 98], [235, 104], [240, 97], [245, 104]], '#eef1f6', 1.4)}</g>
      {t.text(268, 85, 10, 'PATH', 'is-grey is-plain', 'start')}{t.rect(266, 93, 686, 124, '#08090b', 1.2)}{t.text(275, 109, 13, `/${s.ui.fs.dir}`, '', 'start', 400)}
      {t.lines(738, 85, 10, ['VOLUME', 'NAME'], 'is-grey is-plain')}{t.field(767, 74, 905, 98, '(C:)', { id: 'sl-volume|' })}{t.text(738, 114, 10, 'FREE SIZE', 'is-grey is-plain')}{t.rect(767, 102, 905, 125, '#08090b', 1.2)}{t.text(836, 114, 13, '----')}
      {COLS.map(([k, label, x0, x1, b]) => (
        <g key={k}>
          {t.rect(x0, 140, x1 - 1, 173, '#55565a')}{t.lines((x0 + b) / 2, 157, 12, label, 'is-grey')}
          {t.btn(b, 142, b + 31, 171, by === k ? (s.ui.fs.sort.startsWith('-') ? '▼' : '▲') : '', by === k ? 'white' : 'dark', `sl-sort|${k}`, 12)}
        </g>
      ))}
      {range(9).map((i) => {
        const y = 175 + i * 38.3
        const f = files[now + i - 4]
        const lit = i === 4
        const ink = lit ? 'is-dark' : ''
        const cell = (x0: number, x1: number) => t.rect(x0, y + 3, x1, y + 34, lit ? LIT : '#08090b', 1.2)
        return (
          <g key={i}>
            {COLS.map(([k, , x0, x1]) => t.rect(x0, y, x1 - 1, y + 37, f && lit ? '#e4e5e7' : CELL, 0, k === 'name' ? EDGE : undefined, 0.5))}
            {f && <>
              <g data-btn={f.type === DIR ? `sl-open|${f.at}` : lit ? undefined : `sl-row|${f.at}`} role={f.type === DIR || !lit ? 'button' : undefined} className={f.type === DIR || !lit ? 'pm7-btn' : undefined}>
                {t.rect(223, y + 3, 264, y + 34, lit ? '#8d8f94' : '#26272a', 1.2)}<path d={f.type === DIR ? 'M-8 -5h5l1.4 2H8V6H-8Z' : 'M-5 -7H2L6 -3V7H-5Z'} transform={`translate(${t.x(243, y + 18)} ${t.y(y + 18)}) scale(0.8)`} fill={lit ? '#1b1c1e' : '#8d8f94'} />
              </g>
              {/* the chosen file's name and comment open the keyboard (OM p.351) */}
              {lit && <><g {...act(!f.lock && f.type !== DIR ? 'sl-rename|' : '')}>{cell(268, 471)}{t.text(274, y + 19, 12.5, f.name, ink, 'start', 192)}</g><g {...act(!f.lock ? 'sl-comment|' : '')}>{cell(479, 686)}{t.text(485, y + 19, 12.5, f.comment, ink, 'start', 196)}</g></>}
              <g {...act(lit ? '' : `sl-row|${f.at}`)}>
                {!lit && <>{cell(268, 471)}{t.text(274, y + 19, 12.5, f.name, ink, 'start', 192)}{cell(479, 686)}{t.text(485, y + 19, 12.5, f.comment, ink, 'start', 196)}</>}
                {cell(729, 798)}{t.text(763, y + 19, 12, f.type, ink, undefined, 66)}{cell(808, 903)}{t.lines(855, y + 19, 11, stampLines(f.stamp), ink)}
              </g>
              <g {...act(f.type === DIR ? '' : `sl-lock|${f.at}`)}>{t.rect(692, y + 3, 723, y + 34, '#2b2c30', 1.4, '#17181a', 0.8)}{f.lock && <path d="M-5 -1H5V6H-5ZM-3 -1V-4a3 3 0 0 1 6 0V-1" transform={`translate(${t.x(707, y + 18)} ${t.y(y + 18)}) scale(0.7)`} fill="#e6c12d" stroke="#e6c12d" strokeWidth={1} fillRule="evenodd" />}</g>
            </>}
          </g>
        )
      })}
      {t.knob(304, 558, '', 'fl-row', { r: 19, value: 0 })}
    </>
  )
}
function Side({ t }: { t: Tools }) {
  const f = chosenFile(t.s)
  const file = !!f && f.type !== DIR
  const live = file && !f.lock
  return <>{mark(t, 938, 386, 1017, 428, 'MAKE DIR', 'sl-mkdir|')}{mark(t, 938, 447, 1017, 489, 'COPY', file ? 'sl-copy|' : undefined)}{mark(t, 938, 497, 1017, 536, 'PASTE', canPaste(t.s) ? 'sl-paste|' : undefined)}<g opacity={live ? 1 : DIM}>{trash(t, 938, 546, 1017, 587, 'DELETE', live ? 'sl-delete|' : '')}</g></>
}

/** SAVE/LOAD (p.870). */
export const SaveLoad = ({ t }: { t: Tools }) => <Frame t={t} title="SAVE / LOAD" y1={602}><Drive t={t} />{opens(t, 63, 365, 146, 428, 'SAVE', 'sl-save|')}{opens(t, 63, 453, 146, 516, 'LOAD', 'sl-load|')}<Side t={t} /></Frame>
/** CSV FILE EXPORT/IMPORT (p.894): the same list with the CSV files. */
export const CsvWindow = ({ t }: { t: Tools }) => <Frame t={t} title="CSV FILE EXPORT / IMPORT" y1={602}><Drive t={t} />{opens(t, 63, 365, 149, 428, 'EXPORT', 'csv-export|')}{opens(t, 63, 453, 149, 516, 'IMPORT', 'csv-import|')}<Side t={t} /></Frame>

/** What SAVE SELECT and LOAD SELECT share: the tabs, the data buttons and the list of the plug-ins at the left. */
function Choice({ t, tabs, pitch, head, has }: { t: Tools; tabs: string[]; pitch: number; head: string; has: (type: string) => boolean }) {
  const { tab, data } = t.s.ui.fs
  const isPlug = tab === 'PLUG-IN/GEQ' && data !== 'GEQ'
  const plugs = isPlug ? plugList(t.s) : []
  const at = Math.max(0, plugs.findIndex((k) => PLUG_CODES[k] === data))
  return (
    <>
      {t.rect(3, 45, 1024, 86, '#101113')}
      {SAVE_TABS.map((x, i) => <g key={x} opacity={tabs.includes(x) ? 1 : 0.5}>{t.btn(13 + i * pitch, 48, 93 + i * pitch, 83, x.includes('/') ? [`${x.split('/')[0]} /`, x.split('/')[1]] : x, x === tab ? 'tab' : 'dark', tabs.includes(x) ? `sl-tab|${x}` : undefined, 12.5)}</g>)}
      {t.rect(6, 91, 257, 189, PLATE, 2)}{t.rect(6, 198, 257, 520, PLATE, 2)}
      {(TAB_DATA[tab] ?? []).map((x, i) => {
        const on = x.type === (isPlug ? 'PLUG-IN' : data)
        const there = x.type === 'PLUG-IN' ? plugList(t.s).length > 0 : has(x.type)
        const [bx, by] = [14 + (i % 3) * 81, 97 + Math.floor(i / 3) * 45]
        return <g key={x.type} opacity={there || on ? 1 : 0.5}>{t.btn(bx, by, bx + 74, by + 39, x.label, on ? 'white' : 'dark', there || on ? `sl-data|${x.type}` : undefined, 12)}</g>
      })}
      {tab === 'PLUG-IN/GEQ' && <>
        {t.rect(15, 207, 254, 242, '#55565a')}{t.text(134, 225, 12, head, 'is-grey')}
        {range(6).map((i) => { const k = plugs[at + i - 3]; const lit = i === 3 && !!k; return <g key={i} data-btn={k && !lit ? `sl-data|${PLUG_CODES[k]}` : undefined} role={k && !lit ? 'button' : undefined} className={k && !lit ? 'pm7-btn' : undefined}>{t.rect(15, 243 + i * 36.5, 254, 278 + i * 36.5, lit ? LIT : CELL)}{k && t.text(22, 261 + i * 36.5, 12, `${k} LIBRARY`, lit ? 'is-dark' : 'is-grey', 'start', 228)}</g> })}
        {t.knob(45, 490, '', 'fl-plug', { r: 19, value: 0 })}
      </>}
    </>
  )
}
const foot = (t: Tools, word: string, ok?: string) => <>{t.btn(363, 553, 477, 589, 'CANCEL', 'dark', 'close|', 13)}<g opacity={ok ? 1 : 0.4}>{t.btn(548, 553, 662, 589, word, 'dark', ok, 13)}</g></>

/** SAVE SELECT (p.871) and LOAD SELECT (p.878). */
export function SaveSelect({ t }: { t: Tools }) {
  if (t.s.ui.sub === 'sl-pick') return <LoadSelect t={t} />
  if (t.s.ui.sub !== 'sl-select') return null
  const has = (type: string) => saveType({ ...t.s, ui: { ...t.s.ui, fs: { ...t.s.ui.fs, tab: tabOf(type), data: type } } }) !== ''
  return (
    <Frame t={t} title="SAVE SELECT" y1={602}>
      <Choice t={t} tabs={SAVE_TABS} pitch={111.4} head="PLUG-IN NAME" has={has} />{t.rect(268, 91, 1016, 520, PLATE, 2)}
      {foot(t, 'SAVE', saveType(t.s) ? 'sl-go|' : undefined)}
    </Frame>
  )
}

function Table({ t, x, title, rows, now, lock, checks, pick, sub }: { t: Tools; x: [number, number, number, number, number?]; title: string; rows: Source[]; now: number; lock?: boolean; checks?: (i: number) => boolean; pick: (i: number) => string; sub?: string }) {
  const [a, b, c, d, e = d] = x
  const no = (n: number) => (t.s.ui.fs.data === 'SCENE' ? sceneNo(n) : String(n))
  const tick = (cx: number, cy: number, w = 1.6) => t.line([[cx - 6, cy], [cx - 2, cy + 5], [cx + 6, cy - 6]], '#c9cacc', w)
  const cells: [number, number][] = [[a, b], [b, c], [c, d], ...(lock ? [[d, e] as [number, number]] : [])]
  return (
    <>
      {cells.map(([p, q]) => t.rect(p, 99, q - 1, 131, '#55565a'))}{t.text((a + b) / 2, 115, 12, 'No.', 'is-grey')}{tick((b + c) / 2, 115)}{t.text((c + d) / 2, 115, 12, title, 'is-grey')}
      {lock && <path d="M-5 -1H5V6H-5ZM-3 -1V-4a3 3 0 0 1 6 0V-1" transform={`translate(${t.x((d + e) / 2, 115)} ${t.y(115)}) scale(0.7)`} fill="#c9cacc" stroke="#c9cacc" />}
      {range(9).map((i) => {
        const y = 132 + i * 36.4
        const k = now + i - 4
        const r = rows[k]
        const lit = i === 4 && !!r
        const ink = lit ? 'is-dark' : 'is-grey'
        return (
          <g key={i}>
            {cells.map(([p, q]) => t.rect(p, y, q - 1, y + 35, lit ? LIT : CELL))}
            {r && <g data-btn={lit ? undefined : pick(k)} role={lit ? undefined : 'button'} className={lit ? undefined : 'pm7-btn'}>{t.rect(c, y, d - 1, y + 35, lit ? LIT : CELL)}{t.text(a + 6, y + 18, 12.5, no(r.no), ink, 'start')}{t.text(c + 5, y + 18, 12.5, r.title, ink, 'start', d - c - 10)}</g>}
            {r && checks && <g data-btn={`${sub}|${k}`} role="button" className="pm7-btn">{t.rect(b + 3, y + 3, c - 4, y + 32, '#2b2c30', 1.4, '#17181a', 0.8)}{checks(k) && tick((b + c) / 2, y + 17, 2.2)}</g>}
          </g>
        )
      })}
    </>
  )
}
function LoadSelect({ t }: { t: Tools }) {
  const { s } = t
  const u = s.ui.fs
  const lists = u.tab === 'SCENE' || sources(s).length > 0
  const to = targets(s)
  const count = picked(s).length
  return (
    <Frame t={t} title="LOAD SELECT" y1={602} tools={<>{t.rect(204, 7, 299, 36, '#08090b', 1.4)}{t.text(251, 22, 12.5, 'V2.00')}</>}>
      <Choice t={t} tabs={loadTabs(s)} pitch={94.5} head="TITLE" has={(type) => !!u.load?.has[type]} />{t.rect(268, 91, 1016, 520, PLATE, 2)}
      {lists && <>
        <Table t={t} x={[276, 350, 386, 608]} title="SOURCE (FILE)" rows={sources(s)} now={u.src} checks={(i) => u.checks.includes(i)} sub="ll-check" pick={(i) => `ll-src|${i}`} />
        <path d="M-7 -2H1V-6L8 0L1 6V2H-7Z" transform={`translate(${t.x(626, 296)} ${t.y(296)}) scale(0.6)`} fill="#c9cacc" />
        <Table t={t} x={[645, 720, 755, 973, 1006]} title="DESTINATION (CONSOLE)" rows={to} now={Math.max(0, to.findIndex((x) => x.no === u.to))} lock pick={(i) => `ll-to|${to[i].no}`} />
        {t.knob(302, 490, '', 'fl-src', { r: 19, value: 0 })}{t.btn(337, 472, 388, 510, ['MULTI', 'SELECT'], u.multi ? 'white' : 'dark', 'll-multi|', 10.5)}{t.btn(393, 472, 466, 510, ['SELECT', 'ALL'], 'dark', 'll-all|', 12.5)}{t.btn(470, 472, 542, 510, ['CLEAR', 'ALL'], 'dark', 'll-clear|', 12.5)}
        {t.knob(725, 490, '', 'fl-to', { r: 19, value: 0 })}{t.text(829, 483, 11, 'MAX No.', 'is-grey')}{t.text(829, 498, 12, u.data === 'SCENE' ? sceneNo(loadMax(s)) : String(loadMax(s)))}
        {t.btn(876, 472, 940, 510, 'LIST', u.direct ? 'dark' : 'white', 'll-by|list', 12.5)}{t.btn(945, 472, 1010, 510, 'DIRECT', u.direct ? 'white' : 'dark', 'll-by|direct', 12.5)}
        {t.text(407, 534, 15, String(count), '', 'end')}{t.text(412, 535, 12, 'items selected', 'is-grey', 'start')}{t.text(676, 535, 12, 'Note:', '', 'start')}{t.text(742, 534, 15, String(overwritten(s)), '', 'end')}{t.text(766, 535, 12, 'items will be overwritten / deleted', 'is-grey', 'start')}
      </>}
      {t.rect(7, 550, 188, 591, '#08090b', 1.4)}{t.text(20, 561, 12, 'TOTAL LIBRARY USAGE', 'is-grey', 'start')}{t.text(108, 578, 16, String(libUsage(s)), '', 'end')}{t.text(113, 579, 12, `/ ${LIB_MAX} used`, 'is-grey', 'start')}
      {foot(t, 'LOAD', canLoad(s) ? 'll-load|' : undefined)}
    </Frame>
  )
}

/** The keyboard after SAVE: a file name and a comment, then OK (p.870). TODO(verify) its picture: laid out as SCENE STORE. */
export function FileName({ t }: { t: Tools }) {
  const s: Pm7State = t.s
  const naming = NAMING[s.ui.sub]
  if (naming) {
    const ok = s.ui.sub === 'sl-comment' || s.ui.fs.text.trim() ? 'sl-name-ok|' : undefined
    return (
      <Frame t={t} title={naming.title} y1={602}>
        {t.rect(3, 45, 1024, 152, '#1f2022')}{t.text(17, 60, 10.6, naming.label, 'is-grey', 'start')}{textBox(t, 16, 72, 1010, 104, s.ui.fs.text, { size: 15, live: true })}
        <Keyboard t={t} y0={161} top={153} enter={false} />
        {t.rect(3, 535, 1024, 602, '#1f2022')}{t.btn(366, 551, 479, 587, 'CANCEL', 'dark', 'close|')}<g opacity={ok ? 1 : 0.4}>{t.btn(549, 551, 661, 587, naming.ok, 'dark', ok)}</g>
      </Frame>
    )
  }
  if (s.ui.sub !== 'sl-name') return null
  const u = s.ui.fs
  const name = u.field !== 'comment'
  return (
    <Frame t={t} title="SAVE" y1={602}>
      {t.rect(3, 45, 1024, 152, '#1f2022')}
      {t.text(17, 60, 10.6, 'FILE NAME', 'is-grey', 'start')}{textBox(t, 16, 72, 410, 104, u.name, { size: 15, live: name, id: 'sl-field|name' })}
      {t.text(427, 60, 10.6, 'COMMENT', 'is-grey', 'start')}{textBox(t, 426, 72, 1010, 104, u.comment, { size: 15, live: !name, id: 'sl-field|comment' })}
      <Keyboard t={t} y0={161} top={153} enter={false} />
      {t.rect(3, 535, 1024, 602, '#1f2022')}{t.btn(366, 551, 479, 587, 'CANCEL', 'dark', 'close|')}<g opacity={u.name.trim() ? 1 : 0.4}>{t.btn(549, 551, 661, 587, 'OK', 'dark', u.name.trim() ? 'sl-write|' : undefined)}</g>
    </Frame>
  )
}
