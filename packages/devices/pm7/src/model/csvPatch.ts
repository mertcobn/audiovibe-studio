// The CSV files of the other patches (OM p.352): INPUT and OUTPUT INSERT I/O, PORT-RACK and RECORDING. The words of the cells are Yamaha's
// (Data List p.58-59). TODO(verify) the columns and their headings, which it does not print.

import type { Draft } from 'immer'
import { allOutputs, outputCell, RACK_OUT0, RACK_OUTS, rackOut } from './patch'
import { blockOf, boardOut, clearBlock, geqs, mountBoard, mounted, portOf, rackPort, setSource, sourceOf, type Block } from './rack'
import { RACK_LETTERS } from './rackState'
import { CHANNELS, MATRICES, MIXES, type Pm7State } from './state'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>

const LR: Record<string, string> = { l: 'L', r: 'R', c: 'C' }
const LONG: Record<string, string> = { mix: 'MIX', mtx: 'MATRIX', st: 'STEREO', mon: 'MONITOR', cue: 'CUE', ph: 'PHONE' }
/** The spelling every cell is compared in: capitals, no brackets, the longer words of the list cut to the short ones. */
export const plain = (cell: string) => cell.toUpperCase().replace(/[[\]]/g, ' ').replace(/\bCONSOLE(?=\d)/g, 'CS').replace(/\bMAIN(?=\d)/g, 'M').replace(/\bINSERT/g, 'INS').replace(/\bINPUT CHANNEL DIRECT OUTPUT\b/g, 'DIR OUT')
  .replace(/\b(INPUT CHANNEL|CHANNEL|RACK)\b/g, ' ').replace(/\bPLUG-?IN\b/g, 'PLUGIN').replace(/\b(STEREO|STETEO) OUTPUT\b/g, 'STEREO').replace(/\bSTETEO\b/g, 'STEREO').replace(/\bTALKBACK OUTPUT\b/g, 'TB').replace(/\bUSB PLAYBACK OUTPUT\b/g, 'PB')
  .replace(/\bLEFT\b/g, 'L').replace(/\bRIGHT\b/g, 'R').replace(/\bCENTER\b/g, 'C').replace(/\s+/g, ' ').trim()
export const isNone = (w: string) => !w || w === 'NONE' || w === 'NO ASSIGN'

/** A source of an output, a rack or the recorder as a file names it: 'mix 3' → 'MIX [3]', 'ins 0 1 ch 5' → 'INS1B [5]'. */
export function sourceWord(x: string): string {
  const m = /^i(?:ns|out) (\d) (\d) (.+)$/.exec(x)
  const [kind, a = '', b = ''] = (m ? m[3] : x).split(' ')
  const single = /^(mon|cue|ph)$/.test(kind)
  const pre = m ? `${single && m[2] === '0' ? 'INS' : `INS${Number(m[1]) + 1}${'ABCD'[Number(m[2])]}`} ` : ''
  if (kind === 'tb') return 'TB [1]'
  if (kind === 'dout') return `DIR OUT [${a}]`
  if (kind === 'ch') return m ? `${pre}[${a}]` : `DIR OUT [${a}]`
  if (!LONG[kind]) return 'NONE'
  return `${pre}${LONG[kind]} ${b ? `${a.toUpperCase()} ${LR[b]}` : `[${a}]`}`
}
/** The source a cell names, '' for none; undefined for a word of another console or of nothing here. */
export function readSource(cell: string): string | undefined {
  const w = plain(cell)
  if (isNone(w)) return ''
  const m = /^INS(?:([12])([A-D]))?(?: |$)(.*)$/.exec(w)
  const pre = m ? `ins ${m[1] ? Number(m[1]) - 1 : 0} ${m[2] ? 'ABCD'.indexOf(m[2]) : 0} ` : ''
  const rest = m ? m[3] : w
  const upTo = (kind: string, n: string, max: number) => (Number(n) >= 1 && Number(n) <= max ? `${pre}${kind} ${Number(n)}` : undefined)
  let x = /^(\d+)$/.exec(rest)
  if (x) return m?.[1] ? upTo('ch', x[1], CHANNELS) : undefined
  x = /^(MIX|MATRIX|DIR OUT|TB) (\d+)$/.exec(rest)
  if (x) return x[1] === 'TB' ? (x[2] === '1' && !m ? 'tb' : undefined) : x[1] === 'DIR OUT' ? (m ? undefined : upTo('dout', x[2], CHANNELS)) : upTo(x[1] === 'MIX' ? 'mix' : 'mtx', x[2], x[1] === 'MIX' ? MIXES : MATRICES)
  x = /^(STEREO|MONITOR|CUE|PHONE) ([AB]) ([LRC])$/.exec(rest)
  if (!x || (x[3] === 'C' && x[1] !== 'MONITOR')) return undefined
  return `${pre}${Object.keys(LONG).find((k) => LONG[k] === x![1])} ${x[2].toLowerCase()} ${x[3].toLowerCase()}`
}

/** A place of the racks, by its port: 'PLUG 18 R' → 'PLUGIN B[2] R', 'GEQ 3' → 'GEQ [2] A'. */
export function rackWord(port: string): string {
  const [kind, no, side] = port.split(' ')
  const n = Number(no) - 1
  return kind === 'PLUG' ? `PLUGIN ${RACK_LETTERS[n >> 4].toUpperCase()}[${(n % 16) + 1}] ${side}` : `GEQ [${(n >> 1) + 1}] ${'AB'[n & 1]}`
}
/** The port of a cell that names a place of the racks; undefined for anything else. */
export function readRack(cell: string): string | undefined {
  const w = plain(cell)
  let m = /^PLUGIN ([A-X]) ?(\d+) ([LR])$/.exec(w)
  if (m) return Number(m[2]) >= 1 && Number(m[2]) <= 16 ? `PLUG ${RACK_LETTERS.indexOf(m[1].toLowerCase()) * 16 + Number(m[2])} ${m[3]}` : undefined
  m = /^GEQ (\d+) ([AB])$/.exec(w)
  return m && Number(m[1]) >= 1 && Number(m[1]) <= 48 ? `GEQ ${(Number(m[1]) - 1) * 2 + (m[2] === 'A' ? 1 : 2)}` : undefined
}

/** An output by its place: 'CS1 OMNI [3]', 'M1 RY SLOT5 [2]'; an AES/EBU jack is the odd one of its pair. */
export function outWord(at: number): string {
  if (at < 8) return `CS1 OMNI [${at + 1}]`
  if (at < 12) return `CS1 AES/EBU [${(at - 8) * 2 + 1}]`
  if (at < RACK_OUT0) return `DSP HY SLOT2 [${at - 11}]`
  const r = rackOut(at - RACK_OUT0)
  return `M${r.unit} RY SLOT${r.slot.at(-1)} [${r.no.split('/')[0]}]`
}
export function readOut(cell: string): number | undefined {
  const m = /^(CS1 OMNI|CS1 AES\/EBU|DSP HY SLOT2|M[1-8] RY SLOT[56]) (\d+)$/.exec(plain(cell))
  const n = Number(m?.[2])
  if (!m || n < 1) return undefined
  if (m[1] === 'CS1 OMNI') return n <= 8 ? n - 1 : undefined
  if (m[1] === 'CS1 AES/EBU') return n <= 8 ? 8 + ((n - 1) >> 1) : undefined
  if (m[1] === 'DSP HY SLOT2') return n <= 144 ? 11 + n : undefined
  const from = RACK_OUT0 + (Number(m[1][1]) - 1) * RACK_OUTS
  return n > 16 ? undefined : m[1].endsWith('5') ? from + n - 1 : from + 16 + ((n - 1) >> 1)
}

/** The strips of an INSERT file, with the name of their rows. */
const INPUT_ROWS = Array.from({ length: CHANNELS }, (_, i) => [`CH${i + 1}`, `ch ${i + 1}`])
const OUTPUT_ROWS = [...Array.from({ length: MIXES }, (_, i) => [`MIX${i + 1}`, `mix ${i + 1}`]), ...Array.from({ length: MATRICES }, (_, i) => [`MTRX${i + 1}`, `mtx ${i + 1}`]), ...['a', 'b'].flatMap((a) => ['l', 'r'].map((b) => [`ST${a.toUpperCase()} ${b.toUpperCase()}`, `st ${a} ${b}`]))]
const BLOCKS = [0, 1].flatMap((n) => [0, 1, 2, 3].map((k): [number, number] => [n, k]))
/** What goes out of a block and what comes back into it: the place of the racks, or the ports of an OUTBOARD. */
function blockWords(s: S, b: Block | undefined, outs: string[], inWord: (p: string) => string): [string, string] {
  if (!b) return ['NONE', 'NONE']
  if (b.kind !== 'board') return [rackWord(portOf(b)), rackWord(portOf(b))]
  const at = outs.indexOf(boardOut(s.rack, b))
  return [at < 0 ? 'NONE' : outWord(at), inWord(s.rack.boards[b.at].in[b.side])]
}
type Cells = (string | number)[]
export function patchFiles(s: S, inWord: (p: string) => string): [string, Cells[]][] {
  const outs = allOutputs(s as Pm7State)
  const inserts = (rows: string[][]): Cells[] => [
    ['No', ...BLOCKS.flatMap(([n, k]) => [`INS${n + 1}${'ABCD'[k]} OUT`, `INS${n + 1}${'ABCD'[k]} IN`])],
    ...rows.map(([name, strip]) => [name, ...BLOCKS.flatMap(([n, k]) => blockWords(s, blockOf(s.rack, n, k, strip), outs, inWord))]),
  ]
  const places = [
    ...mounted(s.rack).flatMap(([at]) => [0, 1].map((side): Block => ({ kind: 'plug', at, side }))),
    ...s.rack.auto.ch.map((_, at): Block => ({ kind: 'auto', at, side: 0 })), ...geqs(s.rack).map(([at]): Block => ({ kind: 'geq', at, side: 0 })),
  ]
  return [
    ['InInsPatch.csv', inserts(INPUT_ROWS)],
    ['OutInsPatch.csv', inserts(OUTPUT_ROWS)],
    ['PortRackPatch.csv', [['Rack', 'INPUT'], ...places.map((b) => [rackWord(portOf(b)), sourceWord(sourceOf(s.rack, b))])]],
    ['RecordingPatch.csv', [['No', 'INPUT'], ...s.patch.rec.map((x, i) => ['LR'[i], sourceWord(x)])]],
  ]
}

/** One row of an INSERT file: what its blocks name is put there; a place of the racks where nothing is mounted is passed over. */
function importInserts(d: D, strip: string, cells: string[], readPort: (c: string) => string | undefined): void {
  BLOCKS.forEach(([n, k], i) => {
    const [out, back] = [cells[i * 2] ?? '', cells[i * 2 + 1] ?? '']
    const now = blockOf(d.rack, n, k, strip)
    const port = readRack(back) ?? readRack(out)
    if (port) {
      const to = rackPort(d.rack, port)
      if (!to || (now && portOfBlock(now) === port)) return
      if (now) clearBlock(d, n, k, strip)
      setSource(d, to, `ins ${n} ${k} ${strip}`)
      return
    }
    const [into, at] = [readPort(back), readOut(out)]
    if (into === undefined || (at === undefined && !isNone(plain(out)))) return
    if (!into && at === undefined) { if (now) clearBlock(d, n, k, strip); return }
    if (now?.kind !== 'board') mountBoard(d, n, k, strip)
    const b = blockOf(d.rack, n, k, strip)
    if (!b) return
    d.rack.boards[b.at].in[b.side] = into
    const src = boardOut(d.rack, b)
    const had = allOutputs(d as Pm7State).indexOf(src)
    if (had >= 0 && had !== at) { const [list, j] = outputCell(d.patch as Pm7State['patch'], had); list[j] = '' }
    if (at !== undefined) { const [list, j] = outputCell(d.patch as Pm7State['patch'], at); list[j] = src }
  })
}
const portOfBlock = (b: Block) => (b.kind === 'board' ? '' : portOf(b))
/** One of these files read back; false when it is none of them. `base`: its name in small letters. */
export function importPatch(d: D, base: string, rows: string[][], readPort: (c: string) => string | undefined): boolean {
  const named = (list: string[][], no: string) => list.find(([name]) => name === plain(no).replace(/^(CH|MIX|MTRX) /, '$1'))?.[1]
  if (base === 'ininspatch.csv' || base === 'outinspatch.csv') {
    for (const [no, ...cells] of rows) { const strip = named(base[0] === 'i' ? INPUT_ROWS : OUTPUT_ROWS, no); if (strip) importInserts(d, strip, cells, readPort) }
  } else if (base === 'portrackpatch.csv') {
    for (const [place, cell = ''] of rows) {
      const port = readRack(place)
      const b = port && rackPort(d.rack, port)
      const x = readSource(cell)
      // a direct out is no source of a rack
      if (b && x !== undefined && !/^(dout|tb)/.test(x) && sourceOf(d.rack, b) !== x) setSource(d, b, x)
    }
  } else if (base === 'recordingpatch.csv') {
    for (const [no, cell = ''] of rows) { const i = ['L', 'R'].indexOf(plain(no)); const x = readSource(cell); if (i >= 0 && x !== undefined && !x.startsWith('ins') && /^$|^(dout|mix|mtx|st) /.test(x)) d.patch.rec[i] = x }
  } else return false
  return true
}
