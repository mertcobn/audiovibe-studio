// 4-band EQ knobs on SELECTED CHANNEL VIEW (RM p9).

import type { EqBand } from '../../model/console'
import { bandGainText, isPassFilter } from '../../model/eq'
import { formatFreq, knobAngle } from '../params'
import { ScreenKnob } from './widgets'

const EQ_BAND_NAMES = ['HIGH', 'HIGH MID', 'LOW MID', 'LOW']

const SHELF_LABEL: Partial<Record<EqBand['type'], string>> = { hshelf: 'H.SHELF', lshelf: 'L.SHELF', lpf: 'LPF', hpf: 'HPF' }

export function EqKnobs({ bands }: { bands: EqBand[] }) {
  const names = EQ_BAND_NAMES
  return (
    <div className="eq-knobs">
      {bands.map((b, i) => (
        <div key={i} className="eq-row">
          <div className="eq-row-name">—{names[i]}—</div>
          <div className="eq-row-knobs">
            {SHELF_LABEL[b.type] ? (
              // Shelving / LPF / HPF: the Q knob is replaced by the filter type name (RM p9)
              <div className="eq-type">
                <div className="gray-circle" style={{ width: 26, height: 26 }} />
                <span>{SHELF_LABEL[b.type]}</span>
              </div>
            ) : (
              <ScreenKnob color="green" angle={knobAngle(Math.log(b.q), Math.log(0.1), Math.log(10))} value={b.q.toFixed(2)} caption="Q" />
            )}
            <ScreenKnob color="green" angle={knobAngle(Math.log(b.freq), Math.log(20), Math.log(20000))} value={formatFreq(b.freq)} caption="FREQUENCY" />
            {/* an LPF/HPF band's GAIN knob is its on/off switch (RM p9 NOTE) */}
            <ScreenKnob color="green" angle={isPassFilter(b) ? (b.filterOff ? -135 : 135) : knobAngle(b.gain, -18, 18)} value={bandGainText(b)} caption="GAIN" />
          </div>
        </div>
      ))}
    </div>
  )
}
