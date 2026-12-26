// USER SETUP window (RM p193-209; layouts of the RM p193, p195, p197, p203, p206, p208-209
// screenshots): PREFERENCE, USER DEFINED KEYS, USER DEFINED KNOBS (with the ASSIGNABLE ENCODER),
// CUSTOM FADER and USER LEVEL pages, FOR GUEST, and the assignment windows.

import { isMonitor } from '../../../model/banks'
import type { ReactNode } from 'react'
import { useStore } from '../../store'
import { channelLabel, MATRIX_IDS, MIX_IDS, MONO_INPUT_IDS } from '../../../model/ids'
import {
  activeUser,
  assignmentLines,
  columns,
  createKeys,
  CUSTOM_BANKS,
  KEY_FUNCTIONS,
  KNOB_FUNCTIONS,
  pick,
  levelEditable,
  setAllLevel,
  settingsOf,
  type UserWho,
  type Assignment,
  type Preference,
  type UserLevel,
  type UserSettings,
} from '../../../model/userSetup'
import { ENCODER_FUNCTIONS } from '../../../model/userSetupData'
import type { Popup, UserSetupTab } from '../../../model/surface'
import { ConfirmDialog } from './Window'
import { DCA_UNITS, LEVEL_BLOCKS, LEVEL_UNITS, ST_IN_UNITS } from './channelBlocks'

type US = Extract<Popup, { kind: 'USER_SETUP' }>
const TABS: UserSetupTab[] = ['PREFERENCE', 'USER DEFINED KEYS', 'USER DEFINED KNOBS', 'CUSTOM FADER', 'USER LEVEL']

const set = (fn: (p: US) => void) => useStore.getState().editPopup((p) => p.kind === 'USER_SETUP' && void fn(p))

/** The settings the window edits: the logged-in user's, or the Guest's with FOR GUEST (RM p195 NOTE). */
function target(p: US): UserWho {
  const cur = useStore.getState().console.users.current
  return p.forGuest && cur === 'admin' ? 'guest' : cur
}
function editTarget(p: US, fn: (u: UserSettings) => void): void {
  const who = target(p)
  useStore.getState().editUsers((u) => fn(settingsOf(u, who)))
}

function OnBtn({ on, onPress, label = 'ON', wide }: { on: boolean; onPress: () => void; label?: ReactNode; wide?: boolean }) {
  return (
    <button type="button" className={`us-on ${on ? 'lit' : ''} ${wide ? 'wide' : ''}`} onClick={onPress}>
      {label}
    </button>
  )
}

function Choice<T extends string>({ value, options, labels, onPick, small }: { value: T; options: T[]; labels?: ReactNode[]; onPick: (v: T) => void; small?: boolean }) {
  return (
    <div className={`us-choice ${small ? 'small' : ''}`}>
      {options.map((o, i) => (
        <OnBtn key={o} on={value === o} onPress={() => onPick(o)} label={labels?.[i] ?? o} wide />
      ))}
    </div>
  )
}

function PreferencePage({ p, u }: { p: US; u: UserSettings }) {
  const pr = u.preference
  const edit = (fn: (x: Preference) => void) => editTarget(p, (s) => fn(s.preference))
  const row = (label: string, control: ReactNode) => (
    <div key={label} className="us-row">
      <span>{label}</span>
      {control}
    </div>
  )
  // a label joined to its INPUT/OUTPUT/CUSTOM rows by a bracket line (RM p195 screenshot)
  const branch = (main: string, sub: string, pos: 'first' | 'mid' | 'last', control: ReactNode) => (
    <div key={main + sub} className="us-row us-branch">
      <span>{main}</span>
      <span className={pos === 'first' ? 'us-ln' : 'us-sp'} />
      <span className={`us-tick ${pos}`} />
      <span className="us-subl">{sub}</span>
      {control}
    </div>
  )
  const toggle = (k: keyof Preference) => <OnBtn on={pr[k] as boolean} onPress={() => edit((x) => void ((x[k] as boolean) = !(x[k] as boolean)))} />
  return (
    <div className="us-pref">
      <div className="us-col">
        <div className="us-box">
          <div className="us-box-title">STORE / RECALL</div>
          {row('STORE CONFIRMATION', toggle('storeConfirm'))}
          {row('RECALL CONFIRMATION', toggle('recallConfirm'))}
        </div>
        <div className="us-box">
          <div className="us-box-title">PATCH</div>
          {row('PATCH CONFIRMATION', toggle('patchConfirm'))}
          {row('STEAL PATCH CONFIRMATION', toggle('stealPatchConfirm'))}
        </div>
        <div className="us-box">
          <div className="us-box-title">LOCALE SETUP</div>
          <Choice small value={pr.locale} options={['JA', 'EN', 'FR', 'DE', 'ES'] as Preference['locale'][]} onPick={(v) => edit((x) => void (x.locale = v))} />
        </div>
        <div className="us-box">
          <div className="us-box-title">ERROR MESSAGE</div>
          {row('DIGITAL I/O ERROR', toggle('digitalIoError'))}
          {row('MIDI I/O ERROR', toggle('midiIoError'))}
        </div>
      </div>
      <div className="us-box us-panelop">
        <div className="us-box-title">PANEL OPERATION</div>
        {branch('AUTO CHANNEL SELECT', 'INPUT', 'first', <OnBtn on={pr.autoSelect.input} onPress={() => edit((x) => void (x.autoSelect.input = !x.autoSelect.input))} />)}
        {branch('', 'OUTPUT', 'last', <OnBtn on={pr.autoSelect.output} onPress={() => edit((x) => void (x.autoSelect.output = !x.autoSelect.output))} />)}
        {row('[CUE] ▶ [SEL] LINK', <OnBtn on={pr.cueSelLink} label="LINK" onPress={() => edit((x) => void (x.cueSelLink = !x.cueSelLink))} />)}
        {(['input', 'output', 'custom'] as const).map((k, i) =>
          branch(i === 0 ? '[FADER BANK] ▶ [SEL] LINK' : '', k.toUpperCase(), i === 0 ? 'first' : i === 2 ? 'last' : 'mid', <OnBtn key={k} on={pr.bankSelLink[k]} label="LINK" onPress={() => edit((x) => void (x.bankSelLink[k] = !x.bankSelLink[k]))} />),
        )}
        {row('IDENTIFY I/O DEVICE PORT BY [SEL]', toggle('identifyIoPort'))}
        {row('POPUP APPEARS WHEN KNOB(S) PRESSED', toggle('popupOnKnob'))}
        {row('GAIN KNOB FUNCTION', <Choice value={pr.gainKnob} options={['ANALOG', 'DIGITAL'] as const} labels={['ANALOG GAIN', 'DIGITAL GAIN']} onPick={(v) => edit((x) => void (x.gainKnob = v))} />)}
        {row('SCENE UP/DOWN', <Choice value={pr.sceneUpDown} options={['SCENE', 'LIST'] as const} labels={['SCENE +1/-1', 'LIST UP/DOWN']} onPick={(v) => edit((x) => void (x.sceneUpDown = v))} />)}
        {row('LIST ORDER', <Choice value={pr.listOrder} options={['NORMAL', 'REVERSE'] as const} onPick={(v) => edit((x) => void (x.listOrder = v))} />)}
        {row('NAME DISPLAY', <Choice value={pr.nameDisplay} options={['NAME ONLY', 'GR METER', 'ENCODER INFO'] as const} onPick={(v) => edit((x) => void (x.nameDisplay = v))} />)}
      </div>
    </div>
  )
}

function AssignBox({ x, onPress, knob }: { x: Assignment; onPress: () => void; knob?: boolean }) {
  return (
    <div className="us-assign">
      <button type="button" className={`us-abtn ${knob ? 'knob' : ''}`} onClick={onPress}>
        <span className="sb-popup" />
      </button>
      <div className="us-atext">
        {assignmentLines(x).map((l, i) => (
          <span key={i} className={i === 0 ? 'fn' : ''}>
            {l}
          </span>
        ))}
      </div>
    </div>
  )
}

function KeysPage({ p, u }: { p: US; u: UserSettings }) {
  const bank = u.keyBank
  return (
    <div className="us-keys">
      <div className="us-banks">
        {['A', 'B', 'C', 'D'].map((b, i) => (
          <button key={b} type="button" className={`us-bank ${bank === i ? 'lit' : ''}`} onClick={() => editTarget(p, (s) => void (s.keyBank = i))}>
            {b}
          </button>
        ))}
      </div>
      {/* keys in four bracketed groups of four, as on the panel (RM p197 screenshot) */}
      <div className="us-keygrid">
        {[0, 1, 2, 3].map((g) => (
          <div key={g} className="us-keygroup">
            {u.keys[bank].slice(g * 4, g * 4 + 4).map((x, j) => {
              const i = g * 4 + j
              return (
                <div key={i} className="us-keycell">
                  <span className="us-keynum">{i + 1}</span>
                  <AssignBox x={x} onPress={() => set((q) => void (q.assign = { what: 'key', index: i, x: { ...x }, col: 0 }))} />
                </div>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}

function KnobsPage({ u }: { u: UserSettings }) {
  return (
    <div className="us-knobs">
      <div className="us-box">
        <div className="us-box-title">USER DEFINED KNOBS</div>
        {/* each knob in an L bracket with its letter under it (RM p203 screenshot) */}
        {u.knobs.map((x, i) => (
          <div key={i} className="us-knobslot">
            <div className="us-knobrow">
              <AssignBox knob x={x} onPress={() => set((q) => void (q.assign = { what: 'knob', index: i, x: { ...x }, col: 0 }))} />
            </div>
            <span className="us-knobletter">{'ABCD'[i]}</span>
          </div>
        ))}
      </div>
      <div className="us-box">
        <div className="us-box-title">ASSIGNABLE ENCODER</div>
        <div className="us-knobslot enc">
          <div className="us-knobrow">
            <AssignBox knob x={{ fn: u.encoder, p1: '', p2: '' }} onPress={() => set((q) => void (q.assign = { what: 'encoder', index: 0, x: { fn: u.encoder, p1: '', p2: '' }, col: 0 }))} />
          </div>
        </div>
      </div>
    </div>
  )
}

const unitName = (u: string) => (u === '' ? '----' : u === 'ST' ? 'ST' : u.startsWith('STIN') ? `ST IN${u.slice(4)}` : u.startsWith('DCA') ? `DCA${u.slice(3)}` : isMonitor(u) ? u : channelLabel(u))

function CustomFaderPage({ p, u }: { p: US; u: UserSettings }) {
  const c = useStore((s) => s.console)
  const master = p.bank === 'MASTER'
  const list = master ? u.master : u.custom[p.bank]
  const name = (t: string) => {
    if (!t) return ''
    if (t.startsWith('DCA')) return c.dcas[Number(t.slice(3)) - 1]?.name ?? ''
    const id = t === 'ST' ? 'STL' : /^STIN\d$/.test(t) ? `${t}L` : t
    return c.channels[id]?.name ?? ''
  }
  const block = master ? 'MASTER' : p.bank[0]
  return (
    <div className="us-custom">
      <div className="us-box">
        <div className="us-box-title">CUSTOM FADER BANK</div>
        <div className="us-cbanks">
          {/* a line between the A, B and C banks (RM p208 screenshot) */}
          {CUSTOM_BANKS.map((b, i) => [
            i > 0 && CUSTOM_BANKS[i - 1].label[0] !== b.label[0] && <span key={`s${i}`} className="us-csep" />,
            <button key={b.label} type="button" className={`us-bank small ${p.bank === b.label ? 'lit' : ''}`} onClick={() => set((q) => void ((q.bank = b.label), (q.fader = 0)))}>
              {b.label}
            </button>,
          ])}
        </div>
      </div>
      <div className="us-crow">
        {/* the top panel's fader blocks, the bank's block lit (RM p208 screenshot) */}
        <div className="us-blocks">
          <div className="us-console">
            <div className="us-cscreen" />
            <div className="us-cfaders">
              {(
                [
                  ['A', 16],
                  ['B', 8],
                  ['C', 8],
                  ['MASTER', 2],
                ] as const
              ).map(([b, n]) => (
                <div key={b} className={`us-block ${b === block ? 'lit' : ''} ${b === 'A' ? 'wide' : b === 'MASTER' ? 'narrow' : ''}`}>
                  <span>{b}</span>
                  <span className="us-fds">
                    {Array.from({ length: n }, (_, k) => (
                      <i key={k} />
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="us-box us-master">
          <div className="us-box-title">MASTER FADER</div>
          <button type="button" className={`us-bank small ${master ? 'lit' : ''}`} onClick={() => set((q) => void ((q.bank = 'MASTER'), (q.fader = 0)))}>
            MASTER
          </button>
        </div>
      </div>
      <div className="us-box">
        <div className="us-box-title">
          CHANNEL ASSIGN
          <button
            type="button"
            className="us-on wide us-clear"
            onClick={() => set((q) => void (q.confirm = 'clearFaders'))}
          >
            CLEAR ALL
          </button>
        </div>
        <div className="us-faders">
          {list.map((t, i) => (
            <div key={i} className="us-fader">
              <button type="button" className={`us-fnum ${p.fader === i ? 'lit' : ''}`} onClick={() => set((q) => void (q.fader = i))}>
                {master ? 'AB'[i] : i + 1}
              </button>
              <button type="button" className="us-fch" onClick={() => set((q) => void ((q.fader = i), (q.faderSelect = true)))}>
                <span>{unitName(t)}</span>
                <span>{name(t)}</span>
                <span className="sb-popup" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}


/** CH OPERATION buttons per channel type (RM p194 1). */
function levelKeys(unit: string): [keyof UserLevel['ch'][string], string][] {
  if (unit.startsWith('DCA')) return [['dcaMaster', 'DCA MASTER'], ['dcaAssign', 'DCA GROUP ASSIGN']]
  if (MONO_INPUT_IDS.includes(unit) || unit.startsWith('STIN')) return [['ha', 'HA'], ['processing', 'PROCESSING'], ['faderOn', 'FADER/ON']]
  if (unit === 'ST' || unit === 'MONO') return [['processing', 'PROCESSING'], ['faderOn', 'FADER/ON']]
  return [['withSend', 'WITH SEND'], ['processing', 'PROCESSING'], ['faderOn', 'FADER/ON']]
}

/** What the USER LEVEL page shows: channel, SET BY SEL, RACK USER LEVEL window (USER SETUP and CREATE USER KEY). */
export interface LevelView {
  levelUnit: string
  levelSetBySel: boolean
  rackWin: boolean
}

/** ACCESS PERMISSION of the USER LEVEL page (RM p194-195) and the CREATE USER KEY window (RM p190). */
export function LevelPage({ l, p, edit, set }: { l: UserLevel; p: LevelView; edit: ((fn: (x: UserLevel) => void) => void) | null; set: (fn: (v: LevelView) => void) => void }) {
  const change = (fn: (x: UserLevel) => void) => edit?.(fn)
  const full = (unit: string) => levelKeys(unit).every(([k]) => l.ch[unit][k])
  const none = (unit: string) => levelKeys(unit).every(([k]) => !l.ch[unit][k])
  const step = (d: number) => set((q) => void (q.levelUnit = LEVEL_UNITS[(LEVEL_UNITS.indexOf(q.levelUnit) + d + LEVEL_UNITS.length) % LEVEL_UNITS.length]))
  const g = (on: boolean, label: string, onPress: () => void) => (
    <button key={label} type="button" className={`us-perm ${on ? 'lit' : ''}`} onClick={onPress}>
      {label}
    </button>
  )
  const blocks = Object.fromEntries(LEVEL_BLOCKS.map((b) => [b.label, b]))
  const block = (label: string, area: string) => {
    const b = blocks[label]
    return (
      <div key={label} className="cs-block" style={{ gridArea: area }}>
        <div className="cs-block-label">{b.label}</div>
        <div className="cs-faders">
          {b.units.flatMap((un) => (un === 'ST' ? ['STL', 'STR'] : [un]).map((f) => <span key={f} className={`cs-fader ${full(un) ? 'rs-all' : none(un) ? '' : 'rs-some'} ${un === p.levelUnit ? 'rs-cur' : ''}`} />))}
        </div>
      </div>
    )
  }
  const sc = (k: keyof UserLevel['scene'], label: string = k) => g(l.scene[k], label, () => change((x) => void (x.scene[k] = !x.scene[k])))
  const fl = (k: keyof UserLevel['fileLoad'], label: string = k) => g(l.fileLoad[k], label, () => change((x) => void (x.fileLoad[k] = !x.fileLoad[k])))
  const sy = (k: keyof UserLevel['system']) => g(l.system[k], k === 'MIDI/GPI' ? 'MIDI /GPI' : k, () => change((x) => void (x.system[k] = !x.system[k])))
  // layout of the RM p194 screenshot
  return (
    <div className="us-level">
      <div className="us-lrow">
        <div className="us-box us-chop">
          <div className="us-box-title">CH OPERATION</div>
          <div className="us-lmap">
            {block('CH 1-16', 'a')}
            {block('CH17-32', 'b')}
            {block('CH33-48', 'c')}
            {block('CH49-64', 'd')}
            {block('CH65-72', 'e')}
            {block('ST IN', 'f')}
            {block('DCA', 'g')}
            {block('MIX 1-8', 'm1')}
            {block('MIX 9-16', 'm2')}
            {block('MIX17-24', 'm3')}
            {block('MATRIX', 'mt')}
            {block('STEREO\n/MONO', 'st')}
            <button type="button" className={`us-on us-setbysel ${p.levelSetBySel ? 'lit' : ''}`} style={{ gridArea: 'sel' }} onClick={() => set((q) => void (q.levelSetBySel = !q.levelSetBySel))}>
              SET BY SEL
            </button>
          </div>
          <div className="us-lsel">
            <div className="us-lstep">
              <button type="button" className="rs-step" onClick={() => step(-1)}>
                −
              </button>
              <div className="us-lunit">{unitName(p.levelUnit)}</div>
              <button type="button" className="rs-step" onClick={() => step(1)}>
                +
              </button>
            </div>
            {levelKeys(p.levelUnit).map(([k, label]) => (
              <button key={k} type="button" className={`us-on us-lkey ${l.ch[p.levelUnit][k] ? 'lit' : ''}`} onClick={() => change((x) => void (x.ch[p.levelUnit][k] = !x.ch[p.levelUnit][k]))}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="us-box us-cscene">
          <div className="us-box-title">CURRENT SCENE</div>
          <div className="us-scgrid">
            {sc('INPUT PATCH')}
            {sc('INPUT NAME')}
            {sc('BUS SETUP')}
            {sc('OUTPUT PATCH')}
            {sc('OUTPUT NAME')}
          </div>
          <div className="us-rackfield">
            <button type="button" className="sb-popup us-rackpop" aria-label="RACK" onClick={() => set((q) => void (q.rackWin = true))} />
            {(
              [
                ['GEQ RACK', 'geq', 16],
                ['EFFECT RACK', 'effect', 8],
                ['PREMIUM RACK', 'premium', 8],
              ] as const
            ).map(([title, k, n]) => (
              <div key={k}>
                <div className="us-rackhead">{title}</div>
                <div className="us-rackgrid">
                  {Array.from({ length: n }, (_, i) => (
                    <button key={i} type="button" className={`us-rackbtn ${l.racks[k][i] ? 'lit' : ''}`} onClick={() => change((x) => void (x.racks[k][i] = !x.racks[k][i]))}>
                      {i < 9 ? `RACK ${i + 1}` : `RACK${i + 1}`}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="us-scgrid two">
            {sc('MUTE GROUP ASSIGN')}
            {sc('MUTE GROUP MASTER')}
          </div>
        </div>
      </div>
      <div className="us-lrow us-lower">
        <div className="us-lcol">
          <div className="us-box">
            <div className="us-box-title">SCENE LIST</div>
            <div className="us-perms">
              {g(l.sceneList.storeSort, 'STORE /SORT', () => change((x) => void (x.sceneList.storeSort = !x.sceneList.storeSort)))}
              {g(l.sceneList.recall, 'RECALL', () => change((x) => void (x.sceneList.recall = !x.sceneList.recall)))}
            </div>
          </div>
          <div className="us-box">
            <div className="us-box-title">LIBRARY LIST</div>
            <div className="us-perms">
              {g(l.libraryList.storeClear, 'STORE /CLEAR', () => change((x) => void (x.libraryList.storeClear = !x.libraryList.storeClear)))}
              {g(l.libraryList.recall, 'RECALL', () => change((x) => void (x.libraryList.recall = !x.libraryList.recall)))}
            </div>
          </div>
        </div>
        <div className="us-box us-fileload">
          <div className="us-box-title">FILE LOAD</div>
          <div className="us-perms">
            {fl('USER SETUP')}
            {fl('SYSTEM SETUP', 'SYSTEM SETUP MONITOR SETUP')}
          </div>
          <div className="us-perms">
            {fl('CURRENT SCENE')}
            {fl('SCENE LIST')}
            {fl('LIBRARY LIST')}
          </div>
        </div>
        <div className="us-lcol">
          <div className="us-box">
            <div className="us-box-title">MONITOR SETUP</div>
            <div className="us-perms">
              {g(l.monitor.oscillator, 'OSCILLATOR', () => change((x) => void (x.monitor.oscillator = !x.monitor.oscillator)))}
              {g(l.monitor.talkback, 'TALKBACK', () => change((x) => void (x.monitor.talkback = !x.monitor.talkback)))}
            </div>
          </div>
          <div className="us-box">
            <div className="us-box-title">SYSTEM SETUP</div>
            <div className="us-perms">
              {sy('MIXER SETUP')}
              {sy('OUTPUT PORT')}
              {sy('MIDI/GPI')}
              {sy('DANTE')}
            </div>
          </div>
        </div>
      </div>
      {p.rackWin && (
        <div className="window window-yellow us-rackwin">
          <div className="win-title">
            <span>RACK USER LEVEL</span>
            <span className="geq-title-gap" />
            <button type="button" className="win-close" onClick={() => set((q) => void (q.rackWin = false))}>
              ✕
            </button>
          </div>
          <div className="us-rackbody">
            {(
              [
                ['GEQ RACK', 'geq', 16],
                ['EFFECT RACK', 'effect', 8],
                ['PREMIUM RACK', 'premium', 8],
              ] as const
            ).map(([title, k, n]) => (
              <div key={k}>
                <div className="us-box-title">{title}</div>
                <div className="us-perms">{Array.from({ length: n }, (_, i) => g(l.racks[k][i], `RACK ${i + 1}`, () => change((x) => void (x.racks[k][i] = !x.racks[k][i]))))}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

/** USER DEFINED KEY SETUP / KNOB SETUP / ASSIGNABLE ENCODER SETUP (RM p197, p203, p206 screenshots). */
function AssignWindow({ p }: { p: US }) {
  const a = p.assign!
  const list = a.what === 'key' ? KEY_FUNCTIONS : KNOB_FUNCTIONS
  const cols: [string[], string[], string[]] = a.what === 'encoder' ? [ENCODER_FUNCTIONS, [], []] : columns(list, a.x)
  const values = [a.x.fn, a.x.p1, a.x.p2]
  const titles = ['FUNCTION', cols[1].length ? 'PARAMETER 1' : '', cols[2].length ? 'PARAMETER 2' : '']
  const choose = (col: 0 | 1 | 2, v: string) =>
    set((q) => {
      if (!q.assign) return
      q.assign.col = col
      q.assign.x = a.what === 'encoder' ? { fn: v, p1: '', p2: '' } : pick(list, q.assign.x, col, v)
    })
  const move = (col: 0 | 1 | 2, d: number) => {
    const opts = cols[col]
    if (!opts.length) return
    const i = Math.max(0, opts.indexOf(values[col]))
    choose(col, opts[Math.max(0, Math.min(opts.length - 1, i + d))])
  }
  const ok = () => {
    editTarget(p, (s) => {
      if (a.what === 'key') s.keys[s.keyBank][a.index] = { ...a.x }
      else if (a.what === 'knob') s.knobs[a.index] = { ...a.x }
      else s.encoder = a.x.fn
    })
    set((q) => void (q.assign = null))
  }
  const u = activeUser(useStore.getState().console.users)
  const where = a.what === 'key' ? `USER DEFINED KEY [BANK ${'ABCD'[u.keyBank]} : No.${a.index + 1}]` : a.what === 'knob' ? `USER DEFINED KNOB [${'ABCD'[a.index]}]` : 'ASSIGNABLE ENCODER'
  return (
    <div className="window us-assignwin">
      <div className="win-title scs-title">
        <span>{a.what === 'key' ? 'USER DEFINED KEY SETUP' : a.what === 'knob' ? 'USER DEFINED KNOB SETUP' : 'ASSIGNABLE ENCODER SETUP'}</span>
      </div>
      <div className="ga-help">
        <span className="chs-q">?</span> Select Parameters for {where}.
      </div>
      <div className="us-cols">
        {[0, 1, 2].map((ci) => {
          const col = ci as 0 | 1 | 2
          const opts = cols[col]
          const i = Math.max(0, opts.indexOf(values[col]))
          // nine rows, the selection on the fifth (RM p197 screenshot)
          const rows = Array.from({ length: 9 }, (_, r) => opts[i - 4 + r] ?? null)
          return (
            <div key={col} className={`us-colbox ${a.col === col && opts.length ? 'framed' : ''}`} onClick={() => opts.length && set((q) => void (q.assign && (q.assign.col = col)))}>
              <div className="us-colhead">{titles[col]}</div>
              {rows.map((v, r) => (
                <button key={r} type="button" className={`us-item ${r === 4 && v !== null ? 'sel' : ''}`} disabled={v === null} onClick={() => v !== null && choose(col, v)}>
                  {v ?? ''}
                </button>
              ))}
              <div className="us-arrows">
                <button type="button" className="sb" onClick={() => move(col, -1)}>
                  ▲
                </button>
                <button type="button" className="sb" onClick={() => move(col, 1)}>
                  ▼
                </button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={() => set((q) => void (q.assign = null))}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={ok}>
          OK
        </button>
      </div>
    </div>
  )
}

const FADER_CHOICES = ['', ...MONO_INPUT_IDS, ...ST_IN_UNITS, ...MIX_IDS, ...MATRIX_IDS, 'ST', 'MONO', ...DCA_UNITS, 'MONITOR']

/** Fader assign select window (RM p209 5): the channel for the selected fader. TODO(verify) its look */
function FaderSelectWindow({ p }: { p: US }) {
  const choose = (t: string) => {
    editTarget(p, (s) => {
      if (p.bank === 'MASTER') s.master[p.fader] = t
      else s.custom[p.bank][p.fader] = t
    })
    set((q) => void (q.faderSelect = false))
  }
  return (
    <div className="window window-yellow us-fselwin">
      <div className="win-title">
        <span>FADER ASSIGN SELECT</span>
        <span className="geq-title-gap" />
        <button type="button" className="win-close" onClick={() => set((q) => void (q.faderSelect = false))}>
          ✕
        </button>
      </div>
      <div className="us-fsel">
        {FADER_CHOICES.map((t) => (
          <button key={t || 'none'} type="button" className="port-btn" onClick={() => choose(t)}>
            {unitName(t)}
          </button>
        ))}
      </div>
    </div>
  )
}

export function UserSetupWindow() {
  const p = useStore((s) => s.surface.popup)
  const users = useStore((s) => s.console.users)
  if (p?.kind !== 'USER_SETUP') return null
  const { closePopup } = useStore.getState()
  const who = target(p)
  const u = settingsOf(users, who)
  const forName = who === 'guest' ? 'for Guest' : who === 'user' ? `for ${users.user?.name ?? ''}` : 'for Administrator'
  const heading: Record<UserSetupTab, string> = {
    PREFERENCE: 'PREFERENCE',
    'USER DEFINED KEYS': 'USER DEFINED KEYS',
    'USER DEFINED KNOBS': 'USER DEFINED KNOBS and ASSIGNABLE ENCODER',
    'CUSTOM FADER': 'CUSTOM FADER BANK / MASTER FADER',
    'USER LEVEL': 'USER LEVEL',
  }
  return (
    <div className="window window-yellow us-win">
      <div className="win-title">
        <span>USER SETUP</span>
        <span className="geq-title-gap" />
        {p.tab === 'USER LEVEL' && levelEditable(users, who) && (
          <button type="button" className="win-tool gray" onClick={() => editTarget(p, (s) => setAllLevel(s.level, true))}>
            SET ALL
          </button>
        )}
        {((p.tab === 'USER LEVEL' && levelEditable(users, who)) || p.tab === 'USER DEFINED KEYS') && (
          <button
            type="button"
            className="win-tool gray"
            onClick={() => (p.tab === 'USER LEVEL' ? editTarget(p, (s) => setAllLevel(s.level, false)) : set((q) => void (q.confirm = 'clearKeys')))}
          >
            CLEAR ALL
          </button>
        )}
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="us-heading">
        {heading[p.tab]} <u>{forName}</u>
        {p.tab === 'USER LEVEL' && <div className="us-sub">ACCESS PERMISSION</div>}
      </div>
      <div className="us-body">
        {p.tab === 'PREFERENCE' && <PreferencePage p={p} u={u} />}
        {p.tab === 'USER DEFINED KEYS' && <KeysPage p={p} u={u} />}
        {p.tab === 'USER DEFINED KNOBS' && <KnobsPage u={u} />}
        {p.tab === 'CUSTOM FADER' && <CustomFaderPage p={p} u={u} />}
        {/* The Administrator has no user level; FOR GUEST shows the Guest's (RM p193) */}
        {p.tab === 'USER LEVEL' && (
          <div className={who === 'admin' ? 'us-disabled' : ''}>
            <LevelPage l={u.level} p={p} edit={levelEditable(users, who) ? (fn) => editTarget(p, (s) => fn(s.level)) : null} set={(fn) => set(fn)} />
          </div>
        )}
      </div>
      <div className="win-tabs" data-pages="window">
        {TABS.map((t) => (
          <button key={t} type="button" className={`win-tab us-tab ${p.tab === t ? 'on' : ''}`} onClick={() => set((q) => void ((q.tab = t), (q.assign = null)))}>
            {t.replace('USER DEFINED ', 'USER DEFINED\n')}
          </button>
        ))}
        <button type="button" className={`win-tab us-forguest ${p.forGuest ? 'on' : ''}`} disabled={users.current !== 'admin'} onClick={() => set((q) => void (q.forGuest = !q.forGuest))}>
          FOR GUEST
        </button>
      </div>
      {p.assign && <AssignWindow p={p} />}
      {p.faderSelect && <FaderSelectWindow p={p} />}
      {p.confirm && (
        // TODO(verify): dialog texts
        <ConfirmDialog
          message={p.confirm === 'clearKeys' ? 'Clear all USER DEFINED KEYS of this bank?' : 'Clear all fader assignments?'}
          onOk={() => {
            const c = p.confirm
            editTarget(p, (s) => {
              if (c === 'clearKeys') s.keys[s.keyBank] = createKeys()[1]
              else if (p.bank === 'MASTER') s.master = ['', '']
              else s.custom[p.bank] = s.custom[p.bank].map(() => '')
            })
            set((q) => void (q.confirm = null))
          }}
          onCancel={() => set((q) => void (q.confirm = null))}
        />
      )}
    </div>
  )
}
