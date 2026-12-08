/** Cihaz kataloğu. Cihaz ve jak adları gerçek dünyadaki gibi her zaman İngilizce (spec §5). */

export type Category = 'mixer' | 'stagebox' | 'splitter' | 'iem' | 'speaker' | 'source'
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

/** Yamaha Rio I/O rack. Yeni nesil eklemek için listeye bir satır yeter. Her modelden en fazla 3 (Mert). */
function rio(size: '3224' | '1608', gen: '' | '2' | '3'): DeviceType {
  const model = `Rio${size}-D${gen}`
  const big = size === '3224'
  return {
    type: `rio${size}d${gen}`, idPrefix: `rio${size}d${gen}`, brand: 'Yamaha', model, name: `Yamaha ${model}`, category: 'stagebox',
    maxPerWorkspace: 3,
    // Kendi görünümü olanlar: Rio3224-D (packages/devices/rio3224d, 2400 × 1172) ve Rio3224-D2
    // (packages/devices/rio3224d2, 2400 × 1100). Öbürleri yer tutucu.
    view: big && gen === '' ? { width: 2400, height: 1172 } : { width: 2400, height: 1100 },
    jacks: big
      ? [...jacks('IN', range(1, 32), 'in', 'analog'), ...jacks('OUT', range(1, 16), 'out', 'analog'), ...jacks('OUT', range(17, 24), 'out', 'aes', false)]
      : [...jacks('IN', range(1, 16), 'in', 'analog'), ...jacks('OUT', range(1, 8), 'out', 'analog')],
  }
}

const speaker = (type: string, name: string): DeviceType => ({
  type, idPrefix: type, brand: '', model: name, name, category: 'speaker',
  jacks: [{ id: 'IN', label: 'IN', direction: 'in', kind: 'analog', enabled: true }],
})

const stereoIn: JackSpec[] = [
  { id: 'L', label: 'L', direction: 'in', kind: 'analog', enabled: true },
  { id: 'R', label: 'R', direction: 'in', kind: 'analog', enabled: true },
]

export const CATALOG: DeviceType[] = [
  {
    type: 'cl5', idPrefix: 'cl5', brand: 'Yamaha', model: 'CL5', name: 'Yamaha CL5', category: 'mixer',
    view: { width: 2546, height: 1300 }, // CL5_Web CANVAS_W × CANVAS_H
    // OMNI jakları var ama şimdilik kullanılamaz (spec §4.5).
    jacks: [...jacks('OMNI IN', range(1, 8), 'in', 'omni', false), ...jacks('OMNI OUT', range(1, 8), 'out', 'omni', false)]
      .map((j) => ({ ...j, id: j.id.replace(' ', '') })),
  },
  ...(['', '2', '3'] as const).map((gen) => rio('3224', gen)),
  ...(['', '2', '3'] as const).map((gen) => rio('1608', gen)),
  {
    type: 'splitter32', idPrefix: 'splitter', brand: '', model: 'Analog splitter 32', name: 'Analog splitter 32', category: 'splitter',
    view: { width: 2400, height: 700 },
    // Her kanal: bir giriş, iki çıkış (A ve B). Bir kaynağı iki yere vermenin yolu budur.
    jacks: [
      ...jacks('IN', range(1, 32), 'in', 'analog'),
      ...range(1, 32).flatMap((n) => [
        { id: `A${n}`, label: `A ${n}`, direction: 'out' as const, kind: 'analog' as const, enabled: true },
        { id: `B${n}`, label: `B ${n}`, direction: 'out' as const, kind: 'analog' as const, enabled: true },
      ]),
    ],
  },
  speaker('pa', 'PA'),
  speaker('sub', 'Sub'),
  speaker('sidefill', 'Side fill'),
  speaker('wedge', 'Wedge'),
  { type: 'iem', idPrefix: 'iem', brand: '', model: 'IEM', name: 'IEM', category: 'iem', jacks: stereoIn },
  { type: 'tonmeister', idPrefix: 'tonmeister', brand: '', model: 'Tonmeister IEM', name: 'Tonmeister IEM', category: 'iem', jacks: stereoIn },
]

/**
 * Ses kaynakları ekipman değil (ekipman sayfasında seçilir, Mert 9 Aralık 2026), ama kabloları var:
 * "Sitenin sesleri"nin 26 çıkışı. Katalogda (+ Cihaz) görünmez.
 */
export const SOURCE_TYPES: DeviceType[] = [
  {
    type: 'builtin', idPrefix: 'builtin', brand: '', model: 'Sitenin sesleri', name: 'Sitenin sesleri', category: 'source',
    jacks: BAND_CHANNELS.map((name, i) => ({ id: `CH${i + 1}`, label: `${i + 1} ${name}`, direction: 'out' as const, kind: 'line' as const, enabled: true })),
  },
]

/**
 * Sinyalin yolu (Mert, 10 Aralık 2026): kaynak → (splitter →) Rio girişi; Rio girişinden mixere
 * Dante gider (kablo değil); Rio çıkışı → sahne (hoparlör, wedge, IEM). Rio'dan Rio'ya kablo olmaz.
 * Mixer'ın OMNI jakları ileride (şimdilik kapalı).
 */
export const FEEDS: Record<Category, Category[]> = {
  source: ['splitter', 'stagebox', 'mixer'],
  splitter: ['stagebox', 'mixer'],
  stagebox: ['iem', 'speaker'],
  mixer: ['iem', 'speaker'],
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
