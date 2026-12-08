// Rio3224-D2 rear panel. Measured on the rear panel drawing of the Owner's Manual (p.11, shown
// 1740 px wide: brackets x 18…1722, chassis y 25…805) and Yamaha's rear photo, mapped onto the canvas.

import { useId } from 'react'
import { CANVAS } from '../layout'
import { DanteMark } from './FrontPanel'
import { Defs, Ids, Led, Screw, useUrl } from './parts'

const SX = CANVAS.width / 1704
const SY = CANVAS.height / 780
const rx = (x: number) => (x - 18) * SX
const ry = (y: number) => (y - 25) * SY
const rs = (l: number) => (l * (SX + SY)) / 2
const box = (x1: number, y1: number, x2: number, y2: number) => ({ x: rx(x1), y: ry(y1), width: rx(x2) - rx(x1), height: ry(y2) - ry(y1) })

export function RearPanel({ label }: { label: string }) {
  const prefix = 'riod2r' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg
        className="rio-root riod2-root riod2-rear"
        width={CANVAS.width}
        height={CANVAS.height}
        viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`}
        role="img"
        aria-label={`${label} · Rio3224-D2 rear`}
      >
        <Defs prefix={prefix} />
        {/* rear rack brackets */}
        {(['l', 'r'] as const).map((s) => (
          <g key={s}>
            <rect {...(s === 'l' ? box(18, 25, 108, 805) : box(1632, 25, 1722, 805))} rx={rs(4)} className="d2-ear-plate" />
            {[156, 200, 415, 630, 675].map((y) => (
              <rect key={y} x={rx(s === 'l' ? 47 : 1693) - rs(17)} y={ry(y) - rs(11)} width={rs(34)} height={rs(22)} rx={rs(11)} className="rio-ear-hole" />
            ))}
          </g>
        ))}
        {/* chassis with its bevelled frame */}
        <rect {...box(108, 25, 1632, 805)} className="d2-rear-face" />
        <path
          d={`M${rx(108)} ${ry(25)}L${rx(145)} ${ry(62)}H${rx(1597)}L${rx(1632)} ${ry(25)}M${rx(145)} ${ry(62)}V${ry(768)}L${rx(108)} ${ry(805)}M${rx(145)} ${ry(768)}H${rx(1597)}L${rx(1632)} ${ry(805)}M${rx(1597)} ${ry(768)}V${ry(62)}`}
          className="rio-bevel"
        />
        {[
          [188, 48], [643, 48], [1097, 48], [1552, 48], [188, 780], [643, 780], [1097, 780], [1552, 780],
          [129, 108], [129, 420], [129, 735], [1611, 108], [1611, 420], [1611, 735],
          [211, 243], [408, 243], [605, 243], [643, 482], [1097, 482], [505, 182],
        ].map(([x, y]) => (
          <Screw key={`${x}-${y}`} x={rx(x)} y={ry(y)} r={rs(9)} />
        ))}

        <DantePanel />
        <Dip />

        <g className="rio-yamaha">
          <text x={rx(625)} y={ry(110)} className="d2-yamaha" style={{ fontSize: rs(24) }}>YAMAHA</text>
        </g>
        <text x={rx(760)} y={ry(104)} className="d2-rear-text" style={{ fontSize: rs(9) }}>AUDIO INTERFACE</text>
        <text x={rx(760)} y={ry(116)} className="d2-rear-text" style={{ fontSize: rs(9) }}>MODEL Rio3224-D2</text>

        <Labels />

        {/* functional ground screw */}
        <circle cx={rx(188)} cy={ry(611)} r={rs(18)} className="rio-gnd-ring" />
        <Screw x={rx(188)} y={ry(611)} r={rs(12)} />

        {/* two AC inlets: the internal power supplies A and B (OM p.11) */}
        <AcInlet x1={228} x2={403} name="AC IN A" />
        <AcInlet x1={413} x2={588} name="AC IN B" />

        <Fan cx={1441} cy={275} />
        <Fan cx={1441} cy={590} />
      </svg>
    </Ids.Provider>
  )
}

function DantePanel() {
  return (
    <g>
      <rect {...box(160, 70, 485, 213)} rx={rs(5)} className="rio-frame" />
      <text x={rx(214)} y={ry(96)} className="d2-rear-label">PRIMARY</text>
      <text x={rx(310)} y={ry(96)} className="d2-rear-label">SECONDARY</text>
      <EtherCon x={rx(214)} y={ry(155)} />
      <EtherCon x={rx(310)} y={ry(155)} />
      <DanteMark x={rx(372)} y={ry(108)} size={rs(18)} />
      <text x={rx(397)} y={ry(170)} className="d2-rear-label" style={{ fontSize: rs(5.5) }}>PRIMARY</text>
      <text x={rx(433)} y={ry(170)} className="d2-rear-label" style={{ fontSize: rs(5.5) }}>SECONDARY</text>
      {[388, 406, 424, 442].map((x, k) => (
        <text key={x} x={rx(x)} y={ry(181)} className="d2-rear-label" style={{ fontSize: rs(4) }}>
          {k % 2 === 0 ? 'LINK/ACT' : '1G'}
        </text>
      ))}
      {/* PRIMARY linked at 1 Gbps, SECONDARY unused (TODO(verify): no Dante model in the panel yet) */}
      <Led id="PRIMARY-LINK" x={rx(388)} y={ry(192)} r={rs(4)} color="green" on />
      <Led id="PRIMARY-1G" x={rx(406)} y={ry(192)} r={rs(4)} color="orange" on />
      <Led id="SECONDARY-LINK" x={rx(424)} y={ry(192)} r={rs(4)} color="green" on={false} />
      <Led id="SECONDARY-1G" x={rx(442)} y={ry(192)} r={rs(4)} color="orange" on={false} />
    </g>
  )
}

/** Four-way DIP switch (OM p.11: for future use / service; all drawn OFF, TODO(verify)). */
function Dip() {
  return (
    <g>
      <rect {...box(547, 168, 593, 196)} rx={2} className="d2-dip-body" />
      {[0, 1, 2, 3].map((k) => (
        <rect key={k} {...box(551 + k * 10.5, 180, 558 + k * 10.5, 192)} className="d2-dip-lever" />
      ))}
      <text x={rx(570)} y={ry(163)} className="d2-rear-label" style={{ fontSize: rs(7) }}>1 2 3 4</text>
    </g>
  )
}

function AcInlet({ x1, x2, name }: { x1: number; x2: number; name: string }) {
  const cx = (x1 + x2) / 2
  return (
    <g>
      <text x={rx(cx)} y={ry(558)} className="d2-rear-label">{name}</text>
      <path
        d={`M${rx(x1 + 30)} ${ry(572)}H${rx(x2 - 30)}L${rx(x2)} ${ry(600)}V${ry(622)}L${rx(x2 - 30)} ${ry(650)}H${rx(x1 + 30)}L${rx(x1)} ${ry(622)}V${ry(600)}Z`}
        className="rio-ac-flange"
      />
      <Screw x={rx(x1 + 14)} y={ry(611)} r={rs(7)} />
      <Screw x={rx(x2 - 14)} y={ry(611)} r={rs(7)} />
      <rect {...box(cx - 48, 578, cx + 48, 644)} rx={rs(6)} className="rio-ac-body" />
      <path d={`M${rx(cx - 38)} ${ry(585)}H${rx(cx + 38)}V${ry(624)}L${rx(cx + 27)} ${ry(637)}H${rx(cx - 27)}L${rx(cx - 38)} ${ry(624)}Z`} className="rio-ac-socket" />
      {[[cx - 18, 592, 604], [cx + 18, 592, 604], [cx, 612, 626]].map(([x, y1, y2]) => (
        <rect key={x} {...box(x - 2.5, y1, x + 2.5, y2)} className="rio-ac-pin" />
      ))}
    </g>
  )
}

/** Regulatory and rating text blocks, shortened to what can be read at this size. */
function Labels() {
  const lines = (x: number, y: number, ls: string[], size = 7.5) =>
    ls.map((t, k) => (
      <text key={k} x={rx(x)} y={ry(y + k * size * 1.35)} className="d2-rear-text" style={{ fontSize: rs(size) }}>
        {t}
      </text>
    ))
  return (
    <g>
      {lines(640, 160, ['CAUTION', 'RISK OF ELECTRIC SHOCK', 'DO NOT OPEN'], 8)}
      {lines(760, 160, ['ATTENTION', "RISQUE DE CHOC ÉLECTRIQUE", 'NE PAS OUVRIR'], 8)}
      {lines(640, 230, ['This device complies with part 15 of the FCC Rules.', 'CAN ICES-3(B)/NMB-3(B)'], 7)}
      {lines(640, 290, ['INPUT: 120W'], 9)}
    </g>
  )
}

/** etherCON (RJ45 in an XLR-size shell) with its PUSH latch. */
function EtherCon({ x, y }: { x: number; y: number }) {
  const url = useUrl()
  const r = rs(38)
  return (
    <g className="rio-ethercon">
      <path
        d={`M${x - r * 0.42} ${y - r * 0.9}V${y - r * 1.22}Q${x - r * 0.42} ${y - r * 1.4} ${x - r * 0.24} ${y - r * 1.4}H${x + r * 0.24}Q${x + r * 0.42} ${y - r * 1.4} ${x + r * 0.42} ${y - r * 1.22}V${y - r * 0.9}Z`}
        fill={url('latch')}
        stroke="#5d5e62"
      />
      <text x={x} y={y - r * 1.02} className="rio-push">PUSH</text>
      <circle cx={x} cy={y} r={r} fill={url('ring')} />
      <circle cx={x} cy={y} r={r * 0.86} fill="#111113" />
      <rect x={x - r * 0.5} y={y - r * 0.42} width={r} height={r * 0.72} rx={3} fill="#060607" />
      <rect x={x - r * 0.38} y={y - r * 0.3} width={r * 0.76} height={r * 0.12} fill="#1c1c1f" />
      <rect x={x - r * 0.16} y={y + r * 0.3} width={r * 0.32} height={r * 0.16} fill="#060607" />
    </g>
  )
}

/** Cooling fan behind a wire guard. */
function Fan({ cx, cy }: { cx: number; cy: number }) {
  const url = useUrl()
  const x = rx(cx), y = ry(cy), R = rs(148)
  const blades = Array.from({ length: 7 }, (_, k) => {
    const a = (k / 7) * 2 * Math.PI
    const r1 = R * 0.3
    const p = (r: number, t: number) => `${x + Math.cos(t) * r} ${y + Math.sin(t) * r}`
    return `M${p(r1, a)}Q${p(R * 0.75, a + 0.2)} ${p(R, a + 0.55)}L${p(R, a + 0.95)}Q${p(R * 0.6, a + 0.7)} ${p(r1, a + 0.6)}Z`
  })
  return (
    <g className="rio-fan">
      <rect x={x - R * 1.04} y={y - R * 1.04} width={R * 2.08} height={R * 2.08} rx={rs(12)} fill="#0d0d0e" />
      <circle cx={x} cy={y} r={R} fill={url('fan')} />
      {blades.map((d, k) => (
        <path key={k} d={d} className="rio-fan-blade" />
      ))}
      <circle cx={x} cy={y} r={R * 0.3} className="rio-fan-hub" />
      <g className="rio-fan-guard">
        {[1, 0.82, 0.64, 0.46, 0.3].map((k) => (
          <circle key={k} cx={x} cy={y} r={R * k} />
        ))}
        <path d={`M${x - R * 0.95} ${y - R * 0.95}L${x + R * 0.95} ${y + R * 0.95}M${x + R * 0.95} ${y - R * 0.95}L${x - R * 0.95} ${y + R * 0.95}`} />
      </g>
    </g>
  )
}
