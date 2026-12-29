// What lies over any window: a library (OM p.94), the keyboard window of a single text (OM p.90) and the question before
// something is stored, deleted or cleared.

import { libUsage, openLibrary } from '../model/library'
import { textOf } from '../model/names'
import { MidiWindows } from './MidiPages'
import { UdkWindow } from './Setup'
import { PasswordWindow } from './System'
import { DanteWindows } from './Dante'
import { SaveSelect } from './Files'
import { PasteScenes } from './Scene'
import type { Pm7State } from '../model/state'
import { ChooserWindow, PortsWindow } from './Choosers'
import { Ask, Keyboard, range, textBox, trash } from './menuParts'
import { Frame, kit, type Tools } from './windowParts'

const EDIT_TITLES: Record<string, string> = { 'file|name': 'FILE NAME', 'file|comment': 'COMMENT EDIT', lib: 'TITLE EDIT', bank: 'BANK NAME EDIT', scset: 'COMMENT EDIT', 'rec|title': 'SONG TITLE EDIT', 'rec|file': 'FILE NAME EDIT', 'rec|artist': 'ARTIST EDIT', 'rec|mkdir': 'MAKE DIR' }
const [X, Y] = [70, 78]

function LibraryWindow({ t }: { t: Tools }) {
  const { s } = t
  const o = openLibrary(s)
  if (!o) return null
  const now = s.ui.lib
  const row = (i: number) => Y + 93 + i * 40
  return (
    <g data-sub={o.title}>
      <path d={t.path(0, 0, 1027, 602)} fill="#05070a" fillOpacity={0.55} />
      {t.rect(X, Y, X + 888, Y + 443, '#232425', 0, '#7b808a', 1)}{t.rect(X, Y, X + 888, Y + 44, 'url(#pm7-w-title)')}
      {t.text(X + 16, Y + 25, 14, o.title, 'is-btn', 'start')}{t.btn(X + 819, Y + 8, X + 878, Y + 42, '×', 'dark', 'close', 24)}
      {t.rect(X + 6, Y + 48, X + 136, Y + 440, '#17181a')}{t.btn(X + 17, Y + 57, X + 132, Y + 113, 'USER', 'light')}
      {t.rect(X + 13, Y + 371, X + 128, Y + 431, '#0c0d0f', 1.4)}{t.text(X + 18, Y + 384, 12.5, 'TOTAL LIBRARY', 'is-grey', 'start')}{t.text(X + 18, Y + 398, 12.5, 'USAGE', 'is-grey', 'start')}
      {t.text(X + 58, Y + 419, 19, String(libUsage(s)), 'is-btn', 'end')}{t.text(X + 62, Y + 420, 12.5, '/ 600 used', 'is-grey', 'start')}
      {[['No.', 147, 211], ['TITLE', 213, 453], ['TYPE', 455, 715]].map(([l, a, b]) => <g key={l}>{t.rect(X + (a as number), Y + 53, X + (b as number), Y + 91, '#47484d')}{t.text(X + ((a as number) + (b as number)) / 2, Y + 72, 13, l as string, 'is-grey')}</g>)}
      {range(7).map((i) => {
        const no = now + i - 3
        const x = o.list.find((q) => q.no === no)
        const lit = i === 3
        const y = row(i)
        const ink = lit ? 'is-dark' : ''
        return (
          <g key={i}>
            {[[147, 211], [213, 453], [455, 715]].map(([a, b]) => t.rect(X + a, y, X + b, y + 38, lit ? '#a9a9ac' : '#333437'))}
            {no > 0 && no <= 200 && <g data-btn={lit ? undefined : `lib-pick|${no}`} role={lit ? undefined : 'button'} className="pm7-btn">{t.rect(X + 149, y + 2, X + 209, y + 36, lit ? 'url(#pm7-w-light)' : '#121315', 1.4, '#0d0e10', 1)}{t.text(X + 179, y + 19, 13, String(no), ink)}</g>}
            {x && <g data-btn={`text|lib|${no}`} role="button" className="pm7-btn">{t.rect(X + 215, y + 2, X + 451, y + 36, lit ? 'url(#pm7-w-light)' : '#121315', 1.4, '#0d0e10', 1)}{t.text(X + 221, y + 19, 13, x.title, ink, 'start')}{t.popupMark(X + 441, y + 7)}</g>}
            {x && t.text(X + 462, y + 19, 13, x.type, ink, 'start')}{x && o.conflict(x) && t.text(X + 706, y + 19, 12.5, 'CONFLICT', 'is-warn', 'end')}
          </g>
        )
      })}
      {t.rect(X + 201, Y + 377, X + 513, Y + 433, '#1c1d1f', 2, '#7b808a', 0.8)}{t.knob(X + 231, Y + 404, '', 'lib-no', { r: 18, value: 0 })}{t.line([[X + 261, Y + 382], [X + 261, Y + 428]], '#7b808a', 0.7)}
      {t.btn(X + 266, Y + 383, X + 341, Y + 427, 'STORE', 'dark', 'lib-store|', 13)}
      <g opacity={o.at ? 1 : 0.4}>{t.btn(X + 349, Y + 383, X + 425, Y + 427, ['UPDATE', 'SELECTED'], 'dark', o.at && 'lib-update|', 13)}{t.btn(X + 433, Y + 383, X + 508, Y + 427, 'RECALL', 'dark', o.at && !o.conflict(o.at) ? 'lib-recall|' : undefined, 13)}</g>
      {t.line([[X + 789, Y + 48], [X + 789, Y + 440]], '#101113', 1.4)}
      <g opacity={o.at ? 1 : 0.4}>{trash(t, X + 795, Y + 346, X + 875, Y + 385, 'DELETE', o.at ? 'lib-delete|' : '')}</g>
    </g>
  )
}

/** Drawn last on the bay of the open window. */
export function OnTop({ s, bay }: { s: Pm7State; bay: 0 | 1 }) {
  const t = kit(166, s, bay)
  const [title, text = '', ] = s.ui.over.split('|')
  const edit = s.ui.edit && textOf(s)
  return (
    <g>
      <ChooserWindow t={t} />
      <PortsWindow t={t} />
      <LibraryWindow t={t} />
      <UdkWindow t={t} />
      <MidiWindows t={t} />
      <PasswordWindow t={t} />
      <DanteWindows t={t} />
      <SaveSelect t={t} />
      <PasteScenes t={t} />
      {edit && <Frame t={t} title={EDIT_TITLES[s.ui.edit] ?? EDIT_TITLES[s.ui.edit.split('|')[0]] ?? 'TITLE EDIT'} y1={602}>
        {t.rect(3, 45, 1024, 117, '#1f2022')}{textBox(t, 171, 62, 782, 98, edit.get(), { live: true })}
        <Keyboard t={t} />
      </Frame>}
      {title && <Ask t={t} title={title} lines={text.split('\\n')} ok="over-ok|" />}
    </g>
  )
}
