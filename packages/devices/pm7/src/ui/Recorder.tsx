// The USB RECORDER page (OM p.299-306), measured on the manual's picture. The list and the transport are read from
// recorder.ts; every touch goes through model/recorderMenu.ts.

import type { Pm7Meters } from '../meters'
import { formatText, REC_FORMATS, REC_RATES, rateFits } from '../model/recorderMenu'
import { playsText, recText } from '../model/ports'
import { freeText, listChanged, listed, openStick, pm7Usb, SONGS, timeText, type UsbItem } from '../recorder'
import { useEffect } from 'react'
import { useStore } from 'zustand'
import { range } from './menuParts'
import { rackBtn } from './rackParts'
import { Dialog, kit, Seg, type Tools } from './windowParts'

const [PANEL, MIDDLE, INNER, LINE, GREEN, BLUE] = ['#343436', '#414143', '#232325', '#131315', '#3ea252', '#375aab']
/** The meters' lamps, 24 of them. */
const STEPS = [0, -1.5, -3, -4.5, -6, -7.5, -9, -10.5, -12, -13.5, -15, -16.5, -18, -20, -22, -26, -30, -33, -37, -41, -45, -50, -55, -60]
const PRINTED: [string, number][] = [['OVER', 0], ['-6dB', 4], ['-12dB', 8], ['-18dB', 12], ['-30dB', 16], ['-60dB', 23]]

function End({ t, x, side }: { t: Tools; x: number; side: 'in' | 'out' }) {
  const { patch, ui } = t.s
  const out = side === 'out' ? 1 : 0
  const [a, b] = out ? [18, 150] : [17, 146]
  const read = (k: number) => (m: Pm7Meters) => m.usb?.[2 * out + k] ?? -Infinity
  return (
    <g>
      {t.rect(x, 52, x + (out ? 161 : 154), 597, PANEL, 3)}{t.text(x + (out ? 83 : 77), 62, 14, out ? 'PLAYBACK OUT' : 'RECORDER INPUT', 'is-grey')}
      {[0, 1].map((k) => <g key={k}>{t.text(x + 9, 174 + 50 * k, 13, 'LR'[k], 'is-grey')}{t.field(x + a, 154 + 50 * k, x + b, 192 + 50 * k, out ? playsText(t.s, `USB ${k + 1}`) : recText(patch.rec[k]), { id: `port-${out ? 'usb' : 'rec'}|${k}`, size: 14 })}</g>)}
      {[0, 1].map((k) => <g key={k} pointerEvents="none"><Seg t={t} x={x + 51 + 60 * k} y={270} h={206} w={13} steps={STEPS} read={read(k)} />{t.text(x + 51 + 60 * k, 484, 12, 'LR'[k], 'is-grey')}</g>)}
      {PRINTED.map(([w, i]) => <g key={w}>{t.text(x + 81, 274 + i * 8.58, 11.5, w, 'is-grey is-plain')}{[[60, 65], [97, 103]].map(([p, q]) => t.line([[x + p, 274 + i * 8.58], [x + q, 274 + i * 8.58]], '#8d95a4', 0.7))}</g>)}
      {t.text(x + 34, 512, 12, 'GAIN', 'is-grey')}{t.knob(x + 36, 547, '', `rec-${side}`, { r: 20, value: 27, size: 11.5 })}
      {[0, 1].map((k) => rackBtn(t, x + (out ? 84 : 79), 511 + 46 * k, x + (out ? 148 : 143), 547 + 46 * k, `CUE ${'AB'[k]}`, ui.rk.cue[k] === `usb ${side}` ? 'yellow' : 'dark', `rec-cue|${side}|${k}`, 14))}
    </g>
  )
}

const ROW = 31
/** Its row in the list: the fifth stands on the blue bar. */
function Row({ t, i, x, no, on, mark }: { t: Tools; i: number; x: UsbItem | null; no: number; on: boolean; mark: 'play' | 'pause' | '' }) {
  const { titles } = t.s.recorder
  const y = 142 + ROW * i
  const id = x?.id ?? -1
  const name = !x ? '..' : x.dir || !titles ? x.file : x.title
  const cut = (v: string, n: number) => (v.length > n ? `${v.slice(0, n - 1)}…` : v)
  const box = (x0: number, x1: number, btn: string, fill = 'transparent') => <g data-btn={btn} role="button" className="pm7-btn">{t.rect(x0 + 1, y + 1, x1 - 1, y + ROW - 1, fill)}</g>
  const ink = mark ? 'is-run' : on ? '' : 'is-grey'
  const folder = `rec-do|${x ? `open ${id}` : 'up'}`
  return (
    <g>
      {box(208, 249, x && !x.dir ? `rec-do|pick ${id}` : folder)}{x && !x.dir && box(249, 281, `rec-do|check ${id}`, on ? BLUE : undefined)}
      {box(281, 601, on && x ? `rec-edit|${titles && !x.dir ? 'title' : 'file'}|${titles || x.dir ? (x.dir ? x.file : x.title) : x.file.replace(/\.\w+$/, '')}` : `rec-do|pick ${id}`, on ? '#20233b' : undefined)}
      {box(601, 764, on && x && !x.dir ? `rec-edit|artist|${x.artist}` : `rec-do|pick ${id}`, on ? '#20233b' : undefined)}
      <g pointerEvents="none">
        {on && [[281, 600], [602, 763]].map(([a, b]) => <g key={a}>{t.rect(a, y + 1, b, y + ROW - 1, 'none', 0, BLUE, 1.6)}</g>)}
        {mark === 'play' && t.line([[186, y + 7], [201, y + 16], [186, y + 25], [186, y + 7]], GREEN, 0.5, GREEN)}
        {mark === 'pause' && [186, 194].map((a) => <g key={a}>{t.rect(a, y + 8, a + 5, y + 24, GREEN)}</g>)}
        {!x ? <Up t={t} x={229} y={y + 16} k={0.72} /> : x.dir ? t.line([[219, y + 24], [219, y + 9], [226, y + 9], [228, y + 12], [240, y + 12], [240, y + 24], [219, y + 24]], '#99999b', 0.6, '#99999b') : t.text(228, y + 16, 13, String(no).padStart(3, '0'), on ? 'is-now' : 'is-dim')}
        {x?.check && !x.dir && t.line([[257, y + 18], [262, y + 23], [273, y + 9]], on ? '#fff' : '#a1a1a3', 2)}
        {t.text(284, y + 16, 13, cut(name, 42), x ? ink : 'is-grey', 'start')}
        {x && t.text(607, y + 16, 13, cut(x.artist, 20), ink, 'start')}{x && !x.dir && t.text(805, y + 16, 13, timeText(x.secs), 'is-grey')}
      </g>
    </g>
  )
}
/** The arrow up to the folder above. */
const Up = ({ t, x, y, k = 1 }: { t: Tools; x: number; y: number; k?: number }) => t.line(([[10, 11], [-5, 11], [-5, -4], [-11, -4], [-2, -13], [7, -4], [1, -4], [1, 5], [10, 5], [10, 11]] as [number, number][]).map(([a, b]) => [x + a * k, y + b * k]), '#99999b', 0.4, '#99999b')

export function Recorder({ t }: { t: Tools }) {
  const u = useStore(pm7Usb)
  useEffect(() => void openStick(), [])
  const set = t.s.recorder
  const list = [null, ...listed(u)]
  const cur = Math.max(0, list.findIndex((x) => x?.id === u.cur))
  const now = u.items.find((x) => x.id === u.now)
  const rec = /^(ready|rec)/.test(u.mode)
  const shown = now ?? (rec ? undefined : u.items.find((x) => x.id === u.cur && !x.dir))
  const changed = listChanged(u)
  const files = list.length > 1
  const key = (x0: number, x1: number, y0: number, y1: number, label: string | string[], id: string, live = true) => rackBtn(t, x0, y0, x1, y1, label, live ? 'dark' : 'off', id, 13)
  const move = (x: number, up: boolean) => <g key={x}>{rackBtn(t, x, 426, x + 39, 464, '', 'off', `rec-do|shift ${up ? -1 : 1}`)}<g pointerEvents="none">{t.text(x + 19.5, 435, 11.5, 'MOVE', 'is-grey')}{t.line(([[0, 8], [0, -7], [-6, -1], [0, -7], [6, -1]] as [number, number][]).map(([a, b]) => [x + 19.5 + a, 451 + (up ? b : -b)]), '#8d8d8f', 1.4)}</g></g>
  const total = shown?.secs ?? 0
  const at = total > 0 ? Math.min(1, u.pos / total) : 0
  const running = u.mode === 'play' || u.mode === 'rec'
  const paused = u.mode === 'pause' || u.mode === 'ready' || u.mode === 'recpause'
  const tri = (x: number, w: number, fill: string) => t.line([[x, 541], [x + w, 550], [x, 559], [x, 541]], fill, 0.4, fill)
  const bar = (x: number, w: number, fill = '#eaeaec') => t.rect(x, 541, x + w, 559, fill)
  const press = (x0: number, x1: number, id: string, art: React.ReactNode) => <g key={id}>{rackBtn(t, x0, 530, x1, 570, '', 'dark', id)}<g pointerEvents="none">{art}</g></g>
  return (
    <g data-rec="">
      <End t={t} x={7} side="in" /><End t={t} x={858} side="out" />
      {t.rect(169, 52, 587, 102, MIDDLE, 3)}{rackBtn(t, 175, 57, 214, 97, '', u.path === SONGS ? 'off' : 'dark', 'rec-do|up')}<g pointerEvents="none"><Up t={t} x={196} y={78} /></g>
      {t.text(220, 65, 12.5, 'PATH', 'is-grey', 'start')}{t.rect(219, 71, 583, 98, LINE, 2)}{t.text(223, 85, 13, u.path, '', 'start')}
      {t.rect(593, 52, 850, 102, MIDDLE, 3)}{t.text(599, 66, 12.5, 'VOLUME NAME', 'is-grey', 'start')}{t.text(599, 89, 12.5, 'FREE SIZE', 'is-grey', 'start')}
      {t.rect(710, 55, 843, 76, LINE, 2)}{t.rect(710, 78, 843, 99, LINE, 2)}{t.text(714, 89, 13, freeText(u), '', 'start')}

      {t.rect(169, 107, 850, 597, MIDDLE, 3)}{t.rect(177, 111, 846, 421, INNER, 3)}{t.rect(177, 111, 846, 142, '#333335', 3)}
      {t.text(228, 127, 13, 'No.', 'is-grey')}{t.text(805, 127, 13, 'TIME', 'is-grey')}
      {([['title', 249, 601, set.titles ? 'SONG TITLE' : 'FILE NAME'], ['artist', 601, 764, 'ARTIST']] as const).map(([k, a, b, label]) => <g key={k} data-btn={`rec-do|sort ${k === 'artist' ? k : set.titles ? 'title' : 'file'}`} role="button" className="pm7-btn">{t.rect(a + 1, 112, b - 1, 141, 'transparent')}{t.text((a + b) / 2 - (k === 'title' ? 1 : 0), 127, 13, label, 'is-grey')}</g>)}
      {range(9).map((i) => { const x = list[cur + i - 4]; return x === undefined ? null : <Row key={x?.id ?? 'up'} t={t} i={i} x={x} no={list.slice(0, cur + i - 3).filter((v) => v && !v.dir).length} on={i === 4} mark={x && x.id === u.now ? (u.mode === 'play' ? 'play' : 'pause') : ''} /> })}
      <g pointerEvents="none">{range(9).map((i) => t.line([[177, 142 + ROW * i], [846, 142 + ROW * i]], '#121214', 1))}{[208, 249, 601, 764].map((a) => t.line([[a, 111], [a, 421]], '#121214', 1))}{t.line([[281, 142], [281, 421]], '#121214', 1)}</g>

      {t.knob(207, 446, '', 'rec-file', { r: 21, value: 0 })}
      {rackBtn(t, 236, 433, 265, 461, '', set.follow ? 'light' : 'off', 'rec-follow|')}<g pointerEvents="none">{[[437, 445], [457, 449]].map(([a, b]) => <g key={a}>{t.line([[245, a], [256, a], [250.5, b], [245, a]], '#8d8d8f', 0.4, set.follow ? '#1c1c1c' : '#a6a6a8')}{t.line([[244, a], [257, a]], set.follow ? '#1c1c1c' : '#a6a6a8', 1)}</g>)}</g>
      {move(280, true)}{move(330, false)}
      {rackBtn(t, 424, 427, 479, 463, ['SONG', 'TITLE'], set.titles ? 'light' : 'dark', 'rec-show|title')}{rackBtn(t, 483, 427, 538, 463, ['FILE', 'NAME'], set.titles ? 'dark' : 'light', 'rec-show|file')}
      {key(586, 641, 427, 463, ['MAKE', 'DIR'], 'rec-edit|mkdir|')}{key(647, 702, 427, 463, 'DELETE', u.cur >= 0 ? 'rec-delete|' : 'rec-do|none')}
      {key(724, 779, 427, 463, ['SAVE', 'LIST'], 'rec-do|save', files && changed)}{key(785, 840, 427, 463, 'RELOAD', 'rec-do|reload', changed && !!u.saved[u.path])}

      {t.line([[169, 468], [850, 468]], LINE, 1.4)}{t.rect(180, 473, 740, 523, INNER, 2)}
      {t.text(226, 496, 13, rec ? '----RECORDING----' : shown ? [set.titles ? shown.title : shown.file, shown.artist].filter(Boolean).join('   ').slice(0, 60) : '', 'is-grey', 'start')}
      {t.text(222, 515, 13, timeText(u.pos), 'is-grey')}{t.rect(255, 508, 576, 519, '#3c3c3e', 0, '#8d8d8f', 0.7)}
      {!rec && at > 0 && t.rect(256, 509, 256 + 319 * at, 518, '#98989a')}{!rec && shown && u.now >= 0 && t.line([[253 + 320 * at, 513.5], [256 + 320 * at, 510.5], [259 + 320 * at, 513.5], [256 + 320 * at, 516.5], [253 + 320 * at, 513.5]], GREEN, 0.4, GREEN)}
      {t.text(607, 515, 13, rec ? '' : timeText(Math.max(0, total - u.pos)), 'is-grey')}{t.text(640, 515, 13, rec ? '' : shown?.format.replace(/^(\S+) (\S+) (\S+)$/, (_, a, b, c) => `${a} ${a === 'MP3' ? b : c}`) ?? '', 'is-run', 'start')}
      {t.text(793, 481, 13, 'PLAY MODE', 'is-grey')}{rackBtn(t, 743, 491, 796, 523, 'SINGLE', set.single ? 'light' : 'dark', 'rec-mode|single', 14)}{rackBtn(t, 805, 491, 841, 522, '', set.repeat ? 'light' : 'dark', 'rec-mode|repeat')}
      <g pointerEvents="none">{(() => { const ink = set.repeat ? '#252527' : '#dcdcde'; return <>{t.line([[812, 508], [812, 502], [815, 499], [828, 499]], ink, 2)}{t.line([[827, 495], [833, 499], [827, 503], [827, 495]], ink, 0.4, ink)}{t.line([[834, 505], [834, 511], [831, 514], [818, 514]], ink, 2)}{t.line([[819, 510], [813, 514], [819, 518], [819, 510]], ink, 0.4, ink)}</> })()}</g>

      {press(182, 231, 'rec-do|rew', <>{bar(196, 3)}{tri(208, -8, '#eaeaec')}{tri(217, -8, '#eaeaec')}</>)}
      {press(249, 299, 'rec-do|stop', t.rect(265, 541, 283, 559, '#eaeaec'))}
      {press(305, 355, 'rec-do|play', <>{tri(314, 15, running ? GREEN : '#eaeaec')}{bar(333, 5, paused ? GREEN : undefined)}{bar(341, 5, paused ? GREEN : undefined)}</>)}
      {press(373, 423, 'rec-do|ff', <>{tri(388, 8, '#eaeaec')}{tri(397, 8, '#eaeaec')}{bar(406, 3)}</>)}
      {press(441, 491, 'rec-do|rec', <circle cx={t.x(466, 550)} cy={t.y(550)} r={6.6} fill={rec ? '#ec3c2c' : '#eaeaec'} />)}
      {t.text(596, 550, 12, 'REC FORMAT', 'is-grey', 'start')}
      {rackBtn(t, 676, 530, 843, 569, formatText(set.format, set.rate), rec ? 'off' : 'dark', rec ? undefined : 'rec-format|', 14)}{t.popupMark(836, 536)}
      {t.s.ui.sub.startsWith('recfmt') && <Format t={kit(166, t.s, t.bay)} />}
    </g>
  )
}

/** USB RECORDING FORMAT behind REC FORMAT (online manual p.741). */
function Format({ t }: { t: Tools }) {
  const [, format, rate] = t.s.ui.sub.split('|')
  const [X, Y] = [254, 108]
  const frame = (x0: number, x1: number, word: string) => <>{t.text(X + (x0 + x1) / 2, Y + 84, 12.5, word)}<path d={t.path(X + x0, Y + 93, X + x1, Y + 284, 2)} fill="none" stroke="#eef1f6" strokeWidth={1.2} /></>
  const btn = (x0: number, x1: number, row: number, word: string, on: boolean, id?: string) => t.btn(X + x0, Y + 115 + row * 57, X + x1, Y + 149 + row * 57, word, on ? 'light' : 'off', id, 12.5)
  return (
    <Dialog t={t} title="USB RECORDING FORMAT" box={[X, Y, X + 518, Y + 387]} note="">
      {frame(16, 303, 'FORMAT')}{frame(321, 493, 'SAMPLE RATE')}
      {REC_FORMATS.map((f, i) => btn(39 + (i % 2) * 133, 147 + (i % 2) * 133, i >> 1, f, f === format, `rec-set|format|${f}`))}
      {REC_RATES.map((r, i) => <g key={r} opacity={rateFits(format, r) ? 1 : 0.4}>{btn(342 + (i % 2) * 76, 395 + (i % 2) * 76, i >> 1, r, r === rate, rateFits(format, r) ? `rec-set|rate|${r}` : undefined)}</g>)}
      {t.btn(X + 99, Y + 337, X + 209, Y + 374, 'CANCEL', 'dark', 'close|', 13)}{t.btn(X + 309, Y + 337, X + 420, Y + 374, 'OK', 'dark', 'rec-set|ok', 13)}
    </Dialog>
  )
}
