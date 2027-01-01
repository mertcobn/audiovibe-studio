import { parseRpio622State } from '@audiovibe/rpio622/model'
import type { Workspace } from '../../domain/workspace'
import { RIO_MODELS, withRackOwn, withRioHpf } from './rioOwn'
import { rioHpfHz } from './rioSync'
import { RioMixerHost, type RioMixer } from './RioMixerHost'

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
