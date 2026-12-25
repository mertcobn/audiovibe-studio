// Status indicator of the Function Access Area (OM p20): what is on now, otherwise the logged-in user.

import type { ConsoleState } from './console'
import { activeCueGroup } from './monitor'

const USERS: Record<string, string> = { guest: 'GUEST', user: 'USER' }

/** TODO(verify): which one shows when several are on; here ALT, then the order of the OM p20 table. */
export function statusText(c: ConsoleState, alt: boolean): string {
  if (alt) return 'ALT'
  if (c.monitor.oscillator.output) return 'OSC'
  if (c.monitor.talkback.on) return 'TALKBACK'
  if (activeCueGroup(c) !== null) return 'CUE'
  return USERS[c.users.current] ?? 'ADMIN'
}
