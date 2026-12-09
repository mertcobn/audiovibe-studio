// What the Rio3224-D3 remembers (saved with the project). Page numbers: Rio3224-D3/Rio1608-D3
// Reference Manual ("RM p."), the Owner's Manual adds nothing that is not there.

export const INPUTS = 32
/** OUTPUT +4dBu 1-16 and AES/EBU OUT 1-8 (one AES connector carries two channels). */
export const ANALOG_OUTS = 16
export const AES_OUTS = 8
export const OUTPUTS = ANALOG_OUTS + AES_OUTS

/** HPF cutoff 20.0 Hz … 600 Hz (RM p.26). TODO(verify): the steps are the D2's 1/12-octave series. */
export const HPF_FREQS: number[] = [
  20, 21.2, 22.4, 23.6, 25, 26.5, 28, 30, 31.5, 33.5, 35.5, 37.5, 40, 42.5, 45, 47.5, 50, 53, 56, 60, 63, 67, 71, 75, 80, 85, 90, 95,
  100, 106, 112, 118, 125, 132, 140, 150, 160, 170, 180, 190, 200, 212, 224, 236, 250, 265, 280, 300, 315, 335, 355, 375, 400, 425, 450,
  475, 500, 530, 560, 600,
]
export const GAIN_MIN = -6
export const GAIN_MAX = 66
/** OUTPUT gain –96 dB … +24 dB (RM p.27). TODO(verify): 1 dB steps on the panel. */
export const OUT_GAIN_MIN = -96
export const OUT_GAIN_MAX = 24
/** Output delay in ms on the panel (RM p.27). TODO(verify): range and step are not given; 0…1000 ms, 1 ms. */
export const DELAY_MAX = 1000

export interface HaParams {
  /** Head amp gain, –6…+66 dB (RM p.26). */
  gain: number
  phantom: boolean
  hpf: boolean
  /** Index into HPF_FREQS. */
  hpfFreq: number
  /** Gain compensation (RM p.26). */
  gc: boolean
  /** Compensation gain: the HA gain at the moment GC was turned on. */
  gcGain: number
}

export interface OutParams {
  gain: number
  /** PHS (phase) */
  phase: boolean
  /** DLY on */
  delay: boolean
  delayMs: number
}

/**
 * A PHONES source: '-' (L: no assignment), 'MONO' (R only), 'IN1'…'IN32', 'OUT1'…'OUT16', 'AES1'…'AES8',
 * or one of the last two Dante receive channels (RM p.16, p.27).
 * TODO(verify): how the display names those two Dante channels; drawn as "DT1" / "DT2".
 */
export type PhonesSource = string
export const PHONES_L: PhonesSource[] = [
  '-',
  ...Array.from({ length: INPUTS }, (_, i) => `IN${i + 1}`),
  ...Array.from({ length: ANALOG_OUTS }, (_, i) => `OUT${i + 1}`),
  ...Array.from({ length: AES_OUTS }, (_, i) => `AES${i + 1}`),
  'DT1',
  'DT2',
]
export const PHONES_R: PhonesSource[] = ['MONO', ...PHONES_L.slice(1)]

export const START_UP_MODES = ['REFRESH with MUTE', 'RESUME w/o MUTE', 'REFRESH w/o MUTE'] as const
export const SEC_PORTS = ['DAISY CHAIN', 'REDUNDANT'] as const
export const FAN_SPEEDS = ['LOW', 'HIGH'] as const
export const LED_COLORS = ['OFF', 'GREEN', 'BLUE'] as const
export const LED_ACTIONS = ['OFF', 'BLINK', 'ON'] as const
export const DIMMERS = ['10 sec', '30 sec', '1 min', '3 min', '30 min', 'NEVER'] as const
export const DIMMER_MS = [10_000, 30_000, 60_000, 180_000, 1_800_000, Infinity]
export const IMPEDANCES = ['10K', '600'] as const
export const NETWORK_MODES = ['DHCP', 'STATIC IP'] as const
export const INITIALIZE = ['FACTORY PRESET', 'CURRENT PARAMETERS', 'DANTE SETTINGS'] as const

export interface SetupParams {
  unitId: number
  startUp: number
  secPort: number
  fanSpeed: number
  /** 0…20 */
  brightness: number
  /** 0…20 */
  contrast: number
  ledColor: number
  ledAction: number
  dimmer: number
  impedance: number
}

export interface PortAddress {
  mode: number
  ip: string
  subnet: string
  gateway: string
}

export interface Rio3224D3State {
  version: 1
  /** Power switch [I]/[⏻]. */
  power: boolean
  /** [+48V ACTIVE] slide switch: OFF when shipped from the factory (RM p.10). */
  active48v: boolean
  /** [PHONES] level knob, 0…10. */
  phonesLevel: number
  panelLock: boolean
  ha: HaParams[]
  out: OutParams[]
  phones: { l: PhonesSource; r: PhonesSource }
  setup: SetupParams
  /** CONTROL menu: NW PORT and DANTE PORT addresses (RM p.20-21). */
  nwPort: PortAddress
  dantePort: PortAddress
  /** FUNCTION LIST: names of the assigned screens, e.g. "SETUP/P2", "METER/IN7" (RM p.18). */
  functions: string[]
}

/** TODO(verify): the manual does not say how many screens the FUNCTION LIST holds. */
export const FUNCTION_LIST_MAX = 8

export const defaultHa = (): HaParams => ({ gain: -6, phantom: false, hpf: false, hpfFreq: HPF_FREQS.indexOf(80), gc: false, gcGain: -6 })
export const defaultOut = (): OutParams => ({ gain: 0, phase: false, delay: false, delayMs: 0 })
export const defaultSetup = (): SetupParams => ({
  unitId: 1,
  startUp: 0,
  secPort: 0,
  fanSpeed: 0,
  brightness: 20,
  contrast: 10,
  ledColor: 1,
  ledAction: 2,
  dimmer: 1,
  impedance: 0,
})
export const defaultNwPort = (): PortAddress => ({ mode: 1, ip: '192.168.0.2', subnet: '255.255.255.0', gateway: '192.168.0.1' })
/**
 * DANTE PORT: DHCP; the addresses are "determined by DHCP or Link Local" (RM p.32).
 * TODO(verify): no network is modelled, so the link-local address shown is a fixed example.
 */
export const defaultDantePort = (): PortAddress => ({ mode: 0, ip: '169.254.27.44', subnet: '255.255.0.0', gateway: '0.0.0.0' })

/** Factory settings (RM p.32). */
export function createRio3224D3State(): Rio3224D3State {
  return {
    version: 1,
    power: true,
    active48v: false,
    phonesLevel: 3,
    panelLock: false,
    ha: Array.from({ length: INPUTS }, defaultHa),
    out: Array.from({ length: OUTPUTS }, defaultOut),
    phones: { l: '-', r: 'MONO' },
    setup: defaultSetup(),
    nwPort: defaultNwPort(),
    dantePort: defaultDantePort(),
    functions: [],
  }
}

const clampInt = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isInteger(v) && v >= lo && v <= hi ? v : d)
const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? v : d)
const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d)
const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {})
export const isIpv4 = (v: unknown): v is string => typeof v === 'string' && /^(\d{1,3})(\.\d{1,3}){3}$/.test(v) && v.split('.').every((o) => +o <= 255)

function parsePort(v: unknown, d: PortAddress): PortAddress {
  const p = obj(v)
  return {
    mode: clampInt(p.mode, 0, 1, d.mode),
    ip: isIpv4(p.ip) ? p.ip : d.ip,
    subnet: isIpv4(p.subnet) ? p.subnet : d.subnet,
    gateway: isIpv4(p.gateway) ? p.gateway : d.gateway,
  }
}

/** Reads a saved state. Unknown or broken fields fall back to the factory value. */
export function parseRio3224D3State(data: unknown): Rio3224D3State {
  const f = createRio3224D3State()
  if (!data || typeof data !== 'object') return f
  const d = data as Record<string, unknown>
  const ha = Array.isArray(d.ha) ? d.ha : []
  const out = Array.isArray(d.out) ? d.out : []
  const s = obj(d.setup)
  const ds = f.setup
  const ph = obj(d.phones)
  return {
    version: 1,
    power: bool(d.power, f.power),
    active48v: bool(d.active48v, f.active48v),
    phonesLevel: num(d.phonesLevel, 0, 10, f.phonesLevel),
    panelLock: bool(d.panelLock, f.panelLock),
    ha: f.ha.map((def, i) => {
      const h = obj(ha[i])
      return {
        gain: clampInt(h.gain, GAIN_MIN, GAIN_MAX, def.gain),
        phantom: bool(h.phantom, def.phantom),
        hpf: bool(h.hpf, def.hpf),
        hpfFreq: clampInt(h.hpfFreq, 0, HPF_FREQS.length - 1, def.hpfFreq),
        gc: bool(h.gc, def.gc),
        gcGain: clampInt(h.gcGain, GAIN_MIN, GAIN_MAX, def.gcGain),
      }
    }),
    out: f.out.map((def, i) => {
      const o = obj(out[i])
      return {
        gain: clampInt(o.gain, OUT_GAIN_MIN, OUT_GAIN_MAX, def.gain),
        phase: bool(o.phase, def.phase),
        delay: bool(o.delay, def.delay),
        delayMs: clampInt(o.delayMs, 0, DELAY_MAX, def.delayMs),
      }
    }),
    phones: {
      l: PHONES_L.includes(ph.l as string) ? (ph.l as string) : f.phones.l,
      r: PHONES_R.includes(ph.r as string) ? (ph.r as string) : f.phones.r,
    },
    setup: {
      unitId: clampInt(s.unitId, 0, 127, ds.unitId),
      startUp: clampInt(s.startUp, 0, START_UP_MODES.length - 1, ds.startUp),
      secPort: clampInt(s.secPort, 0, 1, ds.secPort),
      fanSpeed: clampInt(s.fanSpeed, 0, 1, ds.fanSpeed),
      brightness: clampInt(s.brightness, 0, 20, ds.brightness),
      contrast: clampInt(s.contrast, 0, 20, ds.contrast),
      ledColor: clampInt(s.ledColor, 0, LED_COLORS.length - 1, ds.ledColor),
      ledAction: clampInt(s.ledAction, 0, LED_ACTIONS.length - 1, ds.ledAction),
      dimmer: clampInt(s.dimmer, 0, DIMMERS.length - 1, ds.dimmer),
      impedance: clampInt(s.impedance, 0, 1, ds.impedance),
    },
    nwPort: parsePort(d.nwPort, f.nwPort),
    dantePort: parsePort(d.dantePort, f.dantePort),
    functions: Array.isArray(d.functions)
      ? d.functions.filter((x): x is string => typeof x === 'string' && x.length <= 16).slice(0, FUNCTION_LIST_MAX)
      : [],
  }
}

// ---- display formatting ----

export const portNo = (n: number) => String(n).padStart(2, '0')
export const fmtGain = (g: number) => (g > 0 ? `+${g}` : String(g))
/** "20.0" … "95.0", "100" … "600" */
export const fmtFreq = (i: number) => {
  const f = HPF_FREQS[i]
  return f < 100 && !Number.isInteger(f) ? f.toFixed(1) : String(Math.round(f))
}
export const unitIdText = (id: number) => `Y${id.toString(16).toUpperCase().padStart(3, '0')}`

/**
 * Dante device label "Y0##-Yamaha-Rio3224-D3-nnnnnn", nnnnnn = lowest six digits of the Dante primary
 * MAC (RM p.15, p.32). TODO(verify): the simulated unit has no MAC; a fixed one is used.
 */
export const MAC = 'AC-44-F2-0D-3C-71'
export const deviceLabel = (s: SetupParams) => `${unitIdText(s.unitId)}-Yamaha-Rio3224-D3-${MAC.replace(/-/g, '').slice(-6).toLowerCase()}`
/** The home screen's middle row: the label without "Y0##-" and "Yamaha-" (RM p.15). */
export const homeLabel = (s: SetupParams) => deviceLabel(s).slice(5).replace(/^Yamaha-/, '')
