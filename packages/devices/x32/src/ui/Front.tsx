// X32 top panel (top photo, UM p5-17) in the photo's own coordinates (2000 px wide): what moves or lights
// stands here, the panel under it is panel/Body.tsx. Sections: channel strip (CONFIG/PREAMP,
// GATE, DYNAMICS, EQUALIZER, BUS SENDS, MAIN BUS), the main display with its six encoders, MONITOR,
// TALKBACK, the input bank (16 faders, 4 layers), the group bank (8 faders, 4 layers), MAIN, SCENES,
// ASSIGN and MUTE GROUPS. The display's pages and its six encoders are screen/specs.ts; only the
// USB RECORDER is drawn only (no USB stick on the site).

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Draft } from 'immer'
import { useStore } from 'zustand'
import { editX32, replaceX32, x32Live } from '../live'
import { x32Meters, type X32Meters } from '../audio/engine'
import { busPreFed, channelOf, draftChannel, groupBank, inputBank, meterNode, sendsOnFader, stripNumber } from '../model/banks'
import { BUSES, CONFIG_PREFS, defaultName, factorySource, EQ_TYPES, GAIN_MAX, GAIN_MIN, isSelectable, OFF_DB, stripIndex, type Bus, type Dyn, type Eq, type Master, type Page, type Strip, type X32State } from '../model/state'
import { Button, ControlDefs, Encoder, Fader, Knob, Led, Scribble } from './controls'
import { Body, EQ_LAMPS, eqLampX } from './panel/Body'
import { grpX, inX, LAYER_X, MAIN_X, METER_Y, MID_X, px, r2, ROW } from './panel/geo'
import { encoders, finishBoot, goShow, nameTarget, onUsbAddFile, openNaming, openPage, openUtility, pageStep, rowStep } from './screen/specs'
import { undoRecall } from '../model/scenes'
import { assignButtons, assignKnobs } from '../model/assign'
import { jumpOf } from '../model/targets'
import { usbAddFiles, usbInit, usbPlay, usbRecord, usbStop, usbStore } from '../audio/usb'
import { insertChar, backspace } from '../model/names'
import { headAmp } from '../model/patch'
import { stepShow } from '../model/cues'
import { DAW_ROWS, dawActive } from '../model/midi'
import { faderDb, faderPos } from '../model/fader'
import { moveDaw, pressDaw, toggleDaw } from '../audio/midi'
import { Display } from './Display'
import { selection } from './selection'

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
const PRE_MARKS = [0, -3, -6, -9, -12, -18, -30, -40]

const LAYERS = ['CH 1-16', 'CH 17-32', 'AUX IN / USB\nFX RETURNS', 'BUS MASTER']
const GROUP_LAYERS = ['GROUP\nDCA 1-8', 'BUS 1-8', 'BUS 9-16', 'MATRIX 1-6\nMAIN C']
const CATEGORIES: [string, Page][] = [['HOME', 'home'], ['METERS', 'meters'], ['ROUTING', 'routing'], ['SETUP', 'setup'], ['LIBRARY', 'library'], ['EFFECTS', 'effects'], ['MUTE GRP', 'mutegrp'], ['UTILITY', 'utility']]

/** A solo press: with exclusive solo (SETUP) the others go off. */
function toggleSolo(id: string) {
  editX32((d) => {
    const c = draftChannel(d, id) as Draft<{ solo?: boolean }> | null
    if (!c || c.solo === undefined) return
    const on = !c.solo
    if (on && d.setup.soloExclusive) for (const x of [...d.strips, ...d.buses, ...d.matrices, d.main, d.mainC, ...d.dcas]) x.solo = false
    c.solo = on
    // MONITOR › Select Follows Solo (UM 7.10.1)
    if (on && d.setup.selFollowsSolo && isSelectable(id)) d.ui.selected = id
  })
}

/** MONITOR › Solo Follows Select: the selected channel alone is soloed. */
function soloFollow(d: Draft<X32State>, id: string) {
  if (!d.setup.soloFollowsSel) return
  const c = draftChannel(d, id) as Draft<{ solo?: boolean }> | null
  if (!c || c.solo === undefined) return
  for (const x of [...d.strips, ...d.buses, ...d.matrices, d.main, d.mainC, ...d.dcas]) x.solo = false
  c.solo = true
}

/** A small VIEW key: opens the section's page on the display. */
function View({ x, y, page, tab = 0, aria }: { x: number; y: number; page: Page; tab?: number; aria: string }) {
  return <Button x={x} y={y - 0.6} w={16} h={11.4} color="white" aria={aria} onClick={() => editX32((d) => openPage(d, page, tab))} />
}

/** Which band the four band buttons pick on a 4-band (input) or 6-band (output) EQ. */
const BANDS4 = { HIGH: 3, 'HIGH MID': 2, 'LOW MID': 1, LOW: 0 } as const
const BANDS6 = { HIGH: 5, 'HIGH MID': 3, 'LOW MID': 2, LOW: 0 } as const

function StripMeter({ x, id, pre = false }: { x: number; id: string; pre?: boolean }) {
  const node = meterNode(id)
  const level = useLevel((m) => (node >= 0 ? m.nodes[node] : undefined))
  const k = stripIndex(id)
  const gate = useLevel((m) => (k >= 0 ? m.gate[k] : undefined))
  const comp = useLevel((m) => (node >= 0 ? m.comp[node] : undefined))
  const lit = (i: number) => {
    if (i === 0) return Number.isFinite(comp) && comp < -1
    // the bottom LED: GATE on an input, PRE on a group-bank bus (UM p16 (31))
    if (i === 7) return k >= 0 ? Number.isFinite(gate) && gate < -1 : pre
    return level >= STRIP_MARKS[i - 1]
  }
  return METER_Y.map((y, i) => <Led key={i} x={px(x - 4.1, y)} y={y} color={i === 0 ? 'amber' : i === 1 ? 'red' : i < 5 ? 'amber' : 'green'} on={lit(i)} />)
}

const AUTO_SELECT = CONFIG_PREFS.indexOf('Auto Select')
const FOLLOW_BANK = CONFIG_PREFS.indexOf('Select Follows Bank')

/** One fader strip of either bank. */
/** A group strip while the group section drives a DAW (UM p73). */
function DawStrip({ s, x, i }: { s: X32State; x: number; i: number }) {
  const daw = s.ui.daw
  const row = DAW_ROWS[s.setup.remote.protocol === 'Generic CC' ? 2 : daw.layer]
  const key = (kind: 'select' | 'solo' | 'mute') => ({ onHold: (down: boolean) => pressDaw(kind, i, down) })
  const lit = row.lamps ? daw[row.lamps][i] : false
  return (
    <>
      <Button x={px(x, ROW.select)} y={ROW.select} color="green" lit={daw.select[i]} aria={`DAW SELECT ${i + 1}`} {...key('select')} />
      <Button x={px(x, ROW.solo)} y={ROW.solo} color="amber" lit={daw.solo[i]} aria={`DAW SOLO ${i + 1}`} {...key('solo')} />
      <Scribble x={px(x, ROW.lcd)} y={ROW.lcd} number={`${i + 1}`} name={row.names[i] ?? ''} color="WH" icon="fader" />
      <Button x={px(x, ROW.mute)} y={ROW.mute} color="red" lit={lit} aria={`DAW MUTE ${i + 1}`} {...key('mute')} />
      <Fader x={x} db={faderDb(daw.fader[i])} aria={`DAW ${i + 1}`} onChange={(v) => moveDaw(i, faderPos(v))} />
    </>
  )
}

function FaderStrip({ s, x, id, held, onSelect, onHold, group = false }: { s: X32State; x: number; id: string | null; held: (id: string) => boolean; onSelect: (id: string) => void
  /** Its SELECT goes down and up (a DCA SELECT held assigns, a SELECT held + UTILITY names). */
  onHold?: (id: string, down: boolean) => void
  /** A strip of the group bank (right). */
  group?: boolean }) {
  if (!id) return <Scribble x={px(x, ROW.lcd)} y={ROW.lcd} number="" name="" color="OFF" />
  const c = channelOf(s, id)!
  const dca = id.startsWith('dca')
  const k = stripIndex(id)
  const b = /^bus(\d+)$/.exec(id) ? Number(id.slice(3)) - 1 : -1
  // SENDS ON FADER: an input's fader is its send to the selected bus, or a group bus fader the selected input's send to it
  const sof = sendsOnFader(s)
  const send = sof && 'bus' in sof && k >= 0 ? { k, bus: sof.bus } : sof && 'strip' in sof && group && b >= 0 ? { k: sof.strip, bus: b } : null
  // a linked bus pair is one send: the odd bus's
  const to = send ? (s.buses[send.bus & ~1].link ? send.bus & ~1 : send.bus) : -1
  const db = send ? s.strips[send.k].sends[to].level : c.fader
  const lit = s.ui.selected === id || held(id)
  const src = k >= 0 && s.strips[k].source !== factorySource(k) ? lcdSource(s.strips[k].source) : ''
  const aria = !send ? stripNumber(id) : 'bus' in sof! ? `SEND ${send.bus + 1} ${stripNumber(id)}` : `SEND FROM ${stripNumber(s.ui.selected)} ${stripNumber(id)}`
  return (
    <>
      <Button x={px(x, ROW.select)} y={ROW.select} color={dca ? 'white' : 'green'} lit={lit} aria={`SELECT ${stripNumber(id)}`} onClick={() => onSelect(id)} onPress={onHold && ((down) => onHold(id, down))} />
      <StripMeter x={x} id={id} pre={group && b >= 0 && busPreFed(s, b)} />
      <Button x={px(x, ROW.solo)} y={ROW.solo} color="amber" lit={!!c.solo} aria={`SOLO ${stripNumber(id)}`}
        onClick={() => toggleSolo(id)} />
      <Scribble x={px(x, ROW.lcd)} y={ROW.lcd} number={stripNumber(id)} name={c.name || defaultName(id)} color={c.color} selected={s.ui.selected === id} icon={dca ? 'fader' : 'list'} source={src} />
      <Button x={px(x, ROW.mute)} y={ROW.mute} color="red" lit={c.mute} aria={`MUTE ${stripNumber(id)}`} onClick={() => editX32((d) => void (draftChannel(d, id)!.mute = !c.mute))} />
      <Fader x={x} db={db} aria={aria}
        onChange={(v) => editX32((d) => {
          if (send) d.strips[send.k].sends[to].level = v
          else draftChannel(d, id)!.fader = v
          if (!send && d.setup.prefs[AUTO_SELECT] && isSelectable(id)) d.ui.selected = id
        })} />
    </>
  )
}

/** The input a scribble strip names when it is not the channel's own (QSG p13 "Aux5"). */
function lcdSource(v: string): string {
  const m = /^(IN|AUXIN|UIN)(\d+)$/.exec(v)
  if (m) return `${{ IN: 'In', AUXIN: 'Aux', UIN: 'User' }[m[1]]}${m[2]}`
  if (/^[ABC]\d+$/.test(v)) return `${{ A: 'A50A', B: 'A50B', C: 'Card' }[v[0] as 'A' | 'B' | 'C']}${v.slice(1)}`
  if (v === 'USBL' || v === 'USBR') return v === 'USBL' ? 'USB L' : 'USB R'
  if (/^bus\d+$/.test(v)) return `Bus${v.slice(3)}`
  return v === 'OFF' || v === 'off' ? 'OFF' : v
}

export function Front({ label }: { label: string }) {
  const s = useStore(x32Live, (l) => l.state)
  const home = useHomeHold()
  /** DCA whose SELECT is held (assigning channels to it), mute group being edited (MUTE GRP on). */
  const [dcaHeld, setDcaHeld] = useState<number | null>(null)
  const [groupPicked, setGroupPicked] = useState<number | null>(null)
  /** SELECT held (+ UTILITY: naming), SET A/B/C held (+ an assign key: Jump to Page here). */
  const [selHeld, setSelHeld] = useState<string | null>(null)
  const [setHeld, setSetHeld] = useState<number | null>(null)
  /** SENDS ON FADER: when it went down; held over a second it stays lit, else it blinks (UM p8). */
  const sofDown = useRef<number | null>(null)
  const sofLong = useRef(false)
  const [sofSteady, setSofSteady] = useState(false)
  if (!s) return null
  const muteEdit = s.ui.page === 'mutegrp'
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

  const daw = dawActive(s)
  const onSelHold = (id: string, down: boolean) => {
    if (id.startsWith('dca')) setDcaHeld(down ? Number(id.slice(3)) - 1 : null)
    else setSelHeld(down ? id : null)
  }
  const onSelect = (id: string) => {
    if (id.startsWith('dca')) return
    const k = stripIndex(id)
    if (dcaHeld !== null && k >= 0) return editX32((d) => void (d.strips[k].dca[dcaHeld] = !d.strips[k].dca[dcaHeld]))
    if (muteEdit && groupPicked !== null) {
      const b = /^bus(\d+)$/.exec(id)
      if (k >= 0) return editX32((d) => void (d.strips[k].muteGroups[groupPicked] = !d.strips[k].muteGroups[groupPicked]))
      if (b) return editX32((d) => void (d.buses[Number(b[1]) - 1].muteGroups[groupPicked] = !d.buses[Number(b[1]) - 1].muteGroups[groupPicked]))
    }
    if (isSelectable(id)) editX32((d) => {
      d.ui.selected = id
      soloFollow(d, id)
    })
  }

  /** A layer key; Select Follows Bank (SETUP › config) selects the same place of the new bank. */
  const setLayer = (bank: 'inputLayer' | 'groupLayer', i: 0 | 1 | 2 | 3) => setUi((u) => {
    const of = bank === 'inputLayer' ? inputBank : groupBank
    const id = of(i)[Math.max(0, of(u[bank]).indexOf(u.selected))]
    u[bank] = i
    if (s.setup.prefs[FOLLOW_BANK] && id && isSelectable(id)) u.selected = id
  })

  // BUS SENDS: an input's sends to the bank's buses; a bus's or main LR's sends to the matrices
  const sendKnob = (i: number): { v: number; pan?: boolean; set: (v: number) => void } | null => {
    const n = ui.sendBank * 4 + i
    if (strip && n < BUSES && s.buses[n & ~1].link) {
      // into a linked pair the odd knob is the level, the even one the pan (UM 5.2)
      const to = (d: Draft<X32State>) => d.strips[stk].sends[n & ~1]
      const x = strip.sends[n & ~1]
      return n & 1 ? { v: x.pan ?? strip.pan, pan: true, set: (v: number) => editX32((d) => void (to(d).pan = Math.round(v))) } : { v: x.level, set: (v: number) => editX32((d) => void (to(d).level = v)) }
    }
    if (strip && n < BUSES) return { v: strip.sends[n].level, set: (v: number) => editX32((d) => void (d.strips[sel.kind === 'strip' ? sel.k : 0].sends[n].level = v)) }
    if ((sel.kind === 'bus' || sel.kind === 'main') && n < 6) {
      const c = sel.c as Bus | Master
      return { v: c.matrix[n].level, set: (v: number) => editX32((d) => void ((draftChannel(d, ui.selected) as unknown as Draft<Bus>).matrix[n].level = v)) }
    }
    return null
  }
  const panTarget = sel.kind === 'strip' || sel.kind === 'bus' || sel.kind === 'main'

  const stk = sel.kind === 'strip' ? sel.k : 0
  // the gain knob and 48V are the head amp of the input the channel plays
  const haK = headAmp(s, stk)
  const ha = strip && s.strips[haK]
  const monoTarget = sel.kind === 'strip' || sel.kind === 'bus'
  return (
    <div className={`x32-root${ui.power === 'on' ? '' : ' is-off'}`} aria-label={`${label} · X32`}>
      <div style={{ display: 'contents' }} inert={ui.power !== 'on' || ui.locked}>
      <Body />
      <ControlDefs />

      {/* ---- CONFIG / PREAMP ---- */}
      <Knob x={248.7} y={137.5} value={ha?.gain ?? 0} min={GAIN_MIN} max={GAIN_MAX} step={0.25} aria="GAIN"
        onChange={strip ? (v) => editX32((d) => void (d.strips[haK].gain = v)) : undefined} />
      <PreMeter s={s} />
      <Knob x={382.3} y={137.5} value={strip?.lowCut.freq ?? 20} min={20} max={400} step={1} aria="LOW CUT FREQUENCY"
        onChange={strip ? (v) => editX32((d) => void (d.strips[stk].lowCut.freq = v)) : undefined} />
      <Button x={216.5} y={185.5} color="amber" aria="48V" lit={!!ha?.phantom} disabled={!strip}
        onClick={() => strip && editX32((d) => void (d.strips[haK].phantom = !ha!.phantom))} />
      <Button x={267.4} y={185.5} color="amber" lit={!!strip?.invert} aria="PHASE" disabled={!strip}
        onClick={() => strip && editX32((d) => void (d.strips[stk].invert = !strip.invert))} />
      <Button x={377} y={185.5} color="amber" aria="LOW CUT" lit={!!strip?.lowCut.on} disabled={!strip}
        onClick={() => strip && editX32((d) => void (d.strips[stk].lowCut.on = !strip.lowCut.on))} />
      <View x={424.2} y={196} page="home" tab={1} aria="CONFIG VIEW" />

      {/* ---- GATE, DYNAMICS ---- */}
      <Knob x={235.7} y={249} value={strip?.gate.threshold ?? -80} min={-80} max={0} step={0.5} aria="GATE THRESHOLD"
        onChange={strip ? (v) => editX32((d) => void (d.strips[stk].gate.threshold = v)) : undefined} />
      <Button x={229.5} y={298.3} color="amber" aria="GATE / DUCKER" lit={!!strip?.gate.on} disabled={!strip}
        onClick={() => strip && editX32((d) => void (d.strips[stk].gate.on = !strip.gate.on))} />
      <GrMeter s={s} />
      <Knob x={372} y={249} value={sel.c.dyn.threshold} min={-60} max={0} step={0.5} aria="COMP THRESHOLD"
        onChange={(v) => editSel((c) => void (c.dyn.threshold = v))} />
      <Button x={366.5} y={298.3} color="amber" aria="COMP / EXP" lit={sel.c.dyn.on} onClick={() => editSel((c) => void (c.dyn.on = !c.dyn.on))} />
      <View x={414.4} y={308} page="home" tab={3} aria="DYNAMICS VIEW" />
      <View x={276.7} y={308} page="home" tab={2} aria="GATE VIEW" />

      {/* ---- EQUALIZER ---- */}
      {EQ_LAMPS.map((e) => band.type.toUpperCase() === e.t && (
        <svg key={e.t} className="x32-eqlit" style={{ left: eqLampX(e.y) - 10, top: e.y - 8 }} width={20} height={16} viewBox="-10 -8 20 16" aria-hidden="true"><path d={e.d} /></svg>
      ))}
      <Button x={517} y={184.4} color="white" aria="MODE" onClick={() => editSel((c) => {
        const b = c.eq.bands[bandK]
        b.type = EQ_TYPES[(EQ_TYPES.indexOf(b.type) + 1) % EQ_TYPES.length]
      })} />
      <Knob x={577} y={137.5} value={band.q} min={0.3} max={10} step={0.1} aria="EQ Q" onChange={(v) => editSel((c) => void (c.eq.bands[bandK].q = v))} />
      <Knob x={625.3} y={202.7} value={Math.log10(band.freq)} min={Math.log10(20)} max={Math.log10(20000)} step={0.005} aria="EQ FREQ"
        onChange={(v) => editSel((c) => void (c.eq.bands[bandK].freq = Math.round(Math.pow(10, v))))} />
      <Knob x={535.7} y={249} value={band.gain} min={-15} max={15} step={0.25} bipolar aria="EQ GAIN" onChange={(v) => editSel((c) => void (c.eq.bands[bandK].gain = v))} />
      <Button x={531.5} y={298.3} color="amber" aria="EQUALIZER" lit={eq.on} onClick={() => editSel((c) => void (c.eq.on = !c.eq.on))} />
      {(Object.keys(BANDS4) as (keyof typeof BANDS4)[]).map((name, i) => {
        const k = bandMap[name]
        // the 6-band EQ: LOW and HIGH pressed again pick LOW 2 / HIGH 2 (UM: "HIGH 2", "LOW 2")
        const second = bands6 && (name === 'LOW' || name === 'HIGH') ? (name === 'LOW' ? 1 : 4) : -1
        const on = bandK === k || bandK === second
        const cy = [156.6, 194.4, 232.4, 270.4][i]
        return (
          <div key={name}>
            <Button x={[702, 700, 698, 696.5][i]} y={cy} color="amber" lit={on} aria={name}
              onClick={() => setUi((u) => void (u.eqBand = on && second >= 0 ? (bandK === k ? second : k) : k))} />
          </div>
        )
      })}
      <View x={720.4} y={308} page="home" tab={4} aria="EQ VIEW" />

      {/* ---- BUS SENDS ---- */}
      {[0, 1, 2, 3].map((i) => {
        const k = sendKnob(i)
        const cy = [137.5, 187.5, 238.5, 290.5][i]
        const by = [156.4, 194.4, 232.2, 270.4][i]
        return (
          <div key={i}>
            <Knob x={[788.7, 787.3, 785.7, 784][i]} y={cy} value={k?.v ?? OFF_DB} min={k?.pan ? -100 : OFF_DB} max={k?.pan ? 100 : 10} step={k?.pan ? 2 : 0.5} aria={`BUS SEND ${ui.sendBank * 4 + i + 1}`} onChange={k?.set} />
            <Button x={853 - i} y={by} color="amber" lit={ui.sendBank === i} aria={['1-4', '5-8', '9-12', '13-16'][i]} onClick={() => setUi((u) => void (u.sendBank = i))} />
          </div>
        )
      })}
      <View x={875.6} y={307.5} page="home" tab={5} aria="SENDS VIEW" />

      {/* ---- MAIN BUS ---- */}
      <Knob x={957} y={137.5} value={monoTarget ? sel.c.monoLevel : OFF_DB} min={OFF_DB} max={10} step={0.5} aria="MONO LEVEL"
        onChange={monoTarget ? (v) => editX32((d) => void ((draftChannel(d, ui.selected) as unknown as Draft<Strip>).monoLevel = v)) : undefined} />
      <Button x={956.5} y={184.4} color="amber" aria="MONO BUS" lit={monoTarget && sel.c.mono} disabled={!monoTarget}
        onClick={() => editX32((d) => { const c = draftChannel(d, ui.selected) as unknown as Draft<Strip>; c.mono = !c.mono })} />
      <Knob x={956.7} y={238.8} value={panTarget ? (sel.c as Strip).pan : 0} min={-100} max={100} step={2} bipolar aria="PAN"
        onChange={panTarget ? (v) => editX32((d) => void ((draftChannel(d, ui.selected) as unknown as Draft<Strip>).pan = v)) : undefined} />
      <Button x={956} y={287.4} color="amber" aria="STEREO BUS" lit={monoTarget && sel.c.lr} disabled={!monoTarget}
        onClick={() => editX32((d) => { const c = draftChannel(d, ui.selected) as unknown as Draft<Strip>; c.lr = !c.lr })} />
      <View x={995.3} y={307.5} page="home" tab={6} aria="MAIN BUS VIEW" />

      {/* ---- USB RECORDER (drawn) ---- */}
      <UsbLed />
      <Button x={995.3} y={83.6} w={16} h={11.6} color="amber" lit={ui.page === 'usb'} aria="USB RECORDER VIEW" onClick={() => editX32((d) => openPage(d, 'usb'))} />
      <UsbFilePicker />

      {/* ---- display pod ---- */}
      <Display s={s} x={1086} y={33.4} w={300} h={158} />
      <MainMeters solo={[...s.strips, ...s.buses, ...s.matrices, s.main, s.mainC, ...s.dcas].some((c) => c.solo)} />
      <DisplayEncoders s={s} />
      {CATEGORIES.map(([c, page], i) => (
        <Button key={c} x={1543.3 + i * 1.4} y={21 + i * 24.85} w={53} h={19} color="cat" label={c} lit={ui.page === page}
          onPress={page === 'home' ? home : undefined}
          onClick={() => {
            if (page === 'mutegrp') setGroupPicked(null)
            // MUTE GRP pressed again leaves the mute group page
            // a SELECT held + UTILITY: the channel's naming screen (QSG p12)
            if (page === 'utility' && selHeld) return editX32((d) => openNaming(d, selHeld))
            editX32((d) => (page === 'utility' ? openUtility(d) : page === 'mutegrp' && d.ui.page === 'mutegrp' ? openPage(d, 'home') : openPage(d, page)))
          }} />
      ))}
      <Button x={1482.8} y={228} w={24.4} h={25} color="arrow" label="▲" aria="LAYER UP" onClick={() => editX32((d) => rowStep(d, -1))} />
      <Button x={1484} y={259.4} w={24.4} h={25} color="arrow" label="▼" aria="LAYER DOWN" onClick={() => editX32((d) => rowStep(d, 1))} />
      <Button x={1537.7} y={243.6} w={28.8} h={20.4} color="arrow" label="◀" aria="PAGE LEFT" onClick={() => editX32((d) => pageStep(d, -1))} />
      <Button x={1573.2} y={243.6} w={28.8} h={20.4} color="arrow" label="▶" aria="PAGE RIGHT" onClick={() => editX32((d) => pageStep(d, 1))} />

      {/* ---- MONITOR ---- */}
      <Knob x={1675} y={125.4} look="pot" value={s.monitor.level} min={OFF_DB} max={10} step={0.5} aria="MONITOR LEVEL" onChange={(v) => editX32((d) => void (d.monitor.level = v))} />
      <Knob x={1681.4} y={191} look="pot" value={s.monitor.phones} min={OFF_DB} max={10} step={0.5} aria="PHONES LEVEL" onChange={(v) => editX32((d) => void (d.monitor.phones = v))} />
      <Button x={1687.5} y={248.6} color="amber" aria="MONO" lit={s.monitor.mono} onClick={() => editX32((d) => void (d.monitor.mono = !d.monitor.mono))} />
      <Button x={1692} y={287} color="white" aria="DIM" lit={s.monitor.dim} onClick={() => editX32((d) => void (d.monitor.dim = !d.monitor.dim))} />
      <View x={1727} y={307.6} page="monitor" aria="MONITOR VIEW" />

      {/* ---- TALKBACK (drawn) ---- */}
      <Knob x={1787} y={191} look="pot" value={s.talk.level} min={OFF_DB} max={10} step={0.5} aria="TALK LEVEL" onChange={(v) => editX32((d) => void (d.talk.level = v))} />
      <Button x={1794.5} y={248.6} color="white" aria="TALK A" lit={s.talk.a} onClick={() => editX32((d) => void (d.talk.a = !d.talk.a))}
        onHold={s.talk.latch ? undefined : (down) => editX32((d) => void (d.talk.a = down))} />
      <Button x={1799} y={287} color="white" aria="TALK B" lit={s.talk.b} onClick={() => editX32((d) => void (d.talk.b = !d.talk.b))}
        onHold={s.talk.latch ? undefined : (down) => editX32((d) => void (d.talk.b = down))} />
      <View x={1833.8} y={307.6} page="monitor" tab={1} aria="TALKBACK VIEW" />

      {/* ---- strip area ---- */}
      <Button x={LAYER_X} y={368} color="white" lit={dawActive(s)} aria="DAW REMOTE" onClick={toggleDaw} />
      {LAYERS.map((l, i) => (
        <Button key={l} x={156.5 - i * 6} y={[549.7, 597.5, 646.5, 696.5][i]} color="green" aria={l.replace('\n', ' ')} lit={ui.inputLayer === i} onClick={() => setLayer('inputLayer', i as 0 | 1 | 2 | 3)} />
      ))}
      {inputIds.map((id, i) => <FaderStrip key={i} s={s} x={inX(i)} id={id} held={held} onSelect={onSelect} onHold={onSelHold} />)}

      {/* ---- centre: SENDS ON FADER, group layers ---- */}
      <Button x={MID_X} y={368} color="green" lit={daw ? ui.daw.sof : ui.sendsOnFader !== -1 && sofSteady} blink={!daw && ui.sendsOnFader !== -1 && !sofSteady} aria="SENDS ON FADER"
        onPress={daw ? undefined : (down) => {
          if (down) sofDown.current = Date.now()
          else if (sofDown.current !== null) sofLong.current = Date.now() - sofDown.current >= 1000
          if (!down) sofDown.current = null
        }}
        onClick={() => {
          if (daw) return pressDaw('sof', 0, true)
          // on: it follows the selected bus (input faders) or input (bus faders), QSG p16
          setSofSteady(sofLong.current)
          sofLong.current = false
          setUi((u) => void (u.sendsOnFader = u.sendsOnFader !== -1 ? -1 : -2))
        }} />
      {GROUP_LAYERS.map((l, i) => (
        <Button key={l} x={1063.4 + i * 0.55} y={[549.7, 597.5, 646.5, 696.5][i]} color="green" aria={l.replace('\n', ' ')} lit={daw ? ui.daw.layer === i : ui.groupLayer === i}
          onPress={daw ? (down) => pressDaw('layer', i, down) : undefined} onClick={daw ? undefined : () => setLayer('groupLayer', i as 0 | 1 | 2 | 3)} />
      ))}

      {/* ---- group bank ---- */}
      {groupIds.map((id, i) => {
        const x = grpX(i)
        if (daw) return <DawStrip key={`daw${i}`} s={s} x={x} i={i} />
        if (id?.startsWith('dca')) {
          // a DCA SELECT held: the channels pressed join or leave it, its channels light (QSG p15)
          const n = Number(id.slice(3)) - 1
          return <FaderStrip key={i} s={s} x={x} id={id} held={() => dcaHeld === n} onSelect={onSelect} onHold={onSelHold} group />
        }
        return <FaderStrip key={i} s={s} x={x} id={id} held={held} onSelect={onSelect} onHold={onSelHold} group />
      })}

      {/* ---- MAIN ---- */}
      <Button x={MAIN_X} y={ROW.select} color="green" lit={ui.selected === 'main'} aria="SELECT MAIN" onClick={() => setUi((u) => void (u.selected = 'main'))} />
      <MainStripMeter />
      <Button x={1545} y={420} color="amber" aria="CLEAR SOLO" lit={[...s.strips, ...s.buses, ...s.matrices, s.main, s.mainC, ...s.dcas].some((c) => c.solo)}
        onClick={() => editX32((d) => {
          for (const c of [...d.strips, ...d.buses, ...d.matrices, d.main, d.mainC, ...d.dcas]) c.solo = false
        })} />
      <Button x={px(MAIN_X, ROW.solo)} y={ROW.solo} color="amber" lit={s.main.solo} aria="SOLO MAIN" onClick={() => editX32((d) => void (d.main.solo = !d.main.solo))} />
      <Scribble x={px(MAIN_X, ROW.lcd)} y={ROW.lcd} icon="main" number="ST" name={s.main.name || 'Main'} color={s.main.color} selected={ui.selected === 'main'} />
      <Button x={px(MAIN_X, ROW.mute)} y={ROW.mute} color="red" lit={s.main.mute} aria="MUTE MAIN" onClick={() => editX32((d) => void (d.main.mute = !d.main.mute))} />
      <Fader x={MAIN_X} db={s.main.fader} aria="MAIN" onChange={(v) => editX32((d) => void (d.main.fader = v))} />

      {/* ---- SCENES ---- */}
      {['PREV', 'NEXT'].map((t, i) => <Button key={t} x={1616.4 + i * 48.8} y={369.4} w={16.4} h={11.4} color="white" aria={t}
        onClick={() => replaceX32((x) => stepShow(x, i ? 1 : -1))} />)}
      <Button x={1718.5} y={370} color="white" aria="UNDO" onClick={() => {
        // after a start-up with UNDO held: back to the settings it had (QSG p19)
        const b = bootUndo
        bootUndo = null
        replaceX32(b ? (x) => ({ ...b, ui: { ...b.ui, power: x.ui.power } }) : undoRecall)
      }} />
      <Button x={1786.5} y={370} color="white" aria="GO" onClick={() => replaceX32(goShow)} />
      <View x={1844} y={386.4} page="scenes" aria="SCENES VIEW" />

      {/* ---- ASSIGN: three sets of 4 knobs and 8 buttons (assign.ts) ---- */}
      {assignKnobs(s, ui.assignSet).map((k, i) => (
        <div key={i}>
          <Knob x={1622.5 + i * 68.8} y={443} value={k.value} min={k.min} max={k.max} step={k.step} aria={`ASSIGN ${i + 1}`} onChange={k.name ? (v) => editX32((d) => k.set(d, v)) : undefined} />
          <div className="x32-assign-lcd" style={{ left: r2(1604.6 + i * 68.9), top: 483.6 }}>
            <div>{k.name}</div><div style={{ textAlign: 'right' }}>{k.text}</div><div>{assignButtons(s, ui.assignSet)[i].name}</div>
          </div>
        </div>
      ))}
      {assignButtons(s, ui.assignSet).map((b, i) => {
        const target = s.assign.buttons[ui.assignSet * 8 + i]
        const usb = usbButton(target)
        const jump = jumpOf(target)
        // SET held + a Jump to Page key: it jumps to the screen open now (QSG p15)
        const slot = setHeld === null ? -1 : setHeld * 8 + i
        if (slot >= 0 && jumpOf(s.assign.buttons[slot])) return <AssignBtn key={i} i={i} lit={b.on} onClick={() => editX32((d) => void (d.assign.buttons[slot] = `jump:${d.ui.page}:${d.ui.tab}`))} />
        if (jump) return <AssignBtn key={i} i={i} lit={b.on} onClick={() => editX32((d) => openPage(d, jump.page, jump.tab))} />
        return <AssignBtn key={i} i={i} lit={usb ? usb.lit : b.on} onClick={usb ? usb.press : b.release ? undefined : () => editX32(b.press)} onHold={b.release && ((down) => editX32(down ? b.press : b.release!))} />
      })}
      {['A', 'B', 'C'].map((t, i) => <Button key={t} x={1675 + i * 70.7} y={628.4} w={18} h={12.6} color="red" lit={ui.assignSet === i} aria={`SET ${t}`} onClick={() => setUi((u) => void (u.assignSet = i))}
        onPress={(down) => setSetHeld(down ? i : null)} />)}
      <View x={1877.2} y={654.6} page="assign" aria="ASSIGN VIEW" />

      {/* ---- MUTE GROUPS ---- */}
      {s.muteGroups.map((on, i) => (
        <Button key={i} x={1642.5 + (i % 2) * 52.8 + (i >> 1) * 3.5} y={712.6 + (i >> 1) * 40.4} color="red" lit={muteEdit ? groupPicked === i : on} aria={`MUTE GROUP ${i + 1}`}
          onClick={() => (muteEdit ? setGroupPicked(groupPicked === i ? null : i) : editX32((d) => void (d.muteGroups[i] = !d.muteGroups[i])))} />
      ))}
      </div>
      {(ui.power !== 'on' || ui.locked) && <Blocked power={ui.power} home={home} />}
    </div>
  )
}

/** HOME held three seconds locks the console, and unlocks it (UM p29). */
function useHomeHold(): (down: boolean) => void {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const stop = () => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }
  useEffect(() => stop, [])
  return (down) => {
    stop()
    if (down) timer.current = setTimeout(() => editX32((d) => void (d.ui.locked = !d.ui.locked)), 3000)
  }
}

/** Over the panel while the console is off, starting or locked: only POWER ON and HOME work. */
/** The settings before a start-up with UNDO held (UNDO brings them back). */
let bootUndo: X32State | null = null

function Blocked({ power, home }: { power: X32State['ui']['power']; home: (down: boolean) => void }) {
  const undoHeld = useRef(false)
  useEffect(() => {
    if (power !== 'boot') return
    const t = setTimeout(() => replaceX32((x) => {
      // UNDO held while it starts: the factory's settings (QSG p19); Safe Main Levels: mains at -oo
      bootUndo = undoHeld.current ? x : null
      return finishBoot(x, undoHeld.current)
    }), 2500)
    return () => clearTimeout(t)
  }, [power])
  return (
    <div className="x32-blocked">
      {power === 'boot' && <Button x={1718.5} y={370} color="white" aria="UNDO" onHold={(down) => void (undoHeld.current = down)} />}
      {power === 'off' && <button type="button" className="x32-poweron" aria-label="POWER ON" style={{ left: 1086, top: 33.4, width: 300, height: 158 }} onClick={() => editX32((d) => void (d.ui.power = 'boot'))} />}
      {power === 'on' && <Button x={1543.3} y={21} w={53} h={19} color="cat" label="HOME" aria="HOME" onPress={home} />}
    </div>
  )
}

function PreMeter({ s }: { s: X32State }) {
  const k = stripIndex(s.ui.selected)
  const level = useLevel((m) => (k >= 0 ? m.stripIn[k] : undefined))
  return (
    <>
      {PRE_MARKS.map((mark, i) => {
        const y = [120, 128.3, 133.3, 138.7, 144, 149.2, 154.5, 163][i]
        return <Led key={i} x={r2(317.4 - (y - 120) * 0.1)} y={y} color={i === 0 ? 'red' : i < 6 ? 'amber' : 'green'} on={level >= mark} />
      })}
    </>
  )
}

function GrMeter({ s }: { s: X32State }) {
  const node = meterNode(s.ui.selected)
  const gr = useLevel((m) => (node >= 0 ? m.comp[node] : undefined))
  const gate = useLevel((m) => (node >= 0 && node < 48 ? m.gate[node] : undefined))
  // GR lights downwards from the top: 2, 4, 6, 10, 18, 30 dB
  const g = Number.isFinite(gr) ? -gr : 0
  return (
    <>
      {[2, 4, 6, 10, 18, 30].map((l, i) => <Led key={l} x={r2(304.6 - i * 0.55)} y={r2(240 + i * 5.42)} color="amber" on={g >= l} />)}
      <Led x={304.8} y={231} color="amber" on={g >= 1} />
      <Led x={301.2} y={276} color="green" on={Number.isFinite(gate) && gate < -1} />
    </>
  )
}

const MAIN_MARKS = [0, -1, -2, -3, -4, -6, -8, -10, -12, -15, -18, -21, -24, -27, -30, -33, -36, -39, -42, -45, -48, -51, -54, -57]

/** L/R and the M/C SOLO meter: mono/centre, or the solo bus while anything is soloed (UM p43). */
function MainMeters({ solo }: { solo: boolean }) {
  const l = useLevel((m) => m.main[0])
  const r = useLevel((m) => m.main[1])
  const c = useLevel((m) => (solo ? Math.max(m.solo?.[0] ?? -Infinity, m.solo?.[1] ?? -Infinity) : m.nodes[66]))
  /** One column of 24 LEDs; it leans with the glass (x at CLIP and at −57). */
  const bar = (x0: number, x1: number, level: number) => MAIN_MARKS.map((mk, i) => (
    <Led key={i} x={r2(x0 + ((x1 - x0) * i) / 23)} y={r2(45.2 + i * 5.77)} w={7.6} h={3.4} color={i === 0 ? 'red' : i < 11 ? 'amber' : 'green'} on={level >= mk} />
  ))
  return (
    <>
      {bar(1420.2, 1424.8, c)}
      {bar(1450.8, 1456.8, l)}
      {bar(1469.4, 1475, r)}
    </>
  )
}

/** COMP on the MAIN strip. */
function MainStripMeter() {
  const gr = useLevel((m) => m.comp[meterNode('main')])
  return <Led x={1537} y={386.8} w={7.6} h={3} color="amber" on={Number.isFinite(gr) && gr < -1} />
}

/** An ASSIGN button (5-12). */
function AssignBtn({ i, lit, onClick, onHold }: { i: number; lit: boolean; onClick?: () => void; onHold?: (down: boolean) => void }) {
  return <Button x={r2(i < 4 ? 1632 + i * 69.7 : 1635.5 + (i - 4) * 70.2)} y={i < 4 ? 537.7 : 579.7} color="amber" lit={lit} aria={`ASSIGN ${i + 5}`} onClick={onClick} onHold={onHold} />
}

/** ASSIGN targets that drive the USB recorder (outside the console's state). */
function usbButton(target: string): { lit: boolean; press: () => void } | null {
  const st = usbStore.getState().status
  if (target === 'usbplay') return { lit: st === 'play', press: () => void usbPlay() }
  if (target === 'usbrec') return { lit: st === 'rec', press: () => (st === 'rec' ? void usbStop() : usbRecord()) }
  return null
}

/** USB RECORDER's ACCESS LED: lit while the recorder plays or records. */
function UsbLed() {
  const st = useStore(usbStore, (u) => u.status)
  return <div className={`x32-usbled${st === 'play' || st === 'rec' ? ' is-on' : ''}${st === 'rec' ? ' is-rec' : ''}`} style={{ left: 915, top: 88.6 }} />
}

/** The USB page's "add file": a file picker for the browser's USB stick. */
function UsbFilePicker() {
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    void usbInit()
    onUsbAddFile(() => ref.current?.click())
    return () => onUsbAddFile(() => {})
  }, [])
  return <input ref={ref} type="file" accept="audio/*,.wav" multiple hidden aria-label="USB file" onChange={(e) => {
    const files = [...(e.target.files ?? [])]
    e.target.value = ''
    if (files.length) void usbAddFiles(files)
  }} />
}

/** While the scribble strip name pop-up is open the computer keyboard types into it too. */
function useNameKeys(s: X32State) {
  const open = !!nameTarget(s)
  useEffect(() => {
    if (!open) return
    // the encoder that opened it has the focus: the keyboard is the name's now
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target as HTMLElement | null
      // keys on the console's own controls (encoders, buttons, faders) are theirs
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'BUTTON' || t.getAttribute?.('role'))) return
      const ok = e.key.length === 1 || ['Backspace', 'Enter', 'Escape', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      if (!ok) return
      e.preventDefault()
      editX32((d) => {
        const ne = d.ui.nameEdit
        const x = nameTarget(d as X32State)?.of
        if (!ne || !x) return
        if (e.key === 'Enter' || e.key === 'Escape') d.ui.nameEdit = null
        else if (e.key === 'ArrowLeft') ne.cursor = Math.max(0, ne.cursor - 1)
        else if (e.key === 'ArrowRight') ne.cursor = Math.min(x.name.length, ne.cursor + 1)
        else {
          const r = e.key === 'Backspace' ? backspace(x.name, ne.cursor) : insertChar(x.name, ne.cursor, e.key)
          x.name = r.name
          ne.cursor = r.cursor
        }
      })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
}

/** The six push encoders under the display: what they do is the page's (screen/specs.ts). */
function DisplayEncoders({ s }: { s: X32State }) {
  useStore(usbStore)
  useNameKeys(s)
  const enc = encoders(s)
  return (
    <>
      {enc.map((e, i) => (
        <Encoder key={i} x={r2(1109.6 + i * 54.86)} y={246.6} aria={`ENCODER ${i + 1}`}
          onTurn={e.turn ? (n) => editX32((d) => e.turn!(d, n)) : e.spin}
          onPush={e.push ? () => editX32((d) => e.push!(d)) : e.act ? () => replaceX32(e.act!) : e.run} />
      ))}
    </>
  )
}
