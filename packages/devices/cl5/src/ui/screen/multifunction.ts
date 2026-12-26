// Multifunction knobs 1-8 under the touch screen (OM p13, p18; RM p12).

import { syncAgDg } from '../../model/gainComp'
import { eightChannels, newEightMemory } from './eightGroup'
import { stripChannels } from '../../model/banks'
import { INPUT_IDS, isInput } from '../../model/ids'
import { OUT_PORT_GAIN_MAX, OUT_PORT_GAIN_MIN, OUTPUT_PORT_PAGES } from '../../model/patch'
import { clamp } from '../../model/fader'
import { HA_GAIN_MAX, HA_GAIN_MIN } from '../../model/headamp'
import { produce } from 'immer'
import { centralogicStrips } from '../../model/surface'
import { useStore } from '../store'
import { turnChannels, type ParamKey } from '../params'
import { isFixedDest, isStereoDest, sendKnobKey, sendSlot } from '../../model/buses'
import { toStereo8, toStereoGrid } from './popups/toStereoChannels'
import { hasDirectOut, insert1, insert8 } from './popups/insertChannels'
import { turnDimmer } from '../../model/groups'
import { turnDelay } from '../../model/delay'
import { knobTurner } from './knobFocus'
import { knobWithHeldKey } from '../userKeys'
import { libOf, moveLibSel } from './popups/libraryActions'
import { turnFadeTime, turnOffset } from '../../model/scene'
import { columns, KEY_FUNCTIONS, KNOB_FUNCTIONS, stepAssign } from '../../model/userSetup'
import { ENCODER_FUNCTIONS } from '../../model/userSetupData'

/**
 * OVERVIEW focus keys use input-style send indexes (0-23 MIX, 24-31 MATRIX),
 * so the same row works for input and output channels.
 */
export function resolveFocus(focus: string, channelId: string): ParamKey | undefined {
  const m = /^send:(\d+)$/.exec(focus)
  if (!m) return focus as ParamKey
  // Level, or the pair's pan on the left knob of a STEREO pair; FIXED buses have no level (RM p37-38)
  return sendKnobKey(useStore.getState().console.buses, channelId, Number(m[1])) ?? undefined
}

/** The Centralogic knobs drive a list or a scene number now: one row per wheel notch. */
export function listDriven(): boolean {
  const { surface } = useStore.getState()
  const p = surface.popup
  return !!libOf(p, surface.selected) || (surface.screen === 'SCENE' && !p) || (p?.kind === 'USER_SETUP' && !!p.assign) || p?.kind === 'GLOBAL_PASTE'
}

/** Turning knob i edits the on-screen knob row selected in column i of the OVERVIEW screen. */
export function turnMultifunction(i: number, detents: number, fine: boolean): void {
  const { surface } = useStore.getState()
  // An open library window: any multifunction knob moves the highlight (OM p25 step 4)
  if (libOf(surface.popup, surface.selected)) {
    moveLibSel(detents)
    return
  }
  // SCENE LIST: any multifunction knob is the SCENE SELECT knob; turned while pressed it selects a range (RM p88 7)
  if (surface.screen === 'SCENE' && !surface.popup) {
    useStore.getState().sceneSelect(detents, fine)
    return
  }
  // USER DEFINED KEY / KNOB / ENCODER SETUP: the knobs move the selection of the framed column. TODO(verify)
  if (surface.popup?.kind === 'USER_SETUP' && surface.popup.assign) {
    useStore.getState().editPopup((p) => {
      if (p.kind !== 'USER_SETUP' || !p.assign) return
      const a = p.assign
      a.x = stepAssign(a.what === 'key' ? KEY_FUNCTIONS : a.what === 'knob' ? KNOB_FUNCTIONS : null, ENCODER_FUNCTIONS, a.x, a.col, detents)
    })
    return
  }
  // FADE TIME window: the multifunction knobs set the fade time (RM p97 2). TODO(verify) which knobs
  if (surface.popup?.kind === 'SCENE_FADE') {
    useStore.getState().editPopup((p) => p.kind === 'SCENE_FADE' && void (p.time = turnFadeTime(p.time, detents, fine)))
    return
  }
  // GLOBAL PASTE: knobs 7 and 8 set the destination FROM and TO scenes (RM p93 step 5)
  if (surface.popup?.kind === 'GLOBAL_PASTE') {
    const clampN = (n: number) => Math.max(0, Math.min(300, n))
    if (i === 6) useStore.getState().editPopup((p) => p.kind === 'GLOBAL_PASTE' && void ((p.from = clampN(p.from + detents)), (p.to = Math.max(p.to, p.from))))
    if (i === 7) useStore.getState().editPopup((p) => p.kind === 'GLOBAL_PASTE' && void ((p.to = clampN(p.to + detents)), (p.from = Math.min(p.to, p.from))))
    return
  }
  // SONG SELECT: multifunction knob 8 sets the OFFSET (RM p100 7)
  if (surface.popup?.kind === 'SONG_SELECT') {
    if (i === 7) useStore.getState().editPopup((p) => p.kind === 'SONG_SELECT' && void (p.offset = turnOffset(p.offset, detents)))
    return
  }
  if (surface.popup?.kind === 'OUTPUT_PORT') {
    turnOutputPort(surface.popup.page, i, surface.overviewFocus, detents, fine)
    return
  }
  if (surface.popup?.kind === 'GROUP_ASSIGN') {
    // MUTE GROUP DIMMER: knob i turns the dimmer of mute group i (RM p71)
    if (surface.overviewFocus === 'mg:dim') useStore.getState().editConsole((c) => void (c.muteGroups[i].dimmer = turnDimmer(c.muteGroups[i].dimmer, detents)))
    return
  }
  if (surface.popup?.kind === 'INSERT_DO') {
    turnInsert(i, surface.overviewFocus, detents, fine)
    return
  }
  if (surface.popup?.kind === 'TO_STEREO') {
    turnToStereo(surface.popup.tab, i, surface.overviewFocus, detents, fine)
    return
  }
  if (surface.popup?.kind === 'SEND') {
    turnSend(surface.popup.dest, i, surface.overviewFocus, detents, fine)
    return
  }
  if (surface.popup?.kind === 'INPUT_DELAY') {
    turnInputDelay(i, surface.overviewFocus, detents, fine)
    return
  }
  // MONITOR screen and windows: the pressed knob follows the multifunction knobs (RM p104-117). TODO(verify): column mapping
  if (surface.overviewFocus === 'mon') {
    knobTurner('mon', surface.focusKnob)?.(detents, fine)
    return
  }
  if (surface.popup?.kind === 'EQ' || surface.popup?.kind === 'DYNAMICS' || surface.popup?.kind === 'EFFECT_EDIT' || surface.popup?.kind === 'PEQ_EDIT' || surface.popup?.kind === 'PREMIUM_EDIT' || surface.popup?.kind === 'AUTOMIXER_EDIT') {
    turnRegistered(i, detents, fine)
    return
  }
  if (surface.popup?.kind === 'GAIN_PATCH') {
    turnGainPatch(surface.popup.tab, i, surface.overviewFocus, detents, fine)
    return
  }
  // RECORDER GAIN knobs and NUENDO LIVE SETUP IP knobs: the touched knob. TODO(verify) which multifunction knob
  if ((surface.screen === 'RECORDER' && !surface.popup) || surface.popup?.kind === 'NUENDO_SETUP') {
    knobTurner(surface.overviewFocus, surface.focusKnob)?.(detents, fine)
    return
  }
  // SURROUND PAN 1ch: multifunction knobs 1-4 turn LR, FR, DIV, LFE. TODO(verify)
  if (surface.popup?.kind === 'SURROUND_PAN') {
    knobTurner('surpan', `surpan@${i}`)?.(detents, fine)
    return
  }
  // EXTERNAL HA window: multifunction knob n turns knob n of the touched row (RM p164 3, 4)
  if (surface.popup?.kind === 'EXHA_EDIT') {
    knobTurner(surface.overviewFocus, `${surface.overviewFocus}@${i}`)?.(detents, fine)
    return
  }
  // DANTE SETUP select windows: the touched knob (RM p232-234: TOUCH AND TURN). TODO(verify) which multifunction knob
  if (surface.popup?.kind === 'DANTE_SETUP') {
    knobTurner(surface.overviewFocus, surface.focusKnob)?.(detents, fine)
    return
  }
  // DATE/TIME (knobs 1-6, RM p225 step 4), NETWORK (the touched address row, RM p226 step 3), SETUP brightness (RM p224 step 3)
  if (surface.popup?.kind === 'DATE_TIME' || surface.popup?.kind === 'NETWORK' || surface.popup?.kind === 'MIDI_GPI' || (!surface.popup && surface.screen === 'SETUP')) {
    knobTurner(surface.overviewFocus, `${surface.overviewFocus}@${i}`)?.(detents, fine)
    return
  }
  if (surface.popup) return
  const rio = surface.overviewFocus && /^rio:(\d)$/.exec(surface.overviewFocus)
  if (surface.screen === 'IO_DEVICE' && rio) {
    // Rio page: knob i turns head amp i of the selected row
    const idx = Number(rio[1]) * 8 + i
    const dev = surface.io.device
    useStore.setState((st) => ({
      console: produce(st.console, (c) => {
        const ha = c.dante.ha[dev]?.[idx]
        if (ha) ha.gain = clamp(ha.gain + detents, HA_GAIN_MIN, HA_GAIN_MAX)
        syncAgDg(st.console, c)
      }),
    }))
    return
  }
  if (surface.screen !== 'OVERVIEW' || !surface.overviewFocus) return
  const target = centralogicStrips(surface.centralogic.overviewBank)[i]
  const ids = stripChannels(target)
  if (!ids.length) return
  const key = resolveFocus(surface.overviewFocus, ids[0])
  if (key) turnChannels(ids, key, detents, fine)
}

/**
 * TOUCH AND TURN (RM p204): the USER DEFINED knob with this function turns the knob with the
 * pink frame. Knobs that register a turn handler are turned directly; otherwise the knob's
 * column ("name@n") goes to the multifunction knob routing.
 */
export function touchAndTurn(detents: number, fine: boolean): void {
  // USER DEFINED knobs do not work in PREVIEW mode (RM p101)
  if (useStore.getState().preview) return
  const { overviewFocus, focusKnob } = useStore.getState().surface
  if (!overviewFocus || !focusKnob) return
  const turn = knobTurner(overviewFocus, focusKnob)
  if (turn) return turn(detents, fine)
  const col = /@(\d+)$/.exec(focusKnob)
  turnMultifunction(col ? Number(col[1]) : 0, detents, fine)
}

/** Multifunction knob i turns knob i of the assigned row, when its knobs registered columns ("name@i"). */
function turnRegistered(i: number, detents: number, fine: boolean): void {
  const { overviewFocus } = useStore.getState().surface
  knobTurner(overviewFocus, `${overviewFocus}@${i}`)?.(detents, fine)
}

/**
 * On the SELECTED CHANNEL VIEW screen, pressing a multifunction knob opens OVERVIEW (RM p12). On
 * OVERVIEW with SET DEFAULT VALUE / SET NOMINAL VALUE held, the knob's parameter of its column goes
 * to the default / nominal value (RM p202 "a knob in the Centralogic section").
 */
export function pressMultifunction(i: number): void {
  const { surface, showMix } = useStore.getState()
  // several lists on the screen: a press moves the frame to the next one (OM p19)
  if (surface.popup?.kind === 'USER_SETUP' && surface.popup.assign) {
    return useStore.getState().editPopup((p) => {
      const a = p.kind === 'USER_SETUP' ? p.assign : null
      if (!a || a.what === 'encoder') return
      const cols = columns(a.what === 'key' ? KEY_FUNCTIONS : KNOB_FUNCTIONS, a.x)
      const open = ([0, 1, 2] as const).filter((i) => cols[i].length)
      a.col = open[(open.indexOf(a.col) + 1) % open.length]
    })
  }
  if (surface.screen === 'OVERVIEW' && !surface.popup && surface.overviewFocus) {
    const ids = stripChannels(centralogicStrips(surface.centralogic.overviewBank)[i] ?? '')
    const key = ids.length ? resolveFocus(surface.overviewFocus, ids[0]) : undefined
    if (key && knobWithHeldKey(ids, key)) return
  }
  if (surface.screen === 'SELECTED_CHANNEL_VIEW') showMix('OVERVIEW')
}

/** OUTPUT PORT window: knob i edits the delay or gain of the i-th port on the page. */
function turnOutputPort(page: number, i: number, focus: string | null, detents: number, fine: boolean): void {
  const port = OUTPUT_PORT_PAGES[page].ports[i]
  if (!port || (focus !== 'op:delay' && focus !== 'op:gain')) return
  useStore.getState().editPatch((p) => {
    const st = p.outPort[port]
    if (focus === 'op:delay') st.delayMs = turnDelay(st.delayMs, detents, fine)
    else st.gain = clamp(Math.round((st.gain + detents * (fine ? 0.1 : 0.5)) * 10) / 10, OUT_PORT_GAIN_MIN, OUT_PORT_GAIN_MAX)
  })
}

/**
 * INSERT/DIRECT OUT window. DIRECT OUT 8ch: knob i turns the level of column i.
 * 1ch: the pressed knob (DIRECT OUT LEVEL or an INSERT IN head amp) follows any multifunction knob.
 */
function turnInsert(i: number, focus: string | null, detents: number, fine: boolean): void {
  const { surface } = useStore.getState()
  if (focus === 'do8') {
    const id = insert8()[i]
    if (id && hasDirectOut(id)) turnChannels([id], 'dolevel', detents, fine)
    return
  }
  const id = insert1()
  if (focus === 'do:level') {
    if (hasDirectOut(id)) turnChannels([id], 'dolevel', detents, fine)
    return
  }
  if (focus === 'ins:ha' && surface.focusKnob) {
    const port = useStore.getState().console.channels[id].insertIn[surface.focusKnob === 'ha2' ? 1 : 0]
    const m = port && /^OMNI(\d)$/.exec(port)
    if (!m) return
    const k = Number(m[1]) - 1
    useStore.getState().editConsole((c) => void (c.omniHa[k].gain = clamp(c.omniHa[k].gain + detents, HA_GAIN_MIN, HA_GAIN_MAX)))
  }
}

/**
 * TO STEREO/MONO window. 8ch: knob i turns the PAN or CSR of column i (RM p34).
 * Grid tabs: knob i turns channel i of the row of eight whose knob was pressed (RM p35).
 */
function turnToStereo(tab: string, i: number, focus: string | null, detents: number, fine: boolean): void {
  if (tab === '8ch' && (focus === 'ts:pan' || focus === 'ts:csr')) {
    const ids = toStereo8()[i]
    if (!ids) return
    if (focus === 'ts:csr' && !useStore.getState().console.channels[ids[0]].lcr) return
    turnChannels(ids, focus === 'ts:pan' ? 'pan' : 'csr', detents, fine)
    return
  }
  const m = focus && /^tsg:([\w-]+):(\d+)$/.exec(focus)
  if (tab === '8ch' || !m || m[1] !== tab) return
  const ids = toStereoGrid(tab as '1-48')[Number(m[2]) * 8 + i]
  if (ids) turnChannels(ids, 'pan', detents, fine)
}

/** MIX SEND / MATRIX SEND window: knob i turns the LEVEL or PAN of column i (RM p39). */
function turnSend(dest: number, i: number, focus: string | null, detents: number, fine: boolean): void {
  if (focus !== 'snd:level' && focus !== 'snd:pan') return
  const ids = stripChannels(centralogicStrips(useStore.getState().surface.centralogic.overviewBank)[i])
  const slot = ids[0] === undefined ? undefined : sendSlot(ids[0], dest)
  if (slot === undefined) return
  const { buses } = useStore.getState().console
  if (isFixedDest(buses, dest)) return
  if (focus === 'snd:pan' && !isStereoDest(buses, dest)) return
  turnChannels(ids, focus === 'snd:level' ? `send:${slot}` : `sendpan:${slot}`, detents, fine)
}

/** Eight input channels shown on the 8ch tab: the OVERVIEW bank, or the block of the selected channel. */
const eight = newEightMemory()
export function gainPatch8(): string[] {
  const { surface } = useStore.getState()
  const ov = centralogicStrips(surface.centralogic.overviewBank).flatMap((t) => stripChannels(t).slice(0, 1))
  return eightChannels(eight, INPUT_IDS, surface.selected, JSON.stringify(surface.centralogic.overviewBank), ov.length && ov.every(isInput) ? ov : [])
}


/**
 * GAIN/PATCH window. 8ch/1ch: knob i turns column i's selected row (A.GAIN or D.GAIN).
 * CH 1-48 / 49-72: the knob pressed on screen is turned by the multifunction knobs (RM p32).
 */
function turnGainPatch(tab: string, i: number, focus: string | null, detents: number, fine: boolean): void {
  if (!focus) return
  let id: string | undefined
  let which: string
  const m = /^gpc:([ad]):(.+)$/.exec(focus)
  if (m) {
    which = m[1]
    id = m[2]
  } else if (focus === 'gp8:a' || focus === 'gp8:d') {
    which = focus.slice(-1)
    const { selected } = useStore.getState().surface
    id = tab === '1ch' ? (i === 0 ? (isInput(selected) ? selected : 'CH1') : undefined) : gainPatch8()[i]
  } else return
  if (!id) return
  turnChannels([id], which === 'a' ? 'gain' : 'dgain', detents, fine)
}

/**
 * INPUT DELAY window. 8ch: knob i turns the delay of column i (RM p41).
 * CH 1-48 / 49-72: the pressed knob follows the multifunction knobs (RM p42).
 */
function turnInputDelay(i: number, focus: string | null, detents: number, fine: boolean): void {
  let id: string | undefined
  if (focus === 'dl8') id = gainPatch8()[i]
  else if (focus?.startsWith('dlc:')) id = focus.slice(4)
  if (id) useStore.getState().editChannels([id], (ch) => void (ch.delay.ms = turnDelay(ch.delay.ms, detents, fine)))
}
