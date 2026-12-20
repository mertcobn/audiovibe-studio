// The SCENE (RM p.73-90) and METER (p.382) screens inside the centre screen's window: Scene List with
// Store / Update / Recall / Undo / Duplicate / Delete / Clear Mix Data, FOCUS, FADE TIME, PLAYBACK LINK,
// Recall Safe and Global Paste; METER Input / Output / DCA. 540 × 244 layout (parts.tsx).

import { useState } from 'react'
import { MATRIX0, MIX0, ST_L, ST_R, STB_L, STB_R } from '../../audio/protocol'
import type { Dm7Meters } from '../../meters'
import {
  clearMix, deleteScene, duplicateScene, undoDelete, undoUpdate, fadeFaders, FOCUS_CATS, globalPaste, recallScene, SCENE_MAX, sceneAt, setFocusCat, undoRecall, updateScene,
} from '../../model/scenes'
import type { Dm7State } from '../../model/state'
import { Meter } from './Meter'
import { Btn, Check, W, type Edit } from './parts'
import { kbdOpen } from './touch'

const ROWS = 12

function SceneList({ s, edit }: { s: Dm7State; edit: Edit }) {
  const top = s.ui.sceneTop
  const sel = s.ui.scene
  const recall = () => {
    const e = sceneAt(s, sel)
    if (!e) return
    const from = s.channels.map((c) => c.fader)
    edit((d) => recallScene(d, sel))
    const faderCat = FOCUS_CATS.indexOf('Fader/ON')
    if (!e.fadeOn || e.fade <= 0 || (e.focus && !e.focusCats[faderCat])) return
    const to = e.data.channels.map((c, i) => (s.safe.ch[i] ? from[i] : c.fader))
    edit((d) => fadeFaders(d, from, to, 0))
    const start = performance.now()
    const t = setInterval(() => {
      const f = Math.min(1, (performance.now() - start) / (e.fade * 1000))
      edit((d) => fadeFaders(d, from, to, f))
      if (f >= 1) clearInterval(t)
    }, 50)
  }
  // RM p.73: columns ⧗ / No. / Title / lock / Comment / Status / Time Stamp; empty rows stay blank
  const cols: [string, number, number][] = [['⧗', 15, 20], ['No.', 36, 31], ['Title', 68, 113], ['', 183, 17], ['Comment', 202, 147], ['Status', 350, 50], ['Time Stamp', 402, 51]]
  const rowH = 13.4
  const cur = s.ui.sceneCur
  return (
    <g>
      {cols.map(([t, x, w], k) => (
        <g key={k}>
          <rect x={x} y={50} width={w} height={11} className="dm7-s-head" />
          {k === 3
            ? <g><path d={`M${x + 6.6} ${55} v-1.4 a1.9 1.9 0 0 1 3.8 0 v1.4`} className="dm7-s-lock" /><rect x={x + 5.6} y={55} width={5.8} height={4.2} rx={0.5} className="dm7-s-white" /></g>
            : <text x={x + w / 2} y={57.2} className="dm7-s-t4 is-bold">{t}</text>}
        </g>
      ))}
      {Array.from({ length: ROWS }, (_, k) => {
        const no = top + k + 1
        if (no > SCENE_MAX) return null
        const e = sceneAt(s, no)
        const y = 62.5 + k * rowH
        const isSel = sel === no
        const txt = (green: boolean) => `dm7-s-t5 is-bold${green ? ' is-green' : ''}`
        const g = cur === no
        return (
          <g key={no} data-screen-btn={`scene-row-${no}`} role="button" className="dm7-s-hit" onClick={() => edit((d) => { d.ui.scene = no })}>
            {cols.map(([, x, w], c) => <rect key={c} x={x} y={y} width={w} height={rowH} className={isSel ? 'dm7-s-rowsel' : 'dm7-s-lcell'} />)}
            {g && <text x={25} y={y + 9} className="dm7-s-t6 is-bold is-green">{'>'}</text>}
            {e && <text x={51.5} y={y + 8.6} className={txt(g)}>{`${no}.00`}</text>}
            {e && <text x={71} y={y + 8.6} className={`${txt(g)} is-left`}>{e.title}</text>}
            {e && e.comment && <text x={205} y={y + 8.6} className={`${txt(g)} is-left`}>{e.comment}</text>}
            {e?.focus && <rect x={356} y={y + 1.6} width={18} height={4.6} rx={0.6} className="dm7-s-sta" />}
            {e?.focus && <text x={365} y={y + 5.2} className="dm7-s-t3 is-dark is-bold">Focus</text>}
            {e?.fadeOn && <rect x={356} y={y + 7} width={18} height={4.6} rx={0.6} className="dm7-s-yellow" />}
            {e?.fadeOn && <text x={365} y={y + 10.6} className="dm7-s-t3 is-dark is-bold">Fade</text>}
            {e && <text x={405} y={y + 5.8} className={`dm7-s-t4 is-bold is-left${g ? ' is-green' : ''}`}>{e.stamp.split(' ')[0]}</text>}
            {e && <text x={405} y={y + 11.4} className={`dm7-s-t4 is-bold is-left${g ? ' is-green' : ''}`}>{e.stamp.split(' ')[1] ?? ''}</text>}
          </g>
        )
      })}
      {/* the purple scroll bar right of the list: its top half scrolls up, its bottom half down */}
      <rect x={456} y={62.5} width={3} height={ROWS * rowH} rx={1} className="dm7-s-scroll" />
      <g data-screen-btn="scene-up" role="button" className="dm7-s-hit" onClick={() => edit((d) => { d.ui.sceneTop = Math.max(0, top - ROWS) })}>
        <rect x={454} y={62.5} width={7} height={(ROWS * rowH) / 2} className="dm7-s-hitbox" />
      </g>
      <g data-screen-btn="scene-down" role="button" className="dm7-s-hit" onClick={() => edit((d) => { d.ui.sceneTop = Math.min(SCENE_MAX - ROWS, top + ROWS) })}>
        <rect x={454} y={62.5 + (ROWS * rowH) / 2} width={7} height={(ROWS * rowH) / 2} className="dm7-s-hitbox" />
      </g>
      {/* right column, top to bottom as on RM p.73 */}
      <g data-screen-btn="scene-clear" role="button" className="dm7-s-hit" onClick={() => edit(clearMix)}>
        <rect x={499} y={79} width={33} height={14} rx={1} className="dm7-s-btn" />
        <text x={515.5} y={85} className="dm7-s-t4 is-bold">Clear</text>
        <text x={515.5} y={90.5} className="dm7-s-t4 is-bold">Mix Data</text>
      </g>
      <rect x={465} y={121} width={70} height={36} rx={1.5} className="dm7-s-group" />
      <Btn id="scene-del-undo" x={470} y={133} w={23} h={12} text="Undo" cls="t4" onClick={() => edit(undoDelete)} />
      <text x={497} y={140.5} className="dm7-s-t4 is-gray">-</text>
      <Btn id="scene-del" x={502} y={124} w={28} h={14} text="Delete" cls="t4" onClick={() => edit((d) => deleteScene(d, sel))} />
      <Btn id="scene-dup" x={502} y={140.5} w={28} h={14} text="Duplicate" cls="t4" onClick={() => edit((d) => duplicateScene(d, sel))} />
      <rect x={465} y={160} width={70} height={57} rx={1.5} className="dm7-s-group" />
      <Btn id="scene-store" x={497} y={163} w={35} h={14} text="Store" cls="t5" onClick={() => edit((d) => { if (d.ui.scene < 1) d.ui.scene = 1; kbdOpen(d, 'scene') })} />
      <Btn id="scene-update-undo" x={469} y={182} w={23} h={13} text="Undo" cls="t4" onClick={() => edit(undoUpdate)} />
      <text x={494.5} y={190} className="dm7-s-t4 is-gray">-</text>
      <Btn id="scene-update" x={497} y={182} w={35} h={14} text="Update" cls="t5" onClick={() => edit(updateScene)} />
      <Btn id="scene-undo" x={469} y={201} w={23} h={13} text="Undo" cls="t4" onClick={() => edit(undoRecall)} />
      <text x={494.5} y={209} className="dm7-s-t4 is-gray">-</text>
      <Btn id="scene-recall" x={497} y={201} w={35} h={14} text="Recall" cls="t5" onClick={recall} />
      <rect x={465} y={220} width={70} height={18} rx={1.5} className="dm7-s-group" />
      <text x={468} y={227} className="dm7-s-t4 is-bold is-left">Total Scene Usage</text>
      <text x={532} y={235} className="dm7-s-t4 is-bold is-end"><tspan className="dm7-s-t6">{s.scenes.length}</tspan>{` / ${SCENE_MAX} Used`}</text>
    </g>
  )
}

function noData(no: number) {
  return <text x={W / 2} y={120} className="dm7-s-t7">{`Scene ${no}: No Data`}</text>
}

function Focus({ s, edit }: { s: Dm7State; edit: Edit }) {
  const no = s.ui.scene
  const e = sceneAt(s, no)
  if (!e) return noData(no)
  return (
    <g>
      <text x={10} y={58} className="dm7-s-t6 is-left is-bold">{`${String(no).padStart(3, '0')}  ${e.title}`}</text>
      <Check id="focus-on" x={10} y={64} w={60} h={16} text="Focus" on={e.focus} cls="t6" onClick={() => edit((d) => { const x = d.scenes.find((y) => y.no === no); if (x) x.focus = !x.focus })} />
      {FOCUS_CATS.map((c, k) => (
        <Check key={c} id={`focus-cat-${k + 1}`} x={10 + (k % 4) * 128} y={92 + Math.floor(k / 4) * 26} w={122} h={22} text={c} on={e.focusCats[k]} cls="t6"
          onClick={() => edit((d) => setFocusCat(d, no, k, !e.focusCats[k]))} />
      ))}
      <Btn id="focus-all" x={10} y={150} w={80} h={18} text="All On" cls="t5" onClick={() => edit((d) => FOCUS_CATS.forEach((_, k) => setFocusCat(d, no, k, true)))} />
    </g>
  )
}

function FadeTime({ s, edit }: { s: Dm7State; edit: Edit }) {
  const no = s.ui.scene
  const e = sceneAt(s, no)
  if (!e) return noData(no)
  const set = (fn: (x: { fade: number; fadeOn: boolean }) => void) => edit((d) => { const x = d.scenes.find((y) => y.no === no); if (x) fn(x) })
  return (
    <g>
      <text x={10} y={58} className="dm7-s-t6 is-left is-bold">{`${String(no).padStart(3, '0')}  ${e.title}`}</text>
      <Check id="fade-on" x={10} y={66} w={60} h={18} text="Fade" on={e.fadeOn} cls="t6" onClick={() => set((x) => { x.fadeOn = !x.fadeOn })} />
      <Btn id="fade-down" x={90} y={66} w={20} h={18} text="-" cls="t7" onClick={() => set((x) => { x.fade = Math.max(0, x.fade - 0.5) })} />
      <rect x={112} y={66} width={50} height={18} className="dm7-s-field" />
      <text x={137} y={78} className="dm7-s-t6 is-bold">{`${e.fade.toFixed(1)} s`}</text>
      <Btn id="fade-up" x={164} y={66} w={20} h={18} text="+" cls="t7" onClick={() => set((x) => { x.fade = Math.min(60, x.fade + 0.5) })} />
    </g>
  )
}

function PlaybackLink({ s }: { s: Dm7State }) {
  const e = sceneAt(s, s.ui.scene)
  return (
    <g>
      <text x={10} y={58} className="dm7-s-t6 is-left is-bold">{e ? `${String(e.no).padStart(3, '0')}  ${e.title}` : `Scene ${s.ui.scene}: No Data`}</text>
      <rect x={10} y={66} width={300} height={18} className="dm7-s-field" />
      <text x={14} y={78} className="dm7-s-t6 is-left">Song: ----  (USB)</text>
      <rect x={320} y={66} width={80} height={18} className="dm7-s-field" />
      <text x={360} y={78} className="dm7-s-t6">Offset 0.0 s</text>
    </g>
  )
}

function RecallSafe({ s, edit }: { s: Dm7State; edit: Edit }) {
  const all = s.safe.ch.every(Boolean)
  return (
    <g>
      <Check id="safe-all" x={8} y={48} w={60} h={11} text="ALL CH" on={all} cls="t4" onClick={() => edit((d) => { d.safe.ch = d.safe.ch.map(() => !all) })} />
      {s.safe.ch.map((on, i) => (
        <Check key={i} id={`safe-ch-${i + 1}`} x={8 + (i % 20) * 26.2} y={62 + Math.floor(i / 20) * 11.5} w={25} h={10.5} text={`CH${i + 1}`} on={on}
          onClick={() => edit((d) => { d.safe.ch[i] = !on })} />
      ))}
      <text x={8} y={137} className="dm7-s-t4 is-left is-bold">MIX</text>
      {s.safe.mix.map((on, i) => (
        <Check key={i} id={`safe-mix-${i + 1}`} x={8 + (i % 24) * 21.8} y={140 + Math.floor(i / 24) * 11.5} w={20.8} h={10.5} text={`MX${i + 1}`} on={on}
          onClick={() => edit((d) => { d.safe.mix[i] = !on })} />
      ))}
    </g>
  )
}

function GlobalPaste({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [cat, setCat] = useState(0)
  const [to, setTo] = useState<number[]>([])
  const ch = s.ui.selected
  return (
    <g>
      <text x={10} y={58} className="dm7-s-t6 is-left is-bold">{`Source: CH${ch + 1} ${s.channels[ch].name}`}</text>
      {FOCUS_CATS.map((c, k) => (
        <Check key={c} id={`gp-cat-${k + 1}`} x={10 + k * 65} y={64} w={62} h={15} text={c} on={cat === k} cls="t4" onClick={() => setCat(k)} />
      ))}
      <text x={10} y={92} className="dm7-s-t5 is-left is-bold">Paste to</text>
      {s.scenes.slice(0, 32).map((e, k) => (
        <Check key={e.no} id={`gp-scene-${e.no}`} x={10 + (k % 8) * 65} y={96 + Math.floor(k / 8) * 17} w={62} h={15} text={`${e.no} ${e.title}`} on={to.includes(e.no)} cls="t4"
          onClick={() => setTo(to.includes(e.no) ? to.filter((n) => n !== e.no) : [...to, e.no])} />
      ))}
      <Btn id="gp-paste" x={W - 100} y={210} w={90} h={20} text="Paste" cls="t6" on onClick={() => edit((d) => globalPaste(d, ch, cat, to))} />
    </g>
  )
}

export function ScenePage({ s, edit }: { s: Dm7State; edit: Edit }) {
  switch (s.ui.tab) {
    case 1: return <Focus s={s} edit={edit} />
    case 2: return <FadeTime s={s} edit={edit} />
    case 3: return <PlaybackLink s={s} />
    case 4: return <RecallSafe s={s} edit={edit} />
    case 5: return <GlobalPaste s={s} edit={edit} />
    default: return <SceneList s={s} edit={edit} />
  }
}

type Pick = (m: Dm7Meters) => number | undefined

function Bars({ list, x0, y, w, pitch, h }: { list: [string, string, Pick][]; x0: number; y: number; w: number; pitch: number; h: number }) {
  return (
    <g>
      {list.map(([id, label, pick], k) => (
        <g key={id} data-meter={id}>
          <Meter x={x0 + k * pitch} y={y} w={w} h={h} pick={pick} />
          {label && <text x={x0 + k * pitch + w / 2} y={y + h + 6} className="dm7-s-t3">{label}</text>}
        </g>
      ))}
    </g>
  )
}

/** METER screen (RM METER screen): pressing a block of meters puts those channels on the left bay's faders
 * (training video #4 at 12:13); an ON indicator turns its channel on or off. */
function Blocks({ n, x0, y, pitch, h, id, onTap }: { n: number; x0: number; y: number; pitch: number; h: number; id: (k: number) => string; onTap: (k: number) => void }) {
  return (
    <g>
      {Array.from({ length: n }, (_, k) => (
        <rect key={k} data-meter-block={id(k)} x={x0 + k * pitch - 1.5} y={y} width={pitch - 1} height={h} className="dm7-s-hitbox" onClick={() => onTap(k)} />
      ))}
    </g>
  )
}


export function MeterPage({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [post, setPost] = useState(false)
  const [point, setPoint] = useState(3)
  const tab = s.ui.tab
  const ch = (i: number): Pick => (post ? (m) => m.nodes[i] : (m) => m.stripIn[i])
  if (tab === 1) {
    const mixes: [string, string, Pick][] = Array.from({ length: 48 }, (_, k) => [`mix${k + 1}`, k % 4 === 0 ? `MX${k + 1}` : '', (m) => m.nodes[MIX0 + k]])
    const rest: [string, string, Pick][] = [
      ...Array.from({ length: 12 }, (_, k): [string, string, Pick] => [`mtx${k + 1}`, `MT${k + 1}`, (m) => m.nodes[MATRIX0 + k]]),
      ['stl', 'ST L', (m) => m.nodes[ST_L]], ['str', 'ST R', (m) => m.nodes[ST_R]],
      ['stbl', 'STB L', (m) => m.nodes[STB_L]], ['stbr', 'STB R', (m) => m.nodes[STB_R]],
      ['cuel', 'CUE L', (m) => m.cue[0]], ['cuer', 'CUE R', (m) => m.cue[1]],
      ['monl', 'MON L', (m) => m.mon[0]], ['monr', 'MON R', (m) => m.mon[1]],
    ]
    return (
      <g>
        <Bars list={mixes} x0={10} y={52} w={6} pitch={10.9} h={80} />
        <Blocks n={2} x0={10} y={50} pitch={10.9 * 12} h={92} id={(k) => `mix${k * 12 + 1}`} onTap={(k) => edit((d) => { if (k === 0) d.ui.bank = 1; else d.ui.bankC = 1 })} />
        <Bars list={rest} x0={10} y={150} w={10} pitch={20.5} h={78} />
      </g>
    )
  }
  if (tab === 2) {
    const dcas: [string, string, Pick][] = Array.from({ length: 24 }, (_, k) => {
      const members = s.channels.flatMap((c, i) => (c.dca[k] ? [i] : []))
      return [`dca${k + 1}`, `DCA${k + 1}`, (m) => Math.max(-Infinity, ...members.map((i) => m.nodes[i] ?? -Infinity))]
    })
    return (
      <g>
        <Bars list={dcas} x0={12} y={56} w={12} pitch={21.5} h={160} />
        <Blocks n={2} x0={12} y={54} pitch={21.5 * 12} h={172} id={(k) => `dca${k * 12 + 1}`} onTap={(k) => edit((d) => { if (k === 0) d.ui.bank = 2; else d.ui.bankC = 2 })} />
      </g>
    )
  }
  // Input METER (RM p.382): five blocks of 12 meters per row, channel numbers on top, the ON keys under them;
  // the metering point keys sit on the tab row. Pre GC … Pre Fader read the channel before its fader here.
  const gx = (k: number) => 12 + Math.floor(k / 12) * 104.5 + (k % 12) * 8
  const points = ['Pre GC', 'Pre D.Gain', 'Pre HPF', 'Pre Fader', 'Post On']
  const block = (from: number, y: number) => (
    <g>
      {Array.from({ length: 60 }, (_, k) => (
        <g key={k} data-meter={`ch${from + k + 1}`}>
          <text x={gx(k) + 2.75} y={y - 1.5} className="dm7-s-t2 is-bold">{from + k + 1}</text>
          <Meter x={gx(k)} y={y} w={5.5} h={70} pick={ch(from + k)} />
        </g>
      ))}
      <Blocks n={5} x0={12} y={y - 4} pitch={104.5} h={74} id={(k) => `ch${from + k * 12 + 1}`}
        onTap={(k) => edit((d) => { d.ui.bank = 0; d.ui.layerL = from / 12 + k })} />
      {Array.from({ length: 60 }, (_, k) => {
        const c = s.channels[from + k]
        return (
          <g key={k} data-meter-on={`ch${from + k + 1}`} className="dm7-s-hit" onClick={() => edit((d) => { d.channels[from + k].mute = !d.channels[from + k].mute })}>
            <rect x={gx(k) - 0.4} y={y + 73} width={6.3} height={4.2} rx={1.2} className={c.mute ? 'dm7-s-btn' : 'dm7-s-sta'} />
            <text x={gx(k) + 2.75} y={y + 76.1} className={`dm7-s-t2 is-bold${c.mute ? ' is-dim' : ' is-dark'}`}>ON</text>
          </g>
        )
      })}
    </g>
  )
  return (
    <g>
      <text x={300} y={38} className="dm7-s-t3 is-bold">Metering</text>
      <text x={300} y={42.5} className="dm7-s-t3 is-bold">Point</text>
      {points.map((t, k) => (
        <Check key={t} id={k === 3 ? 'meter-prefader' : k === 4 ? 'meter-poston' : `meter-point-${k + 1}`} x={312 + k * 37} y={33} w={35} h={12} text={t} cls="t4"
          on={point === k} onClick={() => { setPoint(k); setPost(k === 4) }} />
      ))}
      {block(0, 57)}
      {block(60, 150)}
    </g>
  )
}
