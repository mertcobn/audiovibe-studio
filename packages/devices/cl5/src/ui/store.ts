// Zustand store: console state + surface state, with the actions the UI uses.

import { create } from 'zustand'
import { produce } from 'immer'
import { createInitialConsole, type ChannelState, type ConsoleState } from '../model/console'
import {
  createInitialSurface,
  pressCentralogicBank,
  pressFunctionButton,
  pressSel,
  showMixScreen,
  stepSelected,
  changeSceneSelect,
  openPopup,
  endAltLatch,
  closePopup,
  type Popup,
  type KnobFunction,
  type MainScreen,
  type SurfaceState,
  centralogicStrips,
} from '../model/surface'
import { centralogicBanks, isDca, isMonitor, setCustomBanks, stripChannels, type StripTarget } from '../model/banks'
import { clamp, FADER_TOP_STEP } from '../model/fader'
import { patchEditPlan, portName, type PatchState } from '../model/patch'
import { channelLabel as chLabel, ALL_CHANNEL_IDS } from '../model/ids'
import { applyLineCheck } from '../model/lineCheck'
import { destOfChannel, selectSofDest, sofSlot } from '../model/sendsOnFader'
import { editLinkedSends, isFixedDest, sendDestId } from '../model/buses'
import { pressChannelOn, setDcaOn } from '../model/groups'
import { groupOf, linkChannels, syncLinks, unlinkChannels } from '../model/chlink'
import { syncAgDg } from '../model/gainComp'
import { pressSortSel, unitOf } from '../model/chsort'
import { isInput } from '../model/ids'
import { pressRollOut } from '../model/rollOut'
import { safeUnitOf } from '../model/recallSafe'
import { cancelOtherCue, pressCue, releaseCueByFader } from '../model/monitor'
import { activeUser, currentLevel, levelEditable, settingsOf, type UserLevel, type Users } from '../model/userSetup'
import { editAllowed, NOT_ALLOWED } from '../model/userLevel'
import { consoleNow } from '../model/systemSetup'
import { dantePatchChanged, dantePatchEditable } from '../model/danteSetup'
import { selWithHeldKey } from './userKeys'
import { extrasOf, fadeMoves, recalledBanks, recallScene, recallUndo, storeScenes, type FaderBanks } from '../model/scene'

interface Store {
  console: ConsoleState
  /**
   * PREVIEW mode (RM p100-101): the console that keeps processing the sound while `console`
   * shows and edits a previewed scene; null when PREVIEW is off.
   */
  preview: { console: ConsoleState; edited: boolean; banks: FaderBanks } | null
  togglePreview: () => void
  surface: SurfaceState
  /** Edit channels. Marks the current scene as edited ("E", OM p20). */
  editChannels: (ids: string[], fn: (ch: ChannelState) => void) => void
  editStrip: (target: StripTarget, fn: (ch: ChannelState) => void, dca?: (d: ConsoleState['dcas'][number]) => void) => void
  setStripFader: (target: StripTarget, step: number) => void
  toggleStripOn: (target: StripTarget) => void
  toggleStripCue: (target: StripTarget) => void
  editSurface: (fn: (s: SurfaceState) => void) => void
  sel: (target: StripTarget) => void
  /** SENDS ON FADER bus select (function access area button or [SEL] on a MIX/MATRIX strip). */
  sofSelect: (dest: number) => void
  centralogicBank: (key: number, long: boolean) => void
  functionButton: (screen: MainScreen) => void
  /** The CH JOB button: opens the menu, pressed again closes it (OM p20). */
  toggleChJob: () => void
  showMix: (screen: 'SELECTED_CHANNEL_VIEW' | 'OVERVIEW') => void
  stepSelected: (delta: 1 | -1) => void
  setKnobFunction: (block: 'A' | 'C', fn: KnobFunction) => void
  sceneSelect: (delta: number, extend?: boolean) => void
  /** Edit the scene memory (console memory): the scene does not become edited. */
  editScenes: (fn: (c: ConsoleState) => void) => void
  /** Scene recall (RM p89): the mix comes back, the E symbol goes away. */
  recallScene: (n: number, held?: string[]) => void
  /** Scene store (RM p86-87). */
  storeScene: (numbers: number[], title: string, comment: string) => void
  recallUndo: () => void
  /** LOAD: a whole console from a file (saveLoad.ts). */
  loadConsole: (c: ConsoleState) => void
  /** Edit USER SETUP (console memory): the scene does not become edited. */
  editUsers: (fn: (u: Users) => void) => void
  /** Edit any console state. Marks the scene as edited. */
  editConsole: (fn: (c: ConsoleState) => void) => void
  /** Edit console memory outside the scene (monitor, cue, oscillator, talkback): the scene does not become edited. */
  editMonitor: (fn: (c: ConsoleState) => void) => void
  /** Edit library items: console memory outside the scene, so the scene does not become edited. */
  editLibraries: (fn: (l: ConsoleState['libraries']) => void) => void
  /** Edit console patching. Marks the scene as edited. */
  editPatch: (fn: (p: PatchState) => void) => void
  openPopup: (p: Popup) => void
  closePopup: () => void
  /** Edit the open popup's own state (tab, category, page). */
  editPopup: (fn: (p: Popup) => void) => void
  /** Message at the bottom of the screen ("WRONG PASSWORD", "This operation is not allowed."). */
  notice: { text: string; id: number } | null
  showNotice: (text: string) => void
  /**
   * USER LEVEL check of an operation that is not a console edit (scene recall, library recall,
   * file load, SETUP buttons, RM p193-195): false shows "This operation is not allowed.".
   */
  permit: (check: (l: UserLevel) => boolean) => boolean
  /** A patch edit waiting for PATCH / STEAL PATCH CONFIRMATION (RM p196). */
  patchConfirm: { fn: (p: PatchState) => void; message: string } | null
  answerPatch: (ok: boolean) => void
}

/** A channel ("CH 1") or a port ("DANTE1") in the patch confirmation. */
function patchItemName(item: string): string {
  return ALL_CHANNEL_IDS.includes(item) ? chLabel(item) : portName(item)
}

/** The logged-in user's restrictions: a refused edit leaves the console as it was (RM p195 NOTE). */
function guarded(prev: ConsoleState, next: ConsoleState): ConsoleState {
  // DANTE PATCH BY = DANTE CONTROLLER (or CONSOLE ID OFF): Dante patching is refused (RM p227 NOTE, p228 NOTE)
  const dantePatchOk = dantePatchEditable(prev.system.danteSetup) || !dantePatchChanged(prev.dante, next.dante)
  if (dantePatchOk && editAllowed(currentLevel(prev.users), prev, next)) return next
  queueMicrotask(() => useStore.getState().showNotice(NOT_ALLOWED))
  return prev
}
const sceneListOk = (a: ConsoleState, b: ConsoleState) => a.scenes.scenes === b.scenes.scenes || (currentLevel(a.users)?.sceneList.storeSort ?? true)

/** The strip whose [SEL] key is held down (RM p76-80 channel link, RM p96 fade). */
let heldSel: StripTarget | null = null

/** [SEL] pressed down; the first one held stays the held one. */
export function holdSel(target: StripTarget): void {
  heldSel ??= target
}

/** [SEL] released (`target`: only if that one is held). */
export function releaseSel(target?: StripTarget): void {
  if (target === undefined || target === heldSel) heldSel = null
}

/** The held strip as a Recall Safe unit (RM p73 NOTE: held during a recall). */
export const heldUnits = (): string[] => [...new Set(heldChannels().map(safeUnitOf))]

const heldChannels = (): string[] => (heldSel ? stripChannels(heldSel) : [])

/**
 * Another [SEL] pressed while one is held (RM p78, p80): the channel joins the held one's link group,
 * or leaves it; the CH LINK MODE window shows it (RM p77 NOTE). False: not a pair that links.
 */
function linkByHeldSel(target: StripTarget): boolean {
  const from = heldChannels()
  const ids = stripChannels(target)
  if (heldSel === target || !from.length || !ids.length || isInput(from[0]) !== isInput(ids[0])) return false
  const st = useStore.getState()
  const member = groupOf(st.console, from[0])?.members.includes(ids[0])
  st.editConsole((c) => (member ? unlinkChannels(c, ids) : linkChannels(c, [...from, ...ids])))
  st.editSurface((s) => void (s.selected = from[0]))
  if (st.surface.popup?.kind !== 'CH_LINK') st.openPopup({ kind: 'CH_LINK', output: !isInput(ids[0]), set: false, picked: [] })
  return true
}

/**
 * A MIX/MATRIX knob of SELECTED CHANNEL pressed while an input's [SEL] is held: MIX MINUS opens with that
 * channel and bus (RM p84). False: no input held, the knob does its usual work.
 */
export function mixMinusByHeldSel(dest: number): boolean {
  const ids = heldChannels()
  if (!heldSel || !ids.length || !isInput(ids[0])) return false
  useStore.getState().openPopup({ kind: 'MIX_MINUS', removed: [safeUnitOf(ids[0])], dest })
  return true
}

/** A fader touched while its [SEL] is held stops where it is in a fade (RM p96 NOTE). */
export function touchStripFader(target: StripTarget): void {
  if (!fade || heldSel !== target) return
  for (const id of isDca(target) ? [target] : stripChannels(target)) delete fade.moves[id]
}

/** Linked channels follow the edited one (Channel Link, RM p76-80), the digital gain the analog gain (AG-DG LINK, RM p30). */
function withLinks(prev: ConsoleState, next: ConsoleState): ConsoleState {
  const linked = next.links.input.length || next.links.output.length ? produce(next, (d) => syncLinks(prev, next, d, heldChannels())) : next
  return linked.dante.ha === prev.dante.ha && linked.omniHa === prev.omniHa ? linked : produce(linked, (d) => syncAgDg(prev, d))
}

/** An on-screen CUE button (KEY IN CUE) is canceled when its window closes or the screen changes (RM p62, p110). */
function cancelScreenCue(set: (fn: (st: Store) => Partial<Store>) => void): void {
  set((st) => (st.console.monitor.cue.other ? { console: produce(st.console, cancelOtherCue) } : {}))
}

function dcaIndex(target: StripTarget): number {
  return Number(target.slice(3)) - 1
}

/** AUTO CHANNEL SELECT (RM p196): operating a strip's [ON] key or fader selects the channel. */
function autoSelect(target: StripTarget): void {
  const st = useStore.getState()
  const ids = stripChannels(target)
  if (!ids.length) return
  const pref = activeUser(st.console.users).preference.autoSelect
  if (isInput(ids[0]) ? pref.input : pref.output) st.editSurface((s) => void (s.selected = ids[0]))
}

type SetStore = (fn: (st: Store) => Partial<Store>) => void

/** FADE (RM p96-97): faders moving to a recalled scene's values. */
let fade: { moves: Record<string, [number, number]>; start: number; dur: number; timer: ReturnType<typeof setInterval> } | null = null

function setFaders(set: SetStore, moves: Record<string, [number, number]>, t: number): void {
  set((st) => ({
    console: produce(st.console, (c) => {
      for (const [id, [from, to]] of Object.entries(moves)) {
        const v = Math.round(from + (to - from) * t)
        const d = /^DCA(\d+)$/.exec(id)
        if (d) c.dcas[Number(d[1]) - 1].fader = v
        else c.channels[id].fader = v
      }
    }),
  }))
}

function finishFade(set: SetStore): void {
  if (!fade) return
  clearInterval(fade.timer)
  setFaders(set, fade.moves, 1)
  fade = null
}

/** Stop a fade where it is: the faders take other values at once (RECALL UNDO). */
function cancelFade(): void {
  if (!fade) return
  clearInterval(fade.timer)
  fade = null
}

function startFade(set: SetStore, moves: Record<string, [number, number]>, seconds: number): void {
  if (!Object.keys(moves).length) return
  setFaders(set, moves, 0)
  const start = Date.now()
  const timer = setInterval(() => {
    if (!fade) return
    const t = Math.min(1, (Date.now() - start) / (seconds * 1000))
    if (t >= 1) return finishFade(set)
    setFaders(set, fade.moves, t)
  }, 30)
  fade = { moves: { ...moves }, start, dur: seconds, timer }
}

export const useStore = create<Store>((set, get) => ({
  // Opens on Scene 000 with the startup line check applied, so the scene shows "E".
  console: produce(createInitialConsole(), applyLineCheck),
  surface: produce(createInitialSurface(), (s) => void (s.scene.edited = true)),
  preview: null,
  togglePreview: () => {
    const { preview, console: shown, surface } = get()
    if (!preview) {
      finishFade(set)
      set({ preview: { console: shown, edited: surface.scene.edited, banks: sceneBanks(surface) } })
      return
    }
    // Leaving PREVIEW: the current scene comes back; scenes stored meanwhile stay (RM p100 step 6)
    // Only the scene parameters, patching and head amps go back (RM p100 NOTE); libraries, Recall Safe and the scene list stay
    set((st) => ({
      console: liveConsole(st),
      surface: produce(st.surface, (s) => {
        s.scene.edited = preview.edited
        applyBanks(s, preview.banks)
      }),
      preview: null,
    }))
  },

  editChannels: (ids, fn) =>
    set((st) => {
      const next = guarded(
        st.console,
        withLinks(
          st.console,
          produce(st.console, (c) => {
            for (const id of ids) fn(c.channels[id])
          }),
        ),
      )
      if (next === st.console) return {}
      return { console: next, surface: st.surface.scene.edited ? st.surface : produce(st.surface, (s) => void (s.scene.edited = true)) }
    }),

  editStrip: (target, fn, dca) => {
    if (isDca(target)) {
      if (!dca) return
      set((st) => {
        const next = guarded(st.console, produce(st.console, (c) => dca(c.dcas[dcaIndex(target)])))
        if (next === st.console) return {}
        return { console: next, surface: produce(st.surface, (s) => void (s.scene.edited = true)) }
      })
      return
    }
    const ids = stripChannels(target)
    if (ids.length) get().editChannels(ids, fn)
  },

  setStripFader: (target, step) => {
    autoSelect(target)
    const v = clamp(Math.round(step), 0, FADER_TOP_STEP)
    // the MONITOR fader: MONITOR FADER LEVEL (RM p106)
    if (isMonitor(target)) return get().editMonitor((c) => void (c.monitor.monitor.fader = v))
    // SENDS ON FADER: the fader sets the send to the selected bus (OM p30)
    const { sof } = get().surface
    const slot = sofSlot(sof, target)
    if (slot !== undefined) {
      if (isFixedDest(get().console.buses, sof.dest)) return // FIXED buses have no send level (RM p37)
      return get().editConsole((c) => {
        for (const id of stripChannels(target)) editLinkedSends(c, id, sof.dest, (s) => void (s.level = v))
      })
    }
    get().editStrip(target, (ch) => void (ch.fader = v), (d) => void (d.fader = v))
    const keys = isDca(target) ? [target] : stripChannels(target)
    if (get().console.monitor.cue.faderRelease.on) get().editMonitor((c) => releaseCueByFader(c, keys, v))
  },
  toggleStripOn: (target) => {
    autoSelect(target)
    // TODO(verify): [ON] of the MONITOR fader is the MONITOR OUTPUT button
    if (isMonitor(target)) return get().editMonitor((c) => void (c.monitor.monitor.output = !c.monitor.monitor.output))
    // SENDS ON FADER: [ON] switches the send to the selected bus (OM p11)
    const slot = sofSlot(get().surface.sof, target)
    if (slot !== undefined) {
      const now = stripChannel(get().console, target)!.sends[slot].on
      const dest = get().surface.sof.dest
      return get().editConsole((c) => {
        for (const id of stripChannels(target)) editLinkedSends(c, id, dest, (s) => void (s.on = !now))
      })
    }
    // DCA [ON] mutes its members; a channel [ON] key can temporarily unmute (RM p67, p69)
    if (isDca(target)) {
      const g = dcaIndex(target)
      const now = get().console.dcas[g].on
      return get().editConsole((c) => setDcaOn(c, g, !now))
    }
    const ids = stripChannels(target)
    if (ids.length) get().editConsole((c) => ids.forEach((id) => pressChannelOn(c, id, !!get().preview)))
  },
  toggleStripCue: (target) => {
    // Cue groups, MIX/LAST CUE (RM p109-112); the cue signal itself is built in step 5.
    const keys = isDca(target) ? [target] : stripChannels(target)
    // Cue changes do not work in PREVIEW mode (RM p101)
    if (!keys.length || get().preview) return
    // [CUE] ▶ [SEL] LINK: the channel turned on for cue is selected (RM p196)
    const wasOn = isDca(target) ? get().console.dcas[dcaIndex(target)].cue : get().console.channels[keys[0]]?.cue
    if (!wasOn && !isDca(target) && activeUser(get().console.users).preference.cueSelLink) get().editSurface((s) => void (s.selected = keys[0]))
    set((st) => ({ console: produce(st.console, (c) => pressCue(c, keys)) }))
  },

  editSurface: (fn) => set((st) => ({ surface: endAltLatch(st.surface, produce(st.surface, fn)) })),
  sel: (target) => {
    // [SEL] while a SET BY SEL / SET NOMINAL VALUE USER DEFINED key is held (RM p202)
    if (selWithHeldKey(target)) return
    // DCA/MUTE GROUP ASSIGN MODE: [SEL] assigns or removes the channel (RM p66, p71, p73)
    const pop = get().surface.popup
    if (pop?.kind === 'GROUP_ASSIGN') {
      const ids = stripChannels(target)
      if (!ids.length) return
      return get().editConsole((c) => {
        const first = c.channels[ids[0]]
        const now = pop.tab === 'dca' ? first.dca[pop.group] : pop.muteSafe ? first.muteSafe : first.mute[pop.group]
        for (const id of ids) {
          const ch = c.channels[id]
          if (pop.tab === 'dca') ch.dca[pop.group] = !now
          else if (pop.muteSafe) ch.muteSafe = !now
          else ch.mute[pop.group] = !now
        }
      })
    }
    // RECALL SAFE MODE: [SEL] shows the channel or DCA group; with SET BY SEL it switches the
    // channel's Recall Safe on or off (RM p73-74)
    if (pop?.kind === 'RECALL_SAFE') {
      const unit = isDca(target) ? target : unitOf(target)
      if (!unit) return
      get().editPopup((p) => p.kind === 'RECALL_SAFE' && void (p.unit = unit))
      if (pop.setBySel && !isDca(target)) {
        // FOCUS RECALL edits the scene's Focus (RM p95), Recall Safe otherwise
        const slot = pop.focus
        if (slot === undefined) get().editConsole((c) => void (c.recallSafe.channels[unit].safe = !c.recallSafe.channels[unit].safe))
        else get().editScenes((c) => {
          const f = extrasOf(c.scenes, slot)?.focus
          if (f) f.channels[unit].safe = !f.channels[unit].safe
        })
      }
      return
    }
    // GLOBAL PASTE: with SET BY SEL, [SEL] adds or removes the copy-source channel (RM p93 1)
    if (pop?.kind === 'GLOBAL_PASTE') {
      const unit = isDca(target) ? target : unitOf(target)
      if (!unit || !pop.setBySel) return
      get().editPopup((p) => {
        if (p.kind !== 'GLOBAL_PASTE') return
        if (isDca(unit)) {
          const i = Number(unit.slice(3)) - 1
          p.sel.dca.units = p.sel.dca.units.includes(i) ? p.sel.dca.units.filter((x) => x !== i) : [...p.sel.dca.units, i]
          return
        }
        const t = isInput(stripChannels(unit as StripTarget)[0]) ? p.sel.input : p.sel.output
        t.units = t.units.includes(unit) ? t.units.filter((u) => u !== unit) : [...t.units, unit]
      })
      return
    }
    // FADER START: [SEL] picks the fader of the selected GPI OUT port (RM p241 3); pressing it again clears it. TODO(verify)
    if (pop?.kind === 'MIDI_GPI' && pop.tab === 'FADER START') {
      const unit = isDca(target) ? target : unitOf(target)
      if (unit && get().permit((l) => l.system['MIDI/GPI']))
        get().editMonitor((c) => {
          const f = c.system.gpi.faderStart[pop.fsPort]
          f.unit = f.unit === unit ? '' : unit
        })
      return
    }
    // USER SETUP: CUSTOM FADER assigns the [SEL] channel to the selected fader (RM p208 step 7);
    // USER LEVEL shows that channel, and with SET BY SEL switches its restrictions (RM p194 SET BY SEL)
    if (pop?.kind === 'USER_SETUP') {
      const unit = isDca(target) ? target : unitOf(target)
      if (!unit) return
      const who = pop.forGuest && get().console.users.current === 'admin' ? 'guest' : get().console.users.current
      if (pop.tab === 'CUSTOM FADER') {
        get().editUsers((u) => {
          const s = settingsOf(u, who)
          if (pop.bank === 'MASTER') s.master[pop.fader] = unit
          else s.custom[pop.bank][pop.fader] = unit
        })
        return
      }
      if (pop.tab === 'USER LEVEL') {
        get().editPopup((p) => p.kind === 'USER_SETUP' && void (p.levelUnit = unit))
        if (pop.levelSetBySel && levelEditable(get().console.users, who))
          get().editUsers((u) => {
            const c = settingsOf(u, who).level.ch[unit]
            const on = !Object.values(c).every(Boolean)
            for (const k of Object.keys(c) as (keyof typeof c)[]) c[k] = on
          })
        return
      }
    }
    // FADE TIME window: [SEL] adds or removes the channel or DCA group (RM p97 1)
    if (pop?.kind === 'SCENE_FADE') {
      const unit = isDca(target) ? target : unitOf(target)
      if (unit) get().editPopup((p) => p.kind === 'SCENE_FADE' && void (p.targets = p.targets.includes(unit) ? p.targets.filter((u) => u !== unit) : [...p.targets, unit]))
      return
    }
    // MIX MINUS: [SEL] adds or removes an input channel to take out of the mix (RM p84 step 3)
    if (pop?.kind === 'MIX_MINUS') {
      const unit = unitOf(target)
      if (unit && isInput(stripChannels(unit)[0]))
        get().editPopup((p) => p.kind === 'MIX_MINUS' && void (p.removed = p.removed.includes(unit) ? p.removed.filter((u) => u !== unit) : [...p.removed, unit]))
      return
    }
    // CH COPY / MOVE / DEFAULT MODE: [SEL] picks the source and destination channels (RM p81-84)
    if (pop?.kind === 'CH_SORT') {
      const unit = unitOf(target)
      if (unit) get().editPopup((p) => p.kind === 'CH_SORT' && pressSortSel(p, unit))
      return
    }
    if (linkByHeldSel(target)) return
    // [SEL] of a DCA strip rolls its members out, or ends Roll-out mode (RM p68)
    if (isDca(target)) return get().editSurface((s) => pressRollOut(s.rollOut, dcaIndex(target)))
    // SENDS ON FADER: [SEL] on a MIX/MATRIX strip selects that bus (OM p30 NOTE)
    const dest = get().surface.sof.active ? destOfChannel(stripChannels(target)[0] ?? '') : undefined
    get().editSurface((s) => pressSel(s, target))
    if (dest !== undefined) get().sofSelect(dest)
  },
  sofSelect: (dest) => {
    let again = false
    get().editSurface((s) => void (again = selectSofDest(s, dest)))
    // Pressing the selected bus again cues it (RM p39 NOTE)
    if (again) get().toggleStripCue(sendDestId(dest))
  },
  centralogicBank: (key, long) => {
    get().editSurface((s) => pressCentralogicBank(s, key, long))
    const ref = get().surface.centralogic.faderBank
    bankSelLink(centralogicStrips(ref), centralogicBanks(ref.mode)[ref.key]?.label.startsWith('CUSTOM') ?? false)
  },
  functionButton: (screen) => {
    cancelScreenCue(set)
    get().editSurface((s) => pressFunctionButton(s, screen))
  },
  toggleChJob: () => (get().surface.popup?.kind === 'CH_JOB' ? get().closePopup() : get().openPopup({ kind: 'CH_JOB' })),
  showMix: (screen) => get().editSurface((s) => showMixScreen(s, screen)),
  stepSelected: (delta) => get().editSurface((s) => stepSelected(s, delta)),
  setKnobFunction: (block, fn) => get().editSurface((s) => void (s.knobFunction[block] = fn)),
  sceneSelect: (delta, extend) => get().editSurface((s) => changeSceneSelect(s, delta, extend)),
  // STORE/SORT of the SCENE LIST permission covers changes of the scene memories (RM p194 3)
  editScenes: (fn) =>
    set((st) => {
      const next = produce(st.console, fn)
      if (sceneListOk(st.console, next)) return { console: next }
      queueMicrotask(() => get().showNotice(NOT_ALLOWED))
      return {}
    }),
  loadConsole: (c) => {
    finishFade(set)
    set((st) => ({
      // The logged-in user stays logged in. TODO(verify)
      console: produce(c, (x) => void Object.assign(x.users, { current: st.console.users.current, user: st.console.users.user, userSlot: st.console.users.userSlot })),
      preview: null,
      surface: produce(st.surface, (s) => void ((s.scene.edited = false), (s.scene.selectNumber = c.scenes.current), (s.scene.anchor = null))),
    }))
  },
  editUsers: (fn) => set((st) => ({ console: produce(st.console, (c) => void fn(c.users)) })),
  recallScene: (n, held = heldUnits()) => {
    const scene = get().console.scenes.scenes[n]
    if (!scene || !get().permit((l) => l.sceneList.recall)) return
    // Recalling while faders are still fading: they go straight to their targets (RM p96 NOTE)
    finishFade(set)
    const before = get().console
    set((st) => ({
      console: produce(st.console, (c) => void recallScene(c, c.scenes, n, held, sceneBanks(st.surface))),
      surface: produce(st.surface, (s) => {
        s.scene.edited = false
        s.scene.selectNumber = n
        s.scene.anchor = null
        // FADER BANK SELECT (RM p74): the scene's banks on the blocks that are not Recall Safe
        applyBanks(s, recalledBanks(st.console.recallSafe, scene.data))
      }),
    }))
    // FADE TIME does not work in PREVIEW mode (RM p101)
    if (!get().preview) startFade(set, fadeMoves(before, get().console, scene.fade, (u) => stripChannels(u as StripTarget)), scene.fade.time)
  },
  storeScene: (numbers, title, comment) => {
    if (!get().permit((l) => l.sceneList.storeSort)) return
    let ok = false
    set((st) => ({ console: produce(st.console, (c) => void (ok = storeScenes(c, c.scenes, numbers, title, comment, consoleNow(c.system.clock), sceneBanks(st.surface)))) }))
    if (ok) get().editSurface((s) => void ((s.scene.edited = false), (s.scene.selectNumber = get().console.scenes.current), (s.scene.anchor = null)))
  },
  recallUndo: () => {
    if (!get().console.scenes.recallUndo || !get().permit((l) => l.sceneList.recall)) return
    // UNDO during a FADE: the faders go back to the mix before the recall and stay there (break session, 7 Oct 2026)
    cancelFade()
    set((st) => ({
      console: produce(st.console, (c) => void recallUndo(c, c.scenes)),
      surface: produce(st.surface, (s) => {
        s.scene.edited = true
        applyBanks(s, st.console.scenes.recallUndo?.banks ?? {})
      }),
    }))
  },
  // Cue and monitor changes do not work in PREVIEW mode (RM p101)
  editMonitor: (fn) => void (get().preview || set((st) => ({ console: guarded(st.console, produce(st.console, fn)) }))),
  // STORE/CLEAR of the LIBRARY LIST permission (RM p194 4)
  // the Dante input patch library also needs the DANTE permission (RM p195 NOTE)
  editLibraries: (fn) => {
    const next = produce(get().console.libraries, (l) => void fn(l))
    if (next === get().console.libraries) return
    if (!get().permit((l) => l.libraryList.storeClear && (next.danteIn === get().console.libraries.danteIn || l.system.DANTE))) return
    set((st) => ({ console: { ...st.console, libraries: next } }))
  },
  editConsole: (fn) =>
    set((st) => {
      const next = guarded(st.console, withLinks(st.console, produce(st.console, fn)))
      if (next === st.console) return {}
      return { console: next, surface: st.surface.scene.edited ? st.surface : produce(st.surface, (s) => void (s.scene.edited = true)) }
    }),
  // PATCH CONFIRMATION / STEAL PATCH CONFIRMATION of the PREFERENCE page (RM p196)
  editPatch: (fn) => {
    const before = get().console.patch
    const plan = patchEditPlan(before, produce(before, fn), activeUser(get().console.users).preference)
    if (plan.kind === 'none') return
    if (plan.kind === 'confirm') {
      // TODO(verify): the dialog texts
      const message = plan.steal ? `${patchItemName(plan.steal)} is already patched. Change the patch?` : 'Change the patch?'
      set({ patchConfirm: { fn, message } })
      return
    }
    get().editConsole((c) => fn(c.patch))
  },
  patchConfirm: null,
  answerPatch: (ok) => {
    const pc = get().patchConfirm
    set({ patchConfirm: null })
    if (ok && pc) get().editConsole((c) => pc.fn(c.patch))
  },
  openPopup: (p) => {
    cancelScreenCue(set)
    get().editSurface((s) => openPopup(s, p))
  },
  closePopup: () => {
    cancelScreenCue(set)
    get().editSurface((s) => closePopup(s))
  },
  editPopup: (fn) =>
    get().editSurface((s) => {
      if (s.popup) fn(s.popup)
    }),
  notice: null,
  showNotice: (text) => set((st) => ({ notice: { text, id: (st.notice?.id ?? 0) + 1 } })),
  permit: (check) => {
    const l = currentLevel(get().console.users)
    if (!l || check(l)) return true
    get().showNotice(NOT_ALLOWED)
    return false
  },
}))

// Direct edits from outside the store (Dante patch, head amps, multifunction knobs) pass the USER LEVEL check too
const rawSetState = useStore.setState
useStore.setState = ((partial, replace) =>
  rawSetState((st) => {
    const n = typeof partial === 'function' ? partial(st) : partial
    if (!n.console || n.console === st.console) return n
    return guarded(st.console, n.console) === st.console ? { ...n, console: st.console } : n
  }, replace as false)) as typeof rawSetState

// ---- read helpers ----

/** The channel a strip displays (L side for pairs), or undefined for DCA/empty strips. */
export function stripChannel(c: ConsoleState, target: StripTarget): ChannelState | undefined {
  const id = stripChannels(target)[0]
  return id ? c.channels[id] : undefined
}

export function stripFader(c: ConsoleState, target: StripTarget): number {
  if (isDca(target)) return c.dcas[dcaIndex(target)].fader
  if (isMonitor(target)) return c.monitor.monitor.fader
  return stripChannel(c, target)?.fader ?? 0
}

export function stripOn(c: ConsoleState, target: StripTarget): boolean {
  if (isDca(target)) return c.dcas[dcaIndex(target)].on
  if (isMonitor(target)) return c.monitor.monitor.output
  return stripChannel(c, target)?.on ?? false
}

export function stripCue(c: ConsoleState, target: StripTarget): boolean {
  if (isDca(target)) return c.dcas[dcaIndex(target)].cue
  return stripChannel(c, target)?.cue ?? false
}

export function stripName(c: ConsoleState, target: StripTarget): string {
  if (isDca(target)) return c.dcas[dcaIndex(target)].name
  if (isMonitor(target)) return target
  return stripChannel(c, target)?.name ?? ''
}

/** The console whose settings process the sound and drive the meters (RM p101: the current scene in PREVIEW mode). */
/**
 * The live console: in PREVIEW mode the current scene comes back over the shown one (RM p100 step 6):
 * only the scene parameters, patching and head amps (RM p100 NOTE); libraries, Recall Safe and scenes
 * stored meanwhile stay. What leaving PREVIEW gives, and what the project saves (device.ts).
 */
export function liveConsole(st: { console: ConsoleState; preview: { console: ConsoleState } | null }): ConsoleState {
  if (!st.preview) return st.console
  const p = st.preview.console
  return {
    ...st.console,
    channels: p.channels,
    patch: p.patch,
    dante: { ...st.console.dante, ha: p.dante.ha },
    omniHa: p.omniHa,
    exHa: p.exHa,
    users: ownBanks(st.console.users, p.users),
    buses: p.buses,
    links: p.links,
    racks: p.racks,
    dcas: p.dcas,
    muteGroups: p.muteGroups,
    scenes: { ...st.console.scenes, current: p.scenes.current, last: p.scenes.last, currentSetting: p.scenes.currentSetting, recallUndo: null },
  }
}

export function processing(st: { console: ConsoleState; preview: { console: ConsoleState } | null }): ConsoleState {
  return st.preview?.console ?? st.console
}

// Custom fader banks and MASTER faders follow the logged-in user's USER SETUP (RM p208-209)
function syncCustomBanks(): void {
  const u = activeUser(useStore.getState().console.users)
  setCustomBanks(u.custom, u.master)
}
syncCustomBanks()
useStore.subscribe((s, prev) => {
  if (s.console.users !== prev.console.users) syncCustomBanks()
})

/** Fader banks to the panel; missing ones stay. */
function applyBanks(s: SurfaceState, b: Partial<FaderBanks>): void {
  if (b.a !== undefined) s.blockABank = b.a
  if (b.c !== undefined) s.blockCBank = b.c
  if (!b.centralogic) return
  s.centralogic.mode = b.centralogic.mode
  s.centralogic.faderBank = { ...b.centralogic }
  s.centralogic.overviewBank = { ...b.centralogic }
  s.centralogic.retained = false
}

/** The logged-in user's custom fader banks and MASTER faders, scene data too (RM p210), from `from`. */
function ownBanks(users: Users, from: Users): Users {
  const old = activeUser(from)
  return produce(users, (u) => {
    const now = activeUser(u)
    now.custom = old.custom
    now.master = old.master
  })
}

/** The fader banks on the panel, stored with a scene (RM p74 FADER BANK SELECT). */
function sceneBanks(s: SurfaceState): FaderBanks {
  return { a: s.blockABank, c: s.blockCBank, centralogic: { mode: s.centralogic.faderBank.mode, key: s.centralogic.faderBank.key } }
}

/** Channels selected most recently first, for [FADER BANK] ▶ [SEL] LINK. */
const selHistory: string[] = []
useStore.subscribe((s, prev) => {
  if (s.surface.selected === prev.surface.selected) return
  const i = selHistory.indexOf(s.surface.selected)
  if (i >= 0) selHistory.splice(i, 1)
  selHistory.unshift(s.surface.selected)
  selHistory.length = Math.min(selHistory.length, 200)
})

/**
 * [FADER BANK] ▶ [SEL] LINK (RM p196): selecting a fader bank selects the channel of that bank that
 * was selected most recently (INPUT, OUTPUT and CUSTOM banks set apart). TODO(verify): a bank with
 * no such channel keeps the selection.
 */
export function bankSelLink(strips: StripTarget[], custom: boolean): void {
  const st = useStore.getState()
  const ids = strips.flatMap((t) => stripChannels(t))
  if (!ids.length) return
  const link = activeUser(st.console.users).preference.bankSelLink
  const on = custom ? link.custom : isInput(ids[0]) ? link.input : link.output
  if (!on) return
  const recent = selHistory.find((id) => ids.includes(id))
  if (recent && recent !== st.surface.selected) st.editSurface((s) => void (s.selected = recent))
}
