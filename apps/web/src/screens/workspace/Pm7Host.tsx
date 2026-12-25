import type { Workspace } from '../../domain/workspace'
import { RioMixerHost, type RioMixer } from './RioMixerHost'

const mixer = () => import('@audiovibe/pm7/host').then((m): RioMixer<ReturnType<typeof m.parsePm7State>> => ({
  state: () => m.pm7Live.getState().state,
  load: m.loadPm7,
  setNetwork: m.setPm7Network,
  edit: m.editPm7,
  onEdit: m.onPm7Edit,
  ports: (id, units, s) => m.channelPorts(id, units, s ? m.activeInputs(s.patch) : []),
  startup: m.startupState,
  parse: m.parsePm7State,
  start: m.startPm7Audio,
  stop: m.stopPm7Audio,
  gainMin: m.GAIN_MIN,
  gainMax: m.GAIN_MAX,
}))

/** Çalan mikser PM7 olduğunda konsolunu yükler, sesini açar, kaydeder (AudioHost). */
export const Pm7Host = ({ ws, deviceId }: { ws: Workspace; deviceId: string }) => <RioMixerHost ws={ws} deviceId={deviceId} mixer={mixer} />
