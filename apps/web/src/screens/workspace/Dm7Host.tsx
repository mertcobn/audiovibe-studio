import { useEffect } from 'react'
import { deviceOn } from '../../domain/units'
import { controlOf, type Workspace } from '../../domain/workspace'
import { RioMixerHost, type RioMixer } from './RioMixerHost'
import { RIO_MODELS, withRackOwn, withRioHpf } from './rioOwn'
import { rioHpfHz } from './rioSync'

const mixer = () => import('@audiovibe/dm7/host').then((m): RioMixer<ReturnType<typeof m.parseDm7State>> => ({
  state: () => m.dm7Live.getState().state,
  load: m.loadDm7,
  setStick: m.setStick,
  setNetwork: m.setDm7Network,
  setDevices: (list) => m.setDm7Devices(list.map((r) => ({ unit: r.unit, model: RIO_MODELS[r.type] ?? 'Rio3224-D' }))),
  toBox: (s, box, own) => {
    const put = m.rioOwn(s, Number(box.slice(1)))
    return withRackOwn(withRioHpf(own, put), { ha: put.flatMap((x) => (x.ha ? [{ input: x.input, ...x.ha }] : [])), src: [] })
  },
  fromBox: (box, own, type, learn) => {
    const hz = rioHpfHz(type, own)
    const list = own.ha.map((h, i) => ({ on: h.hpf, freq: hz[i] ?? 80, gain: h.gain, phantom: h.phantom }))
    ;(learn ? m.learnDm7 : m.editDm7)((d) => m.learnRio(d, Number(box.slice(1)), list, !learn))
  },
  // a Rio3224-D's HPF has no FREQUENCY: 80 Hz
  boxHpf: (s, box) => Object.fromEntries(m.rioOwn(s, Number(box.slice(1))).filter((h) => h.on).map((h) => [h.input, 80])),
  rearHpf: (s, id) => m.rearHpf(id, s),
  remoteOnly: (s) => new Map(s.dante.rack.filter((x) => x.unit && /-D[23]$/.test(x.model)).map((x) => [x.unit, x.only])),
  onIdentify: m.onDm7Identify,
  edit: m.editDm7,
  onEdit: m.onDm7Edit,
  ports: (id, units, s) => m.channelPorts(id, units, s ? m.activeInputs(s.patch) : [], s?.dante),
  startup: m.startupState,
  convert: (mode) => m.editDm7((d) => m.convertStartup(d, mode)),
  parse: m.parseDm7State,
  start: m.startDm7Audio,
  stop: m.stopDm7Audio,
  gainMin: m.GAIN_MIN,
  gainMax: m.GAIN_MAX,
}))

/** Çalan mikser DM7 olduğunda konsolunu yükler, sesini açar, kaydeder (AudioHost). */
export function Dm7Host({ ws, deviceId }: { ws: Workspace; deviceId: string }) {
  const control = controlOf(ws, deviceId)
  const connected = !!control && deviceOn(ws, control.id)
  useEffect(() => { void import('@audiovibe/dm7/host').then((m) => m.setDm7Control(connected)) }, [connected])
  return <RioMixerHost ws={ws} deviceId={deviceId} mixer={mixer} />
}
