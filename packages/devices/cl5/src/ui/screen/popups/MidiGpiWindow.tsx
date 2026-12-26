// MIDI/GPI screen (RM p165-172, p237-242). MIDI SETUP page and its port/channel windows
// (RM p166-167 screenshots). Edits need the MIDI/GPI permission (RM p195 7).

import type { ReactNode } from 'react'
import { useStore } from '../../store'
import type { MidiGpiTab, Popup } from '../../../model/surface'
import { FADER_START_MODES, GPI_OUT_FUNCTIONS, outLevel, turnThreshold, type GpiSetup } from '../../../model/gpi'
import { assignmentLines, columns, KEY_FUNCTIONS, NO_ASSIGN, pick } from '../../../model/userSetup'
import type { FnDef } from '../../../model/userSetupData'
import { FADER_TOP_STEP, formatStep } from '../../../model/fader'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { ScreenKnob } from '../widgets'
import { LEVEL_BLOCKS } from './channelBlocks'
import { CC_FUNCTIONS, ccFixed, CC_ROWS, PC_NUMBERS, PC_TYPES, SCENE_MAX, type PcEvent, type PcType } from '../../../model/midiTables'
import { ccEvent, pcBanked, pcEvent, pcRowCount, resetList, setCc, setPc } from '../../../model/midi'
import { PREMIUM_LIB_RANGE, premiumLib } from '../../../model/library'
import { MIDI_CH_COUNT, MIDI_TERMINALS, pcTxDisabled, portLabel, SLOT_PORT_COUNT, type MidiSetup, type MidiTxRx } from '../../../model/midi'

type MP = Extract<Popup, { kind: 'MIDI_GPI' }>
const TABS: MidiGpiTab[] = ['MIDI SETUP', 'PROGRAM CHANGE', 'CONTROL CHANGE', 'GPI', 'FADER START']

const setP = (fn: (p: MP) => void) => useStore.getState().editPopup((p) => p.kind === 'MIDI_GPI' && void fn(p))
// console memory, not scene data
const editMidi = (fn: (m: MidiSetup) => void) => useStore.getState().permit((l) => l.system['MIDI/GPI']) && useStore.getState().editMonitor((c) => void fn(c.system.midi))

const editGpi = (fn: (g: GpiSetup) => void) => useStore.getState().permit((l) => l.system['MIDI/GPI']) && useStore.getState().editMonitor((c) => void fn(c.system.gpi))

function Lit({ on, onPress, children, disabled }: { on: boolean; onPress: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button type="button" className={`mg-btn ${on ? 'on' : ''}`} disabled={disabled} onClick={onPress}>
      {children}
    </button>
  )
}

/** Nine-row list with the selection on the fifth row and ▲▼ (RM p167 screenshots). */
function ScrollList({ title, items, value, onPick }: { title: string; items: string[]; value: string; onPick: (v: string) => void }) {
  const i = Math.max(0, items.indexOf(value))
  const rows = Array.from({ length: 9 }, (_, r) => items[i - 4 + r] ?? null)
  return (
    <div className="mg-list">
      <div className="mg-listhead">{title}</div>
      {rows.map((v, r) => (
        <button key={r} type="button" className={`mg-item ${r === 4 && v !== null ? 'sel' : ''}`} disabled={v === null} onClick={() => v !== null && onPick(v)}>
          {v ?? ''}
        </button>
      ))}
      <div className="mg-arrows">
        <button type="button" className="sb" onClick={() => i > 0 && onPick(items[i - 1])}>
          ▲
        </button>
        <button type="button" className="sb" onClick={() => i < items.length - 1 && onPick(items[i + 1])}>
          ▼
        </button>
      </div>
    </div>
  )
}

/** MIDI SETUP window for port or channel selection (RM p167). */
function SelectWindow({ s }: { s: NonNullable<MP['select']> }) {
  const dir = s.dir === 'tx' ? 'Tx' : 'Rx'
  const edit = (fn: (x: NonNullable<MP['select']>) => void) => setP((p) => void (p.select && fn(p.select)))
  const ok = () => {
    editMidi((m) => void (m[s.dir] = { ...s.port }))
    setP((p) => void (p.select = null))
  }
  const chs = Array.from({ length: MIDI_CH_COUNT }, (_, i) => `CH${i + 1}`)
  const ports = Array.from({ length: SLOT_PORT_COUNT }, (_, i) => String(i + 1))
  return (
    <div className="window lg-win mg-sel">
      <div className="win-title">
        <span>MIDI SETUP</span>
      </div>
      <div className="lg-help">
        <span className="chs-q">?</span> {s.what === 'port' ? `Select MIDI ${dir} Port.` : `Select MIDI ${dir} Channel.`}
      </div>
      <div className="mg-lists">
        {s.what === 'port' ? (
          <>
            <ScrollList title="TERMINAL" items={MIDI_TERMINALS} value={s.port.terminal} onPick={(v) => edit((x) => void (x.port.terminal = v as never))} />
            {/* PORT NO. only for SLOT1 (RM p167 2) */}
            <ScrollList title="" items={s.port.terminal === 'SLOT1' ? ports : []} value={String(s.port.portNo)} onPick={(v) => edit((x) => void (x.port.portNo = Number(v)))} />
          </>
        ) : (
          <ScrollList title="CH" items={chs} value={`CH${s.port.ch}`} onPick={(v) => edit((x) => void (x.port.ch = Number(v.slice(2))))} />
        )}
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={() => setP((p) => void (p.select = null))}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={ok}>
          OK
        </button>
      </div>
    </div>
  )
}

function MidiSetupPage() {
  const m = useStore((s) => s.console.system.midi)
  const row = (label: string, k: 'programChange' | 'controlChange' | 'parameterChange', txDisabled = false) => {
    const v: MidiTxRx = m[k]
    return (
      <div className="mg-row">
        <div className="mg-label">{label}</div>
        <Lit on={v.tx} disabled={txDisabled} onPress={() => editMidi((x) => void (x[k].tx = !x[k].tx))}>
          Tx
        </Lit>
        <Lit on={v.rx} onPress={() => editMidi((x) => void (x[k].rx = !x[k].rx))}>
          Rx
        </Lit>
        <Lit on={v.echo} onPress={() => editMidi((x) => void (x[k].echo = !x[k].echo))}>
          ECHO
        </Lit>
      </div>
    )
  }
  const portBtn = (dir: 'tx' | 'rx', what: 'port' | 'ch') => (
    <button type="button" className="mg-btn mg-port" onClick={() => setP((p) => void (p.select = { what, dir, port: { ...m[dir] } }))}>
      {what === 'port' ? portLabel(m[dir]) : `CH${m[dir].ch}`}
      <span className="sb-popup" />
    </button>
  )
  return (
    <div className="mg-setup">
      <div className="mg-main">
        <div className="mg-title">MIDI SETUP</div>
        <div className="mg-row head">
          <div className="mg-label" />
          <span>Tx</span>
          <span>Rx</span>
          <span>ECHO</span>
        </div>
        <div className="mg-row port">
          <div className="mg-label">PORT /CH</div>
          {(['tx', 'rx'] as const).map((d) => (
            <div key={d} className="mg-portcol">
              {/* SIGNAL indicator: nothing is received (decision 22) */}
              <span className="mg-signal">● SIGNAL</span>
              {portBtn(d, 'port')}
              {portBtn(d, 'ch')}
            </div>
          ))}
          <span />
        </div>
        {row('PROGRAM\nCHANGE', 'programChange', pcTxDisabled(m))}
        {row('CONTROL\nCHANGE', 'controlChange')}
        {row('PARAMETER\nCHANGE', 'parameterChange')}
        <div className="mg-row">
          <div className="mg-label">{'OTHER\nCOMMAND'}</div>
          <span />
          <span />
          <Lit on={m.otherEcho} onPress={() => editMidi((x) => void (x.otherEcho = !x.otherEcho))}>
            ECHO
          </Lit>
        </div>
      </div>
      <div className="mg-mode">
        <div className="mg-modetitle">MODE</div>
        <div className="mg-modebox">
          <div className="mg-pair">
            <Lit on={m.pcMode === 'SINGLE'} onPress={() => editMidi((x) => void (x.pcMode = 'SINGLE'))}>
              SINGLE
            </Lit>
            <Lit on={m.pcMode === 'MULTI'} onPress={() => editMidi((x) => void (x.pcMode = 'MULTI'))}>
              MULTI
            </Lit>
          </div>
          <div className={`mg-pair sub ${m.pcMode === 'SINGLE' ? '' : 'dim'}`}>
            <Lit on={m.omni} disabled={m.pcMode !== 'SINGLE'} onPress={() => editMidi((x) => void (x.omni = !x.omni))}>
              OMNI
            </Lit>
            <Lit on={m.bank} disabled={m.pcMode !== 'SINGLE'} onPress={() => editMidi((x) => void (x.bank = !x.bank))}>
              BANK
            </Lit>
          </div>
        </div>
        <div className="mg-modebox">
          <div className="mg-pair">
            <Lit on={m.ccMode === 'NRPN'} onPress={() => editMidi((x) => void (x.ccMode = 'NRPN'))}>
              NRPN
            </Lit>
            <Lit on={m.ccMode === 'TABLE'} onPress={() => editMidi((x) => void (x.ccMode = 'TABLE'))}>
              TABLE
            </Lit>
          </div>
        </div>
      </div>
    </div>
  )
}

/** GPI IN SETUP / GPI OUT SETUP window (RM p238, p240 screenshots): FUNCTION, PARAMETER 1, PARAMETER 2. */
function GpiAssignWindow({ a }: { a: NonNullable<MP['gpiAssign']> }) {
  const list: FnDef[] = a.dir === 'in' ? KEY_FUNCTIONS : GPI_OUT_FUNCTIONS
  const cols = columns(list, a.x)
  const values = [a.x.fn, a.x.p1, a.x.p2]
  const choose = (col: 0 | 1 | 2, v: string) => setP((p) => void (p.gpiAssign && ((p.gpiAssign.x = pick(list, p.gpiAssign.x, col, v)), (p.gpiAssign.col = col))))
  const ok = () => {
    editGpi((g) => void (g[a.dir][a.port].fn = { ...a.x }))
    setP((p) => void (p.gpiAssign = null))
  }
  return (
    <div className="window lg-win mg-sel gpi-assign">
      <div className="win-title">
        <span>{a.dir === 'in' ? 'GPI IN SETUP' : 'GPI OUT SETUP'}</span>
      </div>
      <div className="lg-help">
        {/* the text on both RM screenshots. TODO(verify) */}
        <span className="chs-q">?</span> Select Parameters for USER DEFINED KEY [BANK A : No.1].
      </div>
      <div className="mg-lists">
        {([0, 1, 2] as const).map((col) => (
          <ScrollList key={col} title={['FUNCTION', cols[1].length ? 'PARAMETER 1' : '', cols[2].length ? 'PARAMETER 2' : ''][col]} items={cols[col]} value={values[col]} onPick={(v) => choose(col, v)} />
        ))}
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={() => setP((p) => void (p.gpiAssign = null))}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={ok}>
          OK
        </button>
      </div>
    </div>
  )
}

/** Polarity buttons: low active ⊔, high active ⊓ (RM p238 2). */
function Polarity({ high, onPick }: { high: boolean; onPick: (h: boolean) => void }) {
  return (
    <div className="gpi-pol">
      <Lit on={!high} onPress={() => onPick(false)}>
        ⊔
      </Lit>
      <Lit on={high} onPress={() => onPick(true)}>
        ⊓
      </Lit>
    </div>
  )
}

function HL({ level }: { level: 'H' | 'L' }) {
  return (
    <div className="gpi-hl">
      <span className={level === 'H' ? 'on' : ''}>H</span>
      <span className={level === 'L' ? 'on' : ''}>L</span>
    </div>
  )
}

/** GPI page (RM p238-240 screenshot): GPI connector pin table, IN1-5 and OUT1-5. */
function GpiPage() {
  const g = useStore((s) => s.console.system.gpi)
  const fnText = (x: (typeof g.in)[number]['fn']) => (x.fn === 'NO ASSIGN' ? '----' : assignmentLines(x).join(' '))
  const open = (dir: 'in' | 'out', port: number) => setP((p) => void (p.gpiAssign = { dir, port, x: { ...(g[dir][port].fn ?? NO_ASSIGN) }, col: 0 }))
  const PINS = ['GPO1', 'GPO3', 'GPO5', 'GND', '+5V', 'GPI1', 'GPI3', 'GPI5', 'GPO2', 'GPO4', 'GND', 'GND', '+5V', 'GPI2', 'GPI4'] // RM p238 screenshot
  return (
    <div className="gpi-page">
      <div className="gpi-left">
        <div className="mg-title">GPI</div>
        <div className="gpi-conn">D-SUB 15</div>
        <table className="gpi-pins">
          <tbody>
            <tr>
              <th>Pin</th>
              <th>Signal</th>
            </tr>
            {PINS.map((sig, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{sig}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="gpi-cols">
        {g.in.map((p, i) => (
          <div key={`in${i}`} className="gpi-port in">
            <div className="gpi-name">
              IN{i + 1}
              {/* nothing is connected: the input reads high */}
              <HL level="H" />
            </div>
            <div className="gpi-box">
              <button type="button" className="gpi-fn" onClick={() => open('in', i)}>
                {fnText(p.fn)}
                <span className="sb-popup" />
              </button>
              <div className="gpi-row">
                <Lit on={false} onPress={() => editGpi((x) => void (x.in[i].latch = !x.in[i].latch))}>
                  {p.latch ? 'LATCH' : 'UNLATCH'}
                </Lit>
                <Polarity high={p.highActive} onPick={(h) => editGpi((x) => void (x.in[i].highActive = h))} />
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="gpi-cols">
        {g.out.map((p, i) => (
          <div key={`out${i}`} className="gpi-port out">
            <div className="gpi-box">
              <button type="button" className="gpi-fn" onClick={() => open('out', i)}>
                {fnText(p.fn)}
                <span className="sb-popup" />
              </button>
              <div className="gpi-row">
                {/* TEST: the port is active while on (RM p240 4) */}
                <Lit on={p.test} onPress={() => editGpi((x) => void (x.out[i].test = !x.out[i].test))}>
                  TEST ➔
                </Lit>
                <Polarity high={p.highActive} onPick={(h) => editGpi((x) => void (x.out[i].highActive = h))} />
              </div>
            </div>
            <div className="gpi-name">
              OUT{i + 1}
              <HL level={outLevel(p, p.test)} />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

/** FADER START page (RM p241 screenshot). */
function FaderStartPage({ p }: { p: MP }) {
  useKnobFocusSubscription()
  const g = useStore((s) => s.console.system.gpi)
  const fs = g.faderStart[p.fsPort]
  const knob = (k: 'upstroke' | 'downstroke', i: number, caption: string) => {
    const f = knobFocus('fs', `fs@${i}`, undefined, (d) => editGpi((x) => void (x[k] = turnThreshold(x[k], d, FADER_TOP_STEP))))
    return <ScreenKnob color="white" size={34} angle={-135 + (g[k] / FADER_TOP_STEP) * 270} value={formatStep(g[k])} caption={caption} selected={f.selected} assigned={f.assigned} onPress={f.onPress} />
  }
  return (
    <div className="fs-page">
      <div className="mg-title">FADER START</div>
      <div className="fs-dest">
        <div className="mg-modetitle">OUTPUT DESTINATION</div>
        <div className="fs-ports">
          {g.faderStart.map((_, i) => (
            <Lit key={i} on={p.fsPort === i} onPress={() => setP((x) => void (x.fsPort = i))}>
              {`GPI OUT\n${i + 1}`}
            </Lit>
          ))}
        </div>
      </div>
      <div className="fs-map">
        <div className="fs-help">Press &apos;SEL&apos; to select member CHs</div>
        <div className="us-lmap">
          {LEVEL_BLOCKS.map((b) => (
            <div key={b.label} className="cs-block">
              <div className="cs-block-label">{b.label}</div>
              <div className="cs-faders">
                {b.units.flatMap((un) => (un === 'ST' ? ['STL', 'STR'] : [un]).map((f) => <span key={f} className={`cs-fader ${un === fs.unit ? 'rs-all' : ''}`} />))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="fs-bottom">
        <div className="fs-mode">
          <div className="mg-modetitle">MODE</div>
          <div className="fs-modes">
            {FADER_START_MODES.map((m) => (
              <Lit key={m} on={fs.mode === m} onPress={() => editGpi((x) => void (x.faderStart[p.fsPort].mode = m))}>
                {m}
              </Lit>
            ))}
          </div>
        </div>
        <div className="fs-thr">
          <div className="mg-modetitle">THRESHOLD</div>
          <div className="fs-knobs">
            {knob('upstroke', 0, 'UPSTROKE')}
            {knob('downstroke', 1, 'DOWNSTROKE')}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Scroll knob of a list (RM p169 4, p171 6): any multifunction knob moves the highlighted row. */
function ScrollKnob({ row, value, label, max, onTurn }: { row: string; value: number; label: string; max: number; onTurn: (d: number) => void }) {
  useKnobFocusSubscription()
  let f = knobFocus(row, `${row}@0`, undefined, (d) => onTurn(d))
  for (let i = 1; i < 8; i++) knobFocus(row, `${row}@${i}`, undefined, (d) => onTurn(d))
  f = { ...f, selected: f.assigned }
  return (
    <div className="pc-knob">
      <ScreenKnob color="white" size={34} angle={-135 + (value / Math.max(1, max)) * 270} value={label} selected={f.selected} assigned={f.assigned} onPress={f.onPress} />
    </div>
  )
}

/** Twelve rows, the highlighted one seventh (RM p169, p171 screenshots). */
function windowRows<T>(count: number, pos: number, f: (i: number) => T): (T | null)[] {
  return Array.from({ length: 12 }, (_, r) => {
    const i = pos - 6 + r
    return i >= 0 && i < count ? f(i) : null
  })
}

function TxRxEcho({ k }: { k: 'programChange' | 'controlChange' }) {
  const m = useStore((s) => s.console.system.midi)
  return (
    <div className="pc-box">
      <div className="mg-modetitle">{k === 'programChange' ? 'PROGRAM CHANGE' : 'CONTROL CHANGE'}</div>
      <div className="mg-pair">
        {(['tx', 'rx', 'echo'] as const).map((x) => (
          <Lit key={x} on={m[k][x]} disabled={x === 'tx' && k === 'programChange' && pcTxDisabled(m)} onPress={() => editMidi((y) => void (y[k][x] = !y[k][x]))}>
            {x === 'echo' ? 'ECHO' : x === 'tx' ? 'Tx' : 'Rx'}
          </Lit>
        ))}
      </div>
    </div>
  )
}

const pad3 = (n: number) => String(n).padStart(3, '0')

/** Text of a program change event. TODO(verify) the layout of EFFECT and PREMIUM RACK rows */
function pcText(e: PcEvent, sceneTitle: (n: number) => string, libTitle: (t: PcType, n: number, rack: number) => string): [string, string, string] {
  if (e.type === 'NO ASSIGN') return ['', '', '']
  if (e.type === 'SCENE') return ['[SCENE]', pad3(e.lib), sceneTitle(e.lib)]
  return [`[${e.type === 'EFFECT' ? 'EFFECT' : 'PREMIUM'}] RACK${e.dest}`, pad3(e.lib), libTitle(e.type, e.lib, e.dest)]
}

function useTitles() {
  const scenes = useStore((s) => s.console.scenes.scenes)
  const libs = useStore((s) => s.console.libraries)
  const sceneTitle = (n: number) => scenes[n]?.title ?? ''
  const racks = useStore((s) => s.console.racks.premium)
  // a Premium Rack item: from the library of the processor mounted in that rack
  const libTitle = (t: PcType, n: number, rack: number) => {
    if (t === 'EFFECT') return libs.effect[n]?.title ?? ''
    const m = racks[rack - 1]?.module
    return m && m !== 'BLANK' ? (libs[premiumLib(m)][n]?.title ?? '') : ''
  }
  return { scenes, sceneTitle, libTitle }
}

function ProgramChangePage({ p }: { p: MP }) {
  const m = useStore((s) => s.console.system.midi)
  const { sceneTitle, libTitle } = useTitles()
  const count = pcRowCount(m)
  const pos = Math.min(p.pcScroll, count - 1)
  const at = (i: number) => ({ ch: Math.floor(i / PC_NUMBERS) + 1, no: (i % PC_NUMBERS) + 1 })
  const rows = windowRows(count, pos, at)
  return (
    <div className="pc-page">
      <div className="pc-top">
        <TxRxEcho k="programChange" />
        <div className="pc-box">
          <div className="mg-pair">
            <Lit on={m.pcMode === 'SINGLE'} onPress={() => editMidi((x) => void (x.pcMode = 'SINGLE'))}>
              SINGLE
            </Lit>
            <Lit on={m.pcMode === 'MULTI'} onPress={() => editMidi((x) => void (x.pcMode = 'MULTI'))}>
              MULTI
            </Lit>
          </div>
          <div className="mg-pair sub">
            <Lit on={m.omni} disabled={m.pcMode !== 'SINGLE'} onPress={() => editMidi((x) => void (x.omni = !x.omni))}>
              OMNI
            </Lit>
            <Lit on={m.bank} disabled={m.pcMode !== 'SINGLE'} onPress={() => editMidi((x) => void (x.bank = !x.bank))}>
              BANK
            </Lit>
          </div>
        </div>
      </div>
      <div className="pc-list">
        <div className="pc-row head">
          <span>{pcBanked(m) ? 'BANK' : 'CH'}</span>
          <span>NO.</span>
          <span className="pc-ev">PROGRAM CHANGE EVENT</span>
        </div>
        {rows.map((r, k) => {
          if (!r) return <div key={k} className="pc-row" />
          const [a, b, c] = pcText(pcEvent(m, r.ch, r.no), sceneTitle, libTitle)
          return (
            <button key={k} type="button" className={`pc-row ${k === 6 ? 'cur' : ''}`} onClick={() => setP((x) => void (x.pcEdit = { ch: r.ch, no: r.no, e: { ...pcEvent(m, r.ch, r.no) } }))}>
              <span>{r.ch}</span>
              <span>{r.no}</span>
              <span className="pc-ev">
                <b>{a}</b> <b>{b}</b> {c}
              </span>
              <span className="sb-popup" />
            </button>
          )
        })}
      </div>
      <ScrollKnob row="pcs" value={pos} max={count - 1} label={`${at(pos).ch}- ${at(pos).no}`} onTurn={(d) => setP((x) => void (x.pcScroll = Math.max(0, Math.min(count - 1, x.pcScroll + d))))} />
      <div className="pc-side">
        <button type="button" className="sb pc-tool" onClick={() => editMidi((x) => resetList(x.pc, 'clear'))}>
          {'CLEAR\nALL'}
        </button>
        <button type="button" className="sb pc-tool" onClick={() => editMidi((x) => resetList(x.pc, 'default'))}>
          {'INITIALIZE\nALL'}
        </button>
      </div>
    </div>
  )
}

/** MIDI PROGRAM CHANGE window (RM p170): TYPE, DESTINATION, LIBRARY TITLE / NUMBER. */
function PcEditWindow({ edit }: { edit: NonNullable<MP['pcEdit']> }) {
  const m = useStore((s) => s.console.system.midi)
  const { scenes, libTitle } = useTitles()
  const libs = useStore((s) => s.console.libraries)
  const e = edit.e
  const set = (fn: (x: PcEvent) => void) => setP((p) => void (p.pcEdit && fn(p.pcEdit.e)))
  const racks = Array.from({ length: 8 }, (_, i) => `RACK${i + 1}`)
  const dests = e.type === 'SCENE' ? ['----'] : e.type === 'NO ASSIGN' ? [] : racks
  const items: [number, string][] =
    e.type === 'SCENE'
      ? Array.from({ length: SCENE_MAX + 1 }, (_, n) => [n, `${pad3(n)} ${scenes[n]?.title ?? ''}`.trim()] as [number, string])
      : e.type === 'EFFECT'
        ? Object.keys(libs.effect).map((k) => [Number(k), `${pad3(Number(k))} ${libTitle('EFFECT', Number(k), e.dest)}`] as [number, string])
        : e.type === 'PREMIUM RACK'
          ? Array.from({ length: PREMIUM_LIB_RANGE[1] + 1 }, (_, n) => [n, pad3(n)] as [number, string])
          : []
  const cur = items.find(([n]) => n === e.lib)?.[1] ?? ''
  const pickType = (t: string) =>
    set((x) => {
      x.type = t as PcType
      x.dest = t === 'EFFECT' || t === 'PREMIUM RACK' ? Math.max(1, x.dest) : 0
      x.lib = t === 'SCENE' ? Math.max(1, x.lib) : t === 'EFFECT' ? 1 : 0
    })
  const ok = () => {
    editMidi((x) => setPc(x, edit.ch, edit.no, e))
    setP((p) => void (p.pcEdit = null))
  }
  const where = `${pcBanked(m) ? 'BANK' : 'CH'}${edit.ch} #${edit.no}`
  return (
    <div className="window lg-win mg-sel gpi-assign">
      <div className="win-title">
        <span>MIDI PROGRAM CHANGE [{where}]</span>
      </div>
      <div className="lg-help">
        <span className="chs-q">?</span> Select Program Change Parameters.
      </div>
      <div className="mg-lists">
        <ScrollList title="TYPE" items={PC_TYPES} value={e.type} onPick={pickType} />
        <ScrollList title="DESTINATION" items={dests} value={e.type === 'SCENE' ? '----' : `RACK${e.dest}`} onPick={(v) => set((x) => void (x.dest = Number(v.slice(4)) || 0))} />
        <ScrollList title={e.type === 'PREMIUM RACK' ? 'LIBRARY NUMBER' : 'LIBRARY TITLE'} items={items.map(([, t]) => t)} value={cur} onPick={(v) => set((x) => void (x.lib = items.find(([, t]) => t === v)?.[0] ?? x.lib))} />
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={() => setP((p) => void (p.pcEdit = null))}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={ok}>
          OK
        </button>
      </div>
    </div>
  )
}

function ControlChangePage({ p }: { p: MP }) {
  const m = useStore((s) => s.console.system.midi)
  const count = CC_ROWS.length
  const pos = Math.min(p.ccScroll, count - 1)
  const rows = windowRows(count, pos, (i) => CC_ROWS[i])
  return (
    <div className="pc-page">
      <div className="pc-top">
        <TxRxEcho k="controlChange" />
        <div className="pc-box">
          <div className="mg-pair">
            <Lit on={m.ccMode === 'NRPN'} onPress={() => editMidi((x) => void (x.ccMode = 'NRPN'))}>
              NRPN
            </Lit>
            <Lit on={m.ccMode === 'TABLE'} onPress={() => editMidi((x) => void (x.ccMode = 'TABLE'))}>
              TABLE
            </Lit>
          </div>
        </div>
      </div>
      <div className="pc-list cc">
        <div className="pc-row head">
          <span>NO.</span>
          <span className="pc-ev">CONTROL CHANGE EVENT</span>
        </div>
        {rows.map((no, k) => {
          if (no === null) return <div key={k} className="pc-row" />
          const fixed = ccFixed(no)
          const e = ccEvent(m, no)
          const cells = fixed ? fixed.split(/ (?=MSB|LSB)/) : e.fn === 'NO ASSIGN' ? ['NO ASSIGN'] : [e.fn, e.p1 === '-' ? '' : e.p1, e.p2]
          return (
            <button key={k} type="button" className={`pc-row ${k === 6 ? 'cur' : ''}`} disabled={!!fixed} onClick={() => setP((x) => void (x.ccEdit = { no, x: { ...e }, col: 0 }))}>
              <span>{no}</span>
              {[0, 1, 2].map((c) => (
                <span key={c} className="cc-cell">
                  {cells[c] ?? ''}
                </span>
              ))}
              {!fixed && <span className="sb-popup" />}
            </button>
          )
        })}
      </div>
      <ScrollKnob row="ccs" value={pos} max={count - 1} label={String(CC_ROWS[pos])} onTurn={(d) => setP((x) => void (x.ccScroll = Math.max(0, Math.min(count - 1, x.ccScroll + d))))} />
      <div className="pc-side">
        <button type="button" className="sb pc-tool" onClick={() => editMidi((x) => resetList(x.cc, 'clear'))}>
          {'CLEAR\nALL'}
        </button>
        <button type="button" className="sb pc-tool" onClick={() => editMidi((x) => resetList(x.cc, 'default'))}>
          {'INITIALIZE\nALL'}
        </button>
      </div>
    </div>
  )
}

/** MIDI CONTROL CHANGE window (RM p172): MODE, PARAMETER1, PARAMETER2. */
function CcEditWindow({ edit }: { edit: NonNullable<MP['ccEdit']> }) {
  const cols = columns(CC_FUNCTIONS, edit.x)
  const values = [edit.x.fn, edit.x.p1, edit.x.p2]
  const choose = (col: 0 | 1 | 2, v: string) => setP((p) => void (p.ccEdit && ((p.ccEdit.x = pick(CC_FUNCTIONS, p.ccEdit.x, col, v)), (p.ccEdit.col = col))))
  const ok = () => {
    editMidi((x) => void setCc(x, edit.no, edit.x))
    setP((p) => void (p.ccEdit = null))
  }
  return (
    <div className="window lg-win mg-sel gpi-assign">
      <div className="win-title">
        <span>MIDI CONTROL CHANGE [#{edit.no}]</span>
      </div>
      <div className="lg-help">
        <span className="chs-q">?</span> Select Control Change Parameters.
      </div>
      <div className="mg-lists">
        {([0, 1, 2] as const).map((col) => (
          <ScrollList key={col} title={['MODE', 'PARAMETER1', 'PARAMETER2'][col]} items={cols[col]} value={values[col]} onPick={(v) => choose(col, v)} />
        ))}
      </div>
      <div className="scs-btns">
        <button type="button" className="sb scs-btn" onClick={() => setP((p) => void (p.ccEdit = null))}>
          CANCEL
        </button>
        <button type="button" className="sb scs-btn" onClick={ok}>
          OK
        </button>
      </div>
    </div>
  )
}

export function MidiGpiWindow({ p }: { p: MP }) {
  const { closePopup } = useStore.getState()
  return (
    <div className="window window-blue mg-win">
      <div className="win-title">
        <span>MIDI / GPI</span>
        <span className="geq-title-gap" />
        {p.tab === 'FADER START' && (
          <button type="button" className="win-tool gray" onClick={() => editGpi((g) => g.faderStart.forEach((f) => ((f.unit = ''), (f.mode = 'NO ASSIGN'))))}>
            CLEAR ALL
          </button>
        )}
        <button type="button" className="win-close" onClick={closePopup}>
          ✕
        </button>
      </div>
      <div className="mg-body">
        {p.tab === 'MIDI SETUP' && <MidiSetupPage />}
        {p.tab === 'PROGRAM CHANGE' && <ProgramChangePage p={p} />}
        {p.tab === 'CONTROL CHANGE' && <ControlChangePage p={p} />}
        {p.tab === 'GPI' && <GpiPage />}
        {p.tab === 'FADER START' && <FaderStartPage p={p} />}
      </div>
      <div className="win-tabs" data-pages="window">
        {TABS.map((t) => (
          <button key={t} type="button" className={`win-tab ${p.tab === t ? 'on' : ''}`} onClick={() => setP((x) => void ((x.tab = t), (x.select = null), (x.gpiAssign = null), (x.pcEdit = null), (x.ccEdit = null)))}>
            {t}
          </button>
        ))}
      </div>
      {p.select && <SelectWindow s={p.select} />}
      {p.gpiAssign && <GpiAssignWindow a={p.gpiAssign} />}
      {p.pcEdit && <PcEditWindow edit={p.pcEdit} />}
      {p.ccEdit && <CcEditWindow edit={p.ccEdit} />}
    </div>
  )
}
