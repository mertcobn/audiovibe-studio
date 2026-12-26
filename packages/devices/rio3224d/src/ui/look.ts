// Colours of the Rio3224-D, sampled from Yamaha's front photo.

import type { RioLook } from '@audiovibe/device-kit/rio'

export const LOOK: RioLook = {
  face: ['#2c2a29', '#292726', '#262423'],
  ear: ['#2c2b2a', '#282726'],
  earR: ['#393938', '#333332'],
  print: ['#f0f0f0', '#ececec'],
  ink: '#2b2b2b',
  line: '#5a5958',
  tab: '#dcdde3',
  strip: '#484645',
  out: ['#4a4a4a', '#5a5a59'],
  halo: '#1f1f1f',
  ribs: ['#2b2b2b', '#5a5a59'],
  screw: ['#868684', '#4c4c4a', '#292928'],
  ring: ['#474746', '#2d2d2c'],
  insert: ['#454544', '#343433'],
  latch: 'mirror',
  pin: 'hollow',
  rim: '#858583',
  lamps: { green: ['#79f0a4', '#37b06a'], red: ['#ff6d64', '#d3342f'], orange: ['#ffc27a', '#d98a34'], off: ['#191918', '#101010'] },
}
