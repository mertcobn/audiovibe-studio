// SETUP › DM7 CONTROL SETUP (RM p.156-158) and the windows it opens for the unit: USER DEFINED KEYS and KNOBS with Target DM7 CONTROL
// (p.106-111) and CUSTOM FADER for E and F (p.104-105). 540 × 244 layout (parts.tsx).

import { useState, type ReactNode } from 'react'
import { assignAt, BANKS, JOG_TARGETS, KEY_COLOR_NAMES, KEY_COLORS, targetId, type Ctl, type CtlAssign, type Slot } from '../../model/ctl'
import { CHANNELS, DCAS, MATRICES, MIXES, type Dm7State } from '../../model/state'
import { CtlDeckBody, CtlWallBody } from '../ctl/Body'
import { useCtlOnline } from '../ctl/online'
import { choices, complete, knobLines, lcdLines } from '../ctl/fns'
import { Btn, Check, Dialog, Sheet, useSelTap, W, type Edit } from './parts'
import { kbdField, useTyped } from './touch'
import { Key2, Popup } from './UserPages'

/** A list button: the value, and its choices under it while open. */
function Pick({ up, id, x, y, title, value, list, open, onOpen, onPick }: { up?: boolean; id: string; x: number; y: number; title: string; value: string; list: readonly string[]; open: boolean; onOpen: (id: string) => void; onPick: (v: string) => void }) {
  const top = up ? y - list.length * 14 - 2 : y + 15.5
  return (
    <g>
      <text x={x + 36} y={y - 2.4} className="dm7-s-t4 is-bold">{title}</text>
      <Btn id={id} x={x} y={y} w={72} h={13.5} text={value} cls="t4" onClick={() => onOpen(open ? '' : id)} />
      {open && (
        <g data-sheet={`${id}-list`}>
          <rect x={x - 2} y={top - 1.5} width={76} height={list.length * 14 + 2} className="dm7-s-win" />
          {list.map((t, k) => <Check key={t} id={`${id}-${k}`} x={x} y={top + k * 14} w={72} h={12.5} text={t} cls="t4" on={t === value} onClick={() => { onPick(t); onOpen('') }} />)}
        </g>
      )}
    </g>
  )
}

/** The unit in two halves, as the manual's figure shows it. */
const Picture = () => (
  <g pointerEvents="none">
    <svg x={54} y={66} width={142} height={166} viewBox="18 68 374 450" preserveAspectRatio="xMidYMin meet"><CtlWallBody linked /><PictureKeys at={WALL_KEYS} /></svg>
    <svg x={236} y={66} width={142} height={166} viewBox="6 528 398 400" preserveAspectRatio="xMidYMin meet"><CtlDeckBody linked /><PictureKeys at={DECK_KEYS} /></svg>
  </g>
)
const PictureKeys = ({ at }: { at: number[][] }) => at.map(([x, y, w, h, c], k) => <rect key={k} x={x} y={y} width={w} height={h} rx={1} className={['dm7-s-black', 'dm7c-lcd', 'dm7c-skirt', 'dm7c-plate'][c]} />)
const WALL_KEYS = [
  ...[0, 1, 2, 3].map((k) => [73 + [0, 42, 87, 129][k], 131, 26, 19, 0]),
  ...[0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((k) => [73 + [0, 42, 87, 129][k], 250 + r * 111, 26, 19, 0])),
  ...[0, 1, 2].flatMap((r) => [[67, 187 + r * 111, 77, 46, 1], [158, 187 + r * 111, 77, 46, 1]]), [267, 108, 78, 44, 1], [267, 219, 78, 44, 1],
  ...[[272, 168], [315, 168], [272, 280], [315, 280], [268, 348], [318, 348]].map(([x, y]) => [x, y, 26, 26, 2]),
  ...[400, 436, 471].flatMap((y) => [[268, y, 26, 19, 0], [318, y, 26, 19, 0]]),
]
const DECK_KEYS = [
  [69, 552, 77, 22, 1], [226, 634, 79, 23, 1], [180, 845, 83, 25, 1], [274, 845, 83, 25, 1],
  ...[595, 623, 650].flatMap((y) => [[69, y, 32, 15, 0], [112, y, 32, 15, 0]]), ...[0, 1].map((k) => [64 + k * 44, 735, 27, 42, 3]),
  ...[[186, 557], [251, 557], [251, 597], [317, 597], [186, 637], [318, 637], [186, 679], [231, 679], [275, 679], [319, 679], [186, 732], [186, 767], [186, 794], [186, 895], [231, 895], [280, 895], [326, 895]].map(([x, y]) => [x, y, 26, 14, 0]),
  [188, 582, 22, 28, 2], [322, 540, 16, 34, 3],
]

export function ControlSetup({ s, edit }: { s: Dm7State; edit: Edit }) {
  const c = s.ctl
  const online = useCtlOnline()
  const [win, setWin] = useState<'' | 'keys' | 'knobs' | 'fader'>('')
  const [open, setOpen] = useState('')
  const set = (fn: (c: Ctl) => void) => edit((d) => fn(d.ctl as Ctl))
  const close = () => setWin('')
  if (win === 'fader') return <CustomFader s={s} edit={edit} onClose={close} />
  if (win) return <AssignWindow key={win} of={win} s={s} edit={edit} onClose={close} />
  const pick = (id: string, y: number, title: string, value: string, list: readonly string[], onPick: (v: string) => void) => <Pick key={id} up={y > 200} id={id} x={416} y={y} title={title} value={value} list={list} open={open === id} onOpen={setOpen} onPick={onPick} />
  const lists = [
    pick('ctl-encoder', 94, 'Encoder Assign', 'No Assign', ['No Assign'], () => {}),
    pick('ctl-decinc', 118, 'DEC / INC', c.decRecall ? 'With Recall' : 'Without Recall', ['Without Recall', 'With Recall'], (v) => set((x) => { x.decRecall = v === 'With Recall' })),
    pick('ctl-jog', 142, 'Jog Wheel Target', c.jogTarget, JOG_TARGETS, (v) => set((x) => { x.jogTarget = v })),
    pick('ctl-bay', 206, 'DM7 Control belong to', `Bay ${c.bay}`, ['Bay C', 'Bay L'], (v) => set((x) => { x.bay = v.slice(4) })),
  ]
  return (
    <g>
      <rect x={14} y={49} width={36} height={11} rx={1} className={online ? 'dm7-s-onbtn' : 'dm7-s-btn'} />
      <text data-ctl-online x={32} y={56.6} className={`dm7-s-t4 is-bold${online ? ' is-dark' : ''}`}>{online ? 'Online' : 'Offline'}</text>
      <Btn id="ctl-keys" x={56} y={49} w={68} h={13.5} text="User Defined Keys" cls="t3" onClick={() => setWin('keys')} />
      <Btn id="ctl-knobs" x={128} y={49} w={68} h={13.5} text="User Defined Knobs" cls="t3" onClick={() => setWin('knobs')} />
      <Btn id="ctl-fader" x={236} y={49} w={68} h={13.5} text="Custom Fader" cls="t4" onClick={() => setWin('fader')} />
      <Picture />
      {/* AFC Image needs the Theatre Package and a target outside the console, 5.1 Surround the surround buses: neither is here */}
      <text x={452} y={51} className="dm7-s-t4 is-bold">Panner Target</text>
      <rect x={416} y={53.5} width={72} height={13.5} rx={1} className="dm7-s-btn" /><text x={452} y={62} className="dm7-s-t4 is-dim">No Target</text>
      <Check id="ctl-autograb" x={416} y={69.5} w={72} h={13.5} text="Auto Grab" cls="t4" on={c.autoGrab} onClick={() => set((x) => { x.autoGrab = !x.autoGrab })} />
      <rect x={410} y={164} width={84} height={28} rx={2} className="dm7-s-group" />
      <text x={452} y={171} className="dm7-s-t4 is-bold">Controller Mode</text>
      {['Side Car', 'Remote'].map((t, k) => <Check key={t} id={`ctl-mode-${k}`} x={416 + k * 37} y={174.5} w={35} h={13.5} text={t} cls="t4" on={c.mode === t} onClick={() => edit((d) => { if (d.ctl.mode !== t && k) Object.assign(d.ctl, { scene: d.ui.scene, lights: { ...d.setup.lights } }); d.ctl.mode = t })} />)}
      {[...lists].sort((a, b) => Number(a.key === open) - Number(b.key === open))}
    </g>
  )
}

type Mode = '' | 'label' | 'clear' | 'copy' | 'paste'
/** What a key or knob is called on the assign screens: its label, or the function over its parameters. */
const nameOf = (of: 'keys' | 'knobs', a: CtlAssign): string => {
  if (!a.fn && !a.label) return 'No Assign'
  const [t, ...rest] = of === 'keys' ? lcdLines(a) : knobLines(a)
  return [t, rest.filter(Boolean).join(' ')].filter(Boolean).join('\n')
}

/** USER DEFINED KEYS (banks A-D; [F1] [F2] and [E1]-[E4] have none) or KNOBS 1-4 of the DM7 Control. */
function AssignWindow({ of, s, edit, onClose }: { of: 'keys' | 'knobs'; s: Dm7State; edit: Edit; onClose: () => void }) {
  const c = s.ctl
  const [bank, setBank] = useState(c.bank)
  const [mode, setMode] = useState<Mode>('')
  const [at, setAt] = useState<Slot | null>(null)
  const [held, setHeld] = useState<CtlAssign | null>(null)
  const [heldBank, setHeldBank] = useState<CtlAssign[] | null>(null)
  const [ask, setAsk] = useState<'' | 'clear' | 'paste'>('')
  const put = (slot: Slot, a: Partial<CtlAssign>) => edit((d) => { Object.assign(assignAt(d.ctl, slot), a) })
  const none = { fn: '', label: '', color: KEY_COLORS[0] }
  const tap = (slot: Slot) => {
    if (mode === 'clear') put(slot, none)
    else if (mode === 'copy') { setHeld({ ...assignAt(c, slot) }); setMode('paste') } else if (mode === 'paste') { if (held) put(slot, held) } else setAt(slot)
  }
  const row = of === 'keys' ? c.keys[bank] : c.knobs
  const putRow = (l: CtlAssign[]) => edit((d) => { const copy = l.map((a) => ({ ...a })); if (of === 'keys') d.ctl.keys[bank] = copy; else d.ctl.knobs = copy })
  const key = (slot: Slot, name: string, x: number, y: number, w = 84) => {
    const a = assignAt(c, slot)
    return (
      <g key={name}>
        <Key2 id={`assign-${name}`} x={x} y={y} w={w} h={24} text={nameOf(of, a)} on={false} onClick={() => tap(slot)} />
        <rect data-assign-color={name} x={x} y={y + 25} width={w} height={2.2} fill={a.color} />
        <text x={x + w / 2} y={y + 33.4} className="dm7-s-t3 is-bold">{name}</text>
      </g>
    )
  }
  const side = (id: string, x: number, y: number, t: string, on: boolean, onClick?: () => void) => <Key2 key={id} id={id} x={x} y={y} w={38} h={20} text={t} on={on} onClick={onClick} />
  if (at && mode !== 'label') return <FunctionWindow of={of} start={assignAt(c, at).fn} onClose={() => setAt(null)} onOk={(fn) => { put(at, { fn, label: '', color: fn ? (assignAt(c, at).color === KEY_COLORS[0] ? KEY_COLORS[5] : assignAt(c, at).color) : KEY_COLORS[0] }); setAt(null) }} />
  return (
    <Sheet id={`ctl-${of}`} title={`USER DEFINED ${of.toUpperCase()}`} onClose={onClose}>
      <text x={104} y={40} className="dm7-s-t4 is-bold">Target</text>
      <rect x={76} y={43} width={56} height={13} rx={1} className="dm7-s-btnon" /><text x={104} y={51.4} className="dm7-s-t4 is-dark">DM7 CONTROL</text>
      {of === 'keys' && <text x={270} y={40} className="dm7-s-t4 is-bold">Bank</text>}
      {of === 'keys' && BANKS.map((t, k) => <Check key={t} id={`assign-bank-${t.toLowerCase()}`} x={186 + k * 42} y={43} w={40} h={13} text={t} cls="t4" on={bank === k} onClick={() => setBank(k)} />)}
      <Check id="assign-label" x={424} y={43} w={56} h={13} text="Edit Label" cls="t4" on={mode === 'label'} onClick={() => { setMode(mode === 'label' ? '' : 'label'); setAt(null) }} />
      <rect x={10} y={66} width={46} height={80} rx={2} className="dm7-s-group" /><text x={33} y={74} className="dm7-s-t4 is-bold">Bank</text>
      {side('assign-bank-clear', 14, 78, 'Clear\nBank', false, () => setAsk('clear'))}
      {side('assign-bank-copy', 14, 100, 'Copy\nBank', !!heldBank, () => setHeldBank(row.map((a) => ({ ...a }))))}
      {side('assign-bank-paste', 14, 122, 'Paste\nBank', false, heldBank ? () => setAsk('paste') : undefined)}
      <rect x={484} y={66} width={46} height={80} rx={2} className="dm7-s-group" /><text x={507} y={74} className="dm7-s-t4 is-bold">{of === 'keys' ? 'Key' : 'Knob'}</text>
      {(['clear', 'copy', 'paste'] as const).map((t, k) => side(`assign-${t}`, 488, 78 + k * 22, t[0].toUpperCase() + t.slice(1), mode === t, t === 'paste' && !held ? undefined : () => setMode(mode === t ? '' : t)))}
      {of === 'keys'
        ? c.keys[bank].map((_, k) => key(['keys', bank, k], `${k + 1}`, 92 + (k % 4) * 90, 62 + Math.floor(k / 4) * 37))
        : c.knobs.map((_, k) => key(['knobs', k], `${k + 1}`, 92 + k * 90, 90))}
      {of === 'keys' && <rect x={66} y={174.5} width={410} height={0.8} className="dm7-s-head" />}
      {of === 'keys' && c.f.map((_, k) => key(['f', k], `F${k + 1}`, 66 + k * 69, 180, 65))}
      {of === 'keys' && c.ext.map((_, k) => key(['ext', k], `E${k + 1}`, 204 + k * 69, 180, 65))}
      {mode === 'label' && at && <LabelPopup s={s} edit={edit} a={assignAt(c, at)} onSet={(p) => put(at, p)} onClose={() => setAt(null)} />}
      {ask && <Dialog id="assign-ask" text={ask === 'clear' ? 'Clear Bank?' : 'Paste Bank?'} onAnswer={(ok) => { if (ok) putRow(ask === 'clear' ? row.map(() => none) : heldBank!); setAsk('') }} />}
    </Sheet>
  )
}

/** Edit Label: the LCD's title and the colour bar. */
function LabelPopup({ s, edit, a, onSet, onClose }: { s: Dm7State; edit: Edit; a: CtlAssign; onSet: (p: Partial<CtlAssign>) => void; onClose: () => void }) {
  useTyped(s, (f, t) => { if (f === 'ctl-label') onSet({ label: t }) })
  return (
    <Popup id="assign-label-edit" title="Edit Label" w={260} h={88}>
      <g data-screen-btn="assign-name" role="button" className="dm7-s-hit" onClick={() => edit((d) => kbdField(d, 'ctl-label', 10, 'Label', a.label))}>
        <rect x={60} y={18} width={140} height={15} rx={1} className="dm7-s-black" /><text x={130} y={28} className="dm7-s-t5 is-bold">{a.label}</text>
      </g>
      {KEY_COLORS.map((c, k) => (
        <g key={c} data-screen-btn={`assign-color-${KEY_COLOR_NAMES[k].toLowerCase()}`} role="button" className="dm7-s-hit" onClick={() => onSet({ color: c })}>
          <rect x={10 + k * 27} y={40} width={24} height={16} rx={1} fill={c} /><text x={22 + k * 27} y={61.5} className={`dm7-s-t2${a.color === c ? ' is-bold' : ' is-dim'}`}>{KEY_COLOR_NAMES[k]}</text>
        </g>
      ))}
      <Btn id="assign-label-ok" x={100} y={68} w={60} h={15} text="OK" cls="t5" onClick={onClose} />
    </Popup>
  )
}

/** Rows a column shows at once. */
const ROWS = 11
/** The window that assigns a function: Function, then Parameter 1-3. */
function FunctionWindow({ of, start, onOk, onClose }: { of: 'keys' | 'knobs'; start: string; onOk: (fn: string) => void; onClose: () => void }) {
  const [path, setPath] = useState(start)
  const [tops, setTops] = useState<Record<number, number>>({})
  const parts = path ? path.split('|') : []
  const col = (k: number): ReactNode => {
    const list = k ? (parts.length >= k ? choices(of, parts.slice(0, k).join('|')) : []) : ['No Assign', ...choices(of, '')]
    const sel = k ? parts[k] : parts[0] ?? 'No Assign'
    const last = Math.max(0, list.length - ROWS)
    const top = Math.min(last, tops[k] ?? Math.max(0, list.indexOf(sel) - 5))
    const move = (n: number) => setTops({ ...tops, [k]: Math.max(0, Math.min(last, top + n)) })
    const x = 12 + k * 130
    return (
      <g key={k} data-assign-col={k} onWheel={(e) => move(e.deltaY < 0 ? -3 : 3)}>
        <text x={x + 60} y={41} className="dm7-s-t4 is-bold">{k ? `Parameter ${k}` : 'Function'}</text>
        <rect x={x} y={45} width={124} height={ROWS * 15 + 3} rx={1} className="dm7-s-black" />
        {list.slice(top, top + ROWS).map((t, i) => (
          <Check key={t} id={`fn-${k}-${t}`} x={x + 2} y={47 + i * 15} w={last ? 104 : 120} h={13.5} text={t} cls="t4" on={t === sel} onClick={() => {
            setTops(Object.fromEntries(Object.entries({ ...tops, [k]: top }).filter(([c]) => Number(c) <= k)))
            setPath(!k && t === 'No Assign' ? '' : complete(of, [...parts.slice(0, k), t].join('|')))
          }} />
        ))}
        {last > 0 && <Btn id={`fn-${k}-up`} x={x + 108} y={47} w={14} h={80} text="▲" cls="t5" onClick={() => move(-ROWS + 1)} />}
        {last > 0 && <Btn id={`fn-${k}-down`} x={x + 108} y={130} w={14} h={80} text="▼" cls="t5" onClick={() => move(ROWS - 1)} />}
      </g>
    )
  }
  return (
    <Sheet id="ctl-fn" title={`USER DEFINED ${of === 'keys' ? 'KEY' : 'KNOB'}`} onClose={onClose}>
      {[0, 1, 2, 3].map(col)}
      <Btn id="fn-cancel" x={W / 2 - 70} y={222} w={64} h={16} text="CANCEL" cls="t5" onClick={onClose} />
      <Btn id="fn-ok" x={W / 2 + 6} y={222} w={64} h={16} text="OK" cls="t5" onClick={() => onOk(path)} />
    </Sheet>
  )
}

/** CUSTOM FADER for the unit's faders E and F. */
function CustomFader({ s, edit, onClose }: { s: Dm7State; edit: Edit; onClose: () => void }) {
  const [at, setAt] = useState(0)
  const [sel, setSel] = useState(false)
  const [list, setList] = useState(false)
  const [tab, setTab] = useState(0)
  const put = (t: string) => edit((d) => { d.ctl.faders[at] = t })
  useSelTap(s, sel && !list, put)
  const count = (n: number, kind: string, from = 1) => Array.from({ length: n }, (_, k) => `${kind} ${from + k}`)
  const tabs: [string, string[]][] = [['CH 1-60', count(60, 'ch')], ['CH 61-120', count(CHANNELS - 60, 'ch', 61)], ['MIX', count(MIXES, 'mix')], ['MATRIX / STEREO', [...count(MATRICES, 'mtx'), 'st', 'mono', 'mon']], ['DCA', count(DCAS, 'dca')]]
  if (list) {
    return (
      <Sheet id="ctl-ch" title="CH SELECT" onClose={() => setList(false)}>
        {tabs.map(([t], k) => <Check key={t} id={`ch-tab-${k}`} x={20 + k * 101} y={36} w={97} h={14} text={t} cls="t4" on={tab === k} onClick={() => setTab(k)} />)}
        {tabs[tab][1].map((t, k) => <Check key={t} id={`ch-${t}`} x={20 + (k % 10) * 50.4} y={58 + Math.floor(k / 10) * 24} w={47} h={21} text={targetId(t)} cls="t4" on={s.ctl.faders[at] === t} onClick={() => { put(t); setList(false) }} />)}
      </Sheet>
    )
  }
  return (
    <Sheet id="ctl-fader" title="CUSTOM FADER" onClose={onClose}>
      <rect x={60} y={44} width={70} height={14} rx={1} className="dm7-s-btnon" /><text x={95} y={53} className="dm7-s-t4 is-dark">DM7 CONTROL</text>
      <Check id="fader-bysel" x={420} y={44} w={60} h={14} text="Set by SEL" cls="t4" on={sel} onClick={() => setSel(!sel)} />
      {['E', 'F'].map((t, k) => (
        <g key={t}>
          <text x={220 + k * 100} y={90} className="dm7-s-t5 is-bold">{t}</text>
          <Check id={`fader-${t.toLowerCase()}`} x={180 + k * 100} y={96} w={80} h={36} text={targetId(s.ctl.faders[k])} cls="t6" on={at === k} onClick={() => (at === k ? setList(true) : setAt(k))} />
        </g>
      ))}
      <Btn id="fader-clear" x={420} y={190} w={60} h={20} text="Clear" cls="t5" onClick={() => put('')} />
    </Sheet>
  )
}
