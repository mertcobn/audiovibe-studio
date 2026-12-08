// Input and output meters of a rack (RM p127, p139: "the level of the signals before and after the
// effect"). They read the rack ports the mixer measures (engine.ts rioMeters.ports, rackPath.ts).

import { useStore as useZustand } from 'zustand'
import { rioMeters } from '../../audio/engine'
import { barMeterPos } from '../../model/meter'

/** One meter column: the highest level of its rack ports (L and R of a stereo rack), filled from the bottom. */
function Column({ ports }: { ports: string[] }) {
  // Quantized to 1 dB so a column redraws only when it moves visibly
  const db = useZustand(rioMeters, (m) => Math.round(Math.max(...ports.map((p) => m.ports[p] ?? -Infinity))))
  return (
    <span className="vr-col" data-port={ports.join(' ')}>
      <i style={{ height: `${barMeterPos(db) * 100}%` }} />
    </span>
  )
}

/**
 * IN and OUT meter columns of a rack; each column shows the ports listed for it. `foot` labels the
 * columns under each group (A B, L R).
 */
export function RackMeters(props: { ins: string[][]; outs: string[][]; foot?: string; red?: boolean; className?: string }) {
  return (
    <div className={`vr-meters ${props.red ? 'vr-red' : ''} ${props.className ?? ''}`}>
      <div className="vr-meter-head">
        <span>IN</span>
        <span>OUT</span>
      </div>
      <div className="vr-meter-dots">
        {[...props.ins, ...props.outs].map((ports) => (
          <Column key={ports.join()} ports={ports} />
        ))}
      </div>
      {props.foot && (
        <div className="vr-meter-foot">
          <span>{props.foot}</span>
          <span>{props.foot}</span>
        </div>
      )}
    </div>
  )
}
