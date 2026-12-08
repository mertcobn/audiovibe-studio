// Channel icon pictogram (PATCH/NAME, RM p28): the drawing of the icon in a 48×30 box.
import { ICON_ART } from './channelIconArt'

export function ChannelIcon({ icon, className }: { icon: string; className?: string }) {
  const art = ICON_ART[icon]
  if (!art) return null
  return (
    <svg className={`ch-icon ${className ?? ''}`} viewBox="0 0 48 30" aria-hidden="true">
      {art}
    </svg>
  )
}
