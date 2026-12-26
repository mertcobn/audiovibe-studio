// BRIGHTNESS and CONTRAST of the SETUP screen (RM p224) on the drawn panel: CSS filters for the touch
// screen, the lights of keys and meters, the name displays and the channel colours. The factory setting
// is the panel as drawn, so it sets nothing. LAMP: the lamps plugged into the rear are not drawn.

import { createSystemSetup, type Brightness } from '../../model/systemSetup'

const FACTORY = createSystemSetup().brightness[0]
const r = (x: number) => Math.round(x * 1000) / 1000

/** Brightness of a knob position against the factory one. TODO(verify) the curve */
const level = (v: number, factory: number) => r(v <= factory ? 0.35 + (0.65 * (v - 1)) / (factory - 1) : 1 + (v - factory) * 0.06)

export function brightnessVars(b: Brightness): Record<string, string> {
  const out: Record<string, string> = {}
  if (b.screen !== FACTORY.screen) out['--b-screen'] = `brightness(${level(b.screen, FACTORY.screen)})`
  if (b.panel !== FACTORY.panel) out['--b-panel'] = `brightness(${level(b.panel, FACTORY.panel)})`
  const name = [
    b.name !== FACTORY.name && `brightness(${level(b.name, FACTORY.name)})`,
    b.contrastName !== FACTORY.contrastName && `contrast(${r(1 + (b.contrastName - FACTORY.contrastName) * 0.12)})`,
  ].filter(Boolean)
  if (name.length) out['--b-name'] = name.join(' ')
  if (b.chColor !== FACTORY.chColor) out['--b-color'] = `brightness(${level(b.chColor, FACTORY.chColor)})`
  return out
}
