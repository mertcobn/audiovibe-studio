// Colours of the Rio3224-D2, sampled from Yamaha's front photo.

import type { RioLook } from '@audiovibe/device-kit/rio'

export const LOOK: RioLook = {
  face: ['#6d7487', '#50596a', '#363e4b'],
  ear: ['#323232', '#262626'],
  earR: ['#242424', '#1b1b1b'],
  print: ['#e9edf4', '#a4adbe'],
  ink: '#2a3140',
  line: '#434c5d',
  lineLight: 'rgba(255, 255, 255, .13)',
  strip: '#444c5e',
  out: ['#333b48', '#242733'],
  halo: '#424a5b',
  ribs: ['#2f3745', '#515b6d'],
  screw: ['#4a4a49', '#242424', '#161616'],
  ring: ['#3a3a39', '#282827'],
  insert: ['#3c3c3c', '#303030'],
  latch: 'satin',
  pin: 'round',
  lamps: { green: ['#7fdc95', '#4fae6a'], red: ['#ff6468', '#d23c42'], orange: ['#f7c566', '#cf9434'], off: ['#4d4d4c', '#393938'] },
}
