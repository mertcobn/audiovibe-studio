// MIDI (OM p.373-380): Program Changes recall scenes and are sent by a recall, Control Changes move what they are given and are sent
// when it moves; MMC runs the USB recorder, MIDI clock sets the tempo of plug-ins. The jacks are the computer's (../midi.ts).

import type { Draft } from 'immer'
import { faderDb, FADER_BOTTOM, FADER_TOP, levelPos } from '../ui/geo'
import { applyTempo } from './rack'
import { askRecorder } from './recorderMenu'
import { recallScene } from './scenes'
import { type Pm7State } from './state'
import { isChannel, levelOf, setLevel, stripOf } from './strips'
import { stripWord } from './udkMenu'
export { onMidiSend, programFor } from './midiSend'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>
type Bytes = readonly number[]

const chOf = (word: string) => Number(word.slice(2)) - 1

/** Whether the browser is to be asked for its MIDI ports. */
export const midiWanted = (s: S) => {
  const m = s.setup.midi
  return m.pcTx || m.pcRx || m.pcEcho || m.ccTx || m.ccRx || m.ccEcho || m.echo || s.events.source.startsWith('MTC') || /^setup\/(gpi|pc|cc)$/.test(s.ui.popup)
    || Object.values(s.rack.units).some((u) => u?.tempo === 'MIDI CLK') || s.udk.keys.some((b) => b.some((a) => a.startsWith('MIDI')))
}

// ---- Control Change: 'MODE|PARAMETER1|PARAMETER2' in the words of its window (udkMenu.ts CC_TREE)

const idOf = (mode: string) => stripWord(mode.replace(/^(CH|MIX|DCA)(\d)/, '$1 $2'))
interface Target { get: (s: S) => number; set: (d: D, v: number) => void }
const key = (get: (s: S) => boolean | undefined, set: (d: D, on: boolean) => void): Target => ({ get: (s) => (get(s) ? 127 : 0), set: (d, v) => { const on = v >= 64; if (!!get(d) !== on) set(d, on) } })

function targetOf(assign: string): Target | null {
  const [mode, a = ''] = assign.split('|')
  if (mode === 'MUTE MASTER') { const i = Number(a.slice(7)) - 1; return key((s) => s.muteGroups[i], (d, on) => { d.muteGroups[i] = on }) }
  const id = idOf(mode)
  const x = (s: S) => stripOf(s, id)
  const ch = (d: S) => { const c = x(d); return isChannel(c) ? c : undefined }
  switch (a) {
    // the travel of the fader in 14 bits; H alone in 7. TODO(verify) the scale: it is in the data list
    case 'FADER H': case 'FADER L': {
      const low = `${mode}|FADER L`
      const both = (s: S) => s.setup.cc.includes(low) && s.setup.cc.includes(`${mode}|FADER H`)
      const at = (s: S) => Math.round(levelPos(levelOf(s, id).fader) * 16383)
      return {
        get: (s) => (a === 'FADER L' ? at(s) & 127 : both(s) ? at(s) >> 7 : Math.round(levelPos(levelOf(s, id).fader) * 127)),
        set: (d, v) => {
          const pos = !both(d) ? (a === 'FADER H' ? v / 127 : at(d) / 16383) : (a === 'FADER H' ? (v << 7) | (at(d) & 127) : (at(d) & ~127) | v) / 16383
          setLevel(d, id, faderDb(FADER_BOTTOM - pos * (FADER_BOTTOM - FADER_TOP)))
        },
      }
    }
    case 'CH ON': return key((s) => levelOf(s, id).on, (d, on) => { const t = id.startsWith('dca') ? d.dcas[Number(id.slice(4)) - 1] : x(d); if (t) t.on = on })
    case 'PHASE': return key((s) => ch(s)?.invert, (d, on) => { const c = ch(d); if (c) c.invert = on })
    case 'INSERT1': case 'INSERT2': { const i = a === 'INSERT2' ? 1 : 0; return key((s) => x(s)?.insert[i], (d, on) => { x(d)!.insert[i] = on }) }
    case 'DIRECT OUT': return key((s) => ch(s)?.direct.on, (d, on) => { const c = ch(d); if (c) c.direct.on = on })
    case 'PAN/BALANCE': return { get: (s) => Math.min(127, (x(s)?.pan ?? 0) + 64), set: (d, v) => { x(d)!.pan = Math.max(-63, v - 64) } }
    case 'TO ST A': case 'TO ST B': {
      const i = a.endsWith('B') ? 1 : 0
      const to = (s: S) => (x(s) as { toStereo?: boolean[] } | undefined)?.toStereo
      return key((s) => to(s)?.[i], (d, on) => { const t = to(d); if (t) t[i] = on })
    }
  }
  return null
}
/** The Control Changes of what an edit changed. */
export function ccSent(old: Pm7State, now: Pm7State): number[][] {
  if (old === now || !now.setup.midi.ccTx) return []
  return now.setup.cc.flatMap((a, no) => {
    const t = a ? targetOf(a) : null
    if (!t) return []
    const v = t.get(now)
    return v === t.get(old) ? [] : [[0xb0 | chOf(now.setup.midi.txCh), no, v]]
  })
}

// ---- what comes in

/** MMC commands (OM p.373). */
const MMC: Record<number, string> = { 1: 'stop', 2: 'play', 3: 'play', 4: 'ff', 5: 'rew', 6: 'rec', 9: 'pause' }

export function receive(d: D, b: Bytes): void {
  const m = d.setup.midi
  const kind = b[0] & 0xf0
  const ch = b[0] & 15
  const rx = chOf(m.rxCh)
  const single = m.pcMode === 'SINGLE'
  if (kind === 0xb0) {
    // Bank Select: MSB, LSB. TODO(verify) BANK 1 is LSB 0
    if ((b[1] === 0 || b[1] === 32) && m.pcRx && single && m.bankSel && (ch === rx || m.omni)) d.ui.midi.bank[b[1] ? 1 : 0] = b[2]
    const t = m.ccRx && ch === rx ? targetOf(d.setup.cc[b[1]] ?? '') : null
    t?.set(d, b[2])
  } else if (kind === 0xc0 && m.pcRx) {
    if (single && ch !== rx && !m.omni) return
    const row = !single ? ch : m.bankSel ? d.ui.midi.bank[0] * 128 + d.ui.midi.bank[1] : rx
    const num = d.setup.pc[`${row + 1}|${b[1] + 1}`]
    if (num !== undefined) recallScene(d, num)
  } else if (b[0] === 0xf0 && b[1] === 0x7f && b[3] === 6 && MMC[b[4]]) askRecorder(d, MMC[b[4]])
}
/** ECHO: sent on as it came. */
export function echoes(s: S, b: Bytes): boolean {
  const m = s.setup.midi
  const kind = b[0] & 0xf0
  return kind === 0xc0 ? m.pcEcho : kind === 0xb0 ? m.ccEcho : m.echo
}
/** MIDI clock: the plug-ins whose tempo follows it. */
export function clockTempo(d: D, bpm: number): void {
  const v = Math.round(Math.min(300, Math.max(20, bpm)))
  for (const u of Object.values(d.rack.units)) if (u?.tempo === 'MIDI CLK' && u.bpm !== v) { u.bpm = v; applyTempo(u) }
}
