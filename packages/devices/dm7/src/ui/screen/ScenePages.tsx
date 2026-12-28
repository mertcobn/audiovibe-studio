// The SCENE (RM p.73-90) and METER (p.382) screens inside the centre screen's window: Scene List with
// Store / Update / Recall / Undo / Duplicate / Delete / Clear Mix Data and, on the right of the list, Comment, Focus, Fade Time or
// Playback Link; Recall Safe and Global Paste; METER Input / Output / DCA. 540 × 244 layout (parts.tsx).

import { useState, useSyncExternalStore } from 'react'
import { MATRIX0, MIX0, ST_L, ST_R, STB_L, STB_R } from '../../audio/protocol'
import type { Dm7Meters } from '../../meters'
import { request } from '../../model/confirm'
import { clearMix, deleteScene, duplicateScene, FOCUS_PARAMS, SCENE_MAX, sceneAt, sceneOrder, selectCurrent, type SortKey, toggleProtect, undoDelete, undoRecall, undoUpdate } from '../../model/scenes'
import { ALL_BITS, type Dm7State, type SceneEntry, type SceneFocus } from '../../model/state'
import { dm7Usb, linkable, timeText } from '../../recorder'
import { FocusGrid } from './FocusGrid'
import { Meter } from './Meter'
import { Btn, Check, Dialog, Num, Sheet, useSelTap, W, type Edit } from './parts'
import { kbdOpen } from './touch'

const ROWS = 12
type View = 'list' | 'comment' | 'focus' | 'fade' | 'play'
type Cols = [string, number, number][]
const LEFT: Cols = [['⧗', 15, 20], ['No.', 36, 31], ['Title', 68, 113], ['', 183, 17]]
/** RM p.73: columns ⧗ / No. / Title / lock, then what the view shows (p.75, 76, 79, 83). */
const RIGHT: Record<View, Cols> = {
  list: [['Comment', 202, 147], ['Status', 350, 50], ['Time Stamp', 402, 51]],
  comment: [['Comment', 202, 147], ['Status', 350, 50], ['Time Stamp', 402, 51]],
  focus: [['Focus', 202, 40], ['Set', 243, 30], ['Focus Parameter', 274, 179]],
  fade: [['Fade', 202, 40], ['Individual', 243, 44], ['Set', 288, 30], ['Fade Time', 319, 134]],
  play: [['Play', 202, 40], ['Song', 243, 150], ['Offset', 394, 59]],
}
/** Sort buttons (RM p.73): the column headers that sort the list. */
const SORT_KEYS: Record<string, SortKey> = { 'No.': 'no', Title: 'title', Comment: 'comment', 'Time Stamp': 'stamp' }
function SceneList({ s, edit, view, open }: { s: Dm7State; edit: Edit; view: View; open: (w: 'focus' | 'fade' | 'play', no: number) => void }) {
  const [sort, setSort] = useState<{ by: SortKey; up: boolean }>({ by: 'no', up: true })
  const order = sceneOrder(s, sort.by, sort.up)
  const top = Math.min(s.ui.sceneTop, Math.max(0, order.length - ROWS))
  const sel = s.ui.scene
  const cols = [...LEFT, ...RIGHT[view]]
  /** No. or Title pressed: the list sorts by it; pressed again, the other way round (RM p.73). */
  const sortBy = (by: SortKey) => { setSort({ by, up: sort.by === by ? !sort.up : true }); edit((d) => { d.ui.sceneTop = 0 }) }
  const rowH = 13.4
  const cur = s.ui.sceneCur
  const change = (no: number, fn: (e: SceneEntry) => void) => edit((d) => { const e = d.scenes.find((x) => x.no === no); if (e) fn(e as SceneEntry) })
  const cells = (e: SceneEntry, y: number, g: boolean) => {
    const { no } = e
    const txt = `dm7-s-t5 is-bold is-left${g ? ' is-green' : ''}`
    const b = { y: y + 1.2, h: rowH - 2.4, cls: 't4' }
    if (view === 'focus') {
      const bits = e.sel.ch.reduce((x, v, i) => (e.sel.chOn[i] ? x | v : x), 0)
      const same = e.sel.ch.reduce((x, v, i) => (e.sel.chOn[i] ? x & v : 0), ALL_BITS)
      return (
        <g>
          <Check id={`focus-on-${no}`} x={204} w={36} {...b} text="Focus" on={e.focus} onClick={() => change(no, (x) => { x.focus = !x.focus })} />
          <Btn id={`focus-set-${no}`} x={245} w={26} {...b} text="Set" onClick={() => open('focus', no)} />
          {FOCUS_PARAMS.map((p, k) => <rect key={p} x={277 + k * 8.7} y={y + 3} width={7.4} height={rowH - 6} rx={0.8} className={!(bits & (1 << k)) ? 'dm7-s-empty' : same & (1 << k) ? 'dm7-s-onbtn' : 'dm7-s-cyan'} />)}
        </g>
      )
    }
    if (view === 'fade') return (
      <g>
        <Check id={`fade-on-${no}`} x={204} w={36} {...b} text="Fade" on={e.fadeOn} onClick={() => change(no, (x) => { x.fadeOn = !x.fadeOn })} />
        <Check id={`fade-ind-${no}`} x={245} w={40} {...b} text="Individual" on={e.fader.ind} onClick={() => change(no, (x) => { x.fader.ind = !x.fader.ind })} />
        <Btn id={`fade-set-${no}`} x={290} w={26} {...b} text="Set" onClick={() => open('fade', no)} />
        <text x={386} y={y + 9} className={`dm7-s-t5 is-bold${g ? ' is-green' : ''}`}>{e.fader.ind ? '----' : `${e.fade.toFixed(1)} sec`}</text>
      </g>
    )
    if (view === 'play') return (
      <g>
        <Check id={`play-on-${no}`} x={204} w={36} {...b} text="Play" on={e.play} onClick={() => change(no, (x) => { x.play = !x.play })} />
        <Btn id={`play-song-${no}`} x={245} w={146} {...b} text={e.songTitle || e.song || '--- NO ASSIGN ---'} onClick={() => open('play', no)} />
        <text x={423} y={y + 9} className={`dm7-s-t5 is-bold${g ? ' is-green' : ''}`}>{`${e.offset.toFixed(1)} sec`}</text>
      </g>
    )
    return (
      <g>
        {view === 'comment'
          ? <Btn id={`comment-${no}`} x={204} w={143} {...b} text={e.comment || '----'} onClick={() => edit((d) => { d.ui.scene = no; kbdOpen(d, 'comment') })} />
          : <text x={205} y={y + 8.6} className={txt}>{e.comment}</text>}
        {([['Focus', e.focus, 'dm7-s-sta'], ['Fade', e.fadeOn, 'dm7-s-yellow'], ['Play', e.play, 'dm7-s-onbtn']] as const).filter((x) => x[1]).map(([t, , cls], k) => (
          <g key={t}>
            <rect x={354 + (k % 2) * 22} y={y + 1.6 + Math.floor(k / 2) * 5.4} width={20} height={4.6} rx={0.6} className={cls} />
            <text x={364 + (k % 2) * 22} y={y + 5.2 + Math.floor(k / 2) * 5.4} className="dm7-s-t3 is-dark is-bold">{t}</text>
          </g>
        ))}
        <text x={405} y={y + 5.8} className={`dm7-s-t4 is-bold is-left${g ? ' is-green' : ''}`}>{e.stamp.split(' ')[0]}</text>
        <text x={405} y={y + 11.4} className={`dm7-s-t4 is-bold is-left${g ? ' is-green' : ''}`}>{e.stamp.split(' ')[1] ?? ''}</text>
      </g>
    )
  }
  return (
    <g>
      {cols.map(([t, x, w], k) => (
        <g key={k}>
          <rect x={x} y={50} width={w} height={11} className="dm7-s-head" />
          {k === 3
            ? <g><path d={`M${x + 6.6} ${55} v-1.4 a1.9 1.9 0 0 1 3.8 0 v1.4`} className="dm7-s-lock" /><rect x={x + 5.6} y={55} width={5.8} height={4.2} rx={0.5} className="dm7-s-white" /></g>
            : SORT_KEYS[t]
              ? <g data-screen-btn={`scene-sort-${SORT_KEYS[t]}`} role="button" className="dm7-s-hit" onClick={() => sortBy(SORT_KEYS[t])}><text x={x + w / 2} y={57.2} className="dm7-s-t4 is-bold">{t}</text></g>
              : k === 0
                ? <g data-screen-btn="scene-current" role="button" className="dm7-s-hit" onClick={() => edit(selectCurrent)}><text x={x + w / 2} y={57.2} className="dm7-s-t4 is-bold">{t}</text></g>
                : <text x={x + w / 2} y={57.2} className="dm7-s-t4 is-bold">{t}</text>}
        </g>
      ))}
      {Array.from({ length: ROWS }, (_, k) => {
        const no = order[top + k]
        if (no === undefined || no > SCENE_MAX) return null
        const e = sceneAt(s, no)
        const y = 62.5 + k * rowH
        const g = cur === no
        return (
          <g key={no}>
            <g data-screen-btn={`scene-row-${no}`} role="button" className="dm7-s-hit" onClick={() => edit((d) => { d.ui.scene = no })}>
              {cols.map(([, x, w], c) => <rect key={c} x={x} y={y} width={w} height={rowH} className={sel === no ? 'dm7-s-rowsel' : 'dm7-s-lcell'} />)}
              {g && <text x={25} y={y + 9} className="dm7-s-t6 is-bold is-green">{'>'}</text>}
              {e && <text x={51.5} y={y + 8.6} className={`dm7-s-t5 is-bold${g ? ' is-green' : ''}`}>{`${no}.00`}</text>}
              {e && <text x={71} y={y + 8.6} className={`dm7-s-t5 is-bold is-left${g ? ' is-green' : ''}`}>{e.title}</text>}
            </g>
            {e && (
              <g data-screen-btn={`scene-lock-${no}`} role="button" className="dm7-s-hit" onClick={() => edit((d) => toggleProtect(d, no))}>
                <path d={`M${189.6} ${y + 5.6} v-1.4 a1.9 1.9 0 0 1 3.8 0 v1.4`} className={e.protect ? 'dm7-s-lock is-on' : 'dm7-s-lock'} />
                <rect x={188.6} y={y + 5.6} width={5.8} height={4.2} rx={0.5} className={e.protect ? 'dm7-s-yellow' : 'dm7-s-empty'} />
              </g>
            )}
            {e && cells(e, y, g)}
          </g>
        )
      })}
      {/* the purple scroll bar right of the list: its top half scrolls up, its bottom half down */}
      <rect x={456} y={62.5} width={3} height={ROWS * rowH} rx={1} className="dm7-s-scroll" />
      <g data-screen-btn="scene-up" role="button" className="dm7-s-hit" onClick={() => edit((d) => { d.ui.sceneTop = Math.max(0, top - ROWS) })}>
        <rect x={454} y={62.5} width={7} height={(ROWS * rowH) / 2} className="dm7-s-hitbox" />
      </g>
      <g data-screen-btn="scene-down" role="button" className="dm7-s-hit" onClick={() => edit((d) => { d.ui.sceneTop = Math.min(Math.max(0, order.length - ROWS), top + ROWS) })}>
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
      <Btn id="scene-update" x={497} y={182} w={35} h={14} text="Update" cls="t5" onClick={() => edit((d) => request(d, 'update'))} />
      <Btn id="scene-undo" x={469} y={201} w={23} h={13} text="Undo" cls="t4" onClick={() => edit(undoRecall)} />
      <text x={494.5} y={209} className="dm7-s-t4 is-gray">-</text>
      <Btn id="scene-recall" x={497} y={201} w={35} h={14} text="Recall" cls="t5" onClick={() => edit((d) => request(d, 'recall'))} />
      <rect x={465} y={220} width={70} height={18} rx={1.5} className="dm7-s-group" />
      <text x={468} y={227} className="dm7-s-t4 is-bold is-left">Total Scene Usage</text>
      <text x={532} y={235} className="dm7-s-t4 is-bold is-end"><tspan className="dm7-s-t6">{s.scenes.length}</tspan>{` / ${SCENE_MAX} Used`}</text>
    </g>
  )
}

/** The scene a window belongs to, top left (RM p.77). */
const SceneTag = ({ e }: { e: SceneEntry }) => (
  <g>
    <rect x={18} y={20.5} width={120} height={9} rx={1} className="dm7-s-black" />
    <text x={24} y={27.4} className="dm7-s-t5 is-left is-bold">{`${e.no}.00  ${e.title}`}</text>
  </g>
)
const same = (a: SceneFocus, b: SceneFocus) => JSON.stringify(a) === JSON.stringify(b)

/** FOCUS window (RM p.77-78): the changes wait for Apply; Revert drops them. */
function FocusWindow({ s, e, edit, onClose }: { s: Dm7State; e: SceneEntry; edit: Edit; onClose: () => void }) {
  const [f, setF] = useState<SceneFocus>(e.sel)
  const [sure, setSure] = useState(false)
  const dirty = !same(f, e.sel)
  return (
    <Sheet id="focus" title="FOCUS" onClose={onClose}>
      <SceneTag e={e} />
      <FocusGrid s={s} value={f} prefix="focus" onChange={setF} />
      <Btn id="focus-revert" x={18} y={46} w={40} h={13} text="Revert" on={dirty} cls="t4" onClick={() => setF(e.sel)} />
      <Btn id="focus-apply" x={18} y={62} w={40} h={13} text="Apply" on={dirty} cls="t4" onClick={() => { if (dirty) setSure(true) }} />
      {sure && <Dialog id="focus-ask" text="Apply Focus?" onAnswer={(ok) => { setSure(false); if (ok) edit((d) => { const x = d.scenes.find((y) => y.no === e.no); if (x) x.sel = f }) }} />}
    </Sheet>
  )
}

const FADE_TABS = ['CH1-60', 'CH61-120', 'DCA']
/** FADE TIME and INDIVIDUAL FADE TIME windows (RM p.80-81). */
function FadeWindow({ s, e, edit, onClose }: { s: Dm7State; e: SceneEntry; edit: Edit; onClose: () => void }) {
  const [tab, setTab] = useState(0)
  const [bySel, setBySel] = useState(false)
  const [at, setAt] = useState(-1)
  const n = s.scenes.indexOf(e)
  const f = e.fader
  const dca = tab === 2
  const from = tab * 60
  const change = (fn: (x: SceneEntry['fader']) => void) => edit((d) => { fn(d.scenes[n].fader) })
  const flip = (i: number, isDca: boolean) => change((x) => { const l = isDca ? x.dca : x.ch; l[i] = !l[i] })
  useSelTap(s, bySel, (id) => { const m = /^(ch|dca) (\d+)$/.exec(id); if (m) flip(Number(m[2]) - 1, m[1] === 'dca') })
  const all = (on: boolean) => change((x) => { x.ch = x.ch.map(() => on); x.dca = x.dca.map(() => on) })
  const base = `f:scenes.${n}.fader.`
  return (
    <Sheet id="fade" title={f.ind ? 'INDIVIDUAL FADE TIME' : 'FADE TIME'} onClose={onClose}>
      <SceneTag e={e} />
      {FADE_TABS.map((t, k) => <Check key={t} id={`fade-tab-${k + 1}`} x={18 + k * 52} y={34} w={50} h={12} text={t} on={tab === k} cls="t4" onClick={() => { setTab(k); setAt(-1) }} />)}
      <Check id="fade-bysel" x={318} y={34} w={50} h={12} text="Set by SEL" on={bySel} cls="t4" onClick={() => setBySel(!bySel)} />
      <Btn id="fade-allon" x={430} y={34} w={48} h={12} text={f.ind ? 'Select All' : 'All On'} cls="t4" onClick={() => all(true)} />
      <Btn id="fade-alloff" x={482} y={34} w={48} h={12} text={f.ind ? 'Unselect' : 'All Off'} cls="t4" onClick={() => all(false)} />
      {Array.from({ length: dca ? 24 : 60 }, (_, k) => {
        const i = from * (dca ? 0 : 1) + k
        const on = dca ? f.dca[i] : f.ch[i]
        const x = 18 + (k % 12) * 43
        const y = 50 + Math.floor(k / 12) * 28
        const [secs, off] = dca ? [f.dcaTime[i], f.dcaOffset[i]] : [f.chTime[i], f.chOffset[i]]
        return (
          <g key={i} data-screen-btn={`fade-${dca ? 'dca' : 'ch'}-${i + 1}`} role="button" className="dm7-s-hit" onClick={() => (f.ind && on ? setAt(at === i ? -1 : i) : flip(i, dca))}>
            <rect x={x} y={y} width={41} height={26} rx={1} className={at === i ? 'dm7-s-field is-tt' : on ? 'dm7-s-btnon' : 'dm7-s-btn'} />
            <text x={x + 20.5} y={y + (f.ind ? 7 : 11)} className={`dm7-s-t4 is-bold${on && at !== i ? ' is-dark' : ''}`}>{dca ? `DCA ${i + 1}` : `CH ${i + 1}`}</text>
            {f.ind
              ? <text x={x + 20.5} y={y + 15} className={`dm7-s-t4 is-bold${on && at !== i ? ' is-dark' : ''}`}>{`${secs.toFixed(1)}s`}</text>
              : <text x={x + 20.5} y={y + 20} className={`dm7-s-t4 is-bold${on ? ' is-dark' : ''}`}>{dca ? s.dcas[i].name : s.channels[i].name}</text>}
            {f.ind && <text x={x + 20.5} y={y + 22.5} className={`dm7-s-t3 is-bold${on && at !== i ? ' is-dark' : ''}`}>{`${off.toFixed(1)}s`}</text>}
          </g>
        )
      })}
      {!f.ind && <Num s={s} edit={edit} id="fade-time" tt={`f:scenes.${n}.fade`} x={240} y={208} w={60} h={24} title="Fade Time" value={`${e.fade.toFixed(1)}`} bar={e.fade / 60} />}
      {f.ind && at >= 0 && (
        <g>
          <rect x={150} y={194} width={240} height={46} rx={2} className="dm7-s-win" />
          <text x={176} y={220} className="dm7-s-t6 is-bold">{dca ? `DCA ${at + 1}` : `CH ${at + 1}`}</text>
          {!dca && <Check id="fade-fader" x={206} y={200} w={34} h={15} text="Fader" on={f.fader[at]} cls="t5" onClick={() => change((x) => { x.fader[at] = !x.fader[at] })} />}
          {!dca && <Check id="fade-pan" x={206} y={219} w={34} h={15} text="Pan" on={f.pan[at]} cls="t5" onClick={() => change((x) => { x.pan[at] = !x.pan[at] })} />}
          <Num s={s} edit={edit} id="fade-ind-time" tt={`${base}${dca ? 'dcaTime' : 'chTime'}.${at}`} x={250} y={204} w={56} h={26} title="Fade Time" value={(dca ? f.dcaTime : f.chTime)[at].toFixed(1)} />
          <Num s={s} edit={edit} id="fade-ind-offset" tt={`${base}${dca ? 'dcaOffset' : 'chOffset'}.${at}`} x={312} y={204} w={56} h={26} title="Start Offset" value={(dca ? f.dcaOffset : f.chOffset)[at].toFixed(1)} />
          <Btn id="fade-ind-off" x={373} y={196} w={14} h={10} text="×" cls="t5" onClick={() => { flip(at, dca); setAt(-1) }} />
        </g>
      )}
    </Sheet>
  )
}

/** PLAYBACK LINK window (RM p.84): the songs of /YPE/SONGS on USB 1, --- NO ASSIGN --- first; OK keeps the choice. */
function LinkWindow({ s, e, edit, onClose }: { s: Dm7State; e: SceneEntry; edit: Edit; onClose: () => void }) {
  const usb = useSyncExternalStore(dm7Usb.subscribe, dm7Usb.getState)
  const [song, setSong] = useState(e.song)
  const [top, setTop] = useState(0)
  const [titles, setTitles] = useState(true)
  const was = useState(e.offset)[0]
  const n = s.scenes.indexOf(e)
  const songs = linkable(usb)
  const list = [null, ...songs]
  const cols: Cols = [['No.', 30, 34], [titles ? 'Song Title' : 'File Name', 65, 250], ['Artist', 316, 120], ['Time', 437, 60]]
  const done = (ok: boolean) => {
    edit((d) => {
      const x = d.scenes[n]
      if (ok) Object.assign(x, { song, songTitle: songs.find((y) => y.file === song)?.title ?? (song === e.song ? e.songTitle : '') })
      else x.offset = was
    })
    onClose()
  }
  return (
    <Sheet id="link" title="PLAYBACK LINK" onClose={() => done(false)}>
      <SceneTag e={e} />
      <rect x={30} y={35} width={200} height={14} rx={0.8} className="dm7-s-black" />
      <text x={34} y={44.5} className="dm7-s-t5 is-bold is-left">Path  /YPE/SONGS</text>
      <Check id="link-titles" x={390} y={35} w={52} h={14} text="Song Title" on={titles} cls="t4" onClick={() => setTitles(true)} />
      <Check id="link-files" x={445} y={35} w={52} h={14} text="File Name" on={!titles} cls="t4" onClick={() => setTitles(false)} />
      {cols.map(([t, x, w]) => <g key={t}><rect x={x} y={53} width={w} height={11} className="dm7-s-head" /><text x={x + w / 2} y={60.4} className="dm7-s-t4 is-bold">{t}</text></g>)}
      {list.slice(top, top + 9).map((x, k) => {
        const y = 65 + k * 14
        return (
          <g key={x?.id ?? 0} data-screen-btn={`link-row-${top + k}`} role="button" className="dm7-s-hit" onClick={() => setSong(x?.file ?? '')}>
            {cols.map(([t, cx, w]) => <rect key={t} x={cx} y={y} width={w} height={13.4} className={song === (x?.file ?? '') ? 'dm7-s-rowon' : 'dm7-s-lcell'} />)}
            {x && <text x={47} y={y + 9.4} className="dm7-s-t5 is-bold">{top + k}</text>}
            <text x={70} y={y + 9.4} className="dm7-s-t5 is-bold is-left">{x ? (titles ? x.title : x.file) : '--- NO ASSIGN ---'}</text>
            {x && <text x={320} y={y + 9.4} className="dm7-s-t5 is-bold is-left">{x.artist}</text>}
            {x && <text x={492} y={y + 9.4} className="dm7-s-t5 is-bold is-end">{timeText(x.secs)}</text>}
          </g>
        )
      })}
      <Btn id="link-up" x={502} y={65} w={18} h={20} text="▲" cls="t5" onClick={() => setTop(Math.max(0, top - 9))} />
      <Btn id="link-down" x={502} y={171} w={18} h={20} text="▼" cls="t5" onClick={() => setTop(Math.max(0, Math.min(list.length - 9, top + 9)))} />
      <Num s={s} edit={edit} id="link-offset" tt={`f:scenes.${n}.offset`} x={30} y={204} w={70} h={26} title="Offset" value={`${e.offset.toFixed(1)} sec`} bar={e.offset / 99} />
      <Btn id="link-cancel" x={360} y={208} w={66} h={18} text="Cancel" cls="t6" onClick={() => done(false)} />
      <Btn id="link-ok" x={431} y={208} w={66} h={18} text="OK" cls="t6" onClick={() => done(true)} />
    </Sheet>
  )
}

function RecallSafe({ s, edit }: { s: Dm7State; edit: Edit }) {
  return <FocusGrid s={s} value={s.safe} prefix="safe" onChange={(f) => edit((d) => { d.safe = f })} />
}

function GlobalPaste({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [params, setParams] = useState<number[]>([])
  const [to, setTo] = useState<number[]>([])
  const [top, setTop] = useState(0)
  const ch = s.ui.selected
  const flip = (l: number[], v: number) => (l.includes(v) ? l.filter((n) => n !== v) : [...l, v])
  return (
    <g>
      <text x={10} y={58} className="dm7-s-t6 is-left is-bold">{`CH${ch + 1} ${s.channels[ch].name}`}</text>
      <text x={150} y={58} className="dm7-s-t5 is-left is-bold" data-gp-status>{`${params.length} parameters  ›  ${to.length} scenes`}</text>
      {FOCUS_PARAMS.map((c, k) => (
        <Check key={c} id={`gp-param-${k + 1}`} x={10 + (k % 10) * 52.4} y={64 + Math.floor(k / 10) * 17} w={50.4} h={15} text={c} on={params.includes(k)} cls="t3" onClick={() => setParams(flip(params, k))} />
      ))}
      <Btn id="gp-clear" x={430} y={48} w={50} h={13} text="Clear" cls="t4" onClick={() => setParams([])} />
      <text x={10} y={112} className="dm7-s-t5 is-left is-bold">Destination Scene</text>
      {s.scenes.slice(top, top + 40).map((e, k) => (
        <Check key={e.no} id={`gp-scene-${e.no}`} x={10 + (k % 8) * 65} y={117 + Math.floor(k / 8) * 17} w={62} h={15} text={`${e.no} ${e.title}`} on={to.includes(e.no)} cls="t4" onClick={() => setTo(flip(to, e.no))} />
      ))}
      <Btn id="gp-up" x={186} y={210} w={20} h={18} text="▲" cls="t5" onClick={() => setTop(Math.max(0, top - 40))} />
      <Btn id="gp-down" x={210} y={210} w={20} h={18} text="▼" cls="t5" onClick={() => { if (top + 40 < s.scenes.length) setTop(top + 40) }} />
      <Btn id="gp-all" x={10} y={210} w={60} h={18} text="All" cls="t5" onClick={() => setTo(s.scenes.map((e) => e.no))} />
      <Btn id="gp-none" x={74} y={210} w={60} h={18} text="Clear" cls="t5" onClick={() => setTo([])} />
      <Btn id="gp-paste" x={W - 100} y={208} w={90} h={20} text="Paste" cls="t6" on={params.length > 0 && to.length > 0} onClick={() => { if (params.length && to.length) edit((d) => request(d, 'paste', { ch, params, nos: to })) }} />
    </g>
  )
}

const VIEWS: Record<number, View> = { 1: 'focus', 2: 'fade', 3: 'play', 6: 'comment' }
export function ScenePage({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [win, setWin] = useState<{ w: 'focus' | 'fade' | 'play'; no: number } | null>(null)
  const e = win && sceneAt(s, win.no)
  const close = () => setWin(null)
  if (s.ui.tab === 4) return <RecallSafe s={s} edit={edit} />
  if (s.ui.tab === 5) return <GlobalPaste s={s} edit={edit} />
  return (
    <g>
      <SceneList s={s} edit={edit} view={VIEWS[s.ui.tab] ?? 'list'} open={(w, no) => setWin({ w, no })} />
      {e && win.w === 'focus' && <FocusWindow s={s} e={e} edit={edit} onClose={close} />}
      {e && win.w === 'fade' && <FadeWindow s={s} e={e} edit={edit} onClose={close} />}
      {e && win.w === 'play' && <LinkWindow s={s} e={e} edit={edit} onClose={close} />}
    </g>
  )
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
