// Channel number / name cell used on the bottom row of SELECTED CHANNEL VIEW
// and the top and bottom rows of OVERVIEW (RM p13).

import { ChannelIcon } from './ChannelIcon'
import { isDca, type StripTarget } from '../../model/banks'
import { stripChannel, stripName, useStore } from '../store'
import { stripLabel } from '../labels'

export function ChannelNameCell({ target, highlight, onPress }: { target: StripTarget; highlight: boolean; onPress?: () => void }) {
  const c = useStore((s) => s.console)
  if (target === '') return <div className="cn-cell empty" />
  const color = isDca(target) ? 'yellow' : stripChannel(c, target)?.color ?? 'off'
  return (
    <div className={`cn-cell cn-${color} ${highlight ? 'cn-selected' : ''} with-icon`} onClick={onPress ?? (() => useStore.getState().sel(target))}>
      {!isDca(target) && <ChannelIcon icon={stripChannel(c, target)?.icon ?? ''} />}
      <div className="cn-label">{stripLabel(target)}</div>
      <div className="cn-name">{stripName(c, target)}</div>
    </div>
  )
}
