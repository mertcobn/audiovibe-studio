// The CH JOB (RM p.214-224) and MONITOR (p.225-244) screens inside the centre screen's window.
// 540 × 244 layout (parts.tsx).

import { useState } from 'react'
import { copyChannel, defaultChannels, moveChannel } from '../../model/chjob'
import { MIXES, type Dm7State } from '../../model/state'
import { Btn, Check, W, type Edit } from './parts'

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

const db = (v: number) => (v <= -138 ? '-∞' : `${v.toFixed(0)} dB`)
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const SOURCES = ['st', ...Array.from({ length: MIXES }, (_, k) => `mix${k + 1}`)]
const srcName = (v: string) => (v === 'st' ? 'STEREO' : `MIX ${v.slice(3)}`)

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

export function MonitorPage({ s, edit }: { s: Dm7State; edit: Edit }) {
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
        <AssignGrid prefix="tb" mixes={t.mixes} st={t.st} onSt={() => edit((d) => { d.monitor.talkback.st = !t.st })} onMix={(k) => edit((d) => { d.monitor.talkback.mixes[k] = !t.mixes[k] })} />
      </g>
    )
  }
  const i = SOURCES.indexOf(m.source)
  return (
    <g>
      <text x={8} y={58} className="dm7-s-t5 is-left is-bold">MONITOR SOURCE</text>
      <Btn id="mon-src-prev" x={100} y={49} w={16} h={13} text="◀" cls="t5" onClick={() => edit((d) => { d.monitor.source = SOURCES[(i + SOURCES.length - 1) % SOURCES.length] })} />
      <rect x={118} y={49} width={60} height={13} className="dm7-s-field" />
      <text x={148} y={58.5} className="dm7-s-t5 is-bold">{srcName(m.source)}</text>
      <Btn id="mon-src-next" x={180} y={49} w={16} h={13} text="▶" cls="t5" onClick={() => edit((d) => { d.monitor.source = SOURCES[(i + 1) % SOURCES.length] })} />
      <Stepper id="mon-phones" x={8} y={70} label="PHONES" value={db(m.phones)} onStep={(n) => edit((d) => { d.monitor.phones = clamp(d.monitor.phones + n, -96, 10) })} />
      <Stepper id="mon-level" x={8} y={88} label="MONITOR" value={db(m.level)} onStep={(n) => edit((d) => { d.monitor.level = clamp(d.monitor.level + n, -96, 10) })} />
      <Check id="mon-dim" x={8} y={110} w={50} h={14} text="DIMMER" on={m.dim} cls="t5" onClick={() => edit((d) => { d.monitor.dim = !m.dim })} />
      <Stepper id="mon-dimlevel" x={70} y={110} label="" value={db(m.dimLevel)} onStep={(n) => edit((d) => { d.monitor.dimLevel = clamp(d.monitor.dimLevel + n, -40, 0) })} />
      <Check id="mon-mono" x={8} y={130} w={50} h={14} text="MONO" on={m.mono} cls="t5" onClick={() => edit((d) => { d.monitor.mono = !m.mono })} />
    </g>
  )
}
