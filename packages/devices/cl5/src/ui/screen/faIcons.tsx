// Function Access Area button icons (RM p145 screenshot, the same area in OM p20): SENDS ON FADER
// (faders in a box left of the text), I/O DEVICE (a rack unit), RACK (two stacked rack units),
// MONITOR (headphones). Our own drawings (decision 26); they take the button's text color.

export function SofIcon() {
  return (
    <svg className="fa-icon fa-icon-sof" viewBox="0 0 30 22" aria-hidden="true">
      <rect x={0.5} y={0.5} width={29} height={21} rx={3} fill="currentColor" opacity={0.35} />
      {[6, 12, 18, 24].map((x, i) => (
        <g key={x}>
          <rect x={x - 0.8} y={3} width={1.6} height={16} fill="currentColor" />
          <rect x={x - 3} y={[12, 6, 10, 7][i]} width={6} height={3} rx={0.5} fill="currentColor" />
        </g>
      ))}
    </svg>
  )
}

export function IoDeviceIcon() {
  // the front holes are cut out (evenodd), so they show the button color whether lit or not
  const holes = Array.from({ length: 2 }, (_, r) => Array.from({ length: 8 }, (_, i) => `M${3.5 + i * 2.6} ${5 + r * 3.2}h1.6v1.6h-1.6z`).join('')).join('')
  return (
    <svg className="fa-icon" viewBox="0 0 30 13" aria-hidden="true">
      <path d="M4 0.5 H26 L28 3 H2 Z" fill="currentColor" opacity={0.6} />
      <path d={`M1 3h28v9.5h-28z${holes}M25 5h2.4v5.4h-2.4z`} fill="currentColor" fillRule="evenodd" />
    </svg>
  )
}

export function RackIcon() {
  return (
    <svg className="fa-icon" viewBox="0 0 30 15" aria-hidden="true">
      {[1, 8.5].map((y) => (
        <path key={y} d={`M1 ${y}h28v6h-28z M8 ${y + 2.4}h14v1.6h-14z`} fill="currentColor" fillRule="evenodd" />
      ))}
    </svg>
  )
}

export function MonitorIcon() {
  return (
    <svg className="fa-icon" viewBox="0 0 30 17" aria-hidden="true">
      <path d="M7 12 V8.5 A8 7.5 0 0 1 23 8.5 V12" fill="none" stroke="currentColor" strokeWidth={2.2} />
      <rect x={4.5} y={9.5} width={5} height={7} rx={2.2} fill="currentColor" />
      <rect x={20.5} y={9.5} width={5} height={7} rx={2.2} fill="currentColor" />
    </svg>
  )
}
