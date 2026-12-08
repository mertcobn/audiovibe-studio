// What the Rio3224-D2 remembers (saved with the project). Page numbers: Rio3224-D2/Rio1608-D2
// Owner's Manual (rio3224d2_en_om_e0), "OM p.".

export const INPUTS = 32
/** Output ports shown by the display: OUTPUT 1-16 (analog) and 17-24 (AES/EBU). OM p.14 */
export const OUTPUTS = 24

/** HPF cutoff: 20 Hz to 600 Hz in 60 steps (OM p.26), the 1/12-octave series the display shows (OM p.16). */
export const HPF_FREQS: number[] = [
  20, 21.2, 22.4, 23.6, 25, 26.5, 28, 30, 31.5, 33.5, 35.5, 37.5, 40, 42.5, 45, 47.5, 50, 53, 56, 60, 63, 67, 71, 75, 80, 85, 90, 95,
  100, 106, 112, 118, 125, 132, 140, 150, 160, 170, 180, 190, 200, 212, 224, 236, 250, 265, 280, 300, 315, 335, 355, 375, 400, 425, 450,
  475, 500, 530, 560, 600,
]
export const GAIN_MIN = -6
export const GAIN_MAX = 66

export interface HaParams {
  /** Head amp gain, –6…+66 dB in 1 dB steps (OM p.14). */
  gain: number
  phantom: boolean
  hpf: boolean
  /** Index into HPF_FREQS. */
  hpfFreq: number
  /** Gain compensation on (OM p.7, p.17). */
  gc: boolean
  /** The gain fixed when GC was turned on (shown as "GC -3" in the GAIN menu, OM p.15). */
  gcGain: number
}

export const START_UP_MODES = ['REFRESH', 'RESUME', 'REFRESH w/o MUTE'] as const
export const SECONDARY_PORTS = ['DAISY CHAIN', 'REDUNDANT'] as const
export const FAN_SPEEDS = ['LOW', 'HIGH'] as const
export const NETWORK_MODES = ['AUTO', 'STATIC IP'] as const
export const DIMMERS = ['10sec', '30sec', '1min', '2min', '3min', '5min'] as const
export const DIMMER_MS = [10_000, 30_000, 60_000, 120_000, 180_000, 300_000]
export const ERROR_MESSAGES = ['LIGHT OFF', 'KEEP MESSAGES'] as const
export const INITIALIZE = ['FACTORY PRESET', 'HA PARAMETERS', 'DANTE SETTINGS'] as const

export interface SetupParams {
  /** 0…127, shown Y000…Y07F (OM p.18). */
  unitId: number
  startUpMode: number
  secondaryPort: number
  fanSpeed: number
  networkMode: number
  ip: string
  subnet: string
  gateway: string
  dimmer: number
  errorMessages: number
  /** 5…100 % in 5 % steps (OM p.19). */
  brightness: number
}

export interface Rio3224D2State {
  version: 1
  power: boolean
  /** [+48V MASTER] switch (OM p.10). */
  master48v: boolean
  /** Kept through a power cycle (OM p.24). */
  panelLock: boolean
  ha: HaParams[]
  setup: SetupParams
}

/** Factory values (OM p.24). */
export const defaultHa = (): HaParams => ({ gain: -6, phantom: false, hpf: false, hpfFreq: HPF_FREQS.indexOf(80), gc: false, gcGain: -6 })

export const defaultSetup = (): SetupParams => ({
  unitId: 1,
  startUpMode: 0,
  secondaryPort: 0,
  fanSpeed: 0,
  networkMode: 0,
  // AUTO: the address comes from DHCP or link-local (OM p.24). TODO(verify): no network is modelled,
  // a link-local address is shown.
  ip: '169.254.10.1',
  subnet: '255.255.0.0',
  gateway: '0.0.0.0',
  dimmer: 4,
  errorMessages: 0,
  brightness: 70,
})

export function createRio3224D2State(): Rio3224D2State {
  return {
    version: 1,
    power: true,
    master48v: true, // a slide switch, not a setting: drawn ON so that +48V set in the menus works (TODO(verify))
    panelLock: false,
    ha: Array.from({ length: INPUTS }, defaultHa),
    setup: defaultSetup(),
  }
}

const clampInt = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : d)
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)
const ipv4 = (v: unknown, d: string) => (typeof v === 'string' && /^(\d{1,3})(\.\d{1,3}){3}$/.test(v) && v.split('.').every((o) => +o <= 255) ? v : d)

/** Reads a saved state. Unknown or broken fields fall back to the factory value. */
export function parseRio3224D2State(data: unknown): Rio3224D2State {
  const f = createRio3224D2State()
  if (!data || typeof data !== 'object') return f
  const d = data as Partial<Record<keyof Rio3224D2State, unknown>>
  const ha = Array.isArray(d.ha) ? d.ha : []
  const s = (d.setup && typeof d.setup === 'object' ? d.setup : {}) as Record<string, unknown>
  const ds = f.setup
  return {
    version: 1,
    power: bool(d.power, f.power),
    master48v: bool(d.master48v, f.master48v),
    panelLock: bool(d.panelLock, f.panelLock),
    ha: f.ha.map((def, i) => {
      const h = (ha[i] && typeof ha[i] === 'object' ? ha[i] : {}) as Record<string, unknown>
      return {
        gain: clampInt(h.gain, GAIN_MIN, GAIN_MAX, def.gain),
        phantom: bool(h.phantom, def.phantom),
        hpf: bool(h.hpf, def.hpf),
        hpfFreq: clampInt(h.hpfFreq, 0, HPF_FREQS.length - 1, def.hpfFreq),
        gc: bool(h.gc, def.gc),
        gcGain: clampInt(h.gcGain, GAIN_MIN, GAIN_MAX, def.gcGain),
      }
    }),
    setup: {
      unitId: clampInt(s.unitId, 0, 127, ds.unitId),
      startUpMode: clampInt(s.startUpMode, 0, START_UP_MODES.length - 1, ds.startUpMode),
      secondaryPort: clampInt(s.secondaryPort, 0, 1, ds.secondaryPort),
      fanSpeed: clampInt(s.fanSpeed, 0, 1, ds.fanSpeed),
      networkMode: clampInt(s.networkMode, 0, 1, ds.networkMode),
      ip: ipv4(s.ip, ds.ip),
      subnet: ipv4(s.subnet, ds.subnet),
      gateway: ipv4(s.gateway, ds.gateway),
      dimmer: clampInt(s.dimmer, 0, DIMMERS.length - 1, ds.dimmer),
      errorMessages: clampInt(s.errorMessages, 0, 1, ds.errorMessages),
      brightness: clampInt(s.brightness, 5, 100, ds.brightness) - (clampInt(s.brightness, 5, 100, ds.brightness) % 5),
    },
  }
}

// ---- display formatting (OM p.14-17) ----

export const portNo = (n: number) => String(n).padStart(2, '0')
export const fmtGain = (g: number) => (g > 0 ? `+${g}` : String(g))
/** HPF F menu: "20.0" … "95.0", "100" … "600". */
export const fmtFreq = (i: number) => {
  const f = HPF_FREQS[i]
  return f < 100 ? f.toFixed(1) : String(Math.round(f))
}
/** HPF ON menu middle line: "22.4Hz", "100Hz". */
export const fmtFreqHz = (i: number) => `${fmtFreq(i)}Hz`
export const unitIdText = (id: number) => `Y${id.toString(16).toUpperCase().padStart(3, '0')}`

/**
 * Dante device label: "Y0##-Yamaha-Rio3224-D2-nnnnnn", nnnnnn = lowest six digits of the primary MAC
 * (OM p.17, p.24). TODO(verify): the simulated unit has no MAC; a fixed one is used.
 */
export const MAC = 'AC-44-F2-0A-1B-2C'
export const deviceLabel = (s: SetupParams) => `${unitIdText(s.unitId)}-Yamaha-Rio3224-D2-${MAC.replace(/-/g, '').slice(-6).toLowerCase()}`
