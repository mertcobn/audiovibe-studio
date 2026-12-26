// RACK&REC (OM p.246-265): the plates of the plug-ins, GEQs and the Automixer, PLUG-IN ALLOCATION, and the windows that mount and place them.
// In the pixels of the manual's pictures. What is pressed: model/rackMenu.ts.

import type { ReactNode } from 'react'
import type { Pm7Meters } from '../meters'
import { playsText } from '../model/ports'
import { blockBypassed, blockId, geqAt, maxSize, mounted, nextGeq, portOf, rackList, sizeOf, sourceOf, sourceText, unitAt, unitName, usedGeq, usedUnits, type Block } from '../model/rack'
import { GEQ_HALVES, geqSize, RACK_COLS, RACK_LETTERS, type PlugUnit } from '../model/rackState'
import { GEQ_PAGES, insertOf, isGeqPick, MOUNT_TABS, pagesOf, pickSize, placeFits, ROWS } from '../model/rackMenu'
import { PLUGINS, plugType, typeLine } from '../model/plugins'
import type { Pm7State } from '../model/state'
import { PlugIcon } from './PlugIcons'
import { range } from './menuParts'
import { Seg, kit, type Tools } from './windowParts'
import { Recorder } from './Recorder'
import { UnitWindow } from './PlugWindow'
import { BG, BAR, GRID, insertTitles, PURPLE, SILVER, rackBtn, rackTabs, usage } from './rackParts'

const TABS: [string, string[]][] = [['send', ['PLUG-IN', '[SEND]']], ['insert', ['PLUG-IN', '[INSERT]']], ['alloc', ['PLUG-IN', 'ALLOCATION']], ['geq', ['GEQ', 'RACK']], ['rec', ['USB', 'RECORDER']]]
export const PLATE_STEPS = [0, -3, -6, -12, -18, -24, -30, -40, -50, -60]

/** The number of the peaks of a side: units of one set of parameters have both sides in one meter. */
export function ioOf(s: Pm7State, b: Block, out: boolean): (m: Pm7Meters) => number {
  const dual = b.kind === 'plug' && s.rack.units[b.at]?.version === 'DUAL'
  const id = b.kind === 'plug' ? `p${b.at}.${dual ? b.side : 0}` : `${b.kind === 'geq' ? 'g' : b.kind === 'board' ? 'o' : 'a'}${b.at}`
  const i = (out ? 2 : 0) + (b.kind === 'board' || (b.kind === 'plug' && !dual) ? b.side : 0)
  return (m) => m.rack[id]?.io[i] ?? -120
}

const arrow = (t: Tools, x: number, y: number) => t.line([[x, y - 5], [x + 6, y], [x, y + 5]], 'none', 0, '#8e8e90')
/** What a side hears or where it goes. */
export function endField(t: Tools, b: Block | null, out: boolean, x0: number, y0: number, w = 68, h = 34) {
  // the output of an INSERT is the INSERT
  const src = b ? sourceOf(t.s.rack, b) : ''
  const text = !b ? '----' : out && !src.startsWith('ins') ? playsText(t.s, portOf(b)) : sourceText(src)
  return t.field(x0, y0, x0 + w, y0 + h, text.split('\n').map((l) => l.trim()), { id: b ? `port-${out ? 'dst' : 'src'}|${blockId(b)}` : undefined, size: text.includes('\n') ? 11 : 13 })
}

/** The two halves of a place of the rack: their letters, titles and what they are. */
interface Half { b: Block | null; tag: string; title: string; icon?: string; type?: string; bypass?: boolean; safe?: boolean }
function plugHalves(at: number, u: PlugUnit): Half[] {
  const dual = u.version === 'DUAL'
  return [0, 1].map((side) => ({ b: { kind: 'plug', at, side }, tag: (dual ? 'AB' : 'LR')[side], title: dual || !side ? u.title[dual ? side : 0] : '', bypass: u.bypass[dual ? side : 0], safe: u.safe[side] }))
}

/** A plate, 306 by 76 pixels, with the fields on both its sides. `ends`: the fields are drawn. */
export function Plate({ t, x, y, halves, split, icon, type, inputs = 2, open }: { t: Tools; x: number; y: number; halves: Half[]; split: boolean; icon?: string; type?: string[]; inputs?: number; open: (k: number) => string | undefined }) {
  const cut = (k: number): [number, number] => (split ? (k ? [y + 39, y + 76] : [y, y + 37]) : [y, y + 76])
  return (
    <g>
      {(split ? [0, 1] : [0]).map((k) => (
        <g key={k} data-btn={open(k)} role="button" className="pm7-btn">
          {t.rect(x, cut(k)[0], x + 306, cut(k)[1], SILVER, 2, '#171719', 1)}{t.rect(x + 15, cut(k)[0] + (k ? 0 : 3), x + 293, cut(k)[1] - (split && !k ? 0 : 3), '#161618', 2)}{t.popupMark(x + 299, cut(k)[0] + 4)}
        </g>
      ))}
      <g pointerEvents="none">
        {split && t.rect(x + 15, y + 30, x + 293, y + 46, '#161618')}
        {icon && <PlugIcon t={t} type={icon} x={x + 67} y={y + 20} />}
        {(type ?? []).map((l, i) => t.text(x + 129, y + 32 + i * 13, 10, l, '', 'start'))}
        {t.line([[x + 236, y + 4], [x + 236, y + 72]], '#656567', 0.8)}{t.text(x + 249, y + 11, 10, 'IN', 'is-grey')}{t.text(x + 276, y + 11, 10, 'OUT', 'is-grey')}
      </g>
      {halves.map((h, k) => h.b && (
        <g key={k}>
          <g pointerEvents="none">{[7, 298].map((a) => t.text(x + a, y + 18 + k * 39, 11, h.tag, 'is-dark'))}</g>
          {rackBtn(t, x + 21, y + 4 + k * 37, x + 61, y + 34 + k * 37, ['PARAM', 'SAFE'], h.safe ? 'green' : 'off', `rk-safe|${h.b.kind}|${h.b.at}|${h.b.side}`, 12)}
          {h.title && t.text(x + 67, k ? y + 63 : y + 11, 13.5, h.title.slice(0, 16), 'is-plain', 'start')}
          {h.title && h.bypass !== undefined && rackBtn(t, x + 187, k ? y + 58 : y + 6, x + 229, k ? y + 70 : y + 18, 'BYPASS', h.bypass ? 'orange' : 'ghost', `rk-byp|${h.b.kind}|${h.b.at}|${h.b.side}`, 9)}
          {[false, true].map((out) => (out || k < inputs) && <g key={String(out)} pointerEvents="none"><Seg t={t} x={x + (out ? 271 : 244) + k * 12} y={y + 20} h={41} w={6} steps={PLATE_STEPS} read={ioOf(t.s, h.b!, out)} />{(inputs > 1 || out) && t.text(x + (out ? 271 : 244) + k * 12, y + 66, h.tag.length > 1 ? 9 : 10, h.tag, 'is-grey is-plain')}</g>)}
        </g>
      ))}
    </g>
  )
}
const ends = (t: Tools, x: number, y: number, halves: Half[]) => halves.map((h, k) => h.b && <g key={k}>{endField(t, h.b, false, x, y + 2 + k * 39)}{arrow(t, x + 72, y + 18 + k * 39)}{arrow(t, x + 392, y + 18 + k * 39)}{endField(t, h.b, true, x + 401, y + 2 + k * 39)}</g>)

/** The plug-in at `at` with its fields: its first field starts at x. */
function PlugRow({ t, at, u, x, y }: { t: Tools; at: number; u: PlugUnit; x: number; y: number }) {
  const type = plugType(u.type)!
  const halves = plugHalves(at, u)
  return <>{ends(t, x, y, halves)}<Plate t={t} x={x + 81} y={y} halves={halves} split={u.version === 'DUAL'} icon={u.type} type={[typeLine(type, u.version), `${type.ins}in 2out`]} inputs={type.ins} open={(k) => `rk-open|plug|${at}|${k}`} /></>
}
const blank = (t: Tools, x0: number, y0: number, x1: number, y1: number, id?: string) => <g key={`b${x0},${y0}`} data-btn={id} role={id && 'button'} className={id && 'pm7-btn'}>{t.rect(x0, y0, x1, y1, SILVER, 2, '#171719', 1)}</g>

/** GEQ `n` of the 48: a GEQ across it, two halves, two channels of the Automixer, or nothing. */
function GeqRow({ t, n, x, y }: { t: Tools; n: number; x: number; y: number }) {
  const r = t.s.rack
  if (n * 2 < r.auto.size) {
    const halves = [0, 1].map((k): Half => ({ b: { kind: 'auto', at: n * 2 + k, side: 0 }, tag: String(n * 2 + k + 1), title: '', safe: r.auto.ch[n * 2 + k].safe }))
    return <>{ends(t, x, y, halves)}<Plate t={t} x={x + 81} y={y} halves={halves} split={false} icon="Automixer" type={[`${r.auto.size}ch Automixer`]} open={() => `rk-open|auto|${n * 2}`} /></>
  }
  const got = [0, 1].map((k) => geqAt(r, n * 2 + k))
  const wide = got[0] && geqSize(got[0][1].type) === 2 ? got[0] : null
  if (wide) {
    const halves: Half[] = [{ b: { kind: 'geq', at: wide[0], side: 0 }, tag: '', title: wide[1].type, bypass: !wide[1].on, safe: wide[1].safe }]
    return <>{ends(t, x, y, halves)}<Plate t={t} x={x + 81} y={y} halves={halves} split={false} icon={wide[1].type} type={['1in 1out']} inputs={1} open={() => `rk-open|geq|${wide[0]}`} /></>
  }
  if (!got[0] && !got[1]) return <>{[0, 1].flatMap((k) => [endField(t, null, false, x, y + 2 + k * 39), endField(t, null, true, x + 401, y + 2 + k * 39)]).map((f, i) => <g key={i} opacity={0.5}>{f}</g>)}{blank(t, x + 81, y, x + 387, y + 76, `rk-mount|geq ${n * 2}`)}</>
  return (
    <>
      {[0, 1].map((k) => {
        const g = got[k]
        const top = y + k * 39
        if (!g) return <g key={k}>{blank(t, x + 81, top, x + 387, top + 37, `rk-mount|geq ${n * 2 + k}`)}</g>
        const b: Block = { kind: 'geq', at: g[0], side: 0 }
        const id = `rk-open|geq|${g[0]}`
        return (
          <g key={k}>
            {endField(t, b, false, x, y + 2 + k * 39)}{arrow(t, x + 72, y + 18 + k * 39)}{arrow(t, x + 392, y + 18 + k * 39)}{endField(t, b, true, x + 401, y + 2 + k * 39)}
            <g data-btn={id} role="button" className="pm7-btn">{t.rect(x + 81, top, x + 387, top + 37, SILVER, 2, '#171719', 1)}{t.rect(x + 96, top + 3, x + 374, top + 34, '#161618', 2, '#5d5d5f', 0.6)}{t.popupMark(x + 380, top + 4)}</g>
            <g pointerEvents="none">{[88, 379].map((a) => t.text(x + a, top + 18, 11, 'AB'[k], 'is-dark'))}<PlugIcon t={t} type={g[1].type} x={x + 148} y={top + 5} w={46} h={27} />{t.text(x + 200, top + 11, 12, g[1].type, 'is-plain', 'start')}{t.text(x + 200, top + 26, 10, '1in 1out', '', 'start')}{t.line([[x + 317, top + 5], [x + 317, top + 33]], '#656567', 0.8)}
              {[false, true].map((out) => <g key={String(out)}>{t.text(x + (out ? 357 : 330), top + 9, 9, out ? 'OUT' : 'IN', 'is-grey')}<Seg t={t} x={x + (out ? 357 : 330)} y={top + 15} h={17} w={6} steps={[0, -12, -24, -40, -60]} read={ioOf(t.s, b, out)} /></g>)}</g>
            {rackBtn(t, x + 102, top + 4, x + 142, top + 33, ['PARAM', 'SAFE'], g[1].safe ? 'green' : 'off', `rk-safe|geq|${g[0]}|0`, 12)}
            {rackBtn(t, x + 268, top + 5, x + 310, top + 17, 'BYPASS', g[1].on ? 'ghost' : 'orange', `rk-byp|geq|${g[0]}|0`, 9)}
          </g>
        )
      })}
    </>
  )
}

const rowTop = (i: number) => 53 + i * 82
const purpleKnob = (t: Tools, x: number, y: number, name: string) => <g key={name}>{t.knob(x, y, '', name, { r: 19, value: 0 })}</g>
/** The bar under the plates: one cell a part, the shown ones framed. */
function PageBar({ t, cells, from, to, press }: { t: Tools; cells: string[]; from: number; to: number; press: (i: number) => string }) {
  const [x0, x1] = [104, 931]
  const w = (x1 - x0) / Math.max(1, cells.length)
  return <g>{t.rect(x0 - 3, 554, x1 + 3, 591, '#1f1f21', 1)}{cells.map((c, i) => <g key={c} data-btn={press(i)} role="button" className="pm7-btn">{t.rect(x0 + i * w, 558, x0 + (i + 1) * w - 1.4, 587, i >= from && i <= to ? '#4d4d4f' : '#2f2f31')}{t.text(x0 + (i + 0.5) * w, 573, 13, c, 'is-grey')}</g>)}{cells.length > 0 && t.rect(x0 + from * w, 557, x0 + (to + 1) * w, 588, 'none', 0, '#eef1f6', 1)}</g>
}

function PlugPage({ t, insert }: { t: Tools; insert: boolean }) {
  const { rack, ui } = t.s
  const list = rackList(rack, insert)
  const first = Math.min(insert ? ui.rk.insTop : ui.rk.top, pagesOf(t.s, insert) - 1)
  const shown = list.slice(first * ROWS, first * ROWS + ROWS * 2)
  const letters = [...new Set(list.map(([at]) => at >> 4))]
  const on = shown.map(([at]) => letters.indexOf(at >> 4))
  return (
    <g>
      {shown.length <= ROWS && t.rect(629, 48, 938, 545, '#101012')}{t.line([[511, 57], [511, 543]], '#b1b1b3', 1.4)}
      {range(ROWS).map((i) => <g key={i}>{t.line([[3, rowTop(i) + 79.5], [1024, rowTop(i) + 79.5]], '#3f3f41', 0.8)}</g>)}
      {shown.map(([at, u], i) => { const x = i < ROWS ? 0 : 512; const y = rowTop(i % ROWS); return <g key={at}>{t.text(x + 18, y + 39, 13, unitName(at), 'is-grey')}<PlugRow t={t} at={at} u={u} x={x + 38} y={y} /></g> })}
      {rackBtn(t, 11, 550, 86, 594, 'MOUNT', 'dark', 'rk-mount|rack', 13.5)}{t.popupMark(79, 555)}
      <PageBar t={t} cells={letters.map((n) => RACK_LETTERS[n])} from={Math.min(...on)} to={Math.max(...on)} press={(i) => `rk-top|${insert ? 'insTop' : 'top'}|${Math.floor(list.findIndex(([at]) => at >> 4 === letters[i]) / ROWS)}`} />
      {purpleKnob(t, 979, 573, insert ? 'rk-insTop' : 'rk-top')}
    </g>
  )
}
function GeqPage({ t }: { t: Tools }) {
  const top = t.s.ui.rk.geqTop
  return (
    <g>
      {t.line([[511, 57], [511, 543]], '#b1b1b3', 1.4)}
      {range(ROWS * 2).map((i) => { const n = top * ROWS + i; const x = i < ROWS ? 0 : 512; const y = rowTop(i % ROWS); return <g key={i}>{i < ROWS && t.line([[3, y + 79.5], [1024, y + 79.5]], '#3f3f41', 0.8)}{t.lines(x + 20, y + 39, 13, ['GEQ', String(n + 1)], 'is-grey')}<GeqRow t={t} n={n} x={x + 38} y={y} /></g> })}
      <PageBar t={t} cells={range(GEQ_PAGES).map((i) => `GEQ ${i * 6 + 1} - ${i * 6 + 6}`)} from={top} to={top + 1} press={(i) => `rk-top|geqTop|${Math.min(GEQ_PAGES - 2, i)}`} />
      {purpleKnob(t, 979, 573, 'rk-geqTop')}
    </g>
  )
}

/** The 384 units of racks a-x, each plug-in from its icon along a thin line to its last one. `y`: the row of numbers. */
function UnitGrid({ t, y, mark }: { t: Tools; y: number; mark: [number, number] }) {
  const { rack } = t.s
  const place = (at: number): [number, number] => { const row = at >> 4; return [(row < 12 ? 28 : 536) + (at % 16) * 30, y + 17 + (row % 12) * 26] }
  const cells = range(RACK_LETTERS.length * RACK_COLS).map(place)
  const at = rack.range
  return (
    <g>
      {[28, 536].map((x) => range(16).map((i) => <g key={`${x}${i}`}>{t.rect(x + i * 30, y, x + 28.6 + i * 30, y + 15, GRID.head)}{t.text(x + 14 + i * 30, y + 8, 12, String(i + 1), 'is-grey')}</g>))}
      {range(24).map((r) => { const [, b] = place(r * 16); const x = r < 12 ? 11 : 519; const ins = r >= at; return <g key={r}>{t.rect(x, b, x + 15, b + 24.4, ins ? '#a9a9ab' : GRID.head)}{t.text(x + 7.5, b + 12, 12, RACK_LETTERS[r], ins ? 'is-dark' : 'is-grey')}</g> })}
      <path d={cells.map(([a, b]) => t.path(a, b, a + 28.6, b + 24.4)).join('')} fill={GRID.cell} />
      <path d={cells.map(([a, b]) => t.path(a + 3, b + 19, a + 13.4, b + 21.6) + t.path(a + 15.4, b + 19, a + 25.8, b + 21.6)).join('')} fill="#19191b" />
      {mounted(rack).map(([k, u]) => {
        const [a, b] = place(k)
        const end = a + (sizeOf(u) - 1) * 30 + 14
        return <g key={k}>{t.rect(a, b, end + 14.6, b + 17, '#19191b')}{t.line([[a + 30, b + 10], [end, b + 10]], '#48484a', 1)}{sizeOf(u) > 1 && t.rect(end - 2, b + 7.6, end + 2, b + 12.4, '#48484a', 1.4)}<PlugIcon t={t} type={u.type} x={a + 1} y={b + 1} w={27} h={16} />{u.safe.map((v, i) => v && <g key={i}>{t.rect(a + 3 + i * 12.4, b + 19, a + 13.4 + i * 12.4, b + 21.6, '#4cac79')}</g>)}</g>
      })}
      {cells.map(([a, b], i) => <path key={i} d={t.path(a, b, a + 28.6, b + 24.4)} fill="#000" fillOpacity={0} data-btn={`${t.s.ui.sub === 'assign' ? 'rk-place' : 'rk-at'}|${i}`} role="button" className="pm7-btn" />)}
      <g pointerEvents="none">{(() => { const [a, b] = place(mark[0]); return t.rect(a - 1, b - 1, Math.min(a + mark[1] * 30, a - (mark[0] % 16) * 30 + 480), b + 25, 'none', 0, PURPLE, 1.7) })()}</g>
    </g>
  )
}
function AllocPage({ t }: { t: Tools }) {
  const { rack, ui } = t.s
  const [at, u] = unitAt(rack, ui.rk.at) ?? [ui.rk.at]
  return (
    <g>
      {rackBtn(t, 18, 81, 132, 147, ['SAFE', 'PLUG-IN / GEQ', 'ALLOCATION'], rack.safeAlloc ? 'green' : 'off', 'rk-safe-alloc|', 13)}
      {t.rect(159, 64, 677, 160, '#313133', 2)}{t.text(178, 113, 13, unitName(at), 'is-grey')}
      {u ? <PlugRow t={t} at={at} u={u} x={197} y={72} /> : <>{[false, true].flatMap((out) => [0, 1].map((k) => <g key={`${out}${k}`} opacity={0.5}>{endField(t, null, out, out ? 598 : 197, 74 + k * 39)}</g>))}{blank(t, 278, 72, 584, 148, `rk-mount|unit ${at}`)}</>}
      {rackBtn(t, 691, 68, 782, 110, '', u ? 'dark' : 'off', u && 'rk-unit|copy', 12)}{copyMark(t, 736, 82)}{t.text(736, 99, 11.5, 'COPY', u ? '' : 'is-dim')}
      {rackBtn(t, 791, 68, 882, 110, '', ui.rk.clip ? 'dark' : 'off', ui.rk.clip ? 'rk-unit|paste' : undefined, 12)}{pasteMark(t, 836, 82, !ui.rk.clip)}{t.text(836, 99, 11.5, 'PASTE', ui.rk.clip ? '' : 'is-dim')}
      {rackBtn(t, 691, 118, 782, 160, 'UNMOUNT', u ? 'dark' : 'off', u && 'rk-unit|unmount', 12.5)}
      {rackBtn(t, 896, 85, 1017, 151, ['CLEAR UNUSED', 'PATCH / SAFE'], 'dark', 'rk-clear-unused|', 13.5)}
      <UnitGrid t={t} y={180} mark={[at, u ? sizeOf(u) : 1]} />
      {t.text(6, 523, 12, 'RANGE for INSERT', 'is-grey is-plain', 'start')}{t.knob(65, 553, '', 'rk-range', { r: 19, value: 0 })}{t.text(65, 582, 12.5, `${RACK_LETTERS[rack.range]} - x`)}
      {purpleKnob(t, 973, 553, 'rk-at')}
    </g>
  )
}
export const copyMark = (t: Tools, x: number, y: number, dim = false) => <g pointerEvents="none" key={`c${x}`}>{[[-3, 3], [0, 0], [3, -3]].map(([a, b]) => t.rect(x - 5 + a, y - 6 + b, x + 5 + a, y + 6 + b, '#343436', 0, dim ? '#656567' : '#eef1f6', 0.8))}</g>
export const pasteMark = (t: Tools, x: number, y: number, dim = false) => <g pointerEvents="none" key={`p${x}`}>{t.rect(x - 6, y - 6, x + 6, y + 8, 'none', 1, dim ? '#656567' : '#eef1f6', 0.9)}{t.rect(x - 3, y - 8, x + 3, y - 4, dim ? '#656567' : '#eef1f6', 0.6)}</g>

// ---- mounting

const PEQ_ROWS: [string, string][][] = [[['31BandGEQ', '31BandGEQ'], ['Flex15GEQ', 'Flex15GEQ'], ['8BandPEQ', '8BandPEQ']], [['32ch Automixer', '32Ch Automixer'], ['64ch Automixer', '64Ch Automixer']]]
/** Rows of a tab: the panels, then the SPX effects, six at most in one. A type with two versions has a button for each. */
export function mountRows(tab: string): [string, string][][] {
  const list = PLUGINS.filter((p) => p.tab === tab).flatMap((p): [string, string][] => (p.versions ? [[p.name, 'DUAL'], [p.name, 'STEREO']] : [[p.name, '']]))
  const spx = (n: string) => plugType(n)!.dsp === 'fx' && !/^(REV-X|OpenDeck|Equalizer601|Comp276)$/.test(n)
  const cut = (l: [string, string][]) => range(Math.ceil(l.length / 6)).map((i) => l.slice(i * 6, i * 6 + 6))
  return [...cut(list.filter(([n]) => !spx(n))), ...cut(list.filter(([n]) => spx(n)))]
}
/** RACK MOUNT, or the page of an INSERT that chooses what goes in (OM p.247, p.263). */
function MountWindow({ t }: { t: Tools }) {
  const { rack, ui } = t.s
  const { to, tab, pick, ver } = ui.rk
  const ins = to.startsWith('ins ')
  const geq = tab === 'GEQ / PEQ'
  const tabs = ins ? MOUNT_TABS : to.startsWith('geq') ? ['GEQ / PEQ'] : MOUNT_TABS.slice(0, 5)
  const size = 155
  const button = (x: number, y: number, name: string, label: string, sub: string, ver_: string, off: boolean, on: boolean) => (
    <g key={name + ver_} opacity={off ? 0.35 : 1} data-btn={off ? undefined : `rk-pick|${name}|${ver_}`} role="button" className="pm7-btn">
      {t.rect(x, y, x + size, y + 45, '#171719', 2)}{t.rect(x + 2, y + 2, x + size - 2, y + 43, on ? '#e6d9bc' : '#353537', 1)}{t.rect(x + 2, y + 2, x + size - 2, y + 22, on ? '#f1e9d5' : '#414143', 1)}
      <PlugIcon t={t} type={/Automixer/.test(name) ? 'Automixer' : name} x={x + 3} y={y + 5} />{t.text(x + 63, y + 16, label.length > 17 ? 9 : label.length > 14 ? 10 : 11.4, label, on ? 'is-dark' : 'is-grey', 'start')}{t.text(x + size - 5, y + 35, 11, sub, on ? 'is-dark' : 'is-grey', 'end')}
    </g>
  )
  return (
    <g data-sub={ins ? 'INSERT MOUNT' : 'RACK MOUNT'}>
      {t.rect(0, 0, 1027, 602, BG)}{ins ? <InsertHead t={t} fresh /> : <>{t.rect(0, 2, 1027, 43, BAR)}{t.text(10, 22, 13.5, 'RACK MOUNT', 'is-btn', 'start')}{t.btn(959, 5, 1020, 41, '×', 'dark', 'close', 24)}</>}
      {t.line([[2, 84], [1025, 84]], '#434345', 1)}
      {tabs.map((l, i) => t.btn(13 + i * 111, 48, 110 + i * 111, 83, l, l === tab ? 'tab' : 'dark', `rk-tab|${l}`, 13))}
      {t.btn(18, 104, 171, 147, 'BLANK', pick ? 'dark' : 'light', 'rk-pick||', 13)}
      {tab !== 'OUTBOARD' && usage(t, 825, 97, geq ? 'GEQ/PEQ DSP USAGE' : 'PLUG-IN DSP USAGE', geq ? `${usedGeq(rack)} / 48 Used` : `${usedUnits(rack)} / 384 Used`, geq ? 48 - usedGeq(rack) : maxSize(rack))}
      {tab === 'OUTBOARD' ? button(435, 315, 'OUTBOARD', 'OUTBOARD', '', '', false, pick === 'OUTBOARD') : geq
        ? PEQ_ROWS.map((row, r) => row.map(([name, label], i) => button(267 + i * 168, 312 + r * 58, name, label, '', '', /Auto/.test(name) ? ins : nextGeq(rack, 0, geqSize(name)) < 0, pick === name)))
        : mountRows(tab).map((row, r) => row.map(([name, v], i) => { const p = plugType(name)!; return button(18 + i * 168, 199 + r * 58, name, typeLine(p, v), String(p.size), v, !!p.off || p.size > maxSize(rack), pick === name && ver === v) }))}
      {t.btn(366, 552, 480, 590, 'CANCEL', 'dark', 'rk-cancel|', 13)}{t.btn(550, 552, 664, 590, 'OK', 'dark', 'rk-mount-ok|', 13)}
      {ins && t.rect(1, 1, 1026, 601, 'none', 0, '#4561b4', 2)}
    </g>
  )
}

/** PLUG-IN ASSIGNMENT and GEQ ASSIGNMENT (OM p.248, p.264): where it goes. */
function AssignWindow({ t }: { t: Tools }) {
  const { rack, ui } = t.s
  const { pick, place, ver } = ui.rk
  const geq = isGeqPick(pick)
  const size = pickSize(t.s)
  const ok = placeFits(t.s)
  const there = geq ? undefined : unitAt(rack, place)
  const dim = (x: number, y: number) => <g key={`${x}${y}`} opacity={0.45}>{t.field(x, y, x + 68, y + 34, '----', { size: 13 })}{t.popupMark(x + 59, y + 6)}</g>
  const half = (h: number): [number, number] => [30 + (h % 24) * 40, 162 + Math.floor(h / 24) * 82]
  return (
    <g data-sub={geq ? 'GEQ ASSIGNMENT' : 'PLUG-IN ASSIGNMENT'}>
      {t.rect(0, 0, 1027, 602, BG)}{t.rect(0, 0, 1027, 42, '#42ac7d')}{t.text(15, 22, 13.5, geq ? 'GEQ ASSIGNMENT' : 'PLUG-IN ASSIGNMENT', 'is-btn', 'start')}{t.btn(959, 4, 1020, 39, '×', 'teal', 'rk-cancel|', 24)}
      {t.rect(28, 44, 547, 140, '#2e2e30', 2)}
      {geq ? t.lines(48, 92, 13, ['GEQ', String((place >> 1) + 1)], 'is-grey') : t.text(48, 100, 13, unitName(place))}
      {geq ? <>{[56, 95].flatMap((y) => [dim(66, y), dim(466, y)])}{t.rect(147, 52, 454, 132, SILVER, 1, '#171719', 1.4)}</> : <>
        {[62, 101].flatMap((y) => [dim(114, y - 2), dim(466, y - 2), <g key={y} opacity={0.5}>{rackBtn(t, 65, y, 109, y + 33, 'SAFE', 'off', undefined, 12.5)}</g>])}{t.rect(194, 58, 453, 139, SILVER, 1, '#171719', 1.4)}
        {there && <><PlugIcon t={t} type={there[1].type} x={294} y={74} />{t.text(323, 120, 12, there[1].type, 'is-dark')}</>}
      </>}
      {t.rect(756, 63, 990, 121, '#19191b', 2)}<PlugIcon t={t} type={pick} x={768} y={75} />{geq ? t.text(835, 85, 13, pick, 'is-plain', 'start') : <>{t.text(835, 85, 13, typeLine(plugType(pick)!, ver), 'is-plain', 'start')}{t.text(835, 103, 12.5, `( Size: ${size} )`, 'is-grey is-plain', 'start')}</>}
      {geq ? (
        <g>
          {range(GEQ_HALVES).map((h) => {
            const [x, y] = half(h)
            const g = geqAt(rack, h)
            const auto = h < rack.auto.size
            return (
              <g key={h}>
                {h % 2 === 0 && <>{t.rect(x, y, x + 78.6, y + 21, GRID.cell)}{t.text(x + 39, y + 11, 12.5, String((h >> 1) + 1), 'is-grey')}</>}
                {t.rect(x, y + 23, x + 38.6, y + 42, GRID.head)}{t.text(x + 19, y + 33, 12.5, 'AB'[h & 1], 'is-grey')}{t.rect(x, y + 44, x + 38.6, y + 67, GRID.cell)}{t.rect(x, y + 68.4, x + 38.6, y + 72, GRID.cell)}
                {auto ? <PlugIcon t={t} type="Automixer" x={x + 1} y={y + 45} w={36} h={21} /> : g && g[0] === h && <PlugIcon t={t} type={g[1].type} x={x + 1} y={y + 45} w={36} h={21} />}
                <path d={t.path(x, y + 23, x + 38.6, y + 72)} fill="#000" fillOpacity={0} data-btn={`rk-place|${h}`} role="button" className="pm7-btn" />
              </g>
            )
          })}
          <g pointerEvents="none">{(() => { const [x, y] = half(place); return t.rect(x - 2, y + 20, x + size * 40 + 2, y + 74, 'none', 0, ok ? PURPLE : '#df5230', 2) })()}</g>
        </g>
      ) : <g><UnitGrid t={t} y={159} mark={[place, size]} />{!ok && t.text(512, 522, 12.5, 'CONFLICT', 'is-warn')}</g>}
      {purpleKnob(t, 972, 516, 'rk-place')}
      {t.btn(264, 548, 378, 586, 'CANCEL', 'dark', 'rk-cancel|', 13)}{t.btn(645, 548, 759, 586, 'OK', ok ? 'dark' : 'off', ok ? 'rk-assign-ok|' : undefined, 13)}
      {t.rect(1, 1, 1026, 601, 'none', 0, '#42ac7d', 2)}
    </g>
  )
}

/** The head of an INSERT's window: INSERT 1 or 2 and its four blocks along the line of the signal (OM p.247). */
export function InsertHead({ t, fresh, children }: { t: Tools; fresh?: boolean; children?: ReactNode }) {
  const { s } = t
  const [, n, k] = (s.ui.popup.startsWith('ins/') ? s.ui.popup : 'ins/0/0').split('/').map(Number)
  const who = insertOf(s)
  const titles = insertTitles(s, who, n)
  return (
    <g>
      {t.rect(0, 2, 1027, 43, fresh || !titles[k].b || titles[k].b.kind === 'board' ? '#4561b4' : BAR)}
      <g data-btn={`rk-ins|${1 - n}|${k}||${who}`} role="button" className="pm7-btn">{t.rect(6, 6, 87, 41, 'url(#pm7-r-btn)', 1.4, '#19191b', 1)}{[0, 1].map((i) => <g key={i}>{t.text(46, i ? 32 : 16, i === n ? 12.5 : 10, `INSERT ${i + 1}`, i === n ? 'is-btn' : 'is-grey')}</g>)}{t.line([[9, 23], [84, 23]], '#8e8e90', 0.8)}</g>
      {titles.map(({ b, title, icon }, i) => (
        <g key={i} data-btn={`rk-ins|${n}|${i}||${who}`} role="button" className="pm7-btn">
          {t.line([[87 + i * 90, 23], [101 + i * 90, 23]], '#a9a9ab', 1)}{t.rect(101 + i * 90, 6, 183 + i * 90, 41, 'url(#pm7-r-btn)', 1.4, i === k ? '#fff' : '#19191b', i === k ? 1.5 : 1)}
          {t.rect(105 + i * 90, 19, 115 + i * 90, 29, '#656567')}{t.text(110 + i * 90, 24, 9, 'ABCD'[i], 'is-dark')}
          {b ? <PlugIcon t={t} type={icon} x={119 + i * 90} y={8} w={52} h={31} /> : t.text(143 + i * 90, 24, 13, title)}
          {b && blockBypassed(s.rack, b) && t.text(145 + i * 90, 24, 9, 'BYPASS', 'is-warn')}
        </g>
      ))}
      {children}{t.btn(959, 5, 1020, 41, '×', 'dark', 'close', 24)}
    </g>
  )
}
export function RackScreen({ s, bay }: { s: Pm7State; bay: 0 | 1 }) {
  const t = kit(166, s, bay)
  const [menu, page] = s.ui.popup.split('/')
  if (s.ui.sub === 'mount') return <MountWindow t={t} />
  if (s.ui.sub === 'assign') return <AssignWindow t={t} />
  if (menu === 'ins' || /^(unit|gunit|auto)$/.test(page)) return <UnitWindow t={t} />
  return (
    <g>
      {t.rect(0, 0, 1027, 602, BG)}{rackTabs(t, TABS, page)}
      {page === 'send' ? <PlugPage t={t} insert={false} /> : page === 'insert' ? <PlugPage t={t} insert /> : page === 'alloc' ? <AllocPage t={t} /> : page === 'geq' ? <GeqPage t={t} /> : <Recorder t={t} />}
    </g>
  )
}
