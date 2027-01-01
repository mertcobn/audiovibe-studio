/** Cihaz kataloğu. Cihaz ve jak adları gerçek dünyadaki gibi her zaman İngilizce (spec §5). */

import { DM7, DM7CTL, PM7, RIO_MODELS, RPIO622, SPLITTER32, X32 } from './deviceModels'

/** controller: bir mikserin ek kontrol ünitesi (DM7 Control); ses taşımaz, kablosu yok. */
export type Category = 'mixer' | 'controller' | 'stagebox' | 'splitter' | 'iem' | 'speaker' | 'source'
export type JackKind = 'analog' | 'aes' | 'omni' | 'dante' | 'line'

export interface JackSpec {
  id: string
  label: string
  direction: 'in' | 'out'
  kind: JackKind
  enabled: boolean
}

export interface DeviceType {
  type: string
  /** Cihaz kimliklerinin öneki: 'rio' → 'rio-1'. */
  idPrefix: string
  brand: string
  model: string
  name: string
  category: Category
  jacks: JackSpec[]
  /** Bu türden en fazla kaç tane (kategori sınırları `limits.ts`'te). */
  maxPerWorkspace?: number
  /**
   * Cihazın kendi görünümü (ayrı cihaz projesi, `packages/devices/<slug>`): çizildiği tuvalin boyutu.
   * Varsa sekme bu tuvali sığdırır (CL5 gibi); yoksa panel basit bir jak listesi gösterir.
   */
  view?: { width: number; height: number }
  /** Arka panelin tuvali: varsa sekmenin sağ altında ön/arka çevirme düğmesi çıkar. */
  rear?: { width: number; height: number }
}

function range(from: number, to: number): number[] {
  return Array.from({ length: to - from + 1 }, (_, i) => from + i)
}

function jacks(prefix: string, nums: number[], direction: 'in' | 'out', kind: JackKind, enabled = true, labels?: string[]): JackSpec[] {
  return nums.map((n, i) => ({ id: `${prefix}${n}`, label: labels?.[i] ?? `${prefix} ${n}`, direction, kind, enabled }))
}

/** CL5 demosundaki 26 kanallık multitrack'in kanal adları (CL5_Web public/audio/channels.json). */
export const BAND_CHANNELS = [
  'Kick In', 'Kick Out', 'Snare Up 1', 'Snare Up 2', 'Snare Down', 'Hi-Hat', 'Ride', 'Overheads L', 'Overheads R',
  'Crash 1', 'Crash 2', 'Tom 1', 'Tom 2', 'Tom 3', 'Bass DI', 'Bass Cab', 'Ac Gtr DI', 'Ac Gtr Mic Hi', 'Ac Gtr Mic Lo',
  'Elec Gtr 1', 'Elec Gtr 2', 'Elec Gtr 3', 'Elec Gtr 4', 'Elec Gtr 5', 'Lead Vox', 'Lead Vox Harm',
]

/**
 * Yamaha Rio3224 I/O rack: D, D2, D3 (Mert, 9 Aralık 2026: sitede yalnız bu üçü; Rio1608'ler kalktı).
 * Her modelden en fazla 3 (Mert).
 */
function rio(gen: '' | '2' | '3'): DeviceType {
  const model = `Rio3224-D${gen}`
  return {
    type: `rio3224d${gen}`, idPrefix: `rio3224d${gen}`, brand: 'Yamaha', model, name: `Yamaha ${model}`, category: 'stagebox',
    maxPerWorkspace: 3,
    // Tuvaller cihazın kendi modelinden (packages/devices/rio3224d…/src/model.ts).
    view: RIO_MODELS[gen].canvas.front,
    rear: RIO_MODELS[gen].canvas.rear,
    jacks: [...jacks('IN', range(1, 32), 'in', 'analog'), ...jacks('OUT', range(1, 16), 'out', 'analog'), ...jacks('OUT', [17, 19, 21, 23], 'out', 'aes', true, ['AES/EBU 17-18', 'AES/EBU 19-20', 'AES/EBU 21-22', 'AES/EBU 23-24'])],
  }
}

const speaker = (type: string, name: string, max?: number): DeviceType => ({
  type, idPrefix: type, brand: '', model: name, name, category: 'speaker', ...(max !== undefined && { maxPerWorkspace: max }),
  jacks: [{ id: 'IN', label: 'IN', direction: 'in', kind: 'analog', enabled: true }],
})

const stereoIn: JackSpec[] = [
  { id: 'L', label: 'L', direction: 'in', kind: 'analog', enabled: true },
  { id: 'R', label: 'R', direction: 'in', kind: 'analog', enabled: true },
]

/**
 * Dante ile stagebox'a bağlanan mikserler (X32'de Dante yok): Rio ile aralarında kablo olmaz. Kaynak varsayılan
 * olarak Rio'ya takılır (Mert, 19 Aralık 2026: "gerçek dünyada nasılsa"); arkaya isteyen elle ya da splitter'la bağlar.
 */
export const DANTE_MIXERS: ReadonlySet<string> = new Set(['cl5', 'dm7', 'pm7'])

/** PM7'nin TWINLANe'ine bağlanan I/O rack. Dante'li mikserler onu görmez, o da onları. */
export const RACK_TYPE = 'rpio622'

/** DM7'nin ek kontrol ünitesi: yalnız DM7'yle, her DM7'ye bir tane (workspace.ts `controlOf`). */
export const CONTROL_TYPE = 'dm7ctl'

export const CATALOG: DeviceType[] = [
  {
    type: 'cl5', idPrefix: 'cl5', brand: 'Yamaha', model: 'CL5', name: 'Yamaha CL5', category: 'mixer',
    view: { width: 2706, height: 1310 }, // cl5 Console.tsx CANVAS_W × CANVAS_H
    rear: { width: 2546, height: 760 }, // cl5 RearPanel.tsx REAR_W × REAR_H
    // Arka paneldeki OMNI IN 1-8 ve OMNI OUT 1-8 (OM s.16): kaynak/splitter OMNI IN'e, OMNI OUT sahneye.
    jacks: [...jacks('OMNI IN', range(1, 8), 'in', 'omni'), ...jacks('OMNI OUT', range(1, 8), 'out', 'omni')]
      .map((j) => ({ ...j, id: j.id.replace(' ', '') }))
      .concat({ id: 'DIGOUT', label: 'DIGITAL OUT', direction: 'out', kind: 'aes', enabled: true }),
  },
  {
    // Behringer X32 (UM s.17-18): girişler doğrudan mikserin arkasına gelir, Rio yok.
    type: 'x32', idPrefix: 'x32', brand: 'Behringer', model: 'X32', name: 'Behringer X32', category: 'mixer',
    view: X32.model.canvas.front,
    rear: X32.model.canvas.rear,
    jacks: X32.jacks.map((j) => ({ ...j, kind: 'analog' as const, enabled: true })),
  },
  {
    // Yamaha DM7 (OM s.12-13, spec 2026-12-19-dm7-design.md): INPUT 1-32, OMNI OUT 1-16, AES/EBU; Rio'lar Dante ile.
    type: 'dm7', idPrefix: 'dm7', brand: 'Yamaha', model: 'DM7', name: 'Yamaha DM7', category: 'mixer',
    view: DM7.model.canvas.front,
    rear: DM7.model.canvas.rear,
    jacks: DM7.jacks.map((j) => ({ ...j, enabled: true })),
  },
  {
    // Yamaha DM7 Control, CTL-DM7 (spec 2027-01-01-dm7-control-design.md): DM7'ye ağ kablosuyla bağlanır, ses jakı yok.
    type: CONTROL_TYPE, idPrefix: 'dm7ctl', brand: 'Yamaha', model: 'DM7 Control', name: 'Yamaha DM7 Control', category: 'controller',
    view: DM7CTL.canvas.front,
    rear: DM7CTL.canvas.rear,
    jacks: [],
  },
  {
    // Yamaha RIVAGE PM7, CSD-R7 (spec 2026-12-25-pm7-rpio622-design.md): OMNI IN/OUT 1-8, AES/EBU; Rio'lar Dante ile.
    type: 'pm7', idPrefix: 'pm7', brand: 'Yamaha', model: 'PM7', name: 'Yamaha RIVAGE PM7', category: 'mixer',
    view: PM7.model.canvas.front,
    rear: PM7.model.canvas.rear,
    jacks: PM7.jacks.map((j) => ({ ...j, enabled: true })),
  },
  ...(['', '2', '3'] as const).map(rio),
  {
    // Yamaha RPio622: PM7'nin I/O rack'i (TWINLANe, Dante değil). Kartları fotoğraftaki gibi: 64 mic/line giriş, 16 çıkış, AES/EBU.
    type: RACK_TYPE, idPrefix: 'rpio622', brand: 'Yamaha', model: 'RPio622', name: 'Yamaha RPio622', category: 'stagebox',
    view: RPIO622.model.canvas.front,
    rear: RPIO622.model.canvas.rear,
    jacks: RPIO622.jacks.map((j) => ({ ...j, enabled: true })),
  },
  {
    type: 'splitter32', idPrefix: 'splitter', brand: '', model: 'Analog splitter 32', name: 'Analog splitter 32', category: 'splitter',
    // Mert, 1 Ocak 2027. Kendiliğinden eklenenler en çok 3 (Rio + üç X32), sınıra takılmaz.
    maxPerWorkspace: 4,
    view: SPLITTER32.canvas.front,
    rear: SPLITTER32.canvas.rear,
    // Her kanal: bir giriş, iki çıkış (A ve B). Bir kaynağı iki yere vermenin yolu budur.
    jacks: [
      ...jacks('IN', range(1, 32), 'in', 'analog'),
      ...range(1, 32).flatMap((n) => [
        { id: `A${n}`, label: `A ${n}`, direction: 'out' as const, kind: 'analog' as const, enabled: true },
        { id: `B${n}`, label: `B ${n}`, direction: 'out' as const, kind: 'analog' as const, enabled: true },
      ]),
    ],
  },
  // Sahne sınırları (Mert, 13 Aralık 2026: "yarıya indir"): bir PA çifti, Sub L/R, bir side fill çifti, 8 wedge.
  speaker('pa', 'PA', 2),
  speaker('sub', 'Sub', 2),
  speaker('sidefill', 'Side fill', 2),
  speaker('wedge', 'Wedge', 8),
  { type: 'iem', idPrefix: 'iem', brand: '', model: 'IEM', name: 'IEM', category: 'iem', jacks: stereoIn },
  { type: 'tonmeister', idPrefix: 'tonmeister', brand: '', model: 'Tonmeister IEM', name: 'Tonmeister IEM', category: 'iem', jacks: stereoIn },
]

/** Bir türün cihazları, ekranda gösterildiği gibi ada göre (Mert, 26 Aralık 2026). */
export const catalogByName = (category: Category): DeviceType[] =>
  CATALOG.filter((d) => d.category === category).sort((a, b) => a.name.localeCompare(b.name, 'en'))

/**
 * Ses kaynakları ekipman değil (ekipman sayfasında seçilir, Mert 9 Aralık 2026), ama kabloları var:
 * "Sitenin sesleri"nin 26 çıkışı. Katalogda (+ Cihaz) görünmez.
 */
export const SOURCE_TYPES: DeviceType[] = [
  {
    type: 'builtin', idPrefix: 'builtin', brand: '', model: 'Hazır kayıtlar', name: 'Hazır kayıtlar', category: 'source',
    jacks: BAND_CHANNELS.map((name, i) => ({ id: `CH${i + 1}`, label: `${i + 1} ${name}`, direction: 'out' as const, kind: 'line' as const, enabled: true })),
  },
  // Kanalları kullanıcının yüklediği dosyalardan gelir (workspace.ts `jacksOf`).
  { type: 'upload', idPrefix: 'upload', brand: '', model: 'Yüklediğim sesler', name: 'Yüklediğim sesler', category: 'source', jacks: [] },
  // DAW eklentisinin kanalları; sayısı projeye göre (workspace.ts `jacksOf`).
  { type: 'daw', idPrefix: 'daw', brand: '', model: 'DAW', name: 'DAW', category: 'source', jacks: [] },
]

/**
 * Sinyalin yolu (Mert, 10 Aralık 2026): kaynak → (splitter'lar →) Rio girişi; Rio girişinden mixere
 * Dante gider (kablo değil); Rio çıkışı → sahne (hoparlör, wedge, IEM). Rio'dan Rio'ya kablo olmaz.
 * Mixer'ın arka panelindeki OMNI IN'e kaynak ya da splitter, OMNI OUT'tan sahneye kablo gider.
 */
export const FEEDS: Record<Category, Category[]> = {
  source: ['splitter', 'stagebox', 'mixer'],
  // Arka arkaya iki splitter: kaynağı üç mikser arasında böler (Mert, 26 Aralık 2026: kayıt mikseri)
  splitter: ['stagebox', 'mixer', 'splitter'],
  stagebox: ['iem', 'speaker'],
  mixer: ['iem', 'speaker'],
  controller: [],
  iem: [],
  speaker: [],
}

const byType = new Map([...CATALOG, ...SOURCE_TYPES].map((t) => [t.type, t]))

export function findDeviceType(type: string): DeviceType | undefined {
  return byType.get(type)
}

export function deviceType(type: string): DeviceType {
  const t = byType.get(type)
  if (!t) throw new Error(`Unknown device type: ${type}`)
  return t
}

/** Etikette kullanılan kısa ad: 'Rio3224-D 2', 'IEM 1'. */
export function shortName(t: DeviceType): string {
  return t.category === 'speaker' || t.category === 'iem' ? t.name : t.model
}
