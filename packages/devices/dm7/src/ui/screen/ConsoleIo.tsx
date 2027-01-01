// I/O DEVICE › CONSOLE I/O (RM p.181-190) and its windows: OMNI IN, OMNI OUT, AES/EBU, DANTE OUT. Settings: model/ports.ts.
// PY OUT has no window: no card is in the PY slot.

import { useState, useSyncExternalStore } from 'react'
import { delayUnitLabel, formatDelay } from '@audiovibe/cl5/model/delay'
import { dm7Live } from '../../live'
import { outputLabel } from '../../model/patch'
import { AES_FS, assigned, ASSIGN_MAX, DANTE_OUT0, gainText, haOf, setHa, SIDE, sideText, toggleAssign } from '../../model/ports'
import type { Dm7State } from '../../model/state'
import { channelOn, channelText, colX, Columns, COL_W, Lamp, PatchBox, Scale, ScaleButton } from './IoParts'
import { Btn, Num, Sheet, Tabs, type Edit } from './parts'
import { OUTPUT_PORTS } from './specs'

type P = { s: Dm7State; edit: Edit }
const range = (n: number, from = 0) => Array.from({ length: n }, (_, k) => from + k)
/** What an output port plays: short name and the bus's own name. */
function outText(s: Dm7State, port: number): [string, string] {
  const src = s.patch.outputs[port]
  const m = /^(mix|mtx)(\d+)$/.exec(src)
  const t = outputLabel(src)
  return t === '----' ? ['---', '---'] : [t.replace('MATRIX', 'MT').replace('MIX', 'MX').replace('STEREO', 'ST'), (m && s[m[1] === 'mix' ? 'mixes' : 'matrices'][+m[2] - 1].name) || t.replace('MATRIX', 'MT').replace('MIX', 'MX').replace('STEREO', 'ST')]
}
const Head = ({ text }: { text: string }) => (
  <g>
    <rect x={6} y={20.5} width={120} height={9} rx={1} className="dm7-s-black" />
    <text x={12} y={27.4} className="dm7-s-t4 is-bold is-left">{text}</text>
  </g>
)

function OmniIn({ s, edit, page, setPage, onClose }: P & { page: number; setPage: (k: number) => void; onClose: () => void }) {
  return (
    <Sheet id="oin" title="I/O DEVICE" onClose={onClose}>
      <Head text="OMNI IN" />
      <Tabs tabs={range(4).map((k) => `Input ${k * 8 + 1}-${k * 8 + 8}`)} at={range(4).map((k) => [64 + k * 62, 58])} tab={page} onTab={setPage} />
      <Columns ports={range(8, page * 8 + 1)} draw={(n, x, k) => {
        const i = n - 1
        const p = s.io.in[i]
        const ha = haOf(s, n)
        const odd = s.io.in[i - (i % 2)]
        return (
          <g>
            <PatchBox x={x} small={channelText(s, channelOn(s, `OMNI ${n}`))[0]} name={channelText(s, channelOn(s, `OMNI ${n}`))[1]} />
            <Lamp id={`oin-48-${n}`} x={x} y={75} w={COL_W} h={14} text="+48V" on={ha.phantom} lit="lit48" onClick={() => edit((d) => setHa(d, n, { phantom: !ha.phantom }))} />
            <Num s={s} edit={edit} id={`oin-gain-${n}`} tt={`io:gain:${i}`} x={x} y={92} w={COL_W} h={19} title="A.Gain" value={`${ha.gain}`} bar={(ha.gain + 6) / 72} />
            <Lamp id={`oin-gc-${n}`} x={x} y={114} w={COL_W} h={14} text="GC" on={ha.gc} lit="cyan" onClick={() => edit((d) => { const h = haOf(d, n); setHa(d, n, { gc: !h.gc, gcRef: h.gain }) })} />
            <Lamp id={`oin-inv-${n}`} x={x} y={133} w={COL_W} h={14} text="Φ" on={p.inv} lit="orange" onClick={() => edit((d) => { d.io.in[i].inv = !p.inv })} />
            <Lamp id={`oin-hpf-${n}`} x={x} y={152} w={COL_W} h={14} text="HPF" on={p.hpf} onClick={() => edit((d) => { d.io.in[i].hpf = !p.hpf })} />
            <Num s={s} edit={edit} id={`oin-freq-${n}`} tt={`io:freq:${i}`} x={x} y={169} w={COL_W} h={19} title="Freq" value={p.freq.toFixed(1)} bar={Math.log(p.freq / 20) / Math.log(100)} />
            {k % 2 === 0
              ? <Lamp id={`oin-ms-${n}`} x={x} y={197} w={COL_W} h={19} text="M/S" on={p.ms} onClick={() => edit((d) => { d.io.in[i].ms = !p.ms })} />
              : <Num s={s} edit={edit} id={`oin-side-${n - 1}`} tt={`io:side:${i - 1}`} x={x} y={197} w={COL_W} h={19} title="S-Gain" value={sideText(odd.sGain)} bar={(odd.sGain - SIDE[0]) / (SIDE[1] - SIDE[0])} />}
          </g>
        )
      }} />
    </Sheet>
  )
}

/** Delay Assign count, View Assign and the Delay Scale button. */
function Side({ s, edit, title = 'Delay Assign' }: P & { title?: string }) {
  const [view, setView] = useState(false)
  const [scale, setScale] = useState(false)
  const list = s.io.out.flatMap((x, port) => (x.assign ? [port] : []))
  return (
    <g>
      <text x={57} y={82} className="dm7-s-t3 is-bold is-end">{title}</text>
      <text x={57} y={90} className="dm7-s-t4 is-bold is-end">{`${assigned(s)} / ${ASSIGN_MAX}`}</text>
      <Btn id="out-view" x={10} y={96} w={47} h={15} text="View Assign" cls="t3" onClick={() => setView(true)} />
      <ScaleButton s={s} edit={edit} open={scale} setOpen={setScale} />
      {view && (
        <Sheet id="view" title="VIEW ASSIGN" onClose={() => setView(false)}>
          {list.map((port, k) => (
            <g key={port}>
              <rect x={30 + Math.floor(k / 10) * 245} y={44 + (k % 10) * 18} width={235} height={16} className="dm7-s-field" />
              <text x={36 + Math.floor(k / 10) * 245} y={54.5 + (k % 10) * 18} className="dm7-s-t5 is-left is-bold">{OUTPUT_PORTS[port]}</text>
              <text x={150 + Math.floor(k / 10) * 245} y={54.5 + (k % 10) * 18} className="dm7-s-t5 is-left">{outText(s, port)[1]}</text>
            </g>
          ))}
        </Sheet>
      )}
    </g>
  )
}
/** One output port: patch, Assign, Delay, level, phase and gain; ids by the port's number in the output list (from 1). `own` false:
 * phase and gain come with the assign (DANTE OUT, RM p.190). `src`: SRC and its frequency (AES/EBU). */
function OutStrip({ s, edit, port, x, side = '', src }: P & { port: number; x: number; side?: string; src?: 'on' | 'fs' }) {
  const o = s.io.out[port]
  const n = port + 1
  const dante = port >= DANTE_OUT0
  const sc = s.setup.delayScale
  const other = formatDelay(o.ms, sc)
  const pair = port - 16
  const jack = (m: { jacks: readonly number[] }) => m.jacks[port]
  const tone = !dante || o.assign
  const [my, mh, ty] = dante ? [183, 56, 142] : src ? [158, 48, 208] : [142, 62, 207]
  const id = (what: string) => `out-${what}-${n}${side}`
  return (
    <g>
      <PatchBox x={x} small={outText(s, port)[0]} name={outText(s, port)[1]} />
      <Lamp id={id('assign')} x={x + 4} y={74} w={40} h={13} text="Assign" on={o.assign} onClick={() => edit((d) => toggleAssign(d, port))} />
      {o.assign && (
        <g>
          <text x={x + 24} y={93} className="dm7-s-t2">{other ? `${o.ms.toFixed(2)} ms` : ''}</text>
          <Num s={s} edit={edit} id={id('ms')} tt={`io:ms:${port}`} x={x} y={94.5} w={COL_W} h={19} title="Delay" value={other ?? o.ms.toFixed(1)} bar={o.ms / 1000} />
          <text x={x + 24} y={118.5} className="dm7-s-t2">{delayUnitLabel(sc)}</text>
          <Lamp id={id('delay')} x={x + 4} y={120} w={40} h={13} text="Delay" on={o.on} onClick={() => edit((d) => { d.io.out[port].on = !o.on })} />
        </g>
      )}
      {src === 'on' && <Lamp id={`out-src-${pair + 1}`} x={x + 4} y={140} w={40} h={13} text="SRC" on={s.io.aesOutSrc[pair]} onClick={() => edit((d) => { d.io.aesOutSrc[pair] = !s.io.aesOutSrc[pair] })} />}
      {src === 'fs' && <Btn id={`out-fs-${pair + 1}`} x={x} y={140} w={COL_W} h={13} text={s.io.aesFs[pair]} cls="t3" onClick={() => edit((d) => { d.io.aesFs[pair] = AES_FS[(AES_FS.indexOf(s.io.aesFs[pair]) + 1) % AES_FS.length] })} />}
      <Scale x={x} y={my} h={mh} pick={jack} />
      {tone && (
        <g>
          <Lamp id={id('inv')} x={x + 4} y={ty} w={40} h={13} text="Φ" on={o.inv} lit="orange" onClick={() => edit((d) => { d.io.out[port].inv = !o.inv })} />
          <Num s={s} edit={edit} id={id('gain')} tt={`io:ogain:${port}`} x={x} y={ty + 15} w={COL_W} h={17} title="Gain" value={gainText(o.gain)} bar={(o.gain + 96) / 120} />
        </g>
      )}
    </g>
  )
}

function OmniOut({ s, edit, page, setPage, onClose }: P & { page: number; setPage: (k: number) => void; onClose: () => void }) {
  return (
    <Sheet id="oout" title="I/O DEVICE" onClose={onClose}>
      <Head text="OMNI OUT" />
      <Tabs tabs={['Output 1-8', 'Output 9-16']} at={[[64, 58], [126, 58]]} tab={page} onTab={setPage} />
      <Columns ports={range(8, page * 8 + 1)} draw={(n, x) => <OutStrip s={s} edit={edit} port={n - 1} x={x} />} />
      <text x={508} y={211} className="dm7-s-t3 is-bold">Output</text>
      <text x={508} y={217} className="dm7-s-t3 is-bold">Load Impedance</text>
      <Btn id="out-load" x={486} y={221} w={44} h={15} text={s.io.load600 ? '600Ω' : '10kΩ'} cls="t4" onClick={() => edit((d) => { d.io.load600 = !s.io.load600 })} />
      <Side s={s} edit={edit} />
    </Sheet>
  )
}

function DanteOut({ s, edit, onClose }: P & { onClose: () => void }) {
  const [page, setPage] = useState(0)
  return (
    <Sheet id="dout" title="I/O DEVICE" onClose={onClose}>
      <Head text="DANTE OUT" />
      {range(8).map((k) => <Lamp key={k} id={`out-page-${k + 1}`} x={64 + k * 52} y={33} w={50} h={12} text={`${k * 8 + 1}-${k * 8 + 8}`} on={page === k} onClick={() => setPage(k)} />)}
      <Columns ports={range(8, page * 8 + 1)} draw={(n, x) => <OutStrip s={s} edit={edit} port={DANTE_OUT0 + n - 1} x={x} />} />
      <Side s={s} edit={edit} title="Delay/Gain Assign" />
    </Sheet>
  )
}

/** AES/EBU: a jack carries one signal here, so the two channels of a pair share their output settings and their meter. */
function Aes({ s, edit, onClose }: P & { onClose: () => void }) {
  const [page, setPage] = useState(0)
  const live = useSyncExternalStore(dm7Live.subscribe, () => dm7Live.getState().aes)
  const at = (k: number) => colX(k + 2)
  return (
    <Sheet id="aes" title="I/O DEVICE" onClose={onClose}>
      <Head text="AES/EBU" />
      {['Input', 'Output'].map((t, k) => <Lamp key={t} id={`aes-page-${k}`} x={210 + k * 62} y={33} w={58} h={12} text={t} on={page === k} onClick={() => setPage(k)} />)}
      {page === 0 && (
        <Columns ports={[1, 2, 3, 4]} n={4} x={at} draw={(n, x) => {
          const pair = (n - 1) >> 1
          const ch = channelOn(s, `AES ${n}`)
          const [small, name] = channelText(s, ch)
          return (
            <g>
              <PatchBox x={x} small={small} name={name} />
              <Scale x={x} y={92} h={56} pick={(m) => (ch < 0 ? undefined : m.stripIn[ch])} />
              {n % 2
                ? <Lamp id={`aes-src-${pair + 1}`} x={x + 4} y={156} w={40} h={15} text="SRC" on={s.io.aesSrc[pair]} onClick={() => edit((d) => { d.io.aesSrc[pair] = !s.io.aesSrc[pair] })} />
                : (
                  <g>
                    <rect x={x} y={156} width={COL_W} height={15} rx={1} className="dm7-s-black" />
                    <text x={x + COL_W / 2} y={165.5} className="dm7-s-t4 is-bold" data-aes-lock={pair + 1}>{live[pair] ? 'Locked' : 'Unlocked'}</text>
                  </g>
                )}
              <Lamp id={`aes-inv-${n}`} x={x + 4} y={184} w={40} h={15} text="Φ" on={s.io.aesInv[n - 1]} lit="orange" onClick={() => edit((d) => { d.io.aesInv[n - 1] = !s.io.aesInv[n - 1] })} />
            </g>
          )
        }} />
      )}
      {page === 1 && (
        <g>
          <Columns ports={[1, 2, 3, 4]} n={4} x={at} draw={(n, x) => <OutStrip s={s} edit={edit} port={16 + ((n - 1) >> 1)} x={x} side={n % 2 ? '' : 'R'} src={n % 2 ? 'on' : 'fs'} />} />
          <Side s={s} edit={edit} />
        </g>
      )}
    </Sheet>
  )
}

/** A head amp in small: +48V, gain, HPF. */
export function HaCell({ x, y, w, phantom, gain, hpf }: { x: number; y: number; w: number; phantom: boolean; gain: number; hpf: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={6} className={phantom ? 'dm7-s-lit48' : 'dm7-s-btn'} />
      <text x={x + w / 2} y={y + 4.5} className="dm7-s-t2">+48V</text>
      <rect x={x} y={y + 7} width={w} height={8.5} className="dm7-s-black" />
      <text x={x + w / 2} y={y + 13} className="dm7-s-t3 is-bold">{gain}</text>
      <rect x={x} y={y + 16.5} width={w} height={6} className={hpf ? 'dm7-s-btnon' : 'dm7-s-btn'} />
      <text x={x + w / 2} y={y + 21} className={`dm7-s-t2${hpf ? ' is-dark' : ''}`}>HPF</text>
    </g>
  )
}
/** An XLR with its number over it and what it plays under it. */
export function Xlr({ x, y, no, text }: { x: number; y: number; no: string; text: string }) {
  return (
    <g>
      <text x={x} y={y - 7} className="dm7-s-t2 is-bold">{no}</text>
      <circle cx={x} cy={y} r={5} className="dm7-s-black" />
      {[[-1.8, -0.8], [1.8, -0.8], [0, 2]].map(([a, b]) => <circle key={a} cx={x + a} cy={y + b} r={0.8} className="dm7-s-white" />)}
      <text x={x} y={y + 10.5} className="dm7-s-t2">{text}</text>
    </g>
  )
}

export function ConsoleIo({ s, edit }: P) {
  const [win, setWin] = useState<'' | 'in' | 'out' | 'aes' | 'dante'>('')
  const [page, setPage] = useState(0)
  const go = (w: typeof win, k = 0) => () => { setPage(k); setWin(w) }
  const close = () => setWin('')
  if (win === 'in') return <OmniIn s={s} edit={edit} page={page} setPage={setPage} onClose={close} />
  if (win === 'out') return <OmniOut s={s} edit={edit} page={page} setPage={setPage} onClose={close} />
  if (win === 'aes') return <Aes s={s} edit={edit} onClose={close} />
  if (win === 'dante') return <DanteOut s={s} edit={edit} onClose={close} />
  const tile = (id: string, x: number, y: number, w: number, h: number, onClick: () => void, body: React.ReactNode) => (
    <g key={id} data-screen-btn={id} role="button" className="dm7-s-hit" onClick={onClick}>
      <rect x={x} y={y} width={w} height={h} rx={1} className="dm7-s-field" />
      {body}
    </g>
  )
  return (
    <g>
      <rect x={6} y={50} width={350} height={104} rx={1.5} className="dm7-s-group" />
      <rect x={359} y={50} width={175} height={104} rx={1.5} className="dm7-s-group" />
      <text x={181} y={58} className="dm7-s-t4 is-bold">OMNI IN</text>
      <text x={446} y={58} className="dm7-s-t4 is-bold">OMNI OUT</text>
      {range(4).map((k) => {
        const [x, y] = [9 + (k >> 1) * 173, 62 + (k % 2) * 46]
        return tile(`cio-in-${k + 1}`, x, y, 171, 43, go('in', k), (
          <g>
            <text x={x + 85} y={y + 8} className="dm7-s-t3 is-bold">{`IN ${k * 8 + 1}-${k * 8 + 8}`}</text>
            {range(8).map((j) => { const h = haOf(s, k * 8 + j + 1); return <HaCell key={j} x={x + 2.5 + j * 21} y={y + 13} w={19.5} phantom={h.phantom} gain={h.gain} hpf={s.io.in[k * 8 + j].hpf} /> })}
          </g>
        ))
      })}
      {range(2).map((k) => {
        const y = 62 + k * 46
        return tile(`cio-out-${k + 1}`, 362, y, 169, 43, go('out', k), (
          <g>
            <text x={446} y={y + 8} className="dm7-s-t3 is-bold">{`OUT ${k * 8 + 1}-${k * 8 + 8}`}</text>
            {range(8).map((j) => <Xlr key={j} x={373 + j * 21} y={y + 24} no={`${k * 8 + j + 1}`} text={outText(s, k * 8 + j)[0]} />)}
          </g>
        ))
      })}
      <rect x={6} y={157} width={528} height={60} rx={1.5} className="dm7-s-group" />
      {tile('cio-aes', 182, 160, 171, 54, go('aes'), (
        <g>
          <text x={267} y={168} className="dm7-s-t4 is-bold">AES/EBU</text>
          {['IN1/2', 'OUT1/2', 'IN3/4', 'OUT3/4'].map((t, k) => {
            const pair = k >> 1
            const ch = [1, 2].map((j) => channelOn(s, `AES ${pair * 2 + j}`)).map((c) => (c < 0 ? '---' : `CH${c + 1}`)).join(' ')
            return <Xlr key={t} x={206 + k * 41} y={190} no={t} text={k % 2 ? outText(s, 16 + pair)[0] : ch} />
          })}
        </g>
      ))}
      <rect x={362} y={160} width={83} height={54} rx={1} className="dm7-s-field" />
      <text x={403.5} y={190} className="dm7-s-t4 is-gray">PY OUT</text>
      {tile('cio-dante', 448, 160, 83, 54, go('dante'), <text x={489.5} y={190} className="dm7-s-t4 is-bold">DANTE OUT</text>)}
    </g>
  )
}
