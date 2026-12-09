// Rio3224-D3 rear panel. Measured on the rear panel drawing of the Reference Manual (p.11, rendered
// 1940 px wide: brackets x 10…1930, chassis y 10…885); label texts read from Yamaha's rear photo.

import { useId } from 'react'
import { CANVAS } from '../layout'
import { DanteMark, tuningForks } from './FrontPanel'
import { Defs, Ids, Led, Screw, useUrl } from './parts'

const SX = CANVAS.width / 1920
const SY = CANVAS.height / 875
const rx = (x: number) => (x - 10) * SX
const ry = (y: number) => (y - 10) * SY
const rs = (l: number) => (l * (SX + SY)) / 2
const box = (x1: number, y1: number, x2: number, y2: number) => ({ x: rx(x1), y: ry(y1), width: rx(x2) - rx(x1), height: ry(y2) - ry(y1) })

export function RearPanel({ label }: { label: string }) {
  const prefix = 'riod3r' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg
        className="rio-root riod3-root riod3-rear"
        width={CANVAS.width}
        height={CANVAS.height}
        viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
        role="img"
        aria-label={`${label} · Rio3224-D3 rear`}
      >
        <Defs prefix={prefix} />
        {/* rear rack brackets */}
        {(['l', 'r'] as const).map((s) => (
          <g key={s}>
            <rect {...(s === 'l' ? box(10, 10, 110, 885) : box(1830, 10, 1930, 885))} className="d3-ear" />
            <path d={s === 'l' ? `M${rx(98)} ${ry(10)}V${ry(885)}` : `M${rx(1842)} ${ry(10)}V${ry(885)}`} className="d3-ear-bend" />
            {[155, 205, 445, 690, 740].map((y) => (
              <rect key={y} x={rx(s === 'l' ? 45 : 1893) - rs(21)} y={ry(y) - rs(14)} width={rs(42)} height={rs(28)} rx={rs(14)} className="rio-ear-hole" />
            ))}
          </g>
        ))}
        {/* chassis with its bevelled frame */}
        <rect {...box(115, 10, 1825, 885)} className="d3-rear-face" />
        <path
          d={`M${rx(115)} ${ry(10)}L${rx(150)} ${ry(45)}H${rx(1790)}L${rx(1825)} ${ry(10)}M${rx(150)} ${ry(45)}V${ry(850)}L${rx(115)} ${ry(885)}M${rx(150)} ${ry(850)}H${rx(1790)}L${rx(1825)} ${ry(885)}M${rx(1790)} ${ry(850)}V${ry(45)}`}
          className="rio-bevel"
        />
        {[
          [205, 35], [715, 35], [1225, 35], [1735, 35], [205, 858], [715, 858], [1225, 858], [1735, 858],
          [137, 102], [137, 455], [137, 805], [1800, 102], [1800, 455], [1800, 805],
          [228, 255], [450, 255], [643, 185], [715, 522], [1225, 522],
        ].map(([x, y]) => (
          <Screw key={`${x}-${y}`} x={rx(x)} y={ry(y)} r={rs(10)} />
        ))}
        {[[155, 250], [608, 250], [155, 835], [1752, 833]].map(([x, y]) => (
          <rect key={`${x}-${y}`} {...box(x, y - 4, x + 42, y + 4)} className="d3-rear-slot" />
        ))}

        <DantePanel />
        <NetworkPort />

        <g className="rio-yamaha d3-yamaha">
          <circle cx={rx(707)} cy={ry(73)} r={rs(11)} />
          <path d={tuningForks(rx(707), ry(73), rs(11))} />
          <text x={rx(722)} y={ry(84)} textLength={rx(835) - rx(722)} lengthAdjust="spacingAndGlyphs" style={{ fontSize: rs(29) }}>
            YAMAHA
          </text>
        </g>
        <text x={rx(845)} y={ry(71)} className="d3-rear-text" style={{ fontSize: rs(12) }}>AUDIO INTERFACE</text>
        <text x={rx(845)} y={ry(86)} className="d3-rear-text" style={{ fontSize: rs(12) }}>MODEL Rio3224-D3</text>

        <Labels />

        {/* functional ground screw */}
        <Screw x={rx(205)} y={ry(668)} r={rs(14)} />

        {/* two AC inlets: the internal power supplies A and B (RM p.11) */}
        <AcInlet cx={347} name="A" />
        <AcInlet cx={555} name="B" />

        <Fan cx={1612} cy={288} />
        <Fan cx={1612} cy={650} />
      </svg>
    </Ids.Provider>
  )
}

function DantePanel() {
  return (
    <g>
      <rect {...box(172, 55, 525, 220)} rx={rs(6)} className="d3-rear-frame" />
      <text x={rx(232)} y={ry(81)} className="d3-rear-label">PRIMARY</text>
      <text x={rx(340)} y={ry(81)} className="d3-rear-label">SECONDARY</text>
      <path d={`M${rx(232)} ${ry(62)}V${ry(55)}M${rx(340)} ${ry(62)}V${ry(55)}`} className="d3-rear-line" />
      <EtherCon x={rx(230)} y={ry(155)} />
      <EtherCon x={rx(340)} y={ry(155)} />
      <DanteMark x={rx(402)} y={ry(95)} size={rs(26)} />
      <text x={rx(438)} y={ry(148)} className="d3-rear-label" style={{ fontSize: rs(8) }}>PRIMARY</text>
      <text x={rx(482)} y={ry(148)} className="d3-rear-label" style={{ fontSize: rs(8) }}>SECONDARY</text>
      {[428, 468].map((x) => (
        <g key={x}>
          <path d={`M${rx(x + 10)} ${ry(152)}H${rx(x + 25)}V${ry(160)}`} className="d3-rear-line" />
          <text x={rx(x + 2)} y={ry(171)} className="d3-rear-label" style={{ fontSize: rs(7.5) }}>LINK/</text>
          <text x={rx(x + 2)} y={ry(182)} className="d3-rear-label" style={{ fontSize: rs(7.5) }}>ACT</text>
          <text x={rx(x + 21)} y={ry(182)} className="d3-rear-label" style={{ fontSize: rs(7.5) }}>1G</text>
        </g>
      ))}
      {/* PRIMARY linked at 1 Gbps, SECONDARY unused (TODO(verify): no Dante network in the panel yet) */}
      <Led id="PRIMARY-LINK" x={rx(428)} y={ry(193)} r={rs(4.5)} color="green" on />
      <Led id="PRIMARY-1G" x={rx(448)} y={ry(193)} r={rs(4.5)} color="orange" on />
      <Led id="SECONDARY-LINK" x={rx(468)} y={ry(193)} r={rs(4.5)} color="green" on={false} />
      <Led id="SECONDARY-1G" x={rx(488)} y={ry(193)} r={rs(4.5)} color="orange" on={false} />
    </g>
  )
}

/** NETWORK port (RJ45) for the control computer, with the network icon above it. */
function NetworkPort() {
  return (
    <g>
      <rect {...box(528, 55, 610, 220)} rx={rs(6)} className="d3-rear-frame" />
      <g className="d3-rear-fill">
        <rect {...box(564, 60, 576, 66)} />
        <rect {...box(548, 72, 560, 78)} />
        <rect {...box(580, 72, 592, 78)} />
      </g>
      <path d={`M${rx(570)} ${ry(66)}V${ry(70)}M${rx(554)} ${ry(72)}V${ry(70)}H${rx(586)}V${ry(72)}`} className="d3-rear-line" />
      <rect {...box(536, 140, 604, 202)} rx={rs(3)} className="d3-rj45-body" />
      <path d={`M${rx(545)} ${ry(150)}H${rx(595)}V${ry(186)}H${rx(580)}V${ry(192)}H${rx(560)}V${ry(186)}H${rx(545)}Z`} className="d3-rj45-hole" />
    </g>
  )
}

function AcInlet({ cx, name }: { cx: number; name: string }) {
  return (
    <g>
      <text x={rx(cx)} y={ry(614)} className="d3-rear-label" style={{ fontSize: rs(17) }}>{name}</text>
      <path
        d={`M${rx(cx - 70)} ${ry(628)}H${rx(cx + 70)}Q${rx(cx + 100)} ${ry(632)} ${rx(cx + 100)} ${ry(668)}Q${rx(cx + 100)} ${ry(704)} ${rx(cx + 70)} ${ry(708)}H${rx(cx - 70)}Q${rx(cx - 100)} ${ry(704)} ${rx(cx - 100)} ${ry(668)}Q${rx(cx - 100)} ${ry(632)} ${rx(cx - 70)} ${ry(628)}Z`}
        className="rio-ac-flange"
      />
      <Screw x={rx(cx - 83)} y={ry(668)} r={rs(9)} />
      <Screw x={rx(cx + 83)} y={ry(668)} r={rs(9)} />
      <rect {...box(cx - 58, 622, cx + 58, 714)} rx={rs(8)} className="rio-ac-body" />
      <path d={`M${rx(cx - 46)} ${ry(632)}H${rx(cx + 46)}V${ry(682)}L${rx(cx + 30)} ${ry(702)}H${rx(cx - 30)}L${rx(cx - 46)} ${ry(682)}Z`} className="rio-ac-socket" />
      {[[cx - 26, 652, 670], [cx + 26, 652, 670], [cx, 668, 686]].map(([x, y1, y2]) => (
        <rect key={x} {...box(x - 3.5, y1, x + 3.5, y2)} className="rio-ac-pin" />
      ))}
    </g>
  )
}

/** Rating and regulatory labels as printed (rear photo). TODO(verify): the smallest print. */
function Labels() {
  const lines = (x: number, y: number, ls: string[], size = 9, gap = 1.3) =>
    ls.map((t, k) => (
      <text key={k} x={rx(x)} y={ry(y + k * size * 1.25 * gap)} className="d3-rear-text" style={{ fontSize: rs(size * 1.25) }}>
        {t}
      </text>
    ))
  return (
    <g>
      {lines(688, 128, ['100-240V ∼ 50/60Hz  100W', 'YAMAHA CORPORATION', 'MADE IN CHINA'], 10.5)}

      <rect {...box(686, 172, 856, 332)} className="d3-label-box" />
      {lines(692, 186, ['USA AND CANADA', '100-240V ∼ 50/60Hz', '100W'], 8.5)}
      <circle cx={rx(735)} cy={ry(262)} r={rs(18)} className="d3-label-line" />
      <text x={rx(735)} y={ry(267)} className="d3-rear-label" style={{ fontSize: rs(11) }}>ETL</text>
      {lines(708, 280, ['C'], 7)}
      {lines(754, 280, ['US'], 7)}
      {lines(768, 262, ['A/V ICTE'], 8)}
      {lines(692, 300, ['Intertek', '5027871'], 9)}
      <rect {...box(686, 342, 856, 378)} className="d3-label-box" />
      {lines(694, 365, ['CAN ICES-3(B)/NMB-3(B)'], 9)}

      <rect {...box(868, 172, 1162, 378)} className="d3-label-box" />
      {lines(874, 186, ['CHINA', '制造商　：雅马哈株式会社', '产品名称：音频接口', '型号　　：Rio3224-D3', '电源　　：100-240V ∼ 50/60Hz', '功率　　：100W', '原产地　：中国制造', '厂名　　：雅马哈电子（苏州）有限公司'], 8.5, 1.45)}
      {[935, 1000, 1065].map((x) => (
        <circle key={x} cx={rx(x)} cy={ry(352)} r={rs(13)} className="d3-label-line" />
      ))}

      <rect {...box(1162, 172, 1436, 245)} className="d3-label-box" />
      {lines(1168, 186, ['JAPAN'], 8.5)}
      <rect {...box(1170, 196, 1200, 230)} rx={rs(4)} className="d3-label-line" />
      <text x={rx(1185)} y={ry(218)} className="d3-rear-label" style={{ fontSize: rs(10) }}>PS</text>
      {lines(1208, 208, ['YAMAHA CORPORATION', '100-240V ∼ 50/60Hz  100W'], 9)}
      <rect {...box(1162, 245, 1436, 330)} className="d3-label-box" />
      {lines(1168, 259, ['RUSSIA', 'АУДИОИНТЕРФЕЙС', '100-240V ∼ 50/60Hz  100W', 'СДЕЛАНО В КИТАЕ'], 8.5, 1.45)}

      {/* conformity marks: WEEE, CE over UKCA, a triangle mark, Intertek S */}
      <g className="d3-rear-marks">
        <path d={`M${rx(1197)} ${ry(80)}H${rx(1223)}L${rx(1219)} ${ry(112)}H${rx(1201)}Z M${rx(1193)} ${ry(78)}L${rx(1227)} ${ry(114)}M${rx(1227)} ${ry(78)}L${rx(1193)} ${ry(114)}`} className="d3-label-line" />
        <rect {...box(1196, 120, 1224, 125)} className="d3-rear-fill" />
        <text x={rx(1262)} y={ry(100)} className="d3-rear-label" style={{ fontSize: rs(20) }}>CE</text>
        <text x={rx(1262)} y={ry(118)} className="d3-rear-label" style={{ fontSize: rs(9.5) }}>UK</text>
        <text x={rx(1262)} y={ry(129)} className="d3-rear-label" style={{ fontSize: rs(9.5) }}>CA</text>
        <path d={`M${rx(1322)} ${ry(80)}L${rx(1340)} ${ry(106)}H${rx(1304)}Z`} className="d3-label-line" />
        <circle cx={rx(1410)} cy={ry(92)} r={rs(18)} className="d3-label-line" />
        <text x={rx(1410)} y={ry(99)} className="d3-rear-label" style={{ fontSize: rs(20) }}>S</text>
        <path d={`M${rx(1390)} ${ry(116)}H${rx(1430)}`} className="d3-label-line" />
        <text x={rx(1410)} y={ry(128)} className="d3-rear-label" style={{ fontSize: rs(9)}}>Intertek</text>
      </g>

      {/* warning marks and the input rating above the AC inlets */}
      <path d={`M${rx(414)} ${ry(512)}L${rx(426)} ${ry(536)}H${rx(402)}Z`} className="d3-label-line" />
      <text x={rx(414)} y={ry(533)} className="d3-rear-label" style={{ fontSize: rs(14) }}>!</text>
      <rect {...box(434, 512, 456, 536)} rx={rs(2)} className="d3-label-line" />
      <path d={`M${rx(400)} ${ry(542)}H${rx(456)}`} className="d3-rear-line" />
      {lines(404, 554, ['INPUT: 100W'], 8)}

      {lines(688, 554, [
        'THIS DEVICE COMPLIES WITH PART 15 OF THE FCC RULES.',
        'OPERATION IS SUBJECT TO THE FOLLOWING TWO CONDITIONS:',
        '(1) THIS DEVICE MAY NOT CAUSE HARMFUL INTERFERENCE, AND',
        '(2) THIS DEVICE MUST ACCEPT ANY INTERFERENCE RECEIVED,',
        'INCLUDING INTERFERENCE THAT MAY CAUSE UNDESIRED OPERATION.',
      ], 8.5)}
      {lines(688, 640, [
        '“Laite on liitettävä suojamaadoituskoskettimilla varustettuun pistorasiaan”',
        '“Apparatet må tilkoples jordet stikkontakt”',
        '“Apparaten skall anslutas till jordat uttag”',
        '“Apparatets stikprop skal tilsluttes en stikkontakt med jord,',
        '  som giver forbindelse til stikproppens jord.”',
      ], 8.5)}
      {lines(688, 742, ['MANUFACTURER : YAMAHA CORPORATION', '10-1 NAKAZAWA-CHO, CHUO-KU HAMAMATSU, 430-8650, JAPAN'], 8)}
      {lines(688, 790, ['[FOR EUROPEAN COUNTRIES]', 'IMPORTER : YAMAHA MUSIC EUROPE GmbH', 'SIEMENSSTRASSE 22-34, 25462 RELLINGEN, GERMANY'], 8)}
      {lines(1045, 790, ['[FOR UNITED KINGDOM]', 'IMPORTER : YAMAHA MUSIC EUROPE GmbH (UK)', 'SHERBOURNE DRIVE, TILBROOK, MILTON KEYNES, MK7 8BL, UNITED KINGDOM'], 8)}
    </g>
  )
}

/** etherCON (RJ45 in an XLR-size shell) with its latch and two screws (RM p.11). */
function EtherCon({ x, y }: { x: number; y: number }) {
  const url = useUrl()
  const r = rs(50)
  return (
    <g className="rio-ethercon">
      <rect x={x - r * 0.36} y={y - r * 1.36} width={r * 0.72} height={r * 0.36} rx={r * 0.18} fill={url('latch')} stroke="#5d5e62" />
      <circle cx={x} cy={y} r={r} fill={url('ring')} />
      <circle cx={x} cy={y} r={r * 0.84} fill="#111113" />
      <rect x={x - r * 0.48} y={y - r * 0.42} width={r * 0.96} height={r * 0.72} rx={3} fill="#060607" />
      <rect x={x - r * 0.36} y={y - r * 0.3} width={r * 0.72} height={r * 0.12} fill="#1c1c1f" />
      <rect x={x - r * 0.16} y={y + r * 0.3} width={r * 0.32} height={r * 0.16} fill="#060607" />
      <Screw x={x - r * 0.88} y={y - r * 0.66} r={rs(8)} />
      <Screw x={x + r * 0.88} y={y + r * 0.66} r={rs(8)} />
    </g>
  )
}

/** Cooling fan behind a wire guard, four screws on the corners. */
function Fan({ cx, cy }: { cx: number; cy: number }) {
  const url = useUrl()
  const x = rx(cx), y = ry(cy), R = rs(162)
  const blades = Array.from({ length: 7 }, (_, k) => {
    const a = (k / 7) * 2 * Math.PI
    const r1 = R * 0.3
    const p = (r: number, t: number) => `${x + Math.cos(t) * r} ${y + Math.sin(t) * r}`
    return `M${p(r1, a)}Q${p(R * 0.75, a + 0.2)} ${p(R, a + 0.55)}L${p(R, a + 0.95)}Q${p(R * 0.6, a + 0.7)} ${p(r1, a + 0.6)}Z`
  })
  const c = rs(143)
  return (
    <g className="rio-fan">
      <circle cx={x} cy={y} r={R * 1.03} fill="#0d0d0e" />
      <circle cx={x} cy={y} r={R} fill={url('fan')} />
      {blades.map((d, k) => (
        <path key={k} d={d} className="rio-fan-blade" />
      ))}
      <circle cx={x} cy={y} r={R * 0.25} className="rio-fan-hub" />
      <g className="rio-fan-guard">
        {[1, 0.84, 0.68, 0.52, 0.36, 0.22].map((k) => (
          <circle key={k} cx={x} cy={y} r={R * k} />
        ))}
        <path d={`M${x - c} ${y - c}L${x + c} ${y + c}M${x + c} ${y - c}L${x - c} ${y + c}`} />
      </g>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, sy]) => (
        <Screw key={`${sx}${sy}`} x={x + sx * c} y={y + sy * c} r={rs(13)} />
      ))}
    </g>
  )
}
