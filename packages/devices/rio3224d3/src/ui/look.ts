// Colours of the Rio3224-D3, sampled from Yamaha's front photo.

import type { RioLook } from '@audiovibe/device-kit/rio'

export const LOOK: RioLook = {
  face: ['#5b656f', '#57626c', '#525d67'],
  ear: ['#242425', '#1e1e1f'],
  earR: ['#232324', '#1d1d1e'],
  print: ['#f1f1f1', '#ebebeb'],
  ink: '#262627',
  line: '#3f454d',
  lineLight: 'rgba(255, 255, 255, .1)',
  strip: '#333539',
  out: ['#2e2c2d', '#323132'],
  ribs: ['#2f343b', '#56616c'],
  screw: ['#4a4a4a', '#262627', '#151515'],
  ring: ['#383838', '#242424'],
  insert: ['#3d3d3d', '#2f2f2f'],
  latch: 'satin',
  pin: 'hollow',
  lamps: { green: ['#1ee391', '#0fae6b'], red: ['#ff6166', '#d13b42'], orange: ['#f9c869', '#d19a3b'], off: ['#454645', '#323332'] },
}
