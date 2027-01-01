// The windows behind an I/O rack and CS1 in SYSTEM CONFIG: their cards (OM p.111-116, p.125) and the parameters of the ports of each
// (p.117-123), in the places of the manual's pictures. The RPio622 is the one of the photo: four RY16-ML-SILK, RY16-DA, RY16-AE.

import { Fragment, type ReactNode } from 'react'
import { CS_CARDS, haOf, inOf, msOn, openCard, outOf, rackUses, RY_CARDS, twinNow, withRecall, cardOf } from '../model/io'
import { outputSources } from '../model/patch'
import { recText } from '../model/ports'
import type { Pm7State } from '../model/state'
import { BLANK, cardIns, offCard, offlineRacks, offUses, rackModel, rySlots } from '../model/twin'
import { CardSelect } from './CardSelect'
import { useMeter } from './parts'
import { range } from './menuParts'
import { Signed } from './panelKit'
import { Frame, onOff, scale, Seg, type Tools } from './windowParts'

const PLATE = '#343538'
const RULE = '#a5abb6'
const SMALL = [0, -3, -6, -12, -18, -24, -30, -40, -50, -60]
/** Middle of column i. */
const mid = (i: number) => 217 + i * 85

/** 'CH1A', and + when more channels take the port (A and B alike, active or not). */
function takers(s: Pm7State, port: string): string {
  const all = [...s.patch.inputs.flatMap((p, i) => (p === port ? [`CH${i + 1}A`] : [])), ...s.patch.inputsB.flatMap((p, i) => (p === port ? [`CH${i + 1}B`] : []))]
  return all.length ? all[0] + (all.length > 1 ? '+' : '') : '----'
}
const sourceName = (src: string) => (!src ? '----' : /^(mix|mtx) /.test(src) ? src.replace('mix', 'MIX').replace('mtx', 'MATRIX') : recText(src))

/** The title bar of a window: two black fields' worth of name, as p.117. */
const head = (t: Tools, a: string, b: string) => <g>{t.rect(9, 7, 271, 37, '#0f1011', 1.4)}{t.text(17, 23, 13, a, 'is-btn', 'start')}{t.text(153, 23, 13, b, 'is-btn', 'start')}</g>

/** 'PSU A• B•' over a device: green with power, red without, dark where it is not connected. */
export function PsuRow({ t, x, y, a, b }: { t: Tools; x: number; y: number; a?: boolean; b?: boolean }) {
  const lamp = (cx: number, on?: boolean) => <circle cx={t.x(cx, y)} cy={t.y(y)} r={1.8} fill={on === undefined ? '#4a4c52' : on ? '#53c288' : '#e0302a'} />
  return <g>{t.text(x, y, 10, 'PSU A', 'is-plain', 'start')}{lamp(x + 32, a)}{t.text(x + 42, y, 10, 'B', 'is-plain')}{lamp(x + 52, b)}</g>
}
/** The front of an I/O rack as the small pictures show it (online manual p.254, p.283): its +48V lamp, and the bar of its state (green, yellow, or VIRTUAL while it is set offline). */
export function RackFront({ t, box: [x0, y0, x1, y1], small, v48, status, virtual }: { t: Tools; box: [number, number, number, number]; small?: boolean; v48?: boolean; status?: string; virtual?: boolean }) {
  const [w, h] = [x1 - x0, y1 - y0]
  const bar = Math.max(h * 0.17, 12)
  const dots = (cols: number, rows: number, fx: number, fw: number) => range(cols).map((c) => range(rows).map((k) => <circle key={`${c}${k}`} cx={t.x(x0 + w * (fx + ((c + 0.5) * fw) / cols), y0 + h * ((k + 0.7) / (rows + 0.4)))} cy={t.y(y0 + h * ((k + 0.7) / (rows + 0.4)))} r={small ? 0.7 : 0.9} fill={c === 4 ? '#c9c4b8' : '#15181f'} />))
  return (
    <g pointerEvents="none">
      {t.rect(x0, y0, x1, y1, '#8a8c90', 1)}{t.rect(x0 + w * 0.06, y0 + h * 0.08, x0 + w * 0.16, y0 + h * 0.2, '#1b202a')}{t.rect(x0 + w * 0.88, y0 + h * 0.12, x0 + w * 0.94, y0 + h * 0.3, '#1b202a')}
      {small ? dots(6, 3, 0.36, 0.44) : dots(6, 12, 0.24, 0.58)}
      {v48 !== undefined && <>{t.rect(x0 - w * 0.02, y1 - h * 0.34, x0 + w * 0.42, y1 - h * 0.18, v48 ? '#c62a22' : '#2b2d31', 1)}{t.text(x0 + w * 0.2, y1 - h * 0.26, 8, '+48V', v48 ? '' : 'is-dark')}</>}
      {status && t.rect(x0, y1 - h * 0.18, x1, y1, status)}
      {virtual && <>{t.rect(x0 + w * 0.03, y1 - bar, x1 - w * 0.03, y1 - h * 0.01, '#e3df43')}{t.text((x0 + x1) / 2, y1 - bar / 2, 9, 'VIRTUAL', 'is-dark')}</>}
    </g>
  )
}
export function CardWindow({ t }: { t: Tools }): ReactNode {
  const { s } = t
  const o = openCard(s)
  if (!o) return null
  const { card, side, first } = o
  const out = side === 'out'
  const tabs = (['in', 'out'] as const).flatMap((w) => { const n = (w === 'in' ? card.ins : card.outs).length; return range(Math.ceil(n / 8)).map((k): [string, string] => [`setup/card/${card.id}/${w}/${k}`, `${w === 'in' ? 'INPUT' : 'OUTPUT'} ${k * 8 + 1}-${k * 8 + 8}`]) })
  const now = `setup/card/${card.id}/${side}/${first ? 1 : 0}`
  return (
    <Frame t={t} title="" y1={602} tools={head(t, card.box, card.name)}>
      {t.rect(3, 45, 1024, 88, '#232425')}{t.line([[3, 88], [1024, 88]], '#101113', 1.4)}
      {tabs.length > 1 && tabs.map(([id, l], i) => t.btn(8 + i * 126, 50, 123 + i * 126, 82, l, id === now ? 'tab' : 'dark', `page|${id}`, 13))}
      {range(9).map((i) => <Fragment key={i}>{(out ? OUT_RULES[card.kind] : IN_RULES[card.kind])?.map(([a, b]) => (!out && i % 2 && b > 530 ? t.line([[175 + i * 85, a], [175 + i * 85, card.kind === 'aes' ? 519 : 526]], RULE, 1.2) : t.line([[175 + i * 85, a], [175 + i * 85, b]], RULE, 1.2)))}</Fragment>)}
      {range(8).map((i) => {
        const x = mid(i)
        const at = first + i
        return (
          <g key={at}>
            {t.text(x, 104, 12.5, String(at + 1), 'is-grey')}
            {t.field(x - 36, 123, x + 37, 153, out ? sourceName(outputSources(s)[card.outs[at]]) : takers(s, card.ins[at]), { size: 12.5 })}
            {out ? <Output t={t} x={x} at={card.outs[at]} aes={card.kind === 'aes'} right={i % 2 === 1} /> : card.kind === 'ha' ? <HeadAmp t={t} x={x} port={card.ins[at]} rack={!card.id.startsWith('CS1')} /> : <Digital t={t} x={x} port={card.ins[at]} />}
            {!out && i % 2 === 0 && <Pair t={t} x={x} port={card.ins[at]} aes={card.kind === 'aes'} />}
          </g>
        )
      })}
    </Frame>
  )
}
/** Lines between the columns; those inside a pair stop above what the pair shares. */
const IN_RULES: Record<string, [number, number][]> = { ha: [[90, 598]], aes: [[90, 355], [405, 598]] }
const OUT_RULES: Record<string, [number, number][]> = { out: [[90, 602]], aes: [[90, 345], [394, 602]] }

/** M/S and S-GAIN of ports n, n+1. */
function Pair({ t, x, port, aes }: { t: Tools; x: number; port: string; aes: boolean }) {
  return (
    <g>
      {t.rect(x - 38, 530, x + 122, 599, PLATE, 2)}
      {t.btn(x - 34, 548, x + 20, 581, 'M/S', onOff(msOn(t.s, port)), `io|ms|${port}`, 13)}
      {t.knob(x + 85, 566, '', `io:sgain:${port}`, { label: 'S-GAIN', up: 27, value: 26 })}
      {aes && <>{t.rect(x - 38, 357, x + 122, 403, PLATE, 2)}{t.btn(x - 36, 363, x + 20, 400, 'SRC', inOf(t.s, port).src ? 'yellow' : 'off', `io|src|${port}`, 13)}<Locked t={t} x={x} port={port} /></>}
    </g>
  )
}
/** Whether a signal with a clock comes in: a cable is in the jack. */
function Locked({ t, x, port }: { t: Tools; x: number; port: string }) {
  const on = useMeter((m) => (m.locked?.includes(port) ? 1 : 0))
  return t.field(x + 34, 362, x + 120, 401, on ? 'LOCKED' : 'UNLOCKED', { size: 12.5 })
}

function HeadAmp({ t, x, port, rack }: { t: Tools; x: number; port: string; rack: boolean }) {
  const { s } = t
  const ha = haOf(s, port)
  const own = inOf(s, port)
  const press = (w: string) => `io|${w}|${port}`
  // the level comes with GC in it: before it, the analog gain moves it on
  const gc = ha.gc ? ha.gain - ha.gcGain : 0
  return (
    <g>
      {t.rect(x - 38, 159, x + 39, 301, PLATE, 2)}
      {t.btn(x - 34, 163, x + 5, 189, '+48V', ha.phantom ? 'red' : 'off', press('phantom'), 12.5)}
      {t.knob(x, 230, '', `io:gain:${port}`, { label: 'A.GAIN' })}
      {ha.gc && <path d="M-2 -1.6L2 0L-2 1.6Z" fill="#3c8be0" transform={`translate(${t.x(...mark(x, 230, ha.gcGain))} ${t.y(mark(x, 230, ha.gcGain)[1])}) rotate(${-60 + ((ha.gcGain + 6) / 72) * 300})`} />}
      <Seg t={t} x={x - 34} y={211} h={38} w={8} read={(m) => (m.ins?.[port] ?? -Infinity) + gc} steps={SMALL} />
      {rack && <Seg t={t} x={x + 35} y={211} h={38} w={8} read={(m) => m.ins?.[port] ?? -Infinity} steps={SMALL} />}
      {rack && <>{t.btn(x - 34, 264, x - 2, 297, 'GC', ha.gc ? 'blue' : 'off', press('gc'), 13)}{t.btn(x + 4, 264, x + 37, 297, 'Φ', own.invert ? 'orange' : 'off', press('phase'), 14)}</>}
      {t.rect(x - 38, 305, x + 39, 413, '#b9c6e8', 1.4)}{t.text(x, 312, 10.5, 'SILK', 'is-blue')}
      {t.btn(x - 34, 319, x - 1, 352, 'ON', onOff(ha.silk.on), press('silk'))}
      {t.btn(x + 4, 319, x + 37, 352, '', ha.silk.color === 'RED' ? 'red' : 'blue', press('color'))}
      {t.knob(x, 379, '', `io:texture:${port}`, { r: 17, value: 27, boxed: true })}
      <Signed x={t.x(x - 28, 397)} y={t.y(397)} k={0.5} fill="#2f5a9c" />
      {t.rect(x - 38, 417, x + 39, 526, PLATE, 2)}
      {t.btn(x - 34, 421, x + 37, 455, 'HPF', onOff(own.hpf.on), press('hpf'), 13)}
      {t.knob(x, 490, '', `io:freq:${port}`, { label: 'FREQUENCY', up: 27, value: 27 })}
    </g>
  )
}
/** Where a gain stands around its knob. */
function mark(x: number, y: number, v: number): [number, number] {
  const a = ((-150 + ((v + 6) / 72) * 300) * Math.PI) / 180
  return [x + Math.sin(a) * 25, y - Math.cos(a) * 25]
}

function Digital({ t, x, port }: { t: Tools; x: number; port: string }) {
  return (
    <g>
      <Seg t={t} x={x - 2} y={200} h={102} w={9} read={(m) => m.ins?.[port] ?? -Infinity} />
      {prints(t, x + 16, 200, 102)}
      {t.btn(x - 36, 451, x + 36, 483, 'Φ', inOf(t.s, port).invert ? 'orange' : 'off', `io|phase|${port}`, 14)}
    </g>
  )
}
/** The scale to the right of a meter. */
const prints = (t: Tools, x: number, y: number, h: number) => scale(t, x, y, h, undefined, 9, 11)

function Output({ t, x, at, aes, right }: { t: Tools; x: number; at: number; aes: boolean; right: boolean }) {
  const o = outOf(t.s, at)
  const press = (w: string) => `io|${w}|${at}`
  const [phase, gain] = aes ? [[301, 333], 436] : [[320, 352], 415]
  return (
    <g>
      {t.rect(x - 38, 159, x + 39, aes ? 297 : 285, PLATE, 2)}
      {t.btn(x - 34, 163, x + 36, 196, 'DELAY', onOff(o.delay.on), press('odelay'), 13)}
      {t.knob(x, 243, '', `io:odelay:${at}`, { value: 26 })}{t.text(x, 279, 10.5, 'ms')}
      {t.btn(x - 34, phase[0], x + 36, phase[1], 'Φ', o.invert ? 'orange' : 'off', press('ophase'), 14)}
      {aes && !right && <>{t.rect(x - 38, 347, x + 122, 392, PLATE, 2)}{t.btn(x - 36, 351, x + 20, 388, 'SRC', o.src ? 'yellow' : 'off', press('osrc'), 13)}{t.field(x + 34, 350, x + 120, 389, o.rate === 'SAME AS INPUT' ? ['SAME AS', 'INPUT'] : o.rate.replace(' ', ''), { list: `iorate|${at}`, size: 12.5 })}</>}
      {t.knob(x, gain, '', `io:ogain:${at}`, { label: 'GAIN', up: 27 })}
      <Seg t={t} x={x - 2} y={482} h={102} w={9} read={(m) => m.jacks?.[at] ?? -Infinity} />
      {prints(t, x + 16, 482, 102)}
    </g>
  )
}

// ---- the cards of a unit

/** A connector of a card, seen from the back: sockets with their three holes, plugs with three pins. */
const xlr = (t: Tools, x: number, y: number, male: boolean, r = 4.4) => (
  <g key={`${x},${y}`} transform={`translate(${t.x(x, y)} ${t.y(y)})`}>
    <circle r={r} fill="#141519" stroke="#5e6269" strokeWidth={0.7} />
    {[[-0.45, -0.2], [0.45, -0.2], [0, 0.45]].map(([a, b]) => <circle key={`${a}${b}`} cx={a * r} cy={b * r} r={r * 0.16} fill={male ? '#d9cf5a' : '#4d5057'} />)}
  </g>
)
function RyCard({ t, x, ry, id, press = `page|setup/card/${id}/in/0` }: { t: Tools; x: number; ry: number; id?: string; press?: string }) {
  const name = RY_CARDS[ry - 1]
  const male = (k: number) => ry === 5 || (ry === 6 && k > 7)
  return (
    <g data-btn={press} role="button" className="pm7-btn">
      {t.rect(x, 115, x + 72, 476, '#08090b', 1.4, '#3a404b', 0.6)}{t.rect(x + 19, 121, x + 53, 458, '#8b8f97')}{t.rect(x + 22, 124, x + 50, 455, '#6d7078')}
      {t.rect(x + 23, 126, x + 49, 131, '#e6e7ea')}{t.text(x + 36, 128.6, 4.6, ry === 5 ? 'OUTPUT' : ry === 6 ? 'AES/EBU' : 'INPUT', 'is-dark')}
      {range(16).map((k) => xlr(t, x + 36, 141 + k * 19.7, male(k)))}
      {id && t.text(x + 36, 467, 9, name, 'is-plain is-grey')}{t.popupMark(x + 64, 121)}
    </g>
  )
}
const FS: [string, string, number][] = [['INPUT', 'in', 0], ['OUTPUT', 'out', 58]]
function FsFormat({ t, x, box }: { t: Tools; x: number; box: string }) {
  return (
    <g>
      {t.rect(x, 50, x + 171, 231, PLATE, 2)}{t.text(x + 85, 60, 12.5, 'HIGH Fs FORMAT', 'is-grey')}{t.line([[x + 85, 70], [x + 85, 200]], '#55575c', 1)}
      {[1, 2].map((n) => { const l = x + 7 + (n - 1) * 86; return <g key={n}>{t.text(l + 35, 80, 12.5, `MY SLOT${n}`, 'is-grey')}{FS.map(([name, k, dy]) => { const at = `${box}:MY${n}:${k}`; return <g key={k}>{t.text(l + 35, 96 + dy, 10.5, name, 'is-grey')}{t.field(l, 103 + dy, l + 72, 141 + dy, (t.s.io.fs[at] ?? 'DOUBLE SPEED').split(' '), { list: `iofs|${at}`, size: 12.5 })}</g> })}</g> })}
    </g>
  )
}
/** The slots with nothing in them. */
const blank = (t: Tools, x: number, y: number, label: string, y1: number, card: string | string[] = 'BLANK') => <g key={label}>{t.text(x + 36, y, 12.5, label, 'is-grey')}{t.field(x, y + 9, x + 72, y + 46, card, { size: 12.5 })}{t.field(x, y + 55, x + 72, y1, '')}</g>
/** 'RY16-ML-SILK' on the two lines of its button. */
const lines = (name: string) => { const i = name.length > 8 ? name.indexOf('-') + 1 : 0; return i ? [name.slice(0, i), name.slice(i)] : name }
/** A slot whose card is chosen here: its popup button, and the card with VIRTUAL under it (OM p.125). */
function Slot({ t, x, y, label, y1, slot }: { t: Tools; x: number; y: number; label: string; y1: number; slot: string }) {
  const card = offCard(t.s, slot)
  const on = card !== BLANK
  const id = `cs-sel|${slot}`
  return (
    <g>
      {t.text(x + 36, y, 12.5, label, 'is-grey')}{t.field(x, y + 9, x + 72, y + 46, lines(card), { id, size: 12.5 })}
      {slot.includes(':RY') && on ? <RyCard t={t} x={x} ry={card === 'RY16-DA' ? 5 : card === 'RY16-AE' ? 6 : 1} press={id} /> : t.field(x, y + 55, x + 72, y1, '', { id })}
      {on && !slot.includes(':RY') && <g pointerEvents="none">{t.rect(x + 19, y + 68, x + 53, y1 - 22, '#22262e', 1, '#5e6269', 0.6)}<g transform={`rotate(90 ${t.x(x + 36, (y + y1) / 2 + 20)} ${t.y((y + y1) / 2 + 20)})`}>{t.text(x + 36, (y + y1) / 2 + 20, 12.5, card, 'is-grey')}</g></g>}
      {on && <g pointerEvents="none">{t.rect(x + 3, y1 - 17, x + 69, y1 - 3, '#e3df43')}{t.text(x + 36, y1 - 9.5, 10.5, 'VIRTUAL', 'is-dark')}</g>}
    </g>
  )
}

export function UnitWindow({ t }: { t: Tools }): ReactNode {
  const { s } = t
  const box = s.ui.popup.split('/')[2]
  if (box === 'CS1') return <SurfaceWindow t={t} />
  const unit = Number(box.slice(1))
  const r = s.racks.find((x) => x.unit === unit)
  const off = offlineRacks(s)
  // set offline: no supplies, no lamps, the cards chosen here
  const virtual = !r
  if (virtual && !off.includes(unit)) return null
  if (s.ui.sub.startsWith('cs-sel|')) return <CardSelect t={t} />
  if (s.ui.sub.startsWith('iomode|')) return <RoutingMode t={t} box={box} />
  const units = [...s.racks.map((x) => x.unit), ...off].sort((a, b) => a - b)
  const step = (n: number) => { const to = units[units.indexOf(unit) + n]; return to ? `page|setup/io/M${to}` : undefined }
  const slot = (n: number) => `${virtual ? 'V' : 'M'}${unit}:RY${n}`
  const uses = (of: number) => (off.includes(of) ? offUses(s, of) : rackUses(s, of))
  /** The button under a card set offline: its channels on or off TWINLANe. */
  const count = (x: number, at: string) => { const n = cardIns(offCard(s, at)); const on = twinNow(s, at); const touched = s.ui.ioDraft.split(',').includes(at); return t.btn(x, 530, x + 72, 565, `${on ? n : 0}${touched ? (on ? ' ✓' : ' ×') : ''}`, !n ? 'off' : touched ? 'orange' : on ? 'teal' : 'dark', n ? `io|twin|${at}` : undefined, 13) }
  const wait = s.ui.ioDraft !== ''
  return (
      <Frame t={t} title="" y1={602} tools={<>{t.btn(5, 5, 43, 40, '−', step(-1) ? 'dark' : 'off', step(-1), 20)}{t.rect(46, 6, 173, 39, '#0f1011', 1.4)}{t.text(110, 23, 14, box, 'is-btn')}{t.btn(177, 5, 215, 40, '+', step(1) ? 'dark' : 'off', step(1), 20)}</>}>
        {t.rect(8, 50, 108, 172, PLATE, 2)}{t.text(58, 60, 12.5, box, 'is-grey')}{t.rect(13, 69, 103, 168, '#08090b', 1.4, '#3a404b', 0.6)}
        <PsuRow t={t} x={16} y={77} a={r?.psuA} b={r?.psuB} /><RackFront t={t} box={virtual && rackModel(s, unit) === 'RPio222' ? [24, 104, 92, 142] : [24, 86, 92, 160]} small={virtual && rackModel(s, unit) === 'RPio222'} v48={r?.v48} status={r && (r.psuA && r.psuB ? '#35a35c' : '#e6c12d')} virtual={virtual} />
        {virtual && <g data-btn={`tw-sel|${unit}`} role="button" className="pm7-btn"><path d={t.path(13, 69, 103, 168, 1.4)} fill="transparent" />{t.popupMark(95, 77)}</g>}
        <path d={t.path(9, 181, 108, 399, 1.6)} fill="none" stroke="#8d8f94" strokeWidth={0.8} />{t.lines(58, 197, 11, ['OPT. RECEIVER', 'POWER MONITOR'], 'is-grey')}{t.lines(58, 224, 10.5, ['— HY SLOT 1 —', '(Lo limit: ---uW)'], 'is-grey')}
        {[['IN', 256], ['OUT', 300], ['TOTAL LENGTH', 365]].map(([l, y]) => <g key={l}>{t.text(l === 'TOTAL LENGTH' ? 58 : 76, y as number, 10.5, l as string, 'is-grey')}{t.rect(l === 'TOTAL LENGTH' ? 32 : 51, (y as number) + 9, l === 'TOTAL LENGTH' ? 84 : 102, (y as number) + 27, '#0f1011', 1.4)}{t.text(l === 'TOTAL LENGTH' ? 58 : 76, (y as number) + 18, 11, '---')}</g>)}
        {[269, 313].map((y) => <g key={y}>{t.rect(16, y - 13, 45, y + 13, '#1b1c1f', 1.4, '#5e6269', 0.6)}<circle cx={t.x(30, y)} cy={t.y(y)} r={4} fill="none" stroke="#8b8f97" strokeWidth={1} /></g>)}
        {range(virtual ? rySlots(s, unit) : 6).map((i) => {
          const x = 122 + i * 86
          const n = i + 1
          const on = twinNow(s, slot(n))
          const touched = s.ui.ioDraft.split(',').includes(slot(n))
          if (virtual) return <g key={i}>{t.rect(x - 7, 50, x + 77, 582, PLATE, 2)}<Slot t={t} x={x} y={60} label={`RY SLOT${n}`} y1={476} slot={slot(n)} />{t.btn(x, 486, x + 72, 521, ['WITH', 'RECALL'], onOff(withRecall(s, slot(n))), `io|recall|${slot(n)}`, 12.5)}{count(x, slot(n))}{t.line([[x + 73, 548], [x + 85, 548]], RULE, 0.8)}</g>
          return (
            <g key={i}>
              {t.rect(x - 7, 50, x + 77, 582, PLATE, 2)}{t.text(x + 36, 60, 12.5, `RY SLOT${n}`, 'is-grey')}
              {t.field(x, 69, x + 72, 106, n < 5 ? ['RY16-', 'ML-SILK'] : n === 5 ? ['RY16-', 'DA'] : ['RY16-', 'AE'], { size: 12.5 })}
              <RyCard t={t} x={x} ry={n} id={slot(n)} />
              {t.btn(x, 486, x + 72, 521, ['WITH', 'RECALL'], onOff(withRecall(s, slot(n))), `io|recall|${slot(n)}`, 12.5)}
              {/* outputs need no channels of their own (OM p.113) */}
              {n === 5 ? t.btn(x, 530, x + 72, 565, '0', 'off') : t.btn(x, 530, x + 72, 565, `${on ? 16 : 0}${touched ? (on ? ' ✓' : ' ×') : ''}`, touched ? 'orange' : on ? 'teal' : 'dark', `io|twin|${slot(n)}`, 13)}
              {t.line([[x + 73, 548], [x + 85, 548]], RULE, 0.8)}
            </g>
          )
        })}
        <FsFormat t={t} x={641} box={box} />
        {t.rect(641, 249, 812, 582, PLATE, 2)}{[648, 734].map((x, i) => virtual ? <g key={x}><Slot t={t} x={x} y={256} label={`MY SLOT${i + 1}`} y1={476} slot={`V${unit}:MY${i + 1}`} />{count(x, `V${unit}:MY${i + 1}`)}</g> : <Fragment key={x}>{blank(t, x, 256, `MY SLOT${i + 1}`, 476)}{t.btn(x, 530, x + 72, 565, '0', 'off')}</Fragment>)}
        {t.rect(823, 50, 908, 231, PLATE, 2)}{t.lines(865, 67, 12.5, ['ROUTING', 'MODE'], 'is-grey')}{t.field(829, 103, 901, 141, s.io.mode2[box] ? 'MODE 2' : 'MODE 1', { id: `io|ask-mode|${box}`, size: 12.5 })}
        {t.rect(823, 249, 908, 582, PLATE, 2)}{virtual ? <Slot t={t} x={829} y={256} label="HY SLOT2" y1={476} slot={`V${unit}:HY2`} /> : blank(t, 829, 256, 'HY SLOT2', 476, ['HY144-D'])}{t.btn(829, 530, 901, 565, '0', 'off')}{t.line([[721, 548], [733, 548]], RULE, 0.8)}{t.line([[807, 548], [828, 548]], RULE, 0.8)}{t.line([[902, 548], [920, 548]], RULE, 0.8)}
        <path d={t.path(920, 421, 1010, 570, 1.6)} fill="none" stroke="#8d8f94" strokeWidth={0.8} />{t.btn(927, 430, 998, 466, ['REVERT', 'ALL'], wait ? 'dark' : 'off', wait ? 'io|revert' : undefined, 12.5)}{t.btn(927, 517, 1004, 564, 'APPLY', wait ? 'dark' : 'off', wait ? 'io|apply' : undefined, 13)}
        {t.line([[115, 587], [905, 587]], '#3f9f6e', 2)}{t.text(1016, 588, 12, `${uses(unit)}/256   (${units.reduce((n, u) => n + uses(u), 0)}/400)`, 'is-grey', 'end')}
      </Frame>
  )
}
/** ROUTING MODE of HY slot 2 (OM p.113): chosen, then OK. */
function RoutingMode({ t, box }: { t: Tools; box: string }) {
  const mode = t.s.ui.sub.split('|')[2]
  const K = 1.5
  const card = (n: 1 | 2, x: number, name: string[], says: string[]) => {
    const on = mode === String(n)
    const ink = on ? '#111' : '#0b0c0d'
    const c = on ? 'is-dark' : 'is-grey'
    const wire = (p: [number, number][]) => t.line(p.map(([a, b]) => [x + a * K, 214 + b * K]), ink, 1.6)
    return (
      <g data-btn={`io|mode-pick|${n}`} role="button" className="pm7-btn">
        {t.rect(x, 214, x + 338, 350, on ? '#efe5cf' : '#3c3e43', 2, '#15161a', 1)}
        {[['RY / MY', 5, 43], ['HY2', 53, 91]].map(([l, a, b]) => <g key={l}>{t.rect(x + (a as number) * K, 222, x + (b as number) * K, 246, on ? '#fff' : '#4a4c51', 1.4, ink, 1.2)}{t.text(x + (((a as number) + (b as number)) / 2) * K, 235, 11, l as string, on ? 'is-dark' : 'is-dim')}</g>)}
        {t.rect(x + 7, 316, x + 137, 340, on ? '#fff' : '#4a4c51', 1.4, ink, 1.2)}{t.text(x + 72, 329, 11, 'HY1 TWINLANe', on ? 'is-dark' : 'is-dim')}
        {wire([[18, 23], [18, 66]])}{wire([[33, 23], [33, 66]])}{n === 1 ? wire([[33, 45], [66, 45], [66, 23]]) : wire([[66, 23], [66, 66]])}{wire([[81, 23], [81, 66]])}
        {name.map((l, i) => <Fragment key={l}>{t.text(x + 152, 243 + i * 16, 12, l, c, 'start')}</Fragment>)}{says.map((l, i) => <Fragment key={l}>{t.text(x + 152, 291 + i * 16, 12, l, c, 'start')}</Fragment>)}
      </g>
    )
  }
  return (
    <Frame t={t} title="ROUTING MODE" y1={602} tools={<>{t.rect(156, 7, 314, 37, '#0f1011', 1.4)}{t.text(168, 23, 12.5, `${box} HY SLOT2`, '', 'start')}</>}>
      {card(1, 136, ['Mode 1', '(INPUT SPLITTING)'], ['ALL RY/MY INPUTS TO BE', 'FED TO HY2'])}{card(2, 550, ['Mode 2', '(PATCHABLE OUTPUTS)'], ['OUTPUT SIGNALS CAN BE', 'PATCHED TO HY2'])}
      <g fill="#e07a2c">{t.text(288, 370, 12, 'IMPORTANT NOTICE:', 'is-orange', 'start')}{t.text(288, 386, 12, 'Changing this mode will affect ALL OUTPUT CHANNELS of HY SLOT 2.', 'is-orange', 'start')}</g>
      {t.btn(364, 552, 480, 590, 'CANCEL', 'dark', 'close', 13)}{t.btn(549, 552, 664, 590, 'OK', 'dark', `io|mode|${box}|${mode}`, 13)}
    </Frame>
  )
}

/** SYSTEM CONFIG [CS] (OM p.116): the jacks on the back of the CSD-R7. */
function SurfaceWindow({ t }: { t: Tools }) {
  if (t.s.ui.sub.startsWith('cs-sel|')) return <CardSelect t={t} />
  return (
    <Frame t={t} title="SYSTEM CONFIG  [CS]" y1={602}>
      {t.rect(15, 51, 109, 152, '#08090b', 1.4, '#3a404b', 0.6)}{t.text(20, 60, 10, 'PSU A', 'is-plain', 'start')}{t.text(66, 60, 10, 'B', 'is-plain')}{[55, 76].map((x) => <circle key={x} cx={t.x(x, 60)} cy={t.y(60)} r={1.8} fill="#53c288" />)}
      {t.rect(20, 94, 103, 136, '#5b5e64', 1)}{[24, 44].map((x) => t.rect(x, 97, x + 17, 109, '#0d1118'))}{range(12).map((i) => t.rect(24 + i * 4.4, 113, 26.4 + i * 4.4, 133, '#24262b'))}{t.rect(80, 97, 100, 112, '#c9ccd2')}
      <FsFormat t={t} x={641} box="CS1" />
      {t.rect(220, 276, 630, 534, PLATE, 2)}
      {CS_CARDS.map((id, i) => {
        const y = 282 + i * 86
        const aes = i === 2
        return (
          <g key={id}>
            {i > 0 && t.line([[220, y - 6], [630, y - 6]], '#55575c', 1)}{t.text(226, y + 37, 13, ['OMNI IN', 'OMNI OUT', 'AES/EBU'][i], 'is-grey', 'start')}
            <g data-btn={`page|setup/card/${id}/${i === 1 ? 'out' : 'in'}/0`} role="button" className="pm7-btn">
              {t.rect(297, y, 625, y + 72, '#08090b', 1.4, '#3a404b', 0.6)}{t.rect(321, y + 24, 602, y + 61, '#141519', 0, '#a9adb5', 0.8)}{t.rect(566, y + 17, 600, y + 25, '#e6e7ea')}{t.text(583, y + 21, 5.4, cardOf(id)!.name, 'is-dark')}
              {range(8).map((k) => <g key={k}>{(!aes || k % 2 === 0) && i > 0 && <>{t.rect(332 + k * 30, y + 25, 355 + k * 30, y + 33, '#e6e7ea')}{t.text(343 + k * 30, y + 29, 6, aes ? `${7 - k}/${8 - k}` : String(8 - k), 'is-dark')}</>}{xlr(t, 344 + k * 30, y + 45, i === 1 || (aes && k % 2 === 0), 5.6)}</g>)}
              {t.popupMark(615, y + 6)}
            </g>
          </g>
        )
      })}
      {t.rect(641, 276, 812, 534, PLATE, 2)}{t.line([[727, 280], [727, 526]], '#55575c', 1)}{[648, 734].map((x, i) => <Slot key={x} t={t} x={x} y={285} label={`MY SLOT${i + 1}`} y1={528} slot={`CS1:MY${i + 1}`} />)}
    </Frame>
  )
}
