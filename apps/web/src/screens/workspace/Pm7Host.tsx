import { parseRpio622State } from '@audiovibe/rpio622/model'
import type { Workspace } from '../../domain/workspace'
import { RioMixerHost, type RioMixer } from './RioMixerHost'

const mixer = () => import('@audiovibe/pm7/host').then((m): RioMixer<ReturnType<typeof m.parsePm7State>> => ({
  state: () => m.pm7Live.getState().state,
  load: m.loadPm7,
  setNetwork: m.setPm7Network,
  setRacks: (racks) => m.setPm7Racks(racks.map((r) => { const s = parseRpio622State(r.state); return { unit: r.unit, psuA: s.powerA, psuB: s.powerB, v48: s.master48v } })),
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
