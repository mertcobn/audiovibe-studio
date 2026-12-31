// CH JOB (OM p.238-245): the pull-down of the menu bar and its windows CH LINK, CH COPY, CH DEFAULT and CH MOVE; DCA and MUTE GROUP ASSIGN are pages of CH PARAMETER, in the places of
// the manual's pictures. What they do: model/links.ts.

import type { ReactNode } from 'react'
import { busOn, groupLetter, groupOf, jobPage, JOB_PAGES, jobReady, LINK_PARAMS, linkOn, linkParams, pageOpen, picksOf } from '../model/links'
import { MATRICES, MIXES, type Pm7State } from '../model/state'
import { kindOf, SELECTABLE } from '../model/strips'
import { range, ruled } from './menuParts'
import { StripGrid } from './Monitor'
import { Frame, kit, onOff, type Tools } from './windowParts'

const PLATE = '#343538'
const [GREEN, PINK, LINKED] = ['#58c257', '#d060a0', '#f08a24']
/** Each group its own colour, orange first as in the picture. */
const GROUP_COLORS = [LINKED, '#4fb3e8', '#58c257', '#e86a9a', '#c8d33a', '#a77be0', '#4fd0c0', '#e8513c', '#d8b060', '#6a8cff', '#b0b0b4', '#e0e060']
const groupColor = (g: number) => GROUP_COLORS[g % GROUP_COLORS.length]

/** Small faders in a row, some lit; `lit` gives the colour of one. */
export function Faders({ t, ids, x, y, h, step, lit }: { t: Tools; ids: string[]; x: number; y: number; h: number; step: number; lit: (id: string) => string }) {
  const paths = new Map<string, string>()
  ids.forEach((id, i) => {
    const a = x + i * step
    const c = lit(id) || '#4b4c50'
    const [px, top, mid, end] = [t.x(a, y), t.y(y), t.y(y + h * 0.56), t.y(y + h)]
    paths.set(c, `${paths.get(c) ?? ''}M${px} ${top}V${end}M${px - 1.9} ${mid - 1.3}h3.8M${px - 1.9} ${mid + 1.3}h3.8`)
  })
  return <g pointerEvents="none">{[...paths].map(([c, d]) => <path key={c} d={d} stroke={c} strokeWidth={0.9} fill="none" />)}</g>
}

/** The pull-down in the order of the pictures (online manual p.596 and 601), each name on two lines. */
const MENU: [string[], string][] = [[['DCA GROUP', 'ASSIGN'], 'page|ch/dca/dca'], [['MUTE GROUP', 'ASSIGN'], 'page|ch/dca/mute'], [['CH', 'LINK'], 'job|link'], [['CH', 'COPY'], 'job|copy'], [['CH', 'DEFAULT'], 'job|default'], [['CH', 'MOVE'], 'job|move']]
function Menu({ t }: { t: Tools }) {
  return <g>{t.rect(846, 1, 962, 267, '#141517', 1.4, '#7b7d82', 0.8)}{MENU.map(([label, press], i) => t.btn(849, 4 + i * 44, 959, 46 + i * 44, label, 'dark', press, 13.5))}</g>
}

// ---- CH LINK

function Link({ t }: { t: Tools }) {
  const { s } = t
  const { out, bySel, mtx } = s.ui.job
  const ids = out ? SELECTABLE.filter((id) => kindOf(id) !== 'ch') : SELECTABLE.filter((id) => kindOf(id) === 'ch')
  const group = groupOf(s, s.selected)
  const shown = group >= 0 && (kindOf(s.selected) !== 'ch') === out ? group : -1
  const usable = linkParams(out)
  // place of each parameter: column and row
  const cell = (i: number): [number, number] => (i < 5 ? [i + 1, 0] : i < 10 ? [i - 4, 1] : i < 16 ? [i - 10, 2] : i < 18 ? [i - 16, 3] : [i - 15, 3])
  const blocks = out ? [...range(5).map((i): [string, string[]] => [`MIX ${i * 12 + 1}-${i * 12 + 12}`, ids.slice(i * 12, i * 12 + 12)]), ...range(2).map((i): [string, string[]] => [`MATRIX ${i * 12 + 1}-${i * 12 + 12}`, ids.slice(MIXES + i * 12, MIXES + i * 12 + 12)]), ['STEREO', ['st a', 'st b']] as [string, string[]]]
    : range(10).map((i): [string, string[]] => [`CH ${i * 12 + 1}-${i * 12 + 12}`, ids.slice(i * 12, i * 12 + 12)])
  const buses = mtx ? range(MATRICES).map((i) => MIXES + i) : range(MIXES)
  const all = (from: number, n: number) => shown >= 0 && range(n).every((i) => busOn(s, shown, from + i))
  const tab = (x: number, l: string, on: boolean, id: string, full: boolean) => <g key={l}>{t.btn(x, 293, x + 97, 329, '', on ? 'white' : 'dark', id)}<g pointerEvents="none">{t.text(x + 48, 303, 13, l, on ? 'is-dark is-btn' : 'is-btn')}{t.rect(x + 12, 312, x + 85, 325, full ? '#3a9d63' : '#4b4d53', 1)}{t.text(x + 48, 319, 10.5, 'SELECT ALL', full ? 'is-btn' : 'is-grey is-btn')}</g></g>
  return (
    <Frame t={t} title="CH LINK" y1={602}>
      {t.btn(25, 67, 121, 99, 'INPUT', out ? 'dark' : 'white', 'job-out|0')}{t.btn(25, 110, 121, 142, 'OUTPUT', out ? 'white' : 'dark', 'job-out|1')}{t.btn(25, 240, 121, 271, 'SET BY SEL', onOff(bySel), 'job-sel|', 13.5)}
      <g data-btn="job|linkch" role="button" className="pm7-btn">
        {t.rect(135, 67, 591, 275, '#26272a', 2)}{t.rect(140, 73, 578, 270, '#17181a', 1)}{[136, 206].map((y) => t.line([[144, y], [574, y]], '#a9a9ac', 0.7))}
        {blocks.map(([l, list], i) => {
          const [x, y] = [145 + (i % 4) * 111, 82 + Math.floor(i / 4) * 70]
          return <g key={l}>{t.text(x + 47, y, 11.5, l)}<Faders t={t} ids={list} x={x + 3} y={y + 7} h={28} step={8} lit={(id) => { const g = groupOf(s, id); return g < 0 ? '' : groupColor(g) }} />{list.map((id, k) => { const g = groupOf(s, id); return g < 0 ? null : <g key={id}>{id === s.selected && <path d={t.path(x + k * 8 - 1, y + 6, x + 7 + k * 8, y + 36, 0)} fill="none" stroke="#fff" strokeWidth={0.6} />}{t.text(x + 3 + k * 8, y + 41, 9.5, groupLetter(g), 'is-grey is-plain')}</g> })}</g>
        })}
        {t.popupMark(584, 72)}
      </g>
      {t.rect(614, 55, 1015, 283, PLATE, 2)}{t.text(814, 70, 13.5, 'LINK PARAMETER', 'is-grey')}
      {t.rect(617, 84, 676, 135, '#0f1011', 1.4)}{shown >= 0 && <>{t.text(638, 111, 16, groupLetter(shown), 'is-grey')}{t.line([[655, 91], [655, 128]], groupColor(shown), 2)}{t.rect(650, 106, 660, 113, groupColor(shown))}</>}
      {LINK_PARAMS.map((p, i) => {
        const [c, r] = cell(i)
        const [x, y] = [619 + c * 66, 87 + r * 50]
        const on = shown >= 0 && usable.includes(p) && linkOn(s, shown, p)
        return <g key={p} opacity={usable.includes(p) ? 1 : 0.35}>{t.btn(x, y, x + 58, y + 40, /^(ANALOG|INPUT|DIGITAL|INSERT|MIX|MATRIX|DIRECT|TO|DCA|MUTE)/.test(p) ? [p.slice(0, p.lastIndexOf(' ')), p.slice(p.lastIndexOf(' ') + 1)] : p, onOff(on), usable.includes(p) && shown >= 0 ? `link-param|${p}` : undefined, 12.5)}</g>
      })}
      {t.rect(15, 289, 1016, 592, PLATE, 2)}{!out && tab(230, 'MIX', !mtx, 'link-buses|mix', all(0, MIXES))}{tab(333, 'MATRIX', mtx || out, 'link-buses|mtx', all(MIXES, MATRICES))}
      {ruled(t, 343, mtx || out ? 'MATRIX' : 'MIX', 20, 1010)}
      {(out ? range(MATRICES).map((i) => MIXES + i) : buses).map((n, i) => { const id = n < MIXES ? `mix ${n + 1}` : `mtx ${n - MIXES + 1}`; const on = shown >= 0 && busOn(s, shown, n); return t.name(20 + (i % 12) * 83, 353 + Math.floor(i / 12) * 40, id, { w: 78, h: 34, id: shown >= 0 ? `link-bus|${n}` : '', on, tint: on ? '#d05c22' : undefined }) })}
    </Frame>
  )
}
function LinkSelect({ t }: { t: Tools }) {
  const { s } = t
  const { out } = s.ui.job
  const picks = picksOf(s)
  const linked = picks.some((id) => groupOf(s, id) >= 0)
  const mark = (id: string, i: number, y0: number) => { const g = groupOf(s, id); return g < 0 ? null : <g key={id} pointerEvents="none">{t.rect(68 + (i % 12) * 84, y0 + 2 + Math.floor(i / 12) * 41, 83 + (i % 12) * 84, y0 + 16 + Math.floor(i / 12) * 41, groupColor(g), 1)}{t.text(75.5 + (i % 12) * 84, y0 + 9.5 + Math.floor(i / 12) * 41, 11.5, groupLetter(g), 'is-dark is-btn')}</g> }
  const kinds: [string, number][] = out ? [['mix', 110], ['st', 398], ['mtx', 480]] : [['ch', 110]]
  return (
    <Frame t={t} title="CH LINK" y1={602}>
      {t.btn(12, 50, 110, 84, 'INPUT', out ? 'dark' : 'white', 'job-out|0')}{t.btn(113, 50, 210, 84, 'OUTPUT', out ? 'white' : 'dark', 'job-out|1')}
      {t.btn(603, 50, 677, 84, 'LINK', picks.length > 1 ? 'dark' : 'off', 'job-link|', 13)}{t.btn(712, 50, 786, 84, 'UNLINK', linked ? 'dark' : 'off', 'job-unlink|', 13)}{t.btn(901, 50, 975, 84, ['UNSELECT', 'ALL'], picks.length ? 'dark' : 'off', 'job-clear|', 12.5)}
      <StripGrid t={t} page={out ? 'out' : 'in'} has={(id) => picks.includes(id)} press={(id) => `job-pick|${id}`} />
      {kinds.map(([k, y]) => <g key={k}>{SELECTABLE.filter((id) => kindOf(id) === k).map((id, i) => mark(id, i, y))}</g>)}
    </Frame>
  )
}

// ---- CH COPY, MOVE, DEFAULT

const BLOCKS: [number, number, number, number][] = [[16, 239, 2, 338], [249, 473, 2, 338], [484, 706, 2, 338], [718, 833, 1, 338], [845, 897, 1, 206]]
function Job({ t, page }: { t: Tools; page: string }) {
  const { s } = t
  const { step, from, bySel } = s.ui.job
  const picks = picksOf(s)
  const to = step === 'to'
  const [green, pink] = page === 'copy' ? [from ? [from] : [], picks] : page === 'move' ? [picks, from ? [from] : []] : [picks, []]
  const lit = (id: string) => (green.includes(id) ? GREEN : pink.includes(id) ? PINK : '')
  const ready = jobReady(s)
  const box = (x0: number, x1: number, lines: string[], edge: string, button?: ReactNode) => <g key={x0}>{t.rect(x0, 57, x1, 101, PLATE, 2)}{edge && <path d={t.path(x0, 57, x1, 101, 2)} fill="none" stroke={edge} strokeWidth={1.4} />}{lines.map((l, i) => t.text(x0 + 7, 71 + i * 15, 13, l, 'is-grey', 'start'))}{button}</g>
  const arrow = (x: number) => <path key={x} d="M-5 -1H0.6V-4L5.4 0L0.6 4V1H-5Z" transform={`translate(${t.x(x, 79)} ${t.y(79)})`} fill="#a9a9ac" />
  const now = pageOpen(s, s.ui.job.page) ? s.ui.job.page : JOB_PAGES.findIndex((_, i) => pageOpen(s, i))
  const [title, verb] = { copy: ['CH JOB COPY', 'COPY'], move: ['CH MOVE', 'MOVE'], default: ['CH DEFAULT', ''] }[page]!
  return (
    <Frame t={t} title={title} y1={602}>
      {page === 'default' ? <>{box(17, 317, ['1. SELECT CHANNEL(S)', '    TO SET DEFAULT:'], GREEN)}{arrow(343)}{box(367, 666, ['2. EXECUTE'], '', t.btn(559, 60, 660, 97, 'DEFAULT', ready ? 'dark' : 'off', 'job-go|', 13.5))}</>
        : <>{box(17, 317, ['1. SELECT CHANNEL(S)', `    TO ${verb} FROM:`], to ? '' : GREEN, t.btn(209, 60, 311, 97, 'FROM', to ? 'dark' : 'white', 'job-step|from', 13.5))}{arrow(343)}
          {box(367, 666, ['2. SELECT A POSITION', `    TO ${page === 'copy' ? 'PASTE TO' : 'MOVE INTO'}:`], to ? PINK : '', t.btn(559, 60, 660, 97, 'TO', to ? 'white' : green.length ? 'dark' : 'off', green.length ? 'job-step|to' : undefined, 13.5))}{arrow(693)}
          {box(717, 1013, ['3. EXECUTE'], '', t.btn(909, 60, 1011, 97, page === 'copy' ? 'PASTE' : 'MOVE', ready ? 'dark' : 'off', 'job-go|', 13.5))}</>}
      {JOB_PAGES.map(([l, ids], n) => {
        const [x0, x1, cols, y1] = BLOCKS[n]
        if (page === 'move' && n > 1) return null
        const open = pageOpen(s, n)
        const w = (x1 - x0) / cols
        return (
          <g key={l} data-btn={open ? `job-page|${n}` : undefined} role={open ? 'button' : undefined} className={open ? 'pm7-btn' : undefined} opacity={open ? 1 : 0.35}>
            {t.rect(x0, 117, x1, y1, n === now ? '#e8e8ea' : '#3a3b3f', 1.4)}{t.text((x0 + x1) / 2, 125, 13, l, n === now ? 'is-dark is-btn' : 'is-grey')}{t.rect(x0 + 4, 133, x1 - 4, y1 - 4, '#17181a')}
            {l !== 'ST' && [204, 270].map((y) => t.line([[x0 + 10, y], [x1 - 10, y]], '#a9a9ac', 0.6))}
            {range(Math.ceil(ids.length / 12)).map((i) => {
              const [x, y] = [x0 + (i % cols) * w + (cols > 1 ? 7 : 6), 146 + Math.floor(i / cols) * 66]
              const list = ids.slice(i * 12, i * 12 + 12)
              const first = (n === 1 ? 72 : 0) + i * 12 + 1
              return <g key={i}>{l !== 'ST' && t.text(x + w / 2 - 6, y, 12.5, `${first}-${first + list.length - 1}`)}<Faders t={t} ids={list} x={x + (l === 'ST' ? 13 : 4)} y={l === 'ST' ? 150 : y + 7} h={35} step={l === 'ST' ? 14 : (w - 20) / 12} lit={lit} /></g>
            })}
          </g>
        )
      })}
      {t.btn(903, 292, 1013, 338, 'SET BY SEL', onOff(bySel), 'job-sel|', 13.5)}
      {JOB_PAGES[now][1].map((id, i) => t.name(19 + (i % 12) * 83.1, 361 + Math.floor(i / 12) * 40, id, { w: 78, h: 31, id: `job-pick|${id}`, on: green.includes(id) || pink.includes(id) }))}
    </Frame>
  )
}

export function JobScreen({ s, bay }: { s: Pm7State; bay: 0 | 1 }) {
  const t = kit(166, s, bay)
  const page = jobPage(s)
  return page === 'menu' ? <Menu t={t} /> : page === 'link' ? <Link t={t} /> : page === 'linkch' ? <LinkSelect t={t} /> : /^(copy|move|default)$/.test(page) ? <Job t={t} page={page} /> : null
}
