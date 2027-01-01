// RECORDER (RM p.201-206): Recorder Input on the left, the USB sticks' song list and the transport in the middle, Playback Out on the
// right. What it asks for goes to recorder.ts. 540 × 244 layout (parts.tsx), under REC&PLAY's side tabs.

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Dm7Meters } from '../../meters'
import { cuedOut, toggleCueOut } from '../../model/cue'
import { OUTPUT_SOURCES, outputLabel } from '../../model/patch'
import { CHANNELS, type Dm7State } from '../../model/state'
import { ask as send, dm7Usb, freeText, listChanged, listed, openStick, pathText, timeText, usbOf } from '../../recorder'
import { Meter } from './Meter'
import { Btn, Check, Num, W, type Edit } from './parts'
import { kbdOpen } from './touch'

const ROWS = 7
/** A key held this long winds instead of skipping (RM p.205). */
const HOLD = 2000
/** What Recorder Input can take: the output buses and MONITOR, CUE and channels' Direct Outs, as an output port. */
const SOURCES = OUTPUT_SOURCES.filter((x) => !x.startsWith('ch'))
const FORMATS = ['WAV 96kHz 24bit', 'WAV 96kHz 16bit', 'WAV 48kHz 24bit', 'WAV 48kHz 16bit']
const COLS: [string, number, number][] = [['⧗', 86, 16], ['No.', 103, 22], ['✓', 126, 14], ['Song Title', 141, 155], ['Artist', 297, 90], ['Time', 388, 66]]

export function RecorderPage({ s, edit }: { s: Dm7State; edit: Edit }) {
  const u = useSyncExternalStore(dm7Usb.subscribe, dm7Usb.getState)
  const r = s.recorder
  const [pick, setPick] = useState<{ out: boolean; k: 0 | 1 } | null>(null)
  const [top, setTop] = useState(0)
  const [sure, setSure] = useState(false)
  const hold = useRef<{ t: ReturnType<typeof setTimeout>; on: boolean } | null>(null)
  useEffect(() => { void openStick() }, [])
  const ask = (cmd: string) => send(cmd, r)
  const list = listed(u)
  const cur = u.items.find((x) => x.id === u.cur)
  const now = u.items.find((x) => x.id === u.now)
  const recording = u.mode === 'rec' || u.mode === 'recpause'
  const total = recording ? 0 : (now?.secs ?? 0)

  const side = (x: number, out: boolean) => {
    const id = out ? 'out' : 'in'
    const cue = `rec ${id}`
    const gain = out ? r.outGain : r.inGain
    const level = (k: number) => (m: Dm7Meters) => m.rec[(out ? 2 : 0) + k]
    return (
      <g>
        <text x={x + 30} y={40} className="dm7-s-t5 is-bold">{out ? 'Playback' : 'Recorder'}</text>
        <text x={x + 30} y={46.5} className="dm7-s-t5 is-bold">{out ? 'Out' : 'Input'}</text>
        {([0, 1] as const).map((k) => (
          <g key={k}>
            <text x={x + 4} y={58 + k * 14} className="dm7-s-t4 is-bold">{k ? 'R' : 'L'}</text>
            <Btn id={`rec-${id}-${k ? 'r' : 'l'}`} x={x + 8} y={50 + k * 14} w={46} h={12} cls="t4" on={pick?.out === out && pick.k === k}
              text={out ? (r.outs[k] < 0 ? '---' : s.channels[r.outs[k]].name) : r.inputs[k] === 'off' ? '---' : outputLabel(r.inputs[k])} onClick={() => setPick(pick?.out === out && pick.k === k ? null : { out, k })} />
          </g>
        ))}
        <rect x={x + 14} y={80} width={34} height={80} rx={1} className="dm7-s-black" />
        <Meter x={x + 21} y={84} w={6} h={72} pick={level(0)} />
        <Meter x={x + 35} y={84} w={6} h={72} pick={level(1)} />
        <Num s={s} edit={edit} id={`rec-${id}-gain`} tt={`f:recorder.${id}Gain`} x={x + 12} y={164} w={38} title="Gain" value={gain.toFixed(1)} bar={(gain + 96) / 120} />
        <Check id={`rec-${id}-cue`} x={x + 16} y={190} w={30} h={13} text="CUE A" on={cuedOut(s, cue)} cls="t4" onClick={() => edit((d) => toggleCueOut(d, cue))} />
      </g>
    )
  }
  /** ⏮ and ⏭: a press skips, held for 2 s it winds. */
  const skip = (id: string, x: number, text: string, step: 1 | -1) => (
    <g data-screen-btn={id} role="button" className="dm7-s-hit"
      onPointerDown={() => { const h = { t: setTimeout(() => { h.on = true; ask(`wind ${step}`) }, HOLD), on: false }; hold.current = h }}
      onPointerUp={() => { const h = hold.current; hold.current = null; if (!h) return; clearTimeout(h.t); ask(h.on ? 'wind 0' : step > 0 ? 'ff' : 'rew') }}
      onPointerLeave={() => { const h = hold.current; hold.current = null; if (!h) return; clearTimeout(h.t); if (h.on) ask('wind 0') }}>
      <rect x={x} y={198} width={34} height={20} rx={1} className="dm7-s-btn" />
      <text x={x + 17} y={208} dominantBaseline="central" className="dm7-s-t7">{text}</text>
    </g>
  )
  const usb = usbOf(u)
  return (
    <g>
      {side(14, false)}
      {side(462, true)}
      <Check id="rec-usb1" x={86} y={34} w={22} h={12} text="USB 1" cls="t4" on={usb === 1} onClick={() => ask('usb 1')} />
      <Check id="rec-usb2" x={110} y={34} w={22} h={12} text="USB 2" cls="t4" on={usb === 2} onClick={() => ask('usb 2')} />
      <Btn id="rec-up" x={135} y={34} w={20} h={12} text="↑" cls="t5" onClick={() => ask('up')} />
      <rect x={159} y={33} width={120} height={14} rx={0.8} className="dm7-s-black" />
      <text x={162} y={38.5} className="dm7-s-t3 is-bold is-left">Path</text>
      <text x={162} y={45} className="dm7-s-t4 is-bold is-left" data-rec-path>{pathText(u)}</text>
      <text x={330} y={39} className="dm7-s-t3 is-bold is-end">Volume Name</text>
      <text x={330} y={45.5} className="dm7-s-t3 is-bold is-end">Free Size</text>
      <text x={334} y={39} className="dm7-s-t3 is-bold is-left">{`USB ${usb}`}</text>
      <text x={334} y={45.5} className="dm7-s-t3 is-bold is-left">{freeText(u)}</text>
      <Btn id="rec-load" x={410} y={34} w={44} h={12} text="Add Files" cls="t4" onClick={() => ask('load')} />
      {COLS.map(([t, x, w]) => (
        <g key={t}>
          <rect x={x} y={50} width={w} height={11} className="dm7-s-head" />
          <text x={x + w / 2} y={57} className="dm7-s-t4 is-bold">{t === 'Song Title' && !r.titles ? 'File Name' : t}</text>
        </g>
      ))}
      {Array.from({ length: ROWS }, (_, k) => {
        const x = list[top + k]
        const y = 62 + k * 12.5
        if (!x) return <g key={k}>{COLS.map(([c, cx, w]) => <rect key={c} x={cx} y={y} width={w} height={12.5} className="dm7-s-lcell" />)}</g>
        const open = () => (x.dir && u.cur === x.id ? ask(`open ${x.id}`) : ask(`pick ${x.id}`))
        return (
          <g key={k}>
            <g data-screen-btn={`rec-row-${top + k + 1}`} role="button" className="dm7-s-hit" onClick={open}>
              {COLS.map(([c, cx, w]) => <rect key={c} x={cx} y={y} width={w} height={12.5} className={u.cur === x.id ? 'dm7-s-rowon' : 'dm7-s-lcell'} />)}
              {u.now === x.id && <text x={94} y={y + 8.8} className="dm7-s-t5 is-bold">{u.mode === 'pause' ? '❙❙' : '▶'}</text>}
              <text x={114} y={y + 8.6} className="dm7-s-t5 is-bold">{top + k + 1}</text>
              {x.dir && <path d={`M145 ${y + 3.4}h4l1.4 1.4h5.4v5.4h-10.8z`} className="dm7-s-white" />}
              <text x={x.dir ? 160 : 145} y={y + 8.6} className="dm7-s-t5 is-bold is-left">{(r.titles ? x.title : x.file).slice(0, 34)}</text>
              <text x={300} y={y + 8.6} className="dm7-s-t5 is-bold is-left">{x.artist}</text>
              {!x.dir && <text x={450} y={y + 8.6} className="dm7-s-t5 is-bold is-end">{timeText(x.secs)}</text>}
            </g>
            {!x.dir && <Check id={`rec-check-${top + k + 1}`} x={129} y={y + 2.4} w={8} h={7.6} text={x.check ? '✓' : ''} on={x.check} cls="t3" onClick={() => ask(`check ${x.id}`)} />}
          </g>
        )
      })}
      <rect x={456} y={62} width={2.5} height={87.5} rx={1} className="dm7-s-scroll" />
      <rect data-screen-btn="rec-list-up" x={454} y={62} width={7} height={43} className="dm7-s-hitbox" onClick={() => setTop(Math.max(0, top - ROWS))} />
      <rect data-screen-btn="rec-list-down" x={454} y={106} width={7} height={43} className="dm7-s-hitbox" onClick={() => { if (top + ROWS < list.length) setTop(top + ROWS) }} />
      <Check id="rec-songtitle" x={86} y={153} w={28} h={12} text="Song Title" cls="t3" on={r.titles} onClick={() => edit((d) => { d.recorder.titles = true })} />
      <Check id="rec-filename" x={116} y={153} w={28} h={12} text="File Name" cls="t3" on={!r.titles} onClick={() => edit((d) => { d.recorder.titles = false })} />
      <Btn id="rec-edit" x={146} y={153} w={20} h={12} text="Edit" cls="t3" onClick={() => { if (cur) edit((d) => kbdOpen(d, r.titles ? 'rec title' : 'rec file', r.titles || cur.dir ? cur.title : cur.file.replace(/\.\w+$/, ''))) }} />
      <Btn id="rec-mkdir" x={170} y={153} w={24} h={12} text="Make Dir" cls="t3" onClick={() => edit((d) => kbdOpen(d, 'rec mkdir', ''))} />
      <Btn id="rec-move-up" x={196} y={153} w={24} h={12} text="Move ▲" cls="t3" onClick={() => ask('shift -1')} />
      <Btn id="rec-move-down" x={222} y={153} w={24} h={12} text="Move ▼" cls="t3" onClick={() => ask('shift 1')} />
      <Btn id="rec-delete" x={248} y={153} w={24} h={12} text="Delete" cls="t3" onClick={() => { if (cur) setSure(true) }} />
      <Btn id="rec-savefile" x={274} y={153} w={34} h={12} text="Save File" cls="t3" on={u.saving} onClick={() => ask('get')} />
      <Btn id="rec-savelist" x={380} y={153} w={34} h={12} text="Save List" cls="t3" on={list.some((x) => !x.dir) && listChanged(u)} onClick={() => ask('save')} />
      <Btn id="rec-reload" x={418} y={153} w={34} h={12} text="Reload" cls="t3" onClick={() => ask('reload')} />
      <rect x={86} y={169} width={300} height={24} rx={0.8} className="dm7-s-black" />
      <text x={90} y={190} className="dm7-s-t4 is-bold is-left" data-rec-time>{timeText(u.pos)}</text>
      <text x={382} y={190} className="dm7-s-t4 is-bold is-end">{timeText(Math.max(0, total - u.pos))}</text>
      <text x={236} y={180} className="dm7-s-t5 is-bold">{u.mode === 'ready' ? 'READY' : recording ? 'RECORDING' : (now?.title ?? '')}</text>
      <rect x={88} y={184} width={296} height={1} className="dm7-s-empty" />
      {total > 0 && <rect x={88} y={184} width={296 * Math.min(1, u.pos / total)} height={1} className="dm7-s-purple" />}
      {skip('rec-rew', 88, '⏮', -1)}
      <Btn id="rec-stop" x={124} y={198} w={34} h={20} text="■" cls="t7" onClick={() => ask('stop')} />
      <Btn id="rec-play" x={160} y={198} w={34} h={20} text="▶❙❙" cls="t6" on={u.mode === 'play' || u.mode === 'rec'} onClick={() => ask('play')} />
      {skip('rec-ff', 196, '⏭', 1)}
      <Btn id="rec-rec" x={246} y={198} w={34} h={20} text="●" cls="t7" on={recording || u.mode === 'ready'} onClick={() => ask('rec')} />
      <text x={325} y={202} className="dm7-s-t4 is-bold">Rec Format</text>
      <Btn id="rec-format" x={294} y={205} w={62} h={14} text={r.format} cls="t3" onClick={() => edit((d) => { d.recorder.format = FORMATS[(FORMATS.indexOf(r.format) + 1) % FORMATS.length] })} />
      <Check id="rec-single" x={392} y={176} w={26} h={14} text="Single" cls="t4" on={r.single} onClick={() => edit((d) => { d.recorder.single = !r.single })} />
      <Check id="rec-repeat" x={392} y={198} w={26} h={14} text="⟲" cls="t6" on={r.repeat} onClick={() => edit((d) => { d.recorder.repeat = !r.repeat })} />
      {pick && (
        <g data-rec-pick>
          <rect x={80} y={48} width={380} height={190} rx={2} className="dm7-s-win" />
          <text x={270} y={57} className="dm7-s-t5 is-bold">{`${pick.out ? 'Playback Out' : 'Recorder Input'} ${pick.k ? 'R' : 'L'}`}</text>
          <Btn id="rec-pick-close" x={444} y={50} w={13} h={10} text="×" cls="t6" onClick={() => setPick(null)} />
          {(pick.out ? Array.from({ length: CHANNELS + 1 }, (_, k) => k - 1) : SOURCES).map((x, k) => {
            const cols = pick.out ? 12 : 9
            const [w, h] = pick.out ? [30.6, 14.6] : [41, 17]
            const on = pick.out ? r.outs[pick.k] === x : r.inputs[pick.k] === x
            return (
              <Check key={x} id={`rec-pick-${pick.out ? Number(x) + 1 : x}`} x={86 + (k % cols) * w} y={64 + Math.floor(k / cols) * (h + 1)} w={w - 1} h={h} text={pick.out ? (Number(x) < 0 ? '---' : `CH ${Number(x) + 1}`) : x === 'off' ? '---' : outputLabel(String(x))} on={on} cls="t3"
                onClick={() => { edit((d) => { if (pick.out) d.recorder.outs[pick.k] = Number(x); else d.recorder.inputs[pick.k] = String(x) }); setPick(null) }} />
            )
          })}
        </g>
      )}
      {sure && cur && (
        <g data-rec-delete>
          <rect x={W / 2 - 110} y={96} width={200} height={52} rx={2} className="dm7-s-win" />
          <text x={W / 2 - 10} y={114} className="dm7-s-t6 is-bold">{`Delete ${cur.title}?`}</text>
          <Btn id="rec-delete-ok" x={W / 2 - 80} y={124} w={64} h={16} text="OK" cls="t6" onClick={() => { ask('delete'); setSure(false) }} />
          <Btn id="rec-delete-cancel" x={W / 2 - 4} y={124} w={64} h={16} text="Cancel" cls="t6" onClick={() => setSure(false)} />
        </g>
      )}
    </g>
  )
}
