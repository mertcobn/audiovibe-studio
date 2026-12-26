// Rear panels, measured on Yamaha's rear photos (0.2 mm per unit). The parts are the Rio family's
// (@audiovibe/device-kit/rio-rear); the 1U racks have plain RJ45 sockets.

import { useId } from 'react'
import { DANTE, YAMAHA } from '@audiovibe/device-kit/rio-logos'
import { P, RioDefs } from '@audiovibe/device-kit/rio'
import { ChromeFan, Ground, Inlet, NetLegend, NetPanel, RearCase, rearLook, Screws, type RioCase } from '@audiovibe/device-kit/rio-rear'
import { Defs, Ids } from '@audiovibe/device-kit/ui'
import { LOOK } from '@audiovibe/rio3224d/look'
import { Feet } from '@audiovibe/rio3224d/parts'
import { NAME, REAR_CANVAS, type RioDType } from '../layout'

const range = (n: number) => Array.from({ length: n }, (_, i) => i)
const REAR = rearLook(LOOK, { face: ['#272625', '#232221', '#1f1e1d'] })
const REAR_1U = rearLook(LOOK, { face: ['#2c2c2c', '#2a2a2a', '#272727'], print: ['#e6e6ea', '#e2e2e6'] })

const CASE_3U: RioCase = {
  h: 687, box: [27, 2368], sides: [80, 2318], top: 56, ears: [12, 670],
  holes: { y: [197, 483], x: [36, 2364], w: 56, h: 46 },
  panel: ['#292826', '#262523'], fold: '#3b3a38', ear: '#201f1e',
}
const CASE_1U: RioCase = {
  h: 233, box: [30, 2371], sides: [56, 2344], top: 21, ears: [6, 221],
  holes: { y: [36, 193], x: [43, 2357], w: 55, h: 33 },
  panel: ['#2d2d2d', '#2a2a2a'], fold: '#3a3a3a', ear: '#1f1f1f',
}
const SCREWS_3U: [number, number][] = [
  [160.8, 34], [1196.4, 34], [2233, 34], [57, 180], [2336, 182], [57, 508.6], [2336, 511], [159.6, 656], [1196.4, 656], [2233, 656], [1780.6, 147.6], [320, 378], [512, 378],
]

export function RearPanel({ type, label }: { type: RioDType; label: string }) {
  const prefix = 'riodr' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const { width, height } = REAR_CANVAS[type]
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root rio-rear" width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label} · ${NAME[type]} rear`}>
        <Defs prefix={prefix} />
        <RioDefs look={type === 'rio1608d' ? REAR : REAR_1U} />
        {type === 'rio1608d' ? <Rear1608 /> : <Rear1U type={type} />}
      </svg>
    </Ids.Provider>
  )
}

function Rear1608() {
  return (
    <g>
      <Feet xs={[[180, 362], [2058, 2237]]} top={680} bottom={763} />
      <RearCase c={CASE_3U} />
      <Screws at={SCREWS_3U} />
      <NetPanel n={{
        box: [111, 83, 636, 328], style: 'nickel', x: [203, 351.6], y: 228, r: 66.4, latch: [-93, -59],
        names: [117, 14.8, 95, 128.7], screws: [-51.4, -67.6, 51.6, 64.8], leds: [443, 212, 1.015], lens: ['#5f8f80', '#b98a6c'],
        children: <path d={DANTE} transform="translate(445 111) scale(1.485 1.55)" fillRule="evenodd" fill="#f0f0f0" />,
      }} />
      <Screws at={[[608, 270.6]]} />
      {/* FAN switch (for service): drawn at HIGH, as in the photo */}
      <rect x={1865} y={83.6} width={150} height={125} rx={9} fill="none" stroke="#f0f0f0" strokeWidth={3} />
      <P x={1941} y={122} h={12} w={32} b={0.7}>FAN</P><P x={1915} y={172} h={12} w={40} b={0.7}>HIGH</P><P x={1969} y={172} h={12} w={37} b={0.7}>LOW</P>
      <rect x={1921} y={132} width={40} height={25.4} rx={1.4} fill="#0a0a09" /><rect x={1924} y={134.4} width={15.4} height={20.6} fill="#3a3937" /><path d="M1925.6 134.4V155M1929.4 134.4V155M1933.2 134.4V155M1937 134.4V155" stroke="#c9c8c5" strokeWidth={1.4} />
      <ChromeFan x={1817} y={442} />
      <Ground x={159.6} y={533} r={28} />
      <Inlet x={431} y={532} k={1.025} tone={['#383838', '#6a6a69']} pin="#c9c9c6" />
    </g>
  )
}

/** Shielded RJ45 socket; x, y its middle. */
function Rj45({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-46} y={-37.4} width={92} height={75} rx={2} fill="#8b8b8d" stroke="#d5d5d8" strokeWidth={2} />
      <path d="M-46 -20H-40V-10H-46ZM46 -20H40V-10H46ZM-46 12H-40V22H-46ZM46 12H40V22H46ZM-46 -37H-36L-46 -28ZM46 -37H36L46 -28Z" fill="#2a2a2a" />
      <path d="M-33 24V-12H-21V-22H-12V-29H12V-22H21V-12H33V24Z" fill="#080808" stroke="#4c4c4d" strokeWidth={1.4} />
      <path d={range(8).map((i) => `M${-24.5 + 7 * i} -2V20`).join('')} stroke="#4a4540" strokeWidth={2.6} /><path d="M-31 -4H31" stroke="#5a5a5b" strokeWidth={1.2} />
    </g>
  )
}

function Rear1U({ type }: { type: 'ri8d' | 'ro8d' }) {
  const input = type === 'ri8d'
  return (
    <g>
      <RearCase c={CASE_1U} />
      <Screws at={[[72, 43], [477, 70], [886, 86], [1201, 31], [1287, 102], [1554, 102], [2328, 43]]} />
      <g transform="translate(110 185) scale(1.36)"><Screws at={[[0, 0]]} /></g>
      <Inlet x={236} y={116.6} tone={['#2c2c2c', '#595959']} pin="#b09a78" />
      <path d={YAMAHA} transform="translate(573 54.6) scale(.806)" fillRule="evenodd" fill="#e2e2e6" />
      <P x={724} y={62.4} h={10.6} w={input ? 94 : 111} a="start" b={0.7}>{input ? 'INPUT RACK' : 'OUTPUT RACK'}</P><P x={724} y={77} h={10.6} w={input ? 104 : 110} a="start" b={0.7}>{`MODEL ${NAME[type]}`}</P>
      {/* the frame makes way for the case screw */}
      <path d="M924 27H1162L1187 51H1216L1240 27H1518Q1526 27 1526 35V190Q1526 198 1518 198H924Q916 198 916 190V35Q916 27 924 27Z" fill="none" stroke="#e6e6ea" strokeWidth={2.8} />
      <Rj45 x={1005} y={72.6} /><Rj45 x={1108} y={72.6} />
      <P x={1005.4} y={125.4} h={14.4} w={94} b={1}>PRIMARY</P><P x={1128} y={125.4} h={14.4} w={127} b={1}>SECONDARY</P>
      <NetLegend at={[1341.4, 53, 1]} lens={['#5f8f80', '#b98a6c']} />
      <path d={DANTE} transform="translate(1329 143.6) scale(1.485 1.5)" fillRule="evenodd" fill="#e2e2e6" />
    </g>
  )
}
