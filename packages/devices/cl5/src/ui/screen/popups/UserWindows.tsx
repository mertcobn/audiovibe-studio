// Logging in, passwords and user authentication keys (RM p189-193): LOGIN, PASSWORD CHANGE,
// COMMENT EDIT, CREATE USER KEY (with CREATE KEY) and SAVE KEY windows.

import { useEffect, useState, type ReactNode } from 'react'
import { useStore } from '../../store'
import { applyKey, type TextEdit } from '../../textEdit'
import { Keyboard } from './Keyboard'
import { ConfirmDialog } from './Window'
import { LevelPage } from './UserSetupWindow'
import type { Popup } from '../../../model/surface'
import {
  canCreateKey,
  changePassword,
  createKey,
  currentPassword,
  currentUserName,
  INTERNAL_KEY_COUNT,
  login,
  loginPassword,
  PASSWORD_MAX,
  saveKey,
  setAllLevel,
  USER_COMMENT_MAX,
  USER_NAME_MAX,
  type UserKey,
} from '../../../model/userSetup'

const WRONG_PASSWORD = 'WRONG PASSWORD' // RM p191 NOTE
const PASSWORD_MISMATCH = 'PASSWORD MISMATCH' // TODO(verify): the message when NEW and RE-ENTER differ

interface Field {
  label: string
  max: number
  initial?: string
  masked?: boolean
}

/** Keyboard window (OM p21-22; RM p189 screenshot): CANCEL / OK on top, the fields at the bottom. */
export function KeyboardWindow(props: { title: string; fields: Field[]; info?: [string, string]; onOk: (values: string[]) => void; onCancel: () => void }) {
  const [edits, setEdits] = useState<TextEdit[]>(() => props.fields.map((f) => ({ text: f.initial ?? '', cursor: (f.initial ?? '').length, sel: null })))
  const [active, setActive] = useState(0)
  const ok = () => props.onOk(edits.map((e) => e.text))
  const next = () => (active < props.fields.length - 1 ? setActive(active + 1) : ok())
  const onKey = (key: string) => setEdits(edits.map((e, i) => (i === active ? applyKey(e, key, props.fields[i].max) : e)))
  return (
    <div className="kbw">
      <div className="kbw-top">
        <button type="button" className="sb scs-btn" onClick={props.onCancel}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={ok}>
          OK
        </button>
      </div>
      <Keyboard onKey={onKey} onEnter={next} onTab={() => setActive((active + 1) % props.fields.length)} />
      <div className="kbw-fields">
        {props.info && (
          <div className="kbw-field info">
            <div className="kbw-value">{props.info[1]}</div>
            <div className="kbw-label">{props.info[0]}</div>
          </div>
        )}
        {props.fields.map((f, i) => (
          <div key={f.label} className={`kbw-field ${i === active ? 'active' : ''}`} onClick={() => setActive(i)}>
            {/* TODO(verify): how the console shows the characters of a password */}
            <div className="kbw-value box">{f.masked ? '*'.repeat(edits[i].text.length) : edits[i].text}</div>
            <div className="kbw-label">{f.label}</div>
          </div>
        ))}
      </div>
      <div className="kbw-title">{props.title}</div>
    </div>
  )
}

function KeySlot({ n, k, on, onPress, disabled }: { n: number; k: UserKey | null; on: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <button type="button" className={`lg-slot ${on ? 'on' : ''}`} disabled={disabled} onClick={onPress}>
      <span className="lg-key">⚿</span>
      <span className="lg-n">{n}</span>
      <span className="lg-name">{k?.name ?? ''}</span>
    </button>
  )
}

function SlotGrid({ keys, sel, onPick, emptyDisabled }: { keys: (UserKey | null)[]; sel: number | null; onPick: (i: number) => void; emptyDisabled?: boolean }) {
  // two columns: 1-5 on the left, 6-10 on the right (RM p190-191 screenshots)
  return (
    <div className="lg-grid">
      {Array.from({ length: INTERNAL_KEY_COUNT }, (_, r) => {
        const i = (r % 2) * 5 + Math.floor(r / 2)
        return <KeySlot key={i} n={i + 1} k={keys[i]} on={sel === i} disabled={emptyDisabled && !keys[i]} onPress={() => onPick(i)} />
      })}
    </div>
  )
}

function GreenWindow(props: { title: string; help: string; children: ReactNode; cancel: () => void; okLabel: string; okDisabled: boolean; onOk: () => void; className?: string }) {
  return (
    <div className={`window lg-win ${props.className ?? ''}`}>
      <div className="win-title">
        <span>{props.title}</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={props.cancel}>
          ✕
        </button>
      </div>
      <div className="lg-help">
        <span className="chs-q">?</span> {props.help}
      </div>
      <div className="lg-body">{props.children}</div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={props.cancel}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" disabled={props.okDisabled} onClick={props.onOk}>
          {props.okLabel}
        </button>
      </div>
    </div>
  )
}

type LoginP = Extract<Popup, { kind: 'LOGIN' }>

/** LOGIN window (RM p191 screenshot). */
export function LoginWindow({ p }: { p: LoginP }) {
  const users = useStore((s) => s.console.users)
  const { editPopup, editUsers, closePopup, showNotice } = useStore.getState()
  const set = (fn: (x: LoginP) => void) => editPopup((x) => x.kind === 'LOGIN' && void fn(x))
  const doLogin = (password: string) => {
    if (p.sel === null) return
    let ok = false
    editUsers((u) => void (ok = login(u, p.sel!, password)))
    if (ok) closePopup()
    else {
      showNotice(WRONG_PASSWORD)
      set((x) => void (x.password = false))
    }
  }
  const press = () => (p.sel !== null && loginPassword(users, p.sel) ? set((x) => void (x.password = true)) : doLogin(''))
  if (p.password) return <KeyboardWindow title="LOGIN" fields={[{ label: 'PASSWORD', max: PASSWORD_MAX, masked: true }]} onOk={([pw]) => doLogin(pw)} onCancel={() => set((x) => void (x.password = false))} />
  return (
    <GreenWindow title="LOGIN" help="Select User to Login." cancel={closePopup} okLabel="LOGIN" okDisabled={p.sel === null} onOk={press}>
      <div className="lg-users">
        <button type="button" className={`lg-user ${p.sel === 'admin' ? 'on' : ''}`} onClick={() => set((x) => void (x.sel = 'admin'))}>
          <span className="lg-person" /> ADMINISTRATOR
        </button>
        <button type="button" className={`lg-user ${p.sel === 'guest' ? 'on' : ''}`} onClick={() => set((x) => void (x.sel = 'guest'))}>
          <span className="lg-person guest" /> GUEST
        </button>
      </div>
      <div className="lg-sep">LOAD FROM INTERNAL STORAGE</div>
      <SlotGrid keys={users.keys} sel={typeof p.sel === 'number' ? p.sel : null} emptyDisabled onPick={(i) => set((x) => void (x.sel = i))} />
      <div className="lg-sep">LOAD FROM USB STORAGE</div>
      {/* The site has no USB flash drive (plan §4.3) */}
      <button type="button" className="lg-slot usb" disabled>
        <span className="lg-key">⚿</span> (LOAD .CLU FILE)
      </button>
    </GreenWindow>
  )
}

type PwP = Extract<Popup, { kind: 'PASSWORD_CHANGE' }>

/** PASSWORD CHANGE (RM p189, p192): current password first, then NEW and RE-ENTER. */
export function PasswordChangeWindow({ p }: { p: PwP }) {
  const users = useStore((s) => s.console.users)
  const { editPopup, editUsers, closePopup, showNotice } = useStore.getState()
  const current = currentPassword(users)
  if (current && !p.checked)
    return (
      <KeyboardWindow
        title="PASSWORD CHANGE"
        fields={[{ label: 'CURRENT PASSWORD', max: PASSWORD_MAX, masked: true }]}
        info={['USER NAME', currentUserName(users)]}
        onCancel={closePopup}
        onOk={([pw]) => (pw === current ? editPopup((x) => x.kind === 'PASSWORD_CHANGE' && void (x.checked = true)) : (showNotice(WRONG_PASSWORD), closePopup()))}
      />
    )
  return (
    <KeyboardWindow
      title="PASSWORD CHANGE"
      fields={[
        { label: 'NEW PASSWORD', max: PASSWORD_MAX, masked: true },
        { label: 'RE-ENTER PASSWORD', max: PASSWORD_MAX, masked: true },
      ]}
      info={['USER NAME', currentUserName(users)]}
      onCancel={closePopup}
      onOk={([a, b]) => {
        let ok = false
        editUsers((u) => void (ok = changePassword(u, a, b)))
        if (!ok) showNotice(PASSWORD_MISMATCH)
        closePopup()
      }}
    />
  )
}

/** COMMENT EDIT: the logged-in User's comment (RM p186 3, p190 2). */
export function CommentEditWindow() {
  const users = useStore((s) => s.console.users)
  const { editUsers, closePopup } = useStore.getState()
  return (
    <KeyboardWindow
      title="COMMENT EDIT"
      fields={[{ label: 'COMMENT', max: USER_COMMENT_MAX, initial: users.user?.comment ?? '' }]}
      info={['USER NAME', currentUserName(users)]}
      onCancel={closePopup}
      onOk={([c]) => {
        editUsers((u) => void (u.user && (u.user.comment = c)))
        closePopup()
      }}
    />
  )
}

type CkP = Extract<Popup, { kind: 'CREATE_USER_KEY' }>

/** CREATE USER KEY window (RM p190 screenshot) and the CREATE KEY destination window. */
export function CreateUserKeyWindow({ p }: { p: CkP }) {
  const users = useStore((s) => s.console.users)
  const { editPopup, editUsers, closePopup } = useStore.getState()
  const set = (fn: (x: CkP) => void) => editPopup((x) => x.kind === 'CREATE_USER_KEY' && void fn(x))
  const d = p.draft
  const FIELDS = {
    name: { label: 'USER NAME', max: USER_NAME_MAX },
    comment: { label: 'COMMENT', max: USER_COMMENT_MAX },
    password: { label: 'PASSWORD', max: PASSWORD_MAX, masked: true },
  } as const
  if (p.field) {
    const f = p.field
    return <KeyboardWindow title="CREATE USER KEY" fields={[{ ...FIELDS[f], initial: d[f] }]} onCancel={() => set((x) => void (x.field = null))} onOk={([v]) => set((x) => void ((x.draft[f] = v), (x.field = null)))} />
  }
  if (p.dest)
    return (
      <GreenWindow title="CREATE KEY" help="Select Destination to Create New User Key." cancel={() => set((x) => void ((x.dest = false), (x.slot = null)))} okLabel="CREATE TO" okDisabled={p.slot === null} onOk={() => set((x) => void (x.confirm = true))}>
        <div className="lg-sep">CREATE TO INTERNAL STORAGE</div>
        <SlotGrid keys={users.keys} sel={p.slot} onPick={(i) => set((x) => void (x.slot = i))} />
        <div className="lg-sep">CREATE TO USB STORAGE</div>
        <div className="lg-path">PATH --- NO STORAGE ---</div>
        {p.confirm && (
          // TODO(verify): the dialog text
          <ConfirmDialog
            message={users.keys[p.slot!] ? `Overwrite user key No.${p.slot! + 1}?` : `Create user key to No.${p.slot! + 1}?`}
            onCancel={() => set((x) => void (x.confirm = false))}
            onOk={() => {
              editUsers((u) => void createKey(u, p.slot!, d))
              closePopup()
            }}
          />
        )}
      </GreenWindow>
    )
  const field = (k: 'name' | 'comment' | 'password', cls: string) => (
    <div className={`ck-field ${cls}`}>
      <div className="ck-label">{FIELDS[k].label}</div>
      <button type="button" className="ck-box" onClick={() => set((x) => void (x.field = k))}>
        {k === 'password' ? '*'.repeat(d.password.length) : d[k]}
        <span className="sb-popup" />
      </button>
    </div>
  )
  return (
    <div className="window window-yellow us-win ck-win">
      <div className="win-title">
        <span>CREATE USER KEY</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-tool gray" onClick={() => set((x) => setAllLevel(x.draft.level, true))}>
          SET ALL
        </button>
        <button type="button" className="win-tool gray" onClick={() => set((x) => setAllLevel(x.draft.level, false))}>
          CLEAR ALL
        </button>
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="ck-top">
        {field('name', 'name')}
        {field('comment', 'comment')}
        {field('password', 'pw')}
        <button type="button" className={`us-on wide ck-power ${d.power ? 'lit' : ''}`} onClick={() => set((x) => void (x.draft.power = !x.draft.power))}>
          POWER USER
        </button>
      </div>
      <div className="us-heading">ACCESS PERMISSION</div>
      <div className="us-body">
        <LevelPage l={d.level} p={p} edit={(fn) => set((x) => fn(x.draft.level))} set={(fn) => set(fn)} />
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={closePopup}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" disabled={!d.name || !canCreateKey(users)} onClick={() => set((x) => void (x.dest = true))}>
          CREATE
        </button>
      </div>
    </div>
  )
}

type SkP = Extract<Popup, { kind: 'SAVE_KEY' }>

/** SAVE KEY window (RM p193): overwrite-save the logged-in User's key. */
export function SaveKeyWindow({ p }: { p: SkP }) {
  const users = useStore((s) => s.console.users)
  const { editPopup, editUsers, closePopup } = useStore.getState()
  const set = (fn: (x: SkP) => void) => editPopup((x) => x.kind === 'SAVE_KEY' && void fn(x))
  const save = () => {
    editUsers((u) => void saveKey(u, p.slot!))
    closePopup()
  }
  return (
    <GreenWindow title="SAVE KEY" help="Select Destination to Save User Key." cancel={closePopup} okLabel="SAVE TO" okDisabled={p.slot === null} onOk={() => (users.keys[p.slot!] ? set((x) => void (x.confirm = true)) : save())}>
      <div className="lg-sep">SAVE TO INTERNAL STORAGE</div>
      <SlotGrid keys={users.keys} sel={p.slot} onPick={(i) => set((x) => void (x.slot = i))} />
      <div className="lg-sep">SAVE TO USB STORAGE</div>
      <div className="lg-path">PATH --- NO STORAGE ---</div>
      {/* TODO(verify): the dialog text */}
      {p.confirm && <ConfirmDialog message={`Overwrite user key No.${p.slot! + 1}?`} onCancel={() => set((x) => void (x.confirm = false))} onOk={save} />}
    </GreenWindow>
  )
}

/** Message at the bottom of the screen; it goes away after a few seconds. TODO(verify): how long */
export function ScreenNotice() {
  const notice = useStore((s) => s.notice)
  const [hidden, setHidden] = useState<number | null>(null)
  useEffect(() => {
    if (!notice) return
    const t = setTimeout(() => setHidden(notice.id), 3000)
    return () => clearTimeout(t)
  }, [notice])
  if (!notice || hidden === notice.id) return null
  return <div className="screen-notice">{notice.text}</div>
}
