// What a touch does on the screens behind the menu bar: MONITOR, SETUP, PATCH, CH JOB and the SCENE LIST (OM p.88-89). `ui.popup` is
// '<menu>/<page>'; on top of it `ui.sub`. Called by model/screen.ts for the verbs it does not know.

import { pressTwin } from './twin'
import type { Draft } from 'immer'
import { midiKnobs, pressMidi } from './midiMenu'
import { pressEvent } from './events'
import { CHOOSERS, openChooser } from './chooser'
import { clearCue } from './cue'
import { pressLibrary } from './library'
import { askLeave, handOver, ioKnobs, LEAVE, pressIo, rioKnobs } from './io'
import { setPath, togglePath } from './menuPath'
import { activeInputs } from './patch'
import { editText, openKeyboard, pressName, typeKey } from './names'
import { clearPatch, continuous, jumpGrid, pressCell, type PatchTab } from './patchGrid'
import { openPort, pressPort } from './ports'
import { pressSetup } from './setup'
import { toggleSelLink } from './selLink'
import { pressJob } from './links'
import { pressRecorder } from './recorderMenu'
import { pressRack, rackKnobs } from './rackMenu'
import { pressScene, sceneKnobs, sceneParent } from './sceneMenu'
import { pressSystem } from './system'
import { pressDante } from './dante'
import { pressFile } from './files'
import { pressMaint } from './maint'
import { CHANNELS, CUES, OSC_MODES, type Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
/** First page of each menu. */
export const MENUS: Record<string, string> = { monitor: 'monitor/main', patch: 'patch/in', setup: 'setup/main', job: 'job/menu', scene: 'scene/list', rack: 'rack/send', ins: 'ins/0/0' }
/** The page a window of a menu closes back to. */
export const parentOf = (popup: string) => (/^setup\/card\//.test(popup) ? `setup/io/${popup.split('/')[2].split(':')[0]}` : /^setup\/io\//.test(popup) ? 'setup/config' : /^(monitor|setup)\/(?!main$)/.test(popup) ? `${popup.split('/')[0]}/main` : popup === 'job/linkch' ? 'job/link' : sceneParent(popup))
export const isMenu = (popup: string) => popup.split('/')[0] in MENUS

function show(d: D, bay: number, page: string): void {
  d.ui.popup = page
  if (page === 'setup/date') d.ui.setup.date = { ...d.setup.date }
  d.ui.popupBay = bay
  if (page.startsWith('scene/')) Object.assign(d.ui.sc, { row: 0, col: 0 })
  d.ui.sub = d.ui.entry = d.ui.over = d.ui.edit = d.cue.key = d.ui.patch.cont = ''
}
const tabOf = (s: S) => s.ui.popup.split('/')[1] as PatchTab

/** True when the touch was one of the menus'. */
export function pressMenu(d: D, btn: string, shift = false): boolean {
  const before = [...activeInputs(d.patch as Pm7State['patch'])]
  const done = touch(d, btn, shift)
  handOver(d, before)
  return done
}
function touch(d: D, btn: string, _shift: boolean): boolean {
  const [verb, a = '', b = '', c = ''] = btn.split('|')
  switch (verb) {
    // a button of the menu bar; touched again it closes its screen
    case 'open': {
      const bay = a === 'l' ? 0 : 1
      const [menu] = b.split('/')
      if (d.ui.popup.split('/')[0] === menu && d.ui.popupBay === bay && !d.ui.sub) d.ui.popup = ''
      else show(d, bay, b.includes('/') ? b : MENUS[menu])
      return true
    }
    case 'page': if (askLeave(d) && !a.startsWith('setup/card')) { d.ui.over = LEAVE; return true } show(d, d.ui.popupBay, a); return true
    // the I/O racks and CS1 (io.ts)
    case 'io': if (a === 'leave') { d.ui.ioDraft = ''; show(d, d.ui.popupBay, 'setup/config') } else pressIo(d, a, b, c); return true
    case 'cell': pressCell(d, a as PatchTab, Number(b), Number(c)); return true
    case 'cell-ok': pressCell(d, a as PatchTab, Number(b), Number(c), true); return true
    case 'port-ok': pressPort(d, a, b, true); return true
    case 'grid': jumpGrid(d, tabOf(d), a as 'row' | 'col', Number(b)); return true
    case 'cont': continuous(d, tabOf(d), a); return true
    case 'clear-patch': if (a) clearPatch(d, tabOf(d)); else d.ui.over = 'CONFIRMATION|Clear all patches?|clear-patch~ok'; return true
    case 'show-port': { const g = d.ui.patch; g.show = { A: 'B', B: 'A+B' }[g.show] ?? 'A'; jumpGrid(d, 'in', 'row', 0); return true }
    case 'port-mode': Object.assign(d.ui.patch, { mode: a, cont: '' }); jumpGrid(d, 'port', 'row', 0); jumpGrid(d, 'port', 'col', 0); return true
    case 'name': d.ui.sub = `name|${a}`; d.ui.entry = ''; return true
    case 'kbd-open': openKeyboard(d, `${d.ui.sub}|kbd`); return true
    case 'kbd-close': d.ui.sub = d.ui.sub.replace(/\|kbd$/, ''); return true
    case 'type': typeKey(d, a === '' ? '|' : a); return true
    case 'color': case 'icon': case 'template': case 'save-template': pressName(d, verb, a); return true
    // settings by their path (menuPath.ts)
    case 'tog': togglePath(d, a); return true
    case 'put': setPath(d, a, b); return true
    // strips to choose among (chooser.ts), ports (ports.ts)
    case 'choose-in': d.ui.sub = `grid|${a}|${b}|${c}`; return true
    case 'chosen': { const o = openChooser(d); o?.flip(d, a, o.n); return true }
    case 'chosen-clear': { const o = openChooser(d); o?.clear?.(d, o.n); return true }
    case 'osc-to': CHOOSERS.osc.flip(d, a, 0); return true
    case 'osc-clear': d.osc.to = {}; return true
    case 'osc-tab': d.ui.oscTab = Number(a); return true
    case 'osc-mode': d.osc.mode = OSC_MODES[(OSC_MODES.indexOf(d.osc.mode as (typeof OSC_MODES)[number]) + 1) % OSC_MODES.length]; return true
    case 'port-in': case 'port-out': case 'port-src': case 'port-dst': case 'port-rec': case 'port-usb': case 'port-key': openPort(d, verb.slice(5), a); return true
    case 'port-group': case 'port-pick': case 'port-none': case 'port-step': pressPort(d, verb, a); return true
    case 'solo': if (d.cue.solo) d.cue.solo = false; else if (a) d.cue.solo = true; else d.ui.over = 'CONFIRMATION|Turn SOLO on?|solo~ok'; return true
    case 'cue-mode': { const i = Number(a); d.cue.mix[i] = b === 'mix'; clearCue(d, i + 1); return true }
    case 'eq-flat': for (const i of [0, 1, 2, 3, 4, 5, 6, 7]) setPath(d, `${a}.bands.${i}.gain`, 0); return true
    case 'cue-clear': clearCue(d, Number(a) + 1); return true
    // CUE SETTINGS: a strip on CUE A or B, never on neither
    case 'cue-dest': { const k = Number(a); const v = d.cue.dest[k] ^ (1 << Number(b)); if (v) d.cue.dest[k] = v; return true }
    case 'cue-all': {
      const [from, to] = a === 'in' ? [0, CHANNELS] : [CHANNELS, CUES]
      const bit = 1 << Number(b)
      const all = d.cue.dest.slice(from, to).every((v) => v & bit)
      for (let k = from; k < to; k++) d.cue.dest[k] = all ? d.cue.dest[k] & ~bit || d.cue.dest[k] : d.cue.dest[k] | bit
      return true
    }
    case 'cue-page': d.ui.cueTop[a === 'in' ? 0 : 1] = Number(b); return true
    // a text field with its own keyboard window; the question over everything
    case 'text': editText(d, btn.slice(5)); return true
    case 'over-ok': {
      const cmd = d.ui.over.split('|')[2]?.replaceAll('~', '|') ?? ''
      d.ui.over = ''
      pressMenu(d, cmd)
      return true
    }
    case 'lib': d.ui.sub = btn; d.ui.lib = 1; return true
    case 'lib-pick': case 'lib-store': case 'lib-update': case 'lib-recall': case 'lib-delete': pressLibrary(d, verb, a, a === 'sure'); return true
    case 'sel-link': toggleSelLink(d, a); return true
    case 'hide-icons': d.ui.hideIcons = !d.ui.hideIcons; return true
  }
  return pressDante(d, verb, a, b) || pressTwin(d, verb, a) || pressFile(d, verb, a) || pressMaint(d, verb, a) || pressRack(d, btn) || pressRecorder(d, btn) || pressEvent(d, verb, a, b) || pressScene(d, verb, a, b) || pressJob(d, verb, a) || pressSystem(d, verb, a) || pressMidi(d, verb, a) || pressSetup(d, verb, a, b, c)
}

/** The knobs of a menu over each of the twelve screen encoders, by parameter name (model/menuParams.ts). */
export function menuKnobs(s: S): string[][] {
  const [menu, page] = s.ui.popup.split('/')
  const at = (o: Record<number, string[]>) => Array.from({ length: 12 }, (_, i) => o[i] ?? [])
  if (menu === 'scene') return at(sceneKnobs(s, page))
  if (menu === 'rack' || menu === 'ins') return at(rackKnobs(s))
  const midi = menu === 'setup' ? midiKnobs(s, page) : null
  if (midi) return at(midi)
  if (s.ui.sub.startsWith('dt-ha|')) return at(rioKnobs(s))
  if (s.ui.sub) return at(s.ui.sub.startsWith('lib|') ? { 3: ['lib-no'] } : s.ui.sub.startsWith('port|') ? { 1: ['port-group'] } : s.ui.sub.startsWith('udk|') ? { 1: ['udkcol-0'], 4: ['udkcol-1'], 7: ['udkcol-2'], 10: ['udkcol-3'] } : {})
  if (menu === 'patch') return page === 'name' ? at({ 1: ['top-0'], 4: ['top-1'], 6: ['top-2'], 9: ['top-3'] }) : at({ 0: ['grid-row'], 10: ['grid-col'] })
  if (page === 'card') return at(ioKnobs(s))
  if (menu === 'setup') return at(page === 'main' ? { 4: ['bright-contrast'], 5: ['bright-name'], 6: ['bright-color'], 7: ['bright-panel'], 8: ['bright-screen'], 9: ['bright-lamp'] } : page === 'spin' ? { 0: ['sptop-0'] } : page === 'spout' ? { 0: ['sptop-1'] } : page === 'date' ? Object.fromEntries([1, 2, 3, 4, 5, 6].map((e, i) => [e, [`date-${i}`]])) : page === 'net' || page === 'hynet' ? Object.fromEntries(['ip', 'mask', 'gw'].flatMap((k, i) => [0, 1, 2, 3].map((j) => [i * 4 + j, [`@setup.${page === 'net' ? 'net' : 'dnet'}.${k}.${j}`]]))) : {})
  if (menu === 'monitor') return at(monitorKnobs(s, page))
  return at({})
}

/** Over the encoders of MONITOR and its windows, from the places in the pictures (OM p.162-186). */
function monitorKnobs(s: S, page: string): Record<number, string[]> {
  const noise = s.osc.mode.includes('NOISE')
  const two = s.osc.mode === 'SINE WAVE 2CH'
  switch (page) {
    case 'main': return {
      0: ['@osc.level.0'], 1: ['@monitor.dimLevel', '@talk.gain'], 2: two ? ['@osc.level.1'] : [], 4: s.talk.input.port ? ['@talk.input.gain'] : [], 5: ['@monitor.fader.0'],
      7: ['@cue.level.0', '@cue.level.1'], 10: ['@monitor.fader.1'],
    }
    case 'settings': return { 2: ['@monitor.delay.0.ms', '@monitor.delay.1.ms'], 3: ['@monitor.dimCue'], 8: ['@monitor.dimLevel'], 9: ['@monitor.dimTalk'], 11: ['@monitor.fader.0', '@monitor.fader.1'] }
    case 'cue': return { 3: ['@cue.inTrim.0', '@cue.inTrim.1'], 4: ['@cue.dcaTrim.0', '@cue.dcaTrim.1'], 5: ['@cue.outTrim.0', '@cue.outTrim.1'], 9: ['@cue.level.0', '@cue.level.1'] }
    case 'cueset': return { 0: ['cuetop-0'], 6: ['cuetop-1'] }
    case 'osc': return noise
      ? { 3: ['@osc.level.0'], 4: ['@osc.hpf.freq'], 5: ['@osc.lpf.freq'], 6: s.osc.mode === 'BURST NOISE' ? ['@osc.width'] : [], 7: s.osc.mode === 'BURST NOISE' ? ['@osc.interval'] : [] }
      : { 3: ['@osc.level.0', ...(two ? ['@osc.level.1'] : [])], 4: ['@osc.freq.0', ...(two ? ['@osc.freq.1'] : [])] }
    case 'talk': return { 1: s.talk.input.port ? ['@talk.input.gain'] : [], 2: s.talk.input.port ? ['@talk.input.silk.texture'] : [], 4: ['@talk.gain', ...(s.talk.input.port ? ['@talk.input.hpf.freq'] : [])], 5: ['@talk.hpf.freq'], 11: ['@talk.dimBus'] }
  }
  // the EQ of MONITOR and CUE: a band over each encoder but the outer ones
  if (page === 'eq') { const path = s.ui.popup.split('/')[2]; return Object.fromEntries(Array.from({ length: 8 }, (_, i) => [Math.min(11, Math.round((69 + i * 127) / 85.6 - 0.5)), ['q', 'freq', 'gain'].map((k) => `@${path}.bands.${i}.${k}`)])) }
  return {}
}
