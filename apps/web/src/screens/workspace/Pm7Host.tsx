import { RIO_HPF_HZ } from '@audiovibe/device-kit'
import { parseRpio622State } from '@audiovibe/rpio622/model'
import type { Workspace } from '../../domain/workspace'
import { rioHpfHz, type RioState } from './rioSync'
import { RioMixerHost, type RioMixer } from './RioMixerHost'

/** RPio622'nin kaydına PM7'nin kanalsız head amp'larını ve SRC ayarlarını yazar; fark yoksa aynı nesne. */
export function withRackOwn(own: RioState, put: { ha: { input: number; gain: number; phantom: boolean }[]; src: boolean[] }): RioState {
  const was = own as RioState & { src?: boolean[] }
  const ha = put.ha.filter((h) => { const x = own.ha[h.input]; return x && (x.gain !== h.gain || x.phantom !== h.phantom) })
  const src = put.src.some((v, i) => v !== (was.src?.[i] ?? false))
  if (!ha.length && !src) return own
  const next = own.ha.map((h) => ({ ...h }))
  for (const { input, gain, phantom } of ha) Object.assign(next[input], { gain, phantom })
  return { ...own, ha: next, ...(src ? { src: put.src } : {}) }
}

/** HPF ve FREQUENCY'yi (PM7 I/O DEVICE) Rio'nun kaydına yazar; fark yoksa aynı nesne. */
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
const RIO_MODELS: Record<string, string> = { rio3224d: 'Rio3224-D', rio3224d2: 'Rio3224-D2', rio3224d3: 'Rio3224-D3' }

const mixer = () => import('@audiovibe/pm7/host').then((m): RioMixer<ReturnType<typeof m.parsePm7State>> => ({
  state: () => m.pm7Live.getState().state,
  load: m.loadPm7,
  setStick: m.setStick,
  setNetwork: m.setPm7Network,
  setDevices: (list) => m.setPm7Devices(list.map((r) => ({ unit: r.unit, model: RIO_MODELS[r.type] ?? 'Rio3224-D' }))),
  setRacks: (racks) => m.setPm7Racks(racks.map((r) => { const s = parseRpio622State(r.state); return { unit: r.unit, psuA: s.powerA, psuB: s.powerB, v48: s.master48v } })),
  toBox: (s, box, own) => (box[0] === 'M' ? withRackOwn(own, m.rackOwn(s, Number(box.slice(1)))) : withRioHpf(own, m.rioHpf(s, Number(box.slice(1))))),
  fromBox: (box, own, type, learn) => {
    const hz = rioHpfHz(type, own)
    if (box[0] !== 'Y' || !hz.length) return
    const list = own.ha.map((h, i) => ({ on: h.hpf, freq: hz[i] }))
    ;(learn ? m.learnPm7 : m.editPm7)((d) => m.learnRio(d, Number(box.slice(1)), list, !learn))
  },
  // a Rio3224-D's HPF has no FREQUENCY: 80 Hz (model/io.ts)
  boxHpf: (s, box) => (box[0] === 'Y' ? Object.fromEntries(m.rioHpf(s, Number(box.slice(1))).filter((h) => h.on).map((h) => [h.input, 80])) : {}),
  remoteOnly: (s) => new Map(s.dante.rack.filter((x) => x.unit && /-D[23]$/.test(x.model)).map((x) => [x.unit, x.only])),
  onIdentify: m.onPm7Identify,
  follow: m.movePm7Source,
  strays: m.patchStrays,
  edit: m.editPm7,
  onEdit: m.onPm7Edit,
  ports: (id, units, s) => m.channelPorts(id, units, s ? m.activeInputs(s.patch) : [], s ? s.racks.map((r) => r.unit) : []),
  startup: m.startupState,
  convert: (mode) => m.editPm7((d) => m.convertStartup(d, mode)),
  parse: m.parsePm7State,
  start: m.startPm7Audio,
  stop: m.stopPm7Audio,
  gainMin: m.GAIN_MIN,
  gainMax: m.GAIN_MAX,
}))

/** Çalan mikser PM7 olduğunda konsolunu yükler, sesini açar, kaydeder (AudioHost). */
export const Pm7Host = ({ ws, deviceId }: { ws: Workspace; deviceId: string }) => <RioMixerHost ws={ws} deviceId={deviceId} mixer={mixer} />
