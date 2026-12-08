// Rio3224-D rear panel. Measured on the rear reference photo (2000 px wide: chassis x 150…1838,
// y 100…935) and mapped onto the same canvas as the front: the chassis height is the panel height,
// its width follows the photo's ratio (TODO(verify) the chassis width; the photo gives ≈ 445 mm).

import { useId } from 'react'
import { CANVAS } from '../layout'
import { DanteMark } from './FrontPanel'
import { Defs, Ids, Led, Screw, useUrl } from './parts'

const K = CANVAS.panelHeight / 835
const X0 = (CANVAS.width - (1838 - 150) * K) / 2
const rx = (ix: number) => X0 + (ix - 150) * K
const ry = (iy: number) => (iy - 100) * K
const rs = (l: number) => l * K
const box = (x1: number, y1: number, x2: number, y2: number) => ({ x: rx(x1), y: ry(y1), width: rs(x2 - x1), height: rs(y2 - y1) })

export function RearPanel({ label }: { label: string }) {
  const prefix = 'rio' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <Ids.Provider value={prefix}>
      <svg className="rio-root rio-rear" width={CANVAS.width} height={CANVAS.height} viewBox={`0 0 ${CANVAS.width} ${CANVAS.height}`} role="img" aria-label={`${label} · Rio3224-D rear`}>
        <Defs prefix={prefix} />
        {/* feet */}
        {[262, 1622].map((x) => (
          <path key={x} d={`M${rx(x)} ${CANVAS.panelHeight - 6}h${rs(106)}v${CANVAS.height - CANVAS.panelHeight - 4}q0 10 -14 10h${-rs(106) + 28}q-14 0 -14 -10z`} className="rio-foot" />
        ))}
        {/* rear rack brackets seen edge-on at the sides */}
        {(['l', 'r'] as const).map((s) => (
          <g key={s} className="rio-ear">
            <rect {...(s === 'l' ? box(124, 116, 150, 922) : box(1838, 116, 1864, 922))} className="rio-ear-plate" />
            {[255, 298, 520, 745, 790].map((y) => (
              <rect key={y} {...(s === 'l' ? box(124, y - 12, 140, y + 12) : box(1848, y - 12, 1864, y + 12))} rx={rs(8)} className="rio-ear-hole" />
            ))}
          </g>
        ))}
        {/* chassis with its bevelled frame */}
        <rect {...box(150, 100, 1838, 935)} className="rio-face" />
        <path
          d={`M${rx(150)} ${ry(100)}L${rx(185)} ${ry(135)}H${rx(1803)}L${rx(1838)} ${ry(100)}M${rx(185)} ${ry(135)}V${ry(900)}L${rx(150)} ${ry(935)}M${rx(185)} ${ry(900)}H${rx(1803)}L${rx(1838)} ${ry(935)}M${rx(1803)} ${ry(900)}V${ry(135)}`}
          className="rio-bevel"
        />
        {[
          [240, 120], [990, 120], [1740, 120], [240, 912], [990, 912], [1740, 912],
          [172, 255], [172, 570], [172, 812], [1817, 255], [1817, 570], [1817, 812],
          [1413, 203], [365, 713], [503, 713],
        ].map(([x, y]) => (
          <Screw key={`${x}-${y}`} x={rx(x)} y={ry(y)} r={rs(10)} />
        ))}

        <DantePanel />
        <FanSwitch />
        <Fan cx={643} cy={516} />
        <Fan cx={1442} cy={516} />

        {/* functional ground screw */}
        <circle cx={rx(248)} cy={ry(826)} r={rs(22)} className="rio-gnd-ring" />
        <Screw x={rx(248)} y={ry(826)} r={rs(15)} />

        {/* AC IN (IEC C14 inlet) */}
        <path
          d={`M${rx(390)} ${ry(785)}H${rx(500)}L${rx(538)} ${ry(812)}Q${rx(548)} ${ry(826)} ${rx(538)} ${ry(840)}L${rx(500)} ${ry(868)}H${rx(390)}L${rx(352)} ${ry(840)}Q${rx(342)} ${ry(826)} ${rx(352)} ${ry(812)}Z`}
          className="rio-ac-flange"
        />
        <Screw x={rx(366)} y={ry(826)} r={rs(10)} />
        <Screw x={rx(524)} y={ry(826)} r={rs(10)} />
        <rect {...box(386, 788, 504, 866)} rx={rs(8)} className="rio-ac-body" />
        <path d={`M${rx(397)} ${ry(796)}H${rx(492)}V${ry(843)}L${rx(478)} ${ry(858)}H${rx(411)}L${rx(397)} ${ry(843)}Z`} className="rio-ac-socket" />
        {[[418, 805, 818], [472, 805, 818], [445, 828, 845]].map(([x, y1, y2]) => (
          <rect key={x} {...box(x - 3, y1, x + 3, y2)} className="rio-ac-pin" />
        ))}
      </svg>
    </Ids.Provider>
  )
}

function DantePanel() {
  return (
    <g className="rio-dante-panel">
      <rect {...box(212, 157, 589, 335)} rx={rs(6)} className="rio-frame" />
      <text x={rx(279)} y={ry(188)} className="rio-label rio-rear-md">PRIMARY</text>
      <text x={rx(385)} y={ry(188)} className="rio-label rio-rear-md">SECONDARY</text>
      {[279, 384].map((x) => (
        <EtherCon key={x} x={rx(x)} y={ry(258)} />
      ))}
      <Screw x={rx(242)} y={ry(211)} r={rs(10)} />
      <Screw x={rx(317)} y={ry(308)} r={rs(10)} />
      <Screw x={rx(348)} y={ry(211)} r={rs(10)} />
      <Screw x={rx(422)} y={ry(308)} r={rs(10)} />
      <Screw x={rx(572)} y={ry(290)} r={rs(10)} />
      <DanteMark x={rx(450)} y={ry(203)} size={rs(28)} />
      <text x={rx(476)} y={ry(255)} className="rio-label rio-rear-sm">PRIMARY</text>
      <text x={rx(538)} y={ry(255)} className="rio-label rio-rear-sm">SECONDARY</text>
      <path d={`M${rx(472)} ${ry(270)}V${ry(260)}H${rx(492)}V${ry(282)}M${rx(512)} ${ry(270)}V${ry(260)}H${rx(532)}V${ry(282)}`} className="rio-line" />
      <text x={rx(472)} y={ry(279)} className="rio-label rio-rear-sm">LINK/</text>
      <text x={rx(472)} y={ry(291)} className="rio-label rio-rear-sm">ACT</text>
      <text x={rx(492)} y={ry(291)} className="rio-label rio-rear-sm">1G</text>
      <text x={rx(512)} y={ry(279)} className="rio-label rio-rear-sm">LINK/</text>
      <text x={rx(512)} y={ry(291)} className="rio-label rio-rear-sm">ACT</text>
      <text x={rx(532)} y={ry(291)} className="rio-label rio-rear-sm">1G</text>
      {/* PRIMARY linked at 1 Gbps, SECONDARY unused (TODO(verify): no Dante model in the panel yet) */}
      <Led id="PRIMARY-LINK" x={rx(472)} y={ry(301)} r={rs(5)} color="green" on />
      <Led id="PRIMARY-1G" x={rx(492)} y={ry(301)} r={rs(5)} color="orange" on />
      <Led id="SECONDARY-LINK" x={rx(512)} y={ry(301)} r={rs(5)} color="green" on={false} />
      <Led id="SECONDARY-1G" x={rx(532)} y={ry(301)} r={rs(5)} color="orange" on={false} />
    </g>
  )
}

/** etherCON (RJ45 in an XLR-size shell) with its PUSH latch. */
function EtherCon({ x, y }: { x: number; y: number }) {
  const url = useUrl()
  const r = rs(46)
  return (
    <g className="rio-ethercon">
      <path
        d={`M${x - r * 0.42} ${y - r * 0.9}V${y - r * 1.22}Q${x - r * 0.42} ${y - r * 1.4} ${x - r * 0.24} ${y - r * 1.4}H${x + r * 0.24}Q${x + r * 0.42} ${y - r * 1.4} ${x + r * 0.42} ${y - r * 1.22}V${y - r * 0.9}Z`}
        fill={url('latch')}
        stroke="#5d5e62"
      />
      <text x={x} y={y - r * 1.02} className="rio-push">PUSH</text>
      <circle cx={x} cy={y - r * 1.27} r={r * 0.06} fill="none" stroke="#333" />
      <circle cx={x} cy={y} r={r} fill={url('ring')} />
      <circle cx={x} cy={y} r={r * 0.86} fill="#111113" />
      <circle cx={x} cy={y} r={r * 0.78} fill="none" stroke="#2c2c2f" strokeWidth={2} />
      <rect x={x - r * 0.5} y={y - r * 0.42} width={r} height={r * 0.72} rx={3} fill="#060607" />
      <rect x={x - r * 0.38} y={y - r * 0.3} width={r * 0.76} height={r * 0.12} fill="#1c1c1f" />
      <rect x={x - r * 0.16} y={y + r * 0.3} width={r * 0.32} height={r * 0.16} fill="#060607" />
      <path d={`M${x - r * 0.56} ${y - r * 0.12}v${r * 0.22}M${x + r * 0.56} ${y - r * 0.12}v${r * 0.22}`} stroke="#bbb" strokeWidth={2} />
    </g>
  )
}

function FanSwitch() {
  return (
    <g className="rio-fan-switch">
      <rect {...box(1480, 158, 1587, 247)} rx={rs(5)} className="rio-frame" />
      <text x={rx(1533)} y={ry(190)} className="rio-label rio-rear-sm">FAN</text>
      {/* TODO(verify) switch position: drawn at HIGH as in the photo */}
      <rect {...box(1519, 195, 1547, 207)} rx={2} className="rio-slide" />
      <rect {...box(1521, 197, 1532, 205)} rx={1} className="rio-slide-knob" />
      <text x={rx(1514)} y={ry(225)} className="rio-label rio-rear-sm">HIGH</text>
      <text x={rx(1553)} y={ry(225)} className="rio-label rio-rear-sm">LOW</text>
    </g>
  )
}

/** Cooling fan behind a chrome wire guard. */
function Fan({ cx, cy }: { cx: number; cy: number }) {
  const url = useUrl()
  const x = rx(cx), y = ry(cy)
  const blades = Array.from({ length: 7 }, (_, k) => {
    const a = (k / 7) * 2 * Math.PI
    const r1 = rs(45), r2 = rs(150)
    const p = (r: number, t: number) => `${x + Math.cos(t) * r} ${y + Math.sin(t) * r}`
    return `M${p(r1, a)}Q${p(r2 * 0.75, a + 0.2)} ${p(r2, a + 0.55)}L${p(r2, a + 0.95)}Q${p(r2 * 0.6, a + 0.7)} ${p(r1, a + 0.6)}Z`
  })
  return (
    <g className="rio-fan">
      <rect {...box(cx - 155, cy - 155, cx + 157, cy + 154)} rx={rs(14)} fill="#0d0d0e" />
      <circle cx={x} cy={y} r={rs(152)} fill={url('fan')} />
      {blades.map((d, k) => (
        <path key={k} d={d} className="rio-fan-blade" />
      ))}
      <circle cx={x} cy={y} r={rs(45)} className="rio-fan-hub" />
      <path d={`M${x - rs(28)} ${y - rs(8)}h${rs(56)}M${x - rs(30)} ${y + rs(4)}h${rs(60)}M${x - rs(24)} ${y + rs(16)}h${rs(48)}`} className="rio-fan-print" />
      <g className="rio-fan-guard">
        {[150, 124, 98, 72, 46].map((r) => (
          <circle key={r} cx={x} cy={y} r={rs(r)} />
        ))}
        <path d={`M${rx(cx - 143)} ${ry(cy - 139)}L${rx(cx + 139)} ${ry(cy + 141)}M${rx(cx + 139)} ${ry(cy - 139)}L${rx(cx - 143)} ${ry(cy + 141)}`} />
      </g>
      {[[-143, -139], [139, -139], [-143, 141], [139, 141]].map(([dx, dy]) => (
        <g key={`${dx}${dy}`}>
          <circle cx={rx(cx + dx)} cy={ry(cy + dy)} r={rs(13)} fill={url('ring')} stroke="#6b6c70" />
          <path d={`M${rx(cx + dx) - rs(6)} ${ry(cy + dy)}h${rs(12)}M${rx(cx + dx)} ${ry(cy + dy) - rs(6)}v${rs(12)}`} stroke="#55565a" strokeWidth={2.5} />
        </g>
      ))}
    </g>
  )
}
