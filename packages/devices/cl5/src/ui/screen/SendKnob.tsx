// On-screen send knob: level, the pair's pan on the left knob of a STEREO pair, or a gray
// circle for a FIXED bus (RM p37-38).

import type { SendState } from '../../model/console'
import { FADER_TOP_STEP, formatPan, PAN_LIMIT } from '../../model/fader'
import { knobAngle } from '../params'
import { sendValue } from '../labels'
import { GrayCircle, ScreenKnob, type KnobColor } from './widgets'
import type { KnobFocus } from './knobFocus'

/** `pan`: the pan the knob shows (the channel's TO STEREO pan under PAN LINK, buses.ts sendPan); the send's own by default. */
export function SendKnob(props: { color: KnobColor; send: SendState; role: 'fixed' | 'pan' | 'level'; size?: number; focus?: KnobFocus; onPress?: () => void; pan?: number }) {
  const { send, role } = props
  const press = props.onPress && { onPress: props.onPress }
  if (role === 'fixed') return <GrayCircle size={props.size} />
  if (role === 'pan')
    return <ScreenKnob color={props.color} size={props.size} angle={knobAngle(props.pan ?? send.pan, -PAN_LIMIT, PAN_LIMIT)} value={formatPan(props.pan ?? send.pan)} dim={!send.on} {...props.focus} {...press} />
  return (
    <ScreenKnob
      color={props.color}
      size={props.size}
      angle={knobAngle(send.level, 0, FADER_TOP_STEP)}
      value={sendValue(send.level)}
      darkScale={!send.pre}
      dim={!send.on}
      {...props.focus}
      {...press}
    />
  )
}
