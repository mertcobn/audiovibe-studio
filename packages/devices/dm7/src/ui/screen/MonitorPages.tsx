// MONITOR (RM p.225-244): the page with the four rows, and the screens of MONITOR, CUE, OSCILLATOR, TALKBACK and PHONES.
// 540 × 244 layout (parts.tsx).

import { SPEAKERS } from '../ctl/fns'
import { useCtlOnline } from '../ctl/online'
import { useState } from 'react'
import type { Draft } from 'immer'
import type { Dm7Meters } from '../../meters'
import { clearCue, cueKind, setCueMode } from '../../model/cue'
import { request } from '../../model/confirm'
import {
  clearDefine, clearOsc, clearTalkAssign, monitorLevel, monitorOut, monitorSel, monitorSource, selectDefine, OUT_MODES, selectMonitor, selectTalkGroup, stepMonitorLevel, toggleDefineSource,
  toggleMonitorOut, toggleTalkGc,
} from '../../model/monitor'
import { MONITOR_SOURCE_IDS, type Dm7State, type TalkInput } from '../../model/state'
import { insertsOf, MON_INSERT0 } from '../../model/rack'
import { delayUnitLabel, formatDelay } from '@audiovibe/cl5/model/delay'
import { openInsert } from './ChannelPages'
import { Btn, Check, H, Num, Sheet, Tabs, useSelTap, W, type Edit } from './parts'
import { Meter } from './Meter'
import { OUTPUT_PORTS, SCREENS, setTab } from './specs'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** Cue points as the screens print them (RM p.233). */
const POINT: Record<string, string> = { 'PFL PRE FILTER': 'Pre Filter', PFL: 'Pre Fader', AFL: 'AFL', 'PRE PAN': 'Pre Pan', 'POST PAN': 'Post Pan' }
/** CUE A's mode is the console's [CUE] keys' too; CUE B in Last CUE hears the last of them. */
const modeOf = (s: Dm7State, k: number) => (k ? s.monitor.cues[1].mode : s.monitor.cueMode)
function setMode(d: Draft<Dm7State>, k: number, mode: 'mix' | 'last'): void {
  if (k) d.monitor.cues[1].mode = mode
  else setCueMode(d, mode)
}
/** CUE A's level is `cueLevel`; its copy in `cues` goes along. */
function stepCue(d: Draft<Dm7State>, k: number, n: number): void {
  if (k) d.monitor.cues[1].level = clamp(d.monitor.cues[1].level + n, -30, 10)
  else d.monitor.cueLevel = d.monitor.cues[0].level = clamp(d.monitor.cueLevel + n, -30, 10)
}
/** A MONITOR SOURCE DEFINE button's label (RM MONITOR SOURCE DEFINE screen: MX 1…, MT 1…, ST A, ST B). */
const defineLabel = (id: string) => (id === 'stL' || id === 'stR' ? `ST A ${id.slice(-1)}` : id === 'stbL' || id === 'stbR' ? `ST B ${id.slice(-1)}` : id.startsWith('mix') ? `MX${id.slice(3)}` : `MT${id.slice(3)}`)

const f2 = (v: number) => (v <= -138 ? '-∞' : v.toFixed(2))

const lvl = (v: number) => Math.max(0, Math.min(1, (v + 96) / 106))

/** MONITOR screen as opened (RM p.225): MONITOR / CUE / OSCILLATOR / TALKBACK rows on one page; the side tab of a
 * row opens that row's own screen. */
function MonitorOverview({ s, edit, open, openPhones }: { s: Dm7State; edit: Edit; open: (k: number) => void; openPhones: () => void }) {
  const m = s.monitor
  const rows: [string, number, number][] = [['MONITOR', 34, 58], ['CUE', 94, 58], ['OSCILLATOR', 154, 41], ['TALKBACK', 197, H - 199]]
  const monBox = (id: 'A' | 'B', x0: number) => {
    const src = id === 'A' ? m.srcA : m.srcB
    return (
      <g key={id}>
        <rect x={x0} y={37} width={226} height={52} rx={1.5} className="dm7-s-group" />
        <text x={x0 + 70} y={45} className="dm7-s-t5 is-bold is-end">MONITOR</text>
        <text x={x0 + 72} y={46} className="dm7-s-t7 is-bold is-left">{id}</text>
        {range(8).map((k) => (
          <Check key={k} id={`mon-ov-${id.toLowerCase()}-src-${k + 1}`} x={x0 + 5 + (k % 4) * 32.6} y={50 + Math.floor(k / 4) * 20} w={31.6} h={19} text={`${k + 1}`} cls="t5"
            on={src === k} onClick={() => edit((d) => { selectMonitor(d, id); selectDefine(d, k) })} />
        ))}
        <rect x={x0 + 140} y={38} width={44} height={50} rx={1} className="dm7-s-black" />
        <Meter x={x0 + 150} y={43} w={5} h={40} pick={(mm) => mm.mons[id === 'A' ? 0 : 3]} />
        <Meter x={x0 + 168} y={43} w={5} h={40} pick={(mm) => mm.mons[id === 'A' ? 1 : 4]} />
        <Check id={`mon-ov-${id.toLowerCase()}-out`} x={x0 + 187} y={40} w={35} h={20} text="Output" cls="t5" on={monitorOut(s, id)} onClick={() => edit((d) => toggleMonitorOut(d, id))} />
        <Num s={s} edit={edit} id={`mon-ov-${id.toLowerCase()}-fader`} tt={id === 'A' ? 'f:monitor.level' : 'f:monitor.levelB'} x={x0 + 189} y={66} w={33} title="Fader" value={f2(monitorLevel(s, id))} bar={lvl(monitorLevel(s, id))} />
      </g>
    )
  }
  const cueBox = (id: 'A' | 'B', x0: number) => {
    const n = id === 'A' ? 0 : 1
    const c = m.cues[n]
    const meter = (k: 0 | 1) => (mm: Dm7Meters) => (n ? mm.cueB : mm.cue)[k]
    return (
      <g key={id}>
        <rect x={x0} y={97} width={226} height={52} rx={1.5} className="dm7-s-group" />
        <text x={x0 + 20} y={104} className="dm7-s-t5 is-bold">CUE</text>
        <text x={x0 + 20} y={115} className="dm7-s-t10 is-bold">{id}</text>
        {([`Input|${POINT[c.inPt] ?? c.inPt}`, `DCA|${POINT[c.dcaPt]}`, `Output|${c.outPt}`]).map((t, k) => (
          <g key={t}>
            <rect x={x0 + 48 + k * 31.5} y={99} width={30.5} height={27} rx={0.8} className="dm7-s-black" />
            <text x={x0 + 63.2 + k * 31.5} y={105} className="dm7-s-t4 is-bold">{t.split('|')[0]}</text>
            <text x={x0 + 63.2 + k * 31.5} y={111} className="dm7-s-t4 is-bold">{t.split('|')[1]}</text>
            <text x={x0 + 63.2 + k * 31.5} y={117.5} className="dm7-s-t4 is-bold">{f2([c.inTrim, c.dcaTrim, c.outTrim][k])}</text>
          </g>
        ))}
        <rect x={x0 + 145} y={99} width={33} height={48} rx={1} className="dm7-s-black" />
        <Meter x={x0 + 153} y={103} w={5} h={40} pick={meter(0)} />
        <Meter x={x0 + 164} y={103} w={5} h={40} pick={meter(1)} />
        <Btn id={`cue-ov-${id.toLowerCase()}-clear`} x={x0 + 5} y={130} w={26} h={15} text="Clear CUE" cls="t4" onClick={() => edit((d) => clearCue(d))} />
        <Check id={`cue-ov-${id.toLowerCase()}-mix`} x={x0 + 48} y={130} w={46} h={15} text="Mix CUE" cls="t5" on={modeOf(s, n) === 'mix'} onClick={() => edit((d) => setMode(d, n, 'mix'))} />
        <Check id={`cue-ov-${id.toLowerCase()}-last`} x={x0 + 96} y={130} w={46} h={15} text="Last CUE" cls="t5" on={modeOf(s, n) === 'last'} onClick={() => edit((d) => setMode(d, n, 'last'))} />
        <Check id={`cue-ov-${id.toLowerCase()}-out`} x={x0 + 187} y={100} w={35} h={20} text="Output" cls="t5" on={c.out} onClick={() => edit((d) => { d.monitor.cues[n].out = !c.out })} />
        <Num s={s} edit={edit} id={`cue-ov-${id.toLowerCase()}-level`} tt={n ? 'f:monitor.cues.1.level' : 'cueA'} x={x0 + 189} y={127} w={33} title="Level" value={f2(n ? c.level : m.cueLevel)} bar={lvl(n ? c.level : m.cueLevel)} />
      </g>
    )
  }
  return (
    <g>
      {rows.map(([t, y, h], k) => (
        <g key={t} data-screen-btn={`mon-side-${k + 1}`} role="button" className="dm7-s-hit" onClick={() => open(k)}>
          <rect x={2} y={y} width={12} height={h} rx={0.8} className="dm7-s-taboff" />
          <text transform={`translate(10.2 ${y + h / 2}) rotate(-90)`} className="dm7-s-t4 is-bold is-dim">{t}</text>
        </g>
      ))}
      {monBox('A', 30)}
      {monBox('B', 258)}
      <rect x={487} y={37} width={49} height={52} rx={1.5} className="dm7-s-group" />
      <text x={511.5} y={45} className="dm7-s-t5 is-bold">Dimmer</text>
      <Check id="mon-ov-dim-a" x={490} y={50} w={21} h={13} text="DIM A" cls="t4" on={m.dim} onClick={() => edit((d) => { d.monitor.dim = !m.dim })} />
      <Check id="mon-ov-dim-b" x={512} y={50} w={21} h={13} text="DIM B" cls="t4" on={m.dimB} onClick={() => edit((d) => { d.monitor.dimB = !m.dimB })} />
      <Num s={s} edit={edit} id="mon-ov-dimlevel" tt="f:monitor.dimLevel" x={492} y={67} w={40} title="Dimmer" value={f2(m.dimLevel)} bar={lvl(m.dimLevel)} />
      {cueBox('A', 30)}
      {cueBox('B', 258)}
      <rect x={487} y={97} width={49} height={52} rx={1.5} className="dm7-s-group" />
      <Btn id="mon-ov-phones" x={491} y={100} w={41} h={15} text="PHONES" cls="t5" onClick={openPhones} />
      <text x={511.5} y={124} className="dm7-s-t4 is-bold">Select</text>
      <Btn id="mon-ov-phsel" x={491} y={128} w={41} h={15} text={`MONITOR ${monitorSel(s)}`} cls="t4" onClick={() => edit((d) => selectMonitor(d, monitorSel(d as Dm7State) === 'A' ? 'B' : 'A'))} />
      <rect x={30} y={157} width={506} height={37} rx={1.5} className="dm7-s-group" />
      <text x={36} y={178} className="dm7-s-t5 is-bold is-left">OSCILLATOR</text>
      <text x={110} y={164} className="dm7-s-t4 is-bold">Mode</text>
      <Btn id="mon-ov-osc-mode" x={84} y={167} w={53} h={16} text={OSC_MODES.find((x) => x[0] === m.osc.type)?.[1] ?? 'Sine Wave'} cls="t5"
        onClick={() => edit((d) => { const at = OSC_MODES.findIndex((x) => x[0] === d.monitor.osc.type); d.monitor.osc.type = OSC_MODES[(at + 1) % OSC_MODES.length][0] })} />
      <Num s={s} edit={edit} id="mon-ov-osc-level" tt="f:monitor.osc.level" x={147} y={171} w={33} title="Level" value={f2(m.osc.level)} bar={lvl(m.osc.level)} />
      <rect x={191} y={160} width={20} height={32} rx={1} className="dm7-s-black" />
      <Meter x={198} y={163} w={5} h={26} pick={(mm) => mm.osc[0]} />
      <Check id="mon-ov-osc-out" x={494} y={166} w={36} h={20} text="Output" cls="t5" on={m.osc.on} onClick={() => edit((d) => { d.monitor.osc.on = !m.osc.on })} />
      <rect x={30} y={200} width={106} height={40} rx={1.5} className="dm7-s-group" />
      <Btn id="mon-ov-tb-in" x={38} y={204} w={40} h={16} text={portName(m.talkback.src, true)} cls="t5"
        onClick={() => edit((d) => { d.monitor.talkback.src = (d.monitor.talkback.src + 1) % 33 })} />
      <text x={38} y={232} className="dm7-s-t4 is-bold is-left">Input to TB</text>
      <Num s={s} edit={edit} id="mon-ov-tb-gain" tt="f:monitor.talkback.gain" x={84} y={204} w={30} title="A.Gain" value={`${m.talkback.gain}`} bar={(m.talkback.gain + 6) / 72} />
      <Meter x={122} y={204} w={5} h={32} pick={(mm) => mm.talk[0]} />
      <rect x={142} y={200} width={106} height={40} rx={1.5} className="dm7-s-group" />
      <Btn id="mon-ov-tb-comm" x={150} y={204} w={40} h={16} text={portName(m.comm.src, false)} cls="t5" onClick={() => edit((d) => { d.monitor.comm.src = (d.monitor.comm.src + 1) % 33 })} />
      <text x={150} y={232} className="dm7-s-t4 is-bold is-left">COMM Input</text>
      <Num s={s} edit={edit} id="mon-ov-comm-gain" tt="f:monitor.comm.gain" x={196} y={204} w={30} title="A.Gain" value={`${m.comm.gain}`} bar={(m.comm.gain + 6) / 72} />
      <Meter x={234} y={204} w={5} h={32} pick={(mm) => mm.talk[1]} />
      <rect x={254} y={200} width={282} height={40} rx={1.5} className="dm7-s-group" />
      <text x={378} y={208} className="dm7-s-t5 is-bold">Talk Groups</text>
      {range(8).map((k) => <Check key={k} id={`mon-ov-tg-${k + 1}`} x={264 + k * 28} y={212} w={26.5} h={18} text={`${k + 1}`} cls="t5" on={k === m.talkback.group} onClick={() => edit((d) => selectTalkGroup(d, k))} />)}
      <Check id="mon-ov-talk" x={494} y={212} w={36} h={18} text="Talk" cls="t5" on={s.ui.talkback} onClick={() => edit((d) => { d.ui.talkback = !d.ui.talkback })} />
    </g>
  )
}

export function MonitorPage({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [detail, setDetail] = useState(false)
  const [phones, setPhones] = useState(false)
  if (phones) return <Phones s={s} edit={edit} onClose={() => setPhones(false)} />
  if (!detail) return <MonitorOverview s={s} edit={edit} openPhones={() => setPhones(true)} open={(k) => { setDetail(true); edit((d) => setTab(d, k)) }} />
  return <MonitorDetail s={s} edit={edit} />
}

/** PHONES screen (RM p.235-236). */
function Phones({ s, edit, onClose }: { s: Dm7State; edit: Edit; onClose: () => void }) {
  const m = s.monitor
  const sel = monitorSel(s)
  const point = (pre: boolean) => (pre ? 'Pre Delay' : 'Post Delay')
  return (
    <Sheet id="phones" title="PHONES" onClose={onClose}>
      {(['A', 'B'] as const).map((id, k) => {
        const y = 40 + k * 100
        const p = m.ph[k]
        const flip = (key: 'link' | 'cue' | 'comm' | 'center' | 'monPre' | 'cuePre') => edit((d) => { d.monitor.ph[k][key] = !p[key] })
        const lc = id.toLowerCase()
        return (
          <g key={id}>
            <rect x={20} y={y} width={280} height={94} rx={1.5} className="dm7-s-group" />
            <text x={60} y={y + 14} className="dm7-s-t5 is-bold">{`MONITOR ${id}`}</text>
            <Check id={`ph-${lc}-link`} x={32} y={y + 60} w={60} h={24} text="Phones Level Link" on={p.link} cls="t3" onClick={() => flip('link')} />
            <Check id={`ph-${lc}-center`} x={118} y={y + 8} w={60} h={22} text="Center CH" on={p.center} cls="t4" onClick={() => flip('center')} />
            <Check id={`ph-${lc}-cue`} x={118} y={y + 36} w={60} h={22} text="CUE Interrupt" on={p.cue} cls="t4" onClick={() => flip('cue')} />
            <Check id={`ph-${lc}-comm`} x={118} y={y + 62} w={60} h={22} text="COMM Interrupt" on={p.comm} cls="t4" onClick={() => flip('comm')} />
            <rect x={200} y={y + 4} width={90} height={86} rx={1.5} className="dm7-s-bar" />
            <text x={245} y={y + 13} className="dm7-s-t4 is-bold">Point</text>
            <text x={245} y={y + 22} className="dm7-s-t4 is-bold">Monitor</text>
            <Btn id={`ph-${lc}-monpt`} x={212} y={y + 25} w={66} h={20} text={point(p.monPre)} cls="t5" onClick={() => flip('monPre')} />
            <text x={245} y={y + 56} className="dm7-s-t4 is-bold">CUE</text>
            <Btn id={`ph-${lc}-cuept`} x={212} y={y + 59} w={66} h={20} text={point(p.cuePre)} cls="t5" onClick={() => flip('cuePre')} />
            <path d={`M302 ${y + 47}H326V${k ? 190 : 84}`} className={sel === id ? 'dm7-s-line' : 'dm7-s-line is-dim'} />
          </g>
        )
      })}
      <rect x={316} y={84} width={208} height={106} rx={1.5} className="dm7-s-group" />
      <text x={352} y={98} className="dm7-s-t5 is-bold">PHONES OUT</text>
      <text x={352} y={116} className="dm7-s-t4 is-bold">Select</text>
      <Btn id="ph-select" x={322} y={120} w={60} h={20} text={`MONITOR ${sel}`} cls="t5" onClick={() => edit((d) => selectMonitor(d, sel === 'A' ? 'B' : 'A'))} />
      <Num s={s} edit={edit} id="ph-level" tt="f:monitor.phones" x={326} y={150} w={52} h={24} title="PHONES" value={f2(m.phones)} bar={lvl(m.phones)} />
      <rect x={392} y={90} width={124} height={94} rx={1.5} className="dm7-s-bar" />
      <text x={454} y={100} className="dm7-s-t4 is-bold">Insert</text>
      {['L', 'R'].map((t, n) => (
        <g key={t}>
          <text x={402} y={118 + n * 25} className="dm7-s-t5 is-bold">{t}</text>
          <InsertBtn s={s} edit={edit} id={`ph-ins-${t.toLowerCase()}`} at={6 + n} x={412} y={105 + n * 25} w={96} h={20} />
        </g>
      ))}
      <Check id="ph-ins-on" x={412} y={157} w={96} h={20} text="ON" on={m.phIns} cls="t5" onClick={() => edit((d) => { d.monitor.phIns = !m.phIns })} />
    </Sheet>
  )
}

function MonitorDetail({ s, edit }: { s: Dm7State; edit: Edit }) {
  return (
    <g>
      <Tabs tabs={SCREENS.monitor.tabs} tab={s.ui.tab} onTab={(k) => edit((d) => setTab(d, k))} />
      <MonitorTab s={s} edit={edit} />
    </g>
  )
}

/** MONITOR › CUE (RM p.232-233): Fader CUE Release, Backstop PFL, SOLO on the left; a CUE A and a CUE B row, each with
 * Active CUE, Clear CUE, the Input / DCA / Output cue points with their trims, Mix/Last CUE, meter, Insert, Out Mode,
 * Output, Level and Output Patch. CUE Settings opens each channel's destination (CUE A, CUE B, A+B). */
function CueScreen({ s, edit }: { s: Dm7State; edit: Edit }) {
  const m = s.monitor
  const [settings, setSettings] = useState(false)
  const cycle = <T,>(list: readonly T[], v: T) => list[(list.indexOf(v) + 1) % list.length]
  const [port, setPort] = useState<{ src: string; title: string } | null>(null)
  const [safe, setSafe] = useState(false)
  const setCue = (k: number, f: (c: Dm7State['monitor']['cues'][number]) => void) => edit((d) => {
    f(d.monitor.cues[k])
    // CUE A's own point is `cues[0].inPt`; `cuePost` is what older projects saved
    if (!k) d.monitor.cuePost = false
  })
  const active = cueKind(s)
  const row = (k: number, y: number) => {
    const c = m.cues[k]
    const id = k ? 'B' : 'A'
    const lit = active && (active === 'Input' ? (m.cueDest[s.ui.cue] ?? 'A').includes(id) : k === 0)
    const pt = (x: number, title: string, v: string, list: readonly string[], key: 'inPt' | 'dcaPt' | 'outPt', trim: ['inTrim' | 'dcaTrim' | 'outTrim', string], extra: ['followPan' | 'unity', string] | null) => (
      <g>
        <rect x={x} y={y} width={50} height={64} rx={1} className="dm7-s-group" />
        <text x={x + 25} y={y + 7} className="dm7-s-t4 is-bold">{title}</text>
        <Btn id={`cue-${id.toLowerCase()}-${key}`} x={x + 3} y={y + 9} w={44} h={14} text={key === 'inPt' && v.startsWith('PFL') ? `PFL ${POINT[v]}` : POINT[v] ?? v} cls="t3" onClick={() => setCue(k, (q) => { q[key] = cycle(list, v) })} />
        <Num s={s} edit={edit} id={`cue-${id.toLowerCase()}-${trim[0]}`} tt={`f:monitor.cues.${k}.${trim[0]}`} x={x + 6} y={y + 26} w={38} h={18} title={trim[1]} value={f2(c[trim[0]])} />
        {extra && <Check id={`cue-${id.toLowerCase()}-${extra[0]}`} x={x + 3} y={y + 47} w={44} h={14} text={extra[1]} on={c[extra[0]]} cls="t4" onClick={() => setCue(k, (q) => { q[extra[0]] = !q[extra[0]] })} />}
      </g>
    )
    return (
      <g key={id} data-cue-row={id}>
        <rect x={78} y={y - 4} width={458} height={95} rx={1.5} className="dm7-s-group" />
        <text x={100} y={y + 8} className="dm7-s-t5 is-bold">CUE</text>
        <text x={100} y={y + 20} className="dm7-s-t7 is-bold">{id}</text>
        <rect x={82} y={y + 38} width={38} height={22} rx={1} className="dm7-s-black" />
        <text x={101} y={y + 36} className="dm7-s-t3 is-bold">Active CUE</text>
        {['Input', 'DCA', 'Output'].map((t, j) => <text key={t} x={92} y={y + 45 + j * 6} className={lit && active === t ? 'dm7-s-t3 is-left is-bold' : 'dm7-s-t3 is-left is-dim'}>{`▪ ${t}`}</text>)}
        <Btn id={`cue-${id.toLowerCase()}-clear`} x={82} y={y + 66} w={38} h={18} text="Clear CUE" cls="t4" onClick={() => edit((d) => clearCue(d))} />
        {pt(124, 'Input', c.inPt, ['PFL PRE FILTER', 'PFL', 'AFL', 'POST PAN'], 'inPt', ['inTrim', 'PFL Trim'], ['followPan', 'Follow Pan'])}
        {pt(176, 'DCA', c.dcaPt, ['PRE PAN', 'POST PAN'], 'dcaPt', ['dcaTrim', 'DCA Trim'], ['unity', 'Unity'])}
        {pt(228, 'Output', c.outPt, ['PFL', 'AFL'], 'outPt', ['outTrim', 'PFL Trim'], null)}
        <rect x={124} y={y + 68} width={154} height={18} rx={1} className="dm7-s-group" />
        <text x={146} y={y + 80} className="dm7-s-t4 is-bold">Mode</text>
        <Check id={`cue-${id.toLowerCase()}-mix`} x={176} y={y + 70} w={50} h={14} text="Mix CUE" cls="t4" on={modeOf(s, k) === 'mix'} onClick={() => edit((d) => setMode(d, k, 'mix'))} />
        <Check id={`cue-${id.toLowerCase()}-last`} x={228} y={y + 70} w={48} h={14} text="Last CUE" cls="t4" on={modeOf(s, k) === 'last'} onClick={() => edit((d) => setMode(d, k, 'last'))} />
        <rect x={284} y={y} width={30} height={86} rx={1} className="dm7-s-black" />
        <Meter x={291} y={y + 6} w={5} h={74} pick={(mm) => (k ? mm.cueB : mm.cue)[0]} />
        <Meter x={302} y={y + 6} w={5} h={74} pick={(mm) => (k ? mm.cueB : mm.cue)[1]} />
        <rect x={320} y={y} width={50} height={86} rx={1} className="dm7-s-group" />
        <text x={345} y={y + 34} className="dm7-s-t3 is-bold">Out Mode</text>
        <Btn id={`cue-${id.toLowerCase()}-mode`} x={325} y={y + 38} w={40} h={16} text={c.mono ? 'MONO' : 'STEREO'} cls="t4" onClick={() => setCue(k, (q) => { q.mono = !q.mono })} />
        <Check id={`cue-${id.toLowerCase()}-out`} x={378} y={y} w={50} h={16} text="Output" cls="t5" on={c.out} onClick={() => setCue(k, (q) => { q.out = !q.out })} />
        <Btn id={`cue-${id.toLowerCase()}-down`} x={376} y={y + 22} w={10} h={14} text="-" cls="t5" onClick={() => edit((d) => stepCue(d, k, -1))} />
        <Num s={s} edit={edit} id={`cue-${id.toLowerCase()}-level`} tt={k ? 'f:monitor.cues.1.level' : 'cueA'} x={388} y={y + 20} w={28} title="Level" value={f2(k ? c.level : m.cueLevel)} bar={lvl(k ? c.level : m.cueLevel)} />
        <Btn id={`cue-${id.toLowerCase()}-up`} x={418} y={y + 22} w={10} h={14} text="+" cls="t5" onClick={() => edit((d) => stepCue(d, k, 1))} />
        <rect x={376} y={y + 44} width={54} height={42} rx={1} className="dm7-s-group" />
        <text x={403} y={y + 51} className="dm7-s-t3 is-bold">Output Patch</text>
        {['L', 'R'].map((lr, j) => {
          const ports = s.patch.outputs.flatMap((o, p) => (o === `cue${k ? 'B' : ''}${lr}` ? [OUTPUT_PORTS[p]] : []))
          return (
            <g key={lr}>
              <text x={380} y={y + 62 + j * 13} className="dm7-s-t3 is-bold is-left">{lr}</text>
              <Btn id={`cue-${id.toLowerCase()}-patch-${lr.toLowerCase()}`} x={386} y={y + 54 + j * 13} w={42} h={11} text={ports[0] ?? '---'} cls="t2" onClick={() => setPort({ src: `cue${k ? 'B' : ''}${lr}`, title: `CUE ${id} ${lr}` })} />
            </g>
          )
        })}
      </g>
    )
  }
  return (
    <g>
      <Btn id="cue-settings" x={4} y={50} w={68} h={18} text="CUE Settings" cls="t5" on={settings} onClick={() => setSettings(!settings)} />
      <rect x={4} y={72} width={68} height={58} rx={1.5} className="dm7-s-group" />
      <text x={38} y={81} className="dm7-s-t5 is-bold">Fader</text>
      <text x={38} y={89} className="dm7-s-t5 is-bold">CUE Release</text>
      <Check id="cue-release" x={14} y={93} w={48} h={14} text="ON" cls="t4" on={m.cueRelease} onClick={() => edit((d) => { d.monitor.cueRelease = !m.cueRelease })} />
      <Num s={s} edit={edit} id="cue-threshold" tt="f:monitor.cueThreshold" x={14} y={110} w={48} title="Threshold" value={f2(m.cueThreshold)} bar={lvl(m.cueThreshold)} />
      <rect x={4} y={134} width={68} height={36} rx={1.5} className="dm7-s-group" />
      <text x={38} y={144} className="dm7-s-t5 is-bold">Backstop PFL</text>
      <Check id="cue-backstop" x={14} y={150} w={48} h={15} text="ON" cls="t4" on={m.backstop} onClick={() => edit((d) => { d.monitor.backstop = !m.backstop })} />
      <rect x={4} y={174} width={68} height={62} rx={1.5} className="dm7-s-group" />
      <text x={38} y={184} className="dm7-s-t5 is-bold">SOLO</text>
      <Check id="cue-solo" x={14} y={188} w={48} h={14} text="ON" cls="t4" on={m.solo} onClick={() => edit((d) => { if (m.solo) d.monitor.solo = false; else request(d, 'solo') })} />
      <Btn id="cue-solosafe" x={14} y={206} w={48} h={14} text="SOLO Safe" cls="t4" on={m.soloSafe.some(Boolean)} onClick={() => setSafe(true)} />
      {row(0, 52)}
      {row(1, 150)}
      {port && <PortWindow s={s} edit={edit} src={port.src} title={port.title} onClose={() => setPort(null)} />}
      {safe && (
        <Sheet id="solosafe" title="SOLO Safe" onClose={() => setSafe(false)}>
          <AssignButtons prefix="solosafe" list={range(120).map((i) => [`${i + 1}`, `CH ${i + 1}`, m.soloSafe[i]])} cols={12} y={40} h={18.4} onTap={(k) => edit((d) => { d.monitor.soloSafe[k] = !m.soloSafe[k] })} />
          <Btn id="solosafe-clear" x={476} y={33} w={56} h={14} text="Clear All" cls="t4" onClick={() => edit((d) => { d.monitor.soloSafe.fill(false) })} />
        </Sheet>
      )}
      {settings && (
        <g data-cue-settings>
          <rect x={90} y={60} width={360} height={130} rx={2} className="dm7-s-win" />
          <text x={270} y={72} className="dm7-s-t6 is-bold">CUE Settings</text>
          <Btn id="cue-settings-close" x={436} y={62} w={12} h={10} text="×" cls="t6" onClick={() => setSettings(false)} />
          {range(12).map((j) => {
            const ch = Math.floor(s.ui.selected / 12) * 12 + j
            return (
              <g key={ch}>
                <text x={96 + (j % 2) * 176} y={88 + Math.floor(j / 2) * 15} className="dm7-s-t4 is-left is-bold">{`CH${ch + 1}`}</text>
                {CUE_DESTS.map(([v, t], q) => (
                  <Check key={v} id={ch === s.ui.selected ? `cue-dest-${v.toLowerCase()}` : `cue-dest-${ch + 1}-${v.toLowerCase()}`} x={124 + (j % 2) * 176 + q * 44} y={80 + Math.floor(j / 2) * 15} w={42} h={12} text={t} cls="t3"
                    on={m.cueDest[ch] === v} onClick={() => edit((d) => { d.monitor.cueDest[ch] = v })} />
                ))}
              </g>
            )
          })}
          <text x={96} y={182} className="dm7-s-t4 is-left is-bold">All</text>
          {CUE_DESTS.map(([v, t], q) => (
            <Btn key={v} id={`cue-all-${v.toLowerCase()}`} x={124 + q * 44} y={174} w={42} h={12} text={t} cls="t3" onClick={() => edit((d) => { d.monitor.cueDest.fill(v) })} />
          ))}
        </g>
      )}
    </g>
  )
}

/** CUE Settings destinations (RM MONITOR › CUE). */
const CUE_DESTS: [string, string][] = [['A', 'CUE A'], ['B', 'CUE B'], ['AB', 'A+B']]
/** Talkback Output jacks: OMNI OUT 1-16, AES/EBU OUT 1/2, 3/4. */
const TB_OUTS = [...Array.from({ length: 16 }, (_, k) => `${k + 1}`), 'AES1', 'AES2']

/** Assign buttons: [id, label, on]. */
function AssignButtons({ prefix, list, cols, y, h, onTap }: { prefix: string; list: [string, string, boolean][]; cols: number; y: number; h: number; onTap: (k: number) => void }) {
  const w = (W - 24) / cols
  return (
    <g>
      {list.map(([id, label, on], k) => (
        <Check key={id} id={`${prefix}-${id}`} x={12 + (k % cols) * w} y={y + 14 + Math.floor(k / cols) * h} w={w - 1.4} h={h - 1.4} text={label} on={on} cls="t4" onClick={() => onTap(k)} />
      ))}
    </g>
  )
}

/** PORT SELECT (RM p.234): the output ports that play `src`; a lit one is let go. */
function PortWindow({ s, edit, src, title, onClose }: { s: Dm7State; edit: Edit; src: string; title: string; onClose: () => void }) {
  return (
    <Sheet id="port" title={`PORT SELECT  ${title}`} onClose={onClose}>
      <AssignButtons prefix="port-sel" list={OUTPUT_PORTS.map((p, k) => [`${k + 1}`, p, s.patch.outputs[k] === src])} cols={10} y={26} h={21} onTap={(k) => edit((d) => { d.patch.outputs[k] = d.patch.outputs[k] === src ? 'off' : src })} />
    </Sheet>
  )
}

type Assign = { mixes: boolean[]; mtx: boolean[]; st: boolean; stb: boolean }
const OUT_LIST = (a: Assign): [string, string, boolean][] => [
  ...a.mixes.map((on, k): [string, string, boolean] => [`mix-${k + 1}`, `MX ${k + 1}`, on]), ...a.mtx.map((on, k): [string, string, boolean] => [`mtx-${k + 1}`, `MT ${k + 1}`, on]),
  ['st', 'ST A', a.st], ['stb', 'ST B', a.stb],
]
function flipOut(a: Assign, k: number): void {
  if (k < 48) a.mixes[k] = !a.mixes[k]
  else if (k < 60) a.mtx[k - 48] = !a.mtx[k - 48]
  else if (k === 60) a.st = !a.st
  else a.stb = !a.stb
}
const hz = (f: number) => (f >= 1000 ? `${(f / 1000).toFixed(2)}k` : f < 100 ? f.toFixed(1) : `${Math.round(f)}`)
const OSC_MODES: [string, string][] = [['sine', 'Sine Wave'], ['sine2', 'Sine Wave 2ch'], ['pink', 'Pink Noise'], ['burst', 'Burst Noise']]

/** MONITOR › OSCILLATOR (RM p.239-241). */
function Oscillator({ s, edit }: { s: Dm7State; edit: Edit }) {
  const o = s.monitor.osc
  const [tab, setTabNo] = useState(2)
  const set = (fn: (x: Dm7State['monitor']['osc']) => void) => edit((d) => { fn(d.monitor.osc) })
  const num = (id: string, x: number, y: number, title: string, value: string, bar?: number) => <Num key={id} s={s} edit={edit} id={`osc-${id}`} tt={`f:monitor.osc.${id}`} x={x} y={y} w={40} h={19} title={title} value={value} bar={bar} />
  const sine = (k: 0 | 1) => {
    const [f, l] = k ? (['freq2', 'level2'] as const) : (['freq', 'level'] as const)
    const y = o.type === 'sine2' ? 51 + k * 23 : 60
    return (
      <g key={k}>
        {o.type === 'sine2' && <text x={82} y={y + 12} className="dm7-s-t5 is-bold is-left">{k ? '2 (Even)' : '1 (Odd)'}</text>}
        {num(l, 124, y, 'Level', o[l].toFixed(2), (o[l] + 96) / 96)}
        {num(f, 170, y, 'Freq', hz(o[f]), Math.log10(o[f] / 20) / 3)}
        {[100, 1000, 10000].map((v) => <Check key={v} id={`osc-${f}-${v}`} x={220 + Math.log10(v / 100) * 46} y={y} w={44} h={19} text={v < 1000 ? '100Hz' : `${v / 1000}kHz`} on={o[f] === v} cls="t5" onClick={() => set((x) => { x[f] = v })} />)}
      </g>
    )
  }
  const TABS = ['CH1-60', 'CH61-120', 'Output', 'MONITOR']
  const used = [o.chs.slice(0, 60).some(Boolean), o.chs.slice(60).some(Boolean), OUT_LIST(o).some((x) => x[2]), o.mon]
  const from = tab * 60
  return (
    <g>
      {OSC_MODES.map(([id, t], k) => <Check key={id} id={`osc-${id}`} x={12} y={48 + k * 13} w={62} h={12} text={t} on={o.type === id} cls="t4" onClick={() => set((x) => { x.type = id })} />)}
      {o.type === 'sine' && sine(0)}
      {o.type === 'sine2' && <>{sine(0)}{sine(1)}</>}
      {(o.type === 'pink' || o.type === 'burst') && (
        <g>
          {num('level', 100, 53, 'Level', o.level.toFixed(2), (o.level + 96) / 96)}
          {num('hpf', 150, 53, 'HPF', hz(o.hpf), Math.log10(o.hpf / 20) / 3)}
          <Check id="osc-hpfon" x={150} y={75} w={40} h={13} text="HPF" on={o.hpfOn} cls="t4" onClick={() => set((x) => { x.hpfOn = !x.hpfOn })} />
          {num('lpf', 200, 53, 'LPF', hz(o.lpf), Math.log10(o.lpf / 20) / 3)}
          <Check id="osc-lpfon" x={200} y={75} w={40} h={13} text="LPF" on={o.lpfOn} cls="t4" onClick={() => set((x) => { x.lpfOn = !x.lpfOn })} />
          {o.type === 'burst' && num('width', 256, 53, 'WIDTH', `${o.width.toFixed(1)}s`, o.width / 10)}
          {o.type === 'burst' && num('interval', 306, 53, 'INTERVAL', `${o.interval.toFixed(0)}s`, o.interval / 30)}
        </g>
      )}
      <rect x={414} y={47} width={26} height={50} rx={1} className="dm7-s-black" />
      <Meter x={420} y={51} w={5} h={42} pick={(mm) => mm.osc[0]} />
      <Meter x={430} y={51} w={5} h={42} pick={(mm) => mm.osc[1]} />
      <Check id="osc-on" x={470} y={50} w={56} h={18} text="Output" on={o.on} cls="t5" onClick={() => set((x) => { x.on = !x.on })} />
      {TABS.map((t, k) => (
        <g key={t}>
          <Check id={`osc-tab-${k + 1}`} x={12 + k * 56} y={103} w={54} h={13} text={t} on={tab === k} cls="t4" onClick={() => setTabNo(k)} />
          {used[k] && <rect x={14 + k * 56} y={116.6} width={50} height={1.4} className="dm7-s-onbtn" />}
        </g>
      ))}
      <text x={W / 2} y={113} className="dm7-s-t5 is-bold">Assign</text>
      <Btn id="osc-clear" x={470} y={102} w={56} h={14} text="Clear All" cls="t4" onClick={() => edit((d) => clearOsc(d))} />
      {tab < 2 && <AssignButtons prefix="osc-ch" list={range(60).map((k) => [`${from + k + 1}`, `CH ${from + k + 1}`, o.chs[from + k]])} cols={12} y={108} h={23} onTap={(k) => set((x) => { x.chs[from + k] = !x.chs[from + k] })} />}
      {tab === 2 && <AssignButtons prefix="osc" list={OUT_LIST(o)} cols={12} y={108} h={19} onTap={(k) => set((x) => flipOut(x, k))} />}
      {tab === 3 && <AssignButtons prefix="osc" list={[['mon', 'MONITOR', o.mon]]} cols={6} y={108} h={23} onTap={() => set((x) => { x.mon = !x.mon })} />}
    </g>
  )
}

/** TALKBACK (the jack: a test voice, no microphone here), INPUT 1-32; COMM has none until one is chosen. */
const portName = (src: number, tb: boolean) => (src ? `INPUT ${src}` : tb ? 'TALKBACK' : '----')

/** MONITOR › TALKBACK (RM p.243-244). */
function Talkback({ s, edit }: { s: Dm7State; edit: Edit }) {
  const t = s.monitor.talkback
  const [outs, setOuts] = useState(false)
  useSelTap(s, t.bySel, (id) => {
    const m = /^(mix|mtx) (\d+)$/.exec(id)
    const k = m ? Number(m[2]) - 1 + (m[1] === 'mtx' ? 48 : 0) : id === 'st' ? 60 : id === 'mono' ? 61 : -1
    if (k >= 0) edit((d) => flipOut(d.monitor.talkback, k))
  })
  const input = (which: 'talkback' | 'comm', x0: number, title: string) => {
    const v = s.monitor[which]
    const p = which === 'comm' ? 'comm' : 'tb'
    const set = (fn: (x: TalkInput & { level: number }) => void) => edit((d) => { fn(d.monitor[which]) })
    return (
      <g key={which}>
        <rect x={x0} y={48} width={184} height={44} rx={1.5} className="dm7-s-group" />
        <text x={x0 + 4} y={57} className="dm7-s-t4 is-bold is-left">{title.split('|')[0]}</text>
        <text x={x0 + 4} y={64} className="dm7-s-t4 is-bold is-left">{title.split('|')[1]}</text>
        <Btn id={`${p}-src-down`} x={x0 + 3} y={72} w={12} h={14} text="◀" cls="t4" onClick={() => set((x) => { x.src = (x.src + 32) % 33 })} />
        <Btn id={`${p}-src-up`} x={x0 + 17} y={72} w={12} h={14} text="▶" cls="t4" onClick={() => set((x) => { x.src = (x.src + 1) % 33 })} />
        <rect x={x0 + 32} y={51} width={42} height={18} rx={0.8} className="dm7-s-field" />
        <text x={x0 + 53} y={62.6} className="dm7-s-t4 is-bold">{portName(v.src, which === 'talkback')}</text>
        <Num s={s} edit={edit} id={`${p}-gain`} tt={`f:monitor.${which}.gain`} x={x0 + 77} y={51} w={32} h={18} title="A.Gain" value={`${v.gain}`} bar={(v.gain + 6) / 72} />
        <Num s={s} edit={edit} id={`${p}-hpf`} tt={`f:monitor.${which}.hpf`} x={x0 + 112} y={51} w={32} h={18} title="Freq" value={hz(v.hpf)} bar={Math.log10(v.hpf / 20) / 3} />
        <Num s={s} edit={edit} id={`${p}-level`} tt={`f:monitor.${which}.level`} x={x0 + 147} y={51} w={26} h={18} title="Level" value={v.level.toFixed(0)} />
        <Check id={`${p}-48v`} x={x0 + 32} y={72} w={42} h={15} text="+48V" on={v.phantom} cls="t4" onClick={() => set((x) => { x.phantom = !x.phantom })} />
        <Check id={`${p}-gc`} x={x0 + 77} y={72} w={32} h={15} text="GC" on={v.gc} cls="t4" onClick={() => edit((d) => toggleTalkGc(d, which))} />
        <Check id={`${p}-hpfon`} x={x0 + 112} y={72} w={32} h={15} text="HPF" on={v.hpfOn} cls="t4" onClick={() => set((x) => { x.hpfOn = !x.hpfOn })} />
        {which === 'comm' && <Check id="comm-on" x={x0 + 147} y={72} w={26} h={15} text="ON" on={s.monitor.comm.on} cls="t4" onClick={() => edit((d) => { d.monitor.comm.on = !d.monitor.comm.on })} />}
        <Meter x={x0 + 176} y={52} w={4} h={36} pick={(mm) => mm.talk[which === 'comm' ? 1 : 0]} />
      </g>
    )
  }
  return (
    <g>
      {input('talkback', 8, 'Input|to TB')}
      {input('comm', 196, 'COMM|Input')}
      <rect x={8} y={95} width={272} height={20} rx={1.5} className="dm7-s-group" />
      <text x={12} y={107.6} className="dm7-s-t4 is-bold is-left">Talk Groups</text>
      {range(8).map((k) => <Check key={k} id={`tb-group-${k + 1}`} x={56 + k * 27.6} y={97.5} w={26} h={15} text={`${k + 1}`} on={t.group === k} cls="t5" onClick={() => edit((d) => selectTalkGroup(d, k))} />)}
      <text x={318} y={107.6} className="dm7-s-t4 is-bold">Dimmer for Buses</text>
      <Num s={s} edit={edit} id="tb-dim" tt="f:monitor.talkback.dim" x={350} y={95} w={30} h={20} title="Level" value={t.dim.toFixed(1)} bar={(t.dim + 96) / 96} />
      <Check id="tb-on" x={388} y={48} w={68} h={20} text="Talkback ON" on={s.ui.talkback} cls="t5" onClick={() => edit((d) => { d.ui.talkback = !d.ui.talkback })} />
      <text x={422} y={78} className="dm7-s-t4 is-bold">Talkback Out</text>
      <Btn id="tb-outs" x={388} y={81} w={42} h={15} text={t.outs.some(Boolean) ? TB_OUTS.filter((_, k) => t.outs[k]).slice(0, 3).join(' ') : '----'} on={outs} cls="t3" onClick={() => setOuts(!outs)} />
      <Check id="tb-outon" x={432} y={81} w={24} h={15} text="ON" on={t.outOn} cls="t4" onClick={() => edit((d) => { d.monitor.talkback.outOn = !t.outOn })} />
      <Check id="tb-bysel" x={466} y={48} w={62} h={20} text="Set by SEL" on={t.bySel} cls="t4" onClick={() => edit((d) => { d.monitor.talkback.bySel = !t.bySel })} />
      <Btn id="tb-clear" x={466} y={76} w={62} h={20} text="Clear All" cls="t4" onClick={() => edit((d) => clearTalkAssign(d))} />
      <text x={W / 2} y={124} className="dm7-s-t5 is-bold">Assign</text>
      <AssignButtons prefix="tb" list={OUT_LIST(t)} cols={12} y={114} h={18} onTap={(k) => edit((d) => flipOut(d.monitor.talkback, k))} />
      {outs && (
        <g data-tb-outs>
          <rect x={180} y={98} width={350} height={56} rx={2} className="dm7-s-win" />
          <text x={355} y={108} className="dm7-s-t5 is-bold">OUT PATCH</text>
          <Btn id="tb-outs-close" x={514} y={100} w={13} h={10} text="×" cls="t6" onClick={() => setOuts(false)} />
          {TB_OUTS.map((name, k) => <Check key={name} id={`tb-out-${k + 1}`} x={186 + (k % 9) * 38} y={113 + Math.floor(k / 9) * 19} w={36} h={17} text={name} cls="t4" on={!!t.outs[k]} onClick={() => edit((d) => { d.monitor.talkback.outs[k] = !t.outs[k] })} />)}
        </g>
      )}
    </g>
  )
}

function MonitorTab({ s, edit }: { s: Dm7State; edit: Edit }) {
  const tab = s.ui.tab
  if (tab === 1) return <CueScreen s={s} edit={edit} />
  if (tab === 2) return <Oscillator s={s} edit={edit} />
  if (tab === 3) return <Talkback s={s} edit={edit} />
  return <MonitorScreen s={s} edit={edit} />
}

/** The plug-in on a monitor or phones side: its rack, or a free one put there. `at`: 0-7, model/rack.ts MON_INSERTS. */
function InsertBtn({ s, edit, id, at, x, y, w, h }: { s: Dm7State; edit: Edit; id: string; at: number; x: number; y: number; w: number; h: number }) {
  const r = insertsOf(s, MON_INSERT0 + at)
  return <Btn id={id} x={x} y={y} w={w} h={h} text={r.length ? r.map((k) => s.rack.premium[k].type).join(' ').slice(0, 15) : 'Blank'} cls="t4" onClick={() => edit((d) => openInsert(d, MON_INSERT0 + at, 0))} />
}

/** MONITOR screen (RM p.226-228): a row for MONITOR A and B, between them Monitor Source Define, Dimmer, COMM and the PHONES level.
 * Not here: Dimmer on CUE and on TB, Source Select's Mix mode. */
function MonitorScreen({ s, edit }: { s: Dm7State; edit: Edit }) {
  const m = s.monitor
  const [port, setPort] = useState<{ src: string; title: string } | null>(null)
  const [define, setDefine] = useState(false)
  const [speaker, setSpeaker] = useState(false)
  const ctl = useCtlOnline()
  const sc = s.setup.delayScale
  const box = (x: number, y: number, w: number, h: number, title = '') => (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={1.5} className="dm7-s-group" />
      {title && <text x={x + w / 2} y={y + 8} className="dm7-s-t4 is-bold">{title}</text>}
    </g>
  )
  const row = (id: 'A' | 'B', y: number) => {
    const k = id === 'A' ? 0 : 1
    const o = m.mon[k]
    const p = `mon-${id.toLowerCase()}`
    const set = (f: (x: Dm7State['monitor']['mon'][number]) => void) => edit((d) => f(d.monitor.mon[k]))
    const src = monitorSource(s, id)
    const scaled = formatDelay(o.delay.ms, sc)
    return (
      <g key={id} data-monitor-row={id}>
        {box(4, y, 128, 76)}
        <Check id={p} x={8} y={y + 4} w={120} h={15} text={`MONITOR ${id}`} on={monitorSel(s) === id} cls="t6" onClick={() => edit((d) => selectMonitor(d, id))} />
        {range(8).map((n) => (
          <Check key={n} id={`${p}-src-${n + 1}`} x={8 + (n % 4) * 30.4} y={y + 23 + Math.floor(n / 4) * 25} w={28.8} h={23} text={`${n + 1}`} on={src === n} cls="t6"
            onClick={() => edit((d) => { if (k) d.monitor.srcB = n; else d.monitor.srcA = n })} />
        ))}
        {box(135, y, 56, 76, 'Delay')}
        {scaled && <text x={163} y={y + 15} className="dm7-s-t3 is-bold">{`${scaled} ${delayUnitLabel(sc)}`}</text>}
        <Num s={s} edit={edit} id={`${p}-delay`} tt={`f:monitor.mon.${k}.delay.ms`} x={139} y={y + 18} w={48} h={17} value={o.delay.ms.toFixed(1)} bar={o.delay.ms / 1000} />
        <Check id={`${p}-delay-on`} x={139} y={y + 38} w={48} h={15} text="ON" on={o.delay.on} cls="t5" onClick={() => set((x) => { x.delay.on = !x.delay.on })} />
        <Check id={`${p}-cueint`} x={139} y={y + 57} w={48} h={15} text="CUE Interrupt" on={o.cueInt} cls="t4" onClick={() => set((x) => { x.cueInt = !x.cueInt })} />
        {box(194, y, 62, 76, 'Out Mode')}
        <Btn id={`${p}-mode`} x={198} y={y + 18} w={54} h={17} text={OUT_MODES.find((x) => x[0] === o.mode)?.[1] ?? 'LCR'} cls={o.mode === 'DOWNMIX' ? 't3' : 't5'}
          onClick={() => set((x) => { x.mode = OUT_MODES[(OUT_MODES.findIndex((q) => q[0] === x.mode) + 1) % OUT_MODES.length][0] })} />
        <Check id={`${p}-center`} x={198} y={y + 38} w={54} h={15} text="Center CH" on={o.center} cls="t4" onClick={() => set((x) => { x.center = !x.center })} />
        <Check id={`${p}-comm`} x={198} y={y + 57} w={54} h={15} text="COMM Interrupt" on={o.comm} cls="t4" onClick={() => set((x) => { x.comm = !x.comm })} />
        <rect x={259} y={y} width={48} height={76} rx={1} className="dm7-s-black" />
        {['L', 'R', 'C'].map((t, n) => (
          <g key={t}>
            <Meter x={265 + n * 15} y={y + 5} w={6} h={61} pick={(mm) => mm.mons[k * 3 + n]} />
            <text x={268 + n * 15} y={y + 73} className="dm7-s-t3 is-bold">{t}</text>
          </g>
        ))}
        {box(310, y, 74, 76, 'Insert')}
        {['L', 'R', 'C'].map((t, n) => (
          <g key={t}>
            <text x={317} y={y + 20 + n * 15} className="dm7-s-t4 is-bold">{t}</text>
            <InsertBtn s={s} edit={edit} id={`${p}-ins-${t.toLowerCase()}`} at={k * 3 + n} x={323} y={y + 12 + n * 15} w={57} h={13} />
          </g>
        ))}
        <Check id={`${p}-ins-on`} x={323} y={y + 59} w={57} h={13} text="ON" on={o.insOn} cls="t5" onClick={() => set((x) => { x.insOn = !x.insOn })} />
        {box(387, y, 78, 76, 'Output Patch')}
        {['L', 'R', 'C'].map((t, n) => {
          const ports = s.patch.outputs.flatMap((q, j) => (q === `mon${id}${t}` ? [OUTPUT_PORTS[j]] : []))
          return (
            <g key={t}>
              <text x={394} y={y + 24 + n * 20} className="dm7-s-t4 is-bold">{t}</text>
              <Btn id={`${p}-patch-${t.toLowerCase()}`} x={400} y={y + 13 + n * 20} w={61} h={17} text={ports.length > 1 ? `${ports[0]} +` : ports[0] ?? '---'} cls="t3" onClick={() => setPort({ src: `mon${id}${t}`, title: `MONITOR ${id} ${t}` })} />
            </g>
          )
        })}
        {box(468, y, 68, 76)}
        <Check id={`${p}-out`} x={472} y={y + 4} w={60} h={20} text="Output" on={monitorOut(s, id)} cls="t6" onClick={() => edit((d) => toggleMonitorOut(d, id))} />
        {ctl
          // "When DM7 Control is connected: The display turns off, and the monitor level is adjusted using DM7 Control" (RM p.228 x)
          ? <rect data-screen-btn={`${p}-fader`} x={472} y={y + 28} width={60} height={24} rx={0.8} className="dm7-s-black" />
          : (
            <g>
              <Num s={s} edit={edit} id={`${p}-fader`} tt={k ? 'f:monitor.levelB' : 'f:monitor.level'} x={472} y={y + 28} w={60} h={24} title="Fader" value={f2(monitorLevel(s, id))} bar={lvl(monitorLevel(s, id))} />
              <Btn id={`${p}-level-down`} x={472} y={y + 56} w={29} h={16} text="-" cls="t6" onClick={() => edit((d) => stepMonitorLevel(d, -1, id))} />
              <Btn id={`${p}-level-up`} x={503} y={y + 56} w={29} h={16} text="+" cls="t6" onClick={() => edit((d) => stepMonitorLevel(d, 1, id))} />
            </g>
          )}
      </g>
    )
  }
  const phones = (n: number) => edit((d) => { d.monitor.phones = clamp(d.monitor.phones + n, -96, 10) })
  return (
    <g>
      {row('A', 47)}
      {row('B', 165)}
      {box(4, 126, 72, 36)}
      <Btn id="mon-define" x={8} y={134} w={64} h={20} text="Source Define" cls="t4" onClick={() => setDefine(true)} />
      {box(79, 126, 110, 36, 'Speaker Select')}
      {SPEAKERS.map((sp, k) => <Check key={sp} id={`mon-speaker-${sp.toLowerCase()}`} x={82 + k * 26} y={138} w={25} h={19} text={sp} on={m.speaker === sp} cls="t4" onClick={() => edit((d) => { d.monitor.speaker = sp })} />)}
      <Btn id="mon-speaker-setup" x={162} y={138} w={24} h={19} text="Setup" cls="t3" onClick={() => setSpeaker(true)} />
      {box(192, 126, 115, 36, 'Dimmer')}
      <Num s={s} edit={edit} id="mon-dimlevel" tt="f:monitor.dimLevel" x={195} y={137} w={42} h={21} title="Dimmer" value={f2(m.dimLevel)} bar={(m.dimLevel + 40) / 40} />
      {['A', 'B'].map((t, k) => <Check key={t} id={k ? 'mon-dim-b' : 'mon-dim'} x={240 + k * 33} y={138} w={31} h={19} text={`DIM ${t}`} on={k ? m.dimB : m.dim} cls="t5" onClick={() => edit((d) => { if (k) d.monitor.dimB = !m.dimB; else d.monitor.dim = !m.dim })} />)}
      {box(310, 126, 92, 36, 'COMM')}
      <Num s={s} edit={edit} id="mon-comm-level" tt="f:monitor.comm.level" x={316} y={137} w={40} h={21} title="Level" value={f2(m.comm.level)} bar={lvl(m.comm.level)} />
      <Check id="mon-comm-on" x={360} y={138} w={36} h={19} text="ON" on={m.comm.on} cls="t5" onClick={() => edit((d) => { d.monitor.comm.on = !m.comm.on })} />
      {box(405, 126, 131, 36, 'PHONES')}
      <Btn id="mon-phones-down" x={411} y={138} w={26} h={19} text="-" cls="t6" onClick={() => phones(-1)} />
      <Num s={s} edit={edit} id="mon-phones" tt="f:monitor.phones" x={440} y={137} w={60} h={21} title="Level" value={f2(m.phones)} bar={lvl(m.phones)} />
      <Btn id="mon-phones-up" x={503} y={138} w={26} h={19} text="+" cls="t6" onClick={() => phones(1)} />
      {port && <PortWindow s={s} edit={edit} src={port.src} title={port.title} onClose={() => setPort(null)} />}
      {define && <DefineWindow s={s} edit={edit} onClose={() => setDefine(false)} />}
      {speaker && <SpeakerWindow s={s} edit={edit} onClose={() => setSpeaker(false)} />}
    </g>
  )
}

/** Setup Speaker (RM p.228): the output ports of L, R and C for MAIN, ALT1 and ALT2. MAIN is where PATCH has MONITOR A. */
function SpeakerWindow({ s, edit, onClose }: { s: Dm7State; edit: Edit; onClose: () => void }) {
  const [at, setAt] = useState<[number, number] | null>(null)
  const { spk } = s.monitor
  const ports = (k: number, n: number) => (k ? (spk[k - 1][n] < 0 ? [] : [OUTPUT_PORTS[spk[k - 1][n]]]) : s.patch.outputs.flatMap((q, j) => (q === `monA${'LRC'[n]}` ? [OUTPUT_PORTS[j]] : [])))
  if (at) {
    const [k, n] = at
    const title = `${SPEAKERS[k]} ${'LRC'[n]}`
    if (!k) return <PortWindow s={s} edit={edit} src={`monA${'LRC'[n]}`} title={title} onClose={() => setAt(null)} />
    return (
      <Sheet id="port" title={`PORT SELECT  ${title}`} onClose={() => setAt(null)}>
        <AssignButtons prefix="port-sel" list={OUTPUT_PORTS.map((p, j) => [`${j + 1}`, p, spk[k - 1][n] === j])} cols={10} y={26} h={21} onTap={(j) => edit((d) => {
          const own = d.monitor.spk[k - 1]
          const was = own[n] === j
          own.forEach((x, i) => { if (x === j) own[i] = -1 })
          own[n] = was ? -1 : j
        })} />
      </Sheet>
    )
  }
  return (
    <Sheet id="speaker" title="SETUP SPEAKER" onClose={onClose}>
      {['L', 'R', 'C'].map((t, n) => <text key={t} x={200 + n * 110} y={56} className="dm7-s-t6 is-bold">{t}</text>)}
      {SPEAKERS.map((sp, k) => (
        <g key={sp}>
          <text x={90} y={84 + k * 44} className="dm7-s-t6 is-bold">{sp}</text>
          {[0, 1, 2].map((n) => { const l = ports(k, n); return <Btn key={n} id={`speaker-${sp.toLowerCase()}-${'lrc'[n]}`} x={150 + n * 110} y={68 + k * 44} w={100} h={28} text={l.length > 1 ? `${l[0]} +` : l[0] ?? '---'} cls="t5" onClick={() => setAt([k, n])} /> })}
        </g>
      ))}
    </Sheet>
  )
}

/** MONITOR SOURCE DEFINE screen (RM p.229): what DEFINE 1-8 sum. */
function DefineWindow({ s, edit, onClose }: { s: Dm7State; edit: Edit; onClose: () => void }) {
  const [n, setN] = useState(monitorSource(s))
  const def = s.monitor.defines[n] ?? []
  return (
    <Sheet id="define" title="MONITOR SOURCE DEFINE" onClose={onClose}>
      {range(8).map((k) => <Check key={k} id={`mon-src-${k + 1}`} x={8 + k * 52} y={38} w={50} h={20} text={`DEFINE ${k + 1}`} on={n === k} cls="t5" onClick={() => setN(k)} />)}
      <Btn id="mon-def-clear" x={W - 66} y={38} w={58} h={20} text="Clear All" cls="t5" onClick={() => edit((d) => clearDefine(d, n))} />
      {MONITOR_SOURCE_IDS.map((id, k) => <Check key={id} id={`mon-def-${id}`} x={8 + (k % 12) * 43.8} y={66 + Math.floor(k / 12) * 28} w={42} h={25} text={defineLabel(id)} on={!!def[k]} cls="t5" onClick={() => edit((d) => toggleDefineSource(d, n, id))} />)}
    </Sheet>
  )
}
