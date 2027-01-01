// The keys beside each bay's touch screen and the bay encoders, as the DM7 Reference Manual's top panel
// (Part Names & Functions › Top Panel, Basic Operations on the Top Panel, SENDS ON FADER Mode):
// [HOME] toggles that bay's screen between OVERVIEW and SELECTED CHANNEL VIEW; [FADER BANK] IN / OUT /
// DCA / CUSTOM switches that bay's faders (each bay has its own); [SENDS ON FADER] turns the mode on and
// shows the SENDS ON FADER screen, where the MIX bus select buttons pick the bus (the selected one pressed
// again cues it) and the key or × turns the mode off; [ENCODER MODE] shows the screen that switches the bay
// encoders between Screen Encoder and Channel Encoder (GAIN, D.GAIN, PAN here).
import type { Draft } from 'immer'
import type { Dm7State } from './state'
import { GAIN_MAX, GAIN_MIN } from './state'
import { cuedOut, toggleCueOut } from './cue'
import { bankSelect } from './pref'
import { closeRoll } from './rollOut'
import { SCENE_MAX } from './scenes'

export type Bay = 0 | 1

/** The FADER BANK of a bay: 0 IN, 1 OUT, 2 DCA/DAW, 3 CUSTOM. */
export const bankOf = (s: Dm7State, bay: Bay) => (bay ? s.ui.bankC : s.ui.bank)
/** What a bay's screen shows: 'overview' or 'selected' (SELECTED CHANNEL VIEW). */
export const viewOf = (s: Dm7State, bay: Bay) => (bay ? s.ui.viewC : s.ui.viewL)

export function pressHome(d: Draft<Dm7State>, bay: Bay): void {
  const key = bay ? 'viewC' : 'viewL'
  // Home Key Behavior (RM p.102): the views that are on take turns
  const { homeSel, homeOver } = d.pref
  d.ui[key] = homeSel === homeOver ? (d.ui[key] === 'overview' ? 'selected' : 'overview') : homeSel ? 'selected' : 'overview'
  // the menus and the panel screens close: the bay is back on its main screen
  d.ui.menu = false
  d.ui.screen = 'home'
  if (d.ui.sofScreen === bay) d.ui.sofScreen = -1
  if (d.ui.encScreen === bay) d.ui.encScreen = -1
}

export function pressBank(d: Draft<Dm7State>, bay: Bay, bank: number): void {
  closeRoll(d)
  if (bay) d.ui.bankC = bank
  else d.ui.bank = bank
  bankSelect(d, bank, bay ? d.ui.layerC : d.ui.layerL)
  if (d.pref.bankMeter && d.ui.screen === 'meter' && bank < 3) d.ui.tab = bank
}

export function pressSendsOnFader(d: Draft<Dm7State>, bay: Bay): void {
  if (d.ui.sof >= 0) return closeSendsOnFader(d)
  d.ui.sof = d.ui.sofLast
  d.ui.sofScreen = bay
}

export function closeSendsOnFader(d: Draft<Dm7State>): void {
  d.ui.sof = -1
  d.ui.sofScreen = -1
}

/** A MIX bus select button on the SENDS ON FADER screen: picks the bus; the selected one again cues it. */
export function pickSendsBus(d: Draft<Dm7State>, mix: number): void {
  if (d.ui.sof === mix) return toggleCueOut(d, `mix ${mix + 1}`)
  // [SEND SEL] > [CUE] Link (RM p.101): the bus's CUE goes along
  const follow = d.pref.sofCue && d.ui.sof >= 0 && cuedOut(d as Dm7State, `mix ${d.ui.sof + 1}`)
  if (follow) toggleCueOut(d, `mix ${d.ui.sof + 1}`)
  d.ui.sof = mix
  d.ui.sofLast = mix
  if (follow) toggleCueOut(d, `mix ${mix + 1}`)
}

export function pressEncoderMode(d: Draft<Dm7State>, bay: Bay): void {
  d.ui.encScreen = d.ui.encScreen === bay ? -1 : bay
}

export const ENCODER_FUNCTIONS = [['gain', 'GAIN'], ['dgain', 'D.GAIN'], ['pan', 'PAN']] as const

/** A bay encoder turned on channel `ch` (Channel Encoder), or the touched screen field (Screen Encoder). */
export function turnBayEncoder(d: Draft<Dm7State>, ch: number, n: number, screen: (d: Draft<Dm7State>, n: number) => void): void {
  const t = d.channels[ch]
  if (!t) return
  const fn = d.ui.encoder
  if (fn === 'screen') screen(d, n)
  else if (fn === 'pan') t.pan = Math.max(-63, Math.min(63, t.pan + n))
  else if (fn === 'dgain') t.dgain = Math.max(-96, Math.min(24, Math.round((t.dgain + n * 0.5) * 2) / 2))
  else t.gain = Math.min(GAIN_MAX, Math.max(GAIN_MIN, t.gain + n))
}

/** UTILITY screen pages (RM UTILITY Screen): Home shows the status display and the menu buttons. */
export const UTIL_PAGES = ['home', 'udk', 'monitor', 'scenes', 'assist', 'saveload', 'loudness', 'system', 'manual'] as const
export function openUtil(d: Draft<Dm7State>, page: (typeof UTIL_PAGES)[number]): void {
  d.ui.util = page
}

/** SCENE LIST (UTILITY) Dec / Inc: moves the selection one scene number (1…500). */
export function stepScene(d: Draft<Dm7State>, n: number): void {
  d.ui.scene = Math.max(1, Math.min(SCENE_MAX, d.ui.scene + n))
}
