// SETUP › SAVE/LOAD (OM p.344-352) and CSV FILE EXPORT/IMPORT (p.352-353). The manual's pictures are not at hand: placed in the style
// of the console's other windows. TODO(verify) positions and colours.

import { SAVABLE, SAVE_TABS, sortedFiles, tabContents } from '../model/files'
import { textBox, trash } from './menuParts'
import { opens } from './Setup'
import { Frame, type Tools } from './windowParts'

const PLATE = '#343538'
const COLS: [string, string, number, number][] = [['name', 'FILE NAME', 14, 300], ['comment', 'COMMENT', 302, 610], ['lock', 'READ ONLY', 612, 712], ['type', 'TYPE', 714, 800], ['stamp', 'TIME STAMP', 802, 1013]]

/** SAVE/LOAD: the drive's list (FILE NAME, COMMENT, READ ONLY, TYPE, TIME STAMP), SAVE, LOAD, DELETE. */
export function SaveLoad({ t }: { t: Tools }) {
  const { s } = t
  const files = sortedFiles(s)
  const at = s.ui.fs.row
  const chosen = s.usbFiles[at]
  return (
    <Frame t={t} title="SAVE/LOAD" y1={602}>
      {t.rect(3, 45, 1024, 92, '#17181a')}
      {t.text(16, 60, 11, 'VOLUME NAME', 'is-grey', 'start')}{t.text(16, 78, 12.5, 'COMPUTER', '', 'start')}{t.text(200, 60, 11, 'PATH', 'is-grey', 'start')}{t.rect(196, 68, 640, 88, '#0f1011', 1.2)}{t.text(204, 78, 12, '/', '', 'start')}
      {t.rect(8, 98, 1019, 470, PLATE, 2)}
      {COLS.map(([k, label, x0, x1]) => <g key={k} data-btn={k === 'lock' ? undefined : `sl-sort|${k}`} role={k === 'lock' ? undefined : 'button'} className={k === 'lock' ? undefined : 'pm7-btn'}>{t.rect(x0, 104, x1, 126, '#1c1d1f', 1)}{t.text(x0 + 6, 115, 11.5, label + (s.ui.fs.sort.replace('-', '') === k ? (s.ui.fs.sort.startsWith('-') ? ' ▼' : ' ▲') : ''), 'is-grey', 'start')}</g>)}
      {files.slice(0, 10).map((f, i) => {
        const y = 130 + i * 33
        const on = f.at === at
        return (
          <g key={f.name}>
            <g data-btn={`sl-row|${f.at}`} role="button" className="pm7-btn">{t.rect(14, y, 1013, y + 30, on ? '#a9a9ac' : '#1b1c1e', 1, '#3a3c41', 0.5)}{t.text(20, y + 15, 12.5, f.name, on ? 'is-dark' : '', 'start', 276)}{t.text(308, y + 15, 12, f.comment, on ? 'is-dark' : 'is-grey', 'start', 296)}{t.text(720, y + 15, 12, f.type, on ? 'is-dark' : '', 'start')}{t.text(808, y + 15, 12, f.stamp, on ? 'is-dark' : 'is-grey', 'start')}</g>
            <g data-btn={`sl-lock|${f.at}`} role="button" className="pm7-btn">{t.rect(640, y + 4, 684, y + 26, f.lock ? '#e6c12d' : '#26272a', 1)}{t.text(662, y + 15, 10.5, f.lock ? 'LOCK' : '', 'is-dark')}</g>
          </g>
        )
      })}
      {t.btn(40, 500, 180, 560, ['SAVE'], 'dark', 'sl-save|', 15)}{t.btn(210, 500, 350, 560, ['LOAD'], 'dark', 'sl-load|', 15)}
      <g opacity={chosen && !chosen.lock ? 1 : 0.4}>{trash(t, 900, 500, 1000, 560, 'DELETE', chosen && !chosen.lock ? 'sl-delete|' : '')}</g>
    </Frame>
  )
}

/** SAVE SELECT (OM p.345-347): the type of data, its file name and comment, SAVE. */
export function SaveSelect({ t }: { t: Tools }) {
  const { s } = t
  if (s.ui.sub !== 'sl-select') return null
  const u = s.ui.fs
  return (
    <Frame t={t} title="SAVE SELECT" y1={602}>
      {t.rect(3, 45, 1024, 92, '#17181a')}
      {SAVE_TABS.map((x, i) => <g key={x} opacity={SAVABLE.includes(x) ? 1 : 0.4}>{t.btn(8 + i * 144, 52, 146 + i * 144, 84, x, x === u.tab ? 'tab' : 'dark', SAVABLE.includes(x) ? `sl-tab|${x}` : undefined, 12)}</g>)}
      {t.rect(30, 110, 996, 330, PLATE, 2)}{t.text(52, 126, 11.5, 'TYPE', 'is-grey', 'start')}
      {t.rect(52, 140, 974, 190, '#0f1011', 1.4)}{t.text(70, 165, 14, `${u.tab}   ${tabContents(s, u.tab)}`, '', 'start', 890)}
      {t.text(52, 218, 11.5, 'FILE NAME', 'is-grey', 'start')}{textBox(t, 52, 228, 470, 262, u.name, { id: 'sl-name|', size: 15 })}
      {t.text(500, 218, 11.5, 'COMMENT', 'is-grey', 'start')}{textBox(t, 500, 228, 974, 262, u.comment, { id: 'sl-comment|', size: 14 })}
      {t.btn(370, 520, 486, 560, 'CANCEL', 'dark', 'close|')}<g opacity={u.name.trim() ? 1 : 0.4}>{t.btn(541, 520, 657, 560, 'SAVE', 'dark', u.name.trim() ? 'sl-write|' : undefined)}</g>
    </Frame>
  )
}

/** CSV FILE EXPORT/IMPORT (OM p.353). */
export function CsvWindow({ t }: { t: Tools }) {
  return (
    <Frame t={t} title="CSV FILE EXPORT/IMPORT" y1={602}>
      {t.rect(200, 160, 826, 440, PLATE, 2)}{t.text(513, 180, 13, 'CHANNEL NAME / PATCH', 'is-grey')}
      {opens(t, 290, 280, 470, 380, 'EXPORT', 'csv-export|')}{opens(t, 556, 280, 736, 380, 'IMPORT', 'csv-import|')}
    </Frame>
  )
}
