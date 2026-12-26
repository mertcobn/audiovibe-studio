// EVENT LIST (OM p.334-337): the list with its time code, the windows EVENT TRIGGER SETTING and EVENT LIST EDIT, in the places of the
// manual's pictures. What they do: model/events.ts.

import { eventColumns, eventComment, eventText, eventWords, tcText, trigFields, trigText } from '../model/events'
import { MenuScreen, range, trash } from './menuParts'
import { sceneTabs } from './Scene'
import { useTimeCode } from './timeCode'
import { Frame, onOff, type Tools } from './windowParts'

const [HEAD, CELL, BOX] = ['#47484d', '#2f3034', '#343538']

const icon = (t: Tools, x: number, y: number, d: string) => <path pointerEvents="none" transform={`translate(${t.x(x, y)} ${t.y(y)}) scale(0.62)`} d={d} fill="#eef1f6" />

export function EventList({ t }: { t: Tools }) {
  const { s } = t
  const { list, mode, source, rate, offset, comments } = s.events
  const { at, last, follow, capture, undo, play } = s.ui.ev
  const time = useTimeCode(s)
  const cols: [number, number][] = [[190, 231], [232.4, 330], [331.4, 816]]
  const label = (x: number, y: number, l: string) => t.text(x, y, 13, l, 'is-grey')
  const group = (x0: number, y0: number, x1: number, y1: number) => t.rect(x0, y0, x1, y1, BOX, 2)
  const alive = source === 'INTERNAL'
  return (
    <MenuScreen t={t}>
      {sceneTabs(t, 'scene/events')}
      {group(6, 52, 180, 213)}{label(93, 67, 'EVENT LIST')}
      {([['DISABLE', 'DISABLE'], ['MANUAL', ['ENABLE', '(MANUAL ONLY)']], ['ENABLE', 'ENABLE']] as [string, string | string[]][]).map(([m, l], i) => t.btn(30, 83 + i * 41, 154, 121 + i * 41, l, onOff(mode === m), `ev-mode|${m}`, 13.4))}
      {group(6, 243, 180, 573)}{label(93, 256, 'TIME CODE')}{t.rect(16, 276, 170, 316, '#0b0c0d', 1.6)}{t.text(93, 297, 19, time, 'is-btn')}
      <g opacity={alive ? 1 : 0.4}>{t.btn(16, 325, 65, 361, '', 'dark', 'ev-rewind|')}{icon(t, 40, 343, 'M-10 -7H-7.6V7H-10ZM-7 0L1 -7V7ZM1 0L9 -7V7Z')}{t.btn(69, 325, 117, 361, '', 'dark', 'ev-stop|')}{icon(t, 93, 343, 'M-6.6 -6.6H6.6V6.6H-6.6Z')}{t.btn(121, 325, 170, 361, '', play ? 'green' : 'dark', 'ev-play|')}{icon(t, 145, 343, 'M-9 -7L1 0L-9 7ZM3 -7H5.4V7H3ZM7.4 -7H9.8V7H7.4Z')}</g>
      {label(93, 386, 'SOURCE')}{t.field(30, 398, 156, 433, source, { list: 'ev-source|', size: 13.4 })}
      {label(93, 447, 'FRAME RATE')}{t.field(30, 460, 156, 495, rate, { list: 'ev-rate|', size: 13.4 })}
      {label(93, 508, 'OFFSET TIME')}{t.field(30, 521, 156, 556, tcText(offset, rate), { id: 'ev-offset|', size: 13.4 })}
      {cols.map(([a, b]) => t.rect(a, 53, b, 98, HEAD))}{label(211, 77, 'No.')}{label(281, 77, 'TRIGGER')}{label(573, 77, 'EVENT')}{t.btn(723, 57, 811, 95, ['SHOW', 'COMMENTS'], comments ? 'white' : 'off', 'ev-comments|', 13.4)}
      {range(14).map((i) => {
        const n = at + i - 7
        const e = list[n]
        const y = 100 + i * 28.1
        const now = i === 7 && !!e
        const ink = now ? 'is-dark' : ''
        return (
          <g key={i}>
            {cols.map(([a, b]) => t.rect(a, y, b, y + 26.8, now ? '#a9a9ac' : n === last && e ? '#5c5e65' : CELL))}
            {e && <>
              <g data-btn={now ? undefined : `ev-at|${n}`} role={now ? undefined : 'button'} className="pm7-btn">{t.rect(191, y + 1, 230, y + 25.6, '#000', 0)}<path d={t.path(191, y + 1, 230, y + 25.6)} fill={now ? '#a9a9ac' : n === last ? '#5c5e65' : CELL} />{t.text(211, y + 13.8, 13, String(n).padStart(4, '0'), `is-btn ${ink}`)}</g>
              <g data-btn={now ? 'ev-trig|' : `ev-at|${n}`} role="button" className="pm7-btn">{t.rect(234, y + 2, 328.6, y + 24.8, now ? '#b9b9bd' : CELL, 1, now ? '#f4f4f6' : undefined, 0.8)}{t.text(281, y + 13.8, 13, trigText(e, rate), ink)}{now && t.popupMark(320, y + 6)}</g>
              <g data-btn={now ? 'ev-edit|' : `ev-at|${n}`} role="button" className="pm7-btn">{t.rect(333, y + 2, 814.6, y + 24.8, now ? '#b9b9bd' : CELL, 1, now ? '#f4f4f6' : undefined, 0.8)}{t.text(343, y + 13.8, 13, eventText(s, e), ink, 'start')}{comments && t.text(800, y + 13.8, 12, eventComment(s, e).slice(0, 26), ink || 'is-grey', 'end')}{now && t.popupMark(806, y + 6)}</g>
            </>}
          </g>
        )
      })}
      {t.line([[190, 310], [185, 310], [185, 555], [228, 555]], '#a9a9ac', 1)}{t.line([[817, 310], [825, 310]], '#a9a9ac', 1)}
      {t.btn(228, 541, 257, 569, '', follow ? 'white' : 'dark', 'ev-follow|')}<path pointerEvents="none" transform={`translate(${t.x(242.5, 555)} ${t.y(555)}) scale(0.6)`} d="M-6 -8H6V-6L1 0L6 6V8H-6V6L-1 0L-6 -6Z" fill={follow ? '#17181a' : '#eef1f6'} />
      {t.line([[258, 555], [278, 555]], '#a9a9ac')}{t.line([[321, 555], [350, 555]], '#a9a9ac')}{t.knob(299, 554, '', 'ev-at', { r: 18, value: 0 })}
      {group(350, 502, 681, 587)}{label(515, 514, 'EVENT RECALL')}{t.btn(360, 533, 458, 577, 'DIRECT', mode === 'DISABLE' || !list.length ? 'off' : 'dark', 'ev-recall|direct')}{t.btn(496, 533, 569, 577, 'PREV', mode !== 'DISABLE' && last > 0 ? 'dark' : 'off', 'ev-recall|prev')}{t.btn(571, 533, 671, 577, 'NEXT', mode !== 'DISABLE' && last + 1 in list ? 'dark' : 'off', 'ev-recall|next')}
      {t.rect(825, 52, 1018, 496, '#2b2c30', 2)}{group(830, 54, 922, 217)}{label(876, 68, 'INSERT')}{[['MANUAL', 'M'], ['INTERVAL', 'I'], ['TIME CODE', 'T']].map(([l, k], i) => t.btn(835, 83 + i * 44.6, 917, 124 + i * 44.6, l, 'dark', `ev-insert|${k}`, 13.4))}
      {t.btn(929, 83, 1008, 123, ['AUTO', 'CAPTURE'], onOff(capture), source !== 'OFF' ? 'ev-capture|' : undefined, 13.4)}
      {group(830, 228, 922, 344)}{label(876, 241, 'MOVE')}{t.btn(835, 253, 917, 294, '▲  UP', at > 0 ? 'dark' : 'off', 'ev-move|-1', 13.4)}{t.btn(835, 299, 917, 340, '▼ DOWN', at < list.length - 1 ? 'dark' : 'off', 'ev-move|1', 13.4)}
      <g opacity={list.length ? 1 : 0.4}>{trash(t, 838, 382, 918, 422, 'DELETE', 'ev-del|')}{trash(t, 925, 538, 1007, 577, 'DELETE ALL', 'ev-clear|')}</g>
      {t.line([[834, 432], [1010, 432]], '#8b8d92', 0.8)}{t.btn(925, 443, 1007, 481, 'UNDO', undo ? 'dark' : 'off', 'ev-undo|')}
    </MenuScreen>
  )
}

export function EventWindows({ t }: { t: Tools }) {
  const { sub } = t.s.ui
  return sub === 'event' ? <Edit t={t} /> : sub.startsWith('trig') ? <Trigger t={t} /> : null
}

function Edit({ t }: { t: Tools }) {
  const { s } = t
  const words = eventWords(s)
  const cols = eventColumns(s, words)
  const scene = words[0] === 'SCENE' ? s.scenes.find((x) => words[1].startsWith(`${(x.num / 100).toFixed(2)} `)) : undefined
  return (
    <g data-sub="EVENT LIST EDIT">
      <Frame t={t} title="EVENT LIST EDIT" y1={602}>
        {([['TYPE', 9, 219], ['PARAMETER1', 231, 506], ['PARAMETER2', 519, 794]] as [string, number, number][]).map(([l, a, b], c) => {
          const at = Math.max(0, cols[c].indexOf(words[c]))
          return (
            <g key={l}>
              {t.rect(a, 56, b, 420, '#1b1c1e', 1.6, c ? undefined : '#eef1f6', 1)}{t.rect(a + 7, 62, b - 6, 92, HEAD)}{t.text((a + b) / 2, 78, 13.4, l, 'is-grey')}
              {range(9).map((i) => {
                const w = i === 4 && !cols[c].length ? '---' : cols[c][at + i - 4]
                const now = i === 4
                return <g key={i} data-btn={w && !now ? `ev-word|${c}|${w}` : undefined} role={w && !now ? 'button' : undefined} className={w && !now ? 'pm7-btn' : undefined}>{t.rect(a + 7, 94 + i * 35.8, b - 6, 128.6 + i * 35.8, now ? '#a9a9ac' : CELL)}{w && t.text(a + 11, 112 + i * 35.8, 13.4, w, now ? 'is-dark' : 'is-grey', 'start')}</g>
              })}
              {t.knob([45, 300, 554][c], 476, '', `ev-c${c}`, { r: 18, value: 0 })}
            </g>
          )
        })}
        {t.rect(811, 95, 1008, 390, '#1b1c1e', 1.4)}{t.text(909, 108, 14, 'INFORMATION', 'is-grey')}{scene && t.text(820, 136, 13, scene.comment.slice(0, 24), '', 'start')}
        {t.btn(361, 556, 476, 594, 'CANCEL', 'dark', 'close|')}{t.btn(545, 556, 660, 594, 'OK', 'dark', 'ev-edit-ok|')}
      </Frame>
    </g>
  )
}

function Trigger({ t }: { t: Tools }) {
  const { s } = t
  const { kind, values } = trigFields(s)
  const start = s.ui.sub === 'trig|offset'
  const [X, Y] = [140, 31]
  const key = (x: number, y: number, l: string) => t.btn(X + x, Y + y, X + x + 61, Y + y + 53, l, 'dark', `digit|${l}`, l.length > 1 ? 14 : 18)
  const box = [47, 132, 217, 302]
  return (
    <g data-sub="EVENT TRIGGER SETTING">
      <path d={t.path(0, 0, 1027, 602)} fill="#05070a" fillOpacity={0.55} />
      {t.rect(X, Y, X + 748, Y + 539, '#232425', 0, '#43ab7d', 1.4)}{t.rect(X, Y, X + 748, Y + 40, '#43ab7d')}{t.text(X + 13, Y + 21, 14.6, start ? 'TIME CODE SETTING' : 'EVENT TRIGGER SETTING', 'is-btn', 'start')}{t.btn(X + 683, Y + 4, X + 743, Y + 37, '×', 'teal', 'close', 24)}
      {t.rect(X + 25, Y + 53, X + 50, Y + 79, '#43ab7d', 1.6, '#eef1f6', 0.8)}{t.text(X + 37.5, Y + 66, 20, '?', 'is-btn')}{t.text(X + 60, Y + 66, 14, start ? 'Set the time code.' : 'Select Event trigger.', '', 'start')}
      {!start && [['MANUAL', 'M', 46], ['TIME CODE', 'T', 147], ['INTERVAL', 'I', 246]].map(([l, k, x]) => t.btn(X + (x as number), Y + 110, X + (x as number) + 89, Y + 147, l as string, kind === k ? 'white' : 'dark', `ev-kind|${k}`, 13.6))}
      {t.rect(X + 31, Y + 165, X + 732, Y + 465, BOX, 2)}
      {values.map((v, i) => { const lit = i === s.ui.ev.field; return (
        <g key={i}>
          <g data-btn={`ev-field|${i}`} role="button" className="pm7-btn">{t.rect(X + box[i], Y + 186, X + box[i] + 68, Y + 231, '#0b0c0d', 1.4)}{lit && t.rect(X + box[i] + 12, Y + 193, X + box[i] + 56, Y + 224, '#3f7fd0')}{t.text(X + box[i] + 34, Y + 209, 22, String(v).padStart(kind === 'T' ? 2 : 1, '0'), 'is-btn')}</g>
          {i > 0 && t.text(X + box[i] - 8.5, Y + 209, 18, i === values.length - 1 ? '.' : ':')}{t.knob(X + box[i] + 34, Y + 260, '', `ev-f${i}`, { r: 18, value: 0 })}
        </g>
      ) })}
      {['789', '456', '123'].map((r, n) => [...r].map((l, i) => key(378 + i * 72, 191 + n * 65, l)))}{key(378, 386, '0')}{key(522, 386, 'CLEAR')}{t.btn(X + 603, Y + 386, X + 721, Y + 439, 'ENTER & NEXT', 'dark', 'ev-next|')}
      {t.btn(X + 172, Y + 483, X + 286, Y + 521, 'CANCEL', 'dark', 'close|')}{t.btn(X + 461, Y + 483, X + 576, Y + 521, 'OK', 'dark', 'ev-trig-ok|')}
    </g>
  )
}
