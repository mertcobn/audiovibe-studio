// The PATCH screen (OM p.156-161; the PM7's own ports: System Setup Guide p.40-41) and the NAME window (OM p.158-160).

import { NAME_COLUMNS, named, nameText, template } from '../model/names'
import { portText } from '../model/ports'
import { GRID_COLS, GRID_ROWS, gridCols, gridRows, isPatched, patchCount, PORT_MODES, portTaken, rowSide, type PatchTab } from '../model/patchGrid'
import { COLOR_NAMES, PATCH_TABS, type Pm7State } from '../model/state'
import { kindOf, numOf } from '../model/strips'
import { colorOf } from './colors'
import { ICONS } from './icons'
import { BOX, Keyboard, MenuScreen, range, textBox, topTabs, trash } from './menuParts'
import { Icon, longName, onColor } from './Screens'
import { Frame, kit, onOff, screenName, type Tools } from './windowParts'

const TABS: [string, string][] = [['patch/in', 'INPUT'], ['patch/out', 'OUTPUT'], ['patch/direct', 'DIRECT OUT'], ['patch/port', 'PORT - PORT'], ['patch/rec', 'RECORDING'], ['patch/name', 'NAME']]
const HEAD = '#adadb0'
const RIM = '#eef1f6'
const DIAGONAL = 'M-6 -6h2.6v2.6h-2.6ZM-2.6 -2.6h2.6v2.6h-2.6ZM.8 .8h2.6v2.6h-2.6ZM4 4h2.6v2.6h-2.6Z'

const VIRTUAL: Record<string, string> = { 'mon a': 'MONITOR A', 'mon b': 'MONITOR B', 'cue a': 'CUE A', 'cue b': 'CUE B', tb: 'TALKBACK 1' }
/** Lettering and colour of a row's name box. */
function rowName(s: Pm7State, tab: PatchTab, id: string): [string, string, string, string] {
  if (tab === 'port') { const [k, a, b] = id.split(' '); const no = b ?? a; return [k === 'DANTE' ? `HY SLOT2-${no}` : k === 'RPIO' ? portText(id) : b ? `BRIDGE ${k === 'BI' ? 'IN' : 'OUT'} ${a}-${no}` : `CONSOLE: ${k === 'AES' ? 'AES/EBU' : 'OMNI IN'}-${no}`, '', '', '#5b5f66'] }
  const m = /^(st|mon|cue) ([ab])( [lrc])?$/.exec(id)
  if (id === 'tb' || (m && m[1] !== 'st')) return [`${VIRTUAL[id.slice(0, 5).trim()]}${m ? `-${m[3].trim().toUpperCase()}` : ''}`, '', '', '#eaeae1']
  if (m) { const x = s.stereos[m[2] === 'b' ? 1 : 0]; return [`ST${m[2].toUpperCase()}${m[3].toUpperCase()} [ST]`, x.name, x.icon, colorOf(x.color).screen] }
  const strip = id.replace(/ B$/, '')
  const x = named(s, strip)!
  return [tab === 'in' ? `CH ${numOf(strip) + 1} ${rowSide(s, id)}` : longName(strip), x.name, x.icon, colorOf(x.color).screen]
}

/** Runs of ports with the same component or slot, from column `from`. */
function spans(list: { comp: string; slot: string }[], key: (c: { comp: string; slot: string }) => string): { label: string; at: number; n: number }[] {
  const out: { label: string; at: number; n: number; key: string }[] = []
  list.forEach((c, i) => { const k = key(c); const last = out.at(-1); if (last?.key === k) last.n++; else out.push({ label: k.split('|').at(-1)!, at: i, n: 1, key: k }) })
  return out
}

function Grid({ t, tab }: { t: Tools; tab: PatchTab }) {
  const { s } = t
  const n = PATCH_TABS.indexOf(tab)
  const g = s.ui.patch
  const rows = gridRows(s, tab)
  const cols = gridCols(s, tab)
  const [row, col, top, left] = [g.row[n], g.col[n], g.top[n], g.left[n]]
  const shownCols = cols.slice(left, left + GRID_COLS)
  const shownRows = rows.slice(top, top + GRID_ROWS)
  const cx = (i: number) => 351 + i * 32
  const cy = (i: number) => 215 + i * 32
  const nameX = tab === 'in' ? 274 : 310
  // the bar over the ports: every slot as wide as its share, at least a little
  const slots = spans(cols, (c) => `${c.comp}|${c.slot}`)
  const least = 40
  const free = 498 - least * slots.length
  let at = 353
  const bar = slots.map((b) => { const w = least + (free * b.n) / cols.length; const r = { ...b, x: at, w, comp: cols[b.at].comp }; at += w; return r })
  const barX = (i: number) => { const b = bar.find((q) => i >= q.at && i <= q.at + q.n) ?? bar[0]; return b.x + (b.w * (i - b.at)) / b.n }
  const comps = spans(bar.map((b) => ({ comp: b.comp, slot: '' })), (c) => c.comp)
  const groups = spans(rows.map((r) => ({ comp: r.group, slot: '' })), (c) => c.comp).map((q) => ({ ...q, label: rows[q.at].group }))
  const listTop = tab === 'port' ? 212 : 218
  const listH = 536 - listTop
  const gy = (i: number) => listTop + (listH * i) / groups.length
  const inList = (i: number) => { const k = groups.findIndex((q) => i < q.at + q.n); const q = groups[k < 0 ? groups.length - 1 : k]; return gy(k < 0 ? groups.length - 1 : k) + ((listH / groups.length) * (Math.min(i, q.at + q.n) - q.at)) / q.n }
  return (
    <g>
      {t.rect(933, 47, 1027, 602, '#262728')}{t.line([[933, 47], [933, 602]], '#101113', 1.2)}
      {tab === 'in' && <g>
        {t.rect(211, 143, 307, 203, PANEL_, 3, '#a9a9ac', 0.8)}{t.text(259, 153, 11.5, 'SHOW PORT', 'is-grey')}
        {t.btn(219, 159, 299, 195, g.show === 'A+B' ? 'A+B' : g.show, 'dark', 'show-port|', 14)}{t.line([[293, 203], [293, 213]], '#a9a9ac', 0.8)}
      </g>}
      {tab === 'port' && <g>
        {t.rect(11, 54, 299, 167, PANEL_, 3, '#a9a9ac', 0.8)}{t.text(155, 63, 11.5, 'DISPLAY MODE', 'is-grey')}
        {PORT_MODES.map((m, i) => (i < 4 ? t.btn(i < 3 ? 22 + i * 62 : 208, 74, i < 3 ? 78 + i * 62 : 287, 112, m, onOff(g.mode === m), `port-mode|${m}`) : t.btn(22, 121, 288, 158, m, onOff(g.mode === m), `port-mode|${m}`)))}
        {t.text(335, 82, 14, 'TO', 'is-grey')}{t.text(63, 200, 14, 'FROM', 'is-grey')}
      </g>}
      {t.rect(350, 53, 852, 110, '#1a1b1c', 1)}
      {comps.map((c) => { const a = bar[c.at]; const z = bar[c.at + c.n - 1]; return <g key={c.at}>{t.rect(a.x, 58, z.x + z.w - 1, 81, BOX)}{t.text((a.x + z.x + z.w) / 2, 70, 13.5, c.label, 'is-grey')}</g> })}
      {bar.map((b) => <g key={b.at} data-btn={`grid|col|${b.at}`} role="button" className="pm7-btn">{t.rect(b.x, 83, b.x + b.w - 1, 107, BOX)}{t.text(b.x + b.w / 2, 95, Math.min(13.5, (b.w * 1.3) / b.label.length), b.label, 'is-grey')}</g>)}
      <path d={t.path(barX(left), 57, barX(Math.min(cols.length, left + GRID_COLS)), 108)} fill="#8b93a4" fillOpacity={0.24} stroke={RIM} strokeWidth={0.9} pointerEvents="none" />
      {t.line([[857, 83], [870, 83]], '#a9a9ac', 1)}{t.knob(896, 82, '', 'grid-col', { r: 18, value: 0 })}

      {spans(shownCols, (c) => c.comp).map((c) => <g key={c.at}>{t.rect(cx(c.at), 119, cx(c.at + c.n) - 2, 142, c.at ? '#55575d' : HEAD)}{t.text(cx(c.at + c.n / 2) - 1, 131, Math.min(13, (c.n * 32 * 1.38) / c.label.length), c.label, c.at ? 'is-plain' : 'is-dark is-plain')}</g>)}
      {spans(shownCols, (c) => `${c.comp}|${c.slot}`).map((c) => <g key={c.at}>{t.rect(cx(c.at), 143, cx(c.at + c.n) - 2, 166, c.at ? '#55575d' : HEAD)}{t.text(cx(c.at + c.n / 2) - 1, 155, Math.min(13, (c.n * 32 * 1.38) / c.label.length), c.label, c.at ? 'is-plain' : 'is-dark is-plain')}</g>)}
      {t.rect(313, 143, 349, 214, '#46474c')}
      {t.btn(316, 185, 347, 212, '', g.cont ? 'light' : 'dark', g.cont ? 'cont|ok' : 'cont|start')}
      <path d={DIAGONAL} transform={`translate(${t.x(331.5, 198)} ${t.y(198.5)}) scale(0.8)`} fill={g.cont ? '#1b202a' : RIM} pointerEvents="none" />
      {g.cont && <>{t.btn(860, 5, 892, 41, '×', 'dark', 'cont|undo', 22)}{t.btn(896, 5, 928, 41, '✓', 'light', 'cont|ok', 20)}</>}
      {shownCols.map((c, i) => {
        const now = left + i === col
        const count = patchCount(s, tab, 'col', left + i)
        const no = tab === 'rec' ? 'LR'[c.no - 1] : (c.slot === 'AES/EBU' || c.slot === 'RY6') && cols !== undefined && c.id.startsWith('OUT') ? `${c.no * 2 - 1}/${c.no * 2}` : String(c.no)
        return (
          <g key={c.id}>
            {t.rect(cx(i), 167, cx(i + 1) - 2, 190, now ? HEAD : '#3a3b40')}{t.text(cx(i) + 15, 179, 12.5, no, now ? 'is-dark' : '')}
            {t.rect(cx(i), 191, cx(i + 1) - 2, 214, portTaken(s, tab, left + i) ? '#c9200f' : now ? HEAD : '#3a3b40')}{t.text(cx(i) + 15, 203, 12.5, String(count), now ? 'is-dark' : '')}
          </g>
        )
      })}

      {t.rect(8, listTop - 4, 118, listTop + listH + 4, '#1a1b1c', 1)}
      {groups.map((q, i) => (
        <g key={q.label} data-btn={`grid|row|${q.at}`} role="button" className="pm7-btn">
          {t.rect(11, gy(i), 115, gy(i + 1) - 1.4, BOX)}
          {q.label.split('|').map((l, k, all) => <g key={k}>{t.text(15 + k * 52, (gy(i) + gy(i + 1)) / 2, all.length > 1 ? 10.4 : 13, l.replace('CONSOLE', 'CONS.').replace('BRIDGE ', 'BR.').replace('HY SLOT2', 'HY2'), 'is-grey', 'start')}</g>)}
        </g>
      ))}
      <path d={t.path(11, inList(top), 115, inList(Math.min(rows.length, top + GRID_ROWS)))} fill="#8b93a4" fillOpacity={0.24} stroke={RIM} strokeWidth={0.9} pointerEvents="none" />
      {t.line([[63, 543], [63, 552]], '#a9a9ac', 1)}{t.knob(63, 576, '', 'grid-row', { r: 18, value: 0 })}

      {shownRows.map((r, i) => {
        const [a, name, icon, line] = rowName(s, tab, r.id)
        const now = top + i === row
        const strip = r.id.replace(/ B$/, '')
        const lit = tab !== 'port' && strip === s.selected
        const bg = lit ? line : '#1a1b1d'
        const ink = lit ? onColor(named(s, strip)?.color ?? '') : ''
        return (
          <g key={r.id}>
            <g data-btn={/^(ch|mix|mtx) \d+$/.test(strip) ? `sel|${strip}` : undefined} className="pm7-btn">
              {t.rect(125, cy(i) + 1, nameX, cy(i + 1) - 2, bg, 0, now ? RIM : '#4a4d52', 0.7)}
              {t.rect(127, cy(i) + 25, nameX - 1, cy(i) + 28, line)}
              <Icon name={s.ui.hideIcons ? undefined : icon} x={t.x(nameX - 32, cy(i) + 24)} y={t.y(cy(i) + 24)} k={0.88} off={!lit} />
              {t.text(129, cy(i) + 9, 10.6, a, ink, 'start')}{t.text(129, cy(i) + 20, 13, name, ink, 'start')}
            </g>
            {tab === 'in' && <>{t.rect(277, cy(i) + 1, 311, cy(i + 1) - 2, now ? HEAD : '#46474c')}{t.text(294, cy(i) + 16, 12.5, rowSide(s, r.id), now ? 'is-dark' : '')}</>}
            {t.rect(313, cy(i) + 1, 349, cy(i + 1) - 2, now ? HEAD : '#46474c')}{t.text(331, cy(i) + 16, 12.5, String(patchCount(s, tab, 'row', top + i)), now ? 'is-dark' : '')}
            {shownCols.map((c, k) => (
              <g key={c.id} data-btn={`cell|${tab}|${top + i}|${left + k}`} role="button" className="pm7-btn">
                {t.rect(cx(k), cy(i), cx(k + 1), cy(i + 1), '#1a1a1b')}
                {t.rect(cx(k) + 3, cy(i) + 3, cx(k + 1) - 4, cy(i + 1) - 5, isPatched(s, tab, top + i, left + k) ? 'url(#pm7-w-light)' : 'url(#pm7-w-btn)', 1.6)}
              </g>
            ))}
          </g>
        )
      })}
      {row >= top && row < top + GRID_ROWS && <path d={t.path(351, cy(row - top), cx(shownCols.length), cy(row - top + 1) - 1)} fill="none" stroke={RIM} strokeWidth={1.2} pointerEvents="none" />}
      {col >= left && col < left + GRID_COLS && <path d={t.path(cx(col - left), 215, cx(col - left + 1) - 2, cy(shownRows.length) - 1)} fill="none" stroke={RIM} strokeWidth={1.2} pointerEvents="none" />}
      {trash(t, 939, 558, 1019, 597, 'CLEAR ALL', 'clear-patch|')}
    </g>
  )
}
const PANEL_ = '#2b2c2f'

/** The five name columns of the NAME tab. */
function Names({ t }: { t: Tools }) {
  const { s } = t
  return (
    <g>
      {NAME_COLUMNS.map(([title, ids], c) => {
        const x = 7 + c * 204
        const top = s.ui.patch.nameTop[c]
        return (
          <g key={title}>
            {t.rect(x, 55, x + 192, 602, '#2b2c2f', 2)}{t.rect(x + 5, 60, x + 188, 90, 'url(#pm7-w-title)', 1)}{t.text(x + 97, 76, 13.5, title, 'is-grey')}
            {ids.slice(top, top + 12).map((id, i) => {
              const y = 93 + i * 38.3
              const line = kindOf(id) === 'mute' ? '#ee2b28' : colorOf(named(s, id)?.color ?? 'OFF').screen
              const st = kindOf(id) === 'mute' ? `MUTE ${numOf(id) + 1}` : id.startsWith('ch') ? `CH ${numOf(id) + 1}${s.patch.useB[numOf(id)] ? 'B' : 'A'}` : longName(id)
              return (
                <g key={id} data-btn={`name|${id}`} role="button" className="pm7-btn">
                  {t.rect(x + 7, y, x + 186, y + 33, '#1a1b1d', 0, '#4a4d52', 0.6)}{t.rect(x + 9, y + 28, x + 184, y + 31, line)}
                  <Icon name={s.ui.hideIcons ? undefined : named(s, id)?.icon} x={t.x(x + 152, y + 27)} y={t.y(y + 27)} k={0.88} off />
                  {t.text(x + 10, y + 8, 10.6, st, '', 'start')}{t.text(x + 10, y + 21, 13.4, nameText(s, id), '', 'start')}{t.popupMark(x + 176, y + 7)}
                </g>
              )
            })}
            {c < 3 && library(t, x + 8, 557, `lib|name-${['ch', 'mix', 'mtx'][c]}`)}
            {c < 4 && t.knob(x + 157, 577, '', `top-${c}`, { r: 18, value: 0 })}
          </g>
        )
      })}
    </g>
  )
}
const FOLDER = 'M-9 -5h6l2 2h10v9h-18Z'
export const library = (t: Tools, x: number, y: number, id: string) => (
  <g>{t.btn(x, y, x + 80, y + 40, '', 'dark', id)}<g pointerEvents="none"><path d={FOLDER} transform={`translate(${t.x(x + 40, y + 14)} ${t.y(y + 14)}) scale(0.62)`} fill="#eef1f6" />{t.text(x + 40, y + 31, 12, 'LIBRARY', 'is-btn')}{t.popupMark(x + 70, y + 7)}</g></g>
)

const COLORS_SHOWN = ['Blue', 'Orange', 'Yellow', 'Purple', 'Cyan', 'Magenta', 'Red', 'Green', 'LtGreen', 'White', 'OFF']
const ICON_ROWS = [8, 10, 9, 10, 10, 9]
const ICON_NAMES = [...Object.keys(ICONS), 'Blank']
export function NameWindow({ t, id, kbd }: { t: Tools; id: string; kbd: boolean }) {
  const { s } = t
  const x = named(s, id)
  const color = x?.color ?? 'RED'
  const fill = colorOf(color).screen
  const ink = onColor(color)
  const n = numOf(id)
  const port = id.startsWith('ch') ? (s.patch.useB[n] ? s.patch.inputsB : s.patch.inputs)[n] : ''
  const plain = kbd || !x
  let at = 0
  return (
    <Frame t={t} title="NAME" y1={602}>
      {t.rect(3, 45, 1024, 117, '#1f2022')}{t.line([[3, 118], [1024, 118]], '#0d0e10', 1.4)}
      {t.text(72, 85, 13, port ? (port.startsWith('DANTE') ? port.replace('DANTE ', 'HY2-') : port.startsWith('RPIO') ? portText(port) : `CS1:${port.replace(' ', '')}`) : '----')}
      {t.rect(166, 57, 691, 105, '#2f3033', 2)}
      {t.rect(171, 61, 270, 100, fill, 0, '#9aa2b0', 0.6)}
      <Icon name={plain || s.ui.hideIcons ? undefined : x?.icon} x={t.x(230, 97)} y={t.y(97)} k={1.1} />
      {t.text(174, 69, 11.5, id.startsWith('mute') ? `MUTE ${n + 1}` : screenName(s, id), ink, 'start')}{t.text(174, 82, 13.5, nameText(s, id), ink, 'start')}
      {textBox(t, 279, 62, 515, 98, nameText(s, id), { live: kbd, id: kbd ? undefined : 'kbd-open|' })}
      {t.btn(527, 63, 582, 98, '', plain ? 'light' : 'dark', kbd ? 'kbd-close|' : 'kbd-open|')}
      <g transform={`translate(${t.x(554, 80)} ${t.y(80)}) scale(0.63)`} pointerEvents="none"><rect x={-20} y={-11} width={40} height={22} fill={plain ? '#1b202a' : '#eef1f6'} />{range(4).map((r) => range(r === 3 ? 5 : 9).map((c) => <rect key={`${r}${c}`} x={-17.5 + c * 4} y={-8.5 + r * 5} width={r === 3 && c === 2 ? 14 : 2.6} height={3} fill={plain ? '#eef1f6' : '#1b202a'} transform={r === 3 && c > 2 ? 'translate(12 0)' : undefined} />))}</g>
      {!kbd && x && t.btn(598, 62, 685, 99, ['SAVE AS', 'TEMPLATE'], s.ui.entry === 'save' ? 'light' : 'dark', 'save-template|', 13)}
      {t.rect(913, 55, 1011, 105, '#55575c', 2)}{t.btn(919, 62, 1005, 98, 'HIDE ICONS', onOff(s.ui.hideIcons), 'hide-icons|', 13)}
      {kbd ? <Keyboard t={t} /> : x && <>
        {t.rect(10, 126, 1012, 185, BOX, 2)}{t.text(511, 134, 13, 'CH COLOR', 'is-grey')}
        {COLOR_NAMES.map((c, i) => (
          <g key={c} data-btn={`color|${c}`} role="button" className="pm7-btn">{t.rect(15 + i * 84, 142, 84 + i * 84, 180, colorOf(c).screen, 1.6, color === c ? '#ffffff' : '#101113', color === c ? 1.6 : 0.9)}{t.text(49.5 + i * 84, 161, 13.5, COLORS_SHOWN[i], `${onColor(c)} is-btn`)}</g>
        ))}
        {t.rect(10, 192, 1012, 492, BOX, 2)}{t.text(511, 200, 13, 'CH ICON', 'is-grey')}
        {ICON_ROWS.flatMap((count, r) => range(count).map((c) => {
          const name = ICON_NAMES[at++]
          const on = x.icon === name
          return tile(t, 15 + c * 100, 208 + r * 48, name, name, on ? fill : undefined, on ? ink : '', `icon|${name}`)
        }))}
        {t.rect(10, 498, 1012, 560, BOX, 2)}{t.text(511, 507, 13, 'TEMPLATES', 'is-grey')}
        {range(10).map((i) => tile(t, 15 + i * 100, 515, template(s, x.icon, i), x.icon, undefined, '', `template|${i}`))}
      </>}
    </Frame>
  )
}
const tile = (t: Tools, x: number, y: number, label: string, icon: string, fill: string | undefined, ink: string, id: string) => (
  <g key={id} data-btn={id} role="button" className="pm7-btn">
    {t.rect(x, y, x + 93, y + 38, fill ?? 'url(#pm7-w-btn)', 1.6, '#101113', 0.9)}
    <Icon name={icon} x={t.x(x + 45, y + 36)} y={t.y(y + 36)} k={1.42} off={!fill} />
    {t.text(x + 8, y + 20, 13.4, label, ink, 'start')}
  </g>
)

export function PatchScreen({ s, bay }: { s: Pm7State; bay: 0 | 1 }) {
  const t = kit(166, s, bay)
  const tab = s.ui.popup.split('/')[1]
  const [verb, id, kbd] = s.ui.sub.split('|')
  if (verb === 'name') return <NameWindow t={t} id={id} kbd={kbd === 'kbd'} />
  return (
    <MenuScreen t={t}>
      {topTabs(t, TABS, s.ui.popup)}
      {tab === 'name' ? <Names t={t} /> : <Grid t={t} tab={tab as PatchTab} />}
    </MenuScreen>
  )
}
