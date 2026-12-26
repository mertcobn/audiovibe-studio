// Rio3224-D rear panel, measured on Yamaha's rear photo (0.2 mm per unit). The parts are the Rio family's
// (@audiovibe/device-kit/rio-rear).

import { useId } from 'react'
import { DANTE } from '@audiovibe/device-kit/rio-logos'
import { P, RioDefs } from '@audiovibe/device-kit/rio'
import { ChromeFan, Ground, Inlet, NetPanel, RearCase, rearLook, Screws, type NetPlace, type RioCase } from '@audiovibe/device-kit/rio-rear'
import { Defs, Ids } from '@audiovibe/device-kit/ui'
import { REAR_CANVAS } from '../layout'
import { Feet } from './FrontPanel'
import { LOOK } from './look'

const REAR = rearLook(LOOK, { face: ['#272625', '#232221', '#1f1e1d'] })
const CASE: RioCase = {
  h: 1172, box: [32, 2378], sides: [85, 2326], top: 52, ears: [22, 1118],
  holes: { y: [205, 270, 571, 875, 937], x: [36, 2364], w: 56, h: 42 },
  panel: ['#292826', '#262523'], fold: '#474644', ear: '#201f1e',
}
const SCREWS: [number, number][] = [[166.1, 30.5], [1205.1, 30.5], [2244.2, 30.5], [62.3, 223.4], [62.3, 659.3], [62.3, 987.8], [2349.2, 222.2], [2349.2, 658.1], [2349.2, 987.8], [167.3, 1134.3], [1206.3, 1134.3], [2245.4, 1134.3], [1788.8, 144.1], [329.7, 857.1], [520.1, 858.4]]
const NET: Omit<NetPlace, 'children'> = {
  box: [118.4, 82, 642, 327.4], style: 'nickel', x: [211.4, 360], y: 224.6, r: 66.4, latch: [-93, -59],
  names: [116, 14.8, 95, 128.7], screws: [-51.4, -67.6, 51.6, 64.8], leds: [451.6, 211, 1.015], lens: ['#5f8f80', '#b98a6c'],
}

export function RearPanel({ label }: { label: string }) {
  const prefix = 'rior' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root rio-rear" width={REAR_CANVAS.width} height={REAR_CANVAS.height} viewBox={`0 0 ${REAR_CANVAS.width} ${REAR_CANVAS.height}`} role="img" aria-label={`${label} · Rio3224-D rear`}>
        <Defs prefix={prefix} />
        <RioDefs look={REAR} />
        <Feet xs={[[186, 336], [2075, 2225]]} top={1160} bottom={1240} />
        <RearCase c={CASE} />
        <Screws at={SCREWS} />
        <NetPanel n={{ ...NET, children: <path d={DANTE} transform="translate(453 107) scale(1.485 1.55)" fillRule="evenodd" fill="#f0f0f0" /> }} />
        <Screws at={[[616.6, 269]]} />

        {/* FAN switch (for service): drawn at HIGH, as in the photo */}
        <rect x={1879} y={82} width={150} height={125} rx={9} fill="none" stroke="#f0f0f0" strokeWidth={3} />
        <P x={1953.6} y={119.6} h={12} w={32} b={0.7}>FAN</P><P x={1926.6} y={169.8} h={12} w={40} b={0.7}>HIGH</P><P x={1981} y={169.8} h={12} w={37} b={0.7}>LOW</P>
        <rect x={1933} y={129.6} width={40} height={25.4} rx={1.4} fill="#0a0a09" /><rect x={1936} y={132} width={15.4} height={20.6} fill="#3a3937" /><path d="M1937.6 132V152.6M1941.4 132V152.6M1945.2 132V152.6M1949 132V152.6" stroke="#c9c8c5" strokeWidth={1.4} />

        <ChromeFan x={715.6} y={581} /><ChromeFan x={1830} y={581} />
        <Ground x={166.6} y={1012} r={28} />
        <Inlet x={440} y={1010.6} k={1.025} tone={['#383838', '#6a6a69']} pin="#c9c9c6" />
      </svg>
    </Ids.Provider>
  )
}
