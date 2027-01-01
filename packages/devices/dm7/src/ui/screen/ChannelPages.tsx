// The windows a channel's fields open from the SELECTED CHANNEL VIEW and the OVERVIEW (RM p.53-61, CH PARAMETER p.254-266,
// CH LIBRARY p.268): `ui.chWin` names the open one. 540 × 244 layout (parts.tsx).

import { useState } from 'react'
import type { Draft } from 'immer'
import { togglePair } from '../../model/chjob'
import { LIB_FOCUS, recallPreset } from '../../model/chlib'
import { DYN_TYPES, dynText, paramsOf } from '../../model/dynamics'
import { toggleGc } from '../../model/eq'
import { activeInputs, patchLabel, patchLabelB } from '../../model/patch'
import { DIRECT_POINTS, INSERT_POINTS, nextPoint, POINT_TEXT, ST_POINTS } from '../../model/sendPoint'
import { insertsOf } from '../../model/rack'
import { DELAY_UNITS, delayUnitLabel, formatDelay, FRAME_RATES } from '@audiovibe/cl5/model/delay'
import { ALL_BITS, CHANNELS, GAIN_MAX, GAIN_MIN, OFF_DB, type Channel, type Dm7State } from '../../model/state'
import { Btn, Check, Num, Sheet, W, type Edit } from './parts'
import { openPick, openScreen, OUTPUT_PORTS, PATCH_TAB, setTab } from './specs'
import { fmtDb, fmtPan, kbdOpen } from './touch'

export type ChWin = '' | 'input' | 'delay' | 'tostereo' | 'dout' | 'insert' | 'sends' | 'mixsends' | 'dyn1' | 'dyn2' | 'safe' | 'assign' | 'pair' | 'library'
const range = (n: number) => Array.from({ length: n }, (_, i) => i)

/** What the Input Select button reads: the port the channel plays. */
export const inputLabel = (s: Dm7State, ch: number, units: readonly number[]) =>
  s.patch.useB[ch] ? patchLabelB(s.patch.inputsB[ch]) : patchLabel(ch, units, activeInputs(s.patch)[ch])

/** An insert block of the channel: its processor in the Premium Rack, or a free rack put on the channel. */
export function openInsert(d: Draft<Dm7State>, ch: number, at: number): void {
  let r = insertsOf(d as Dm7State, ch)[at]
  if (r === undefined) {
    r = d.rack.premium.findIndex((p) => !p.type && (p.ch < 0 || p.ch === ch))
    if (r < 0) return
    d.rack.premium[r].ch = ch
  }
  d.ui.chWin = ''
  openScreen(d, 'rack')
  d.ui.top = r
}

type Props = { s: Dm7State; units: readonly number[]; edit: Edit; ch: number; c: Channel; set: (fn: (c: Draft<Channel>) => void) => void }

function InputWindow({ s, units, edit, ch, c, set }: Props) {
  const pick = (b: boolean) => edit((d) => { d.ui.chWin = ''; openScreen(d, 'patch'); d.ui.top = Math.max(0, Math.min(CHANNELS - 1, ch)); openPick(d, ch, b) })
  return (
    <g>
      {['A', 'B'].map((k, i) => (
        <g key={k}>
          <Check id={`cw-input-${k.toLowerCase()}`} x={40} y={60 + i * 44} w={70} h={30} text={`Input ${k}`} cls="t6" on={s.patch.useB[ch] === (i === 1)} onClick={() => edit((d) => { d.patch.useB[ch] = i === 1 })} />
          <Btn id={`cw-port-${k.toLowerCase()}`} x={116} y={60 + i * 44} w={90} h={30} text={i ? patchLabelB(s.patch.inputsB[ch]) : patchLabel(ch, units, s.patch.inputs[ch])} cls="t6" onClick={() => pick(i === 1)} />
        </g>
      ))}
      <Num s={s} edit={edit} id="cw-gain" tt="gain" x={270} y={60} w={90} h={30} title="A.Gain" value={`${c.gain}`} bar={(c.gain - GAIN_MIN) / (GAIN_MAX - GAIN_MIN)} />
      {/* GC on: the A.Gain where it was turned on (RM p.254) */}
      {c.gc && <path data-gc-mark d={`M${272 + 86 * ((c.gcRef - GAIN_MIN) / (GAIN_MAX - GAIN_MIN))} ${87.4}l-2.4 -3.4h4.8z`} className="dm7-s-gcmark" />}
      <Num s={s} edit={edit} id="cw-dgain" tt="dgain" x={270} y={104} w={90} h={30} title="D.Gain" value={c.dgain.toFixed(1)} />
      <Check id="cw-48v" x={374} y={60} w={50} h={30} text="+48V" cls="t6" on={c.phantom} onClick={() => set((x) => { x.phantom = !x.phantom })} />
      <Check id="cw-gc" x={430} y={60} w={50} h={30} text="GC" cls="t6" on={c.gc} onClick={() => set(toggleGc)} />
      <Check id="cw-phase" x={374} y={104} w={50} h={30} text="Φ" cls="t6" on={c.invert} onClick={() => set((x) => { x.invert = !x.invert })} />
      {/* GANG: a stereo pair only (RM p.255) */}
      {s.chPair[ch >> 1] && <Check id="cw-gang" x={430} y={104} w={50} h={30} text="GANG" cls="t6" on={s.chGang.gain[ch >> 1]} onClick={() => edit((d) => { d.chGang.gain[ch >> 1] = !d.chGang.gain[ch >> 1] })} />}
    </g>
  )
}

/** The 12 channels of the selected one's layer, one column each. */
function Twelve({ s, edit, ch, draw }: { s: Dm7State; edit: Edit; ch: number; draw: (i: number, x: number) => React.ReactNode }) {
  const from = Math.floor(ch / 12) * 12
  return (
    <g>
      {range(12).map((k) => {
        const i = from + k
        const x = 6 + k * 44.2
        return (
          <g key={i}>
            <Check id={`cw-ch-${i + 1}`} x={x} y={40} w={42.4} h={22} text={`${i + 1} ${s.channels[i].name}`} cls="t4" on={i === ch} onClick={() => edit((d) => { d.ui.selected = i })} />
            {draw(i, x)}
          </g>
        )
      })}
    </g>
  )
}

const DELAY_POINTS = ['PRE FILTER', 'PRE DYN1', 'PRE FADER', 'POST FADER']

/** Delay screen (RM p.260-261): DELAY SCALE popup, per channel ON, insert point and time (ms above, the scale below), GANG of a pair. */
function DelayWindow(p: Props) {
  const [scale, setScale] = useState(false)
  const sc = p.s.setup.delayScale
  return (
    <g>
      <Twelve {...p} draw={(i, x) => {
        const { delay } = p.s.channels[i]
        const other = formatDelay(delay.ms, sc)
        return (
          <g>
            <Check id={`cw-delay-on-${i + 1}`} x={x} y={66} w={42.4} h={18} text="ON" cls="t6" on={delay.on} onClick={() => p.edit((d) => { d.channels[i].delay.on = !delay.on })} />
            <Btn id={`cw-delay-point-${i + 1}`} x={x} y={88} w={42.4} h={18} text={POINT_TEXT[delay.point] ?? delay.point} cls="t3" onClick={() => p.edit((d) => { d.channels[i].delay.point = nextPoint(DELAY_POINTS, delay.point) })} />
            <Num s={p.s} edit={p.edit} id={`cw-delay-ms-${i + 1}`} tt={`f:channels.${i}.delay.ms`} x={x} y={110} w={42.4} h={30} title="ms" value={delay.ms.toFixed(1)} bar={delay.ms / 1000} />
            {other && <text x={x + 21.2} y={150} className="dm7-s-t4 is-bold">{`${other} ${delayUnitLabel(sc)}`}</text>}
            {i % 2 === 0 && p.s.chPair[i >> 1] && (
              <Check id={`cw-delay-gang-${i + 1}`} x={x + 22} y={160} w={42.4} h={16} text="GANG" cls="t4" on={p.s.chGang.delay[i >> 1]} onClick={() => p.edit((d) => { d.chGang.delay[i >> 1] = !d.chGang.delay[i >> 1] })} />
            )}
          </g>
        )
      }} />
      <Btn id="cw-delay-scale" x={6} y={200} w={90} h={20} text={`DELAY SCALE ${delayUnitLabel(sc)}`} cls="t4" onClick={() => setScale(true)} />
      {scale && (
        <g data-sheet="delay-scale">
          <rect x={120} y={60} width={300} height={130} rx={2} className="dm7-s-win" />
          <text x={270} y={74} className="dm7-s-t6 is-bold">DELAY SCALE</text>
          <Btn id="delay-scale-close" x={404} y={62} w={14} h={10} text="×" cls="t6" onClick={() => setScale(false)} />
          {DELAY_UNITS.map((u, k) => <Check key={u} id={`delay-scale-${u}`} x={130 + k * 57} y={84} w={53} h={22} text={u} cls="t6" on={sc.unit === u} onClick={() => p.edit((d) => { d.setup.delayScale.unit = u })} />)}
          {sc.unit === 'frame' && FRAME_RATES.map((r, k) => <Check key={r} id={`delay-rate-${r}`} x={130 + k * 47.5} y={116} w={44} h={20} text={r} cls="t5" on={sc.frameRate === r} onClick={() => p.edit((d) => { d.setup.delayScale.frameRate = r })} />)}
        </g>
      )}
    </g>
  )
}

/** To Stereo screen (RM p.264-265, ST Mode and LCR Mode p.330): ST/LCR mode, TO ST A, TO ST B, TO ST PAN and, in LCR mode, CSR. */
function ToStereoWindow({ s, edit, ch, c, set }: Props) {
  return (
    <g>
      <Check id="cw-st-mode" x={40} y={56} w={50} h={28} text="ST" cls="t7" on={!c.lcr} onClick={() => set((x) => { x.lcr = false })} />
      <Check id="cw-lcr-mode" x={94} y={56} w={50} h={28} text="LCR" cls="t7" on={c.lcr} onClick={() => set((x) => { x.lcr = true })} />
      {/* LCR: STEREO A and STEREO B switch on/off together (p.330) */}
      <Check id="cw-to-sta" x={40} y={100} w={104} h={28} text="TO ST A" cls="t7" on={c.toStereo} onClick={() => set((x) => { x.toStereo = !x.toStereo; if (x.lcr) x.toStereoB = x.toStereo })} />
      <Check id="cw-to-stb" x={40} y={134} w={104} h={28} text="TO ST B" cls="t7" on={c.lcr ? c.toStereo : c.toStereoB} onClick={() => set((x) => { if (x.lcr) { x.toStereo = !x.toStereo; x.toStereoB = x.toStereo } else x.toStereoB = !x.toStereoB })} />
      <Num s={s} edit={edit} id="cw-to-pan" tt="pan" x={200} y={100} w={90} h={30} title="TO ST PAN" value={fmtPan(c.pan)} bar={(c.pan + 63) / 126} />
      {c.lcr && <Num s={s} edit={edit} id="cw-csr" tt={`f:channels.${ch}.csr`} x={310} y={100} w={90} h={30} title="CSR" value={`${c.csr}%`} bar={c.csr / 100} />}
    </g>
  )
}

function DirectWindow(p: Props) {
  return (
    <Twelve {...p} draw={(i, x) => {
      const { direct } = p.s.channels[i]
      const port = p.s.patch.outputs.indexOf(`ch${i + 1}`)
      return (
        <g>
          <Check id={`cw-dout-on-${i + 1}`} x={x} y={74} w={42.4} h={22} text="ON" cls="t6" on={direct.on} onClick={() => p.edit((d) => { d.channels[i].direct.on = !direct.on })} />
          <Btn id={`cw-dout-port-${i + 1}`} x={x} y={102} w={42.4} h={22} text={port < 0 ? '----' : OUTPUT_PORTS[port]} cls="t3" onClick={() => p.edit((d) => { d.ui.chWin = ''; openScreen(d, 'patch'); setTab(d, PATCH_TAB.outputPort); d.ui.top = Math.max(0, port) })} />
          <Btn id={`cw-dout-point-${i + 1}`} x={x} y={130} w={42.4} h={22} text={POINT_TEXT[direct.point] ?? direct.point} cls="t4" onClick={() => p.edit((d) => { d.channels[i].direct.point = nextPoint(DIRECT_POINTS, direct.point) })} />
          {/* FOLLOW (RM p.258): what the points before the fader take all the same */}
          {([['fader', 'FADER'], ['on', 'ON'], ['dca', 'DCA']] as const).map(([k, t], j) => (
            <Check key={k} id={`cw-dout-f${k}-${i + 1}`} x={x} y={158 + j * 14} w={42.4} h={12.6} text={t} cls="t4" on={direct.follow[k]} onClick={() => p.edit((d) => { d.channels[i].direct.follow[k] = !direct.follow[k] })} />
          ))}
          <Num s={p.s} edit={p.edit} id={`cw-dout-level-${i + 1}`} tt={`f:channels.${i}.direct.level`} x={x} y={204} w={42.4} h={30} title="Level" value={fmtDb(direct.level)} />
        </g>
      )
    }} />
  )
}

function InsertWindow({ s, edit, ch, c, set }: Props) {
  const on = insertsOf(s, ch)
  return (
    <g>
      <text x={51} y={52} className="dm7-s-t5 is-bold">Insert Point</text>
      <Btn id="cw-ins-point" x={24} y={56} w={54} h={24} text={POINT_TEXT[c.insPt] ?? c.insPt} cls="t6" onClick={() => set((x) => { x.insPt = nextPoint(INSERT_POINTS, x.insPt) })} />
      <Check id="cw-ins-on" x={24} y={90} w={54} h={34} text="ON" cls="t7" on={c.insOn} onClick={() => set((x) => { x.insOn = !x.insOn })} />
      {range(4).map((k) => (
        <g key={k}>
          <text x={145 + k * 106} y={82} className="dm7-s-t7 is-bold">{'ABCD'[k]}</text>
          <Btn id={`cw-ins-${'abcd'[k]}`} x={98 + k * 106} y={90} w={96} h={34} text={on[k] === undefined ? '----' : s.rack.premium[on[k]].type} cls="t6" onClick={() => edit((d) => openInsert(d, ch, k))} />
        </g>
      ))}
    </g>
  )
}

function SendWindow({ s, edit, ch, c }: Props) {
  return (
    <g>
      {range(60).map((k) => {
        const mtx = k >= 48
        const n = mtx ? k - 48 : k
        const list = mtx ? 'mtx' : 'sends'
        const send = c[list][n]
        const [x, y] = [5 + (k % 12) * 44.3, 34 + Math.floor(k / 12) * 41.6]
        const id = `${mtx ? 'mt' : 'mx'}${n + 1}`
        return (
          <g key={k}>
            <text x={x + 2} y={y + 7} className="dm7-s-t4 is-left is-bold">{id.toUpperCase()}</text>
            <Num s={s} edit={edit} id={`cw-send-${id}`} tt={mtx ? `f:channels.${ch}.mtx.${n}.level` : `send${n}`} x={x} y={y + 9} w={42.6} h={14} value={fmtDb(send.level)} bar={send.level <= OFF_DB ? 0 : (send.level + 60) / 70} />
            <Check id={`cw-send-on-${id}`} x={x} y={y + 24.4} w={20.6} h={13} text="ON" cls="t4" on={send.on} onClick={() => edit((d) => { d.channels[ch][list][n].on = !send.on })} />
            <Check id={`cw-send-pre-${id}`} x={x + 22} y={y + 24.4} w={20.6} h={13} text="PRE" cls="t4" on={send.pre} onClick={() => edit((d) => { d.channels[ch][list][n].pre = !send.pre })} />
          </g>
        )
      })}
    </g>
  )
}

/** A MIX channel's sends to MATRIX 1-12 (RM p.263) and its TO STEREO with the send point (RM p.264). `k`: the MIX (its pair's odd one). */
function MixSendWindow({ s, edit, k }: { s: Dm7State; edit: Edit; k: number }) {
  const m = s.mixes[k]
  return (
    <g>
      {m.matrix.map((send, n) => {
        const x = 5 + n * 44.3
        return (
          <g key={n}>
            <text x={x + 2} y={51} className="dm7-s-t4 is-left is-bold">{`MT${n + 1}`}</text>
            <Num s={s} edit={edit} id={`ms-level-${n + 1}`} tt={`f:mixes.${k}.matrix.${n}.level`} x={x} y={54} w={42.6} h={20} value={fmtDb(send.level)} bar={send.level <= OFF_DB ? 0 : (send.level + 60) / 70} />
            <Check id={`ms-on-${n + 1}`} x={x} y={76} w={20.6} h={16} text="ON" cls="t4" on={send.on} onClick={() => edit((d) => { d.mixes[k].matrix[n].on = !send.on })} />
            <Check id={`ms-pre-${n + 1}`} x={x + 22} y={76} w={20.6} h={16} text="PRE" cls="t4" on={send.pre} onClick={() => edit((d) => { d.mixes[k].matrix[n].pre = !send.pre })} />
          </g>
        )
      })}
      <text x={7} y={126} className="dm7-s-t5 is-left is-bold">TO STEREO</text>
      <Btn id="ms-stpt" x={5} y={132} w={80} h={28} text={POINT_TEXT[m.stPoint] ?? m.stPoint} cls="t6" onClick={() => edit((d) => { d.mixes[k].stPoint = nextPoint(ST_POINTS, m.stPoint) })} />
      <Check id="ms-sta" x={93} y={132} w={80} h={28} text="TO ST A" cls="t6" on={m.toStereo} onClick={() => edit((d) => { d.mixes[k].toStereo = !m.toStereo })} />
      <Check id="ms-stb" x={177} y={132} w={80} h={28} text="TO ST B" cls="t6" on={m.toStereoB} onClick={() => edit((d) => { d.mixes[k].toStereoB = !m.toStereoB })} />
      <Num s={s} edit={edit} id="ms-pan" tt={`f:mixes.${k}.pan`} x={265} y={132} w={80} h={28} title={s.setup.pair[k >> 1] ? 'TO ST BALANCE' : 'TO ST PAN'} value={fmtPan(m.pan)} bar={(m.pan + 63) / 126} />
    </g>
  )
}

function DynWindow({ s, edit, ch, c, set, k }: Props & { k: 'dyn1' | 'dyn2' }) {
  const d = c[k]
  return (
    <g>
      {DYN_TYPES[k].map((t, i) => <Check key={t} id={`cw-type-${i + 1}`} x={10 + (i % 4) * 106} y={40 + Math.floor(i / 4) * 24} w={102} h={21} text={t} cls="t6" on={d.type === t} onClick={() => set((x) => { x[k].type = t })} />)}
      <Check id="cw-dyn-on" x={452} y={40} w={76} h={45} text={k === 'dyn1' ? 'DYN 1' : 'DYN 2'} cls="t6" on={d.on} onClick={() => set((x) => { x[k].on = !x[k].on })} />
      {paramsOf(d).map((p, i) => {
        const [title, value] = dynText(d, p)
        return <Num key={p} s={s} edit={edit} id={`cw-${p}`} tt={`d:${ch}.${k}.${p}`} x={10 + i * 87} y={104} w={82} h={34} title={title} value={value} />
      })}
      <Num s={s} edit={edit} id="cw-key" tt={`f:channels.${ch}.${k}.key`} x={10} y={156} w={82} h={34} title="Key In" value={d.key < 0 ? 'Self' : `CH ${d.key + 1}`} />
    </g>
  )
}

function SafeWindow({ s, edit, ch, c, set }: Props) {
  const recall = s.safe.chOn[ch]
  const rows: [string, string, boolean, () => void][] = [
    ['recall', 'Recall Safe', recall, () => edit((d) => { d.safe.chOn[ch] = !recall; if (!recall && !d.safe.ch[ch]) d.safe.ch[ch] = ALL_BITS })],
    ['solo', 'Solo Safe', s.monitor.soloSafe[ch], () => edit((d) => { d.monitor.soloSafe[ch] = !d.monitor.soloSafe[ch] })],
    ['mute', 'Mute Safe', c.muteSafe, () => set((x) => { x.muteSafe = !x.muteSafe })],
  ]
  return <g>{rows.map(([id, t, on, tap], k) => <Check key={id} id={`cw-safe-${id}`} x={90 + k * 124} y={90} w={112} h={36} text={t} cls="t7" on={on} onClick={tap} />)}</g>
}

function AssignWindow({ s, c, set }: Props) {
  return (
    <g>
      <text x={8} y={42} className="dm7-s-t6 is-left is-bold">DCA</text>
      {range(24).map((k) => <Check key={k} id={`cw-dca-${k + 1}`} x={6 + (k % 12) * 44.2} y={48 + Math.floor(k / 12) * 32} w={42.4} h={28} text={`${k + 1} ${s.dcas[k].name}`} cls="t4" on={c.dca[k]} onClick={() => set((x) => { x.dca[k] = !x.dca[k] })} />)}
      <text x={8} y={128} className="dm7-s-t6 is-left is-bold">MUTE</text>
      {range(12).map((k) => <Check key={k} id={`cw-mute-${k + 1}`} x={6 + k * 44.2} y={134} w={42.4} h={28} text={`${k + 1}`} cls="t6" on={c.muteGroups[k]} onClick={() => set((x) => { x.muteGroups[k] = !x.muteGroups[k] })} />)}
    </g>
  )
}

function PairWindow({ s, edit, ch }: Props) {
  const lo = ch - (ch % 2)
  return (
    <g>
      {[lo, lo + 1].map((i, k) => <text key={i} x={180 + k * 180} y={104} className="dm7-s-t9 is-bold">{`CH ${i + 1}`}</text>)}
      <Check id="cw-pair" x={W / 2 - 40} y={84} w={80} h={34} text="PAIR" cls="t7" on={s.chPair[lo / 2]} onClick={() => edit((d) => { togglePair(d, ch, ch ^ 1) })} />
    </g>
  )
}

const ROWS = 11
function LibraryWindow({ s, edit, ch }: Props) {
  const [at, setAt] = useState(0)
  const [top, setTop] = useState(0)
  const p = s.chLib[at]
  const last = Math.max(0, s.chLib.length - ROWS)
  return (
    <g>
      <rect x={6} y={36} width={400} height={13} className="dm7-s-bar" />
      <text x={12} y={45} className="dm7-s-t5 is-left is-bold">Title</text>
      <text x={370} y={45} className="dm7-s-t5 is-bold">Focus</text>
      {s.chLib.slice(top, top + ROWS).map((x, k) => (
        <g key={top + k}>
          <g data-screen-btn={`lib-row-${top + k + 1}`} role="button" className="dm7-s-hit" onClick={() => setAt(top + k)}>
            <rect x={6} y={51 + k * 17} width={330} height={16} className={at === top + k ? 'dm7-s-field is-tt' : 'dm7-s-field'} />
            <text x={12} y={62 + k * 17} className="dm7-s-t6 is-left is-bold">{x.title}</text>
          </g>
          <Btn id={`lib-focus-${top + k + 1}`} x={338} y={51 + k * 17} w={68} h={16} text={x.focus} cls="t5" onClick={() => edit((d) => { d.chLib[top + k].focus = LIB_FOCUS[(LIB_FOCUS.indexOf(x.focus) + 1) % LIB_FOCUS.length] })} />
        </g>
      ))}
      <Btn id="lib-up" x={410} y={51} w={18} h={24} text="▲" cls="t6" onClick={() => setTop(Math.max(0, top - ROWS))} />
      <Btn id="lib-down" x={410} y={213} w={18} h={24} text="▼" cls="t6" onClick={() => setTop(Math.min(last, top + ROWS))} />
      <Btn id="lib-clear" x={440} y={51} w={90} h={28} text="Clear" cls="t6" onClick={p && (() => { edit((d) => { d.chLib.splice(at, 1) }); setAt(Math.max(0, at - 1)); setTop(Math.min(top, Math.max(0, last - 1))) })} />
      <Btn id="lib-store" x={440} y={85} w={90} h={28} text="Store" cls="t6" onClick={() => edit((d) => kbdOpen(d, 'lib'))} />
      <Btn id="lib-recall" x={440} y={119} w={90} h={28} text="Recall" cls="t6" onClick={p && (() => edit((d) => recallPreset(d, at, ch)))} />
      <text x={485} y={233} className="dm7-s-t5 is-bold">{`${s.chLib.length} / 600`}</text>
    </g>
  )
}

const TITLES: Record<Exclude<ChWin, ''>, string> = {
  input: 'INPUT SELECT', delay: 'DELAY', tostereo: 'TO STEREO', dout: 'D.OUT', insert: 'INSERT', sends: 'SEND TO', mixsends: 'SEND TO', dyn1: 'DYNAMICS 1', dyn2: 'DYNAMICS 2', safe: 'SAFE', assign: 'DCA/MUTE ASSIGN', pair: 'CHANNEL PAIRING', library: 'CH LIBRARY',
}
export function ChannelWindow({ s, units, edit }: { s: Dm7State; units: readonly number[]; edit: Edit }) {
  const win = s.ui.chWin as ChWin
  if (!win || !TITLES[win]) return null
  if (win === 'mixsends') {
    const own = Number(/^mix (\d+)$/.exec(s.ui.selOut)?.[1] ?? 1) - 1
    const k = s.setup.pair[own >> 1] ? own & ~1 : own
    return <Sheet id="cw-mixsends" title={`SEND TO  MIX ${k + 1} ${s.mixes[k].name}`} onClose={() => edit((d) => { d.ui.chWin = '' })}><MixSendWindow s={s} edit={edit} k={k} /></Sheet>
  }
  const ch = s.ui.selected
  const p: Props = { s, units, edit, ch, c: s.channels[ch], set: (fn) => edit((d) => fn(d.channels[ch])) }
  return (
    <Sheet id={`cw-${win}`} title={`${TITLES[win]}  CH ${ch + 1} ${s.channels[ch].name}`} onClose={() => edit((d) => { d.ui.chWin = '' })}>
      {win === 'input' && <InputWindow {...p} />}
      {win === 'delay' && <DelayWindow {...p} />}
      {win === 'tostereo' && <ToStereoWindow {...p} />}
      {win === 'dout' && <DirectWindow {...p} />}
      {win === 'insert' && <InsertWindow {...p} />}
      {win === 'sends' && <SendWindow {...p} />}
      {(win === 'dyn1' || win === 'dyn2') && <DynWindow {...p} k={win} />}
      {win === 'safe' && <SafeWindow {...p} />}
      {win === 'assign' && <AssignWindow {...p} />}
      {win === 'pair' && <PairWindow {...p} />}
      {win === 'library' && <LibraryWindow {...p} />}
    </Sheet>
  )
}
