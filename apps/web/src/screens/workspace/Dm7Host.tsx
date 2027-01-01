import type { Workspace } from '../../domain/workspace'
import { RioMixerHost, type RioMixer } from './RioMixerHost'

const mixer = () => import('@audiovibe/dm7/host').then((m): RioMixer<ReturnType<typeof m.parseDm7State>> => ({
  state: () => m.dm7Live.getState().state,
  load: m.loadDm7,
  setStick: m.setStick,
  setNetwork: m.setDm7Network,
  edit: m.editDm7,
  onEdit: m.onDm7Edit,
  ports: (id, units, s) => m.channelPorts(id, units, s ? m.activeInputs(s.patch) : []),
  startup: m.startupState,
  convert: (mode) => m.editDm7((d) => m.convertStartup(d, mode)),
  parse: m.parseDm7State,
  start: m.startDm7Audio,
  stop: m.stopDm7Audio,
  gainMin: m.GAIN_MIN,
  gainMax: m.GAIN_MAX,
}))

/** Çalan mikser DM7 olduğunda konsolunu yükler, sesini açar, kaydeder (AudioHost). */
export const Dm7Host = ({ ws, deviceId }: { ws: Workspace; deviceId: string }) => <RioMixerHost ws={ws} deviceId={deviceId} mixer={mixer} />
