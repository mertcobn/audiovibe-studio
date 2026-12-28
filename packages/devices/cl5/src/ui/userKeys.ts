// USER DEFINED keys [1]-[16] (RM p197-203): run the function the logged-in user assigned to a
// key, and its lamp. Functions behind hardware the site does not have (MIDI, GPI, recorder,
// Nuendo Live, CL Editor, surround) only light their key where the manual says so.

import { useStore } from './store'
import { activeUser, type Assignment } from '../model/userSetup'
import { isDca, stripChannels } from '../model/banks'
import { pressChannelOn, setMuteMaster } from '../model/groups'
import { clearCue, pressCue } from '../model/monitor'
import { pressRollOut } from '../model/rollOut'
import { pressPreset, toggleOverride, type AutomixGroup } from '../model/automix'
import { enterSof, exitSof, selectSofDest } from '../model/sendsOnFader'
import { nearestScene, storeUndo } from '../model/scene'
import { assignList, selectedChAssignLamp, setAssignList, setBySelLamp, toggleSelectedChAssign, type AssignFn } from '../model/heldKeys'
import { setTempo } from '../model/effect'
import { dbToStep } from '../model/fader'
import { headAmpOf } from '../model/headamp'
import { sendSlot } from '../model/buses'
import { pressRecallKey, pressStoreKey } from './screen/sceneUi'
import type { ConsoleState } from '../model/console'
import type { SurfaceState } from '../model/surface'
import { nominalSend, resetParam, type ParamKey } from './params'
import { createSurroundPan, pressSurroundPanKey, surroundPanOf } from '../model/surroundPan'
import { surroundOf, type SurroundCh } from '../model/buses'
import { deepCopy } from '../model/clone'
import { produce } from 'immer'
import { isInput } from '../model/ids'
import { changePage } from './screen/pageTabs'

/** A channel of the parameter lists ("CH5", "ST IN 3L", "ST IN 3", "MTRX2", "ST L", "STEREO", "MONO(C)", "DCA4") as a strip. */
export function listTarget(name: string): string {
  let m: RegExpExecArray | null
  if ((m = /^ST IN (\d)([LR]?)$/.exec(name))) return `STIN${m[1]}${m[2]}`
  if (name === 'ST L') return 'STL'
  if (name === 'ST R') return 'STR'
  if (name === 'STEREO') return 'ST'
  if (/^MONO/.test(name)) return 'MONO'
  return name.replace(/\s+/g, '')
}

export function keyAssignment(i: number): Assignment {
  const u = activeUser(useStore.getState().console.users)
  return u.keys[u.keyBank][i]
}

const MIX_DEST = (p1: string): number | null => {
  let m = /^MIX(\d+)$/.exec(p1)
  if (m) return Number(m[1]) - 1
  m = /^MTRX ?(\d+)$/.exec(p1)
  if (m) return 24 + Number(m[1]) - 1
  return null
}

/** Lamp of a USER DEFINED key (RM p199-203 "Lit when …"). */
export function keyLamp(c: ConsoleState, s: SurfaceState, i: number, a: Assignment): boolean {
  const held = s.userKeys.held === i
  switch (a.fn) {
    case 'ALTERNATE FUNCTION':
      return s.userKeys.alt
    case 'AUTOMIXER': {
      const g = /group ([abc]) OVERRIDE/.exec(a.p1)
      return !!g && c.racks.automix.override['abc'.indexOf(g[1])]
    }
    case 'BRIGHTNESS':
      return s.userKeys.brightnessB
    case 'CH ON': {
      const t = listTarget(a.p2)
      if (isDca(t)) return c.dcas[Number(t.slice(3)) - 1]?.on ?? false
      const id = stripChannels(t)[0]
      return !!id && c.channels[id]?.on
    }
    case 'CUE':
      if (a.p1 === 'OUTPUT') return c.monitor.cue.outputOn
      if (a.p1 === 'CUE MODE') return c.monitor.cue.mode === 'LAST'
      if (a.p1 === 'CUE INTERRUPTION') return c.monitor.monitor.cueInterruption
      if (a.p1 === 'FADER CUE RELEASE') return c.monitor.cue.faderRelease.on
      if (a.p1 === 'SPECIFIC CH') {
        const id = stripChannels(listTarget(a.p2))[0]
        return !!id && c.channels[id]?.cue
      }
      return false
    case 'EFFECT BYPASS': {
      const fx = /^EFFECT RACK(\d)$/.exec(a.p1)
      if (fx) return c.racks.fx[Number(fx[1]) - 1].bypass
      const pr = /^PREMIUM RACK(\d)([AB])$/.exec(a.p1)
      return !!pr && c.racks.premium[Number(pr[1]) - 1].bypass[pr[2] === 'A' ? 0 : 1]
    }
    case 'GAIN KNOB FUNCTION':
      return s.userKeys.gainDigital
    case 'GPI OUT':
      return s.userKeys.gpi[Number(a.p2.replace('PORT', '')) - 1] ?? false
    case 'METER':
      return a.p1 === 'PEAK HOLD ON' && c.meter.peakHold
    case 'MONITOR':
      if (a.p1 === 'OUTPUT') return c.monitor.monitor.output
      if (a.p1 === 'DIMMER ON') return c.monitor.monitor.dimmerOn
      return false
    case 'MUTE MASTER': {
      if (a.p1 === 'ALL MUTE') return c.muteGroups.every((g) => g.on)
      const g = /^MUTE GROUP (\d)$/.exec(a.p1)
      return !!g && c.muteGroups[Number(g[1]) - 1].on
    }
    case 'OSCILLATOR':
      return a.p1 === 'OSCILLATOR ON' ? c.monitor.oscillator.output : a.p1 === 'DIRECT ASSIGN' && c.monitor.oscillator.assign.includes(listTarget(a.p2))
    case 'SENDS ON FADER': {
      const d = MIX_DEST(a.p1)
      if (d !== null) return s.sof.active && s.sof.dest === d
      return s.sof.active
    }
    case 'TALKBACK':
      if (a.p1 === 'TALKBACK ON') return c.monitor.talkback.on
      if (a.p1 === 'DIRECT ASSIGN') return c.monitor.talkback.assign.includes(listTarget(a.p2))
      if (a.p1 === 'DIRECT ASSIGN WITH ON') return c.monitor.talkback.on && c.monitor.talkback.assign.includes(listTarget(a.p2))
      return held
    case 'USER DEFINED KEYS': {
      const b = /^BANK ([A-D])$/.exec(a.p2)
      return !!b && activeUser(c.users).keyBank === 'ABCD'.indexOf(b[1])
    }
    case 'SET BY SEL':
    case 'SET NOMINAL VALUE':
    case 'SET DEFAULT VALUE':
      return held
    case 'SURROUND PAN': {
      const on = /^(L|R|C|LFE|Ls|Rs) ON$/.exec(a.p1)
      const id = a.p2 === 'SELECTED CH' ? s.selected : listTarget(a.p2)
      return !!on && surroundOf(c.buses).on && surroundPanOf(c.channels[id] ?? {}).on[on[1] as SurroundCh]
    }
    default:
      return false
  }
}

const editSurface = (fn: (s: SurfaceState) => void) => useStore.getState().editSurface(fn)
const editMonitor = (fn: (c: ConsoleState) => void) => useStore.getState().editMonitor(fn)
const editConsole = (fn: (c: ConsoleState) => void) => useStore.getState().editConsole(fn)

/**
 * A knob pressed while SET DEFAULT VALUE or SET NOMINAL VALUE is held (RM p202): its parameter goes
 * to the default value, or a SEND knob to nominal. Returns true when the held key took the press.
 */
export function knobWithHeldKey(ids: string[], key: ParamKey): boolean {
  const held = useStore.getState().surface.userKeys.held
  if (held === null) return false
  const a = keyAssignment(held)
  if (a.fn === 'SET DEFAULT VALUE') {
    resetParam(ids, key)
    return true
  }
  const send = /^send:(\d+)$/.exec(key)
  if (a.fn === 'SET NOMINAL VALUE' && send) {
    nominalSend(ids, Number(send[1]))
    return true
  }
  return false
}

/** MONITOR / OSCILLATOR / TALKBACK with SELECTED CH ASSIGN. */
function assignFnOf(a: Assignment): AssignFn | null {
  return a.p1 === 'SELECTED CH ASSIGN' && (a.fn === 'MONITOR' || a.fn === 'OSCILLATOR' || a.fn === 'TALKBACK') ? a.fn : null
}

/**
 * [SEL] LED of a strip while a key that works with [SEL] is held (RM p200-202): SELECTED CH ASSIGN
 * shows the assignment, SET BY SEL the parameter. undefined: the usual LED.
 */
export function heldSelLamp(c: ConsoleState, s: SurfaceState, target: string): boolean | undefined {
  if (s.userKeys.held === null || target === '' || isDca(target)) return undefined
  const a = activeUser(c.users).keys[activeUser(c.users).keyBank][s.userKeys.held]
  const ids = stripChannels(target)
  const fn = assignFnOf(a)
  if (fn) return selectedChAssignLamp(c, fn, ids)
  if (a.fn === 'SET BY SEL') return setBySelLamp(c, a.p1, ids)
  return undefined
}

/** Key pressed down. Functions that act while held start here (RM p197-203). */
export function userKeyDown(i: number): void {
  if (useStore.getState().preview) return // USER DEFINED KEY operations do not work in PREVIEW (RM p101)
  const a = keyAssignment(i)
  editSurface((s) => void (s.userKeys.held = i))
  if (a.fn === 'ALTERNATE FUNCTION' && a.p1 === 'UNLATCH') editSurface((s) => void (s.userKeys.alt = true))
  if (a.fn === 'GAIN KNOB FUNCTION' && a.p1 === 'UNLATCH') editSurface((s) => void (s.userKeys.gainDigital = true))
  if (a.fn === 'GPI OUT' && a.p1 === 'UNLATCH') editSurface((s) => void (s.userKeys.gpi[Number(a.p2.replace('PORT', '')) - 1] = true))
  if (a.fn === 'TALKBACK' && a.p1 === 'TALKBACK ON' && a.p2 === 'UNLATCH') editMonitor((c) => void (c.monitor.talkback.on = true))
}

/** Key released: momentary functions end. */
export function userKeyUp(i: number): void {
  const a = keyAssignment(i)
  editSurface((s) => void (s.userKeys.held === i && (s.userKeys.held = null)))
  if (a.fn === 'ALTERNATE FUNCTION' && a.p1 === 'UNLATCH') editSurface((s) => void (s.userKeys.alt = false))
  if (a.fn === 'GAIN KNOB FUNCTION' && a.p1 === 'UNLATCH') editSurface((s) => void (s.userKeys.gainDigital = false))
  if (a.fn === 'GPI OUT' && a.p1 === 'UNLATCH') editSurface((s) => void (s.userKeys.gpi[Number(a.p2.replace('PORT', '')) - 1] = false))
  if (a.fn === 'TALKBACK' && a.p1 === 'TALKBACK ON' && a.p2 === 'UNLATCH') editMonitor((c) => void (c.monitor.talkback.on = false))
}

/** Held for two seconds: BOOKMARK and FADER BANK SNAPSHOT memorize (RM p200-201). */
export function userKeyLong(i: number): void {
  const a = keyAssignment(i)
  if (a.fn === 'PAGE CHANGE' && a.p1.startsWith('BOOKMARK'))
    editSurface((s) => void (s.userKeys.bookmarks[i] = { screen: s.screen, popup: s.popup, selected: a.p1.includes('SEL') ? s.selected : undefined }))
  if (a.fn === 'FADER BANK SNAPSHOT') editSurface((s) => void (s.userKeys.snapshot = { a: s.blockABank, c: s.blockCBank, centralogic: s.centralogic }))
}

/** Key pressed and released (a short press). */
export function userKeyPress(i: number): void {
  const st = useStore.getState()
  if (st.preview) return
  const a = keyAssignment(i)
  const c = st.console
  switch (a.fn) {
    case 'ALTERNATE FUNCTION':
      if (a.p1 === 'LATCH') editSurface((s) => void (s.userKeys.alt = !s.userKeys.alt))
      return
    case 'AUTOMIXER': {
      const m = /group ([abc]) (OVERRIDE|PRESET)/.exec(a.p1)
      if (!m) return
      return useStore.getState().editConsole((x) => (m[2] === 'OVERRIDE' ? toggleOverride(x.racks.automix, m[1] as AutomixGroup) : pressPreset(x.racks.automix, m[1] as AutomixGroup)))
    }
    case 'BRIGHTNESS':
      return editSurface((s) => void (s.userKeys.brightnessB = !s.userKeys.brightnessB))
    case 'CH ON': {
      const t = listTarget(a.p2)
      if (isDca(t)) return editConsole((x) => void (x.dcas[Number(t.slice(3)) - 1].on = !x.dcas[Number(t.slice(3)) - 1].on))
      return editConsole((x) => stripChannels(t).forEach((id) => pressChannelOn(x, id, !!useStore.getState().preview)))
    }
    case 'CH SELECT':
      if (a.p1 === 'INC' || a.p1 === 'DEC') return st.stepSelected(a.p1 === 'INC' ? 1 : -1)
      return editSurface((s) => void (s.selected = stripChannels(listTarget(a.p2))[0] ?? s.selected))
    case 'CUE':
      if (a.p1 === 'OUTPUT') return editMonitor((x) => void (x.monitor.cue.outputOn = !x.monitor.cue.outputOn))
      if (a.p1 === 'CLEAR CUE') return editMonitor((x) => clearCue(x))
      if (a.p1 === 'CUE MODE') return editMonitor((x) => void (x.monitor.cue.mode = x.monitor.cue.mode === 'MIX' ? 'LAST' : 'MIX'))
      if (a.p1 === 'CUE INTERRUPTION') return editMonitor((x) => void (x.monitor.monitor.cueInterruption = !x.monitor.monitor.cueInterruption))
      if (a.p1 === 'FADER CUE RELEASE') return editMonitor((x) => void (x.monitor.cue.faderRelease.on = !x.monitor.cue.faderRelease.on))
      return st.toggleStripCue(listTarget(a.p2))
    case 'DCA ROLL-OUT': {
      // LAST DCA SEL: the DCA group whose [SEL] was pressed last; taken as the selected DCA of the roll-out window. TODO(verify)
      const n = a.p1 === 'LAST DCA SEL' ? (st.surface.rollOut.dca ?? 0) : Number(a.p1.replace('DCA', '')) - 1
      return editSurface((s) => pressRollOut(s.rollOut, n))
    }
    case 'EFFECT BYPASS': {
      const fx = /^EFFECT RACK(\d)$/.exec(a.p1)
      if (fx) return editConsole((x) => void (x.racks.fx[Number(fx[1]) - 1].bypass = !x.racks.fx[Number(fx[1]) - 1].bypass))
      const pr = /^PREMIUM RACK(\d)([AB])$/.exec(a.p1)
      if (pr) {
        const u = pr[2] === 'A' ? 0 : 1
        return editConsole((x) => void (x.racks.premium[Number(pr[1]) - 1].bypass[u] = !x.racks.premium[Number(pr[1]) - 1].bypass[u]))
      }
      return
    }
    case 'FADER BANK SNAPSHOT': {
      const snap = st.surface.userKeys.snapshot
      if (snap) editSurface((s) => void ((s.blockABank = snap.a), (s.blockCBank = snap.c), (s.centralogic = snap.centralogic)))
      return
    }
    case 'GAIN KNOB FUNCTION':
      if (a.p1 === 'LATCH') editSurface((s) => void (s.userKeys.gainDigital = !s.userKeys.gainDigital))
      return
    case 'GEQ FREQ BANK':
      return st.editPopup((p) => {
        if (p.kind !== 'GEQ_EDIT' || p.assign === null) return
        p.assign = Math.max(0, Math.min(5, p.assign + (a.p1 === 'INC' ? 1 : -1)))
      })
    case 'GPI OUT': {
      if (a.p1 !== 'LATCH') return
      const k = Number(a.p2.replace('PORT', '')) - 1
      return editSurface((s) => void (s.userKeys.gpi[k] = !s.userKeys.gpi[k]))
    }
    case 'HELP':
      return st.functionButton('HELP')
    case 'HOME':
      if (a.p1 === 'TOGGLE') return st.showMix(st.surface.screen === 'OVERVIEW' ? 'SELECTED_CHANNEL_VIEW' : 'OVERVIEW')
      return st.showMix(a.p1 === 'OVERVIEW' ? 'OVERVIEW' : 'SELECTED_CHANNEL_VIEW')
    case 'METER':
      if (a.p1 === 'PEAK HOLD ON') useStore.getState().editMonitor((x) => void (x.meter.peakHold = !x.meter.peakHold))
      return
    case 'MONITOR':
      if (a.p1 === 'SELECTED CH ASSIGN') return recallAssignMemo(i, 'MONITOR')
      if (a.p1 === 'OUTPUT') return editMonitor((x) => void (x.monitor.monitor.output = !x.monitor.monitor.output))
      if (a.p1 === 'DIMMER ON') return editMonitor((x) => void (x.monitor.monitor.dimmerOn = !x.monitor.monitor.dimmerOn))
      if (a.p1 === 'SOURCE SELECT') return editMonitor((x) => void (x.monitor.monitor.source = monitorSource(a.p2) as ConsoleState['monitor']['monitor']['source']))
      return
    case 'MUTE MASTER':
      if (a.p1 === 'ALL MUTE') {
        const on = !c.muteGroups.every((g) => g.on)
        return editConsole((x) => x.muteGroups.forEach((_, g) => setMuteMaster(x, g, on)))
      }
      return editConsole((x) => {
        const g = Number(a.p1.replace('MUTE GROUP ', '')) - 1
        setMuteMaster(x, g, !x.muteGroups[g].on)
      })
    case 'OSCILLATOR':
      if (a.p1 === 'SELECTED CH ASSIGN') return recallAssignMemo(i, 'OSCILLATOR')
      if (a.p1 === 'OSCILLATOR ON') return editMonitor((x) => void (x.monitor.oscillator.output = !x.monitor.oscillator.output))
      if (a.p1 === 'DIRECT ASSIGN') {
        const t = listTarget(a.p2)
        return editMonitor((x) => void (x.monitor.oscillator.assign = x.monitor.oscillator.assign.includes(t) ? x.monitor.oscillator.assign.filter((y) => y !== t) : [...x.monitor.oscillator.assign, t]))
      }
      return
    case 'PAGE CHANGE': {
      if (a.p1 === 'CLOSE POPUP') return st.closePopup()
      const b = st.surface.userKeys.bookmarks[i]
      if (a.p1.startsWith('BOOKMARK') && b)
        editSurface((s) => void ((s.screen = b.screen), (s.popup = b.popup), b.selected && (s.selected = b.selected)))
      if (a.p1 === 'PREVIOUS PAGE' || a.p1 === 'NEXT PAGE') changePage(a.p1 === 'NEXT PAGE' ? 1 : -1, st.surface.popup !== null)
      return
    }
    case 'SCENE':
      return sceneKey(a.p1, a.p2)
    case 'SEND MODE':
      return editSurface((s) => void (s.sendBank = s.sendBank === 0 ? 1 : 0))
    case 'SENDS ON FADER': {
      const d = MIX_DEST(a.p1)
      const withCue = a.p2 === 'WITH CUE'
      if (d !== null) {
        if (st.surface.sof.active && st.surface.sof.dest === d) return editSurface(exitSof)
        editSurface((s) => {
          enterSof(s)
          selectSofDest(s, d)
        })
      } else if (st.surface.sof.active) editSurface(exitSof)
      else {
        // MIX ON FADER / MATRIX ON FADER open SENDS ON FADER on the first MIX or MATRIX bus. TODO(verify)
        editSurface((s) => {
          enterSof(s)
          if (a.p1 === 'MATRIX ON FADER') selectSofDest(s, 24)
          else if (a.p1 === 'MIX ON FADER') selectSofDest(s, s.sof.dest >= 24 ? 0 : s.sof.dest)
        })
      }
      // WITH CUE: cue follows SENDS ON FADER (RM p202)
      if (withCue) {
        const s = useStore.getState().surface
        if (s.sof.active) useStore.getState().editMonitor((x) => pressCue(x, [s.sof.dest < 24 ? `MIX${s.sof.dest + 1}` : `MTRX${s.sof.dest - 23}`]))
        else useStore.getState().editMonitor((x) => clearCue(x))
      }
      return
    }
    case 'TALKBACK': {
      if (a.p1 === 'SELECTED CH ASSIGN') return recallAssignMemo(i, 'TALKBACK')
      if (a.p1 === 'TALKBACK ON') {
        if (a.p2 === 'LATCH') editMonitor((x) => void (x.monitor.talkback.on = !x.monitor.talkback.on))
        return
      }
      const t = listTarget(a.p2)
      if (a.p1 === 'DIRECT ASSIGN') return editMonitor((x) => void (x.monitor.talkback.assign = x.monitor.talkback.assign.includes(t) ? x.monitor.talkback.assign.filter((y) => y !== t) : [...x.monitor.talkback.assign, t]))
      if (a.p1 === 'DIRECT ASSIGN WITH ON')
        return editMonitor((x) => {
          const tb = x.monitor.talkback
          if (tb.on && tb.assign.includes(t)) {
            tb.on = false
            tb.assign = tb.assign.filter((y) => y !== t)
          } else {
            tb.assign = [t]
            tb.on = true
          }
        })
      return
    }
    case 'TAP TEMPO':
      return tapTempo(a)
    case 'USER DEFINED KEYS': {
      const cur = activeUser(c.users).keyBank
      const next = a.p2 === 'NEXT BANK' ? (cur + 1) % 4 : a.p2 === 'PREVIOUS BANK' ? (cur + 3) % 4 : 'ABCD'.indexOf(a.p2.slice(-1))
      // functions that act while held go OFF when the bank is switched (RM p199-202)
      editSurface((s) => void ((s.userKeys.alt = false), (s.userKeys.gainDigital = false), (s.userKeys.held = null)))
      return useStore.getState().editUsers((u) => void (activeUser(u).keyBank = next))
    }
    case 'DANTE INPUT PATCH LIB': {
      // DIRECT RECALL of a DANTE INPUT PATCH library number (RM p199); Dante patching is network
      // state, not scene data (no "E"); it needs the DANTE SETUP permission (RM p195 NOTE)
      const e = c.libraries.danteIn[Number(a.p2.replace('LIBRARY #', ''))]
      if (!e || !st.permit((l) => l.system.DANTE)) return
      return useStore.setState((s) => ({ console: produce(s.console, (x) => void (x.dante.inputPatch = deepCopy(e.data as typeof x.dante.inputPatch))) }))
    }
    case 'SURROUND PAN': {
      // In Surround mode: bus assign on/off or hard panning of the listed channel (RM p202)
      if (!surroundOf(c.buses).on) return
      const id = a.p2 === 'SELECTED CH' ? st.surface.selected : listTarget(a.p2)
      if (!isInput(id)) return
      return editConsole((x) => pressSurroundPanKey((x.channels[id].surround ??= createSurroundPan()), a.p1))
    }
    default:
      // MIDI, NUENDO LIVE, RECORDER, EDITOR CONTROL: hardware or software the site does not have.
      // MONITOR/METER SURROUND: the surround monitor is not built.
      return
  }
}

/** SELECTED CH ASSIGN pressed: "Pressing the key again will recall the stored setting" (RM p200-202). */
function recallAssignMemo(i: number, fn: AssignFn): void {
  const st = useStore.getState()
  const memo = st.surface.userKeys.assignMemo[`${activeUser(st.console.users).keyBank}:${i}`]
  if (memo) editMonitor((x) => setAssignList(x, fn, memo))
}

function monitorSource(p2: string): string {
  const map: Record<string, string> = { 'STEREO L/R': 'STEREO', 'MONO (C)': 'MONO', LCR: 'LCR', 'PB OUT': 'PBOUT', DEFINE: 'DEFINE' }
  return map[p2] ?? p2.replace(/^OMNI(\d)-(\d)$/, 'OMNI$1$2')
}

/** SCENE functions (RM p201). */
function sceneKey(p1: string, p2: string): void {
  const st = useStore.getState()
  const m = st.console.scenes
  if (p1 === 'INC RECALL' || p1 === 'DEC RECALL') {
    const n = nearestScene(m, m.current, p1 === 'INC RECALL' ? 1 : -1)
    if (n !== null) st.recallScene(n) // "Immediately recalls" (RM p89)
    return
  }
  if (p1 === 'DIRECT RECALL') {
    const n = Number(p2.replace('SCENE #', ''))
    if (m.scenes[n]) st.recallScene(n)
    return
  }
  if (p1 === 'RECALL UNDO') return st.recallUndo()
  if (p1 === 'STORE UNDO') return st.editScenes((x) => storeUndo(x.scenes))
  if (p1 === 'INC' || p1 === 'DEC') {
    const n = nearestScene(m, st.surface.scene.selectNumber, p1 === 'INC' ? 1 : -1)
    if (n !== null) st.editSurface((s) => void ((s.scene.selectNumber = n), (s.scene.anchor = null)))
    return
  }
  if (p1 === 'RECALL') return pressRecallKey()
  // the same as the SCENE MEMORY [STORE] key: a second press stores (RM p87 NOTE). TODO(verify)
  if (p1 === 'STORE') return pressStoreKey()
}

/** TAP TEMPO (RM p202): the interval of the last presses sets the effect's TEMPO. TODO(verify) averaging */
function tapTempo(a: Assignment): void {
  const st = useStore.getState()
  const now = Date.now()
  const taps = [...st.surface.userKeys.taps.filter((t) => now - t < 3000), now].slice(-4)
  st.editSurface((s) => void (s.userKeys.taps = taps))
  if (taps.length < 2) return
  const ms = (taps[taps.length - 1] - taps[0]) / (taps.length - 1)
  const rack = a.p1 === 'CURRENT PAGE' ? (st.surface.popup?.kind === 'EFFECT_EDIT' ? st.surface.popup.n : null) : Number(a.p1.replace('EFFECT RACK ', ''))
  if (!rack) return
  st.editConsole((x) => {
    const r = x.racks.fx[rack - 1]
    if (r.module === 'EFFECT') setTempo(r.effect, r.fx, 60000 / ms)
  })
  if (a.p2 === 'WITH POPUP' && st.surface.popup?.kind !== 'EFFECT_EDIT') st.openPopup({ kind: 'EFFECT_EDIT', n: rack, typeWin: false, lib: null, confirm: false })
}

/**
 * [SEL] while a SET BY SEL / SET NOMINAL VALUE key is held (RM p202): switches the parameter of
 * that channel, or sets its fader to nominal. Returns true when the key took the [SEL] press.
 */
export function selWithHeldKey(target: string): boolean {
  const st = useStore.getState()
  const held = st.surface.userKeys.held
  if (held === null) return false
  const a = keyAssignment(held)
  const ids = stripChannels(target)
  const fn = assignFnOf(a)
  if (fn) {
    // SELECTED CH ASSIGN: the channel's assignment on/off; the setting made while held is stored in the key (RM p200-202)
    st.editMonitor((x) => toggleSelectedChAssign(x, fn, ids))
    const list = [...assignList(useStore.getState().console, fn)]
    const bank = activeUser(st.console.users).keyBank
    editSurface((s) => void (s.userKeys.assignMemo[`${bank}:${held}`] = list))
    return true
  }
  if (a.fn === 'SET NOMINAL VALUE') {
    const zero = dbToStep(0)
    if (isDca(target)) st.editConsole((x) => void (x.dcas[Number(target.slice(3)) - 1].fader = zero))
    else st.editChannels(ids, (ch) => void (ch.fader = zero))
    return true
  }
  if (a.fn !== 'SET BY SEL' || !ids.length) return a.fn === 'SET DEFAULT VALUE'
  st.editConsole((x) => setBySel(x, ids, a.p1))
  return true
}

function setBySel(c: ConsoleState, ids: string[], p: string): void {
  const first = c.channels[ids[0]]
  if (!first) return
  if (p === '+48V') {
    // the head amp of the channel's port (headamp.ts)
    const ha = headAmpOf(c, ids[0])
    if (ha) ha.phantom = !ha.phantom
    return
  }
  const flip = (k: 'phase' | 'insertOn' | 'directOutOn' | 'toStereo' | 'toMono' | 'lcr' | 'gc') => {
    const v = !first[k]
    for (const id of ids) c.channels[id][k] = v
  }
  if (p === 'Ø') flip('phase')
  if (p === 'INSERT ON') flip('insertOn')
  if (p === 'DIRECT OUT ON') flip('directOutOn')
  if (p === 'TO STEREO') flip('toStereo')
  if (p === 'TO MONO') flip('toMono')
  if (p === 'TO LCR') flip('lcr')
  if (p === 'GAIN COMPENSATION') flip('gc')
  if (p === 'PRE SEND') {
    // PRE/POST of the send to the SENDS ON FADER bus. TODO(verify): "SEND ON FADER mode is engaged while you are holding down the [SEL] key"
    const dest = useStore.getState().surface.sof.dest
    for (const id of ids) {
      const slot = sendSlot(id, dest)
      const s = slot === undefined ? undefined : c.channels[id].sends[slot]
      if (s) s.pre = !s.pre
    }
  }
}
