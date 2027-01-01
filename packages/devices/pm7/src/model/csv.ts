// CSV FILE EXPORT/IMPORT (OM p.352): channel names, colours and icons, and the input patch; the other patches are in csvPatch.ts. The words of the cells, and the others an
// import takes, are Yamaha's (Data List p.57-59). TODO(verify) the columns and their headings, which it does not print.

import type { Draft } from 'immer'
import { COLOR_NAMES, type Pm7State } from './state'
import { importPatch, patchFiles } from './csvPatch'
import { RACK_INS } from './patch'

type S = Pm7State | Draft<Pm7State>
type D = Draft<Pm7State>

/** The colours as a file writes them, in the order of COLOR_NAMES, and what is read as each. */
const COLOR_WORDS = ['Blue|BL|B', 'Orange|OR|O', 'Yellow|YE|YL|Y', 'Purple|PU|P', 'SkyBlue|Cyan|CY|C', 'Pink|Magenta|PK|MG|M', 'Red|RD|R', 'Green|GN|GR|G', 'LightGreen|LtGreen|LGR', 'White|WH|W', 'Off|'].map((x) => x.split('|'))
const ICON_WORDS: Record<string, string> = {
  Kick: 'BassDrum|B.Dr|SubKick|Kick18"|Kick22"|Kick24"|BD|B.D', Snare: 'SN|S.Dr|SubSN|SN Top|SN Btm|Botm|Botom', 'Hi-Hat': 'HH|Hat|RemoteHH|HiHat', Tom: 'Tom-Tom|Toms|RackTom|Htom|TomTom', 'F.Tom': 'FloorTom|LowTom|FTom|LTom', Cymbal: 'Cymb|Crash|Ride',
  DrumKit: 'Top L|Top R|Drums|OverHead|OverTop|E.Drum L|E.Drum R|Drum|Kit|Top|TopL|TopR|O.HEAD|O.H', 'Perc.': 'Conga|Tamb|Bongo|Triangle|Djembe|Cajon|Percussion|Per|Cong|Bong|Perc', 'E.Bass': 'E.B|BassDI|ElectricBass|EB', 'A.Guitar': 'A.Gt|E.Aco|12String|AcousticGuitar|AcousticGt|A.G|AG',
  'E.Guitar': 'E.Gt|Lead Gt|RhythmGt|SteelGt|ElectricGuitar|ElectricGt|E.G|EG', BassAmp: 'B.Amp|B.AmpMic|B.A|BA', GuitarAmp: 'G.Amp|Stack|Combo|GtAmp|G.A|GA', 'A.Bass': 'WoodBass|W.Bass|E.A.Bass|Bass Mic|SilentBs|AcousticBass|C.Bass|CB|C.B|AB|A.B|W.B|WB', Strings: 'Violin|Viola|Cello|Vn|Va|Vc|String|Str|Vl|Vla',
  Trumpet: 'Tp|Tp Mic|Brass|Trp|Horns', Trombone: 'Tb|Tb Mic|Trb', Saxophone: 'Sax|A.Sax|T.Sax|S.Sax|B.Sax|ASax|TSax|SSax|BSax', Flute: 'Piccolo|Woodwind|Fl|Picc', Piano: 'Pf.Lo|Pf.Hi|Pf.Hole|Pf|G.P|Upright|AP|PfL|PfR|PfH', Organ: 'Org|Hammond|Leslie|LeslieHi|LeslieLo|PipeOrg',
  Keyboard: 'Key L|Key R|Synth L|Synth R|E.Pf L|E.Pf R|Motif|KB|Key|KeyL|KeyR|EP|E.Pf|Syn|EPL|EPR|SynL|SynR', Mallet: 'Xylo|Marimba|Vibes|Glock|Bells|Chimes', Male: 'MaleVo|M.Vo|M.Cho', Female: 'FemaleVo|F.Vo|F.Cho', Choir: 'Chorus|Cho|Choir L|Choir R|MaleCho|FemaleCho|Chor',
  Dynamic: 'DynamicMic', Condenser: 'CondenserMic', Wireless: 'Radio|WirelessMic|W/L|W.L', Headset: 'Head|Intercom|Comm', Podium: 'Speech|Pastor|Priest|Minister|Lectern|Talk|Lecture', FoH: 'Front|Array', Speaker: 'FrntFill', Sub: 'SubLow|Subwoof', Wedge: 'Floor|Foot|Flor', Video: 'CCTV|Camcoder|Camera|Cam',
  'In-Ears': 'CueBox|InEar|IEM|Ear', Monitor: 'P.Mon', Fx: 'Fx Rtn|EQ|Comp|Effect|Return|Rtn|Effector|Eff', Media1: 'DISC', Media2: 'PB', Media3: 'VTR|Blu', Mixer: 'SubMix|Mix', PC: 'Laptop|NUENDO|Cubase|Sequence|DAW', Processor: 'DME|DSP|Matrix|DLY|DELAY|REV|Reverb', Audience: 'AirMic|Hall|Suspend|Aud',
  Exclamation: 'Excl|!', Money: 'Popstar|$', Blank: '', DI: 'DI', InstMic: 'InstMic', 'L.Arrow': 'L.Arrow', 'R.Arrow': 'R.Arrow', Smile: 'Smile', Star1: 'Star1', Star2: 'Star2',
}
const words = (pairs: [string, string[]][]) => new Map(pairs.flatMap(([to, from]) => [to, ...from].map((w): [string, string] => [w.toLowerCase(), to])))
const COLORS_READ = words(COLOR_NAMES.map((c, i) => [c, COLOR_WORDS[i]]))
const ICONS_READ = words(Object.entries(ICON_WORDS).map(([k, v]) => [k, v.split('|')]))
const colorWord = (c: string) => COLOR_WORDS[(COLOR_NAMES as readonly string[]).indexOf(c)]?.[0] ?? 'Off'

/** An input port as a file names it: 'CS1 OMNI [3]', 'M1 RY SLOT2 [16]'. */
export function portWord(port: string): string {
  const [kind, no] = port.split(' ')
  const n = Number(no)
  switch (kind) {
    case 'OMNI': return `CS1 OMNI [${n}]`
    case 'AES': return `CS1 AES/EBU [${n}]`
    case 'DANTE': return `DSP HY SLOT2 [${n}]`
    case 'USB': return `CS1 PB ${n === 1 ? 'L' : 'R'}`
    // slots 1-4 and 6 of a rack are inputs
    case 'RPIO': { const at = (n - 1) % RACK_INS; const slot = Math.floor(at / 16) + 1; return `M${Math.floor((n - 1) / RACK_INS) + 1} RY SLOT${slot === 5 ? 6 : slot} [${(at % 16) + 1}]` }
  }
  return 'NONE'
}
/** The port a cell names, '' for none; undefined for one this console does not have. The brackets, spaces and the longer words may differ. */
export function readPort(cell: string): string | undefined {
  const w = cell.trim().toUpperCase().replace(/CONSOLE/g, 'CS').replace(/MAIN(?=\d)/g, 'M').replace(/INPUT CHANNEL/g, '').replace(/[[\]]/g, ' ').replace(/\s+/g, ' ').trim()
  if (!w || w === 'NONE' || w === 'NO ASSIGN') return ''
  // what this site wrote before
  if (/^(OMNI [1-8]|AES [1-8]|DANTE \d+|RPIO \d+|USB [12])$/.test(w)) return w
  let m = /^CS1 (OMNI|AES\/EBU) ([1-8])$/.exec(w)
  if (m) return `${m[1] === 'OMNI' ? 'OMNI' : 'AES'} ${m[2]}`
  m = /^CS1 (?:PB|USB PLAYBACK OUTPUT) (L|R|LEFT|RIGHT)$/.exec(w)
  if (m) return `USB ${m[1][0] === 'L' ? 1 : 2}`
  m = /^DSP HY SLOT2 (\d+)$/.exec(w)
  if (m) return Number(m[1]) >= 1 && Number(m[1]) <= 144 ? `DANTE ${Number(m[1])}` : undefined
  m = /^M([1-8]) RY SLOT([1-46]) (\d+)$/.exec(w)
  if (m && Number(m[3]) >= 1 && Number(m[3]) <= 16) return `RPIO ${(Number(m[1]) - 1) * RACK_INS + (m[2] === '6' ? 4 : Number(m[2]) - 1) * 16 + Number(m[3])}`
  return undefined
}

const csvCell = (v: string) => (/[",\n]/.test(v) ? `"${v.replaceAll('"', '""')}"` : v)
const row = (cells: (string | number)[]) => cells.map((c) => csvCell(String(c))).join(',')
export function csvFiles(s: S): [string, string][] {
  const names = (list: { name: string; color: string; icon: string }[], tag: string) => [row(['No', 'Name', 'Color', 'Icon']), ...list.map((x, i) => row([`${tag}${i + 1}`, x.name, colorWord(x.color), x.icon]))].join('\n')
  return [
    ['InName.csv', names(s.channels, 'CH')],
    ['MixName.csv', names(s.mixes, 'MIX')],
    ['MtxName.csv', names(s.matrices, 'MTRX')],
    ['StName.csv', names(s.stereos, 'ST')],
    ['MuteDCAName.csv', [row(['No', 'Name', 'Color', 'Icon']), ...s.dcas.map((x, i) => row([`DCA${i + 1}`, x.name, colorWord(x.color), x.icon])), ...s.muteNames.map((n, i) => row([`MUTE${i + 1}`, n, '', '']))].join('\n')],
    ['InPatch.csv', [row(['No', 'INPUT A', 'INPUT B', 'A/B']), ...s.patch.inputs.map((p, i) => row([`CH${i + 1}`, portWord(p), portWord(s.patch.inputsB[i]), s.patch.useB[i] ? 'B' : 'A']))].join('\n')],
    ...patchFiles(s, portWord).map(([name, rows]): [string, string] => [name, rows.map(row).join('\n')]),
  ]
}
function parseCsv(text: string): string[][] {
  const out: string[][] = []
  let cell = ''; let line: string[] = []; let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++ } else if (c === '"') quoted = false; else cell += c; continue }
    if (c === '"') quoted = true
    else if (c === ',') { line.push(cell); cell = '' } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; line.push(cell); out.push(line); line = []; cell = '' } else cell += c
  }
  if (cell || line.length) { line.push(cell); out.push(line) }
  return out
}
/** One of the CSV files read back into the console; false when it is none of them. */
export function importCsv(d: D, name: string, text: string): boolean {
  const rows = parseCsv(text).slice(1).filter((r) => r.length > 1)
  const put = (list: { name: string; color: string; icon: string }[], tag: string) => {
    for (const [no, n, color = '', icon = ''] of rows) {
      const i = Number(no.replace(tag, '')) - 1
      const x = list[i]
      if (!x || !no.startsWith(tag)) continue
      x.name = n.slice(0, 8)
      const c = COLORS_READ.get(color.trim().toLowerCase())
      const p = ICONS_READ.get(icon.trim().toLowerCase())
      if (c) x.color = c
      if (p) x.icon = p
    }
  }
  const base = name.replace(/^.*[\\/]/, '').replace(/\s*\(\d+\)(?=\.csv$)/i, '').toLowerCase()
  if (base === 'inname.csv') put(d.channels, 'CH')
  else if (base === 'mixname.csv') put(d.mixes, 'MIX')
  else if (base === 'mtxname.csv') put(d.matrices, 'MTRX')
  else if (base === 'stname.csv') put(d.stereos, 'ST')
  else if (base === 'mutedcaname.csv') {
    put(d.dcas, 'DCA')
    for (const [no, n] of rows) { const i = Number(no.replace('MUTE', '')) - 1; if (no.startsWith('MUTE') && i >= 0 && i < d.muteNames.length) d.muteNames[i] = n.slice(0, 8) }
  } else if (base === 'inpatch.csv') {
    for (const [no, a = '', b = '', ab = 'A'] of rows) {
      const i = Number(no.replace('CH', '')) - 1
      const [pa, pb] = [readPort(a), readPort(b)]
      if (!no.startsWith('CH') || !(i >= 0 && i < d.patch.inputs.length) || pa === undefined || pb === undefined) continue
      d.patch.inputs[i] = pa
      d.patch.inputsB[i] = pb
      d.patch.useB[i] = ab.trim().toUpperCase() === 'B'
    }
  } else return importPatch(d, base, rows, readPort)
  return true
}
