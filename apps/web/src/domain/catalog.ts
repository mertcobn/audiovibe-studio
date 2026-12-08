/** Cihaz kataloğu. Cihaz ve jak adları gerçek dünyadaki gibi her zaman İngilizce (spec §5). */

export type Category = 'mixer' | 'stagebox' | 'source' | 'iem' | 'speaker'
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
  maxPerWorkspace?: number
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
    type: 'cl5', idPrefix: 'cl5', brand: 'Yamaha', model: 'CL5', name: 'Yamaha CL5', category: 'mixer', maxPerWorkspace: 1,
    // OMNI jakları var ama şimdilik kullanılamaz (spec §4.5).
    jacks: [...jacks('OMNI IN', range(1, 8), 'in', 'omni', false), ...jacks('OMNI OUT', range(1, 8), 'out', 'omni', false)]
      .map((j) => ({ ...j, id: j.id.replace(' ', '') })),
  },
  {
    type: 'rio3224d', idPrefix: 'rio', brand: 'Yamaha', model: 'Rio3224-D', name: 'Yamaha Rio3224-D', category: 'stagebox',
    jacks: [
      ...jacks('IN', range(1, 32), 'in', 'analog'),
      ...jacks('OUT', range(1, 16), 'out', 'analog'),
      ...jacks('OUT', range(17, 24), 'out', 'aes', false),
    ],
  },
  {
    type: 'band-multitrack', idPrefix: 'band', brand: '', model: 'Multitrack', name: 'Band (multitrack)', category: 'source', maxPerWorkspace: 1,
    jacks: jacks('OUT', range(1, 26), 'out', 'line', true, BAND_CHANNELS),
  },
  speaker('pa', 'PA'),
  speaker('sub', 'Sub'),
  speaker('sidefill', 'Side fill'),
  speaker('wedge', 'Wedge'),
  { type: 'iem', idPrefix: 'iem', brand: '', model: 'IEM', name: 'IEM', category: 'iem', jacks: stereoIn },
  { type: 'tonmeister', idPrefix: 'tonmeister', brand: '', model: 'Tonmeister IEM', name: 'Tonmeister IEM', category: 'iem', jacks: stereoIn },
]

const byType = new Map(CATALOG.map((t) => [t.type, t]))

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
  return t.category === 'speaker' || t.category === 'iem' || t.category === 'source' ? t.name : t.model
}
