// USER SETUP (RM p.98-99): who is logged in, CREATE USER KEY (p.112-114) and GUEST USER LEVEL (p.115). The rules: model/users.ts.
// Custom Fader, User Defined Knobs and User Defined Keys have no screens on the site, so their keys are left out. 540 × 244 layout.

import { useState } from 'react'
import type { Draft } from 'immer'
import type { Dm7State } from '../../model/state'
import {
  askedPass, clearKey, COMMENT_LEN, DCA_AT, decodeKey, encodeKey, KEY_SLOTS, levelOf, LEVEL_STRIPS, login, loginUsb, MIX_AT, MTX_AT, NAME_LEN, newKey, PASS_LEN, powerful, saveKey, setAll, setPass, ST_AT, stripBits, fullBits,
  userName, type LevelFlag, type UserKey, type UserLevel,
} from '../../model/users'
import { Btn, Check, H, Sheet, useSelTap, W, type Edit } from './parts'
import { Preference } from './PrefPage'
import { kbdField, useTyped } from './touch'

const Panel = ({ x, y, w, h }: { x: number; y: number; w: number; h: number }) => <rect x={x} y={y} width={w} height={h} rx={1.5} className="dm7-s-group" />
/** A black field that opens the keyboard. */
function Field({ id, x, y, w, text, onClick }: { id: string; x: number; y: number; w: number; text: string; onClick?: () => void }) {
  return (
    <g data-screen-btn={id} role={onClick ? 'button' : undefined} className="dm7-s-hit" onClick={onClick}>
      <rect x={x} y={y} width={w} height={15} rx={1} className="dm7-s-black" />
      <text x={x + w / 2} y={y + 10} className="dm7-s-t4 is-bold">{text}</text>
    </g>
  )
}
/** The name over two lines on a key. */
export function Key2({ id, x, y, w, h, text, on, onClick }: { id: string; x: number; y: number; w: number; h: number; text: string; on: boolean; onClick?: () => void }) {
  const lines = text.split('\n')
  return (
    <g data-screen-btn={id} role={onClick ? 'button' : undefined} className="dm7-s-hit" onClick={onClick}>
      <rect x={x} y={y} width={w} height={h} rx={1} className={on ? 'dm7-s-btnon' : 'dm7-s-btn'} />
      {lines.map((t, k) => <text key={k} x={x + w / 2} y={y + h / 2 + 1.7 + (k - (lines.length - 1) / 2) * 5.4} className={`dm7-s-t3 is-bold${on ? ' is-dark' : ''}`}>{t}</text>)}
    </g>
  )
}

// ---- the rights
/** Groups of Ch Operation: label, first strip, strips, column (0-4, 5 the DCAs), row. */
const GROUPS: [string, number, number, number, number][] = [
  ...Array.from({ length: 10 }, (_, k): [string, number, number, number, number] => [`CH${k * 12 + 1}-${k * 12 + 12}`, k * 12, 12, k % 5, Math.floor(k / 5)]),
  ...Array.from({ length: 4 }, (_, k): [string, number, number, number, number] => [`MX${k * 12 + 1}-${k * 12 + 12}`, MIX_AT + k * 12, 12, k, 2]),
  ['MT1-12', MTX_AT, 12, 4, 2], ['DCA1-12', DCA_AT, 12, 5, 0], ['DCA13-24', DCA_AT + 12, 12, 5, 1], ['ST A/B', ST_AT, 2, 5, 2],
]
function stripName(s: Dm7State, i: number): [string, string] {
  if (i < MIX_AT) return [`CH ${i + 1}`, s.channels[i].name]
  if (i < MTX_AT) return [`MIX ${i - MIX_AT + 1}`, s.mixes[i - MIX_AT].name]
  if (i < ST_AT) return [`MATRIX ${i - MTX_AT + 1}`, s.matrices[i - MTX_AT].name]
  return i < DCA_AT ? [`STEREO ${i === ST_AT ? 'A' : 'B'}`, ''] : [`DCA ${i - DCA_AT + 1}`, s.dcas[i - DCA_AT].name]
}
/** The strip of a panel [SEL]: 'ch 3', 'mix 2', 'mtx 1', 'st', 'mono', 'dca 4'. */
function stripOf(id: string): number {
  const [kind, no] = id.split(' ')
  const at = { ch: 0, mix: MIX_AT, mtx: MTX_AT, st: ST_AT, mono: ST_AT + 1, dca: DCA_AT }[kind]
  return at === undefined ? -1 : at + (no ? Number(no) - 1 : 0)
}
const FLAG_KEYS: [LevelFlag, string, number, number, number, number][] = [
  ['inPatch', 'Input\nPatch', 335, 64, 33, 16], ['inName', 'Input\nName', 371.5, 64, 33, 16], ['outPatch', 'Output\nPatch', 408, 64, 33, 16], ['outName', 'Output\nName', 444.5, 64, 33, 16], ['bus', 'Bus\nSetup', 481, 64, 33, 16],
  ['muteAssign', 'Mute Group\nAssign', 335, 152, 56, 16], ['muteControl', 'Mute Group\nControl', 394, 152, 56, 16],
  ['sceneStore', 'Store\n/Sort', 50, 178, 42, 16], ['sceneRecall', 'Recall', 95, 178, 43, 16], ['libStore', 'Store\n/Clear', 50, 198, 42, 16], ['libRecall', 'Recall', 95, 198, 43, 16],
  ['osc', 'Oscillator', 188, 178, 66, 16], ['talkback', 'Talkback', 257, 178, 33, 16], ['solo', 'Solo', 293, 178, 31, 16],
  ['mixer', 'Mixer\nSetup', 188, 198, 32, 16], ['outPort', 'Output\nPort', 223, 198, 31, 16], ['midi', 'MIDI\nGPI', 257, 198, 33, 16], ['dante', 'Dante', 293, 198, 31, 16],
]
const RACKS: ['premium' | 'fx' | 'eq', string, number, number][] = [['premium', 'Premium Rack', 64, 91], ['fx', 'FX Rack', 16, 122], ['eq', 'EQ Rack', 16, 138]]
/** The label of a rack place: a1-d16 of the Premium Rack (RM p.112 screen), 1-16 of the others. */
const placeName = (rack: string, k: number) => (rack === 'premium' ? `${'abcd'[k >> 4]}${(k % 16) + 1}` : `${k + 1}`)

/** The user level screens' common part. `set` null: to look at only. */
function LevelEditor({ s, level, set }: { s: Dm7State; level: UserLevel; set: ((fn: (l: UserLevel) => void) => void) | null }) {
  const [at, setAt] = useState(0)
  const [bySel, setBySel] = useState(false)
  const [rack, setRack] = useState(false)
  useSelTap(s, !rack, (id) => {
    const i = stripOf(id)
    if (i < 0) return
    setAt(i)
    if (bySel) set?.((l) => { l.strips[i] = l.strips[i] ? 0 : fullBits(i) })
  })
  const step = (n: number) => setAt((at + n + LEVEL_STRIPS) % LEVEL_STRIPS)
  const [no, name] = stripName(s, at)
  if (rack) {
    return (
      <Sheet id="lv-rack" title="RACK CREATE USER LEVEL" onClose={() => setRack(false)}>
        {RACKS.map(([key, title, n], k) => (
          <g key={key}>
            <text x={W / 2} y={[46, 146, 190][k]} className="dm7-s-t5 is-bold">{title}</text>
            {level[key].map((on, i) => (
              <Check key={i} id={`lv-${key}-${i + 1}`} x={14 + (i % 16) * 32} y={[51, 151, 195][k] + Math.floor(i / 16) * 20} w={30} h={n > 16 ? 17 : 20} text={placeName(key, i)} cls="t4" on={on} onClick={() => set?.((l) => { l[key][i] = !l[key][i] })} />
            ))}
          </g>
        ))}
      </Sheet>
    )
  }
  return (
    <g>
      <Btn id="lv-allon" x={447} y={33} w={33} h={14} text="All On" cls="t3" onClick={() => set?.((l) => setAll(l, true))} />
      <Btn id="lv-alloff" x={487} y={33} w={33} h={14} text="All Off" cls="t3" onClick={() => set?.((l) => setAll(l, false))} />
      <Panel x={10} y={52} w={316} h={120} />
      <text x={14} y={60} className="dm7-s-t4 is-bold is-left">Ch Operation</text>
      <Check id="lv-bysel" x={28} y={116} w={44} h={18} text="Set by SEL" cls="t3" on={bySel} onClick={() => setBySel(!bySel)} />
      {GROUPS.map(([t, first, n, col, row], g) => {
        const [x, y] = [84 + col * 39 + (col === 5 ? 4 : 0), 63 + row * 26]
        return (
          <g key={t} data-screen-btn={`lv-group-${g}`} role="button" className="dm7-s-hit" onClick={() => setAt(first)}>
            <rect x={x} y={y} width={37} height={24} rx={0.8} className={at >= first && at < first + n ? 'dm7-s-field is-tt' : 'dm7-s-black'} />
            {Array.from({ length: n }, (_, k) => Object.values(stripBits(first + k)).map((b, j, all) => (
              <rect key={`${k}-${j}`} x={x + 2.2 + (k + (12 - n) / 2) * 2.75} y={y + 2.5 + (j * 13) / all.length} width={1.9} height={13 / all.length - 0.8} className={level.strips[first + k] & b ? 'dm7-s-green' : 'dm7-s-empty'} />
            )))}
            <text x={x + 18.5} y={y + 21.5} className="dm7-s-t2 is-bold">{t}</text>
          </g>
        )
      })}
      <Btn id="lv-prev" x={18} y={146} w={11} h={10} text="◀" cls="t3" onClick={() => step(-1)} />
      <rect x={29} y={146} width={40} height={10} className="dm7-s-black" />
      <text x={49} y={153} className="dm7-s-t3 is-bold" data-lv-strip>{no}</text>
      <Btn id="lv-next" x={69} y={146} w={11} h={10} text="▶" cls="t3" onClick={() => step(1)} />
      <rect x={18} y={156} width={62} height={11} className="dm7-s-cyan" />
      <text x={49} y={164} className="dm7-s-t4 is-bold">{name}</text>
      {Object.entries(stripBits(at)).map(([t, b], k) => (
        <Check key={t} id={`lv-bit-${b}`} x={92 + k * 66} y={148} w={62} h={17} text={t} cls="t4" on={(level.strips[at] & b) !== 0} onClick={() => set?.((l) => { l.strips[at] ^= b })} />
      ))}
      <Panel x={330} y={52} w={192} h={120} />
      <text x={334} y={60} className="dm7-s-t4 is-bold is-left">Current Scene</text>
      <g data-screen-btn="lv-rack" role="button" className="dm7-s-hit" onClick={() => setRack(true)}>
        <rect x={335} y={83} width={182} height={66} className="dm7-s-black" />
        {RACKS.map(([key, title, , y]) => (
          <g key={key}>
            <text x={426} y={y - 1.5} className="dm7-s-t2 is-bold">{title}</text>
            {level[key].map((on, i) => <rect key={i} x={338 + (i % 16) * 11} y={y + Math.floor(i / 16) * 6} width={10} height={5} className={on ? 'dm7-s-green' : 'dm7-s-empty'} />)}
          </g>
        ))}
      </g>
      <Panel x={10} y={175} w={130} h={42} />
      <Panel x={143} y={175} w={183} h={42} />
      {[['Scene', 'List', 14, 184], ['Library', 'List', 14, 204], ['Monitor', 'Setup', 148, 184], ['System', 'Setup', 148, 204]].map(([a, b, x, y]) => (
        <g key={a}>
          <text x={x} y={y} className="dm7-s-t4 is-left">{a}</text>
          <text x={x} y={(y as number) + 7} className="dm7-s-t4 is-left">{b}</text>
        </g>
      ))}
      {FLAG_KEYS.map(([f, t, x, y, w, h]) => <Key2 key={f} id={`lv-may-${f}`} x={x} y={y} w={w} h={h} text={t} on={level.may[f]} onClick={() => set?.((l) => { l.may[f] = !l.may[f] })} />)}
    </g>
  )
}

/** CREATE USER KEY: a new key (`own` false) or the key logged in, whose rights only a Power User changes. */
function KeyWindow({ s, edit, draft, set, fixed, onClose, onCreate }: {
  s: Dm7State; edit: Edit; draft: UserKey; set: ((fn: (k: UserKey) => void) => void) | null; fixed?: boolean; onClose: () => void; onCreate?: () => void
}) {
  useTyped(s, (field, text) => set?.((k) => {
    if (field === 'lv-name') k.name = text
    else if (field === 'lv-comment') k.comment = text
    else if (field === 'lv-pass') k.pass = text
  }))
  const ask = (field: string, max: number, title: string, text: string) => (set && !fixed ? () => edit((d) => kbdField(d, field, max, title, text)) : undefined)
  return (
    <Sheet id="key" title="CREATE USER KEY" onClose={onClose}>
      {[['User Name', 10], ['Comment', 100], ['Password', 243]].map(([t, x]) => <text key={t} x={x} y={38} className="dm7-s-t3 is-left is-bold">{t}</text>)}
      <Field id="lv-name" x={10} y={39.5} w={84} text={draft.name} onClick={ask('lv-name', NAME_LEN, 'User Name', draft.name)} />
      <Field id="lv-comment" x={100} y={39.5} w={137} text={draft.comment} onClick={ask('lv-comment', COMMENT_LEN, 'Comment', draft.comment)} />
      <Field id="lv-pass" x={243} y={39.5} w={78} text={'*'.repeat(draft.pass.length)} onClick={ask('lv-pass', PASS_LEN, 'Password', '')} />
      <Check id="lv-power" x={330} y={35} w={50} h={17} text="Power User" cls="t3" on={draft.power} onClick={() => { if (!fixed) set?.((k) => { k.power = !k.power }) }} />
      {onCreate && <Btn id="lv-create" x={459} y={222} w={61} h={16} text="Create" cls="t5" onClick={onCreate} />}
      <LevelEditor s={s} level={draft.level} set={set && ((fn) => set((k) => fn(k.level)))} />
    </Sheet>
  )
}

// ---- the windows over USER SETUP
export function Popup({ id, title, w, h, children }: { id: string; title: string; w: number; h: number; children: React.ReactNode }) {
  return (
    <g data-dialog={id}>
      <rect width={W} height={H} className="dm7-s-veil" />
      <g transform={`translate(${(W - w) / 2} ${21 + (H - 21 - h) / 2})`}>
        <rect width={w} height={h} rx={2} className="dm7-s-win" />
        <text x={w / 2} y={11} className="dm7-s-t5 is-bold">{title}</text>
        {children}
      </g>
    </g>
  )
}
/** The ten places of the internal storage. */
function Slots({ s, id, y, at, onPick }: { s: Dm7State; id: string; y: number; at: string; onPick: (slot: number) => void }) {
  return (
    <g>
      {Array.from({ length: KEY_SLOTS }, (_, k) => {
        const [x, yy] = [24 + Math.floor(k / 5) * 122, y + (k % 5) * 20]
        return (
          <g key={k}>
            <text x={x - 5} y={yy + 11} className="dm7-s-t4 is-bold is-end">{k + 1}</text>
            <Btn id={`${id}-slot-${k + 1}`} x={x} y={yy} w={96} h={17} text={s.users.keys.find((u) => u.slot === k + 1)?.name ?? ''} cls="t4" on={at === `${k + 1}`} onClick={() => onPick(k + 1)} />
          </g>
        )
      })}
    </g>
  )
}

/** Select user to login (RM p.98). */
function LoginPopup({ s, edit, onClose }: { s: Dm7State; edit: Edit; onClose: () => void }) {
  const [at, setAt] = useState(s.users.at)
  const [usb, setUsb] = useState<UserKey | null>(null)
  const pass = at === 'usb' ? (usb?.pass ?? '') : askedPass(s, at)
  const go = (text: string) => {
    if (text !== pass) return edit((d) => { d.ui.denied++ })
    edit((d) => { if (at === 'usb') { if (usb) loginUsb(d, usb, text) } else login(d, at, text) })
    onClose()
  }
  useTyped(s, (field, text) => { if (field === 'login-pass') go(text) })
  const load = () => {
    const inp = document.createElement('input')
    inp.type = 'file'
    inp.accept = '.dm7u'
    inp.onchange = () => {
      void inp.files?.[0]?.text().then((t) => { const k = decodeKey(t); if (k) { setUsb(k); setAt('usb') } })
    }
    inp.click()
  }
  const slot = Number(at)
  const full = at === 'usb' || at === 'admin' || at === 'guest' || s.users.keys.some((k) => `${k.slot}` === at)
  return (
    <Popup id="login" title="Select user to login" w={270} h={214}>
      <Btn id="login-admin" x={24} y={17} w={96} h={17} text="Administrator" cls="t4" on={at === 'admin'} onClick={() => setAt('admin')} />
      <Btn id="login-guest" x={146} y={17} w={96} h={17} text="Guest" cls="t4" on={at === 'guest'} onClick={() => setAt('guest')} />
      <text x={135} y={44} className="dm7-s-t4 is-bold">Load from Internal Storage</text>
      <Slots s={s} id="login" y={49} at={at} onPick={(k) => setAt(`${k}`)} />
      <text x={135} y={157} className="dm7-s-t4 is-bold">Load from USB Storage</text>
      <Btn id="login-load" x={24} y={162} w={96} h={17} text={usb?.name || '(Load .DM7U File)'} cls="t4" on={at === 'usb'} onClick={load} />
      <Btn id="login-clear" x={24} y={189} w={34} h={17} text="Clear" cls="t4" onClick={() => { if (slot) edit((d) => clearKey(d, slot)) }} />
      <Btn id="login-cancel" x={122} y={189} w={58} h={17} text="Cancel" cls="t5" onClick={onClose} />
      <Btn id="login-ok" x={184} y={189} w={58} h={17} text="Login" cls="t5" onClick={() => { if (!full) return; if (pass) edit((d) => kbdField(d, 'login-pass', PASS_LEN, 'Password')); else go('') }} />
    </Popup>
  )
}

/** Select Destination to Save Current User Key (RM p.99). */
function SavePopup({ s, edit, draft, onClose, onSaved }: { s: Dm7State; edit: Edit; draft: UserKey; onClose: () => void; onSaved: () => void }) {
  const [at, setAt] = useState(draft.slot > 0 ? `${draft.slot}` : '')
  const file = `${draft.name || 'User'}.DM7U`
  const save = () => {
    if (!at) return
    if (at === 'usb') {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([encodeKey(draft)], { type: 'application/octet-stream' }))
      a.download = file
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    } else edit((d) => saveKey(d, Number(at), draft))
    onSaved()
  }
  return (
    <Popup id="save" title="Select Destination to Save Current User Key" w={270} h={206}>
      <text x={135} y={28} className="dm7-s-t4 is-bold">Save to Internal Storage</text>
      <Slots s={s} id="save" y={33} at={at} onPick={(k) => setAt(`${k}`)} />
      <text x={135} y={143} className="dm7-s-t4 is-bold">Save to USB Storage</text>
      <Btn id="save-usb" x={24} y={149} w={96} h={17} text={file} cls="t4" on={at === 'usb'} onClick={() => setAt('usb')} />
      <Btn id="save-clear" x={24} y={181} w={34} h={17} text="Clear" cls="t4" onClick={() => { if (Number(at)) edit((d) => clearKey(d, Number(at))) }} />
      <Btn id="save-cancel" x={122} y={181} w={58} h={17} text="Cancel" cls="t5" onClick={onClose} />
      <Btn id="save-ok" x={184} y={181} w={58} h={17} text="Save to" cls="t5" onClick={save} />
    </Popup>
  )
}

/** Change Password (RM p.99): the new one twice. */
function PasswordPopup({ s, edit, onClose }: { s: Dm7State; edit: Edit; onClose: () => void }) {
  const [text, setText] = useState(['', ''])
  useTyped(s, (field, t) => { if (field === 'new-pass') setText([t, text[1]]); else if (field === 'confirm-pass') setText([text[0], t]) })
  return (
    <Popup id="password" title="Change Password" w={270} h={104}>
      <text x={92} y={29} className="dm7-s-t4 is-bold is-end">User Name:</text>
      <text x={100} y={29} className="dm7-s-t4 is-bold is-left">{userName(s)}</text>
      {[['New Password:', 'pass-new', 'new-pass'], ['Confirm Password:', 'pass-confirm', 'confirm-pass']].map(([t, id, field], k) => (
        <g key={id}>
          <text x={92} y={45 + k * 19} className="dm7-s-t4 is-bold is-end">{t}</text>
          <Field id={id} x={98} y={35 + k * 19} w={154} text={'*'.repeat(text[k].length)} onClick={() => edit((d) => kbdField(d, field, PASS_LEN, t.slice(0, -1)))} />
        </g>
      ))}
      <Btn id="pass-cancel" x={122} y={80} w={58} h={17} text="Cancel" cls="t5" onClick={onClose} />
      <Btn id="pass-ok" x={194} y={80} w={58} h={17} text="OK" cls="t5" onClick={() => { if (text[0] !== text[1]) return; edit((d) => setPass(d, text[0])); onClose() }} />
    </Popup>
  )
}

export function UserSetup({ s, edit }: { s: Dm7State; edit: Edit }) {
  const [win, setWin] = useState<'' | 'pref' | 'login' | 'level' | 'save' | 'password' | 'create' | 'guest'>('')
  const [draft, setDraft] = useState<UserKey>(() => newKey())
  const close = () => setWin('')
  const change = (k: UserKey, fn: (k: UserKey) => void): UserKey => { const c = structuredClone(k); fn(c); return c }
  const key = s.users.keys.find((k) => `${k.slot}` === s.users.at)
  const power = powerful(s)
  if (win === 'pref') return <Preference s={s} edit={edit} onClose={close} />
  if (win === 'level') {
    // the Administrator and a Guest have no key of their own: theirs is shown as it is
    const shown = key ?? { ...newKey(userName(s)), power, level: levelOf(s) ?? newKey().level }
    return <KeyWindow s={s} edit={edit} draft={shown} fixed set={key && power ? (fn) => edit((d) => { const k = d.users.keys.find((x) => x.slot === key.slot) as Draft<UserKey> | undefined; if (k) fn(k as UserKey) }) : null} onClose={close} />
  }
  if (win === 'guest' && power) {
    return (
      <Sheet id="guest" title="GUEST USER LEVEL" onClose={close}>
        <LevelEditor s={s} level={s.users.guest} set={(fn) => edit((d) => fn(d.users.guest as UserLevel))} />
      </Sheet>
    )
  }
  return (
    <g>
      {win === 'create' || (win === 'save' && draft.slot < 0)
        ? <KeyWindow s={s} edit={edit} draft={draft} set={(fn) => setDraft((k) => change(k, fn))} onClose={close} onCreate={() => { setDraft((k) => ({ ...k, slot: -1 })); setWin('save') }} />
        : (
          <g>
            <Panel x={88} y={54} w={364} h={112} />
            <text x={270} y={65} className="dm7-s-t5 is-bold">Current User</text>
            <Field id="user-current" x={180} y={71} w={180} text={userName(s)} onClick={() => setWin('login')} />
            <rect x={180} y={95} width={180} height={15} rx={1} className="dm7-s-black" />
            <text x={270} y={105} className="dm7-s-t4 is-bold">{key?.comment ?? ''}</text>
            <Btn id="user-level" x={370} y={70} w={62} h={17} text="User Level" cls="t4" onClick={() => setWin('level')} />
            <Key2 id="user-save" x={108} y={94} w={62} h={17} text="Save Key" on={false} onClick={key ? () => { setDraft(key); setWin('save') } : undefined} />
            <Key2 id="user-password" x={370} y={94} w={62} h={17} text={'Change\nPassword'} on={false} onClick={s.users.at === 'guest' ? undefined : () => setWin('password')} />
            <Btn id="user-pref" x={108} y={122} w={78} h={36} text="Preference" cls="t5" onClick={() => setWin('pref')} />
            <Panel x={88} y={170} w={180} h={54} />
            <Panel x={272} y={170} w={180} h={54} />
            <Key2 id="user-create" x={150} y={177} w={56} h={40} text={'Create\nUser Key'} on={false} onClick={() => { setDraft(newKey()); setWin('create') }} />
            {power && <Key2 id="user-guest" x={334} y={186} w={56} h={22} text={'Guest User\nLevel'} on={false} onClick={() => setWin('guest')} />}
          </g>
        )}
      {win === 'login' && <LoginPopup s={s} edit={edit} onClose={close} />}
      {win === 'password' && <PasswordPopup s={s} edit={edit} onClose={close} />}
      {win === 'save' && <SavePopup s={s} edit={edit} draft={draft} onClose={() => setWin(draft.slot < 0 ? 'create' : '')} onSaved={close} />}
    </g>
  )
}
