// The other pages of MIDI/GPI: PROGRAM CHANGE (OM p.376-378), CONTROL CHANGE (p.379-380), FADER START (p.385), with their windows, in the
// places of the pictures; their numbers are the CS-R10's, the strips here this console's.

import type { ReactNode } from 'react'
import { START_MODES } from '../model/gpo'
import { pcKey, pcScenes, pcText } from '../model/midiMenu'
import { sceneNo } from '../model/scenes'
import { openUdk } from '../model/setup'
import { CHANNELS, DCAS, MATRICES, MIXES, OFF_DB } from '../model/state'
import { CC_LAST, CC_NUMBERS } from '../model/udkMenu'
import { put, range, tog, trash } from './menuParts'
import { Dialog, onOff, type Tools } from './windowParts'

const [PLATE, HEAD, CELL, DARK, NOW] = ['#323335', '#4b4d54', '#2d2e30', '#0f1011', '#a9a9ac']
const LINES = 10
const MIDDLE = 4

/** A list with the chosen line in the middle: number columns and what they are given. */
function Lines({ t, x, heads, row }: { t: Tools; x: number[]; heads: string[]; row: (i: number, now: boolean) => { cells: string[]; text: string; id?: string } | null }) {
  const last = x.length - 2
  return (
    <g>
      {heads.map((h, c) => <g key={h}>{t.rect(x[c], 107, x[c + 1] - 2, 142, HEAD)}{t.text((x[c] + x[c + 1]) / 2 - 1, 125, 13.4, h, 'is-grey')}</g>)}
      {range(LINES).map((i) => {
        const y = 144 + i * 38
        const now = i === MIDDLE
        const r = row(i - MIDDLE, now)
        return (
          <g key={i}>
            {heads.map((h, c) => <g key={h}>{t.rect(x[c], y, x[c + 1] - 2, y + 36, now && r ? NOW : CELL)}{r && c < last && t.text((x[c] + x[c + 1]) / 2 - 1, y + 19, 13.4, r.cells[c], now ? 'is-dark' : 'is-grey')}</g>)}
            {r && <g data-btn={r.id} role={r.id ? 'button' : undefined} className={r.id ? 'pm7-btn' : undefined}>{r.id && t.rect(x[last] + 2, y + 1.5, x[last + 1] - 4, y + 34.5, now ? '#bdbdc0' : DARK, 1.4, now ? '#fff' : undefined, 1)}{t.text(x[last] + 31, y + 19, 13.4, r.text, now ? 'is-dark' : '', 'start')}{r.id && t.popupMark(x[last + 1] - 11, y + 7)}</g>}
          </g>
        )
      })}
    </g>
  )
}
const turn = (t: Tools, x: number, y: number, v: string, id: string) => <g>{t.knob(x, y, '', id, { r: 16, value: 0 })}{t.text(x, y + 27, 10.5, v, 'is-plain')}</g>
/** The knob under a number column. */
const under = (t: Tools, x: number, v: string, id: string) => <g>{t.line([[x, 526], [x, 536]], '#a9a9ac', 0.8)}{turn(t, x, 562, v, id)}</g>
const field = (t: Tools, x: number, title: string, keys: [string, string, string]) => (
  <g>{t.rect(x, 107, x + 236, 190, '#46474a', 2)}{t.text(x + 118, 125, 13.4, title, 'is-grey')}{['Tx', 'Rx', 'ECHO'].map((l, i) => tog(t, x + 5 + i * 80, 145, x + 71 + i * 80, 185, l, `setup.midi.${keys[i]}`))}</g>
)

export function ProgramPage({ t }: { t: Tools }) {
  const { row, no } = t.s.ui.midi
  const { pcMode, bankSel } = t.s.setup.midi
  const m = 'setup.midi.'
  const single = pcMode === 'SINGLE'
  return (
    <g>
      {field(t, 12, 'PROGRAM CHANGE', ['pcTx', 'pcRx', 'pcEcho'])}
      {t.rect(12, 201, 248, 326, '#46474a', 2)}{t.text(130, 219, 13.4, 'MODE', 'is-grey')}{put(t, 61, 239, 129, 272, 'SINGLE', `${m}pcMode`, 'SINGLE', 13)}{put(t, 130, 239, 199, 272, 'MULTI', `${m}pcMode`, 'MULTI', 13)}
      {t.line([[62, 275], [62, 298], [73, 298]], '#7b7d82', 1)}{t.rect(74, 276, 200, 320, '#58595d', 2)}{tog(t, 80, 281, 135, 315, 'OMNI', `${m}omni`, 13)}{tog(t, 141, 281, 195, 315, 'BANK', `${m}bankSel`, 13)}
      <Lines t={t} x={[258, 343, 429, 853]} heads={[single && bankSel ? 'BANK' : 'CH', 'No.', 'PROGRAM CHANGE ASSIGNMENT']} row={(i, now) => (no + i in range(128) ? { cells: [String(row + 1), String(no + i + 1)], text: pcText(t.s, t.s.setup.pc[`${row + 1}|${no + i + 1}`]), id: now ? 'pc-open|' : `pc-row|${no + i}` } : null)} />
      {[[299, 'md-row', row + 1], [385, 'md-no', no + 1]].map(([x, id, v]) => <g key={id}>{under(t, x as number, String(v), id as string)}</g>)}
      {trash(t, 940, 556, 1017, 594, 'CLEAR ALL', 'pc-clear|')}
    </g>
  )
}

export function ControlPage({ t }: { t: Tools }) {
  const { cc } = t.s.ui.midi
  const text = (n: number) => (n === 0 ? 'BANK SELECT / MSB' : n === 32 ? 'BANK SELECT / LSB' : CC_NUMBERS.includes(n) ? t.s.setup.cc[n].replaceAll('|', ' / ') || 'NO ASSIGN' : '---')
  return (
    <g>
      {field(t, 97, 'CONTROL CHANGE', ['ccTx', 'ccRx', 'ccEcho'])}
      <Lines t={t} x={[343, 429, 853]} heads={['No.', 'CONTROL CHANGE ASSIGNMENT']} row={(i, now) => { const n = cc + i; return n >= 0 && n <= CC_LAST ? { cells: [String(n)], text: text(n), id: now ? (CC_NUMBERS.includes(n) ? `udk|cc|0|${n}` : undefined) : `cc-row|${n}` } : null }} />
      {under(t, 385, String(cc), 'md-cc')}
      {trash(t, 940, 556, 1017, 594, 'CLEAR ALL', 'cc-clear|')}
    </g>
  )
}

/** Twelve faders to a block; the ones chosen are red. */
const GROUPS: [string, string, number, number, number[]][] = [['ch', 'CH', CHANNELS, 4, [69, 180, 290, 401]], ['mix', 'MIX', MIXES, 2, [516, 625]], ['mtx', 'MATRIX', MATRICES, 1, [738]], ['dca', 'DCA ', DCAS, 1, [851]]]
const BOXES = [[17, 456], [464, 681], [689, 794], [802, 906]]
export function StartPage({ t }: { t: Tools }) {
  const { port, bySel } = t.s.ui.midi
  const { mode, on } = t.s.setup.fstart
  const faders = (ids: string[], x: number, y: number) => ids.map((id, i) => {
    const lit = on[port][id]
    return <g key={id} data-start={lit ? id : undefined}>{t.line([[x + (i - (ids.length - 1) / 2) * 8.3, y], [x + (i - (ids.length - 1) / 2) * 8.3, y + 36]], lit ? '#e0302a' : '#4a4c51', lit ? 1.6 : 1)}{t.rect(x + (i - (ids.length - 1) / 2) * 8.3 - 2.6, y + 14, x + (i - (ids.length - 1) / 2) * 8.3 + 2.6, y + 21, lit ? '#ff5a50' : '#5c5e64', 0.5)}</g>
  })
  const blocks: ReactNode[] = GROUPS.flatMap(([kind, word, count, wide, xs]) => range(count / 12).map((n) => {
    const y = 304 + (kind === 'dca' ? 1 + n : Math.floor(n / wide)) * 70
    return <g key={kind + n}>{t.text(xs[n % wide], y, 11.4, `${word}${n * 12 + 1}-${n * 12 + 12}`, 'is-btn')}{faders(range(12).map((i) => `${kind} ${n * 12 + i + 1}`), xs[n % wide], y + 9)}</g>
  }))
  return (
    <g>
      {t.rect(12, 138, 913, 229, PLATE, 2)}{t.text(462, 158, 13.4, 'OUTPUT DESTINATION', 'is-grey')}
      {range(8).map((i) => t.btn(31 + i * 110, 176, 126 + i * 110, 213, ['GPI OUT', String(i + 1)], onOff(i === port), `fs-port|${i}`, 13))}
      <g data-btn={`choose-in|start|${port}|in`} role="button" className="pm7-btn">{t.rect(12, 287, 914, 508, '#3a3b3e', 2, '#6d6f75', 0.8)}{BOXES.map(([a, b], i) => <g key={a}>{t.rect(a, i === 3 ? 364 : 294, b, 502, '#17181a', 2)}{i < 3 && [359, 429].map((y) => t.line([[a + 5, y], [b - 5, y]], '#8b8d92', 0.7))}</g>)}{t.line([[807, 433], [901, 433]], '#8b8d92', 0.7)}
        {t.rect(802, 294, 857, 355, '#17181a', 2)}{t.text(829, 304, 11.4, 'ST', 'is-btn')}{faders(['st a', 'st b'], 829, 313)}{blocks}{t.popupMark(907, 292)}</g>
      {tog2(t, bySel)}
      {t.text(231, 521, 13.4, 'MODE', 'is-grey')}{START_MODES.map((m, i) => t.btn(13 + i * 110, 531, 121 + i * 110, 565, m, onOff(mode[port] === m), `fs-mode|${m}`, 13))}
      {t.text(767, 521, 13.4, 'THRESHOLD', 'is-grey')}{t.text(727, 534, 10, 'UPSTROKE', 'is-plain is-grey')}{t.text(811, 534, 10, 'DOWNSTROKE', 'is-plain is-grey')}
      {turn(t, 727, 561, t.s.setup.fstart.up.toFixed(2), 'md-up')}{turn(t, 811, 561, t.s.setup.fstart.down <= OFF_DB ? '-∞' : t.s.setup.fstart.down.toFixed(2), 'md-down')}
    </g>
  )
}
const tog2 = (t: Tools, on: boolean) => t.btn(921, 458, 1015, 507, 'SET BY SEL', onOff(on), 'fs-sel|', 13)

/** A column of a window: nine lines, the chosen one in the middle. */
function Column({ t, x, y, w, head, list, at, first, press }: { t: Tools; x: number; y: number; w: number; head: ReactNode; list: string[]; at: number; first?: boolean; press: (n: number) => string }) {
  return (
    <g>
      {t.rect(x, y, x + w, y + 309, '#46484d', 2, first ? '#fff' : undefined, 1.4)}{t.rect(x + 5, y + 4, x + w - 5, y + 34, '#5b5e66')}{head}
      {range(9).map((i) => {
        const n = at + i - 4
        const top = y + 35 + i * 30.2
        const now = i === 4
        const hit = !now && list[n] !== undefined
        return <g key={i} data-btn={hit ? press(n) : undefined} role={hit ? 'button' : undefined} className={hit ? 'pm7-btn' : undefined}>{t.rect(x + 5, top, x + w - 5, top + 29, now ? '#bdbdc0' : CELL)}{t.text(x + 9, top + 16, 13, list[n] ?? (now ? '---' : ''), now ? 'is-dark is-btn' : 'is-grey', 'start')}</g>
      })}
    </g>
  )
}

export function MidiWindows({ t }: { t: Tools }) {
  const { sub, midi } = t.s.ui
  if (sub === 'pcset') {
    const [X, Y] = [171, 42]
    const [row, no] = pcKey(t.s).split('|')
    const word = t.s.setup.midi.pcMode === 'SINGLE' && t.s.setup.midi.bankSel ? 'Bank' : 'CH'
    const scenes = pcScenes(t.s)
    const col = (i: number) => ({ t, x: X + 18 + i * 219.6, y: Y + 96, w: 208 })
    const head = (i: number, l: string) => t.text(X + 122 + i * 219.6, Y + 116, 13.4, l, 'is-grey')
    return (
      <Dialog t={t} title="MIDI SETUP" box={[X, Y, X + 685, Y + 519]} note={`Assign item for Program Change [${word} ${row} / No. ${no}]`}>
        <Column {...col(0)} head={head(0, 'TYPE')} list={['NO ASSIGN', 'SCENE']} at={midi.scene ? 1 : 0} press={(n) => `pc-type|${['NO ASSIGN', 'SCENE'][n]}`} />
        <Column {...col(1)} head={head(1, 'DESTINATION')} list={[]} at={0} press={() => ''} />
        <Column {...col(2)} first head={<>{t.btn(X + 463, Y + 101, X + 558, Y + 129, 'LIST', midi.direct ? 'dark' : 'white', 'pc-list|LIST', 13)}{t.btn(X + 561, Y + 101, X + 659, Y + 129, 'DIRECT', midi.direct ? 'white' : 'dark', 'pc-list|DIRECT', 13)}</>} list={midi.scene ? scenes.map((n) => (midi.direct ? sceneNo(n) : pcText(t.s, n).slice(6))) : []} at={midi.pick} press={(n) => `pc-pick|${n}`} />
        {t.knob(X + 82, Y + 436, '', 'md-type', { r: 17, value: 0 })}{t.knob(X + 301, Y + 436, '', 'md-dest', { r: 17, value: 0 })}{t.knob(X + 522, Y + 436, '', 'md-pick', { r: 17, value: 0 })}
        {t.btn(X + 149, Y + 463, X + 266, Y + 503, 'CANCEL', 'dark', 'close|')}{t.btn(X + 416, Y + 463, X + 534, Y + 503, 'OK', 'dark', 'pc-ok|')}
      </Dialog>
    )
  }
  const o = openUdk(t.s)
  if (o?.kind !== 'cc') return null
  const [X, Y] = [60, 42]
  return (
    <Dialog t={t} title="MIDI SETUP" box={[X, Y, X + 907, Y + 519]} note={`Assign Parameter for Control Change [No. ${o.n}]`}>
      {['MODE', 'PARAMETER1', 'PARAMETER2', 'PARAMETER3'].map((l, c) => (
        <g key={l}>
          <Column t={t} x={X + 19 + c * 220} y={Y + 96} w={209} first={c === 0} head={t.text(X + 123 + c * 220, Y + 116, 13.4, l, 'is-grey')} list={o.columns[c] ?? []} at={Math.max(0, (o.columns[c] ?? []).indexOf(o.words[c]))} press={(n) => `udk-pick|${c}|${n}`} />
          {t.knob(X + 153 + c * 220, Y + 436, '', `udkcol-${c}`, { r: 17, value: 0 })}
        </g>
      ))}
      {t.btn(X + 225, Y + 463, X + 341, Y + 503, 'CANCEL', 'dark', 'close|')}{t.btn(X + 565, Y + 463, X + 680, Y + 503, 'OK', 'dark', 'udk-ok|')}
    </Dialog>
  )
}
