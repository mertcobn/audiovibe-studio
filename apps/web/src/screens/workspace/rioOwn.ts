// Mikserin I/O DEVICE ekranından bir sahne kutusuna kanallar dışında yazdıkları (PM7, DM7).

import { RIO_HPF_HZ } from '@audiovibe/device-kit'
import type { RioState } from './rioSync'

/** Kutunun kaydına mikserin kanalsız head amp'larını ve SRC ayarlarını yazar; fark yoksa aynı nesne. */
export function withRackOwn(own: RioState, put: { ha: { input: number; gain: number; phantom: boolean }[]; src: boolean[] }): RioState {
  const was = own as RioState & { src?: boolean[] }
  const ha = put.ha.filter((h) => { const x = own.ha[h.input]; return x && (x.gain !== h.gain || x.phantom !== h.phantom) })
  const src = put.src.some((v, i) => v !== (was.src?.[i] ?? false))
  if (!ha.length && !src) return own
  const next = own.ha.map((h) => ({ ...h }))
  for (const { input, gain, phantom } of ha) Object.assign(next[input], { gain, phantom })
  return { ...own, ha: next, ...(src ? { src: put.src } : {}) }
}

/** HPF ve FREQUENCY'yi (I/O DEVICE) Rio'nun kaydına yazar; fark yoksa aynı nesne. */
export function withRioHpf(own: RioState, put: { input: number; on: boolean; freq: number }[]): RioState {
  const ha = own.ha as (RioState['ha'][number] & { hpfFreq?: number })[]
  const todo = put.flatMap(({ input, on, freq }) => {
    const x = ha[input]
    const hpfFreq = RIO_HPF_HZ.indexOf(freq)
    return x && (x.hpf !== on || x.hpfFreq !== hpfFreq) ? [{ input, to: { hpf: on, hpfFreq } }] : []
  })
  if (!todo.length) return own
  const next = own.ha.map((h) => ({ ...h }))
  for (const { input, to } of todo) Object.assign(next[input], to)
  return { ...own, ha: next }
}

/** The models DEVICE LIST shows for the site's Rios. */
export const RIO_MODELS: Record<string, string> = { rio3224d: 'Rio3224-D', rio3224d2: 'Rio3224-D2', rio3224d3: 'Rio3224-D3' }
