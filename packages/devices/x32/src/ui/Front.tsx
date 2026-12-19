// X32 top panel (top photo, UM p5-17), drawn in the photo's own coordinates (2000 px wide) so that it
// looks as the photo does. Sections: channel strip (CONFIG/PREAMP,
// GATE, DYNAMICS, EQUALIZER, BUS SENDS, MAIN BUS), the main display with its six encoders, MONITOR,
// TALKBACK, the input bank (16 faders, 4 layers), the group bank (8 faders, 4 layers), MAIN, SCENES,
// ASSIGN and MUTE GROUPS. The display's pages and its six encoders are screen/specs.ts; only the
// USB RECORDER is drawn only (no USB stick on the site).

import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { Draft } from 'immer'
import { useStore } from 'zustand'
import { editX32, replaceX32, x32Live } from '../live'
import { x32Meters, type X32Meters } from '../audio/engine'
import { channelOf, draftChannel, groupBank, inputBank, meterNode, stripNumber } from '../model/banks'
import { BUSES, defaultName, EQ_TYPES, GAIN_MAX, GAIN_MIN, isSelectable, OFF_DB, SCENE_SLOTS, stripIndex, type Bus, type Dyn, type Eq, type Master, type Page, type Strip, type X32State } from '../model/state'
import { Button, Encoder, Fader, Knob, Print, Scribble, Section } from './controls'
import { encoders, onUsbAddFile, openPage, openUtility, pageStep, rowStep, SETUP_TAB } from './screen/specs'
import { recallScene, undoRecall } from '../model/scenes'
import { assignButtons, assignKnobs } from '../model/assign'
import { usbAddFiles, usbInit, usbPlay, usbRecord, usbStop, usbStore } from '../audio/usb'
import { namedOf, insertChar, backspace } from '../model/names'
import { SCRIBBLE } from './screen/specs'
import { Display } from './Display'
import { BEHRINGER_TOP, X32_TOP } from './logos'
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

const STRIP_ROWS = ['COMP', 'CLIP', '-6', '-12', '-18', '-30', '-60', 'GATE']
const STRIP_MARKS = [0, -6, -12, -18, -30, -60]
const PRE_MARKS = [0, -3, -6, -9, -12, -18, -30, -40]

/** Centre of input strip i (0-15) and group strip j (0-7), from the photo. */
const inX = (i: number) => 230 + i * 51.2
const grpX = (j: number) => 1115 + j * 52.1
const MAIN_CX = 1543
const MID_CX = 1063
const LEFT_CX = 160

/** Rows of every fader strip (photo y). */
const ROW = { select: 347, meter: 381, solo: 449, lcd: 484, mute: 529, fader: 586 }
const FADER_H = 232
const STRIP_TOP = 337
const STRIP_BOTTOM = 845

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

/** A button by its centre (the photo's coordinates are centres). */
const btn = (cx: number, cy: number, w = 26, h = 20) => ({ x: cx - w / 2, y: cy - h / 2, w, h })

/** A small VIEW button with its label: opens the section's page on the display. */
function View({ cx, cy, page, tab = 0, aria }: { cx: number; cy: number; page?: Page; tab?: number; aria?: string }) {
  return (
    <>
      <div className="x32-print x32-view" style={{ left: cx - 10, top: cy - 13, width: 20 }}>VIEW</div>
      <button type="button" className="x32-viewbtn" style={{ left: cx - 8, top: cy - 6, width: 16, height: 12 }} aria-label={aria ?? 'VIEW'} disabled={!page}
        onClick={() => page && editX32((d) => openPage(d, page, tab))} />
    </>
  )
}

/** Which band the four band buttons pick on a 4-band (input) or 6-band (output) EQ. */
const BANDS4 = { HIGH: 3, 'HIGH MID': 2, 'LOW MID': 1, LOW: 0 } as const
const BANDS6 = { HIGH: 5, 'HIGH MID': 3, 'LOW MID': 2, LOW: 0 } as const

function StripMeter({ cx, id }: { cx: number; id: string }) {
  const node = meterNode(id)
  const level = useLevel((m) => (node >= 0 ? m.nodes[node] : undefined))
  const k = stripIndex(id)
  const gate = useLevel((m) => (k >= 0 ? m.gate[k] : undefined))
  const comp = useLevel((m) => (node >= 0 ? m.comp[node] : undefined))
  const rows = k >= 0 ? STRIP_ROWS : [...STRIP_ROWS.slice(0, 7), 'PRE']
  const lit = (i: number) => {
    if (i === 0) return comp < -1
    if (i === 7) return k >= 0 ? Number.isFinite(gate) && gate < -1 : false
    return level >= STRIP_MARKS[i - 1]
  }
  const color = (i: number) => (i === 0 ? 'amber' : i === 1 ? 'red' : i === 2 ? 'amber' : 'green')
  return (
    <>
      <div className="x32-meterslot" style={{ left: cx - 14, top: ROW.meter - 2, width: 8, height: 58 }} />
      {rows.map((l, i) => (
        <div key={l}>
          <div className={`x32-led x32-led-${color(i)}${lit(i) ? ' is-on' : ''}`} style={{ left: cx - 12.5, top: ROW.meter + i * 7 }} />
          <div className="x32-print x32-tiny" style={{ left: cx - 3, top: ROW.meter - 1.5 + i * 7, width: 24, textAlign: 'left' }}>{l}</div>
        </div>
      ))}
    </>
  )
}

/** The lighter panel of one fader strip. */
function StripPanel({ cx, w = 47, dark }: { cx: number; w?: number; dark?: boolean }) {
  return <div className={dark ? 'x32-strip is-dark' : 'x32-strip'} style={{ left: cx - w / 2, top: STRIP_TOP, width: w, height: STRIP_BOTTOM - STRIP_TOP }} />
}

/** One fader strip of either bank. */
function FaderStrip({ s, cx, id, held, onSelect }: { s: X32State; cx: number; id: string | null; held: (id: string) => boolean; onSelect: (id: string) => void }) {
  if (!id) return <Scribble x={cx - 24} y={ROW.lcd} w={48} number="" name="" color="OFF" />
  const c = channelOf(s, id)!
  const dca = id.startsWith('dca')
  const sof = s.ui.sendsOnFader
  const k = stripIndex(id)
  const sends = sof >= 0 && k >= 0
  const db = sends ? s.strips[k].sends[sof].level : c.fader
  const lit = s.ui.selected === id || held(id)
  return (
    <>
      <Button {...btn(cx, ROW.select + 10)} color={dca ? 'white' : 'green'} lit={lit} aria={`SELECT ${stripNumber(id)}`} caption="SELECT" onClick={() => onSelect(id)} />
      <StripMeter cx={cx} id={id} />
      <Button {...btn(cx, ROW.solo + 10)} color="amber" lit={!!c.solo} aria={`SOLO ${stripNumber(id)}`} caption="SOLO"
        onClick={() => toggleSolo(id)} />
      <Scribble x={cx - 24} y={ROW.lcd} w={48} number={stripNumber(id)} name={c.name || defaultName(id)} color={c.color} selected={s.ui.selected === id} />
      <Button {...btn(cx, ROW.mute + 10)} color="red" lit={c.mute} aria={`MUTE ${stripNumber(id)}`} caption="MUTE" onClick={() => editX32((d) => void (draftChannel(d, id)!.mute = !c.mute))} />
      <Fader x={cx} y={ROW.fader} h={FADER_H} db={db} aria={`${sends ? `SEND ${sof + 1} ` : ''}${stripNumber(id)}`}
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
  const [groupPicked, setGroupPicked] = useState<number | null>(null)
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

  const stk = sel.kind === 'strip' ? sel.k : 0
  const monoTarget = sel.kind === 'strip' || sel.kind === 'bus'
  return (
    <div className="x32-root" aria-label={`${label} · X32`}>
      <div className="x32-body" />
      <div className="x32-top" />
      <div className="x32-vents" />
      <div className="x32-lip" />
      <svg className="x32-logos" width={2000} height={1010} viewBox="0 0 2000 1010" aria-hidden>
        <path d={BEHRINGER_TOP} className="x32-logo-fill" />
        <path d={X32_TOP} className="x32-logo-fill" />
        <text x={614} y={77.5} className="x32-powered" transform="translate(614 0) scale(1.55 1) translate(-614 0)">POWERED BY</text>
        <circle cx={679} cy={74.8} r={3.8} className="x32-midas-mark" />
        <circle cx={680} cy={74.8} r={1.3} className="x32-midas-dot" />
        <text x={685} y={78.2} className="x32-midas" transform="translate(685 0) scale(1.4 1) translate(-685 0)">MIDAS</text>
      </svg>

      {/* ---- CONFIG / PREAMP ---- */}
      <Section x={180} y={102} w={265} h={110} title="CONFIG / PREAMP" />
      <Knob x={243} y={132} value={strip?.gain ?? 0} min={GAIN_MIN} max={GAIN_MAX} step={0.25} caption="GAIN" aria="GAIN"
        onChange={strip ? (v) => editX32((d) => void (d.strips[stk].gain = v)) : undefined} />
      <PreMeter s={s} />
      <Knob x={380} y={132} value={strip?.lowCut.freq ?? 20} min={20} max={400} step={1} caption="FREQUENCY" aria="LOW CUT FREQUENCY"
        onChange={strip ? (v) => editX32((d) => void (d.strips[stk].lowCut.freq = v)) : undefined} />
      <Print x={350} y={140} w={20} size={6} className="x32-tiny">20</Print>
      <Print x={398} y={110} w={20} size={6} className="x32-tiny">140</Print>
      <Print x={405} y={140} w={20} size={6} className="x32-tiny">400</Print>
      <Button {...btn(216, 186, 26, 22)} color="amber" lit={!!strip?.phantom} caption="48V" disabled={!strip}
        onClick={() => strip && editX32((d) => void (d.strips[stk].phantom = !strip.phantom))} />
      <Button {...btn(266, 186, 26, 22)} color="amber" lit={!!strip?.invert} caption="Ø" aria="PHASE" disabled={!strip}
        onClick={() => strip && editX32((d) => void (d.strips[stk].invert = !strip.invert))} />
      <Button {...btn(377, 186, 26, 22)} color="amber" lit={!!strip?.lowCut.on} caption="LOW CUT" disabled={!strip}
        onClick={() => strip && editX32((d) => void (d.strips[stk].lowCut.on = !strip.lowCut.on))} />
      <View cx={427} cy={190} page="home" tab={1} aria="CONFIG VIEW" />

      {/* ---- GATE, DYNAMICS ---- */}
      <Section x={172} y={215} w={130} h={112} title="GATE" />
      <Knob x={232} y={250} value={strip?.gate.threshold ?? -80} min={-80} max={0} step={0.5} caption="THRESHOLD" aria="GATE THRESHOLD"
        onChange={strip ? (v) => editX32((d) => void (d.strips[stk].gate.threshold = v)) : undefined} />
      <Button {...btn(230, 298, 26, 20)} color="amber" lit={!!strip?.gate.on} caption="GATE / DUCKER" disabled={!strip}
        onClick={() => strip && editX32((d) => void (d.strips[stk].gate.on = !strip.gate.on))} />
      <Section x={302} y={215} w={140} h={112} title="DYNAMICS" />
      <GrMeter s={s} />
      <Knob x={368} y={250} value={sel.c.dyn.threshold} min={-60} max={0} step={0.5} caption="THRESHOLD" aria="COMP THRESHOLD"
        onChange={(v) => editSel((c) => void (c.dyn.threshold = v))} />
      <Button {...btn(368, 298, 26, 20)} color="amber" lit={sel.c.dyn.on} caption="COMP / EXP" onClick={() => editSel((c) => void (c.dyn.on = !c.dyn.on))} />
      <View cx={415} cy={305} page="home" tab={3} aria="DYNAMICS VIEW" />
      <View cx={277} cy={305} page="home" tab={2} aria="GATE VIEW" />

      {/* ---- EQUALIZER ---- */}
      <Section x={437} y={102} w={308} h={225} title="EQUALIZER" />
      <svg className="x32-eqlines" style={{ left: 437, top: 102 }} width={308} height={225}>
        <path d="M78 81 H66 M100 81 H118 V48 H118 M118 81 V160 H92 M118 81 H131 M200 90 H210 V55 H250 M210 90 V165 H250 M200 122 H185" />
        <path d="M118 48 H135 M118 160 V175" />
      </svg>
      <div className="x32-eqtypes" style={{ left: 450, top: 150, width: 30, height: 78 }} />
      {(['HCut', 'HShv', 'VEQ', 'PEQ', 'LShv', 'LCut'] as const).map((t, i) => (
        <div key={t}>
          <div className="x32-print x32-tiny" style={{ left: 451, top: 152 + i * 12.4, width: 22, textAlign: 'left' }}>{t.toUpperCase()}</div>
          <div className={`x32-led x32-led-amber${band.type === t ? ' is-on' : ''}`} style={{ left: 474, top: 154 + i * 12.4 }} />
        </div>
      ))}
      <Button {...btn(516, 183, 24, 20)} color="white" caption="MODE" onClick={() => editSel((c) => {
        const b = c.eq.bands[bandK]
        b.type = EQ_TYPES[(EQ_TYPES.indexOf(b.type) + 1) % EQ_TYPES.length]
      })} />
      <Knob x={570} y={132} value={band.q} min={0.3} max={10} step={0.1} caption="Q" aria="EQ Q" onChange={(v) => editSel((c) => void (c.eq.bands[bandK].q = v))} />
      <Knob x={622} y={193} value={Math.log10(band.freq)} min={Math.log10(20)} max={Math.log10(20000)} step={0.005} caption="FREQ" aria="EQ FREQ"
        onChange={(v) => editSel((c) => void (c.eq.bands[bandK].freq = Math.round(Math.pow(10, v))))} />
      <Print x={585} y={176} w={16} size={6} className="x32-tiny">120</Print>
      <Print x={648} y={176} w={16} size={6} className="x32-tiny">2k5</Print>
      <Print x={588} y={196} w={16} size={6} className="x32-tiny">40</Print>
      <Print x={652} y={196} w={16} size={6} className="x32-tiny">10k</Print>
      <Knob x={530} y={250} value={band.gain} min={-15} max={15} step={0.25} bipolar caption="GAIN" aria="EQ GAIN" onChange={(v) => editSel((c) => void (c.eq.bands[bandK].gain = v))} />
      <Button {...btn(530, 298, 26, 20)} color="amber" lit={eq.on} caption="EQUALIZER" onClick={() => editSel((c) => void (c.eq.on = !c.eq.on))} />
      {(Object.keys(BANDS4) as (keyof typeof BANDS4)[]).map((name, i) => {
        const k = bandMap[name]
        // the 6-band EQ: LOW and HIGH pressed again pick LOW 2 / HIGH 2 (UM: "HIGH 2", "LOW 2")
        const second = bands6 && (name === 'LOW' || name === 'HIGH') ? (name === 'LOW' ? 1 : 4) : -1
        const on = bandK === k || bandK === second
        const cy = [158, 197, 236, 273][i]
        return (
          <div key={name}>
            <Button {...btn(699, cy, 26, 20)} color="amber" lit={on} aria={name}
              onClick={() => setUi((u) => void (u.eqBand = on && second >= 0 ? (bandK === k ? second : k) : k))} />
            <Print x={714} y={cy - (name.includes(' ') ? 7 : 3)} w={28} size={6.5} align="left">{name === 'HIGH MID' ? <>HIGH<br />MID</> : name === 'LOW MID' ? <>LOW<br />MID</> : name}</Print>
          </div>
        )
      })}
      <Print x={650} y={172} w={30} size={6.5}>HIGH 2</Print>
      <Print x={650} y={252} w={30} size={6.5}>LOW 2</Print>
      <Print x={600} y={108} w={140} size={7} align="right" className="x32-tiny">{`${band.type} ${band.freq >= 1000 ? `${(band.freq / 1000).toFixed(2)} k` : `${band.freq} Hz`}`}</Print>
      <View cx={720} cy={305} page="home" tab={4} aria="EQ VIEW" />

      {/* ---- BUS SENDS ---- */}
      <Section x={748} y={102} w={150} h={225} title="BUS SENDS" />
      {[0, 1, 2, 3].map((i) => {
        const k = sendKnob(i)
        const cy = [134, 188, 241, 292][i]
        const by = [160, 198, 236, 272][i]
        return (
          <div key={i}>
            <Knob x={783} y={cy} value={k?.v ?? OFF_DB} min={OFF_DB} max={10} step={0.5} aria={`BUS SEND ${ui.sendBank * 4 + i + 1}`} onChange={k?.set} />
            <Print x={814} y={cy + 6} w={12} size={7}>{i + 1}</Print>
            <Button {...btn(851, by, 26, 20)} color="amber" lit={ui.sendBank === i} aria={['1-4', '5-8', '9-12', '13-16'][i]} onClick={() => setUi((u) => void (u.sendBank = i))} />
            <Print x={866} y={by - 3} w={26} size={6.5}>{['1–4', '5–8', '9–12', '13–16'][i]}</Print>
          </div>
        )
      })}
      <View cx={876} cy={305} page="home" tab={5} aria="SENDS VIEW" />

      {/* ---- MAIN BUS ---- */}
      <Section x={901} y={102} w={130} h={225} title="MAIN BUS" />
      <Knob x={956} y={132} value={monoTarget ? sel.c.monoLevel : OFF_DB} min={OFF_DB} max={10} step={0.5} caption="LEVEL" aria="MONO LEVEL"
        onChange={monoTarget ? (v) => editX32((d) => void ((draftChannel(d, ui.selected) as unknown as Draft<Strip>).monoLevel = v)) : undefined} />
      <Button {...btn(956, 186, 26, 20)} color="amber" lit={monoTarget && sel.c.mono} caption="MONO BUS" disabled={!monoTarget}
        onClick={() => editX32((d) => { const c = draftChannel(d, ui.selected) as unknown as Draft<Strip>; c.mono = !c.mono })} />
      <Knob x={956} y={240} value={panTarget ? (sel.c as Strip).pan : 0} min={-100} max={100} step={2} bipolar caption="PAN / BAL" aria="PAN"
        onChange={panTarget ? (v) => editX32((d) => void ((draftChannel(d, ui.selected) as unknown as Draft<Strip>).pan = v)) : undefined} />
      <Button {...btn(956, 290, 26, 20)} color="amber" lit={monoTarget && sel.c.lr} caption="STEREO BUS" disabled={!monoTarget}
        onClick={() => editX32((d) => { const c = draftChannel(d, ui.selected) as unknown as Draft<Strip>; c.lr = !c.lr })} />
      <View cx={1004} cy={305} page="home" tab={6} aria="MAIN BUS VIEW" />

      {/* ---- USB RECORDER (drawn) ---- */}
      <Section x={905} y={40} w={124} h={58} title="USB RECORDER" />
      <div className="x32-usb" style={{ left: 915, top: 58 }} />
      <Print x={945} y={58} w={40} size={5.5} align="left" className="x32-tiny">DATA /<br />AUDIO</Print>
      <UsbLed />
      <Print x={930} y={82} w={30} size={5.5} align="left" className="x32-tiny">ACCESS</Print>
      <Button {...btn(1003, 84, 16, 14)} color="amber" lit={ui.page === 'usb'} aria="USB RECORDER VIEW" onClick={() => editX32((d) => openPage(d, 'usb'))} />
      <UsbFilePicker />
      <Print x={993} y={66} w={20} size={5} className="x32-tiny">VIEW</Print>

      {/* ---- display pod ---- */}
      <div className="x32-pod" style={{ left: 1020, top: -6, width: 600, height: 328 }} />
      <div className="x32-screenframe" style={{ left: 1068, top: 20, width: 422, height: 186 }} />
      <Display s={s} x={1076} y={27} w={300} h={170} />
      <MainMeters />
      <DisplayEncoders s={s} />
      <div className="x32-print x32-tiny" style={{ left: 1052, top: 291, width: 40, textAlign: 'left' }}>(( )) MIC</div>
      {CATEGORIES.map(([c, page], i) => (
        <Button key={c} x={1509} y={10 + i * 24.6} w={70} h={20} color="cat" label={c} lit={ui.page === page}
          onClick={() => {
            if (page === 'mutegrp') setGroupPicked(null)
            // MUTE GRP pressed again leaves the mute group page
            editX32((d) => (page === 'utility' ? openUtility(d) : page === 'mutegrp' && d.ui.page === 'mutegrp' ? openPage(d, 'home') : openPage(d, page)))
          }} />
      ))}
      <Print x={1428} y={239} w={40} size={7}>LAYER</Print>
      <Button {...btn(1482, 229, 24, 22)} color="white" label="▲" aria="LAYER UP" onClick={() => editX32((d) => rowStep(d, -1))} />
      <Button {...btn(1482, 259, 24, 22)} color="white" label="▼" aria="LAYER DOWN" onClick={() => editX32((d) => rowStep(d, 1))} />
      <Print x={1520} y={221} w={70} size={7}>PAGE SELECT</Print>
      <Button {...btn(1537, 243, 26, 20)} color="white" label="◀" aria="PAGE LEFT" onClick={() => editX32((d) => pageStep(d, -1))} />
      <Button {...btn(1573, 243, 26, 20)} color="white" label="▶" aria="PAGE RIGHT" onClick={() => editX32((d) => pageStep(d, 1))} />
      <Print x={1527} y={258} w={20} size={6}>NO</Print>
      <Print x={1563} y={258} w={20} size={6}>YES</Print>

      {/* ---- MONITOR ---- */}
      <Section x={1622} y={34} w={100} h={290} title="MONITOR" />
      <Knob x={1675} y={112} size={30} collar={false} value={s.monitor.level} min={OFF_DB} max={10} step={0.5} caption="MONITOR LEVEL" aria="MONITOR LEVEL" onChange={(v) => editX32((d) => void (d.monitor.level = v))} />
      <Print x={1650} y={127} w={50} size={5.5} className="x32-tiny">MIN&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;MAX</Print>
      <Knob x={1680} y={180} size={30} collar={false} value={s.monitor.phones} min={OFF_DB} max={10} step={0.5} caption="PHONES LEVEL" aria="PHONES LEVEL" onChange={(v) => editX32((d) => void (d.monitor.phones = v))} />
      <Print x={1655} y={195} w={50} size={5.5} className="x32-tiny">MIN&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;MAX</Print>
      <Print x={1640} y={220} w={80} size={5} className="x32-tiny">(JACKS IN SIDE CAPS)</Print>
      <Button {...btn(1688, 250, 26, 20)} color="amber" lit={s.monitor.mono} caption="MONO" onClick={() => editX32((d) => void (d.monitor.mono = !d.monitor.mono))} />
      <Button {...btn(1690, 289, 26, 20)} color="white" lit={s.monitor.dim} caption="DIM" onClick={() => editX32((d) => void (d.monitor.dim = !d.monitor.dim))} />
      <View cx={1715} cy={302} page="monitor" aria="MONITOR VIEW" />

      {/* ---- TALKBACK (drawn) ---- */}
      <Section x={1726} y={34} w={128} h={290} />
      <div className="x32-xlr-top" style={{ left: 1752, top: 46 }} />
      <Print x={1790} y={48} w={40} size={6.5}>LAMP</Print>
      <Print x={1790} y={64} w={40} size={5.5} className="x32-tiny">12V ═<br />5W</Print>
      <Print x={1726} y={92} w={128} size={8}>TALKBACK</Print>
      <div className="x32-xlr-top" style={{ left: 1755, top: 106 }} />
      <Print x={1745} y={148} w={60} size={6}>EXT MIC</Print>
      <Knob x={1790} y={185} size={30} collar={false} value={s.talk.level} min={OFF_DB} max={10} step={0.5} caption="TALK LEVEL" aria="TALK LEVEL" onChange={(v) => editX32((d) => void (d.talk.level = v))} />
      <Print x={1765} y={200} w={50} size={5.5} className="x32-tiny">MIN&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;MAX</Print>
      <Button {...btn(1797, 250, 26, 20)} color="white" lit={s.talk.a} caption="TALK A" onClick={() => editX32((d) => void (d.talk.a = !d.talk.a))}
        onHold={s.talk.latch ? undefined : (down) => editX32((d) => void (d.talk.a = down))} />
      <Button {...btn(1799, 289, 26, 20)} color="white" lit={s.talk.b} caption="TALK B" onClick={() => editX32((d) => void (d.talk.b = !d.talk.b))}
        onHold={s.talk.latch ? undefined : (down) => editX32((d) => void (d.talk.b = down))} />
      <View cx={1835} cy={302} page="monitor" tab={1} aria="TALKBACK VIEW" />

      {/* ---- strip area ---- */}
      <div className="x32-stripbed" style={{ left: 132, top: STRIP_TOP - 6, width: 1455, height: STRIP_BOTTOM - STRIP_TOP + 12 }} />
      <div className="x32-print x32-tiny" style={{ left: 150, top: 324, width: 40, textAlign: 'left' }}>◂ 🎧</div>
      <div className="x32-print x32-tiny" style={{ left: 1820, top: 324, width: 40, textAlign: 'right' }}>🎧 ▸</div>
      <StripPanel cx={LEFT_CX + 5} w={56} dark />
      <Button {...btn(178, 368, 26, 22)} color="white" label="DAW REMOTE" className="x32-btn-print" />
      {LAYERS.map((l, i) => (
        <Button key={l} {...btn(LEFT_CX, [548, 598, 647, 697][i], 26, 20)} color="green" lit={ui.inputLayer === i} caption={l} onClick={() => setUi((u) => void (u.inputLayer = i as 0 | 1 | 2 | 3))} />
      ))}
      {inputIds.map((_, i) => <StripPanel key={i} cx={inX(i)} dark={i % 2 === 1} />)}
      {Array.from({ length: 8 }, (_, i) => <div key={`sc${i}`} className="x32-screw" style={{ left: inX(i * 2 + 1) + 22.6, top: 572 }} />)}
      {[0, 4, 8, 12].map((i) => <div key={`st${i}`} className="x32-screw" style={{ left: inX(i) + 22.6, top: 330 }} />)}
      {inputIds.map((id, i) => <FaderStrip key={i} s={s} cx={inX(i)} id={id} held={held} onSelect={onSelect} />)}

      {/* ---- centre: SENDS ON FADER, group layers ---- */}
      <StripPanel cx={MID_CX} w={46} />
      <Button {...btn(MID_CX, 357, 26, 20)} color="green" lit={ui.sendsOnFader >= 0} caption={"SENDS\nON FADER"} aria="SENDS ON FADER"
        onClick={() => setUi((u) => void (u.sendsOnFader = u.sendsOnFader >= 0 ? -1 : /^bus(\d+)$/.test(u.selected) ? Number(u.selected.slice(3)) - 1 : -1))} />
      {GROUP_LAYERS.map((l, i) => (
        <Button key={l} {...btn(MID_CX, [551, 598, 647, 697][i], 26, 20)} color="green" lit={ui.groupLayer === i} caption={l} onClick={() => setUi((u) => void (u.groupLayer = i as 0 | 1 | 2 | 3))} />
      ))}

      {/* ---- group bank ---- */}
      {groupIds.map((_, i) => <StripPanel key={i} cx={grpX(i)} dark={i % 2 === 1} />)}
      {groupIds.map((id, i) => {
        const cx = grpX(i)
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
      <StripPanel cx={MAIN_CX} w={54} dark />
      <Button {...btn(MAIN_CX, ROW.select + 10)} color="green" lit={ui.selected === 'main'} aria="SELECT MAIN" caption="SELECT" onClick={() => setUi((u) => void (u.selected = 'main'))} />
      <MainStripMeter cx={MAIN_CX} />
      <Button {...btn(MAIN_CX, 420)} color="amber" caption="CLEAR SOLO" lit={false}
        onClick={() => editX32((d) => {
          for (const c of [...d.strips, ...d.buses, ...d.matrices, d.main, d.mainC, ...d.dcas]) c.solo = false
        })} />
      <Button {...btn(MAIN_CX, ROW.solo + 10)} color="amber" lit={s.main.solo} aria="SOLO MAIN" caption="SOLO" onClick={() => editX32((d) => void (d.main.solo = !d.main.solo))} />
      <Scribble x={MAIN_CX - 24} y={ROW.lcd} w={48} number="ST" name={s.main.name || 'Main'} color={s.main.color} selected={ui.selected === 'main'} />
      <Button {...btn(MAIN_CX, ROW.mute + 10)} color="red" lit={s.main.mute} aria="MUTE MAIN" caption="MUTE" onClick={() => editX32((d) => void (d.main.mute = !d.main.mute))} />
      <Fader x={MAIN_CX + 4} y={ROW.fader} h={FADER_H} db={s.main.fader} aria="MAIN" onChange={(v) => editX32((d) => void (d.main.fader = v))} />
      <div className="x32-mainbadge" style={{ left: MAIN_CX - 16, top: 826 }}>MAIN</div>

      {/* ---- SCENES ---- */}
      <Section x={1578} y={338} w={284} h={67} title="SCENES" />
      {['PREV', 'NEXT'].map((t, i) => <Button key={t} {...btn(1616 + i * 49, 370, 18, 14)} color="white" caption={t}
        onClick={() => editX32((d) => void (d.ui.scene = Math.max(0, Math.min(SCENE_SLOTS - 1, d.ui.scene + (i ? 1 : -1)))))} />)}
      <Button {...btn(1717, 368, 26, 20)} color="white" caption="UNDO" onClick={() => replaceX32(undoRecall)} />
      <div className="x32-goframe" style={{ left: 1762, top: 355, width: 44, height: 32 }} />
      <Button {...btn(1784, 369, 30, 22)} color="white" aria="GO" onClick={() => replaceX32((x) => recallScene(x, x.ui.scene))} />
      <Print x={1770} y={390} w={30} size={6}>GO</Print>
      <View cx={1840} cy={382} page="scenes" aria="SCENES VIEW" />

      {/* ---- ASSIGN: three sets of 4 knobs and 8 buttons (assign.ts) ---- */}
      <Section x={1578} y={407} w={290} h={265} title="ASSIGN" />
      {assignKnobs(s, ui.assignSet).map((k, i) => (
        <div key={i}>
          <Knob x={1622 + i * 69.5} y={437} value={k.value} min={k.min} max={k.max} step={k.step} aria={`ASSIGN ${i + 1}`} onChange={k.name ? (v) => editX32((d) => k.set(d, v)) : undefined} />
          <Print x={1614 + i * 69.5} y={460} w={16} size={6}>{i + 1}</Print>
          <div className="x32-assign-lcd" style={{ left: 1601 + i * 69.5, top: 482 }}>
            <div>{k.name}</div><div style={{ textAlign: 'right' }}>{k.text}</div><div>{assignButtons(s, ui.assignSet)[i].name}</div>
          </div>
          <Print x={1588 + i * 69.5} y={482} w={12} size={5.5} className="x32-tiny">{[5, 6, 7, 8][i]}<br /><br />{[9, 10, 11, 12][i]}</Print>
        </div>
      ))}
      {assignButtons(s, ui.assignSet).map((b, i) => {
        const target = s.assign.buttons[ui.assignSet * 8 + i]
        const usb = usbButton(target)
        return <AssignBtn key={i} i={i} lit={usb ? usb.lit : b.on} onClick={usb ? usb.press : () => editX32(b.press)} />
      })}
      <div className="x32-setline" style={{ left: 1680, top: 628, width: 140 }} />
      <Print x={1625} y={624} w={20} size={6}>SET</Print>
      {['A', 'B', 'C'].map((t, i) => <Button key={t} {...btn(1673 + i * 71, 629, 16, 13)} color="red" lit={ui.assignSet === i} caption={t} aria={`SET ${t}`} onClick={() => setUi((u) => void (u.assignSet = i))} />)}
      <View cx={1878} cy={655} page="assign" aria="ASSIGN VIEW" />

      {/* ---- MUTE GROUPS ---- */}
      <Section x={1606} y={676} w={134} h={168} title="MUTE GROUPS" />
      {s.muteGroups.map((on, i) => (
        <Button key={i} {...btn(1646 + (i % 2) * 52, 714 + Math.floor(i / 2) * 41, 26, 20)} color="red" lit={muteEdit ? groupPicked === i : on} caption={String(i + 1)} aria={`MUTE GROUP ${i + 1}`}
          onClick={() => (muteEdit ? setGroupPicked(groupPicked === i ? null : i) : editX32((d) => void (d.muteGroups[i] = !d.muteGroups[i])))} />
      ))}
      <div className="x32-palm" style={{ left: 1742, top: 676, width: 186, height: 316 }}>
        <div className="x32-palm-pad" />
      </div>
      {/* the logo pressed into the palm rest */}
      <svg className="x32-logos" width={2000} height={1010} viewBox="0 0 2000 1010" aria-hidden>
        <g transform="translate(1838 826) rotate(-6) scale(1.75 1.65) translate(-256 -70)">
          <path d={BEHRINGER_TOP} className="x32-palm-logo" />
        </g>
      </svg>
      {[200, 400, 600, 800, 1000, 1200, 1400].map((x) => <div key={x} className="x32-screw" style={{ left: x, top: 868 }} />)}
    </div>
  )
}

function PreMeter({ s }: { s: X32State }) {
  const k = stripIndex(s.ui.selected)
  const level = useLevel((m) => (k >= 0 ? m.stripIn[k] : undefined))
  return (
    <>
      <div className="x32-meterslot" style={{ left: 310, top: 113, width: 9, height: 62 }} />
      {['CLIP', '-3', '-6', '-9', '-12', '-18', '-30', 'SIG'].map((l, i) => (
        <div key={l}>
          <div className={`x32-led x32-led-${i === 0 ? 'red' : i < 3 ? 'amber' : 'green'}${level >= PRE_MARKS[i] ? ' is-on' : ''}`} style={{ left: 312, top: 115 + i * 7.3 }} />
          <div className="x32-print x32-tiny" style={{ left: 322, top: 113.5 + i * 7.3, width: 24, textAlign: 'left' }}>{l}</div>
        </div>
      ))}
      <Print x={300} y={178} w={60} size={6.5}>LEVEL / dB</Print>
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
      <div className="x32-meterslot" style={{ left: 297, top: 228, width: 9, height: 52 }} />
      <Print x={309} y={224} w={30} size={5.5} align="left" className="x32-tiny">COMP</Print>
      {[2, 4, 6, 10, 18, 30].map((l, i) => (
        <div key={l}>
          <div className={`x32-led x32-led-${i < 2 ? 'amber' : 'red'}${g >= l ? ' is-on' : ''}`} style={{ left: 299, top: 232 + i * 7 }} />
          <div className="x32-print x32-tiny" style={{ left: 309, top: 230.5 + i * 7, width: 20, textAlign: 'left' }}>{l}</div>
        </div>
      ))}
      <div className={`x32-led x32-led-green${Number.isFinite(gate) && gate < -1 ? ' is-on' : ''}`} style={{ left: 299, top: 275 }} />
      <Print x={268} y={274} w={30} size={6}>GATE</Print>
      <Print x={300} y={283} w={44} size={6.5}>GR / dB</Print>
    </>
  )
}

const MAIN_MARKS = [0, -1, -2, -3, -4, -6, -8, -10, -12, -15, -18, -21, -24, -27, -30, -33, -36, -39, -42, -45, -48, -51, -54, -57]
const MAIN_LABELS = ['CLIP', '-1', '-2', '-3', '-4', '-6', '-8', '-10', '-12', '-15', '-18', '-21', '-24', '-27', '-30', '-33', '-36', '-39', '-42', '-45', '-48', '-51', '-54', '-57']

function MainMeters() {
  const l = useLevel((m) => m.main[0])
  const r = useLevel((m) => m.main[1])
  const c = useLevel((m) => m.nodes[66])
  const bar = (x: number, level: number) => MAIN_MARKS.map((mk, i) => (
    <div key={i} className={`x32-mseg x32-mseg-${i === 0 ? 'red' : i < 9 ? 'amber' : 'green'}${level >= mk ? ' is-on' : ''}`} style={{ left: x, top: 40 + i * 6 }} />
  ))
  return (
    <>
      {bar(1405, c)}
      {MAIN_LABELS.map((t, i) => <div key={t} className="x32-print x32-micro" style={{ left: 1416, top: 38.5 + i * 6, width: 20, textAlign: 'center' }}>{t}</div>)}
      {bar(1443, l)}
      {bar(1462, r)}
      <Print x={1396} y={186} w={30} size={5.5}>M/C<br />SOLO</Print>
      <Print x={1436} y={186} w={20} size={6}>L</Print>
      <Print x={1455} y={186} w={20} size={6}>R</Print>
    </>
  )
}

function MainStripMeter({ cx }: { cx: number }) {
  const l = useLevel((m) => m.main[0])
  return (
    <>
      <div className={`x32-led x32-led-amber${l > -60 ? '' : ''}`} style={{ left: cx - 12, top: 383 }} />
      <Print x={cx - 4} y={381.5} w={24} size={5.5} align="left" className="x32-tiny">COMP</Print>
    </>
  )
}

/** An ASSIGN button (5-12). */
function AssignBtn({ i, lit, onClick }: { i: number; lit: boolean; onClick: () => void }) {
  return <Button {...btn(1633 + (i % 4) * 69.5, 541 + Math.floor(i / 4) * 41, 26, 20)} color="amber" lit={lit} caption={String(i + 5)} aria={`ASSIGN ${i + 5}`} onClick={onClick} />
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
  return <div className={`x32-usbled${st === 'play' || st === 'rec' ? ' is-on' : ''}${st === 'rec' ? ' is-rec' : ''}`} style={{ left: 918, top: 82 }} />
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
  const open = !!s.ui.nameEdit && s.ui.page === 'setup' && s.ui.tab === SETUP_TAB.scribble
  useEffect(() => {
    if (!open) return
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
        const x = ne && namedOf(d as X32State, SCRIBBLE[d.ui.row] ?? 'ch1')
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
        <Encoder key={i} x={1108 + i * 55.4} y={240} size={40} aria={`ENCODER ${i + 1}`}
          onTurn={e.turn ? (n) => editX32((d) => e.turn!(d, n)) : e.spin}
          onPush={e.push ? () => editX32((d) => e.push!(d)) : e.act ? () => replaceX32(e.act!) : e.run} />
      ))}
    </>
  )
}
