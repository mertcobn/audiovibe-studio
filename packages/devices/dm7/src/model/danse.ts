// DaNSe, the DM7's Dynamic Noise Suppressor (RM p.456; Premium Rack, 3 DSP resources). Its parameters as
// the Premium Rack stores them (JSON in PremiumRack.params). Sound: audio/danse.ts.

export interface DanseParam { name: string; unit: string; min: number; max: number; def: number; log?: boolean; step?: number }

const P = (name: string, unit: string, min: number, max: number, def: number, log = false, step = 1): DanseParam => ({ name, unit, min, max, def, log, step })

export const DANSE_PARAMS: DanseParam[] = [
  P('TIGHTNESS', 'ms', 50, 2000, 300, true),
  P('LOW FREQ', 'Hz', 20, 5000, 20, true),
  P('HIGH FREQ', 'Hz', 80, 20000, 20000, true),
  P('THRESHOLD', 'dB', -80, 0, -50),
  ...[1, 2, 3, 4, 5, 6].map((k) => P(`GAIN${k}`, 'dB', -24, 0, -12)),
  P('LINK', '', 0, 1, 0),
  P('LEARN', '', 0, 1, 0),
]

export type DanseValues = Record<string, number>

export const danseDefaults = (): DanseValues => Object.fromEntries(DANSE_PARAMS.map((p) => [p.name, p.def]))

/** A parameter `n` detents along (log ones 1/24 octave a detent); LINK copies GAIN1 to GAIN2-6. */
export function turnDanse(u: DanseValues, name: string, n: number): void {
  const p = DANSE_PARAMS.find((x) => x.name === name)
  if (!p) return
  const v = u[name] ?? p.def
  const next = p.log ? v * Math.pow(2, n / 24) : v + n * (p.step ?? 1)
  u[name] = Math.round(Math.min(p.max, Math.max(p.min, next)) * 10) / 10
  if (u['LOW FREQ'] > u['HIGH FREQ']) u[name === 'LOW FREQ' ? 'HIGH FREQ' : 'LOW FREQ'] = u[name]
  if (u.LINK && (name === 'GAIN1' || name === 'LINK')) for (let k = 2; k <= 6; k++) u[`GAIN${k}`] = u.GAIN1
}

export function formatDanse(u: DanseValues, name: string): string {
  const p = DANSE_PARAMS.find((x) => x.name === name)
  if (!p) return ''
  const v = u[name] ?? p.def
  if (name === 'LINK' || name === 'LEARN') return v ? 'ON' : 'OFF'
  if (p.unit === 'Hz') return v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 1 : 2)}kHz` : `${Math.round(v)}Hz`
  if (p.unit === 'ms') return `${Math.round(v)}ms`
  return `${v.toFixed(1)}dB`
}
