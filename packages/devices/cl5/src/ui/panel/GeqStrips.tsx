// Centralogic faders and [ON] keys under GEQ EDIT FADER ASSIGN (RM p130-131): fader n controls
// band n of the group; an [ON] key lights while its band is not flat.

import { useStore } from '../store'
import { assignedBand, bandsOf, GEQ_FREQS, gainToStep, geqName, pressBandOn, setBand, stepToGain } from '../../model/geq'
import { Name } from './ChannelStrip'
import { Encoder, Fader, Key, StripMeter } from './controls'
import { CENTRALOGIC_X, CUE_KEY, knobLean, ON_KEY, SEL_KEY, STRIP, stripTransform } from './geo'
import { pressMultifunction, turnMultifunction } from '../screen/multifunction'

function GeqStrip({ i }: { i: number }) {
  const p = useStore((s) => s.surface.popup)
  const c = useStore((s) => s.console)
  if (p?.kind !== 'GEQ_EDIT' || p.assign === null) return null
  const { editConsole, editPopup } = useStore.getState()
  const band = assignedBand(p.assign, i)
  const g = bandsOf(c, p.ref)[band]
  const ref = p.ref
  return (
    <div className="strip" style={{ transform: stripTransform(CENTRALOGIC_X[i]) }}>
      <Encoder y={STRIP.knob} cap="light" lean={knobLean(CENTRALOGIC_X[i])} onTurn={(d, fine) => turnMultifunction(i, d, fine)} onPress={() => pressMultifunction(i)} />
      <Key label="SEL" led="sel" {...SEL_KEY} lit={false} onPress={() => {}} className="key-sel" />
      <Key label="CUE" led="cue" {...CUE_KEY} lit={false} onPress={() => {}} className="key-cue" />
      <StripMeter levelDb={-Infinity} />
      <Key
        label="ON"
        led="on"
        {...ON_KEY}
        lit={g !== 0}
        onPress={() => {
          let mem = p.bandOn
          editConsole((x) => void (mem = pressBandOn(x, ref, band, p.bandOn)))
          editPopup((x) => x.kind === 'GEQ_EDIT' && void (x.bandOn = mem))
        }}
        className="key-on"
      />
      <div className="name-display" style={{ top: STRIP.display }}>
        <div className="nd-top">{geqName(c, ref)}</div>
        <Name text={`${GEQ_FREQS[band]}Hz`} />
        <div className="nd-foot"><span className="nd-value">{g > 0 ? `+${g.toFixed(1)}` : g.toFixed(1)}</span></div>
      </div>
      <div className="color-indicator" style={{ top: STRIP.color }} />
      <Fader step={gainToStep(g)} x={STRIP.faderX} y={STRIP.fader} height={STRIP.faderH} onChange={(v) => editConsole((x) => void setBand(x, ref, band, stepToGain(v)))} />
    </div>
  )
}

/** The eight Centralogic strips while a FADER ASSIGN group is on. */
export function GeqStrips() {
  return (
    <div className="section block centralogic">
      <div className="strips">
        {Array.from({ length: 8 }, (_, i) => (
          <GeqStrip key={i} i={i} />
        ))}
      </div>
    </div>
  )
}
