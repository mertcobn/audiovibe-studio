// The CH JOB (RM p.214-224) and MONITOR (p.225-244) screens inside the centre screen's window.
// 540 × 244 layout (parts.tsx).

import { clearDefine, monitorLevel, monitorOut, monitorSel, monitorSource, selectDefine, selectMonitor, stepMonitorLevel, toggleDefineSource, toggleMonitorOut } from '../../model/monitor'
import { useState } from 'react'
import { copyChannel, defaultChannels, moveChannel } from '../../model/chjob'
import { MONITOR_SOURCE_IDS, type Dm7State } from '../../model/state'
import { Btn, Check, H, Tabs, W, type Edit } from './parts'
import { Meter } from './Meter'
import { SCREENS, setTab } from './specs'

const GRID_Y = 64

/** 120 channel buttons, 20 a row. */
function ChannelGrid({ s, on, mark, onTap }: { s: Dm7State; on: (i: number) => boolean; mark?: (i: number) => boolean; onTap: (i: number) => void }) {
  return (
    <g>
      {s.channels.map((c, i) => (
        <g key={i}>
          <Check id={`job-ch-${i + 1}`} x={8 + (i % 20) * 26.2} y={GRID_Y + Math.floor(i / 20) * 14} w={25} h={13} text={`${i + 1} ${c.name}`} on={on(i)} onClick={() => onTap(i)} />
          {mark?.(i) && <rect x={8 + (i % 20) * 26.2} y={GRID_Y + Math.floor(i / 20) * 14} width={25} height={13} className="dm7-s-srcmark" pointerEvents="none" />}
        </g>
      ))}
    </g>
  )
}

function GroupRow({ prefix, labels, sel, onSel, lit }: { prefix: string; labels: string[]; sel: number; onSel: (k: number) => void; lit?: (k: number) => boolean }) {
  const w = Math.min(40, (W - 16) / labels.length)
  return (
    <g>
      {labels.map((l, k) => (
        <g key={l}>
          <Check id={`job-${prefix}-${k + 1}`} x={8 + k * w} y={48} w={w - 2} h={12} text={l} on={sel === k} cls="t4" onClick={() => onSel(k)} />
          {lit?.(k) && <rect x={8 + k * w} y={46.5} width={w - 2} height={1.2} className="dm7-s-orange" />}
        </g>
      ))}
    </g>
  )
}

function Jobs({ s, edit }: { s: Dm7State; edit: Edit }) {
  const tab = s.ui.tab
  const [g, setG] = useState(0)
  const [sel, setSel] = useState<number[]>([])
  const src = s.ui.selected
  const toggle = (i: number) => setSel(tab === 5 ? [i] : sel.includes(i) ? sel.filter((x) => x !== i) : [...sel, i])
  if (tab === 0) {
    return (
      <g>
        <GroupRow prefix="dca" labels={Array.from({ length: 24 }, (_, k) => `DCA${k + 1}`)} sel={g} onSel={setG} />
        <ChannelGrid s={s} on={(i) => s.channels[i].dca[g]} onTap={(i) => edit((d) => { d.channels[i].dca[g] = !d.channels[i].dca[g] })} />
      </g>
    )
  }
  if (tab === 1) {
    return (
      <g>
        <GroupRow prefix="mg" labels={Array.from({ length: 12 }, (_, k) => `MUTE ${k + 1}`)} sel={g} onSel={setG} lit={(k) => s.muteGroups[k]} />
        <ChannelGrid s={s} on={(i) => s.channels[i].muteGroups[g]} onTap={(i) => edit((d) => { d.channels[i].muteGroups[g] = !d.channels[i].muteGroups[g] })} />
        <text x={8} y={160} className="dm7-s-t4 is-left is-bold">MUTE GROUP MASTER</text>
        {s.muteGroups.map((on, k) => (
          <Check key={k} id={`job-mgmaster-${k + 1}`} x={8 + k * 43} y={164} w={41} h={14} text={`${k + 1}`} on={on} cls="t5" onClick={() => edit((d) => { d.muteGroups[k] = !on })} />
        ))}
      </g>
    )
  }
  if (tab === 2) {
    return (
      <g>
        <GroupRow prefix="link" labels={['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']} sel={g} onSel={setG} />
        <ChannelGrid s={s} on={(i) => s.channels[i].link === g + 1} onTap={(i) => edit((d) => { d.channels[i].link = d.channels[i].link === g + 1 ? 0 : g + 1 })} />
      </g>
    )
  }
  const title = ['', '', '', 'CH COPY', 'CH DEFAULT', 'CH MOVE'][tab]
  const run = () => {
    if (tab === 3) edit((d) => copyChannel(d, src, sel))
    else if (tab === 4) edit((d) => defaultChannels(d, sel))
    else if (sel.length) edit((d) => moveChannel(d, src, sel[0]))
    setSel([])
  }
  return (
    <g key={tab}>
      <text x={8} y={57} className="dm7-s-t5 is-left is-bold">{tab === 4 ? title : `${title}  Source: CH${src + 1} ${s.channels[src].name}`}</text>
      <ChannelGrid s={s} on={(i) => sel.includes(i)} mark={tab === 4 ? undefined : (i) => i === src} onTap={toggle} />
      <Btn id="job-run" x={W - 90} y={160} w={80} h={20} text={tab === 3 ? 'Copy' : tab === 4 ? 'Default' : 'Move'} cls="t6" on onClick={run} />
    </g>
  )
}

export function ChJobPage({ s, edit }: { s: Dm7State; edit: Edit }) {
  return <Jobs key={s.ui.tab} s={s} edit={edit} />
}

/** − value + */
function Stepper({ id, x, y, label, value, onStep }: { id: string; x: number; y: number; label: string; value: string; onStep: (n: number) => void }) {
  return (
    <g>
      <text x={x} y={y + 9} className="dm7-s-t5 is-left is-bold">{label}</text>
      <Btn id={`${id}-down`} x={x + 60} y={y} w={16} h={13} text="-" cls="t6" onClick={() => onStep(-1)} />
      <rect x={x + 78} y={y} width={50} height={13} className="dm7-s-field" />
      <text x={x + 103} y={y + 9.5} className="dm7-s-t5 is-bold">{value}</text>
      <Btn id={`${id}-up`} x={x + 130} y={y} w={16} h={13} text="+" cls="t6" onClick={() => onStep(1)} />
    </g>
  )
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const db = (v: number) => (v <= -138 ? '-∞' : `${v.toFixed(0)} dB`)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** A MONITOR SOURCE DEFINE button's label (RM MONITOR SOURCE DEFINE screen: MX 1…, MT 1…, ST A, ST B). */
const defineLabel = (id: string) => (id === 'stL' || id === 'stR' ? `ST A ${id.slice(-1)}` : id === 'stbL' || id === 'stbR' ? `ST B ${id.slice(-1)}` : id.startsWith('mix') ? `MX${id.slice(3)}` : `MT${id.slice(3)}`)

function AssignGrid({ prefix, mixes, st, onMix, onSt }: { prefix: string; mixes: boolean[]; st: boolean; onMix: (k: number) => void; onSt: () => void }) {
  return (
    <g>
      <Check id={`${prefix}-st`} x={8} y={140} w={40} h={12} text="ST" on={st} cls="t4" onClick={onSt} />
      {mixes.map((on, k) => (
        <Check key={k} id={`${prefix}-mix-${k + 1}`} x={52 + (k % 24) * 20} y={140 + Math.floor(k / 24) * 14} w={19} h={12} text={`${k + 1}`} on={on} onClick={() => onMix(k)} />
      ))}
    </g>
  )
}

const f2 = (v: number) => (v <= -138 ? '-∞' : v.toFixed(2))

/** A black value box: title over value, a level line under it (RM p.225 Fader / Level / Dimmer). */
function Val({ x, y, w, title, value, bar }: { x: number; y: number; w: number; title: string; value: string; bar?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={17} rx={0.8} className="dm7-s-black" />
      <text x={x + w / 2} y={y + 5.5} className="dm7-s-t4 is-bold">{title}</text>
      <text x={x + w / 2} y={y + 12.6} className="dm7-s-t7 is-bold">{value}</text>
      {bar !== undefined && <rect x={x + 2} y={y + 14.5} width={(w - 4) * bar} height={1.2} className="dm7-s-purple" />}
    </g>
  )
}

const lvl = (v: number) => Math.max(0, Math.min(1, (v + 96) / 106))

/** MONITOR screen as opened (RM p.225): MONITOR / CUE / OSCILLATOR / TALKBACK rows on one page; the side tab of a
 * row opens that row's own screen. */
function MonitorOverview({ s, edit, open }: { s: Dm7State; edit: Edit; open: (k: number) => void }) {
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
        <Meter x={x0 + 150} y={43} w={5} h={40} pick={(mm) => mm.mon[0]} />
        <Meter x={x0 + 168} y={43} w={5} h={40} pick={(mm) => mm.mon[1]} />
        <Check id={`mon-ov-${id.toLowerCase()}-out`} x={x0 + 187} y={40} w={35} h={20} text="Output" cls="t5" on={monitorOut(s, id)} onClick={() => edit((d) => toggleMonitorOut(d, id))} />
        <Val x={x0 + 189} y={66} w={33} title="Fader" value={f2(monitorLevel(s, id))} bar={lvl(monitorLevel(s, id))} />
      </g>
    )
  }
  const cueBox = (id: 'A' | 'B', x0: number) => {
    const live = id === 'A'
    return (
      <g key={id}>
        <rect x={x0} y={97} width={226} height={52} rx={1.5} className="dm7-s-group" />
        <text x={x0 + 20} y={104} className="dm7-s-t5 is-bold">CUE</text>
        <text x={x0 + 20} y={115} className="dm7-s-t10 is-bold">{id}</text>
        {(['Input|Pre Fader', 'DCA|Pre Pan', 'Output|AFL'] as const).map((t, k) => (
          <g key={t}>
            <rect x={x0 + 48 + k * 31.5} y={99} width={30.5} height={27} rx={0.8} className="dm7-s-black" />
            <text x={x0 + 63.2 + k * 31.5} y={105} className="dm7-s-t4 is-bold">{t.split('|')[0]}</text>
            <text x={x0 + 63.2 + k * 31.5} y={111} className="dm7-s-t4 is-bold">{t.split('|')[1]}</text>
            <text x={x0 + 63.2 + k * 31.5} y={117.5} className="dm7-s-t4 is-bold">{live ? f2(m.cueLevel) : '0.00'}</text>
          </g>
        ))}
        <rect x={x0 + 145} y={99} width={33} height={48} rx={1} className="dm7-s-black" />
        <Meter x={x0 + 153} y={103} w={5} h={40} pick={(mm) => (live ? mm.cue[0] : undefined)} />
        <Meter x={x0 + 164} y={103} w={5} h={40} pick={(mm) => (live ? mm.cue[1] : undefined)} />
        <Btn id={`cue-ov-${id.toLowerCase()}-clear`} x={x0 + 5} y={130} w={26} h={15} text="Clear CUE" cls="t4" onClick={live ? () => edit((d) => { d.ui.cue = -1; d.ui.cueOut = '' }) : undefined} />
        <Check id={`cue-ov-${id.toLowerCase()}-mix`} x={x0 + 48} y={130} w={46} h={15} text="Mix CUE" cls="t5" on={live && m.cueMode === 'mix'} onClick={() => { if (live) edit((d) => { d.monitor.cueMode = 'mix' }) }} />
        <Check id={`cue-ov-${id.toLowerCase()}-last`} x={x0 + 96} y={130} w={46} h={15} text="Last CUE" cls="t5" on={live && m.cueMode === 'last'} onClick={() => { if (live) edit((d) => { d.monitor.cueMode = 'last' }) }} />
        <Check id={`cue-ov-${id.toLowerCase()}-out`} x={x0 + 187} y={100} w={35} h={20} text="Output" cls="t5" on={live} onClick={() => {}} />
        <Val x={x0 + 189} y={127} w={33} title="Level" value={live ? f2(m.cueLevel) : '0.00'} bar={live ? lvl(m.cueLevel) : lvl(0)} />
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
      <Check id="mon-ov-dim-b" x={512} y={50} w={21} h={13} text="DIM B" cls="t4" on={m.dim} onClick={() => edit((d) => { d.monitor.dim = !m.dim })} />
      <Val x={492} y={67} w={40} title="Dimmer" value={f2(m.dimLevel)} bar={lvl(m.dimLevel)} />
      {cueBox('A', 30)}
      {cueBox('B', 258)}
      <rect x={487} y={97} width={49} height={52} rx={1.5} className="dm7-s-group" />
      <Btn id="mon-ov-phones" x={491} y={100} w={41} h={15} text="PHONES" cls="t5" />
      <text x={511.5} y={124} className="dm7-s-t4 is-bold">Select</text>
      <Btn id="mon-ov-phsel" x={491} y={128} w={41} h={15} text={`MONITOR ${monitorSel(s)}`} cls="t4" onClick={() => edit((d) => selectMonitor(d, monitorSel(d as Dm7State) === 'A' ? 'B' : 'A'))} />
      <rect x={30} y={157} width={506} height={37} rx={1.5} className="dm7-s-group" />
      <text x={36} y={178} className="dm7-s-t5 is-bold is-left">OSCILLATOR</text>
      <text x={110} y={164} className="dm7-s-t4 is-bold">Mode</text>
      <Btn id="mon-ov-osc-mode" x={84} y={167} w={53} h={16} text={m.osc.type === 'sine' ? 'Sine Wave' : 'Pink Noise'} cls="t5"
        onClick={() => edit((d) => { d.monitor.osc.type = d.monitor.osc.type === 'sine' ? 'pink' : 'sine' })} />
      <Val x={147} y={171} w={33} title="Level" value={f2(m.osc.level)} bar={lvl(m.osc.level)} />
      <rect x={191} y={160} width={20} height={32} rx={1} className="dm7-s-black" />
      <Meter x={198} y={163} w={5} h={26} pick={(mm) => (m.osc.on ? mm.mon[0] : undefined)} />
      <Check id="mon-ov-osc-out" x={494} y={166} w={36} h={20} text="Output" cls="t5" on={m.osc.on} onClick={() => edit((d) => { d.monitor.osc.on = !m.osc.on })} />
      <rect x={30} y={200} width={106} height={40} rx={1.5} className="dm7-s-group" />
      <Btn id="mon-ov-tb-in" x={38} y={204} w={40} h={16} text={m.talkback.src ? `INPUT ${m.talkback.src}` : '---'} cls="t5"
        onClick={() => edit((d) => { d.monitor.talkback.src = (d.monitor.talkback.src + 1) % 33 })} />
      <text x={38} y={232} className="dm7-s-t4 is-bold is-left">Input to TB</text>
      <rect x={142} y={200} width={106} height={40} rx={1.5} className="dm7-s-group" />
      <Btn id="mon-ov-tb-comm" x={150} y={204} w={40} h={16} text="---" cls="t5" />
      <text x={150} y={232} className="dm7-s-t4 is-bold is-left">COMM Input</text>
      <rect x={254} y={200} width={282} height={40} rx={1.5} className="dm7-s-group" />
      <text x={378} y={208} className="dm7-s-t5 is-bold">Talk Groups</text>
      {range(8).map((k) => <Check key={k} id={`mon-ov-tg-${k + 1}`} x={264 + k * 28} y={212} w={26.5} h={18} text={`${k + 1}`} cls="t5" on={k === 0} onClick={() => {}} />)}
      <Check id="mon-ov-talk" x={494} y={212} w={36} h={18} text="Talk" cls="t5" on={s.ui.talkback} onClick={() => edit((d) => { d.ui.talkback = !d.ui.talkback })} />
    </g>
  )
}

export function MonitorPage({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [detail, setDetail] = useState(false)
  if (!detail) return <MonitorOverview s={s} edit={edit} open={(k) => { setDetail(true); edit((d) => setTab(d, k)) }} />
  return <MonitorDetail s={s} edit={edit} />
}

function MonitorDetail({ s, edit }: { s: Dm7State; edit: Edit }) {
  return (
    <g>
      <Tabs tabs={SCREENS.monitor.tabs} tab={s.ui.tab} onTab={(k) => edit((d) => setTab(d, k))} />
      <MonitorTab s={s} edit={edit} />
    </g>
  )
}

/** CUE Settings destinations (RM MONITOR › CUE). */
const CUE_DESTS: [string, string][] = [['A', 'CUE A'], ['B', 'CUE B'], ['AB', 'A+B']]
/** Talkback Output jacks: OMNI OUT 1-16, AES/EBU OUT 1/2, 3/4. */
const TB_OUTS = [...Array.from({ length: 16 }, (_, k) => `${k + 1}`), 'AES1', 'AES2']

function MonitorTab({ s, edit }: { s: Dm7State; edit: Edit }) {
  const m = s.monitor
  const tab = s.ui.tab
  if (tab === 1) {
    return (
      <g>
        <text x={8} y={58} className="dm7-s-t5 is-left is-bold">CUE MODE</text>
        <Check id="cue-mix" x={70} y={50} w={50} h={13} text="MIX CUE" on={m.cueMode === 'mix'} cls="t4" onClick={() => edit((d) => { d.monitor.cueMode = 'mix' })} />
        <Check id="cue-last" x={124} y={50} w={50} h={13} text="LAST CUE" on={m.cueMode === 'last'} cls="t4" onClick={() => edit((d) => { d.monitor.cueMode = 'last' })} />
        <Check id="cue-pfl" x={70} y={68} w={50} h={13} text="PFL" on={!m.cuePost} cls="t4" onClick={() => edit((d) => { d.monitor.cuePost = false })} />
        <Check id="cue-post" x={124} y={68} w={50} h={13} text="AFL" on={m.cuePost} cls="t4" onClick={() => edit((d) => { d.monitor.cuePost = true })} />
        <Stepper id="cue-level" x={8} y={88} label="CUE LEVEL" value={db(m.cueLevel)} onStep={(n) => edit((d) => { d.monitor.cueLevel = clamp(d.monitor.cueLevel + n, -30, 10) })} />
        <text x={8} y={120} className="dm7-s-t5 is-left is-bold">{s.ui.cue >= 0 ? `CUE: CH${s.ui.cue + 1} ${s.channels[s.ui.cue].name}` : 'CUE: ----'}</text>
        <Btn id="cue-clear" x={160} y={111} w={60} h={13} text="CLEAR CUE" cls="t4" onClick={() => edit((d) => { d.ui.cue = -1; d.ui.cueOut = '' })} />
        <text x={8} y={148} className="dm7-s-t5 is-left is-bold">{`CUE SETTINGS  CH${s.ui.selected + 1}`}</text>
        {CUE_DESTS.map(([v, t], k) => (
          <Check key={v} id={`cue-dest-${v.toLowerCase()}`} x={100 + k * 44} y={140} w={42} h={13} text={t} cls="t4" on={m.cueDest[s.ui.selected] === v} onClick={() => edit((d) => { d.monitor.cueDest[d.ui.selected] = v })} />
        ))}
        <text x={8} y={170} className="dm7-s-t5 is-left is-bold">All</text>
        {CUE_DESTS.map(([v, t], k) => (
          <Btn key={v} id={`cue-all-${v.toLowerCase()}`} x={100 + k * 44} y={162} w={42} h={13} text={t} cls="t4" onClick={() => edit((d) => { d.monitor.cueDest.fill(v) })} />
        ))}
      </g>
    )
  }
  if (tab === 2) {
    const o = m.osc
    return (
      <g>
        <Check id="osc-on" x={8} y={50} w={50} h={14} text="OUTPUT" on={o.on} cls="t5" onClick={() => edit((d) => { d.monitor.osc.on = !o.on })} />
        <Check id="osc-sine" x={70} y={50} w={50} h={14} text="SINE WAVE" on={o.type === 'sine'} cls="t4" onClick={() => edit((d) => { d.monitor.osc.type = 'sine' })} />
        <Check id="osc-pink" x={124} y={50} w={50} h={14} text="PINK NOISE" on={o.type === 'pink'} cls="t4" onClick={() => edit((d) => { d.monitor.osc.type = 'pink' })} />
        <Stepper id="osc-freq" x={8} y={74} label="FREQ" value={o.freq >= 1000 ? `${(o.freq / 1000).toFixed(2)}k` : `${Math.round(o.freq)}`}
          onStep={(n) => edit((d) => { d.monitor.osc.freq = clamp(Math.round(d.monitor.osc.freq * Math.pow(2, n / 3)), 20, 20000) })} />
        <Stepper id="osc-level" x={8} y={94} label="LEVEL" value={db(o.level)} onStep={(n) => edit((d) => { d.monitor.osc.level = clamp(d.monitor.osc.level + n, -96, 0) })} />
        <text x={8} y={134} className="dm7-s-t4 is-left is-bold">ASSIGN</text>
        <AssignGrid prefix="osc" mixes={o.mixes} st={o.st} onSt={() => edit((d) => { d.monitor.osc.st = !o.st })} onMix={(k) => edit((d) => { d.monitor.osc.mixes[k] = !o.mixes[k] })} />
      </g>
    )
  }
  if (tab === 3) {
    const t = m.talkback
    return (
      <g>
        <Check id="tb-on" x={8} y={50} w={60} h={16} text="TALKBACK" on={s.ui.talkback} cls="t5" onClick={() => edit((d) => { d.ui.talkback = !d.ui.talkback })} />
        <Stepper id="tb-level" x={8} y={76} label="LEVEL" value={db(t.level)} onStep={(n) => edit((d) => { d.monitor.talkback.level = clamp(d.monitor.talkback.level + n, -60, 10) })} />
        <Stepper id="tb-src" x={8} y={100} label="INPUT" value={t.src ? `INPUT ${t.src}` : 'TALKBACK'} onStep={(n) => edit((d) => { d.monitor.talkback.src = clamp(d.monitor.talkback.src + n, 0, 32) })} />
        <text x={8} y={134} className="dm7-s-t4 is-left is-bold">ASSIGN</text>
        <text x={8} y={196} className="dm7-s-t4 is-left is-bold">OUTPUT</text>
        {TB_OUTS.map((name, k) => (
          <Check key={name} id={`tb-out-${k + 1}`} x={52 + k * 26} y={188} w={25} h={12} text={name} cls="t3" on={!!t.outs[k]} onClick={() => edit((d) => { d.monitor.talkback.outs[k] = !t.outs[k] })} />
        ))}
        <AssignGrid prefix="tb" mixes={t.mixes} st={t.st} onSt={() => edit((d) => { d.monitor.talkback.st = !t.st })} onMix={(k) => edit((d) => { d.monitor.talkback.mixes[k] = !t.mixes[k] })} />
      </g>
    )
  }
  const sel = monitorSel(s)
  const src = monitorSource(s)
  const def = m.defines[src] ?? []
  return (
    <g>
      <Check id="mon-a" x={8} y={48} w={30} h={12} text="A" on={sel === 'A'} cls="t5" onClick={() => edit((d) => selectMonitor(d, 'A'))} />
      <Check id="mon-b" x={40} y={48} w={30} h={12} text="B" on={sel === 'B'} cls="t5" onClick={() => edit((d) => selectMonitor(d, 'B'))} />
      <Check id="mon-out" x={76} y={48} w={44} h={12} text="Output" on={monitorOut(s)} cls="t4" onClick={() => edit((d) => toggleMonitorOut(d))} />
      <text x={130} y={57} className="dm7-s-t4 is-left is-bold">Source Select</text>
      {range(8).map((k) => (
        <Check key={k} id={`mon-src-${k + 1}`} x={186 + k * 18} y={48} w={17} h={12} text={`${k + 1}`} on={src === k} cls="t4" onClick={() => edit((d) => selectDefine(d, k))} />
      ))}
      <Btn id="mon-def-clear" x={W - 52} y={48} w={44} h={12} text="Clear All" cls="t3" onClick={() => edit((d) => clearDefine(d, monitorSource(d as Dm7State)))} />
      <text x={W - 150} y={57} className="dm7-s-t3 is-left is-gray">{`DEFINE ${src + 1}`}</text>
      {MONITOR_SOURCE_IDS.map((id, k) => {
        const row = k < 48 ? Math.floor(k / 24) : k < 60 ? 2 : 3
        const col = k < 48 ? k % 24 : k < 60 ? k - 48 : k - 60
        return <Check key={id} id={`mon-def-${id}`} x={8 + col * 21.6} y={64 + row * 13} w={20.6} h={12} text={defineLabel(id)} on={!!def[k]} cls="t2" onClick={() => edit((d) => toggleDefineSource(d, monitorSource(d as Dm7State), id))} />
      })}
      <Stepper id="mon-phones" x={8} y={124} label="PHONES" value={db(m.phones)} onStep={(n) => edit((d) => { d.monitor.phones = clamp(d.monitor.phones + n, -96, 10) })} />
      <Stepper id="mon-level" x={8} y={142} label={`MONITOR ${sel}`} value={db(monitorLevel(s))} onStep={(n) => edit((d) => stepMonitorLevel(d, n))} />
      <Check id="mon-dim" x={170} y={124} w={50} h={14} text="DIMMER" on={m.dim} cls="t5" onClick={() => edit((d) => { d.monitor.dim = !m.dim })} />
      <Stepper id="mon-dimlevel" x={226} y={124} label="" value={db(m.dimLevel)} onStep={(n) => edit((d) => { d.monitor.dimLevel = clamp(d.monitor.dimLevel + n, -40, 0) })} />
      <Check id="mon-mono" x={170} y={142} w={50} h={14} text="MONO" on={m.mono} cls="t5" onClick={() => edit((d) => { d.monitor.mono = !m.mono })} />
    </g>
  )
}
