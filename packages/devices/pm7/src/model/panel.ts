// What every key, knob and fader of the PM7's top panel does (OM p.63-71 and the pages each part names). The panel
// (ui/Front.tsx) only passes on the name of what was touched, as drawn in `data-key`, `data-knob`, `data-fader`.
// Bays are l, c, r, the two master faders m; a fader is '<bay>-<1…12>'.

import type { Draft } from 'immer'
import { pressCue } from './cue'
import { exists, setLayer } from './layers'
import { askLeave, LEAVE } from './io'
import { isMenu, parentOf } from './menus'
import { setBand } from './rack'
import { closeUnit, geqLane, openInsert } from './rackMenu'
import { faderDb, faderY, FADER_BOTTOM, FADER_TOP } from '../ui/geo'
import { faderKey, offsetOf, sendKey, setOffset, toggleOverlay } from './overlay'
import { dynPages, DYN_PARAMS, encoderParam, pairOf, param, toggleParam, toggleSend, turnParam } from './params'
import { activeKnob, onSelKey, pressScreen, touchKnob, windowName } from './screen'
import { captureScene } from './events'
import { closeStore, leaveStore, openStore, sceneSel } from './sceneMenu'
import { canStore, recallScene, selectScene, stopFade, togglePreview, undoScene, updateScene } from './scenes'
import { HPF_SLOPES, LPF_SLOPES, MATRICES, MIXES, OFF_DB, repairPart, createPm7State, type BayView, type Pm7State, type Strip } from './state'
import { dcaMembers, hasSends, isChannel, kindOf, laneIds, lastIndex, levelOf, numOf, sendIndex, setLevel, stripOf, toggleOn } from './strips'
import { bayCue, linkedBays } from './prefs'
import { assignFader } from './setup'
import { jobSel, NOT_COPIED, pairChannels, tempLink } from './links'
import { onScreen, screenSel, selectByKey, selectOnScreen } from './selLink'
import { pressLocked } from './system'
import { holdUdk, pressUdk, selWithUdk, stepSelected, turnUdk, udkBySel, udkHolds, udkMomentary } from './udk'
import { isUdk, KEY_TREE } from './udkMenu'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
export const BAY_TAGS = ['l', 'c', 'r'] as const
const bayOf = (tag: string) => (BAY_TAGS as readonly string[]).indexOf(tag)

/** The strip on a fader ('' none): 'c-3' → 'ch 15'. */
export function laneStrip(s: S, lane: string): string {
  const [tag, n] = lane.split('-')
  const bay = bayOf(tag)
  return bay < 0 ? s.masters[Number(n) - 1] : laneIds(s, bay)[Number(n) - 1]
}
/** Encoder function of a fader's strip encoder; the masters follow bay R beside them. */
export function laneEncoder(s: S, lane: string): string {
  const b = bayOf(lane.split('-')[0])
  return s.ui.encoders[s.ui.bays[b < 0 ? 2 : b].enc]
}
const laneSof = (s: S, lane: string) => { const b = bayOf(lane.split('-')[0]); return b >= 0 && s.ui.bays[b].sof }
/** The send a fader sets in SENDS ON FADER mode, -1 when it stays a fader. */
export const laneSend = (s: S, lane: string) => (laneSof(s, lane) ? sendIndex(s, laneStrip(s, lane), s.ui.sendTo) : -1)

const pick = <T>(list: readonly T[], now: T) => list[(list.indexOf(now) + 1) % list.length]
export const popup = (d: D, name: string, bay = 1) => { d.ui.popup = name; d.ui.popupBay = Math.min(1, bay); d.ui.sub = d.ui.over = d.ui.edit = d.cue.key = '' }

/** What a USER DEFINED key does; one a damaged project names wrongly does nothing. */
const udkOf = (s: S, n: string) => { const a = s.udk.keys[s.ui.udkBank][Number(n) - 1]; return isUdk(KEY_TREE, a) ? a : '' }

/** Send bus bank keys: [MIX], [MATRIX], [1-12] … [49-60]. */
function pressRange(o: { sendKind: string; sendBank: number }, what: string): void {
  if (what === 'mix' || what === 'mtx') {
    o.sendKind = what
    if (what === 'mtx' && o.sendBank >= MATRICES / 12) o.sendBank = 0
  } else {
    const i = Number(what) - 1
    if (i * 12 < (o.sendKind === 'mix' ? MIXES : MATRICES)) o.sendBank = i
  }
}
/** The bus behind SENDS knob k (0…11) of the Selected Channel section, and its place in the strip's sends. */
export const scBus = (s: S, k: number) => `${s.ui.sendKind} ${s.ui.sendBank * 12 + k + 1}`
export const scSend = (s: S, k: number) => sendIndex(s, s.selected, scBus(s, k))


export interface PressContext {
  shift?: boolean
  /** Another key held down, or let go a moment ago: two keys pressed together. */
  with?: (key: string) => boolean
}

/** Shut down or locked: the panel does nothing. */
const dead = (s: S) => s.ui.popup === 'off' || s.ui.locked

export function pressKey(d: D, key: string, { shift = false, with: held = () => false }: PressContext = {}): void {
  if (dead(d)) {
    if (key === 'system' && !d.ui.locked) d.ui.popup = ''
    return
  }
  const strip = stripOf(d, d.selected)
  const ch = isChannel(strip) ? strip : undefined

  // faders' keys
  let m = /^(fn|sel|on|cue)-([lcrm]-\d+)$/.exec(key)
  if (m) {
    if (m[1] === 'sel') {
      const at = d.udk.keys[d.ui.udkBank].findIndex((a, i) => udkBySel(a) && held(`udk-${i + 1}`))
      if (at >= 0) return selWithUdk(d, d.udk.keys[d.ui.udkBank][at], d.ui.udkBank * 12 + at, laneStrip(d, m[2]))
    }
    return pressLane(d, m[1], m[2], shift, m[1] === 'sel' && d.ui.popup === 'job/link' ? heldSel(d, held) : '')
  }

  m = /^udk-bank-([abcd])$/.exec(key)
  if (m) { d.ui.udkBank = 'abcd'.indexOf(m[1]); return }

  // columns beside the bays, and the SENDS bank keys
  m = /^(.+)-(l|c|r|sc)$/.exec(key)
  if (m) {
    const [, what, tag] = m
    if (what.startsWith('range-')) return pressRange(tag === 'sc' ? d.ui : d.ui.bays[bayOf(tag)], what.slice(6))
    return pressColumn(d, what, bayOf(tag), shift)
  }

  m = /^send-(pre|on)-(\d+)$/.exec(key)
  if (m) {
    const i = scSend(d, Number(m[2]) - 1)
    if (i < 0) return
    if (d.overlay.edit && m[1] === 'on') return setOffset(d, sendKey(d.selected, i), 0)
    return toggleSend(d, d.selected, i, m[1] as 'on' | 'pre')
  }
  m = /^dyn([12])-(on|prev|next)$/.exec(key)
  if (m) {
    const n = Number(m[1]) - 1
    const dyn = strip?.dyn[n]
    if (!dyn) return
    if (m[2] === 'on') dyn.on = !dyn.on
    else {
      const last = dynPages(dyn.type) - 1
      d.ui.dynPage[n] = Math.min(last, Math.max(0, Math.min(last, d.ui.dynPage[n]) + (m[2] === 'next' ? 1 : -1)))
    }
    return
  }
  m = /^udk-(\d+)$/.exec(key)
  if (m) return pressUdk(d, udkOf(d, m[1]), d.ui.udkBank * 12 + Number(m[1]) - 1)

  switch (key) {
    // SCENE MEMORY (OM p.68)
    case 'overlay': return shift ? toggleOverlay(d) : popup(d, d.ui.popup === 'scene/overlay' ? '' : 'scene/overlay')
    case 'undo': return undoScene(d)
    case 'scene-update': if (d.scene.cur) { if (d.prefs.update) popup(d, 'update?'); else updateScene(d) } return
    case 'scene-preview': return togglePreview(d)
    case 'scene-store':
      if (d.ui.popup === 'store') askStore(d)
      else {
        const from = d.ui.popup
        popup(d, from.startsWith('scene/') ? from : '', from ? d.ui.popupBay : 1)
        openStore(d, 'store', 0, shift)
      }
      return
    case 'scene-dec': case 'scene-inc':
      if (held(key === 'scene-dec' ? 'scene-inc' : 'scene-dec')) d.scene.sel = d.scene.cur
      else if (d.ui.popup === 'store') turnNumber(d, key === 'scene-inc' ? 1 : -1, shift)
      else selectScene(d, key === 'scene-inc' ? 1 : -1)
      return
    case 'scene-recall': if (d.prefs.recall) popup(d, 'recall?'); else { recallScene(d, d.scene.sel); captureScene(d) } return
    // UTILITY (OM p.67)
    case 'system': return popup(d, d.ui.popup === 'setup/config' ? '' : 'setup/config')
    case 'phones-jack-1': case 'phones-jack-2': d.monitor.plug = key === 'phones-jack-1' ? 0 : 1; return
    case 'talkback-on': d.monitor.talkback = !d.monitor.talkback; return
    // Selected Channel (OM p.64-66)
    case 'sc-dec': return stepSelected(d, -1)
    case 'sc-inc': return stepSelected(d, 1)
  }
  if (!strip) return
  switch (key) {
    case 'sc-isolate': strip.isolate = !strip.isolate; return
    case 'sc-rclsafe': strip.recallSafe = !strip.recallSafe; return
    case 'sc-mutesafe': strip.muteSafe = !strip.muteSafe; return
    case 'sc-sta': case 'sc-stb': {
      const to = (strip as Partial<Pm7State['mixes'][number]>).toStereo
      if (to) to[key === 'sc-sta' ? 0 : 1] = !to[key === 'sc-sta' ? 0 : 1]
      return
    }
    case 'sc-fn': return pressFn(d, d.selected, laneEncoder(d, 'c-1'), shift)
    case 'sc-on':
      if (d.overlay.edit) return setOffset(d, faderKey(d.selected), 0)
      return toggleOn(d, d.selected)
    case 'sc-cue': return pressCue(d, d.selected, shift)
    case 'sc-copy': d.clip = JSON.stringify({ kind: kindOf(d.selected), strip: Object.fromEntries(Object.entries(strip).filter(([k]) => !NOT_COPIED.includes(k))) }); return
    case 'sc-paste': return paste(d, strip)
    case 'sc-eq-on': strip.eq.on = !strip.eq.on; return
    case 'sc-eq-hshelf': strip.eq.highShelf = !strip.eq.highShelf; return
    case 'sc-eq-lshelf': strip.eq.lowShelf = !strip.eq.lowShelf; return
    case 'sc-eq-1-4': case 'sc-eq-5-8':
      if (held(key === 'sc-eq-1-4' ? 'sc-eq-5-8' : 'sc-eq-1-4')) strip.eq.bands.forEach((b) => { b.gain = 0 })
      else if (!ch) d.ui.eqHigh = key === 'sc-eq-5-8'
      return
    case 'sc-lpf-on': strip.lpf.on = !strip.lpf.on; return
    case 'sc-hpf-on': strip.hpf.on = !strip.hpf.on; return
    case 'sc-lpf-slope': strip.lpf.slope = pick<number>(LPF_SLOPES, strip.lpf.slope); return
    case 'sc-hpf-slope': strip.hpf.slope = pick<number>(HPF_SLOPES, strip.hpf.slope); return
    case 'sc-delay-on': strip.delay.on = !strip.delay.on; return
    case 'sc-ins1': strip.insert[0] = !strip.insert[0]; return
    case 'sc-ins2': strip.insert[1] = !strip.insert[1]; return
    case 'sc-plugins': if (d.ui.popup.startsWith('ins/')) d.ui.popup = ''; else openInsert(d, 0, 0); return
  }
  if (!ch) return
  switch (key) {
    case 'sc-input-a': d.patch.useB[numOf(d.selected)] = false; return
    case 'sc-input-b': d.patch.useB[numOf(d.selected)] = true; return
    case 'sc-phantom': ch.phantom = !ch.phantom; return
    case 'sc-silk-on': ch.silk.on = !ch.silk.on; return
    case 'sc-silk-color': ch.silk.color = ch.silk.color === 'BLUE' ? 'RED' : 'BLUE'; return
    case 'sc-phase': ch.invert = !ch.invert; return
  }
}

function paste(d: D, strip: Strip): void {
  let raw: { kind?: string; strip?: Record<string, unknown> }
  try { raw = JSON.parse(d.clip) } catch { return }
  const f = createPm7State()
  const kind = kindOf(d.selected)
  if (raw.kind !== kind || !raw.strip) return
  Object.assign(strip, repairPart(stripOf(f, d.selected)!, { ...JSON.parse(JSON.stringify(strip)), ...raw.strip }))
}

/** The strip whose [SEL] is held. */
const heldSel = (d: D, held: (key: string) => boolean): string => {
  const lanes = [...['l', 'c', 'r'].flatMap((b) => Array.from({ length: 12 }, (_, i) => `${b}-${i + 1}`)), 'm-1', 'm-2']
  const lane = lanes.find((x) => held(`sel-${x}`))
  return lane ? laneStrip(d, lane) : ''
}
function pressLane(d: D, what: string, lane: string, shift: boolean, heldStrip = ''): void {
  const g = what === 'on' && geqLane(d, lane)
  if (g) return setBand(d, g.half, g.band, 0)
  const id = laneStrip(d, lane)
  if (!id) return
  switch (what) {
    case 'sel': {
      const b = bayOf(lane.split('-')[0])
      if (sceneSel(d, id)) return
      if (kindOf(id) === 'dca') {
        const r = d.ui.rollout
        const n = numOf(id)
        Object.assign(r, r.dca === n ? { dca: -1 } : { dca: b >= 0 ? n : -1, bay: Math.max(0, b), first: 0 })
        return
      }
      if (assignFader(d, id) || jobSel(d, id, heldStrip)) return
      if (stripOf(d, id)) tempLink(d, id, shift)
      selectByKey(d, b, id)
      onSelKey(d, id)
      if (b >= 0 && d.ui.rollout.dca < 0) d.ui.bays[b].last[lastIndex(d.ui.bays[b].bank, d.ui.bays[b].layer)] = Number(lane.split('-')[1]) - 1
      return
    }
    case 'on': {
      if (d.overlay.edit) return setOffset(d, faderKey(id), 0)
      if (id.startsWith('ch') ? d.prefs.autoIn : d.prefs.autoOut) selectByKey(d, bayOf(lane.split('-')[0]), id)
      const i = laneSend(d, lane)
      return i >= 0 ? toggleSend(d, id, i, 'on') : toggleOn(d, id)
    }
    case 'cue': return bayCue(d, id, bayOf(lane.split('-')[0]), shift)
    case 'fn': return pressFn(d, id, laneEncoder(d, lane), shift)
  }
}

/** [Fn] keys: one of the functions of PREFERENCES (OM p.355). */
function pressFn(d: D, id: string, encoder: string, shift: boolean): void {
  const x = stripOf(d, id)
  switch (d.prefs.fn) {
    case 'INPUT A/B': if (isChannel(x)) d.patch.useB[numOf(id)] = !d.patch.useB[numOf(id)]; return
    case 'ISOLATE': if (x) x.isolate = !x.isolate; return
    case 'ALTERNATE CUE': return pressCue(d, id, shift, true)
    case 'ENCODER PARAM': return toggleParam(d, id, encoderParam(d, id, encoder))
  }
}

function pressColumn(d: D, what: string, bay: number, shift: boolean): void {
  const b = d.ui.bays[bay]
  if (what.startsWith('bank-')) {
    const bank = what.slice(5)
    if (shift && bank[0] === 'c') { popup(d, 'setup/custom', bay); Object.assign(d.ui.setup, { fbay: bay * 2 + Number(bank[1]) - 1, flayer: b.layer }); return }
    for (const n of linkedBays(d, bay)) setLayer(d, n, bank, exists(d, n, bank, d.ui.bays[bay].layer) ? d.ui.bays[bay].layer : 0)
    return
  }
  if (what.startsWith('layer-')) {
    const layer = 'abcdef'.indexOf(what.slice(6))
    for (const n of linkedBays(d, bay)) if (exists(d, n, b.bank, layer)) setLayer(d, n, b.bank, layer)
    return
  }
  switch (what) {
    case 'view':
      if (d.ui.popup && d.ui.popupBay === bay) popup(d, '', bay)
      b.view = b.view === 'overview' ? 'selected' : 'overview'
      return
    case 'enc-up': b.enc = (b.enc + d.ui.encoders.length - 1) % d.ui.encoders.length; return
    case 'enc-down': b.enc = (b.enc + 1) % d.ui.encoders.length; return
    case 'sof':
      b.sof = !b.sof
      if (b.sof) {
        popup(d, 'sof', bay)
        d.ui.popupNum = kindOf(d.ui.sendTo) === 'mtx' ? 1 : 0
        // the window stays while the bay it shows is still in the mode
      } else if (d.ui.popup === 'sof' && d.ui.popupBay === Math.min(1, bay) && !d.ui.bays[d.ui.popupBay].sof) d.ui.popup = ''
      return
    case 'home':
      if (d.ui.popup && d.ui.popupBay === bay) popup(d, '', bay)
      setLayer(d, bay, b.home.bank, b.home.layer)
      Object.assign(b, b.home)
      selectOnScreen(d, bay, b.home.selected)
  }
}

/** Keys with a second function when held for two seconds; false for the others. */
export const canHold = (s: S, key: string) => /^(home-[lcr]|system|overlay)$/.test(key) || (/^udk-\d+$/.test(key) && udkHolds(udkOf(s, key.slice(4))))
/** An UNLATCH key: pressed as it goes down, and once more as it is let go. */
export const isMomentary = (s: S, key: string) => /^udk-\d+$/.test(key) && udkMomentary(udkOf(s, key.slice(4)))
export function holdKey(d: D, key: string): void {
  if (dead(d)) return
  if (key === 'system') return popup(d, 'shutdown?')
  if (key.startsWith('udk-')) return holdUdk(d, udkOf(d, key.slice(4)), d.ui.udkBank * 12 + Number(key.slice(4)) - 1)
  if (key === 'overlay') { if (d.overlay.on) d.overlay.edit = !d.overlay.edit; return }
  const b = d.ui.bays[bayOf(key.slice(5))]
  const { bank, layer, view, sendKind, sendBank } = b
  b.home = { bank, layer, view, sendKind, sendBank, selected: screenSel(d, bayOf(key.slice(5))) } satisfies BayView
}

/** OK or [STORE] in the SCENE STORE window: a store is asked about first. */
const askStore = (d: D) => { if (d.ui.sc.does === 'store' && d.prefs.store) { if (canStore(d, d.ui.popupNum)) d.ui.popup = 'store?' } else closeStore(d) }

/** The scene number of the SCENE STORE window: whole numbers, or with `sub` its decimals. */
function turnNumber(d: D, n: number, sub: boolean): void {
  const now = d.ui.popupNum
  const next = sub ? now - (now % 100) + Math.min(99, Math.max(0, (now % 100) + n)) : now + n * 100
  d.ui.popupNum = Math.min(99999, Math.max(1, next))
}

/** What a knob turns: the strip and the parameter's name; '' for the ones with a rule of their own. */
export function knobTarget(s: S, knob: string): [string, string] {
  let m = /^(screen|encoder|touch)-([lcrm])(?:-(\d+))?$/.exec(knob)
  if (m) {
    const lane = `${m[2]}-${m[3]}`
    // a knob of a menu belongs to its window, one of a strip to whatever channel is selected
    if (m[1] === 'touch') return s.ui.touchIn ? (s.ui.touchIn === windowName(s) ? ['', s.ui.touch] : ['', '']) : [s.selected, s.ui.touch]
    if (m[1] === 'encoder') { const id = laneStrip(s, lane); return [id, encoderParam(s, id, laneEncoder(s, lane))] }
    return activeKnob(s, bayOf(m[2]), Number(m[3]) - 1)
  }
  const id = s.selected
  m = /^eq-([qfg])-(\d)$/.exec(knob)
  if (m) return [id, `eq-${m[1]}-${Number(m[2]) + (s.ui.eqHigh && !id.startsWith('ch') ? 4 : 0)}`]
  m = /^dyn([12])-(\d)$/.exec(knob)
  if (m) {
    const n = Number(m[1]) - 1
    const dyn = stripOf(s, id)?.dyn[n]
    const key = dyn && DYN_PARAMS[dyn.type][Math.min(dynPages(dyn.type) - 1, s.ui.dynPage[n]) * 3 + Number(m[2]) - 1]
    return [id, key ? `dyn${m[1]}-${key[0]}` : '']
  }
  m = /^send-(\d+)$/.exec(knob)
  if (m) return [id, `send-${scSend(s, Number(m[1]) - 1)}`]
  return [id, knob.startsWith('sc-') ? knob.slice(3) : '']
}

/** The bay whose screen a knob belongs to: its own, for a knob of a window the one it was touched on; -1 none. */
const knobBay = (s: S, knob: string) => { const [part, tag] = knob.split('-'); return part === 'touch' && s.ui.touchIn ? s.ui.touchBay : part === 'screen' || part === 'touch' ? bayOf(tag) : -1 }
const atKnob = (d: D, knob: string, act: () => void) => { const bay = knobBay(d, knob); if (bay < 0) act(); else onScreen(d, bay, act) }

export function turnKnob(d: D, knob: string, n: number, fine = false): void {
  if (!dead(d)) atKnob(d, knob, () => turn(d, knob, n, fine))
}
function turn(d: D, knob: string, n: number, fine: boolean): void {
  const clamp = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000
  if (knob === 'talkback-level') { d.monitor.talkbackLevel = clamp(d.monitor.talkbackLevel + n * 0.02); return }
  if (knob === 'monitor-a' || knob === 'monitor-b') { const i = knob === 'monitor-a' ? 0 : 1; d.monitor.knob[i] = clamp(d.monitor.knob[i] + n * (fine ? 0.005 : 0.02)); return }
  if (knob === 'phones-1' || knob === 'phones-2') { const i = knob === 'phones-1' ? 0 : 1; d.monitor.phones[i] = clamp(d.monitor.phones[i] + n * (fine ? 0.005 : 0.02)); return }
  if (knob === 'light') { d.monitor.light = clamp(d.monitor.light + n * 0.02); return }
  if (knob.startsWith('udk-knob-')) return turnUdk(d, d.udk.knobs[d.ui.udkBank][Number(knob.slice(9)) - 1], n, fine)
  const [part, tag, at] = knob.split('-')
  if (part === 'screen' && d.ui.popupBay === bayOf(tag) && d.ui.popup && !/^(ch\/|meter\/|sof$)/.test(d.ui.popup) && !isMenu(d.ui.popup)) {
    if (d.ui.popup === 'store' && (at === '1' || at === '2')) turnNumber(d, n, at === '2')
    return
  }
  const r = d.ui.rollout
  if (part === 'encoder' && r.dca >= 0 && bayOf(tag) >= 0 && bayOf(tag) !== r.bay) {
    // more members than faders: the encoders scroll them (OM p.234)
    const extra = dcaMembers(d, r.dca).length - 24
    if (extra > 0) { r.first = Math.min(extra, Math.max(0, r.first + n)); return }
  }
  const [id, name] = knobTarget(d, knob)
  const offset = d.overlay.edit && (knob === 'sc-fader' ? faderKey(id) : /^send-\d+$/.test(name) && part === 'send' ? sendKey(id, Number(name.slice(5))) : '')
  if (offset) return setOffset(d, offset, offsetOf(d, offset) + n * (fine ? 0.1 : 0.5))
  turnParam(d, id, name, n, fine)
}

/** Knobs of an EQ band pressed together: [Q] + [FREQUENCY] bypass it (OM p.197), [Q] + [GAIN] set it to 0 dB (key command list V4). */
export function pushKnob(d: D, knob: string, held: (knob: string) => boolean, heldKey: (key: string) => boolean = () => false): void {
  // SET DEFAULT VALUE and SET NOMINAL VALUE held (OM p.359)
  if (!dead(d) && d.udk.keys[d.ui.udkBank].some((a, i) => /^SET (DEFAULT|NOMINAL) VALUE/.test(a) && heldKey(`udk-${i + 1}`))) {
    return atKnob(d, knob, () => { const p = param(d, ...knobTarget(d, knob)); p?.set(p.home) })
  }
  const m = /^eq-([qfg])-(\d)$/.exec(knob)
  if (!m) return
  const pair = (a: string, b: string) => (m[1] === a && held(`eq-${b}-${m[2]}`)) || (m[1] === b && held(`eq-${a}-${m[2]}`))
  const band = stripOf(d, d.selected)?.eq.bands[Number(knobTarget(d, knob)[1].slice(5)) - 1]
  if (!band) return
  if (pair('q', 'f')) band.bypass = !band.bypass
  else if (pair('q', 'g')) band.gain = 0
}

/** The send column whose level a fader sets for send `i`: a stereo bus has it on the right knob of the pair. */
const levelColumn = (s: S, id: string, i: number) => (s.buses.stereo[pairOf(s, id, i)] ? i | 1 : i)
// a fader on a GEQ band stands flat in the middle of its slot (OM p.253)
const GEQ_FLAT = (FADER_TOP + FADER_BOTTOM) / 2
const GEQ_THROW = (FADER_BOTTOM - FADER_TOP) / 2
const geqReach = (s: S, half: number) => Math.abs(s.rack.geq[half].limit)
/** Where a fader stands: its level, its send in SENDS ON FADER mode, its offset while OVERLAY is edited. */
export function shownFader(s: S, lane: string): number {
  const g = geqLane(s, lane)
  if (g) return faderDb(GEQ_FLAT - (s.rack.geq[g.half].gain[g.band] / geqReach(s, g.half)) * GEQ_THROW)
  const id = laneStrip(s, lane)
  if (!id) return OFF_DB
  if (s.overlay.edit) return offsetOf(s, faderKey(id))
  const i = laneSend(s, lane)
  const x = stripOf(s, id)
  return i >= 0 && hasSends(x) ? x.sends.level[levelColumn(s, id, i)] : levelOf(s, id).fader
}

/** A fader moved to `db`. */
export function moveFader(d: D, lane: string, db: number): void {
  const g = geqLane(d, lane)
  if (g) return setBand(d, g.half, g.band, Math.round(((GEQ_FLAT - faderY(db)) / GEQ_THROW) * geqReach(d, g.half) * 2) / 2)
  const id = laneStrip(d, lane)
  if (!id || dead(d)) return
  if (d.overlay.edit) return setOffset(d, faderKey(id), db)
  stopFade(d, id)
  if (id.startsWith('ch') ? d.prefs.autoIn : d.prefs.autoOut) selectByKey(d, bayOf(lane.split('-')[0]), id)
  const i = laneSend(d, lane)
  if (i < 0) return setLevel(d, id, db)
  param(d, id, `send-${levelColumn(d, id, i)}`)?.set(db)
}
export const pressTurn = (d: D, id: string, shift = false): void => { if (!dead(d)) onScreen(d, id[0] === 'l' ? 0 : 1, () => touchKnob(d, id, shift)) }
/** The knob drawn on a screen, turned by the wheel or a drag on it. */
export function turnTouch(d: D, id: string, n: number, fine = false): void {
  const [tag, strip, name] = id.split('|')
  if (!dead(d)) onScreen(d, tag === 'l' ? 0 : 1, () => turnParam(d, strip, name, n, fine))
}
/** USE FADER TOUCH, on from the factory (OM p.355): taking hold of a fader selects its channel. */
export function touchFader(d: D, lane: string): void {
  if (dead(d)) return
  stopFade(d, laneStrip(d, lane))
  if (d.prefs.useTouch) selectByKey(d, bayOf(lane.split('-')[0]), laneStrip(d, lane))
}

/** A touch on a screen: a button (`data-btn`), or a knob (`data-turn`: bay, strip, parameter, encoder over it). */
/** `bay`: the screen touched. Keys, LINK buttons and the meter area do not act on the channel selected there. */
export function pressButton(d: D, button: string, shift = false, bay = -1): void {
  if (bay < 0 || dead(d) || /^(key|sel-link|bridge)\|/.test(button)) return touchButton(d, button, shift)
  onScreen(d, bay, () => touchButton(d, button, shift))
}
function touchButton(d: D, button: string, shift: boolean): void {
  // CANCEL of a question, beside the × that does the same
  const id = button === 'close|' ? 'close' : button
  // a touch on a screen opens the lock of a console without password (OM p.399)
  if (d.ui.locked) return pressLocked(d, id)
  if (dead(d)) return
  if (id.startsWith('key|')) return pressKey(d, id.slice(4), { shift })
  if (id.includes('|')) return pressScreen(d, id, shift)
  const m = /^sof-(mix|mtx)-(\d+)$/.exec(id)
  if (m) {
    const bus = `${m[1]} ${m[2]}`
    // the bus chosen already: its cue (OM p.223)
    if (d.ui.sendTo === bus) pressCue(d, bus)
    d.ui.sendTo = bus
    // linked with the send chosen on the screens (OM p.223)
    const i = sendIndex(d, d.selected, bus)
    if (i >= 0 && !d.ui.touchIn && d.ui.touch.startsWith('send-')) d.ui.touch = `send-${levelColumn(d, d.selected, i)}`
    return
  }
  const p = d.ui.popup
  switch (id) {
    case 'sof-tab-mix': d.ui.popupNum = 0; return
    case 'sof-tab-mtx': d.ui.popupNum = 1; return
    case 'overlay-on': return toggleOverlay(d)
    case 'ok':
      if (p === 'store') return askStore(d)
      d.ui.popup = ''
      if (p === 'pair' && d.ui.popupNum >= 0) return pairChannels(d, numOf(d.selected), d.ui.popupNum)
      if (p === 'store?') { if (!closeStore(d)) leaveStore(d) }
      else if (p === 'update?') updateScene(d)
      else if (p === 'recall?') { recallScene(d, d.scene.sel); captureScene(d) }
      else if (p === 'shutdown?') d.ui.popup = 'off'
      return
    case 'cancel': case 'close':
      if (d.ui.over) d.ui.over = ''
      else if (d.ui.edit) d.ui.edit = ''
      else if (d.ui.sub === 'sl-name') d.ui.sub = 'sl-select'
      else if (d.ui.sub.startsWith('dt-ha|')) d.ui.sub = `dt-io|${d.ui.sub.split('|')[1]}`
      else if (d.ui.sub) { d.ui.sub = d.ui.entry = ''; d.ui.dt.cont = '' }
      else if (p === 'store' || p === 'store?') leaveStore(d)
      else if (/^(ins\/|rack\/(unit|gunit|auto)$)/.test(d.ui.popup)) closeUnit(d)
      else if (askLeave(d)) d.ui.over = LEAVE
      else if (parentOf(d.ui.popup)) popup(d, parentOf(d.ui.popup), d.ui.popupBay)
      else d.ui.popup = d.cue.key = ''
  }
}
