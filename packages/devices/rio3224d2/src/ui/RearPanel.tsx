// Rio3224-D2 rear panel, measured on Yamaha's rear photo (0.2 mm per unit). The parts are the Rio family's
// (@audiovibe/device-kit/rio-rear).

import { useId } from 'react'
import { DANTE, YAMAHA } from '@audiovibe/device-kit/rio-logos'
import * as M from '@audiovibe/device-kit/rio-marks'
import { P, RioDefs } from '@audiovibe/device-kit/rio'
import { Corners, Fan, Frames, Ground, Inlet, Lines, Marks, NetPanel, RearCase, rearLook, Screws, Tab, type NetPlace, type RearLine, type RioCase } from '@audiovibe/device-kit/rio-rear'
import { Defs, Ids } from '@audiovibe/device-kit/ui'
import { REAR_CANVAS } from '../layout'
import { LOOK } from './look'

const REAR = rearLook(LOOK, { face: ['#2e2e2e', '#2b2b2b', '#282828'], screw: ['#6a6a69', '#363636', '#1f1f1f'], lamps: { ...LOOK.lamps, green: ['#4be35f', '#25a93c'], orange: ['#f7b455', '#c98526'] } })
const CASE: RioCase = {
  h: 1180, box: [40, 2358], sides: [95, 2302], top: 52, ears: [45, 1138],
  holes: { y: [225, 289, 591, 891, 956], x: [42, 2356], w: 54, h: 36 },
  panel: ['#2e2e2e', '#282828'], fold: '#2f2f2f', ear: '#161616',
}
const SCREWS: [number, number][] = [[162.4, 30.5], [853.5, 30.5], [1544.6, 30.5], [2236.9, 30.5], [74.5, 122.1], [74.5, 597.1], [74.5, 1070.8], [2324.8, 122.1], [2324.8, 597.1], [2324.8, 1070.8], [162.4, 1141.6], [853.5, 1141.6], [1544.6, 1141.6], [2236.9, 1141.6], [639.8, 234.4], [197.8, 326.0], [498.2, 326.0], [797.3, 326.0], [150.2, 612.9], [401.7, 719.2], [853.5, 688.6], [1544.6, 688.6]]
const NET: Omit<NetPlace, 'children'> = {
  box: [120, 66, 617, 282.4], style: 'line', x: [204.7, 350], y: 191.6, r: 59.7, latch: [-88, -55],
  names: [88.4, 15, 93.7, 127], screws: [-59.6, -54.6, 56.4, 57.4], leds: [440, 180, 1],
}
const FRAMES: [number, number, number, number][] = [[828.1, 260.5, 1064.5, 470.2], [828.1, 476.8, 1064.5, 569.8], [1071.1, 260.5, 1470.2, 569.8], [1476.8, 260.5, 1815.4, 355.0], [1476.8, 361.6, 1815.4, 447.9]]
const TEXT: RearLine[] = [
    [1037.1, 105.1, 187.1, 'AUDIO INTERFACE', 14.2],
    [1037.1, 126.9, 198.8, 'MODEL Rio3224-D2', 14.2],
    [827.1, 186.3, 257.2, '100-240V～ 50/60Hz  120W'],
    [827.6, 209.2, 248.6, 'YAMAHA CORPORATION', 16.6, 0.1],
    [827.6, 231.5, 140.3, 'MADE IN CHINA'],
    [837.3, 275.7, 160.1, 'USA AND CANADA'],
    [837.3, 297.6, 193.2, '100-240V～ 50/60Hz'],
    [837.3, 318.4, 45.8, '120W'],
    [861.2, 418.9, 161.7, 'AUDIO EQUIPMENT'],
    [920.2, 439.3, 43.2, '30VT'],
    [837.3, 513.4, 138.8, 'CAN ICES-3(B)/'],
    [837.3, 534.2, 82.9, 'NMB-3(B)'],
    [1079.3, 275.7, 54.9, 'CHINA'],
    [1079.3, 299.6, 52.9, '制造商', 12.4, 0.8],
    [1160.6, 299.6, 3.1, ':', 12.4],
    [1173.8, 299.6, 123.5, '雅马哈株式会社', 12.4, 0.8],
    [1079.3, 323.5, 71.2, '产品名称', 12.4, 0.8],
    [1160.6, 323.5, 3.1, ':', 12.4],
    [1173.8, 323.5, 72.7, '音频接口', 12.4, 0.8],
    [1079.3, 347.8, 34.1, '型号', 12.4, 0.8],
    [1160.6, 347.8, 3.1, ':', 12.4],
    [1173.8, 347.8, 106.3, 'Rio3224-D2', 12.4],
    [1079.3, 371.7, 34.1, '电源', 12.4, 0.8],
    [1160.6, 371.7, 3.1, ':', 12.4],
    [1173.8, 371.7, 202.3, '100-240V～ 50/60Hz', 12.4],
    [1079.3, 396.1, 34.1, '功率', 12.4, 0.8],
    [1160.6, 396.1, 3.1, ':', 12.4],
    [1173.8, 396.1, 48.3, '120W', 12.4],
    [1079.3, 421.0, 52.9, '原产地', 12.4, 0.8],
    [1160.6, 421.0, 3.1, ':', 12.4],
    [1173.8, 421.0, 67.6, '中国制造', 12.4, 0.8],
    [1079.3, 444.3, 34.1, '厂名', 12.4, 0.8],
    [1160.6, 444.3, 3.1, ':', 12.4],
    [1173.8, 444.3, 221.7, '雅马哈电子（苏州）有限公司', 12.4, 0.8],
    [1485.5, 275.7, 54.9, 'JAPAN'],
    [1552.1, 308.7, 212.5, 'YAMAHA CORPORATION'],
    [1552.1, 331.1, 255.7, '100-240V～ 50/60Hz  120W'],
    [1485.5, 376.8, 63.5, 'RUSSIA'],
    [1485.5, 395.1, 162.7, 'АУДИОИНТЕРФЕЙС'],
    [1485.5, 413.9, 256.7, '100-240V～ 50/60Hz  120W'],
    [1485.5, 432.1, 158.1, 'СДЕЛАНО В КИТАЕ'],
    [829.5, 721.5, 457.8, 'THIS DEVICE COMPLIES WITH PART 15 OF THE FCC RULES.'],
    [827.4, 742.0, 498.3, 'OPERATION IS SUBJECT TO THE FOLLOWING TWO CONDITIONS:'],
    [827.4, 762.0, 513.7, '(1) THIS DEVICE MAY NOT CAUSE HARMFUL INTERFERENCE, AND'],
    [827.4, 782.5, 500.4, '(2) THIS DEVICE MUST ACCEPT ANY INTERFERENCE RECEIVED,'],
    [827.4, 802.5, 558.3, 'INCLUDING INTERFERENCE THAT MAY CAUSE UNDESIRED OPERATION.'],
    [828.0, 985.5, 238.4, '[FOR EUROPEAN COUNTRIES]'],
    [828.0, 1006.0, 344.5, 'MANUFACTURER : YAMAHA CORPORATION'],
    [828.0, 1026.5, 510.6, '10-1 NAKAZAWA-CHO, NAKA-KU, HAMAMATSU, 430-8650, JAPAN'],
    [828.0, 1047.0, 353.2, 'IMPORTER : YAMAHA MUSIC EUROPE GmbH'],
    [828.0, 1067.0, 429.6, 'SIEMENSSTRASSE 22-34, 25462 RELLINGEN, GERMANY'],
    [1383.2, 1063.9, 113.8, 'ATTENTION', 18, 1.4],
    [1507.3, 1066.0, 308.6, 'RISQUE DE CHOC ÉLECTRIQUE-NE PAS OUVRIR.', 13],
    [1512.4, 1022.4, 173.8, 'RISK OF ELECTRIC SHOCK', 12.6],
    [1554.4, 1036.8, 91.8, 'DO NOT OPEN', 12.6],
]

/** The grounding notes, set wider. */
const NOTES: RearLine[] = [
    [822.8, 844.0, 683.4, '“Laite on liitettävä suojamaadoituskoskettimilla varustettuun pistorasiaan”', 14, 0.9],
    [822.8, 868.1, 396.8, '“Apparatet må tilkoples jordet stikkontakt”', 14, 0.9],
    [822.8, 892.7, 395.3, '“Apparaten skall anslutas till jordat uttag”', 14, 0.9],
    [822.8, 917.3, 561.4, '“Apparatets stikprop skal tilsluttes en stikkontakt med jord,', 14, 0.9],
    [830.5, 941.9, 421.4, 'som giver forbindelse til stikproppens jord. ”', 14, 0.9],
]

export function RearPanel({ label }: { label: string }) {
  const prefix = 'riod2r' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root riod2-root riod2-rear" width={REAR_CANVAS.width} height={REAR_CANVAS.height} viewBox={`0 0 ${REAR_CANVAS.width} ${REAR_CANVAS.height}`} role="img" aria-label={`${label} · Rio3224-D2 rear`}>
        <Defs prefix={prefix} />
        <RioDefs look={REAR} />
        <RearCase c={CASE} />
        <Tab x={96} y={1112} w={46} /><Tab x={2257} y={1112} w={46} />
        <Screws at={SCREWS} />
        <NetPanel n={{ ...NET, children: <path d={DANTE} transform="translate(442 79.6) scale(1.495 1.54)" fillRule="evenodd" fill="#f0f0f0" /> }} />

        {/* DIP switches (OM p.11: for future use / service; all up, as in the photo) */}
        <rect x={708} y={211} width={72} height={49} rx={1.4} fill="#0b0b0b" stroke="#000" strokeWidth={1} />
        {[0, 1, 2, 3].map((k) => <g key={k}><rect x={724.6 + 13.4 * k} y={224} width={9.4} height={17} fill="#262626" /><rect x={724.6 + 13.4 * k} y={224} width={9.4} height={5.6} fill="#f0f0f0" /><P x={729.4 + 13.4 * k} y={250} h={7.6} b={0.2}>{k + 1}</P></g>)}
        <g transform="rotate(-90 715.6 249)"><P x={715.6} y={249} h={6} b={0.1}>ON</P></g><path d="M715.6 226V239M712.8 235.6L715.6 239L718.4 235.6" fill="none" stroke="#f0f0f0" strokeWidth={1.4} />

        <path d={YAMAHA} transform="translate(826.6 95) scale(1.075 1.066)" fillRule="evenodd" fill="#f0f0f0" />
        <Frames at={FRAMES} />
        <Lines rows={TEXT} /><Lines rows={NOTES} ws={0.22} />
        <Corners at={[[1265.9, 98.0], [1357.9, 269.6], [1301.4, 466.2], [1519.5, 461.1], [828, 612]]} dash={[[1680.7, 462.1], [990, 612]]} />
        <Marks of={[M.D2_WEEE, M.D2_CE, M.D2_RCM, M.D2_FC, M.D2_EAC, M.D2_INTERTEK, M.D2_UL, M.D2_PSE, M.D2_E10, M.D2_WARNCN, M.D2_SHOCK, M.D2_PLUGS]} />
        <P x={497} y={789.6} h={13} w={106} b={0.7}>INPUT : 120W</P>

        {/* CAUTION */}
        <rect x={1507} y={989} width={184} height={58} fill="none" stroke="#f0f0f0" strokeWidth={2.4} /><rect x={1507} y={989} width={184} height={24.4} fill="#f0f0f0" /><P x={1599} y={1002} h={18} w={94} b={0.2} c="#262626">CAUTION</P>
        <Marks of={[M.D2_SHOCK]} t="translate(1083.6 385) scale(.846)" />
        <path transform="translate(-34.4 0)" d="M1762.4 990L1794.6 1046.4H1730.2Z" fill="none" stroke="#f0f0f0" strokeWidth={2.6} /><path transform="translate(-34.4 0)" d="M1759.6 1006H1765.2L1763.8 1031H1761ZM1759.4 1036H1765.4V1041H1759.4Z" fill="#f0f0f0" />

        <P x={358} y={806} h={23} b={1.6}>A</P><P x={639} y={806} h={23} b={1.6}>B</P>
        <Ground x={163.6} y={885.6} r={27.4} />
        <Inlet x={357.4} y={886} tone={['#292929', '#424242']} pin="#c79c80" /><Inlet x={638.8} y={886} tone={['#292929', '#424242']} pin="#c79c80" />
        <Fan x={2067.4} y={375.4} /><Fan x={2067.4} y={851} />
      </svg>
    </Ids.Provider>
  )
}
