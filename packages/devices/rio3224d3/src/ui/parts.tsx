// The rack pieces come from @audiovibe/device-kit (the same for every Rio); this unit only sets the
// default screw and LED size in its own canvas scale.

import { Led as KitLed, Screw as KitScrew } from '@audiovibe/device-kit/ui'
import type { ComponentProps } from 'react'
import { fs } from '../layout'

export { Defs, Ids, Plug, useUrl, XlrFemale, XlrMale } from '@audiovibe/device-kit/ui'

type Optional<P, K extends keyof P> = Omit<P, K> & Partial<Pick<P, K>>

/** Black Phillips screw head. */
export function Screw({ r = fs(9), ...p }: Optional<ComponentProps<typeof KitScrew>, 'r'>) {
  return <KitScrew r={r} {...p} />
}

/** LED lens. Off: dark tinted lens. On: glowing. */
export function Led({ r = fs(5), ...p }: Optional<ComponentProps<typeof KitLed>, 'r'>) {
  return <KitLed r={r} {...p} />
}
