// Live meter of a DYNAMICS field (dynFieldMeter.ts). Only this small part re-renders, and only
// when the whole-dB level or gain reduction changes.
import { useChannelDb, useGrDb } from '../meters'
import { dynMeterBars, dynThresholdPos } from './dynFieldMeter'

export function DynMeter({ id, d, on, threshold, line, className }: { id: string; d: 0 | 1; on: boolean; threshold: number; line: boolean; className: string }) {
  const level = useChannelDb(id, 'POST EQ')
  const gr = useGrDb(id, d)
  const bars = dynMeterBars(level, gr, on)
  return (
    <div className={className}>
      <span className="dyn-lvl" style={{ width: `${bars.level * 100}%` }} />
      {bars.gr && <span className="dyn-gr" style={{ left: `${bars.gr[0] * 100}%`, width: `${(bars.gr[1] - bars.gr[0]) * 100}%` }} />}
      {line && <span className="dyn-thr-line" style={{ left: `${dynThresholdPos(threshold) * 100}%` }} />}
    </div>
  )
}
