// X32 top panel (top photo, UM p5-17), drawn flat at 2.5 px/mm. Sections: channel strip (CONFIG/PREAMP,
// GATE, DYNAMICS, EQUALIZER, BUS SENDS, MAIN BUS), the main display with its six encoders, MONITOR,
// TALKBACK, the input bank (16 faders, 4 layers), the group bank (8 faders, 4 layers), MAIN, SCENES,
// ASSIGN and MUTE GROUPS. What works is what the mixer hears (spec 2026-12-11); SCENES, ASSIGN,
// TALKBACK, USB RECORDER and the display's other pages are drawn only.

import { useState, useSyncExternalStore } from 'react'
import type { Draft } from 'immer'
import { useStore } from 'zustand'
import { editX32, x32Live } from '../live'
import { x32Meters, type X32Meters } from '../audio/engine'
import { channelOf, draftChannel, groupBank, inputBank, meterNode, stripNumber } from '../model/banks'
import { formatDb } from '../model/fader'
import { BUSES, defaultName, EQ_TYPES, GAIN_MAX, GAIN_MIN, isSelectable, OFF_DB, stripIndex, type Bus, type Dyn, type Eq, type Master, type Strip, type X32State } from '../model/state'
import { Button, Fader, Knob, Meter, Print, Scribble, Section } from './controls'
import { Display } from './Display'
import { selection, type Sel } from './selection'

/** Edits the selected channel's EQ / dynamics whatever it is. */
function editSel(fn: (c: Draft<{ eq: Eq; dyn: Dyn }>) => void) {
  editX32((d) => {
    const c = draftChannel(d, d.ui.selected) as unknown as Draft<{ eq: Eq; dyn: Dyn }> | null
    if (c && 'eq' in c) fn(c)
  })
}

/** A meter level, re-rendered only when it moves by a dB. */
function useLevel(pick: (m: X32Meters) => number | undefined): number {
  const v = useSyncExternalStore(x32Meters.subscribe, () => {
    const x = pick(x32Meters.getState())
    return x === undefined || x === -Infinity ? -999 : Math.round(x)
  })
  return v === -999 ? -Infinity : v
}

const STRIP_MARKS = [0, -6, -12, -18, -30, -60]
const STRIP_LABELS = ['CLIP', '-6', '-12', '-18', '-30', '-60']
const PRE_MARKS = [0, -3, -6, -9, -12, -18, -30, -40]

const IN_X = 165
const PITCH = 66
const GROUP_X = 1320
const MAIN_CX = 1900

const LAYERS = ['CH 1-16', 'CH 17-32', 'AUX IN / USB FX RETURNS', 'BUS MASTER']
const GROUP_LAYERS = ['GROUP DCA 1-8', 'BUS 1-8', 'BUS 9-16', 'MTX 1-6 · MAIN C']
const CATEGORIES = ['HOME', 'METERS', 'ROUTING', 'SETUP', 'LIBRARY', 'EFFECTS', 'MUTE GRP', 'UTILITY']

/** Which band the four band buttons pick on a 4-band (input) or 6-band (output) EQ. */
const BANDS4 = { HIGH: 3, 'HIGH MID': 2, 'LOW MID': 1, LOW: 0 } as const
const BANDS6 = { HIGH: 5, 'HIGH MID': 3, 'LOW MID': 2, LOW: 0 } as const

function StripMeter({ cx, id }: { cx: number; id: string }) {
  const node = meterNode(id)
  const level = useLevel((m) => (node >= 0 ? m.nodes[node] : undefined))
  const k = stripIndex(id)
  const gate = useLevel((m) => (k >= 0 ? m.gate[k] : undefined))
  const comp = useLevel((m) => (node >= 0 ? m.comp[node] : undefined))
  return (
    <>
      <Meter x={cx + 4} y={505} w={9} h={96} level={level} marks={STRIP_MARKS} />
      {STRIP_LABELS.map((l, i) => <div key={l} className="x32-print x32-tiny" style={{ left: cx - 30, top: 503 + i * 16, width: 30, textAlign: 'right' }}>{l}</div>)}
      <div className={`x32-dot x32-dot-amber${comp < -1 ? ' is-on' : ''}`} style={{ left: cx + 20, top: 508 }} title="COMP" />
      <div className={`x32-dot x32-dot-green${Number.isFinite(gate) && gate < -1 ? ' is-on' : ''}`} style={{ left: cx + 20, top: 590 }} title="GATE" />
    </>
  )
}

/** One fader strip of either bank. */
function FaderStrip({ s, cx, id, held, onSelect }: { s: X32State; cx: number; id: string | null; held: (id: string) => boolean; onSelect: (id: string) => void }) {
  if (!id) return <Scribble x={cx - 29} y={652} w={58} number="" name="" color="OFF" />
  const c = channelOf(s, id)!
  const dca = id.startsWith('dca')
  const sof = s.ui.sendsOnFader
  const k = stripIndex(id)
  const sends = sof >= 0 && k >= 0
  const db = sends ? s.strips[k].sends[sof].level : c.fader
  const lit = s.ui.selected === id || held(id)
  return (
    <>
      <Button x={cx - 22} y={470} w={44} h={26} color={dca ? 'white' : 'green'} lit={lit} aria={`SELECT ${stripNumber(id)}`} onClick={() => onSelect(id)} />
      {!dca && <StripMeter cx={cx} id={id} />}
      <Button x={cx - 22} y={618} w={44} h={24} color="amber" lit={!!c.solo} aria={`SOLO ${stripNumber(id)}`} caption=""
        onClick={() => !dca && editX32((d) => void (draftChannel(d, id)!.solo = !c.solo))} />
      <Scribble x={cx - 29} y={652} w={58} number={stripNumber(id)} name={c.name || defaultName(id)} color={c.color} selected={s.ui.selected === id} />
      <Button x={cx - 22} y={702} w={44} h={26} color="red" lit={c.mute} aria={`MUTE ${stripNumber(id)}`} onClick={() => editX32((d) => void (draftChannel(d, id)!.mute = !c.mute))} />
      <Fader x={cx} y={745} h={520} db={db} aria={`${sends ? `SEND ${sof + 1} ` : ''}${stripNumber(id)}`}
        onChange={(v) => editX32((d) => {
          if (sends) d.strips[k].sends[sof].level = v
          else draftChannel(d, id)!.fader = v
        })} />
    </>
  )
}

export function Front({ label }: { label: string }) {
  const s = useStore(x32Live, (l) => l.state)
  /** DCA whose SELECT is held (assigning channels to it), mute group being edited (MUTE GRP on). */
  const [dcaHeld, setDcaHeld] = useState<number | null>(null)
  const [muteEdit, setMuteEdit] = useState(false)
  const [groupPicked, setGroupPicked] = useState<number | null>(null)
  if (!s) return null
  const sel = selection(s)
  const strip = sel.kind === 'strip' ? sel.c : null
  const ui = s.ui
  const bands6 = sel.kind !== 'strip'
  const bandMap = bands6 ? BANDS6 : BANDS4
  const eq = sel.c.eq
  const band = eq.bands[Math.min(ui.eqBand, eq.bands.length - 1)]
  const bandK = Math.min(ui.eqBand, eq.bands.length - 1)
  const inputIds = inputBank(ui.inputLayer)
  const groupIds = groupBank(ui.groupLayer)
  const setUi = (fn: (u: Draft<X32State['ui']>) => void) => editX32((d) => fn(d.ui))
  const held = (id: string) => (dcaHeld !== null && stripIndex(id) >= 0 && s.strips[stripIndex(id)].dca[dcaHeld]) ||
    (muteEdit && groupPicked !== null && ((stripIndex(id) >= 0 && s.strips[stripIndex(id)].muteGroups[groupPicked]) || (/^bus\d+$/.test(id) && s.buses[Number(id.slice(3)) - 1].muteGroups[groupPicked])))

  const onSelect = (id: string) => {
    if (id.startsWith('dca')) return
    const k = stripIndex(id)
    if (dcaHeld !== null && k >= 0) return editX32((d) => void (d.strips[k].dca[dcaHeld] = !d.strips[k].dca[dcaHeld]))
    if (muteEdit && groupPicked !== null) {
      const b = /^bus(\d+)$/.exec(id)
      if (k >= 0) return editX32((d) => void (d.strips[k].muteGroups[groupPicked] = !d.strips[k].muteGroups[groupPicked]))
      if (b) return editX32((d) => void (d.buses[Number(b[1]) - 1].muteGroups[groupPicked] = !d.buses[Number(b[1]) - 1].muteGroups[groupPicked]))
    }
    if (isSelectable(id)) setUi((u) => void (u.selected = id))
  }

  // BUS SENDS: an input's sends to the bank's buses; a bus's or main LR's sends to the matrices
  const sendKnob = (i: number) => {
    const n = ui.sendBank * 4 + i
    if (strip && n < BUSES) return { v: strip.sends[n].level, set: (v: number) => editX32((d) => void (d.strips[sel.kind === 'strip' ? sel.k : 0].sends[n].level = v)) }
    if ((sel.kind === 'bus' || sel.kind === 'main') && n < 6) {
      const c = sel.c as Bus | Master
      return { v: c.matrix[n].level, set: (v: number) => editX32((d) => void ((draftChannel(d, ui.selected) as unknown as Draft<Bus>).matrix[n].level = v)) }
    }
    return null
  }
  const panTarget = sel.kind === 'strip' || sel.kind === 'bus' || sel.kind === 'main'

  return (
    <div className="x32-root" aria-label={`${label} · X32`}>
      <div className="x32-body" />
      <div className="x32-logo" style={{ left: 600, top: 22 }}>X32</div>
      <Print x={730} y={50} w={200} align="left" size={12}>DIGITAL MIXER</Print>

      {/* ---- CONFIG / PREAMP ---- */}
      <Section x={180} y={96} w={330} h={158} title="CONFIG / PREAMP" />
      <Knob x={245} y={165} value={strip?.gain ?? 0} min={GAIN_MIN} max={GAIN_MAX} step={0.25} caption="GAIN" aria="GAIN"
        onChange={strip ? (v) => editX32((d) => void (d.strips[(sel as { k: number }).k].gain = v)) : undefined} />
      <PreMeter s={s} />
      <Knob x={440} y={165} value={strip?.lowCut.freq ?? 20} min={20} max={400} step={1} caption="FREQUENCY" aria="LOW CUT FREQUENCY"
        onChange={strip ? (v) => editX32((d) => void (d.strips[(sel as { k: number }).k].lowCut.freq = v)) : undefined} />
      <Button x={196} y={214} w={40} h={24} color="amber" lit={!!strip?.phantom} caption="48V" disabled={!strip}
        onClick={() => strip && editX32((d) => void (d.strips[(sel as { k: number }).k].phantom = !strip.phantom))} />
      <Button x={252} y={214} w={40} h={24} color="amber" lit={!!strip?.invert} caption="Ø" aria="PHASE" disabled={!strip}
        onClick={() => strip && editX32((d) => void (d.strips[(sel as { k: number }).k].invert = !strip.invert))} />
      <Button x={420} y={214} w={40} h={24} color="amber" lit={!!strip?.lowCut.on} caption="LOW CUT" disabled={!strip}
        onClick={() => strip && editX32((d) => void (d.strips[(sel as { k: number }).k].lowCut.on = !strip.lowCut.on))} />

      {/* ---- GATE, DYNAMICS ---- */}
      <Section x={180} y={262} w={140} h={170} title="GATE" />
      <Knob x={245} y={325} value={strip?.gate.threshold ?? -80} min={-80} max={0} step={0.5} caption="THRESHOLD" aria="GATE THRESHOLD"
        onChange={strip ? (v) => editX32((d) => void (d.strips[(sel as { k: number }).k].gate.threshold = v)) : undefined} />
      <Button x={225} y={392} w={40} h={24} color="amber" lit={!!strip?.gate.on} caption="GATE / DUCKER" disabled={!strip}
        onClick={() => strip && editX32((d) => void (d.strips[(sel as { k: number }).k].gate.on = !strip.gate.on))} />
      <Section x={330} y={262} w={180} h={170} title="DYNAMICS" />
      <GrMeter s={s} />
      <Knob x={440} y={325} value={sel.c.dyn.threshold} min={-60} max={0} step={0.5} caption="THRESHOLD" aria="COMP THRESHOLD"
        onChange={(v) => editSel((c) => void (c.dyn.threshold = v))} />
      <Button x={420} y={392} w={40} h={24} color="amber" lit={sel.c.dyn.on} caption="COMP / EXP" onClick={() => editSel((c) => void (c.dyn.on = !c.dyn.on))} />

      {/* ---- EQUALIZER ---- */}
      <Section x={520} y={96} w={440} h={336} title="EQUALIZER" />
      {(['HCut', 'HShv', 'VEQ', 'PEQ', 'LShv', 'LCut'] as const).map((t, i) => (
        <div key={t} className="x32-eqtype" style={{ left: 548, top: 140 + i * 24 }}>
          <span className={`x32-dot x32-dot-amber${band.type === t ? ' is-on' : ''}`} />
          <span className="x32-print x32-tiny" style={{ position: 'static' }}>{t.toUpperCase()}</span>
        </div>
      ))}
      <Button x={640} y={200} w={40} h={24} color="white" caption="MODE" onClick={() => editSel((c) => {
        const b = c.eq.bands[bandK]
        b.type = EQ_TYPES[(EQ_TYPES.indexOf(b.type) + 1) % EQ_TYPES.length]
      })} />
      <Knob x={760} y={155} value={band.q} min={0.3} max={10} step={0.1} caption="Q" aria="EQ Q" onChange={(v) => editSel((c) => void (c.eq.bands[bandK].q = v))} />
      <Knob x={850} y={250} value={Math.log10(band.freq)} min={Math.log10(20)} max={Math.log10(20000)} step={0.005} caption="FREQ" aria="EQ FREQ"
        onChange={(v) => editSel((c) => void (c.eq.bands[bandK].freq = Math.round(Math.pow(10, v))))} />
      <Knob x={760} y={330} value={band.gain} min={-15} max={15} step={0.25} bipolar caption="GAIN" aria="EQ GAIN" onChange={(v) => editSel((c) => void (c.eq.bands[bandK].gain = v))} />
      <Button x={740} y={398} w={40} h={24} color="amber" lit={eq.on} caption="EQUALIZER" onClick={() => editSel((c) => void (c.eq.on = !c.eq.on))} />
      {(Object.keys(BANDS4) as (keyof typeof BANDS4)[]).map((name, i) => {
        const k = bandMap[name]
        // the 6-band EQ: LOW and HIGH pressed again pick LOW 2 / HIGH 2 (UM: "HIGH 2", "LOW 2")
        const second = bands6 && (name === 'LOW' || name === 'HIGH') ? (name === 'LOW' ? 1 : 4) : -1
        const on = bandK === k || bandK === second
        return (
          <Button key={name} x={905} y={150 + i * 60} w={40} h={24} color="amber" lit={on} caption={name}
            onClick={() => setUi((u) => void (u.eqBand = on && second >= 0 ? (bandK === k ? second : k) : k))} />
        )
      })}
      <Print x={830} y={118} w={100} size={11}>{`${band.type} ${band.freq >= 1000 ? `${(band.freq / 1000).toFixed(2)} k` : `${band.freq} Hz`}`}</Print>

      {/* ---- BUS SENDS ---- */}
      <Section x={970} y={96} w={170} h={336} title="BUS SENDS" />
      {[0, 1, 2, 3].map((i) => {
        const k = sendKnob(i)
        return (
          <div key={i}>
            <Knob x={1020} y={150 + i * 75} size={50} value={k?.v ?? OFF_DB} min={OFF_DB} max={10} step={0.5} aria={`BUS SEND ${ui.sendBank * 4 + i + 1}`} onChange={k?.set} />
            <Print x={1050} y={142 + i * 75} w={20} size={11}>{i + 1}</Print>
            <Button x={1090} y={138 + i * 75} w={38} h={24} color="amber" lit={ui.sendBank === i} caption={['1-4', '5-8', '9-12', '13-16'][i]} onClick={() => setUi((u) => void (u.sendBank = i))} />
          </div>
        )
      })}

      {/* ---- MAIN BUS ---- */}
      <Section x={1150} y={96} w={150} h={336} title="MAIN BUS" />
      <Knob x={1225} y={160} value={sel.kind === 'strip' || sel.kind === 'bus' ? sel.c.monoLevel : OFF_DB} min={OFF_DB} max={10} step={0.5} caption="LEVEL" aria="MONO LEVEL"
        onChange={sel.kind === 'strip' || sel.kind === 'bus' ? (v) => editX32((d) => void ((draftChannel(d, ui.selected) as unknown as Draft<Strip>).monoLevel = v)) : undefined} />
      <Button x={1205} y={222} w={40} h={24} color="amber" lit={(sel.kind === 'strip' || sel.kind === 'bus') && sel.c.mono} caption="MONO BUS" disabled={!(sel.kind === 'strip' || sel.kind === 'bus')}
        onClick={() => editX32((d) => { const c = draftChannel(d, ui.selected) as unknown as Draft<Strip>; c.mono = !c.mono })} />
      <Knob x={1225} y={315} value={panTarget ? (sel.c as Strip).pan : 0} min={-100} max={100} step={2} bipolar caption="PAN / BAL" aria="PAN"
        onChange={panTarget ? (v) => editX32((d) => void ((draftChannel(d, ui.selected) as unknown as Draft<Strip>).pan = v)) : undefined} />
      <Button x={1205} y={385} w={40} h={24} color="amber" lit={(sel.kind === 'strip' || sel.kind === 'bus') && sel.c.lr} caption="STEREO BUS" disabled={!(sel.kind === 'strip' || sel.kind === 'bus')}
        onClick={() => editX32((d) => { const c = draftChannel(d, ui.selected) as unknown as Draft<Strip>; c.lr = !c.lr })} />

      {/* ---- USB RECORDER (drawn) ---- */}
      <Section x={1170} y={30} w={130} h={58} title="USB RECORDER" />
      <div className="x32-usb" style={{ left: 1190, top: 55 }} />

      {/* ---- display ---- */}
      <div className="x32-bezel" style={{ left: 1318, top: 30, width: 520, height: 410 }} />
      <Display s={s} x={1340} y={48} w={440} h={264} />
      <MainMeters />
      <DisplayEncoders s={s} sel={sel} />
      {CATEGORIES.map((c, i) => (
        <Button key={c} x={1855} y={40 + i * 34} w={80} h={26} color={c === 'MUTE GRP' ? 'red' : c === 'UTILITY' ? 'green' : 'white'}
          lit={(c === 'HOME' && ui.screen === 'home') || (c === 'METERS' && ui.screen === 'meters') || (c === 'MUTE GRP' && muteEdit)} label={c}
          onClick={c === 'HOME' || c === 'METERS' ? () => setUi((u) => void (u.screen = c === 'HOME' ? 'home' : 'meters')) : c === 'MUTE GRP' ? () => { setMuteEdit(!muteEdit); setGroupPicked(null) } : undefined} />
      ))}
      <Print x={1855} y={320} w={80} size={11}>PAGE SELECT</Print>
      <Button x={1858} y={338} w={34} h={24} color="white" label="◀" aria="PAGE LEFT" />
      <Button x={1898} y={338} w={34} h={24} color="white" label="▶" aria="PAGE RIGHT" />
      <Print x={1855} y={372} w={80} size={11}>LAYER</Print>
      <Button x={1858} y={390} w={34} h={24} color="white" label="▲" aria="LAYER UP" />
      <Button x={1898} y={390} w={34} h={24} color="white" label="▼" aria="LAYER DOWN" />

      {/* ---- MONITOR ---- */}
      <Section x={1950} y={30} w={130} h={402} title="MONITOR" />
      <Knob x={2015} y={115} value={s.monitor.level} min={OFF_DB} max={10} step={0.5} caption="MONITOR LEVEL" aria="MONITOR LEVEL" onChange={(v) => editX32((d) => void (d.monitor.level = v))} />
      <Knob x={2015} y={230} value={s.monitor.phones} min={OFF_DB} max={10} step={0.5} caption="PHONES LEVEL" aria="PHONES LEVEL" onChange={(v) => editX32((d) => void (d.monitor.phones = v))} />
      <Button x={1995} y={318} w={40} h={24} color="amber" lit={s.monitor.mono} caption="MONO" onClick={() => editX32((d) => void (d.monitor.mono = !d.monitor.mono))} />
      <Button x={1995} y={378} w={40} h={24} color="white" lit={s.monitor.dim} caption="DIM" onClick={() => editX32((d) => void (d.monitor.dim = !d.monitor.dim))} />

      {/* ---- TALKBACK (drawn) ---- */}
      <Section x={2090} y={30} w={128} h={402} title="TALKBACK" />
      <Print x={2090} y={48} w={128} size={10}>LAMP 12V 5W</Print>
      <div className="x32-xlr-top" style={{ left: 2132, top: 66 }} />
      <Print x={2090} y={128} w={128} size={10}>EXT MIC</Print>
      <div className="x32-xlr-top" style={{ left: 2132, top: 146 }} />
      <Knob x={2154} y={240} value={0} min={0} max={1} step={0.1} caption="TALK LEVEL" aria="TALK LEVEL" />
      <Button x={2134} y={318} w={40} h={24} color="white" caption="TALK A" />
      <Button x={2134} y={378} w={40} h={24} color="white" caption="TALK B" />

      {/* ---- input bank ---- */}
      <div className="x32-bank" style={{ left: 160, top: 455, width: 1060, height: 830 }} />
      <Button x={68} y={470} w={56} h={32} color="white" caption="DAW REMOTE" />
      {LAYERS.map((l, i) => (
        <Button key={l} x={70} y={575 + i * 92} w={52} h={30} color="green" lit={ui.inputLayer === i} caption={l} onClick={() => setUi((u) => void (u.inputLayer = i as 0 | 1 | 2 | 3))} />
      ))}
      {inputIds.map((id, i) => <FaderStrip key={i} s={s} cx={IN_X + 33 + i * PITCH} id={id} held={held} onSelect={onSelect} />)}

      {/* ---- centre: SENDS ON FADER, group layers ---- */}
      <Button x={1246} y={470} w={50} h={30} color="green" lit={ui.sendsOnFader >= 0} caption="SENDS ON FADER"
        onClick={() => setUi((u) => void (u.sendsOnFader = u.sendsOnFader >= 0 ? -1 : /^bus(\d+)$/.test(u.selected) ? Number(u.selected.slice(3)) - 1 : -1))} />
      {GROUP_LAYERS.map((l, i) => (
        <Button key={l} x={1248} y={575 + i * 92} w={46} h={30} color="green" lit={ui.groupLayer === i} caption={l} onClick={() => setUi((u) => void (u.groupLayer = i as 0 | 1 | 2 | 3))} />
      ))}

      {/* ---- group bank ---- */}
      <div className="x32-bank" style={{ left: GROUP_X, top: 455, width: 8 * PITCH, height: 830 }} />
      {groupIds.map((id, i) => {
        const cx = GROUP_X + 33 + i * PITCH
        if (id?.startsWith('dca')) {
          const n = Number(id.slice(3)) - 1
          return (
            <div key={i} onPointerDown={() => setDcaHeld(n)} onPointerUp={() => setDcaHeld(null)} onPointerLeave={() => setDcaHeld((h) => (h === n ? null : h))}>
              <FaderStrip s={s} cx={cx} id={id} held={() => dcaHeld === n} onSelect={onSelect} />
            </div>
          )
        }
        return <FaderStrip key={i} s={s} cx={cx} id={id} held={held} onSelect={onSelect} />
      })}

      {/* ---- MAIN ---- */}
      <div className="x32-bank" style={{ left: MAIN_CX - 40, top: 455, width: 80, height: 830 }} />
      <Button x={MAIN_CX - 22} y={470} w={44} h={26} color="green" lit={ui.selected === 'main'} aria="SELECT MAIN" onClick={() => setUi((u) => void (u.selected = 'main'))} />
      <MainStripMeter cx={MAIN_CX} />
      <Button x={MAIN_CX - 24} y={575} w={48} h={24} color="amber" caption="CLEAR SOLO" lit={false}
        onClick={() => editX32((d) => {
          for (const c of [...d.strips, ...d.buses, ...d.matrices, d.main, d.mainC]) c.solo = false
        })} />
      <Button x={MAIN_CX - 22} y={618} w={44} h={24} color="amber" lit={s.main.solo} aria="SOLO MAIN" onClick={() => editX32((d) => void (d.main.solo = !d.main.solo))} />
      <Scribble x={MAIN_CX - 29} y={652} w={58} number="ST" name={s.main.name || 'Main'} color={s.main.color} selected={ui.selected === 'main'} />
      <Button x={MAIN_CX - 22} y={702} w={44} h={26} color="red" lit={s.main.mute} aria="MUTE MAIN" onClick={() => editX32((d) => void (d.main.mute = !d.main.mute))} />
      <Fader x={MAIN_CX} y={745} h={520} db={s.main.fader} aria="MAIN" onChange={(v) => editX32((d) => void (d.main.fader = v))} />
      <Print x={MAIN_CX - 30} y={1268} w={60} size={12}>MAIN</Print>

      {/* ---- SCENES (drawn) ---- */}
      <Section x={1950} y={455} w={270} h={110} title="SCENES" />
      {['PREV', 'NEXT', 'UNDO'].map((t, i) => <Button key={t} x={1968 + i * 60} y={495} w={40} h={22} color="white" caption={t} />)}
      <Button x={2150} y={488} w={56} h={34} color="white" caption="GO" />

      {/* ---- ASSIGN (drawn) ---- */}
      <Section x={1950} y={575} w={270} h={300} title="ASSIGN" />
      {[0, 1, 2, 3].map((i) => <Knob key={i} x={1985 + i * 66} y={625} size={44} value={0} min={0} max={1} step={0.1} aria={`ASSIGN ${i + 1}`} />)}
      {[0, 1, 2, 3].map((i) => <div key={i} className="x32-assign-lcd" style={{ left: 1958 + i * 66, top: 668 }} />)}
      {[5, 6, 7, 8, 9, 10, 11, 12].map((n, i) => <Button key={n} x={1966 + (i % 4) * 66} y={730 + Math.floor(i / 4) * 50} w={36} h={22} color="amber" caption={String(n)} />)}
      {['A', 'B', 'C'].map((t, i) => <Button key={t} x={1990 + i * 70} y={835} w={30} h={16} color="red" lit={i === 0} caption={t} />)}

      {/* ---- MUTE GROUPS ---- */}
      <Section x={1950} y={885} w={270} h={170} title="MUTE GROUPS" />
      {s.muteGroups.map((on, i) => (
        <Button key={i} x={1990 + (i % 2) * 110} y={918 + Math.floor(i / 2) * 44} w={50} h={26} color="red" lit={muteEdit ? groupPicked === i : on} caption={String(i + 1)} aria={`MUTE GROUP ${i + 1}`}
          onClick={() => (muteEdit ? setGroupPicked(groupPicked === i ? null : i) : editX32((d) => void (d.muteGroups[i] = !d.muteGroups[i])))} />
      ))}
      <div className="x32-palm" style={{ left: 1960, top: 1070, width: 250, height: 210 }} />
    </div>
  )
}

function PreMeter({ s }: { s: X32State }) {
  const k = stripIndex(s.ui.selected)
  const level = useLevel((m) => (k >= 0 ? m.stripIn[k] : undefined))
  return (
    <>
      <Meter x={330} y={124} w={10} h={88} level={level} marks={PRE_MARKS} />
      {['CLIP', '-3', '-6', '-9', '-12', '-18', '-30', 'SIG'].map((l, i) => <div key={l} className="x32-print x32-tiny" style={{ left: 344, top: 122 + i * 11, width: 30, textAlign: 'left' }}>{l}</div>)}
      <Print x={300} y={214} w={80} size={10}>LEVEL / dB</Print>
    </>
  )
}

function GrMeter({ s }: { s: X32State }) {
  const node = meterNode(s.ui.selected)
  const gr = useLevel((m) => (node >= 0 ? m.comp[node] : undefined))
  const gate = useLevel((m) => (node >= 0 && node < 48 ? m.gate[node] : undefined))
  // GR lights downwards from the top: 2, 4, 6, 10, 18, 30 dB
  return (
    <>
      <Meter x={345} y={290} w={10} h={96} level={Number.isFinite(gr) ? -gr : 0} marks={[2, 4, 6, 10, 18, 30]} />
      {['2', '4', '6', '10', '18', '30'].map((l, i) => <div key={l} className="x32-print x32-tiny" style={{ left: 359, top: 288 + i * 16, width: 20, textAlign: 'left' }}>{l}</div>)}
      <div className={`x32-dot x32-dot-green${Number.isFinite(gate) && gate < -1 ? ' is-on' : ''}`} style={{ left: 347, top: 392 }} />
      <Print x={325} y={404} w={60} size={10}>GATE</Print>
      <Print x={330} y={420} w={70} size={10}>GR / dB</Print>
    </>
  )
}

function MainMeters() {
  const l = useLevel((m) => m.main[0])
  const r = useLevel((m) => m.main[1])
  const marks = [0, -1, -2, -3, -4, -6, -8, -10, -12, -15, -18, -21, -24, -27, -30, -33, -36, -39, -42, -45, -48, -51, -54, -57]
  return (
    <>
      <Meter x={1795} y={52} w={9} h={256} level={l} marks={marks} />
      <Meter x={1810} y={52} w={9} h={256} level={r} marks={marks} />
      <Print x={1788} y={312} w={36} size={10}>L R</Print>
    </>
  )
}

function MainStripMeter({ cx }: { cx: number }) {
  const l = useLevel((m) => m.main[0])
  return <Meter x={cx + 4} y={505} w={9} h={60} level={l} marks={[0, -6, -18, -30]} />
}

/** The six push encoders under the display: on HOME, the selected channel's main controls. */
function DisplayEncoders({ s, sel }: { s: X32State; sel: Sel }) {
  const home = s.ui.screen === 'home'
  const strip = sel.kind === 'strip' ? sel.c : null
  const k = sel.kind === 'strip' ? sel.k : -1
  const enc = [
    { label: 'Gain', v: strip?.gain ?? 0, min: GAIN_MIN, max: GAIN_MAX, step: 0.25, set: strip ? (v: number) => editX32((d) => void (d.strips[k].gain = v)) : undefined },
    { label: 'Lo Cut', v: strip?.lowCut.freq ?? 20, min: 20, max: 400, step: 1, set: strip ? (v: number) => editX32((d) => void (d.strips[k].lowCut.freq = v)) : undefined },
    { label: 'Gate', v: strip?.gate.threshold ?? -80, min: -80, max: 0, step: 0.5, set: strip ? (v: number) => editX32((d) => void (d.strips[k].gate.threshold = v)) : undefined },
    { label: 'Thresh', v: sel.c.dyn.threshold, min: -60, max: 0, step: 0.5, set: (v: number) => editSel((c) => void (c.dyn.threshold = v)) },
    { label: 'Pan', v: sel.kind === 'mainc' || sel.kind === 'mtx' ? 0 : (sel.c as Strip).pan, min: -100, max: 100, step: 2, set: sel.kind === 'mainc' || sel.kind === 'mtx' ? undefined : (v: number) => editX32((d) => void ((draftChannel(d, d.ui.selected) as unknown as Draft<Strip>).pan = v)) },
    { label: 'Fader', v: sel.c.fader, min: OFF_DB, max: 10, step: 0.5, set: (v: number) => editX32((d) => void (draftChannel(d, d.ui.selected)!.fader = v)) },
  ]
  return (
    <>
      {enc.map((e, i) => (
        <Knob key={e.label} x={1375 + i * 82} y={378} size={46} value={e.v} min={e.min} max={e.max} step={e.step} bipolar={e.label === 'Pan'} aria={`ENCODER ${i + 1}`}
          onChange={home ? e.set : undefined} />
      ))}
      <Print x={1330} y={415} w={60} size={10}>{formatDb(sel.c.fader)}</Print>
    </>
  )
}
