// Centralogic faders and [ON] keys under GEQ EDIT FADER ASSIGN (RM p130-131): fader n controls
// band n of the group; an [ON] key lights while its band is not flat.

import { useStore } from '../store'
import { assignedBand, bandsOf, GEQ_FREQS, gainToStep, geqName, pressBandOn, setBand, stepToGain } from '../../model/geq'
import { Encoder, Fader, Key, StripMeter } from './controls'
import { pressMultifunction, turnMultifunction } from '../screen/multifunction'

const FADER_HEIGHT = 300

function GeqStrip({ i, width }: { i: number; width: number }) {
  const p = useStore((s) => s.surface.popup)
  const c = useStore((s) => s.console)
  if (p?.kind !== 'GEQ_EDIT' || p.assign === null) return null
  const { editConsole, editPopup } = useStore.getState()
  const band = assignedBand(p.assign, i)
  const g = bandsOf(c, p.ref)[band]
  const ref = p.ref
  return (
    <div className="strip" style={{ width }}>
      <div className="strip-num">{i + 1}</div>
      <div className="strip-knob">
        <Encoder size={32} onTurn={(d, fine) => turnMultifunction(i, d, fine)} onPress={() => pressMultifunction(i)} />
      </div>
      <Key label="SEL" led="sel" lit={false} onPress={() => {}} className="key-sel" />
      <Key label="CUE" led="cue" lit={false} onPress={() => {}} className="key-cue" />
      <StripMeter levelDb={-Infinity} />
      <Key
        label="ON"
        led="on"
        lit={g !== 0}
        onPress={() => {
          let mem = p.bandOn
          editConsole((x) => void (mem = pressBandOn(x, ref, band, p.bandOn)))
          editPopup((x) => x.kind === 'GEQ_EDIT' && void (x.bandOn = mem))
        }}
        className="key-on"
      />
      <div className="name-display">
        <div className="nd-label">{geqName(c, ref)}</div>
        <div className="nd-name">{GEQ_FREQS[band]}Hz</div>
        <div className="nd-value">{g > 0 ? `+${g.toFixed(1)}` : g.toFixed(1)}</div>
      </div>
      <div className="color-indicator" />
      <Fader step={gainToStep(g)} height={FADER_HEIGHT} onChange={(v) => editConsole((x) => void setBand(x, ref, band, stepToGain(v)))} />
      <div className="strip-num strip-num-bottom">{i + 1}</div>
    </div>
  )
}

/** The eight Centralogic strips while a FADER ASSIGN group is on. */
export function GeqStrips({ width }: { width: number }) {
  return (
    <div className="section block centralogic">
      <div className="strips">
        {Array.from({ length: 8 }, (_, i) => (
          <GeqStrip key={i} i={i} width={width} />
        ))}
      </div>
    </div>
  )
}
