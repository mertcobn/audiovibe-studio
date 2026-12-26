// Rio3224-D3 rear panel, measured on Yamaha's rear photo (0.2 mm per unit). The parts are the Rio family's
// (@audiovibe/device-kit/rio-rear).

import { useId } from 'react'
import { DANTE_NEW, YAMAHA } from '@audiovibe/device-kit/rio-logos'
import * as M from '@audiovibe/device-kit/rio-marks'
import { L, P, RioDefs } from '@audiovibe/device-kit/rio'
import { Corners, Fan, Frames, Ground, Inlet, Lines, Marks, NetPanel, RearCase, rearLook, Screws, Tab, type NetPlace, type RearLine, type RioCase } from '@audiovibe/device-kit/rio-rear'
import { Defs, Ids } from '@audiovibe/device-kit/ui'
import { REAR_CANVAS } from '../layout'
import { LOOK } from './look'

const REAR = rearLook(LOOK, { face: ['#343434', '#313131', '#2e2e2e'], screw: ['#5c5c5c', '#303031', '#191919'] })
const CASE: RioCase = {
  h: 1124, box: [94, 2305], sides: [150, 2250], top: 50, ears: [16, 1110],
  holes: { y: [197, 260, 563, 864, 928], x: [41, 2359], w: 56, h: 37 },
  panel: ['#343434', '#303030'], fold: '#2b2b2b', ear: '#171717',
}
const SCREWS: [number, number][] = [[211.2, 30.5], [869.4, 30.5], [1531.1, 30.5], [2191.7, 30.5], [125.8, 117.2], [125.8, 569.0], [125.8, 1022.0], [2274.7, 116.0], [2274.7, 569.0], [2274.7, 1022.0], [211.2, 1090.4], [871.8, 1090.4], [1531.1, 1090.4], [2191.7, 1090.4], [777.8, 222.2], [244.2, 311.4], [529.9, 311.4], [816.8, 311.4], [869.4, 656.9], [1531.1, 656.9]]
const NET: Omit<NetPlace, 'children'> = {
  box: [170.4, 62.6, 629.4, 270.4], style: 'bright', x: [249.7, 388.7], y: 183.4, r: 56.3, latch: [-86.6, -55],
  names: [84.4, 14, 90.6, 121], screws: [-50.6, -51.4, 51.2, 50.6], leds: [475.6, 171.6, 0.957], back: 8.6,
}
const FRAMES: [number, number, number, number][] = [[846.6, 216.4, 1071.8, 435.7], [846.6, 442.0, 1071.8, 512.2], [1077.7, 216.4, 1459.0, 512.2], [1464.3, 216.4, 1787.6, 307.6], [1464.3, 312.9, 1787.6, 394.8]]
const TEXT: RearLine[] = [
    [1045.5, 68.8, 178.4, 'AUDIO INTERFACE', 13.8],
    [1045.5, 89.3, 190.6, 'MODEL Rio3224-D3', 13.8],
    [845.1, 146.3, 246.2, '100-240V～ 50/60Hz  100W'],
    [845.6, 167.7, 237.4, 'YAMAHA CORPORATION', 16.2, 0.1],
    [845.6, 189.2, 134.1, 'MADE IN CHINA'],
    [854.4, 231.1, 153.6, 'USA AND CANADA'],
    [854.4, 252.5, 185.3, '100-240V～ 50/60Hz'],
    [854.4, 272.0, 44.4, '100W'],
    [981.2, 328.0, 66.3, 'A/V ICTE', 11.6, 0.4],
    [884.1, 420.6, 64.8, '5027871'],
    [854.4, 477.1, 211.1, 'CAN ICES-3(B)/NMB-3(B)'],
    [1086.0, 231.1, 52.7, 'CHINA'],
    [1086.0, 254.0, 50.7, '制造商', 12.4, 0.8],
    [1163.0, 254.0, 2.9, ':', 12.4],
    [1176.2, 254.0, 118.5, '雅马哈株式会社', 12.4, 0.8],
    [1086.0, 277.3, 68.3, '产品名称', 12.4, 0.8],
    [1163.0, 277.3, 2.9, ':', 12.4],
    [1176.2, 277.3, 69.7, '音频界面', 12.4, 0.8],
    [1086.0, 299.8, 32.7, '型号', 12.4, 0.8],
    [1163.0, 299.8, 2.9, ':', 12.4],
    [1176.2, 299.8, 101.9, 'Rio3224-D3', 12.4],
    [1086.0, 323.1, 32.7, '电源', 12.4, 0.8],
    [1163.0, 323.1, 2.9, ':', 12.4],
    [1176.2, 323.1, 193.1, '100-240V～ 50/60Hz', 12.4],
    [1086.0, 346.0, 32.7, '功率', 12.4, 0.8],
    [1163.0, 346.0, 2.9, ':', 12.4],
    [1176.2, 346.0, 44.4, '100W', 12.4],
    [1086.0, 369.4, 50.7, '原产地', 12.4, 0.8],
    [1163.0, 369.4, 2.9, ':', 12.4],
    [1176.2, 369.4, 64.8, '中国制造', 12.4, 0.8],
    [1086.0, 392.3, 32.7, '厂名', 12.4, 0.8],
    [1163.0, 392.3, 2.9, ':', 12.4],
    [1176.2, 392.3, 211.6, '雅马哈电子（苏州）有限公司', 12.4, 0.8],
    [1472.6, 231.1, 52.7, 'JAPAN'],
    [1536.5, 262.7, 202.3, 'YAMAHA CORPORATION'],
    [1536.5, 283.7, 243.8, '100-240V～ 50/60Hz  100W'],
    [1472.6, 327.0, 60.9, 'RUSSIA'],
    [1472.6, 344.6, 156.0, 'АУДИОИНТЕРФЕЙС'],
    [1472.6, 363.6, 245.2, '100-240V～ 50/60Hz  100W'],
    [1472.6, 381.1, 151.6, 'СДЕЛАНО В КИТАЕ'],
    [846.3, 703.1, 437.9, 'THIS DEVICE COMPLIES WITH PART 15 OF THE FCC RULES.'],
    [845.3, 723.0, 476.2, 'OPERATION IS SUBJECT TO THE FOLLOWING TWO CONDITIONS:'],
    [845.3, 741.9, 490.8, '(1) THIS DEVICE MAY NOT CAUSE HARMFUL INTERFERENCE, AND'],
    [845.3, 761.8, 478.3, '(2) THIS DEVICE MUST ACCEPT ANY INTERFERENCE RECEIVED,'],
    [845.3, 781.2, 533.3, 'INCLUDING INTERFERENCE THAT MAY CAUSE UNDESIRED OPERATION.'],
    [846.3, 953.5, 328.4, 'MANUFACTURER : YAMAHA CORPORATION'],
    [846.3, 972.9, 489.3, '10-1 NAKAZAWA-CHO, CHUO-KU, HAMAMATSU, 430-8650, JAPAN'],
    [846.3, 1007.0, 227.3, '[FOR EUROPEAN COUNTRIES]'],
    [846.3, 1026.3, 336.8, 'IMPORTER : YAMAHA MUSIC EUROPE GmbH'],
    [846.3, 1045.7, 410.2, 'SIEMENSSTRASSE 22-34, 25462 RELLINGEN, GERMANY'],
    [1282.7, 1007.0, 178.1, '[FOR UNITED KINGDOM]'],
    [1282.7, 1026.3, 367.7, 'IMPORTER : YAMAHA MUSIC EUROPE GmbH (UK)'],
    [1282.7, 1045.7, 574.1, 'SHERBOURNE DRIVE, TILBROOK, MILTON KEYNES, MK7 8BL, UNITED KINGDOM'],
]

/** The grounding notes, set wider. */
const NOTES: RearLine[] = [
    [841.1, 820.0, 652.7, '“Laite on liitettävä suojamaadoituskoskettimilla varustettuun pistorasiaan”', 13.6, 0.9],
    [841.1, 843.0, 378.7, '“Apparatet må tilkoples jordet stikkontakt”', 13.6, 0.9],
    [841.1, 866.6, 377.7, '“Apparaten skall anslutas till jordat uttag”', 13.6, 0.9],
    [841.1, 890.2, 535.9, '“Apparatets stikprop skal tilsluttes en stikkontakt med jord,', 13.6, 0.9],
    [848.4, 913.7, 402.3, 'som giver forbindelse til stikproppens jord. ”', 13.6, 0.9],
]

export function RearPanel({ label }: { label: string }) {
  const prefix = 'riod3r' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root riod3-root riod3-rear" width={REAR_CANVAS.width} height={REAR_CANVAS.height} viewBox={`0 0 ${REAR_CANVAS.width} ${REAR_CANVAS.height}`} role="img" aria-label={`${label} · Rio3224-D3 rear`}>
        <Defs prefix={prefix} />
        <RioDefs look={REAR} />
        {/* heads of the bolts that hold the ears */}
        {[134, 563, 993, 1089].map((y) => <g key={y}><rect x={82} y={y - 20} width={14} height={40} rx={4} fill="#3c3c3c" /><rect x={2303} y={y - 20} width={14} height={40} rx={4} fill="#3c3c3c" /></g>)}
        <RearCase c={CASE} />
        <Tab x={154} y={309} w={48} /><Tab x={735} y={309} w={48} /><Tab x={146} y={1061} w={42} /><Tab x={2210} y={1061} w={42} />
        <Screws at={SCREWS} />
        <NetPanel n={{ ...NET, children: <path d={DANTE_NEW} transform="translate(462.9 76.2)" fillRule="evenodd" fill="#f0f0f0" /> }} />

        {/* network port */}
        <L d="M652.6 62.6H641.4Q632.4 62.6 632.4 71.6V261.4Q632.4 270.4 641.4 270.4H726.6Q735.6 270.4 735.6 261.4V71.6Q735.6 62.6 726.6 62.6H714.8" w={3} />
        <path d="M674.4 57H692.6V67.4H684.6V69.8H711V72.8H703.4V77.6H711V87.8H692.8V77.6H700.4V72.8H667V77.6H674.2V87.8H656V77.6H664V72.8H656.4V69.8H682.4V67.4H674.4Z" fill="#f0f0f0" />
        <path d="M640 246V170Q640 165.6 643 165.6T646 170V174H719V170Q719 165.6 722 165.6T725 170V246Z" fill="#0b0b0b" /><path d="M647 171.4H719" stroke="#8a8a8a" strokeWidth={1.6} />
        <rect x={641} y={175} width={82.8} height={72.6} fill="#c6c6c4" /><path d="M641 247H723.8V239H641Z" fill="#a4a4a2" /><path d="M641.8 247V175.8H723" fill="none" stroke="#f2f2f0" strokeWidth={1.6} />
        <path d="M649.4 191.6H665.6V183H672.4V177.8H691V183H697.6V191.6H715V236.4H649.4Z" fill="#0d0d0d" /><path d="M658 236V221M664.6 236V221M671.2 236V221M677.8 236V221M684.4 236V221M691 236V221M697.6 236V221M704.2 236V221" stroke="#2b2b2b" strokeWidth={2.6} />

        <path d={YAMAHA} transform="translate(844 58.6) scale(1.036 1.02)" fillRule="evenodd" fill="#f0f0f0" />
        <Frames at={FRAMES} />
        <Lines rows={TEXT} /><Lines rows={NOTES} ws={0.22} />
        <Corners at={[[1263.5, 62.0], [1350.7, 225.7], [1645.2, 146.3], [1504.8, 407.9]]} dash={[[1659.4, 408.9]]} />
        <Marks of={[M.D2_WEEE, M.D2_INTERTEK]} t="translate(60.8 -35.6) scale(.951)" />
        <Marks of={[M.D2_PSE]} t="translate(60 -30.6) scale(.951)" />
        <Marks of={[M.D2_E10]} t="translate(-558.2 8) scale(1.21)" />
        <Marks of={[M.D3_CE, M.D3_RCM, M.D3_UKCA, M.D3_ETL, M.D3_INTERTEK2, M.D3_M2000, M.D3_WET]} />
        <Marks of={[M.D2_SHOCK, M.D2_PLUGS]} t="translate(114 88.4) scale(.829)" />
        <P x={526} y={742.4} h={12.6} w={88} b={0.7}>INPUT : 100W</P>

        <P x={397.8} y={768.6} h={22} b={1.6}>A</P><P x={666} y={768.6} h={22} b={1.6}>B</P>
        <Ground x={212.6} y={845.4} r={26.4} />
        <Inlet x={396.6} y={845} k={0.96} tone={['#3b3b3b', '#1f1f1f']} pin="#d8d8d4" /><Inlet x={663.8} y={845} k={0.96} tone={['#3b3b3b', '#1f1f1f']} pin="#d8d8d4" />
        <Fan x={2029} y={359} k={0.952} /><Fan x={2029} y={812} k={0.952} />
      </svg>
    </Ids.Provider>
  )
}
