// Channel colours by the names of the NAME window (OM p.159). `led` is the colour indicator under the name displays (blue, yellow,
// cyan, green and red sampled from the front photo), `screen` the line under the names on the touch screens (from the OM pictures).
// TODO(verify) the LED of the colours the photo does not show.

export const COLORS: Record<string, { led: string; screen: string }> = {
  OFF: { led: '#6f7889', screen: '#45474c' },
  BLUE: { led: '#b1f1fe', screen: '#3856ae' },
  ORANGE: { led: '#ffd9b0', screen: '#e76220' },
  YELLOW: { led: '#feffe3', screen: '#e5ec31' },
  PURPLE: { led: '#d9b8fe', screen: '#582886' },
  CYAN: { led: '#c1fefe', screen: '#5fc6d7' },
  MAGENTA: { led: '#ffb8f4', screen: '#ea1f9a' },
  RED: { led: '#ffb8c7', screen: '#ee2b28' },
  GREEN: { led: '#c2fee0', screen: '#3b9251' },
  LTGREEN: { led: '#d8ffb8', screen: '#5fc347' },
  WHITE: { led: '#ffffff', screen: '#eaeae1' },
}

export const colorOf = (name: string) => COLORS[name] ?? COLORS.OFF
