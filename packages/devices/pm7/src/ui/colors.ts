// Channel colours (OM p.70: eleven, OFF among them). `led` is the colour indicator under the name displays
// (sampled from the front photo), `screen` the line under the names on the touch screens.
// TODO(verify) the names, and the six colours the photo does not show.

export const COLORS: Record<string, { led: string; screen: string }> = {
  OFF: { led: '#6f7889', screen: '#4a5263' },
  BLUE: { led: '#b1f1fe', screen: '#1130d8' },
  SKYBLUE: { led: '#c1fefe', screen: '#38a5d6' },
  GREEN: { led: '#c2fee0', screen: '#1fae62' },
  YELLOW: { led: '#feffe3', screen: '#dfe04a' },
  RED: { led: '#ffb8c7', screen: '#d61f1c' },
  PURPLE: { led: '#d9b8fe', screen: '#8a45d8' },
  ORANGE: { led: '#ffd9b0', screen: '#e98a1e' },
  GOLD: { led: '#ffeec0', screen: '#c79a35' },
  MAGENTA: { led: '#ffb8f4', screen: '#d432c4' },
  PINK: { led: '#ffb9b9', screen: '#ef8fa0' },
}

export const colorOf = (name: string) => COLORS[name] ?? COLORS.OFF
