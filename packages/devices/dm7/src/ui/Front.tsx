// The DM7's front (OM p14, RM p34-36), drawn and fully working: panel/Body.tsx draws the console as Yamaha's
// front photo shows it, panel/controls.tsx the parts that move (keys, fader caps, knobs); here they get their
// places and jobs, with the three live touch screens (Screens.tsx).

import { useRef, useState, useSyncExternalStore, type ComponentProps, type CSSProperties } from 'react'
import { produce, type Draft } from 'immer'
import { dm7Live } from '../live'
import { syncChPairs, selTempLink, syncLinks, syncTempLink, togglePair } from '../model/chjob'
import { syncPairs } from '../model/pairs'
import { cuedCh, cuedOut, faderReleasesCue, toggleCueChannel, toggleCueOut } from '../model/cue'
import { TEMPOS, tapTempo } from '../model/rack'
import { autoSelect, bankSelect, onState, pressOn, settle, touchSelect } from '../model/pref'
import { afterEdit } from './recall'
import { enforce } from '../model/users'
import { keepHa } from '../model/danteNet'
import { takeApplied } from '../model/scenes'
import { useBlink } from './blink'
import { dawOf, pressDcaDaw } from '../model/dawRemote'
import { closeRoll, pressRoll, rolledOn, scrollRoll } from '../model/rollOut'
import { bankOf, pressBank, pressEncoderMode, pressHome, pressSendsOnFader, stepScene, turnBayEncoder, viewOf, type Bay } from '../model/panel'
import { EncoderModeScreen, SendsOnFaderScreen } from './screen/PanelPages'
import { DM7_CANVAS as C } from '../layout'
import { OFF_DB, createDm7State, type Dm7State } from '../model/state'
import { LockScreen, OverviewScreen, TopLayer, SCREEN_H, SCREEN_W, SelectedScreen, UTIL_H, UTIL_W, UtilityScreen } from './Screens'
import { assignAssist } from '../model/assist'
import { turnTt } from './screen/touch'
import { Body } from './panel/Body'
import { ControlDefs, Fader, Key, Knob } from './panel/controls'
import { CENTRE, COL_L, COL_R, COL_Y, GLASS, leanAt, LEFT, onGlass, px, RIGHT, ROW, SEC_L, SEC_R, u, wx, type SectionGeo } from './panel/geo'

export { faderDb, faderY } from './panel/scale'

export interface Dm7FrontProps {
  label: string
  state?: Dm7State
  onStateChange?: (state: Dm7State) => void
}

interface StripModel { selected: boolean; on: boolean; blink?: boolean; db: number; cued: boolean; select?: () => void; ch?: number; toggleOn: () => void; touch?: () => void; cue?: () => void; setDb: (db: number) => void; turn?: (n: number) => void }

/** GENERAL › Brightness and Contrast of the panel (RM p.94), read by dm7.css. */
const lightVars = ({ setup: { lights: l } }: Dm7State) => ({ '--dm7-panel': `${Math.round((l.panel / 15) * 100)}%`, '--dm7-lcd': 1 - (l.lcd / 15) * (0.55 + 0.45 * Math.min(1, l.contrast / 10)), '--dm7-bar': (l.bar / 15) * (l.lcd / 15) }) as CSSProperties

export function Dm7Front({ label, state: given, onStateChange }: Dm7FrontProps) {
  const [own, setOwn] = useState(createDm7State)
  const [shift, setShift] = useState(false)
  /** The channel whose [SEL] is held down (CHANNEL PAIR shortcut). */
  const selHeld = useRef<number | null>(null)
  const state = given ?? own
  // the latest state, also for edits that come later (scene fades) or twice before a render
  const latest = useRef(state)
  latest.current = state
  const commit = (next: Dm7State) => {
    latest.current = next
    if (!given) setOwn(next)
    onStateChange?.(next)
    afterEdit(next, (fn) => set(produce(latest.current, fn), true))
  }
  /** `free`: the console's own doing (a scene's fade), which no user level stops. */
  const set = (edited: Dm7State, free = false) => {
    const linked = syncPairs(latest.current, syncChPairs(latest.current, syncTempLink(latest.current, syncLinks(latest.current, edited))))
    const next = produce(linked, (d) => {
      settle(latest.current, d)
      faderReleasesCue(latest.current, d)
    })
    const recalled = takeApplied()
    commit(free ? next : keepHa(latest.current, enforce(latest.current, next, recalled)))
  }
  const edit = (fn: (d: Draft<Dm7State>) => void) => set(produce(latest.current, fn))
  // Rio UNIT IDs on the Dante network, for what the PATCH screen names (DANTE n or OMNI n)
  const units = useSyncExternalStore(dm7Live.subscribe, () => dm7Live.getState().units)
  const ui = state.ui

  /** What a strip of the left (0) or centre (1) bay controls under the current FADER BANK. */
  const strip = (bay: Bay, i: number): StripModel => {
    const bank = bankOf(state, bay)
    const daw = bank === 2 ? dawOf(state, bay) : -1
    const roll = rolledOn(state, bay)
    if (roll && roll[i] === undefined) return { selected: false, select: () => {}, cued: false, cue: () => {}, on: false, db: OFF_DB, toggleOn: () => {}, setDb: () => {} }
    if (!roll && daw >= 0) {
      // DAW REMOTE: the strip is a DAW track (fader, mute on [ON], solo on [CUE])
      const n = daw + i
      const t = state.daw.tracks[n]
      return {
        selected: false, select: () => {}, on: !t.mute, db: t.fader, cued: t.solo,
        cue: () => edit((d) => { d.daw.tracks[n].solo = !t.solo }),
        toggleOn: () => edit((d) => { d.daw.tracks[n].mute = !t.mute }),
        setDb: (db) => edit((d) => { d.daw.tracks[n].fader = Math.min(6, db) }),
      }
    }
    if (!roll && (bank === 1 || bank === 2)) {
      const n = bay * 12 + i
      const list = bank === 1 ? 'mixes' : 'dcas'
      const b = state[list][n]
      const cueId = `${bank === 1 ? 'mix' : 'dca'} ${n + 1}`
      return {
        selected: ui.selOut === cueId, select: () => edit((d) => { d.ui.selOut = cueId; d.ui.selTap++; if (bank === 2) pressRoll(d, bay, n) }),
        turn: bank === 2 ? (t) => edit((d) => scrollRoll(d, n, t)) : undefined,
        on: !b.mute, db: b.fader, cued: cuedOut(state, cueId),
        cue: () => edit((d) => toggleCueOut(d, cueId)),
        toggleOn: () => edit((d) => { d[list][n].mute = !d[list][n].mute; autoSelect(d, cueId) }),
        setDb: (db) => edit((d) => { d[list][n].fader = db; autoSelect(d, cueId) }),
        touch: () => edit((d) => touchSelect(d, cueId)),
      }
    }
    const ch = roll ? roll[i] : Math.min(119, 12 * (bay ? ui.layerC : ui.layerL) + i)
    const c = state.channels[ch]
    const sof = ui.sof >= 0 ? c.sends[ui.sof] : null
    return {
      selected: !ui.selOut && ui.selected === ch, cued: cuedCh(state, ch),
      on: onState(state, ch) === 'on', blink: onState(state, ch) === 'blink', db: sof ? sof.level : c.fader,
      ch,
      select: () => {
        // [SEL] held on a channel, [SEL] of its neighbour pressed: CHANNEL PAIR (made or undone)
        const h = selHeld.current
        if (h !== null && h !== ch) return edit((d) => { if (!togglePair(d, h, ch)) { d.ui.selected = ch; d.ui.selOut = '' } })
        edit((d) => {
          // [SHIFT] + [SEL]: temporary link (RM p.342); a plain [SEL] ends it
          selTempLink(d, ch, shift)
          d.ui.selected = ch
          d.ui.selOut = ''
          d.ui.selTap++
          // ASSIST › HA with Set by SEL on: [SEL] assigns or releases the channel (RM ASSIST screen)
          if (d.assist.bySel && d.ui.util === 'assist') assignAssist(d, ch)
        })
      },
      cue: () => edit((d) => toggleCueChannel(d, ch)),
      toggleOn: () => edit((d) => { pressOn(d, ch); autoSelect(d, `ch ${ch + 1}`) }),
      setDb: (db) => edit((d) => { if (sof) d.channels[ch].sends[ui.sof].level = db; else d.channels[ch].fader = db; autoSelect(d, `ch ${ch + 1}`) }),
      touch: () => edit((d) => touchSelect(d, `ch ${ch + 1}`)),
      turn: (n) => edit((d) => turnBayEncoder(d, ch, n, turnTt)),
    }
  }
  // Main section A-D. RM Part Names (Main Section): "By default, STEREO A and STEREO B are assigned to channel C and D";
  // Yamaha does not publish A and B's factory assignment (RM, OM, Special Key Commands List V1.6), so A = MIX 1, B = MONITOR stay.
  const main = (id: 'mix 1' | 'st' | 'mono'): StripModel => {
    const of = (x: Dm7State | Draft<Dm7State>) => (id === 'mix 1' ? x.mixes[0] : id === 'st' ? x.stereo : x.mono)
    return {
      selected: ui.selOut === id, select: () => edit((d) => { d.ui.selOut = id; d.ui.selTap++ }), cued: cuedOut(state, id), cue: () => edit((d) => toggleCueOut(d, id)), on: !of(state).mute, db: of(state).fader,
      toggleOn: () => edit((d) => { of(d).mute = !of(d).mute; autoSelect(d, id) }), setDb: (db) => edit((d) => { of(d).fader = db; autoSelect(d, id) }), touch: () => edit((d) => touchSelect(d, id)),
    }
  }
  const right: StripModel[] = [
    main('mix 1'),
    { selected: false, cued: cuedOut(state, 'mon'), cue: () => edit((d) => toggleCueOut(d, 'mon')), on: state.monitor.out, db: state.monitor.level, toggleOn: () => edit((d) => { d.monitor.out = !d.monitor.out }), setDb: (db) => edit((d) => { d.monitor.level = Math.min(10, db) }) },
    main('st'),
    main('mono'),
  ]

  const drawStrip = (id: string, xb: number, m: StripModel) => (
    <g key={id}>
      <Knob id={id} x={px(xb, ROW.knob)} y={ROW.knob} onTurn={(n) => m.turn?.(n)} />
      <Key id={`sel-${id}`} x={px(xb, ROW.sel)} y={ROW.sel} m={leanAt(xb)} kind="sel" on={m.selected} onClick={m.select}
        onDown={m.ch === undefined ? undefined : () => { if (selHeld.current === null) selHeld.current = m.ch! }}
        onUp={m.ch === undefined ? undefined : () => { if (selHeld.current === m.ch) selHeld.current = null }} />
      <Key id={`cue-${id}`} x={px(xb, ROW.cue)} y={ROW.cue} m={leanAt(xb)} kind="cue" on={m.cued} onClick={m.cue} />
      {m.blink
        ? <BlinkingKey id={`on-${id}`} x={px(xb, ROW.on)} y={ROW.on} m={leanAt(xb)} kind="on" onClick={m.toggleOn} />
        : <Key id={`on-${id}`} x={px(xb, ROW.on)} y={ROW.on} m={leanAt(xb)} kind="on" on={m.on} onClick={m.toggleOn} />}
      <Fader id={id} xb={xb} db={m.db} onChange={m.setDb} onTouch={m.touch} red={id.startsWith('r-')} />
    </g>
  )

  /** The keys beside a bay's screen (Reference Manual, top panel b-e); side 'l' is bay L, 'r' bay C. */
  const bankKeys = (x: number, side: 'l' | 'r') => {
    const bay: Bay = side === 'l' ? 0 : 1
    const sq = (name: string, y: number, on: boolean, onClick: () => void) => (
      <Key key={name} id={name.startsWith('bank') ? name : `${name}-${side}`} x={wx(x, y)} y={y} kind="sq" on={on} onClick={onClick} />
    )
    return (
      <g>
        {sq('home', COL_Y.home, false, () => edit((d) => pressHome(d, bay)))}
        {(['in', 'out', 'dca', 'custom'] as const).map((b, k) =>
          sq(`bank-${side}-${b}`, COL_Y[b], bankOf(state, bay) === k && !rolledOn(state, bay), () => edit((d) => (k === 2 ? pressDcaDaw(d, bay) : pressBank(d, bay, k)))),
        )}
        {sq('sof', COL_Y.sof, ui.sof >= 0, () => edit((d) => pressSendsOnFader(d, bay)))}
        {sq('encoder', COL_Y.encoder, ui.encScreen === bay, () => edit((d) => pressEncoderMode(d, bay)))}
      </g>
    )
  }

  const dk = (id: string, x: number, y: number, on: boolean, onClick?: () => void, onDown?: () => void, onUp?: () => void) => (
    <Key key={id} id={id} x={x} y={y} m={leanAt(u(x, y))} kind="dk" on={on} onClick={onClick} onDown={onDown} onUp={onUp} />
  )
  /** USER DEFINED KEYS 1-6 of the centre section: IN 1-12, 13-24, 25-36, 37-48, 49-60 and 61-120 (pages 12 on per press). */
  const layerKey = (k: number) => edit((d) => {
    closeRoll(d)
    if (k % 2 || k === 5) d.ui.bankC = 0
    else d.ui.bank = 0
    if (k === 5) d.ui.layerC = ui.layerC >= 5 && ui.layerC < 9 ? ui.layerC + 1 : 5
    else if (k % 2) d.ui.layerC = k
    else d.ui.layerL = k
    bankSelect(d, 0, k % 2 || k === 5 ? d.ui.layerC : d.ui.layerL)
  })
  const layerOn = (k: number) => !rolledOn(state, k % 2 || k === 5 ? 1 : 0) && bankOf(state, k % 2 || k === 5 ? 1 : 0) === 0 && (k === 5 ? ui.layerC >= 5 : (k % 2 ? ui.layerC : ui.layerL) === k)
  /** TOUCH AND TURN turns the screen field touched last (ui.tt; gain by default). */
  const ttTurn = (n: number) => edit((d) => turnTt(d, n))

  /** SENDS ON FADER or ENCODER MODE over a bay's screen. */
  const overlay = (bay: Bay) => {
    if (ui.sofScreen === bay) return <SendsOnFaderScreen s={state} bay={bay} edit={edit} />
    if (ui.encScreen === bay) return <EncoderModeScreen s={state} edit={edit} onClose={() => edit((d) => { d.ui.encScreen = -1 })} />
    return null
  }

  /** Places of the six USER DEFINED KEYS of a centre section. */
  const udk = (g: SectionGeo, k: number): [number, number] => [g.disp[k >> 1].keys[k % 2], g.disp[k >> 1].keyY]
  const tt = (id: string, g: SectionGeo) => <Knob id={id} x={g.tt} y={528} chrome onTurn={ttTurn} />

  return (
    <svg className={`dm7-root${state.pref.assist && state.setup.lights.panel < 8 ? ' is-assist' : ''}`} style={lightVars(state)} width={C.width} height={C.height} viewBox={`0 0 ${C.width} ${C.height}`} role="img" aria-label={`${label} · DM7`}>
      <ControlDefs />
      <Body tap={ui.udkTap} />
      {LEFT.map((xb, i) => drawStrip(`l-${i + 1}`, xb, strip(0, i)))}
      {CENTRE.map((xb, i) => drawStrip(`c-${i + 1}`, xb, strip(1, i)))}
      {RIGHT.map((xb, i) => drawStrip(`r-${i + 1}`, xb, right[i]))}
      {bankKeys(COL_L, 'l')}
      {bankKeys(COL_R, 'r')}
      {/* centre section: TOUCH AND TURN, SHIFT, USER DEFINED KEYS (layers 1-12 … 61-120) */}
      {tt('tt-l', SEC_L)}
      {dk('shift-l', SEC_L.shift, 565, shift, undefined, () => setShift(true), () => setShift(false))}
      {dk('udkbank-l', SEC_L.bankKey, 596.8, true)}
      {[0, 1, 2, 3, 4, 5].map((k) => dk(`udk-l-${k + 1}`, ...udk(SEC_L, k), layerOn(k), () => layerKey(k)))}
      {/* right section: user keys as on the photo (SENDS ON FADER MIX 1/2, TALKBACK, MUTE 1, SCENE DEC/INC) */}
      {tt('tt-r', SEC_R)}
      {dk('shift-r', SEC_R.shift, 565, shift, undefined, () => setShift(true), () => setShift(false))}
      {dk('udkbank-r', SEC_R.bankKey, 596.8, ui.udkTap, () => edit((d) => { d.ui.udkTap = !d.ui.udkTap }))}
      {ui.udkTap ? [0, 1, 2, 3, 4, 5].map((k) => dk(`udk-r-${k + 1}`, ...udk(SEC_R, k), false, undefined, k < TEMPOS ? () => edit((d) => tapTempo(d, k)) : undefined)) : [
        dk('udk-r-1', ...udk(SEC_R, 0), ui.sof === 0, () => edit((d) => { d.ui.sof = d.ui.sof === 0 ? -1 : 0 })),
        dk('udk-r-2', ...udk(SEC_R, 1), ui.sof === 1, () => edit((d) => { d.ui.sof = d.ui.sof === 1 ? -1 : 1 })),
        dk('udk-r-3', ...udk(SEC_R, 2), ui.talkback, () => edit((d) => { d.ui.talkback = !d.ui.talkback })),
        dk('udk-r-4', ...udk(SEC_R, 3), state.muteGroups[0], () => edit((d) => { d.muteGroups[0] = !d.muteGroups[0] })),
        dk('udk-r-5', ...udk(SEC_R, 4), false, () => edit((d) => stepScene(d, -1))),
        dk('udk-r-6', ...udk(SEC_R, 5), false, () => edit((d) => stepScene(d, 1))),
      ]}
      {/* [HOME] toggles each bay's screen between OVERVIEW and SELECTED CHANNEL VIEW (the menus stay on bay C) */}
      <g transform={onGlass(GLASS.l, SCREEN_W, SCREEN_H)}>
        {viewOf(state, 0) === 'selected'
          ? <SelectedScreen x={0} y={0} bay={0} state={state} units={units} edit={edit} />
          : <OverviewScreen x={0} y={0} bay={0} state={state} edit={edit} />}
        {overlay(0)}
      </g>
      <g transform={onGlass(GLASS.c, SCREEN_W, SCREEN_H)}>
        {viewOf(state, 1) === 'overview'
          ? <OverviewScreen x={0} y={0} bay={1} state={state} edit={edit} />
          : <SelectedScreen x={0} y={0} bay={1} menus state={state} units={units} edit={edit} />}
        {overlay(1)}
      </g>
      <g transform={onGlass(GLASS.r, UTIL_W, UTIL_H)}><UtilityScreen x={0} y={0} state={state} edit={edit} shift={shift} /></g>
      {state.setup.locked && <rect width={C.width} height={C.height} className="dm7-s-hitbox" data-wheel="" data-locked />}
      {state.setup.locked && ([[GLASS.l, SCREEN_W, SCREEN_H], [GLASS.c, SCREEN_W, SCREEN_H], [GLASS.r, UTIL_W, UTIL_H]] as const).map(([g, w, h], k) => <g key={k} transform={onGlass(g, w, h)}><LockScreen w={w} h={h} edit={edit} /></g>)}
      <g transform={onGlass(GLASS.c, SCREEN_W, SCREEN_H)}><TopLayer s={state} edit={edit} /></g>
    </svg>
  )
}

/** An [ON] key whose channel is silenced by a mute group or a DCA: its lamp flashes (RM Using DCAs, step 5). */
function BlinkingKey(props: Omit<ComponentProps<typeof Key>, 'on'>) {
  return <Key {...props} on={useBlink(true)} />
}
