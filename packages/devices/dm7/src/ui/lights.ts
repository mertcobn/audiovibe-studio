import type { CSSProperties } from 'react'
import type { Lights } from '../model/state'

/** GENERAL › Brightness and Contrast of the panel (RM p.94), read by dm7.css. */
export const lightVars = (l: Lights) => ({ '--dm7-panel': `${Math.round((l.panel / 15) * 100)}%`, '--dm7-lcd': 1 - (l.lcd / 15) * (0.55 + 0.45 * Math.min(1, l.contrast / 10)), '--dm7-bar': (l.bar / 15) * (l.lcd / 15) }) as CSSProperties
