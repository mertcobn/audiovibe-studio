// INSERT/DIRECT OUT window: 1ch, INSERT 8ch and DIRECT OUT 8ch tabs, and its PORT SELECT (RM p21-25).

import { pressInsertRackPort } from '../../../model/rack'
import { produce } from 'immer'
import {
  DIRECT_OUT_CATEGORIES,
  DIRECT_OUT_POINTS,
  directOutSource,
  INSERT_POINTS,
  insertGroupOf,
  insertInCategories,
  insertOutCategories,
  insertOutSource,
  insertUse,
  portOfSource,
  pressInsertIn,
  pressSourcePort,
  setDirectOutPoint,
  setInsertPoint,
  type DirectOutPoint,
  type InsertPoint,
} from '../../../model/insert'
import { FADER_TOP_STEP, formatStep } from '../../../model/fader'
import { HA_GAIN_MAX, HA_GAIN_MIN } from '../../../model/headamp'
import { channelLabel, isInput, MONO_INPUT_IDS } from '../../../model/ids'
import { portButtonText, portName, sourceButtonText } from '../../../model/patch'
import type { ConsoleState } from '../../../model/console'
import type { Popup, PortSelect } from '../../../model/surface'
import { useStore } from '../../store'
import { knobAngle } from '../../params'
import { knobFocus, useKnobFocusSubscription } from '../knobFocus'
import { ScreenButton, ScreenKnob } from '../widgets'
import { ChannelHead } from './GainPatchWindow'
import { PortSelectFrame } from './DanteWindows'
import { hasDirectOut, insert1, insert8, INSERT_CHANNELS } from './insertChannels'
import { PortButton, Window } from './Window'

type IW = Extract<Popup, { kind: 'INSERT_DO' }>

const openPorts = (target: PortSelect['target']) => useStore.getState().editSurface((s) => void (s.portSelect = { target, category: -1 }))

/** OMNI IN head amp of an insert-in port (INSERT IN HA field, RM p22). */
function omniHaIndex(port: string | null): number | null {
  const m = port && /^OMNI(\d)$/.exec(port)
  return m ? Number(m[1]) - 1 : null
}

/** "AVAILABLE INSERTS: [CH1-CH16]  OUT n/16  IN n/16" (RM p21 screenshot). */
function Resources({ id }: { id: string }) {
  const c = useStore((s) => s.console)
  const g = insertGroupOf(id)
  if (!g) return null
  const use = insertUse(c, g)
  const meter = (label: string, n: number) => (
    <span className={`ins-res-n ${n > g.limit ? 'over' : ''}`}>
      <small>{label}</small>
      {n > g.limit && <b className="ins-res-warn">!</b>}
      {n}/{g.limit}
    </span>
  )
  return (
    <div className="ins-res">
      <div className="ins-res-label">
        <small>AVAILABLE INSERTS:</small>
        <div>[{g.label}]</div>
      </div>
      {meter('OUT', use.out)}
      {meter('IN', use.in)}
    </div>
  )
}

function InsPortButton({ id, n, dir }: { id: string; n: 1 | 2; dir: 'out' | 'in' }) {
  const c = useStore((s) => s.console)
  const port = dir === 'out' ? portOfSource(c.patch, insertOutSource(id, n)) : c.channels[id].insertIn[n - 1]
  const [a, b] = port ? portButtonText(port) : ['----', '']
  return (
    <button type="button" className="ins-port" onClick={() => openPorts({ kind: dir === 'out' ? 'insOut' : 'insIn', ch: id, n })}>
      <span>{a}</span>
      <span>{b}</span>
      <span className="sb-popup" />
    </button>
  )
}

function DoPortButton({ id }: { id: string }) {
  const c = useStore((s) => s.console)
  const port = portOfSource(c.patch, directOutSource(id))
  const [a, b] = port ? portButtonText(port) : ['----', '']
  return (
    <button type="button" className="ins-port" onClick={() => openPorts({ kind: 'doOut', ch: id })}>
      <span>{a}</span>
      <span>{b}</span>
      <span className="sb-popup" />
    </button>
  )
}

/** Insert controls: ON and the OUT/IN buttons of insert 1 and 2 (RM p21). */
function InsertControls({ id }: { id: string }) {
  const ch = useStore((s) => s.console.channels[id])
  return (
    <div className="ins-ctrl">
      <ScreenButton variant="on" on={ch.insertOn} className="ins-ctrl-on" onPress={() => useStore.getState().editChannels([id], (x) => void (x.insertOn = !x.insertOn))}>
        ON
      </ScreenButton>
      {([1, 2] as const).map((n) => (
        <div key={n} className="ins-ctrl-row">
          <div className="ins-ctrl-title">
            <span>OUT</span>
            <span>INSERT {n}</span>
            <span>IN</span>
          </div>
          <div className="ins-ctrl-btns">
            <InsPortButton id={id} n={n} dir="out" />
            <div className="ins-ctrl-rack" />
            <InsPortButton id={id} n={n} dir="in" />
          </div>
        </div>
      ))}
    </div>
  )
}

const FLOW_IN = ['DIGITAL GAIN', 'HPF', 'EQ', 'DYNA1', 'DYNA2', 'DELAY', 'FADER', 'ON/OFF']
const FLOW_OUT = ['EQ', 'DYNA1', 'DYNA2', 'DELAY', 'FADER', 'ON/OFF']

/** 1ch tab: the channel's signal flow with the insert above and the direct out below (RM p21, p24). */
function OneChannel({ id }: { id: string }) {
  const c = useStore((s) => s.console)
  const applyAll = useStore((s) => s.surface.insertApplyAll)
  useKnobFocusSubscription()
  const ch = c.channels[id]
  const input = isInput(id)
  const { editConsole, editSurface } = useStore.getState()
  const all = input ? applyAll.input : applyAll.output
  const setIns = (p: InsertPoint) => editConsole((x) => setInsertPoint(x, id, p, all))
  const setDo = (p: DirectOutPoint) => editConsole((x) => setDirectOutPoint(x, id, p, all))
  const has = hasDirectOut(id)
  return (
    <div className="ins-1">
      <div className="ins-1-head">
        <ChannelHead id={id} />
      </div>
      <div className="ins-ha">
        <div className="ins-ha-title">
          INSERT IN
          <br />
          HA
        </div>
        {([1, 2] as const).map((n) => {
          const k = omniHaIndex(ch.insertIn[n - 1])
          if (k === null) return null
          const ha = c.omniHa[k]
          return (
            <div key={n} className="ins-ha-col">
              <ScreenButton variant="red" on={ha.phantom} onPress={() => useStore.setState((st) => ({ console: produce(st.console, (x) => void (x.omniHa[k].phantom = !x.omniHa[k].phantom)) }))}>
                +48V
              </ScreenButton>
              <ScreenKnob color="white" size={30} angle={knobAngle(ha.gain, HA_GAIN_MIN, HA_GAIN_MAX)} value={ha.gain} caption={`INS${n} A.GAIN`} {...knobFocus('ins:ha', `ha${n}`)} />
            </div>
          )
        })}
      </div>
      <div className="ins-label ins-label-ins">INSERT</div>
      <div className="ins-slots ins-slots-top">
        {INSERT_POINTS.map((p) =>
          ch.insertPoint === p ? (
            <div key={p} className="ins-slot on">
              <InsertControls id={id} />
            </div>
          ) : (
            <button key={p} type="button" className="ins-slot" onClick={() => setIns(p)} />
          ),
        )}
      </div>
      <div className="ins-flow">
        {(input ? FLOW_IN : FLOW_OUT).map((b) => (
          <span key={b} className="ins-block">
            {b}
          </span>
        ))}
      </div>
      {has && (
        <>
          <div className="ins-label ins-label-do">
            DIRECT
            <br />
            OUT
          </div>
          <div className="ins-slots ins-slots-bottom">
            {DIRECT_OUT_POINTS.map((p) =>
              ch.directOutPoint === p ? (
                <div key={p} className="ins-slot on do">
                  <DoPortButton id={id} />
                  <ScreenButton variant="on" on={ch.directOutOn} onPress={() => useStore.getState().editChannels([id], (x) => void (x.directOutOn = !x.directOutOn))}>
                    ON
                  </ScreenButton>
                </div>
              ) : (
                <button key={p} type="button" className="ins-slot" onClick={() => setDo(p)} />
              ),
            )}
          </div>
          <div className="ins-dolevel">
            DIRECT OUT
            <br />
            LEVEL
            <ScreenKnob color="pink" size={34} angle={knobAngle(ch.directOutLevel, 0, FADER_TOP_STEP)} value={formatStep(ch.directOutLevel)} {...knobFocus('do:level', 'do:level')} />
          </div>
        </>
      )}
      <div className="ins-apply">
        <span>
          INSERT POINT
          {input ? ' &' : ''}
          <br />
          {input ? 'DIRECT OUT POINT' : ''}
        </span>
        <ScreenButton
          variant="on"
          on={all}
          onPress={() => editSurface((s) => void (input ? (s.insertApplyAll.input = !s.insertApplyAll.input) : (s.insertApplyAll.output = !s.insertApplyAll.output)))}
        >
          APPLY TO
          <br />
          ALL {input ? 'INPUT' : 'OUTPUT'}
        </ScreenButton>
      </div>
    </div>
  )
}

/** INSERT 8ch column (RM p22). */
function InsColumn({ id }: { id: string }) {
  const ch = useStore((s) => (id ? s.console.channels[id] : undefined))
  if (!id || !ch) return <div className="ins-col blank" />
  return (
    <div className="ins-col">
      <ChannelHead id={id} />
      <div className="ins-point">{ch.insertPoint}</div>
      <ScreenButton variant="on" on={ch.insertOn} className="ins-col-on" onPress={() => useStore.getState().editChannels([id], (x) => void (x.insertOn = !x.insertOn))}>
        ON
      </ScreenButton>
      {([1, 2] as const).map((n) => (
        <div key={n} className="ins-col-group">
          <div className="ins-col-title">INSERT {n}</div>
          <small>OUT</small>
          <InsPortButton id={id} n={n} dir="out" />
          <small>IN</small>
          <InsPortButton id={id} n={n} dir="in" />
        </div>
      ))}
    </div>
  )
}

/** DIRECT OUT 8ch column (RM p24). */
function DoColumn({ id, col }: { id: string; col: number }) {
  const ch = useStore((s) => (id ? s.console.channels[id] : undefined))
  useKnobFocusSubscription()
  if (!id || !ch || !hasDirectOut(id)) return <div className="ins-col blank" />
  return (
    <div className="ins-col">
      <ChannelHead id={id} />
      <div className="ins-point">{ch.directOutPoint}</div>
      <ScreenButton variant="on" on={ch.directOutOn} className="ins-col-on" onPress={() => useStore.getState().editChannels([id], (x) => void (x.directOutOn = !x.directOutOn))}>
        ON
      </ScreenButton>
      <small>PATCH</small>
      <DoPortButton id={id} />
      <div className="ins-col-knob">
        <ScreenKnob color="pink" size={40} angle={knobAngle(ch.directOutLevel, 0, FADER_TOP_STEP)} value={formatStep(ch.directOutLevel)} caption="LEVEL" {...knobFocus('do8', `do8@${col}`)} />
      </div>
    </div>
  )
}

export function InsertWindow() {
  const popup = useStore((s) => s.surface.popup) as IW
  const ps = useStore((s) => s.surface.portSelect)
  useStore((s) => s.surface.selected)
  useStore((s) => s.surface.centralogic)
  const setTab = (tab: IW['tab']) => useStore.getState().editPopup((p) => p.kind === 'INSERT_DO' && void (p.tab = tab))
  const tabs = [
    { label: '1ch', on: popup.tab === '1ch', onPress: () => setTab('1ch') },
    { label: 'INSERT\n8ch', on: popup.tab === 'ins8', onPress: () => setTab('ins8') },
    { label: 'DIRECT OUT\n8ch', on: popup.tab === 'do8', onPress: () => setTab('do8') },
  ]
  const cols = insert8()
  const id = popup.tab === '1ch' ? insert1() : cols.find((x) => x) ?? 'CH1'
  return (
    <Window title={popup.tab === 'ins8' ? 'INSERT' : popup.tab === 'do8' ? 'DIRECT OUT' : 'INSERT / DIRECT OUT'} titleExtra={<Resources id={id} />} tabs={tabs}>
      {popup.tab === '1ch' && <OneChannel id={id} />}
      {popup.tab === 'ins8' && (
        <div className="ins-8">
          {cols.map((x, i) => (
            <InsColumn key={x || `b${i}`} id={x} />
          ))}
        </div>
      )}
      {popup.tab === 'do8' && (
        <div className="ins-8">
          {cols.map((x, i) => (
            <DoColumn key={x || `b${i}`} id={x} col={i} />
          ))}
        </div>
      )}
      {ps && (ps.target.kind === 'insOut' || ps.target.kind === 'insIn' || ps.target.kind === 'doOut') && <InsertPortSelect />}
    </Window>
  )
}

/** What feeds an output port, for the info bar under a port button. */
function feedLabel(c: ConsoleState, port: string): string {
  const src = c.patch.output[port]
  if (!src) return ''
  return c.channels[src]?.name ?? sourceButtonText(src).join(' ')
}

/** PORT SELECT for INSERT OUT, INSERT IN and DIRECT OUT PATCH (RM p23, p25). */
function InsertPortSelect() {
  const ps = useStore((s) => s.surface.portSelect)!
  const c = useStore((s) => s.console)
  const { editSurface, editConsole } = useStore.getState()
  const t = ps.target
  if (t.kind !== 'insOut' && t.kind !== 'insIn' && t.kind !== 'doOut') return null
  const id = t.ch
  const cats = t.kind === 'insOut' ? insertOutCategories(id) : t.kind === 'insIn' ? insertInCategories(id) : DIRECT_OUT_CATEGORIES
  const source = t.kind === 'insOut' ? insertOutSource(id, t.n) : t.kind === 'doOut' ? directOutSource(id) : null
  const cur = source ? portOfSource(c.patch, source) : t.kind === 'insIn' ? c.channels[id].insertIn[t.n - 1] : null
  const auto = Math.max(0, cats.findIndex((k) => cur && k.ports.includes(cur)))
  const catIdx = ps.category < 0 ? auto : ps.category
  const list = t.kind === 'doOut' ? MONO_INPUT_IDS : INSERT_CHANNELS
  const step = (d: number) => {
    const next = list[(list.indexOf(id) + d + list.length) % list.length]
    editSurface((s) => {
      if (s.portSelect) s.portSelect = { target: { ...t, ch: next }, category: catIdx }
      s.selected = next
    })
  }
  const press = (port: string) =>
    editConsole((x) => {
      // GEQ/PEQ/Premium racks pair the other insert point (RM p23 NOTE)
      if (t.kind !== 'doOut' && pressInsertRackPort(x, id, t.n, port, t.kind === 'insOut' ? 'out' : 'in')) return
      if (source) pressSourcePort(x.patch, source, port)
      else if (t.kind === 'insIn') pressInsertIn(x.channels[id], t.n, port)
    })
  return (
    <PortSelectFrame
      current={portName(cur)}
      currentOn={!!cur}
      name={`${channelLabel(id)}\n${c.channels[id].name}`}
      onStep={step}
      categories={cats.map((k) => k.label)}
      category={catIdx}
      onCategory={(i) => editSurface((s) => void (s.portSelect = { ...s.portSelect!, category: i }))}
      onClose={() => editSurface((s) => void (s.portSelect = null))}
    >
      {cats[catIdx].ports.map((port) => {
        const [a, b] = portButtonText(port)
        return <PortButton key={port} top={a} bottom={b} on={cur === port} info={source ? feedLabel(c, port) : undefined} onPress={() => press(port)} />
      })}
    </PortSelectFrame>
  )
}
