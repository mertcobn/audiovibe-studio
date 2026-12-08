// OVER / ΣCLIP lamp of a channel (RM p119): lights while the channel's input clips.

import type { ReactNode } from 'react'
import { useOver } from '../meters'
import { Indicator } from './widgets'

export function OverIndicator({ id, children }: { id: string; children: ReactNode }) {
  return <Indicator on={useOver(id)}>{children}</Indicator>
}
