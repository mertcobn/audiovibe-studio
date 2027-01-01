// The functions USER DEFINED KEYS and KNOBS of the DM7 Control can take (RM p.389-403), by the manual's own names. Left out: what this site
// does not have (AUTOMIXER, surround, GPI, GEQ on faders …; the list is in docs/kaynaklar/dm7-farklar.md).

import type { Draft } from 'immer'
import { brightnessBank, ctlBay, isRemote, type CtlAssign } from '../../model/ctl'
import { request } from '../../model/confirm'
import { clearCue, cuedIds, cuedOut, setCued, setCueMode, toggleCueOut } from '../../model/cue'
import { DAW_AUTO_MODES, dawAll, dawKey, shiftDaw, type DawKey } from '../../model/dawRemote'
import { saveInternal } from '../../model/files'
import { selectTalkGroup } from '../../model/monitor'
import { bankOf, pressBank, type Bay } from '../../model/panel'
import { onState, pressOn, selectStrip, turnField } from '../../model/pref'
import { tapTempo } from '../../model/rack'
import { closeRoll } from '../../model/rollOut'
import { recallNext, recallNo, recall, stepCtlScene, store, update } from './scene'
import { undoRecall, undoUpdate } from '../../model/scenes'
import { CHANNELS, DCAS, MATRICES, MIXES, MUTE_GROUPS, type Dm7State } from '../../model/state'
import { turnTt } from '../screen/touch'

type D = Draft<Dm7State>
export interface KeyFn { press: (d: D) => void; release?: (d: D) => void; lit?: (s: Dm7State) => boolean }
export type KnobFn = (d: D, n: number) => void

const nums = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
const spans = (n: number) => Array.from({ length: n / 12 }, (_, i) => `${i * 12 + 1}-${i * 12 + 12}`)
const plain = (d: D) => d as Dm7State

const DAW_KEYS: [string, DawKey][] = [['Go To Project Start', 'start'], ['Go To Prev Marker', 'prev'], ['Rewind', 'rew'], ['Fast Forward', 'ff'], ['Go To Next Marker', 'next'], ['Go To Project End', 'end'], ['Cycle', 'cycle'], ['Stop', 'stop'], ['Play', 'play'], ['Rec', 'rec']]
const dawLit: Partial<Record<DawKey, (s: Dm7State) => boolean>> = { cycle: (s) => s.daw.cycle, play: (s) => s.daw.play, rec: (s) => s.daw.rec }

/** ON of any strip, by its id. */
export function muteOf(s: Dm7State | D, id: string): { mute: boolean } | null {
  const [kind, n] = id.split(' ')
  const i = Number(n) - 1
  return kind === 'st' ? s.stereo : kind === 'mono' ? s.mono : kind === 'mix' ? s.mixes[i] : kind === 'mtx' ? s.matrices[i] : kind === 'dca' ? s.dcas[i] : null
}
export function toggleOn(d: D, id: string): void {
  if (id.startsWith('ch ')) return pressOn(d, Number(id.slice(3)) - 1)
  if (id === 'mon') { d.monitor.out = !d.monitor.out; return }
  const b = muteOf(d, id)
  if (b) b.mute = !b.mute
}
export const isOn = (s: Dm7State, id: string): boolean => (id.startsWith('ch ') ? onState(s, Number(id.slice(3)) - 1) !== 'off' : id === 'mon' ? s.monitor.out : muteOf(s, id)?.mute === false)

const STRIPS: [string, string][] = [
  ...nums(CHANNELS).map((n): [string, string] => [`CH|${n}`, `ch ${n}`]), ...nums(MIXES).map((n): [string, string] => [`MX|${n}`, `mix ${n}`]),
  ...nums(MATRICES).map((n): [string, string] => [`MATRIX|${n}`, `mtx ${n}`]), ['STEREO|A', 'st'], ['STEREO|B', 'mono'], ...nums(DCAS).map((n): [string, string] => [`DCA|${n}`, `dca ${n}`]),
]

function keyFns(): Map<string, KeyFn> {
  const m = new Map<string, KeyFn>()
  const add = (id: string, press: KeyFn['press'], lit?: KeyFn['lit'], release?: KeyFn['release']) => m.set(id, { press, lit, release })
  // ---- Brightness: in Remote the unit has no part in the DM7's (RM p.158)
  for (const b of ['A', 'B']) add(`Brightness|Bank Select|${b}`, (d) => { if (!isRemote(plain(d))) brightnessBank(d, b) }, (s) => !isRemote(s) && s.setup.bank === b)
  add('Brightness|Bank Select|Toggle', (d) => { if (!isRemote(plain(d))) brightnessBank(d, d.setup.bank === 'A' ? 'B' : 'A') })
  // ---- channels
  for (const [p, id] of STRIPS) add(`CH ON|Specific CH|${p}`, (d) => toggleOn(d, id), (s) => isOn(s, id))
  const step = (n: number) => (d: D) => { d.ui.selOut = ''; d.ui.selected = Math.max(0, Math.min(CHANNELS - 1, d.ui.selected + n)) }
  add('CH Select|Inc', step(1))
  add('CH Select|Dec', step(-1))
  for (const [p, id] of STRIPS) if (!p.startsWith('DCA')) add(`CH Select|Specific CH|${p}`, (d) => selectStrip(d, id), (s) => (id.startsWith('ch ') ? !s.ui.selOut && s.ui.selected === Number(id.slice(3)) - 1 : s.ui.selOut === id))
  // ---- CUE
  for (const [k, c] of [[0, 'A'], [1, 'B']] as const) {
    add(`CUE|Output|${c}`, (d) => { d.monitor.cues[k].out = !d.monitor.cues[k].out }, (s) => s.monitor.cues[k].out)
    add(`CUE|Clear CUE|CUE ${c}`, (d) => { for (const id of cuedIds(plain(d))) if (!id.startsWith('ch ') ? !k : (d.monitor.cueDest[Number(id.slice(3)) - 1] ?? 'A').includes(c)) setCued(d, id, false) })
    add(`CUE|CUE Mode|${c}`, (d) => { if (k) d.monitor.cues[1].mode = d.monitor.cues[1].mode === 'mix' ? 'last' : 'mix'; else setCueMode(d, d.monitor.cueMode === 'mix' ? 'last' : 'mix') }, (s) => (k ? s.monitor.cues[1].mode : s.monitor.cueMode) === 'last')
    add(`CUE|CUE Interruption|Monitor ${c}`, (d) => { d.monitor.mon[k].cueInt = !d.monitor.mon[k].cueInt }, (s) => s.monitor.mon[k].cueInt)
    const point = (name: string, key: 'inPt' | 'dcaPt' | 'outPt', list: string[]) => add(`CUE|${name} CUE Point|${c}`, (d) => {
      const q = d.monitor.cues[k]
      if (!k && key === 'inPt') d.monitor.cuePost = false
      q[key] = list[(list.indexOf(q[key]) + 1) % list.length]
    })
    point('Input', 'inPt', ['PFL PRE FILTER', 'PFL', 'AFL', 'POST PAN'])
    point('DCA', 'dcaPt', ['PRE PAN', 'POST PAN'])
    point('Output', 'outPt', ['PFL', 'AFL'])
  }
  add('CUE|Clear CUE|CUE A+B', clearCue, (s) => cuedIds(s).length > 0)
  for (const [p, id] of STRIPS) add(`CUE|Specific CH|${p}`, (d) => toggleCueOut(d, id), (s) => cuedOut(s, id))
  add('CUE|Fader CUE Release|ON', (d) => { d.monitor.cueRelease = !d.monitor.cueRelease }, (s) => s.monitor.cueRelease)
  add('CUE|Backstop PFL|ON', (d) => { d.monitor.backstop = !d.monitor.backstop }, (s) => s.monitor.backstop)
  // ---- DAW Remote, Live Rec (the console's own copy of the DAW, model/dawRemote.ts)
  for (const [t, k] of DAW_KEYS) {
    add(`DAW Remote|Transport|${t}`, (d) => dawKey(d, k), dawLit[k])
    add(`Live Rec|Transport|${t === 'Play' ? 'Start' : t}`, (d) => dawKey(d, k), dawLit[k])
  }
  add('DAW Remote|Jog Wheel|Scrub', (d) => { d.daw.scrub = !d.daw.scrub; d.ctl.shuttle = false }, (s) => s.daw.scrub)
  add('DAW Remote|Jog Wheel|Shuttle', (d) => { d.ctl.shuttle = !d.ctl.shuttle; d.daw.scrub = false }, (s) => s.ctl.shuttle)
  for (const mode of DAW_AUTO_MODES) add(`DAW Remote|Automation|${mode}`, (d) => { d.daw.mode = mode }, (s) => s.daw.mode === mode)
  add('DAW Remote|Automation|Trim', (d) => { d.daw.trim = !d.daw.trim }, (s) => s.daw.trim)
  add('DAW Remote|Automation|Read All', (d) => dawAll(d, 'read'))
  add('DAW Remote|Automation|Write All', (d) => dawAll(d, 'write'))
  for (const [t, n] of [['Ch Left', -1], ['Ch Right', 1], ['Bank Left', -12], ['Bank Right', 12]] as const) add(`DAW Remote|Fader Bank|${t}`, (d) => shiftDaw(d, n))
  add('DAW Remote|Rec Ready All', (d) => dawAll(d, 'rec'))
  add('DAW Remote|Clear Mute', (d) => dawAll(d, 'unmute'))
  add('DAW Remote|Clear Solo', (d) => dawAll(d, 'unsolo'))
  for (const t of ['DAW', 'Scene List', 'Touch and Turn']) add(`DM7 CONTROL|Jog Wheel Target|${t}`, (d) => { d.ctl.jogTarget = t }, (s) => s.ctl.jogTarget === t)
  for (const n of nums(16)) add(`Effect Bypass|FX Rack ${n}`, (d) => { d.rack.fx[n - 1].on = !d.rack.fx[n - 1].on }, (s) => !s.rack.fx[n - 1].on)
  // ---- the DM7's fader banks; the unit's own bay is the one it belongs to (RM p.158 k)
  for (const [name, of] of [['This Bay', (s: Dm7State) => ctlBay(s)], ['Bay C', () => 1], ['Bay L', () => 0]] as [string, (s: Dm7State) => Bay][]) {
    const layer = (s: Dm7State, b: Bay) => (b ? s.ui.layerC : s.ui.layerL)
    spans(CHANNELS).forEach((t, k) => add(`Fader Bank Select|${name}|CH ${t}`, (d) => {
      const b = of(plain(d))
      closeRoll(d)
      if (b) d.ui.layerC = k
      else d.ui.layerL = k
      pressBank(d, b, 0)
    }, (s) => bankOf(s, of(s)) === 0 && layer(s, of(s)) === k))
    ;(['MX', 'DCA'] as const).forEach((t, k) => add(`Fader Bank Select|${name}|${t}`, (d) => { const b = of(plain(d)); pressBank(d, b, k + 1); if (k) d.ui[b ? 'dawC' : 'dawL'] = -1 }, (s) => bankOf(s, of(s)) === k + 1 && (!k || s.ui[of(s) ? 'dawC' : 'dawL'] < 0)))
    add(`Fader Bank Select|${name}|DAW`, (d) => { const b = of(plain(d)); pressBank(d, b, 2); const key = b ? 'dawC' : 'dawL'; if (d.ui[key] < 0) d.ui[key] = b * 12 }, (s) => bankOf(s, of(s)) === 2 && s.ui[of(s) ? 'dawC' : 'dawL'] >= 0)
  }
  for (const n of nums(CHANNELS)) add(`Input A/B|CH ${n}`, (d) => { d.patch.useB[n - 1] = !d.patch.useB[n - 1] }, (s) => s.patch.useB[n - 1])
  // ---- Monitor
  add('Monitor|Common|Dimmer On', (d) => { const on = !(d.monitor.dim && d.monitor.dimB); d.monitor.dim = d.monitor.dimB = on }, (s) => s.monitor.dim && s.monitor.dimB)
  for (const [k, c] of [[0, 'A'], [1, 'B']] as const) {
    const [out, src, dim] = ([['out', 'srcA', 'dim'], ['outB', 'srcB', 'dimB']] as const)[k]
    add(`Monitor|Monitor ${c}|Output`, (d) => { d.monitor[out] = !d.monitor[out] }, (s) => s.monitor[out])
    for (const n of nums(8)) add(`Monitor|Monitor ${c}|Source Select|Define ${n}`, (d) => { d.monitor[src] = n - 1 }, (s) => s.monitor[src] === n - 1)
    add(`Monitor|Monitor ${c}|Dimmer ON`, (d) => { d.monitor[dim] = !d.monitor[dim] }, (s) => s.monitor[dim])
    add(`Monitor|Monitor ${c}|Mono`, (d) => toggleMono(d, k), (s) => s.monitor.mon[k].mode === 'MONO')
    if (!k) for (const sp of SPEAKERS) add(`Monitor|Monitor A|Speaker Select|${sp}`, (d) => { d.monitor.speaker = sp }, (s) => s.monitor.speaker === sp)
  }
  // ---- mutes, oscillator, recorder
  for (const n of nums(MUTE_GROUPS)) add(`Mute Group Control|Mute ${n}`, (d) => { d.muteGroups[n - 1] = !d.muteGroups[n - 1] }, (s) => s.muteGroups[n - 1])
  add('Mute Group Control|All Mute', (d) => { d.muteGroups.fill(!d.muteGroups.every(Boolean)) }, (s) => s.muteGroups.every(Boolean))
  add('Oscillator|ON', (d) => { d.monitor.osc.on = !d.monitor.osc.on }, (s) => s.monitor.osc.on)
  for (const [t, key, n] of [['CH', 'chs', CHANNELS], ['MX', 'mixes', MIXES], ['MATRIX', 'mtx', MATRICES]] as const) for (const i of nums(n)) add(`Oscillator|Direct Assign|${t}|${i}`, (d) => { d.monitor.osc[key][i - 1] = !d.monitor.osc[key][i - 1] }, (s) => s.monitor.osc[key][i - 1])
  for (const [t, key] of [['STEREO A', 'st'], ['STEREO B', 'stb'], ['Monitor', 'mon']] as const) add(`Oscillator|Direct Assign|${t}`, (d) => { d.monitor.osc[key] = !d.monitor.osc[key] }, (s) => s.monitor.osc[key])
  const rec = (cmd: string) => (d: D) => { d.ui.kbdOut = cmd }
  for (const [t, cmd] of [['Play', 'play'], ['Pause', 'play'], ['Stop', 'stop'], ['Next', 'ff'], ['Previous', 'rew'], ['Rec', 'rec'], ['Rec & Start', 'rec\nplay']]) add(`Recorder|Transport|${t}`, rec(cmd))
  for (const [t, n] of [['FF', 1], ['Rew', -1]] as const) add(`Recorder|Transport|${t}`, rec(`wind ${n}`), undefined, rec('wind 0'))
  add('Save File|Internal', saveInternal)
  // ---- scenes
  add('Scene|Inc Recall', (d) => recallNext(d, 1))
  add('Scene|Dec Recall', (d) => recallNext(d, -1))
  for (const n of nums(500)) add(`Scene|Direct Recall|${n}`, (d) => recallNo(d, n), (s) => s.ui.sceneCur === n)
  add('Scene|Recall Undo', undoRecall)
  add('Scene|Update Undo', undoUpdate)
  add('Scene|Inc', (d) => stepCtlScene(d, 1))
  add('Scene|Dec', (d) => stepCtlScene(d, -1))
  add('Scene|Recall', recall)
  add('Scene|Store', store)
  add('Scene|Update', update)
  // ---- SENDS ON FADER, SOLO, TALKBACK, TAP
  for (const n of nums(MIXES)) {
    add(`Sends On Fader|MX ${n}|Normal`, (d) => { d.ui.sof = d.ui.sof === n - 1 ? -1 : n - 1; if (d.ui.sof >= 0) d.ui.sofLast = d.ui.sof }, (s) => s.ui.sof === n - 1)
    add(`Sends On Fader|MX ${n}|With CUE`, (d) => {
      const on = d.ui.sof !== n - 1
      for (const id of cuedIds(plain(d))) if (/^(mix|mtx|st|mono)/.test(id)) setCued(d, id, false)
      d.ui.sof = on ? n - 1 : -1
      if (on) { d.ui.sofLast = n - 1; setCued(d, `mix ${n}`, true) }
    }, (s) => s.ui.sof === n - 1 && cuedOut(s, `mix ${n}`))
  }
  add('Solo|On', (d) => { if (d.monitor.solo) d.monitor.solo = false; else request(d, 'solo') }, (s) => s.monitor.solo)
  for (const g of [-1, ...nums(8).map((n) => n - 1)]) {
    const name = g < 0 ? 'Current Group' : `Group ${g + 1}`
    const mine = (s: Dm7State) => s.ui.talkback && (g < 0 || s.monitor.talkback.group === g)
    add(`Talkback|On|Latch|${name}`, (d) => { const on = !mine(plain(d)); if (g >= 0) selectTalkGroup(d, g); d.ui.talkback = on }, mine)
    add(`Talkback|On|Unlatch|${name}`, (d) => { if (g >= 0) selectTalkGroup(d, g); d.ui.talkback = true }, mine, (d) => { d.ui.talkback = false })
    if (g >= 0) add(`Talkback|Talk Group|${g + 1}`, (d) => selectTalkGroup(d, g), (s) => s.monitor.talkback.group === g)
  }
  for (const n of nums(4)) add(`TAP Tempo|Tempo ${n}`, (d) => tapTempo(d, n - 1))
  return m
}
export const SPEAKERS = ['MAIN', 'ALT1', 'ALT2'] as const
/** MONITOR [MONO] (RM p.43 c): Out Mode MONO, and back to LCR. */
export function toggleMono(d: D, k: 0 | 1): void {
  const x = d.monitor.mon[k]
  x.mode = x.mode === 'MONO' ? 'LCR' : 'MONO'
}

// ---- knobs
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
/** Turns channel `ch`'s (-1: the selected one's) field as TOUCH AND TURN would, without taking the knob from the screen. */
const turnCh = (ch: number, id: string): KnobFn => (d, n) => {
  const { selected, tt } = d.ui
  if (ch >= 0) d.ui.selected = ch
  d.ui.tt = id
  turnTt(d, n)
  Object.assign(d.ui, { selected, tt })
}
const turnF = (path: string): KnobFn => (d, n) => void turnField(d, `f:${path}`, n)
const DYN: [string, string][] = [['Threshold', 'threshold'], ['Range', 'range'], ['Ratio', 'ratio'], ['Frequency', 'freq'], ['Attack', 'attack'], ['Hold', 'hold'], ['Release', 'release'], ['OutGain', 'gain'], ['Knee', 'knee']]

function knobFns(): Map<string, KnobFn> {
  const m = new Map<string, KnobFn>()
  const light = (key: 'lcd' | 'bar' | 'panel'): KnobFn => (d, n) => { const l = isRemote(plain(d)) ? d.ctl.lights : d.setup.lights; l[key] = clamp(l[key] + n, 0, 15) }
  m.set('Brightness|Light', (d, n) => { d.ctl.lamp = clamp(d.ctl.lamp + n, 0, 15) })
  m.set('Brightness|Mini LCD', light('lcd'))
  m.set('Brightness|Color Bar', light('bar'))
  m.set('Brightness|Panel', light('panel'))
  m.set('Brightness|Screen', (d, n) => { if (!isRemote(plain(d))) d.setup.brightness = clamp(d.setup.brightness + n, 1, 4) })
  const per = (name: string, make: (ch: number) => KnobFn) => {
    m.set(`${name}|Selected Ch`, make(-1))
    for (const c of nums(CHANNELS)) m.set(`${name}|CH ${c}`, make(c - 1))
  }
  const field = (name: string, id: string) => per(name, (ch) => turnCh(ch, id))
  /** A path in the channel. */
  const path = (name: string, p: string) => per(name, (ch) => (d, n) => void turnField(d, `f:channels.${ch < 0 ? d.ui.selected : ch}.${p}`, n))
  field('Input Gain|Analog Gain', 'gain')
  field('Input Gain|Digital Gain', 'dgain')
  field('TO STEREO|Pan/Bal', 'pan')
  path('TO STEREO|CSR', 'csr')
  for (const x of nums(MIXES)) field(`TO MX Level|MX ${x}`, `send${x - 1}`)
  for (const x of nums(MATRICES)) path(`TO MT Level|MT ${x}`, `mtx.${x - 1}.level`)
  for (const [k, name] of [['dyn1', 'DYN 1'], ['dyn2', 'DYN 2']]) for (const [t, p] of DYN) per(`${name}|${t}`, (ch) => (d, n) => void turnField(d, `d:${ch < 0 ? d.ui.selected : ch}.${k}.${p}`, n))
  path('Delay|Delay Time', 'delay.ms')
  for (const b of nums(4)) for (const [t, q] of [['Q', 'q'], ['Frequency', 'f'], ['Gain', 'g']]) field(`EQ|Band ${b} ${t}`, `eq${b - 1}${q}`)
  field('Filter|HPF Freq', 'hpf')
  path('Filter|LPF Freq', 'lpf.freq')
  const faders: [string, string][] = [
    ...nums(CHANNELS).map((n): [string, string] => [`CH ${n}`, `channels.${n - 1}`]), ...nums(MIXES).map((n): [string, string] => [`MX ${n}`, `mixes.${n - 1}`]), ...nums(MATRICES).map((n): [string, string] => [`MT ${n}`, `matrices.${n - 1}`]),
    ['ST A', 'stereo'], ['ST B', 'mono'], ...nums(DCAS).map((n): [string, string] => [`DCA ${n}`, `dcas.${n - 1}`]),
  ]
  for (const [t, p] of faders) m.set(`Ch Fader|${t}`, turnF(`${p}.fader`))
  for (const [k, c] of [[0, 'A'], [1, 'B']] as const) {
    for (const [t, p] of [['Input PFL Trim', 'inTrim'], ['DCA Trim', 'dcaTrim'], ['Output PFL Trim', 'outTrim']]) m.set(`CUE|CUE ${c}|${t}`, turnF(`monitor.cues.${k}.${p}`))
    m.set(`CUE|CUE ${c}|CUE Level`, k ? turnF('monitor.cues.1.level') : (d, n) => { d.monitor.cueLevel = d.monitor.cues[0].level = clamp(d.monitor.cueLevel + n, -30, 10) })
    m.set(`Monitor|Monitor ${c}|Delay`, turnF(`monitor.mon.${k}.delay.ms`))
    m.set(`Monitor|Monitor ${c}|Fader`, turnF(k ? 'monitor.levelB' : 'monitor.level'))
  }
  m.set('Monitor|Common|Dimmer Level', turnF('monitor.dimLevel'))
  for (const [t, p] of [['Level', 'level'], ['Sine2 Level', 'level2'], ['Sine1 Frequency', 'freq'], ['Sine2 Frequency', 'freq2']]) m.set(`Oscillator|${t}`, turnF(`monitor.osc.${p}`))
  m.set('Phones|Level', turnF('monitor.phones'))
  return m
}

let keys: Map<string, KeyFn> | null = null
let knobs: Map<string, KnobFn> | null = null
export const keyFn = (id: string): KeyFn | undefined => (keys ??= keyFns()).get(id)
export const knobFn = (id: string): KnobFn | undefined => (knobs ??= knobFns()).get(id)
/** The choices of the next field when `path` is picked so far: Function, then Parameter 1-3. */
const trees: Partial<Record<'keys' | 'knobs', Map<string, string[]>>> = {}
export function choices(of: 'keys' | 'knobs', path: string): string[] {
  let t = trees[of]
  if (!t) {
    t = trees[of] = new Map([['', []]])
    for (const id of (of === 'keys' ? (keys ??= keyFns()) : (knobs ??= knobFns())).keys()) {
      const p = id.split('|')
      p.forEach((x, i) => {
        const at = p.slice(0, i).join('|')
        const l = t!.get(at) ?? []
        if (!l.includes(x)) { l.push(x); t!.set(at, l) }
      })
    }
  }
  return t.get(path) ?? []
}
/** `path` with the first choice of every field still open. */
export function complete(of: 'keys' | 'knobs', path: string): string {
  let p = path
  for (let next = choices(of, p); p && next.length; next = choices(of, p)) p += `|${next[0]}`
  return p
}

/** What the LCD prints for an assignment: title and three lines, as on the photo ('MONITOR' / 'MONITOR A' / 'DEFINE 1'). */
const SHORT: [RegExp, string][] = [[/GO TO PROJECT /, 'PROJECT '], [/GO TO (PREV|NEXT) MARKER/, '$1 MARK'], [/SPECIFIC CH\|/, ''], [/SOURCE SELECT\||SPEAKER SELECT\||BANK SELECT\|(?=TOG)/, ''], [/BANK SELECT\|/, 'BANK|'], [/MUTE GROUP CONTROL/, 'MUTE'], [/SENDS ON FADER/, 'SENDS ON|FADER'], [/FADER BANK SELECT/, 'FADER BANK'],
  [/DIRECT ASSIGN\|/, 'ASSIGN|'], [/CUE INTERRUPTION/, 'CUE INT'], [/JOG WHEEL TARGET/, 'JOG TARGET'], [/FADER CUE RELEASE/, 'CUE RELEASE'], [/TOUCH AND TURN/, 'TOUCH&TURN'], [/CURRENT GROUP/, 'CURRENT'], [/FAST FORWARD/, 'FF'], [/INPUT CUE POINT/, 'INPUT POINT'], [/DCA CUE POINT/, 'DCA POINT'], [/OUTPUT CUE POINT/, 'OUT POINT']]
export function lcdLines(a: CtlAssign): string[] {
  if (!a.fn) return [a.label]
  const t = SHORT.reduce((x, [r, to]) => x.replace(r, to), a.fn.toUpperCase()).split('|')
  // a strip is one word: 'CH' '12'
  const i = t.findIndex((x, k) => k > 0 && /^(CH|MX|MATRIX|STEREO|DCA)$/.test(x) && t[k + 1])
  if (i > 0) t.splice(i, 2, `${t[i]} ${t[i + 1]}`)
  return a.label ? [a.label, '', '', t.slice(1).at(-1) ?? ''] : t.slice(0, 4)
}
/** A knob's one name: 'MiniLCD', 'ColorBar' as on the photo; any other its parameters. */
export function knobLines(a: CtlAssign): string[] {
  if (!a.fn) return [a.label]
  const p = a.fn.split('|')
  return p[0] === 'Brightness' ? [a.label || p[1].replace(' ', '')] : [a.label || p[0], ...p.slice(1)]
}

