// The CH JOB (RM p.214-224) screens inside the centre screen's window.
// 540 × 244 layout (parts.tsx).

import { useState } from 'react'
import { copyChannel, defaultChannels, moveChannel } from '../../model/chjob'
import type { Dm7State } from '../../model/state'
import { Btn, Check, W, type Edit } from './parts'

const GRID_Y = 64

/** 120 channel buttons, 20 a row. */
function ChannelGrid({ s, on, mark, onTap, tag }: { s: Dm7State; on: (i: number) => boolean; mark?: (i: number) => boolean; onTap: (i: number) => void; tag?: (i: number) => string }) {
  return (
    <g>
      {s.channels.map((c, i) => (
        <g key={i}>
          <Check id={`job-ch-${i + 1}`} x={8 + (i % 20) * 26.2} y={GRID_Y + Math.floor(i / 20) * 14} w={25} h={13} text={`${i + 1} ${tag?.(i) ?? c.name}`} on={on(i)} onClick={() => onTap(i)} />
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
  if (tab === 2) return <LinkPage s={s} edit={edit} />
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

/** Link group names: one letter each (CH LINK SET p.220); A-Z then a-z for the 52 input groups. TODO(verify) the letters after Z */
export const linkName = (n: number) => (n <= 26 ? String.fromCharCode(64 + n) : String.fromCharCode(96 + n - 26))

/** CH LINK (RM p.219-220): Input / Output buttons, the link groups (52 input, 30 output; Channel Link p.339) and the channels in them. */
function LinkPage({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [g, setG] = useState(0)
  const [out, setOut] = useState(false)
  const n = out ? 30 : 52
  const groups = Array.from({ length: n }, (_, k) => linkName(k + 1))
  const buses = [...s.mixes.map((b, i) => ({ name: `MX${i + 1}`, link: b.link })), ...s.matrices.map((b, i) => ({ name: `MT${i + 1}`, link: b.link }))]
  return (
    <g>
      <GroupRow prefix="link" labels={groups} sel={Math.min(g, n - 1)} onSel={setG} />
      {out
        ? buses.map((b, i) => (
            <Check key={b.name} id={`job-out-${i + 1}`} x={8 + (i % 20) * 26.2} y={GRID_Y + Math.floor(i / 20) * 14} w={25} h={13} text={b.link ? `${b.name} ${linkName(b.link)}` : b.name} on={b.link === g + 1}
              onClick={() => edit((d) => { const t = i < 48 ? d.mixes[i] : d.matrices[i - 48]; t.link = t.link === g + 1 ? 0 : g + 1 })} />
          ))
        : <ChannelGrid s={s} tag={(i) => (s.channels[i].link ? linkName(s.channels[i].link) : s.channels[i].name)} on={(i) => s.channels[i].link === g + 1} onTap={(i) => edit((d) => { d.channels[i].link = d.channels[i].link === g + 1 ? 0 : g + 1 })} />}
      <Check id="job-link-input" x={8} y={160} w={60} h={18} text="INPUT" cls="t5" on={!out} onClick={() => { setOut(false); setG(Math.min(g, 51)) }} />
      <Check id="job-link-output" x={72} y={160} w={60} h={18} text="OUTPUT" cls="t5" on={out} onClick={() => { setOut(true); setG(Math.min(g, 29)) }} />
    </g>
  )
}

export function ChJobPage({ s, edit }: { s: Dm7State; edit: Edit }) {
  return <Jobs key={s.ui.tab} s={s} edit={edit} />
}
