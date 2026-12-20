// The SCENE (RM p.73-90) and METER (p.382) screens inside the centre screen's window: Scene List with
// Store / Update / Recall / Undo / Duplicate / Delete / Clear Mix Data, FOCUS, FADE TIME, PLAYBACK LINK,
// Recall Safe and Global Paste; METER Input / Output / DCA. 540 × 244 layout (parts.tsx).

import { useState } from 'react'
import { MATRIX0, MIX0, ST_L, ST_R, STB_L, STB_R } from '../../audio/protocol'
import type { Dm7Meters } from '../../meters'
import {
  clearMix, deleteScene, duplicateScene, fadeFaders, FOCUS_CATS, globalPaste, recallScene, SCENE_MAX, sceneAt, setFocusCat, undoRecall, updateScene,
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
  const head: [string, number][] = [['No.', 8], ['Title', 34], ['Comment', 160], ['Status', 248], ['Time Stamp', 306]]
  return (
    <g>
      {head.map(([t, x]) => <text key={t} x={x} y={53} className="dm7-s-t4 is-left is-bold">{t}</text>)}
      {Array.from({ length: ROWS }, (_, k) => {
        const no = top + k + 1
        if (no > SCENE_MAX) return null
        const e = sceneAt(s, no)
        const y = 56 + k * 12.5
        return (
          <g key={no} data-screen-btn={`scene-row-${no}`} role="button" className="dm7-s-hit" onClick={() => edit((d) => { d.ui.scene = no })}>
            <rect x={6} y={y} width={390} height={11.5} className={sel === no ? 'dm7-s-btnon' : 'dm7-s-field'} />
            <text x={8} y={y + 8.3} className={`dm7-s-t5 is-left${sel === no ? ' is-dark' : ''}`}>{`${s.ui.sceneCur === no ? '▶' : ''}${String(no).padStart(3, '0')}`}</text>
            <text x={34} y={y + 8.3} className={`dm7-s-t5 is-left${sel === no ? ' is-dark' : ''}`}>{e ? e.title : '- No Data -'}</text>
            <text x={160} y={y + 8.3} className={`dm7-s-t4 is-left${sel === no ? ' is-dark' : ''}`}>{e?.comment ?? ''}</text>
            {e?.focus && <rect x={248} y={y + 2} width={16} height={7.5} className="dm7-s-sta" />}
            {e?.focus && <text x={256} y={y + 7.8} className="dm7-s-t3 is-dark">Focus</text>}
            {e?.fadeOn && <rect x={266} y={y + 2} width={16} height={7.5} className="dm7-s-orange" />}
            {e?.fadeOn && <text x={274} y={y + 7.8} className="dm7-s-t3 is-dark">Fade</text>}
            <text x={306} y={y + 8.3} className={`dm7-s-t4 is-left${sel === no ? ' is-dark' : ''}`}>{e?.stamp ?? ''}</text>
          </g>
        )
      })}
      <Btn id="scene-up" x={400} y={56} w={22} h={70} text="▲" cls="t6" onClick={() => edit((d) => { d.ui.sceneTop = Math.max(0, top - ROWS) })} />
      <Btn id="scene-down" x={400} y={130} w={22} h={70} text="▼" cls="t6" onClick={() => edit((d) => { d.ui.sceneTop = Math.min(SCENE_MAX - ROWS, top + ROWS) })} />
      {([
        ['scene-store', 'Store', () => edit((d) => { if (d.ui.scene < 1) d.ui.scene = 1; kbdOpen(d, 'scene') })],
        ['scene-update', 'Update', () => edit(updateScene)],
        ['scene-recall', 'Recall', recall],
        ['scene-undo', 'Recall Undo', () => edit(undoRecall)],
        ['scene-dup', 'Duplicate', () => edit((d) => duplicateScene(d, sel))],
        ['scene-del', 'Delete', () => edit((d) => deleteScene(d, sel))],
        ['scene-clear', 'Clear Mix Data', () => edit(clearMix)],
      ] as [string, string, () => void][]).map(([id, t, f], k) => (
        <Btn key={id} id={id} x={428} y={52 + k * 24} w={104} h={21} text={t} cls={id === 'scene-recall' || id === 'scene-store' ? 't6' : 't5'} on={id === 'scene-recall'} onClick={f} />
      ))}
      <text x={8} y={214} className="dm7-s-t4 is-left">{`Total Scene Usage ${s.scenes.length} / ${SCENE_MAX}`}</text>
      <rect x={8} y={218} width={200} height={4} className="dm7-s-empty" />
      <rect x={8} y={218} width={(200 * s.scenes.length) / SCENE_MAX} height={4} className="dm7-s-sta" />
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

function OnRow({ s, from, x0, y, pitch, w, edit }: { s: Dm7State; from: number; x0: number; y: number; pitch: number; w: number; edit: Edit }) {
  return (
    <g>
      {Array.from({ length: 60 }, (_, k) => {
        const c = s.channels[from + k]
        return <rect key={k} data-meter-on={`ch${from + k + 1}`} x={x0 + k * pitch} y={y} width={w} height={4} className={c.mute ? 'dm7-s-meter' : 'dm7-s-on'}
          onClick={() => edit((d) => { d.channels[from + k].mute = !d.channels[from + k].mute })} />
      })}
    </g>
  )
}

export function MeterPage({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [post, setPost] = useState(false)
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
  const row = (from: number): [string, string, Pick][] =>
    Array.from({ length: 60 }, (_, k) => [`ch${from + k + 1}`, (from + k) % 12 === 0 ? `${from + k + 1}` : '', ch(from + k)])
  return (
    <g>
      <Check id="meter-prefader" x={W - 140} y={36} w={60} h={9} text="Pre Fader" on={!post} onClick={() => setPost(false)} />
      <Check id="meter-poston" x={W - 76} y={36} w={60} h={9} text="Post On" on={post} onClick={() => setPost(true)} />
      <Bars list={row(0)} x0={10} y={52} w={5.5} pitch={8.7} h={74} />
      <Bars list={row(60)} x0={10} y={146} w={5.5} pitch={8.7} h={74} />
      {[0, 60].map((from, r) => (
        <Blocks key={from} n={5} x0={10} y={50 + r * 94} pitch={8.7 * 12} h={78} id={(k) => `ch${from + k * 12 + 1}`}
          onTap={(k) => edit((d) => { d.ui.bank = 0; d.ui.layerL = from / 12 + k })} />
      ))}
      <OnRow s={s} from={0} x0={10} y={134} pitch={8.7} w={5.5} edit={edit} />
      <OnRow s={s} from={60} x0={10} y={228} pitch={8.7} w={5.5} edit={edit} />
    </g>
  )
}
